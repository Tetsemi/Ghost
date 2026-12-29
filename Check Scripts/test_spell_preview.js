#!/usr/bin/env node
/* test_spell_preview.js: the Roll20 API script "API Scripts/spellPreview.js" (read-only spell migration preview).
 *
 * Runs the real script in a vm under a mocked Roll20 API (on, findObjs, sendChat, playerIsGM, createObj), with fixture
 * characters whose attributes are named exactly as the sheet stores them. Every figure asserted below is worked out by hand in
 * the fixture comments, not read back from the script. Also checks that the data block still equals the catalog it was
 * generated from, and that the script can change nothing on a character.
 *
 * Usage: node test_spell_preview.js [ignored sheet args]    SPELL_PREVIEW_JS=<path> points it at a mutant.
 * The catalog is Source/GoA_Spells.json beside this folder.
 */
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.resolve(__dirname, "..");
const SCRIPT = process.env.SPELL_PREVIEW_JS || path.join(ROOT, "API Scripts", "spellPreview.js");
const CATALOG_FILE = process.env.SPELL_CATALOG || path.join(ROOT, "Source", "GoA_Spells.json");
const src = fs.readFileSync(SCRIPT, "utf8");
const cat = JSON.parse(fs.readFileSync(CATALOG_FILE, "utf8"));

let fail = 0;
const ok = (c, m) => { if (!c) { fail++; console.log("FAIL " + m); } else console.log("ok   " + m); };
const plain = (html) => String(html).replace(/<br>/g, "\n").replace(/&nbsp;/g, " ").replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

/* ---- mocked Roll20 ---------------------------------------------------------------------------------------------- */
const mutations = [];
const world = { characters: [], handouts: [], chat: [], created: [] };
const mkAttr = (characterId, name, value) => ({
	get: (k) => (k === "name" ? name : k === "current" ? value : undefined),
	set: (...a) => { mutations.push(["attr.set", name, ...a]); },
	setWithWorker: (...a) => { mutations.push(["attr.setWithWorker", name, ...a]); },
	remove: (...a) => { mutations.push(["attr.remove", name, ...a]); },
	_characterid: characterId
});
let handlers = {};
const timers = [];
let attrReads = 0;
const ctx = {
	module: { exports: {} },
	console,
	log: () => {},
	setTimeout: (fn) => { timers.push(fn); },
	on: (ev, fn) => { handlers[ev] = fn; },
	playerIsGM: (id) => id === "gm",
	sendChat: (who, text) => { world.chat.push(text.replace(/^\/w gm /, "")); },
	createObj: (type, props) => {
		world.created.push([type, props]);
		const h = { type, name: props.name, props, notes: null, get: (k) => (k === "name" ? props.name : undefined), set: (k, v) => { if (k === "gmnotes") h.notes = v; else mutations.push(["handout.set", k]); } };
		world.handouts.push(h);
		return h;
	},
	findObjs: (q) => {
		if (q._type === "character") return world.characters.map((c) => ({ id: c.id, get: (k) => (k === "name" ? c.name : undefined) }));
		if (q._type === "attribute") {
			attrReads++;
			const c = world.characters.find((x) => x.id === q._characterid);
			return c ? Object.keys(c.attrs).map((n) => mkAttr(c.id, n, c.attrs[n])) : [];
		}
		if (q._type === "handout") return world.handouts.filter((h) => h.name === q.name);
		return [];
	}
};
vm.createContext(ctx);
vm.runInContext(src, ctx, { filename: "spellPreview.js" });
const api = ctx.module.exports;
ok(typeof handlers.ready === "function", "L0 the script registers on('ready')");
handlers.ready();
ok(typeof handlers["chat:message"] === "function", "L0 the ready handler registers the chat handler");

/* ---- L: the embedded data is the catalog ------------------------------------------------------------------------- */
{
	const want = {};
	let n = 0;
	Object.keys(cat.schools).forEach((s) => {
		want[s] = {};
		Object.keys(cat.schools[s]).forEach((k) => {
			const v = cat.schools[s][k];
			want[s][k] = [v.name, v.ac, v.xp, String(v.strain), v.rarity];
			n++;
		});
	});
	ok(JSON.stringify(api.CATALOG) === JSON.stringify(want) || JSON.stringify(Object.keys(api.CATALOG).sort()) === JSON.stringify(Object.keys(want).sort()) && Object.keys(want).every((s) => JSON.stringify(Object.fromEntries(Object.entries(api.CATALOG[s]).sort())) === JSON.stringify(Object.fromEntries(Object.entries(want[s]).sort()))),
		`L1 the embedded catalog equals ${path.basename(CATALOG_FILE)} (${n} spells)`);
	ok(n === 248, "L2 the catalog holds 248 spells");
	ok(api.CATALOG_VERSION === cat.source.version && api.CATALOG_DATE === cat.source.date, `L3 the stamp is ${cat.source.version} / ${cat.source.date}`);
	const rep = cat.migration_records.filter((r) => r.status === "proposed_rename");
	ok(Object.keys(api.REPLACED).length === 16 && rep.every((r) => { const x = api.REPLACED[`${r.old_school}::${r.old_key}`]; return x && x[0] === r.new_school && x[1] === r.new_key && x[2] === r.new_name; }), "L4 the 16 replacements are embedded with their new spell");
	const gone = cat.migration_records.filter((r) => r.status === "retired" || r.status === "proposed_rename");
	ok(Object.keys(api.OLD_NAMES).length === 183 && gone.every((r) => api.OLD_NAMES[`${r.old_school}::${r.old_key}`] === r.old_name), "L5 all 183 dropped or replaced spells are embedded by name");
	const dupe = Object.keys(api.OLD_NAMES).filter((k) => { const [s, key] = k.split("::"); return api.CATALOG[s] && api.CATALOG[s][key]; });
	ok(dupe.length === 0, "L6 no spell is both in the catalog and in the dropped list");
}

/* ---- fixtures ---------------------------------------------------------------------------------------------------- */
const P = "repeating_spellpreset_";
const M = "repeating_spellsmdr_";
const presetRow = (id, f) => {
	const a = {};
	const set = (field, v) => { if (v !== undefined) a[`${P}${id}_${field}`] = v; };
	set("spellpreset_school_key", f.school);
	set("spellpreset_spell_key", f.snap);
	if (f.pick) a[`${P}${id}_spellpreset_spell_${f.pickSchool.replace(/^magic_/, "")}`] = f.pick;
	set("spellpreset_name_display_mdr", f.name);
	set("spellpreset_xp_mdr", f.xp);
	set("spellpreset_ac_mdr", f.ac);
	set("spellpreset_strain_mdr", f.strain);
	set("spellpreset_prepared_mdr", f.prep);
	return a;
};
const manualRow = (id, name, xp, cost, prep) => ({
	[`${M}${id}_spell_name_mdr`]: name, [`${M}${id}_xp_cost_mdr`]: xp, [`${M}${id}_spellcost`]: cost, [`${M}${id}_spell_prepared_mdr`]: prep
});

/* Kraelen. Catalog 3.261212 facts used (old sheet value to new): unhallowed_ground XP 14 to 16, AC 10 to 11; hardlight_tool AC 6 to 4;
   veil_snare Strain 1d6 to 1d4; flow_state Strain 1d4 to 1d6, XP 10; adamant_stance unchanged 15 XP, AC 10, 1d6;
   arc_spark dropped; seal_of_binding replaced by Binding Seal. */
const kraelen = Object.assign({},
	presetRow("-Abc1", { school: "magic_alteration", snap: "adamant_stance", pick: "magic_alteration::adamant_stance", pickSchool: "magic_alteration", name: "Adamant Stance", xp: "15", ac: "10", strain: "1d6", prep: "1" }),
	presetRow("-Def_2", { school: "magic_necromancy", snap: "unhallowed_ground", pick: "magic_necromancy::unhallowed_ground", pickSchool: "magic_necromancy", name: "Unhallowed Ground", xp: "14", ac: "10", strain: "1d6", prep: "1" }),
	presetRow("-Ghi3", { school: "magic_elemental", snap: "arc_spark", pick: "magic_elemental::arc_spark", pickSchool: "magic_elemental", name: "Arc Spark", xp: "6", ac: "5", strain: "1d4", prep: "1" }),
	presetRow("-Jkl4", { school: "magic_universal", snap: "seal_of_binding", pick: "magic_universal::seal_of_binding", pickSchool: "magic_universal", name: "Seal of Binding", xp: "10", ac: "7", strain: "1d4", prep: "0" }),
	presetRow("-Mno5", { school: "magic_technomancy", snap: "hardlight_tool", pick: "magic_technomancy::hardlight_tool", pickSchool: "magic_technomancy", name: "Hardlight Tool", xp: "6", ac: "6", strain: "1d4", prep: "0" }),
	presetRow("-Pqr6", { school: "magic_universal", snap: "veil_snare", name: "Veil Snare", xp: "12", ac: "7", strain: "1d6", prep: "0" }),
	presetRow("-Stu7", { school: "", name: "Mystery", xp: "5", ac: "3", strain: "1", prep: "0" }),
	presetRow("-Vwx8", { school: "magic_alteration", snap: "flow_state", pick: "magic_alteration::flow_state", pickSchool: "magic_alteration", name: "Flow State", xp: "0", ac: "8", strain: "1d4", prep: "0" }),
	manualRow("-Man1", "Arc Spark", "6", "5", "1"),
	manualRow("-Man2", "Homebrew", "4", "3", "0"),
	{
		"_reporder_repeating_spellpreset": "-Vwx8,-Abc1,-Def_2,-Ghi3,-Jkl4,-Mno5,-Pqr6,-Stu7",
		primary_career_spell_xp_total: "30", secondary_career_spell_xp_total: "0", xpledger_spells_cost: "60",
		spell_xp_spent: "70", ac: "28", dex: "50"
	});
/* By hand: paid on rows 15+14+6+10+6+12+5+0 = 68, manual 6+4 = 10, so 78 spent of a pool of 30+0+60 = 90 (12 left now).
   Dropped: Arc Spark 6 + Seal of Binding 10 = 16 refunded, so 90 - (78 - 16) = 28 left if carried spells keep the price paid.
   Re-priced carried: Unhallowed Ground 14 to 16 (+2) and Flow State 0 to 10 (+10) = +12, so 90 - (62 + 12) = 16.
   Prepared AC now: 10 + 10 + 5 (rows) + 5 (manual Arc Spark) = 30 of 28 (over). After: 10 + 11 (Unhallowed Ground) + 5 = 26. */
const moved = Object.assign({},
	presetRow("-Mv1", { school: "magic_elemental", snap: "adamant_stance", pick: "magic_elemental::adamant_stance", pickSchool: "magic_elemental", name: "Adamant Stance", xp: "15", ac: "10", strain: "1d6", prep: "0" }),
	presetRow("-Mv2", { school: "magic_universal", snap: "seal_of_binding", pick: "magic_universal::seal_of_binding", pickSchool: "magic_universal", name: "Seal of Binding", xp: "10", ac: "7", strain: "1d4", prep: "0" }),
	presetRow("-Mv3", { school: "magic_alteration", snap: "adamant_stance", pick: "magic_elemental::arc_spark", pickSchool: "magic_elemental", name: "Conflicted", xp: "3", ac: "3", strain: "1", prep: "0" }),
	{ primary_career_spell_xp_total: "30" });
/* A snapshot-only row whose school_key is wrong (the sheet's school-change handler can leave this): the spell is still found. */
const snap = Object.assign({}, presetRow("-Sn1", { school: "magic_elemental", snap: "veil_snare", name: "Veil Snare", xp: "12", ac: "7", strain: "1d4", prep: "0" }));
const handy = Object.assign({}, manualRow("-H1", "Mystery Spell", "5", "2", "0"));
const evil = Object.assign({}, presetRow("-E1", { school: "magic_elemental", snap: "arc_spark", pick: "magic_elemental::arc_spark", pickSchool: "magic_elemental", name: "Arc Spark [[1d20]] <i>x</i> @{a}", xp: "6", ac: "5", strain: "1", prep: "0" }));
const many = {};
for (let i = 0; i < 120; i++) Object.assign(many, presetRow(`-Mny${i}`, { school: "magic_elemental", snap: "arc_spark", pick: "magic_elemental::arc_spark", pickSchool: "magic_elemental", name: `Arc Spark Number ${i} with a long descriptive name`, xp: "6", ac: "5", strain: "1", prep: "0" }));

world.characters = [
	{ id: "c1", name: "Kraelen Rhaz'Thyr", attrs: kraelen },
	{ id: "c2", name: "Plain Pete", attrs: { dex: "50", str: "40" } },
	{ id: "c3", name: "Handy Hannah", attrs: handy },
	{ id: "c4", name: "Moved Marcus", attrs: moved }
];
const attrSnapshot = () => JSON.stringify(world.characters.map((c) => [c.id, c.attrs]));
const before = attrSnapshot();

/* ---- A: analysis ------------------------------------------------------------------------------------------------- */
{
	const r = api.analyseCharacter("Kraelen", kraelen);
	ok(r.counts.preset === 8 && r.counts.manual === 2, "A1 8 listed and 2 typed rows are found, including the row id that contains an underscore");
	ok(r.preset.map((x) => x.id).join(",") === "-vwx8,-abc1,-def_2,-ghi3,-jkl4,-mno5,-pqr6,-stu7", "A2 rows follow the sheet's reorder attribute (ids compared in lower case)");
	const st = Object.fromEntries(r.preset.map((x) => [x.name, x.status]));
	ok(st["Adamant Stance"] === "carried" && st["Unhallowed Ground"] === "carried" && st["Hardlight Tool"] === "carried" && st["Flow State"] === "carried", "A3 spells still in the Guide are carried");
	ok(st["Arc Spark"] === "retired", "A4 a dropped spell is retired");
	ok(st["Seal of Binding"] === "replaced" && r.preset.find((x) => x.name === "Seal of Binding").newName === "Binding Seal", "A5 a replaced spell names its replacement");
	ok(st["Veil Snare"] === "carried", "A6 a row with only a snapshot (no select) is identified by the snapshot school");
	ok(st["Mystery"] === "unidentified" && r.counts.unidentified === 1, "A7 a row naming no spell is left alone as unidentified");
	ok(r.counts.carried === 5 && r.counts.retired === 1 && r.counts.replaced === 1 && r.counts.moved === 0, "A8 counts: 5 carried, 1 retired, 1 replaced, 0 moved");
	ok(r.counts.repriced === 4, "A9 four carried spells have new numbers (Unhallowed Ground, Hardlight Tool, Veil Snare, Flow State)");
	const ug = r.preset.find((x) => x.name === "Unhallowed Ground");
	ok(JSON.stringify(ug.changes) === JSON.stringify([{ what: "XP", from: 14, to: 16 }, { what: "AC", from: 10, to: 11 }]), "A10 Unhallowed Ground: XP 14 to 16 and AC 10 to 11, Strain unchanged");
	ok(JSON.stringify(r.preset.find((x) => x.name === "Hardlight Tool").changes) === JSON.stringify([{ what: "AC", from: 6, to: 4 }]), "A11 Hardlight Tool: AC 6 to 4 only");
	ok(JSON.stringify(r.preset.find((x) => x.name === "Veil Snare").changes) === JSON.stringify([{ what: "Strain", from: "1d6", to: "1d4" }]), "A12 Veil Snare: Strain 1d6 to 1d4 only");
	ok(r.preset.find((x) => x.name === "Adamant Stance").changes.length === 0, "A13 Adamant Stance has no change");
	ok(r.pool.total === 90 && r.xp.spentRows === 78 && r.xp.remainingNow === 12, "A14 pool 90, paid 78, 12 left now");
	ok(r.xp.spentAttr === 70, "A15 the sheet's own stored Spell XP spent (70) is kept for the mismatch note");
	ok(r.xp.refund === 16 && r.xp.remainingKeep === 28, "A16 refund 16; 28 left if carried spells keep the price paid");
	ok(r.xp.repriceDelta === 12 && r.xp.remainingReprice === 16, "A17 re-pricing carried spells adds 12 to what is spent: 16 left");
	ok(r.ac.preparedNow === 30 && r.ac.capacity === 28 && r.ac.overNow === true, "A18 prepared AC is 30 of 28 now (over)");
	ok(r.ac.preparedAfter === 26 && r.ac.overAfter === false, "A19 prepared AC is 26 after (the retired spell leaves, Unhallowed Ground costs 11)");
	ok(r.attention.map((x) => x.name).sort().join(",") === "Arc Spark,Unhallowed Ground", "A20 prepared spells needing attention: the retired one and the one whose AC changes");
	ok(r.free.map((x) => x.name).join(",") === "Flow State", "A21 a row with 0 stored XP is listed as free or granted");
	ok(r.manualMatches.length === 1 && r.manualMatches[0].name === "Arc Spark" && r.manualMatches[0].matches.replaced === false, "A22 a hand-typed row named like a dropped spell is flagged");

	const m = api.analyseCharacter("Moved", moved);
	const ms = Object.fromEntries(m.preset.map((x) => [x.name, x.status]));
	ok(ms["Adamant Stance"] === "moved" && m.preset.find((x) => x.name === "Adamant Stance").targetSchool === "magic_alteration", "A23 a key that exists under another school is moved, with its new school");
	ok(ms["Seal of Binding"] === "replaced", "A24 replacement lookups use the stored school");
	ok(ms["Conflicted"] === "unidentified", "A25 a snapshot key that disagrees with every select is unidentified, as in the sheet");
	ok(m.xp.refund === 25, "A26 moved and replaced rows count as removed: 15 + 10 refunded");

	const sn = api.analyseCharacter("Snap", snap).preset[0];
	ok(sn.status === "carried" && sn.targetSchool === "magic_universal", "A30 a snapshot-only row with the wrong school is found under the school that holds the key");

	const h = api.analyseCharacter("Handy", handy);
	ok(h.counts.preset === 0 && h.counts.manual === 1 && h.pool.total === 0 && h.xp.remainingNow === -5, "A27 a character with only a hand-typed spell is analysed (-5 left, no pool)");
	ok(api.analyseCharacter("Empty", {}).counts.preset === 0, "A28 no attributes give an empty report without error");
	const up = api.analyseCharacter("Upper", Object.fromEntries(Object.entries(kraelen).map(([k, v]) => [k.toUpperCase().replace(/^REPEATING_/, "repeating_"), v])));
	ok(up.counts.preset === 8 && up.pool.total === 90 && up.ac.capacity === 28 && up.xp.spentAttr === 70, "A29 attribute names are matched whatever their case, for rows and for the pool, capacity and spent figures");
}

/* ---- C: the chat command ------------------------------------------------------------------------------------------- */
/* A command reads characters in timer steps (Todo 168): run sends it, drains the steps and returns the messages after the
   "Checking N characters" line. */
const drain = () => { let n = 0; while (timers.length && n < 1000) { timers.shift()(); n++; } return n; };
const run = (content, who = "gm") => { world.chat = []; world.created = []; handlers["chat:message"]({ type: "api", content, playerid: who }); drain(); return world.chat.map(plain).filter((m) => !/^Checking \d+ characters?, one at a time/.test(m)); };
/* ---- Y: the work yields to the sandbox ------------------------------------------------------------------------------ */
{
	world.chat = []; attrReads = 0; timers.length = 0;
	handlers["chat:message"]({ type: "api", content: "!spellpreview", playerid: "gm" });
	ok(attrReads === 0 && timers.length === 1, `Y1 the command reads no character itself and schedules one step (read ${attrReads}, scheduled ${timers.length})`);
	ok(world.chat.length === 1 && /Checking \d+ characters, one at a time/.test(plain(world.chat[0])), "Y1 the command first says it is checking the characters");
	handlers["chat:message"]({ type: "api", content: "!spellpreview", playerid: "gm" });
	ok(/already running/.test(plain(world.chat[world.chat.length - 1])), "Y3 a second command while one runs is refused");
	const before = world.chat.length;
	let steps = 0, oneEach = true, early = false;
	while (timers.length && steps < 100) {
		const r = attrReads;
		timers.shift()();
		steps++;
		if (attrReads - r !== 1) oneEach = false;
		if (timers.length && world.chat.length !== before) early = true;
	}
	ok(oneEach && steps === world.characters.length, `Y2 each step reads exactly one character (${steps} steps for ${world.characters.length} characters)`);
	ok(!early && world.chat.length > before, "Y4 the report is sent after the last character, not before");
	ok(!api.isRunning(), "Y3 the preview is no longer marked running once it finished");
}
{
	let out = run("!spellpreview");
	ok(out.length === 2 && out[0].includes("Spell preview") && out[0].includes(api.CATALOG_VERSION), "C1 the summary is the table message naming the catalog version, then the spells in use");
	const names = ["Handy Hannah", "Kraelen Rhaz'Thyr", "Moved Marcus"];
	ok(names.every((n) => out[0].includes(n)) && !out[0].includes("Plain Pete"), "C2 the summary lists characters that own spells and not those that do not");
	ok(out[0].indexOf("Handy Hannah") < out[0].indexOf("Kraelen") && out[0].indexOf("Kraelen") < out[0].indexOf("Moved Marcus"), "C3 characters are sorted by name");
	ok(out[0].includes("Changed") && !out[0].includes("Re-priced"), "C3b the summary column that counts carried spells with any new XP, AC or Strain is headed Changed, since a Strain change is not a price change");
	ok(!out[0].includes("Spell XP pool"), "C4 the summary carries no per-character detail");
	ok(out[1].includes("Arc Spark (Elemental, retired) x1") && out[1].includes("Seal of Binding (Universal, replaced) x2"), "C5 the summary counts dropped and replaced spells in use across characters");

	out = run("!spellpreview Kraelen");
	const all = out.join("\n");
	ok(out.length >= 2 && all.includes("Spell XP pool 90 (primary 30, secondary 0, ledger 60); paid on the rows 78; remaining 12"), "C6 the detail gives pool, paid and remaining");
	ok(all.includes("the sheet currently shows 70 spent"), "C7 a stored Spell XP spent that disagrees with the rows is noted");
	ok(all.includes("Retired, would be removed and refunded: Arc Spark (Elemental, 6 XP)"), "C8 retired spells are listed with school and XP");
	ok(all.includes("Seal of Binding (Universal, 10 XP) by Binding Seal") && all.includes("the new spell is not added"), "C9 a replaced spell shows its replacement and that ownership is not carried");
	ok(all.includes("Unhallowed Ground: XP 14 to 16, AC 10 to 11 [prepared]"), "C10 re-priced carried spells list each changed number");
	ok(all.includes("Prepared Arcane Capacity: 30 of 28 now (over); 26 after"), "C11 prepared Arcane Capacity before and after");
	ok(all.includes("XP remaining: 12 now; 28 if carried spells keep the price paid (+16 from refunds); 16 if carried spells were re-priced (-12 more)"), "C12 XP remaining under both policies");
	ok(all.includes("No XP stored (free or granted): Flow State"), "C13 free or granted rows are listed separately");
	ok(all.includes("Cannot tell which spell the row holds (left alone): Mystery"), "C14 unidentified rows are listed");
	ok(all.includes("named like a dropped spell") && all.includes("Arc Spark (retired)"), "C15 a hand-typed row matching a dropped spell is listed");
	ok(all.includes("Prepared spells needing attention:") && all.includes("Arc Spark (retired)") && all.includes("Unhallowed Ground (AC or Strain changes)"), "C16 prepared spells needing attention are listed with why");
	ok(!all.includes("Moved Marcus") || all.indexOf("Spell XP pool") > -1, "C17 a name filter gives only that character's detail");
	ok((all.match(/Spell XP pool/g) || []).length === 1, "C17b exactly one character's detail");

	out = run("!spellpreview --all");
	ok((out.join("\n").match(/Spell XP pool/g) || []).length === 3, "C18 --all gives the detail of all three characters that own spells");
	out = run("!spellpreview nobody");
	ok(out.length === 3 && out[2].includes('No character with spells has a name containing "nobody"'), "C19 a name that matches nobody says so");
	out = run("!spellpreview", "player1");
	ok(out.length === 0, "C20 a non-GM gets no output");
	out = run("!spellpreview help");
	ok(out.length === 1 && out[0].includes("--handout"), "C21 help lists the options");
	out = run("!spellpreviewx");
	ok(out.length === 0, "C22 a different command that merely starts the same is ignored");
	out = run("!SPELLPREVIEW --ALL");
	ok(out.length >= 4, "C23 the command and flags are not case sensitive");
}

/* ---- H: handout ---------------------------------------------------------------------------------------------------- */
{
	run("!spellpreview --all");
	ok(world.created.length === 0 && world.handouts.length === 0, "H1 without --handout nothing is created");
	const out = run("!spellpreview Kraelen --handout");
	ok(world.created.length === 1 && world.created[0][0] === "handout" && world.created[0][1].name === "Spell Migration Preview" && world.created[0][1].inplayerjournals === "", "H2 --handout creates one GM-only handout");
	const h = world.handouts[0];
	ok(h && h.notes && plain(h.notes).includes("Spell XP pool 90") && plain(h.notes).includes("Spell preview"), "H3 the handout holds the summary and the details");
	ok(out[out.length - 1].includes("Handout") && out[out.length - 1].includes("written"), "H4 the GM is told it was written");
	run("!spellpreview --all --handout");
	ok(world.created.length === 0 && world.handouts.length === 1 && plain(world.handouts[0].notes).includes("Moved Marcus"), "H5 running again updates the same handout instead of creating a second");
	ok(plain(world.handouts[0].notes).split("Spell XP pool").length - 1 === 3, "H5b the handout holds every character's detail, whichever one was asked for");
}

/* ---- S: safety ----------------------------------------------------------------------------------------------------- */
{
	world.characters.push({ id: "c5", name: "<script>alert(1)</script> [[1d20]] @{x}", attrs: evil });
	const out = run("!spellpreview --all").join("\n");
	const raw = world.chat.join("\n");
	ok(!raw.includes("<script") && !raw.includes("[[") && !raw.includes("@{") && !raw.includes("{{"), "S1 a character or spell name cannot inject HTML or a roll into chat");
	ok(out.includes("alert(1)") && out.includes("1d20"), "S2 the name is still readable once neutralised");
	ok(!raw.includes("<i>x</i>"), "S3 markup in a spell name is escaped");
	world.characters.pop();

	world.characters.push({ id: "c6", name: "Many", attrs: many });
	const parts = run("!spellpreview Many");
	ok(parts.length > 3 && world.chat.every((c) => c.length < 3700), "S4 a long report is split into messages of bounded size, HTML included (" + world.chat.map((c) => c.length).join(",") + ")");
	ok(parts.join("\n").includes("Arc Spark Number 119") && parts.join("\n").includes("Arc Spark Number 0 "), "S5 splitting loses no row");
	world.characters.pop();

	const crowd = [];
	for (let i = 0; i < 45; i++) crowd.push({ id: "w" + i, name: "Crowd Member " + String(i).padStart(2, "0"), attrs: Object.assign({}, kraelen) });
	world.characters.push(...crowd);
	const pages = run("!spellpreview");
	ok(pages.length >= 9 && world.chat.every((c) => c.length < 3700) && pages[0].includes("48 characters own spells") && pages[7].includes("Crowd Member 44"), "S4b a summary of 48 characters is paged at six to a message, HTML included (" + world.chat.map((c) => c.length).join(",") + ")");
	world.characters.splice(world.characters.length - 45, 45);

	ok(attrSnapshot() === before, "S6 no attribute of any character changed");
	ok(mutations.length === 0, "S7 no attribute set, setWithWorker or remove was ever called (" + mutations.length + ")");
}

/* ---- F: the attribute names are the sheet's own ---------------------------------------------------------------- */
{
	const htmlFile = process.argv[2] && fs.existsSync(process.argv[2]) ? process.argv[2] : path.join(ROOT, "ghost_of_arcadia.html");
	ok(fs.existsSync(htmlFile), "F0 the sheet is available to cross-check (" + path.basename(htmlFile) + ")");
	if (fs.existsSync(htmlFile)) {
		const html = fs.readFileSync(htmlFile, "utf8").replace(/\r/g, "");
		const fieldset = (cls) => { const m = html.match(new RegExp('<fieldset class="repeating_' + cls + '">([\\s\\S]*?)</fieldset>')); return m ? m[1] : ""; };
		const preset = fieldset("spellpreset"), manual = fieldset("spellsmdr");
		ok(preset.length > 1000 && manual.length > 1000, "F1 both repeating sections are found in the sheet");
		const declared = (block, f) => new RegExp('name="attr_' + f + '"').test(block);
		const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1].replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
		const base = worker.match(/const spellPresetBase = [\s\S]*?\n};/);
		const typedByHand = ["spellpreset_xp_mdr", "spellpreset_ac_mdr", "spellpreset_strain_mdr", "spellpreset_name_display_mdr", "spellpreset_prepared_mdr"];
		ok(typedByHand.every((f) => declared(preset, f) || (f !== "spellpreset_prepared_mdr" && base && new RegExp("\\b" + f + ":").test(base[0]))), "F2 the preset fields the script reads are declared in the sheet's preset row or written by spellPresetBase");
		const wantPreset = [...typedByHand, "spellpreset_school_key", "spellpreset_spell_key", ...Object.keys(api.CATALOG).map((x) => "spellpreset_spell_" + x.replace(/^magic_/, ""))].sort();
		ok(JSON.stringify(api.PRESET_FIELDS.slice().sort()) === JSON.stringify(wantPreset), "F2b the script reads exactly these preset fields: the five values, the two snapshot keys and one select per school");
		ok(JSON.stringify(api.MANUAL_FIELDS.slice().sort()) === JSON.stringify(["spell_name_mdr", "spell_prepared_mdr", "spellcost", "xp_cost_mdr"]), "F2c the script reads exactly the four hand-typed row fields");
		["primary_career_spell_xp_total", "secondary_career_spell_xp_total", "xpledger_spells_cost", "spell_xp_spent", "ac"].forEach((f) => ok(src.includes("low." + f), "F2d the script reads the sheet attr " + f));
		ok(Object.keys(api.CATALOG).every((sc) => declared(preset, "spellpreset_spell_" + sc.replace(/^magic_/, ""))), "F2e every per-school select the script reads is declared in the preset row");
		ok(declared(preset, "spellpreset_prepared_mdr"), "F3 the prepared checkbox is a field of the preset row");
		ok(base && /\bspellpreset_school_key:/.test(base[0]) && /\bspellpreset_spell_key:/.test(base[0]), "F4 spellPresetBase writes the school_key and spell_key snapshot the script identifies rows by");
		ok(["spell_name_mdr", "xp_cost_mdr", "spellcost", "spell_prepared_mdr"].every((f) => declared(manual, f)), "F5 the hand-typed row fields are declared in the sheet's manual row");
		ok(["primary_career_spell_xp_total", "secondary_career_spell_xp_total", "xpledger_spells_cost", "spell_xp_spent", "ac"].every((f) => declared(html, f)), "F6 the pool, spent and capacity attrs are declared in the sheet");
		ok(/const spellSelectAttr = \(schoolKey\) => `spellpreset_spell_\$\{schoolKey\.replace\(\/\^magic_\/, ""\)\}`;/.test(worker), "F7 the per-school select attr is named the way the script names it");
		const at = html.indexOf("\nspellDataMap = {");
		let depth = 0, k = html.indexOf("{", at), start = k, instr = null, top = [];
		for (; k < html.length; k++) {
			const c = html[k];
			if (instr) { if (c === "\\") k++; else if (c === instr) instr = null; continue; }
			if (c === '"' || c === "'" || c === "`") instr = c;
			else if (c === "{") { depth++; if (depth === 2) { const before = html.slice(Math.max(start, k - 60), k); const m = before.match(/(magic_[a-z_]+):\s*$/); if (m) top.push(m[1]); } }
			else if (c === "}") { depth--; if (depth === 0) break; }
		}
		ok(JSON.stringify(top.sort()) === JSON.stringify(Object.keys(api.CATALOG).sort()), "F8 the sheet's spellDataMap has the same ten schools as the catalog (" + top.length + ")");
	}
}

/* ---- Z: static -------------------------------------------------------------------------------------------------- */
{
	const code = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
	ok((code.match(/\.set\(/g) || []).length === 1 && /h\.set\("gmnotes"/.test(code), "Z1 the only .set call writes the handout's gmnotes");
	ok(!/setWithWorker|\.remove\(|deleteObj|createObj\("(?!handout)/.test(code), "Z2 no setWithWorker, remove, deleteObj or createObj of anything but the handout");
	ok((code.match(/createObj\(/g) || []).length === 1, "Z3 exactly one createObj, for the handout");
	ok(/if \(!playerIsGM\(msg\.playerid\)\) return;/.test(code), "Z4 the command is GM only");
	ok(/\/w gm/.test(code) && !/sendChat\([^)]*"\/direct/.test(code), "Z5 output is whispered to the GM");
	ok(/wantHandout/.test(code) && /if \(wantHandout\)/.test(code), "Z6 the handout is written only when asked");
	ok(!/\bMath\.random\b|Date\.now|setInterval/.test(code) && (code.match(/setTimeout\(/g) || []).length === (code.match(/setTimeout\(step, 0\)/g) || []).length, "Z7 nothing random, and nothing scheduled but the next character's step (Todo 168)");
}

console.log(fail ? "FAIL_COUNT=" + fail : "PASS");
process.exit(fail ? 1 : 0);
