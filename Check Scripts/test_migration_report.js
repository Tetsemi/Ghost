#!/usr/bin/env node
/* test_migration_report.js: the Roll20 API script "API Scripts/migrationReport.js" (read-only migration report, Todo 140).
 *
 * Runs the real script in a vm under a mocked Roll20 API (on, findObjs, sendChat, playerIsGM, createObj, setTimeout), with
 * fixture characters whose attributes are named as the sheet stores them, and checks:
 *   D  the data block equals what Apply Scripts/gen_migration_report_data.js reads from the sheet now, and every
 *      new-character stamp has a label
 *   F  a new character holds nothing; an older one holds each finding the fixture plants, and nothing it does not
 *   Y  the work yields: the command reads no character itself, each timer reads exactly one character, a second command
 *      while one runs is refused, and the report comes after the last character
 *   R  the script changes nothing: no set, setWithWorker or remove, no object unless --handout, and players are ignored
 *   O  the summary counts each item's characters, and a name prints that character's full list
 *
 * Usage: node test_migration_report.js [ghost_of_arcadia.html]    MIGRATION_REPORT_JS=<path> points it at a mutant.
 */
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { spawnSync } = require("child_process");

const ROOT = path.resolve(__dirname, "..");
const HTML = path.resolve(process.argv[2] || path.join(ROOT, "ghost_of_arcadia.html"));
const SCRIPT = process.env.MIGRATION_REPORT_JS || path.join(ROOT, "API Scripts", "migrationReport.js");
const src = fs.readFileSync(SCRIPT, "utf8");
const fails = [];
const ok = (c, m) => { if (!c) fails.push(m); };
const plain = (html) => String(html).replace(/<br>/g, "\n").replace(/&nbsp;/g, " ").replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

/* D: the data block is the sheet's */
const gen = spawnSync("node", [path.join(ROOT, "Apply Scripts", "gen_migration_report_data.js"), HTML, SCRIPT, "--check"], { encoding: "utf8" });
ok(gen.status === 0, `D1 the data block is out of date with the sheet: ${(gen.stdout + gen.stderr).trim()}`);

/* ---- mocked Roll20 ---------------------------------------------------------------------------------------------- */
const mutations = [];
const world = { characters: [], handouts: [], chat: [], created: [] };
const timers = [];
let attrReads = 0;
let handlers = {};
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
		const h = { name: props.name, notes: null, get: (k) => (k === "name" ? props.name : undefined), set: (k, v) => { if (k === "gmnotes") h.notes = v; else mutations.push(["handout.set", k]); } };
		world.handouts.push(h);
		return h;
	},
	findObjs: (q) => {
		if (q._type === "character") return world.characters.map((c) => ({ id: c.id, get: (k) => (k === "name" ? c.name : undefined), set: () => mutations.push(["character.set"]) }));
		if (q._type === "attribute") {
			attrReads++;
			const c = world.characters.find((x) => x.id === q._characterid);
			return c ? Object.keys(c.attrs).map((n) => ({
				get: (k) => (k === "name" ? n : k === "current" ? c.attrs[n] : undefined),
				set: () => mutations.push(["attr.set", n]), setWithWorker: () => mutations.push(["attr.setWithWorker", n]), remove: () => mutations.push(["attr.remove", n]),
			})) : [];
		}
		if (q._type === "handout") return world.handouts.filter((h) => h.name === q.name);
		return [];
	},
};
vm.createContext(ctx);
try { vm.runInContext(src, ctx, { filename: "migrationReport.js" }); }
catch (e) { console.log("FAIL test_migration_report: the script threw at load: " + e.message); process.exit(1); }
const api = ctx.module.exports;
ok(typeof handlers.ready === "function", "L0 the script registers on('ready')");
handlers.ready();
ok(typeof handlers["chat:message"] === "function", "L0 the ready handler registers the chat handler");
const D = api.DATA;
(D.stamps || []).forEach((s) => ok(api.STAMP_LABELS[s.attr], `D2 the stamp ${s.attr} has no label in STAMP_LABELS`));
ok((D.stamps || []).length >= 6, `D2 only ${(D.stamps || []).length} stamps in the data block`);

/* ---- fixtures --------------------------------------------------------------------------------------------------- */
const stamped = Object.fromEntries((D.stamps || []).map((s) => [s.attr, s.want[s.want.length - 1]]));
const heavy = Object.keys(D.weaponSetup || {})[0];
const career = Object.keys(D.retiredCareerTalents || {})[0], careerTalent = career && D.retiredCareerTalents[career][0];
const race = Object.keys(D.retiredAncestryTalents || {})[0], raceTalent = race && D.retiredAncestryTalents[race][0];
const [rcCareer, rcSkills] = Object.entries(D.retiredCareerSkills || {})[0] || [];
const [rbBg, rbSkills] = Object.entries(D.retiredBackgroundSkills || {})[0] || [];
/* a gear section with a revision: a row holding a changed preset with no revision date, and a row holding a retired one (Todo 57) */
const gearKey = Object.keys(D.gearRevisions || {}).find((k) => D.gearRevisions[k].retired.length);	/* the first section with both */
const gearSec = (D.gearRevisions || {})[gearKey] || { repeating: "", preset: "", latest: {}, retired: [""] };
/* a fixed gear row not yet moved to an added row (Todo 190) */
const [fixKey, fixSec] = Object.entries(D.fixedGearRows || {})[0] || [ "", { preset: "", typed: [] } ];
const gearChanged = Object.keys(gearSec.latest).find((k) => !gearSec.retired.includes(k));
/* a row holding an item a rules update moved to another section (Todo 57) */
const moveSec = Object.values(D.gearMoves || {})[0] || { repeating: "", preset: "", keys: [""] };
/* cyberware (Todo 62): a Neuralware row holding a changed preset with no revision date, the optics slot holding the retired Veil Sight,
   and an Internal row holding a moved implant */
const cyRev = (D.cyberRevisions || {}).neuralware || { latest: {}, retired: [] };
const cyChanged = Object.keys(cyRev.latest).find((k) => !cyRev.retired.includes(k));
const cyOptRetired = (((D.cyberRevisions || {}).cyberopticsmods || {}).retired || [])[0];
const cyMoved = (((D.cyberMoves || {}).internal || {}).keys || [])[0];
const newChar = { id: "c1", name: "Ada New", attrs: { ...stamped, sheet_build: "2026-12-29", xp_credits_sync_stamp: "1", background_xp: "0", arcanesupply_qty: "1" } };
const oldChar = { id: "c2", name: "Bram Old", attrs: {
	sheet_build: "2026-11-02",
	skill_pool_rules: "1",	/* the legacy formula; every other stamp is absent */
	"repeating_majorwounds_-mw1_mw_type": "physical",	/* a wound row from before the P box (Todo 188) */
	[D.renamedAncestryTalents[0]]: "1",
	[`${fixKey}1_${fixSec.preset}`]: "an_item",
	skill_points_talent_refund: "15",
	background_xp: "30",
	[`cs_${rcCareer}_${rcSkills[0]}_mdr_checkbox`]: "1",
	background_choice: rbBg, [`bg_${rbSkills[0]}_mdr_checkbox`]: "1",
	"repeating_weaponsmdr_-ab1_weapon_preset_heavy_mdr": heavy,
	"repeating_weaponsmdr_-ab2_weapon_category_mdr": "tranq",
	"repeating_grenadesmdr_-eg1_grenade_preset_mdr": "flashbang_grenade",	/* Todo 56 */
	"repeating_safehouses_-sh1_safehouse_tier": "streets",
	[`${career}_${careerTalent}`]: "1",
	[`${race}_${raceTalent}`]: "1",
	"repeating_weaponsmdr_-ab1_weapon_ammo_type_mdr": D.retiredAmmoKeys[0],
	"repeating_vehiclemodgear_-vm1_vmod_preset": D.retiredVehicleMods[0],
	"repeating_ledger_-lg1_ledger_choice": D.retiredLedgerChoices[0],
	[`${gearSec.repeating}_-gr0_${gearSec.preset}`]: gearChanged, [`${gearSec.repeating}_-gr1_${gearSec.preset}`]: gearSec.retired[0],
	[`${moveSec.repeating}_-gm1_${moveSec.preset}`]: moveSec.keys[0],
	[`repeating_${D.mergedGearSections[0]}manual_-gt1_${D.mergedGearSections[0]}_name_mdr`]: "A typed radio",	/* Todo 57 */
	strain_meter_1: "1",
	"repeating_neuralware_-cn1_neu_preset": cyChanged, cyberoptics_mod1_preset: cyOptRetired, "repeating_internal_-ci1_int_preset": cyMoved,
} };
/* Same attrs, but converted: what an older character holds after it is opened */
const openedChar = { id: "c3", name: "Cass Opened", attrs: { ...oldChar.attrs, [D.renamedAncestryTalents[0]]: "0", [`${fixKey}1_${fixSec.preset}`]: "", mw_protected_migrated: "1", skill_points_talent_refund: "0",
	background_xp: "0", xp_credits_sync_stamp: "1", [`cs_${rcCareer}_${rcSkills[0]}_mdr_checkbox`]: "0", [`bg_${rbSkills[0]}_mdr_checkbox`]: "0",
	"repeating_grenadesmdr_-eg1_grenade_rev_mdr": D.weaponRevisions.explosives.flashbang_grenade,
	"repeating_weaponsmdr_-ab1_weapon_rev_mdr": (D.weaponRevisions.latest[heavy] || D.weaponRevisions.base),	/* Todo 56 */
	"repeating_weaponsmdr_-ab1_weapon_setup_rule_mdr": D.weaponSetup[heavy], "repeating_weaponsmdr_-ab2_weapon_category_mdr": "handgun",
	"repeating_safehouses_-sh1_safehouse_tier": "low", [`${career}_${careerTalent}`]: "0", [`${race}_${raceTalent}`]: "0",
	"repeating_weaponsmdr_-ab1_weapon_ammo_type_mdr": "standard", "repeating_vehiclemodgear_-vm1_vmod_preset": "", "repeating_ledger_-lg1_ledger_choice": "xp_gained",
	[`${gearSec.repeating}_-gr0_${gearKey}_rev`]: gearSec.latest[gearChanged], [`${gearSec.repeating}_-gr1_${gearSec.preset}`]: "",
	[`${moveSec.repeating}_-gm1_${moveSec.preset}`]: "", strain_dose_count: "1",
	"repeating_neuralware_-cn1_neu_rev": cyRev.latest[cyChanged], cyberoptics_mod1_preset: "", "repeating_internal_-ci1_int_preset": "" } };
Object.keys(openedChar.attrs).filter((n) => /^repeating_[a-z]+manual_-gt1_/.test(n)).forEach((n) => { delete openedChar.attrs[n]; });	/* the moved typed row */
world.characters.push(newChar, oldChar, openedChar);

/* F: the findings */
const ids = (rep) => rep.findings.map((f) => f.id).sort();
const repNew = api.analyseCharacter(newChar.name, newChar.attrs);
ok(repNew.findings.length === 0, `F1 a new character holds nothing, but the report finds: ${ids(repNew).join(", ")}`);
const repOld = api.analyseCharacter(oldChar.name, oldChar.attrs);
const wantOld = [...(D.stamps || []).map((s) => `stamp:${s.attr}`), "renamed_ancestry_talents", "tranq_category", "fixed_gear_rows", "talent_skill_refund", "background_xp",
	"xp_credits_sync", "retired_career_skills", "retired_background_skills", "setup_rule", "safehouse_streets", "retired_career_talents", "retired_ancestry_talents",
	"retired_ammo_keys", "retired_vehicle_mods", "retired_ledger_rows", "gear_revisions", "retired_gear", "gear_moved", "merged_manual_rows", "strain_dose_count", "weapon_revisions", "cyber_revisions", "retired_cyber", "cyber_moved", "major_wound_protection"].sort();
ok(JSON.stringify(ids(repOld)) === JSON.stringify(wantOld), `F2 an older character's findings are ${ids(repOld).join(", ")}; want ${wantOld.join(", ")}`);
const weaponFinding = (repOld.findings.find((f) => f.id === "weapon_revisions") || { items: [] });
ok(JSON.stringify(weaponFinding).includes(heavy) && JSON.stringify(weaponFinding).includes("flashbang_grenade"), `F2 the weapon finding names the weapon and the explosive: ${JSON.stringify(weaponFinding)}`);
ok(repOld.build === "2026-11-02" && repOld.counts.rules === (D.stamps || []).length, `F2 the older character's build and rules count are ${repOld.build} and ${repOld.counts.rules}`);
const setupFinding = repOld.findings.find((f) => f.id === "setup_rule");
ok(setupFinding && setupFinding.items[0] === heavy, `F2 the setup finding names ${setupFinding && setupFinding.items}, not ${heavy}`);
const repOpened = api.analyseCharacter(openedChar.name, openedChar.attrs);
const leftOpened = ids(repOpened).filter((x) => !x.startsWith("stamp:"));
ok(leftOpened.length === 0, `F3 a converted older character should hold only its missing stamps, but also holds: ${leftOpened.join(", ")}`);
ok(api.analyseCharacter("Caps", { SKILL_SP_MODEL: "1" }).findings.every((f) => f.id !== "stamp:skill_sp_model"), "F4 attribute names are read without regard to case");

/* Y: yielding */
const send = (content, playerid = "gm") => handlers["chat:message"]({ type: "api", content, playerid });
attrReads = 0; world.chat.length = 0; timers.length = 0;
send("!migrationreport");
ok(attrReads === 0, `Y1 the command read ${attrReads} characters before yielding`);
ok(timers.length === 1, `Y1 the command scheduled ${timers.length} steps, not 1`);
ok(world.chat.length === 1 && /Checking 3 characters/.test(plain(world.chat[0])), `Y1 the command first says it is checking 3 characters: ${world.chat.map(plain).join(" | ")}`);
send("!migrationreport");
ok(/already running/.test(plain(world.chat[world.chat.length - 1])), "Y3 a second command while one runs is refused");
let steps = 0;
const chatBefore = world.chat.length;
while (timers.length && steps < 20) {
	const before = attrReads;
	timers.shift()();
	steps++;
	ok(attrReads - before === 1, `Y2 step ${steps} read ${attrReads - before} characters, not 1`);
	if (timers.length) ok(world.chat.length === chatBefore, `Y4 the report was sent before the last character, at step ${steps}`);
}
ok(steps === 3, `Y2 the report took ${steps} steps for 3 characters`);
ok(!api.isRunning(), "Y3 the report is still marked running after it finished");
const out = plain(world.chat.slice(chatBefore).join("\n"));

/* O: the output */
ok(/3 characters checked/.test(out), "O1 the summary says 3 characters were checked");
ok(/newest build any of them was opened at is 2026-12-29/.test(out), "O1 the summary names the newest build a character was opened at");
ok(D.sheetBuild === undefined, "D3 the data block carries no sheet build, which would tie the report to every sheet delivery");
ok(/Bram Old\s*2026-11-02/.test(out) || /Bram Old[\s\S]{0,40}2026-11-02/.test(out), "O1 the summary shows Bram Old's build");
ok(/Gear or armor fixed row not yet moved to an added row \(migrateFixedGearRows\): 1\b/.test(out), "O2 the fixed gear row item counts 1 character");
ok(/Spell under a renamed key \(retiredSpellKeyMap\): none/.test(out), "O2 an item no character holds reads none");
ok(new RegExp(`skill_sp_model[^:]*: 2\\b`).test(out), "O2 two characters lack skill_sp_model");
ok(!/Bram Old, last opened/.test(out), "O3 the summary alone prints no character's full list");
world.chat.length = 0;
send("!migrationreport bram");
while (timers.length) timers.shift()();
const detail = plain(world.chat.join("\n"));
ok(/Bram Old, last opened at build 2026-11-02/.test(detail) && new RegExp(heavy).test(detail), "O3 a name prints that character's full list, with its weapon");
ok(!/Ada New, last opened/.test(detail), "O3 a name prints only the matching character");

/* R: read only */
ok(mutations.length === 0, `R1 the report changed something: ${JSON.stringify(mutations)}`);
ok(world.created.length === 0, "R1 the report created an object without --handout");
world.chat.length = 0;
send("!migrationreport", "player1");
ok(world.chat.length === 0 && timers.length === 0, "R2 a player's command is ignored");
send("!migrationreport --handout");
while (timers.length) timers.shift()();
ok(world.created.length === 1 && world.created[0][0] === "handout" && world.created[0][1].inplayerjournals === "", "R3 --handout creates one GM-only handout");
ok(world.handouts[0] && /Bram Old, last opened/.test(plain(world.handouts[0].notes)), "R3 the handout holds every character's full list");
ok(mutations.length === 0, `R3 the handout run changed something: ${JSON.stringify(mutations)}`);
ok(!/\bset(WithWorker)?\(|\.remove\(/.test(src.replace(/h\.set\("gmnotes"/g, "")), "R4 the script source calls set, setWithWorker or remove");

if (fails.length) {
	console.log(`FAIL test_migration_report: ${fails.length} problem(s)`);
	fails.forEach((f) => console.log("  " + f));
	process.exit(1);
}
console.log("PASS test_migration_report: the data block matches the sheet, the findings for new, older and converted characters, one character per step, read only, and the output");
