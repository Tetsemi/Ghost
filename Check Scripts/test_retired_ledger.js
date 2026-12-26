#!/usr/bin/env node
/* XP -> Reputation and XP -> Faction are retired (Todo 16, ruled 2026-12-19). Ally tiers rise by story, so neither can be bought with XP any more.
 * XP -> Allies is retired the same way (Todo 114, ruled 2026-12-24): an Ally's XP is its Contacts Cost, which the XP -> Allies Total sums. An old
 * XP -> Allies row is flagged read-only like the others but counts nothing, as it has not since 2026-03-19 (counting it would charge an Ally twice).
 * Car. Sec. Skill -> XP is retired as a player's pick (Todo 143, 2026-12-26): the same refusal and flag, counting nothing, but the sheet's own write
 * (the later-Career bundle's Ledger row) is not refused.
 * The two choices stay in the ledger select only so a row that already holds one can show its label. The CSS hides them from the dropdown; the ledger handler
 * refuses a new pick and puts the old value back; a row that already holds one carries ledger_retired_lock, is read-only history, and still counts against
 * XP remaining. The two tracker total rows and their two translation keys are gone. Executes the worker with a repeating-section store and the real handlers.
 * Usage: node test_retired_ledger.js ghost_of_arcadia.html ghost_of_arcadia.css   (translation.json is read from the same folder) */
const fs = require("fs");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const cssPath = process.argv[3] || htmlPath.replace(/[^\/\\]*$/, "ghost_of_arcadia.css");
const trPath = htmlPath.replace(/[^\/\\]*$/, "translation.json");
const html = fs.readFileSync(htmlPath, "utf8");
const css = fs.readFileSync(cssPath, "utf8");
const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const markup = html.replace(/<script type="text\/worker">[\s\S]*?<\/script>/, "");
const translation = JSON.parse(fs.readFileSync(trPath, "utf8"));
const say = console.log.bind(console); console.log = () => {};
const fails = [];
const eq = (g, w, what) => { if (JSON.stringify(g) !== JSON.stringify(w)) fails.push(`${what}: got ${JSON.stringify(g)} want ${JSON.stringify(w)}`); };

/* markup and translation */
eq(/xpledger_reputation_cost|xpledger_faction_cost|xp_to_rep_total-u|xp_to_factions_total-u/.test(markup), false, "the two tracker total rows are gone from the markup");
eq(["xp_to_rep_total-u", "xp_to_factions_total-u"].filter((k) => k in translation), [], "the two tracker total translation keys are gone");
eq([translation["ledger_xp_to_reputation-u"], translation["ledger_xp_to_faction-u"], translation["ledger_xp_to_allies-u"]], ["XP -> Reputation (retired)", "XP -> Faction (retired)", "XP → Allies (retired)"], "the select labels say retired");
eq(["xp_reputation", "xp_faction", "xp_allies"].map((v) => markup.includes(`<option value="${v}"`)), [true, true, true], "the retired options stay in the select so an old row can show its label");
const iRet = markup.indexOf('name="attr_ledger_retired_lock"'), iCred = markup.indexOf('name="attr_ledger_credits_lock"');
eq([iRet > 0, iCred > 0, iRet < iCred], [true, true, true], "the retired flag input sits before the credits flag input, so the credits rule's adjacent sibling still reaches the row");
eq(markup.slice(iCred).match(/^[^>]*>\s*<div class="sheet-repeating-ledger-row"/) !== null, true, "the credits flag input is still immediately followed by the ledger row");
/* css */
const bare = css.replace(/\/\*[\s\S]*?\*\//g, "");
const hasRule = (sel, decl) => bare.split("}").some((blk) => blk.includes(sel) && blk.includes(decl));
eq(hasRule('select[name="attr_ledger_choice"] option[value="xp_reputation"]', "display: none"), true, "css hides the retired options");
eq(hasRule('select[name="attr_ledger_choice"] option[value="xp_faction"]', "display: none"), true, "css hides the retired Faction option");
eq(hasRule('select[name="attr_ledger_choice"] option[value="xp_allies"]', "display: none"), true, "css hides the retired Allies option");
eq(hasRule('select[name="attr_ledger_choice"] option[value="skill_xp"]', "display: none"), true, "css hides the retired Car. Sec. Skill -> XP option");
eq(hasRule('input[name="attr_ledger_retired_lock"][value="1"] ~ .sheet-repeating-ledger-row select[name="attr_ledger_choice"] option[value="skill_xp"]', "display: block"), true, "css shows the Car. Sec. Skill -> XP option on a flagged row");
eq(hasRule('input[name="attr_ledger_bundle_lock"][value="1"] ~ .sheet-repeating-ledger-row select[name="attr_ledger_choice"] option[value="skill_xp"]', "display: block"), true, "css shows it on the bundle's own row before the retired flag is set");
eq(hasRule('input[name="attr_ledger_retired_lock"][value="1"] ~ .sheet-repeating-ledger-row select[name="attr_ledger_choice"] option[value="xp_allies"]', "display: block"), true, "css shows the Allies option on a flagged row");
eq(hasRule('input[name="attr_ledger_retired_lock"][value="1"] ~ .sheet-repeating-ledger-row select[name="attr_ledger_choice"] option[value="xp_reputation"]', "display: block"), true, "css shows the option on a flagged row");
eq(hasRule('input[name="attr_ledger_retired_lock"][value="1"] ~ .sheet-repeating-ledger-row {', "pointer-events: none") || hasRule('input[name="attr_ledger_retired_lock"][value="1"] ~ .sheet-repeating-ledger-row\n', "pointer-events: none"), true, "css makes a flagged row read-only");

/* worker */
let S = {}; const H = {}; let seq = 0;
const fire = (e, i) => (H[e] || []).slice().forEach((h) => h(i || {}));
const rowsOf = (section) => { const set = new Set(); Object.keys(S).forEach((k) => { const m = k.match(new RegExp(`^repeating_${section}_(.+?)_[a-z_]+$`)); if (m) set.add(m[1]); }); return [...set]; };
Object.assign(globalThis, {
	on: (e, f) => String(e).trim().split(/\s+/).forEach((k) => (H[k] = H[k] || []).push(f)),
	getAttrs: (ks, cb) => cb(Object.fromEntries(ks.map((k) => [k, S[k] !== undefined ? S[k] : ""]))),
	setAttrs: (o, a, b) => {
		const done = typeof a === "function" ? a : b, ev = [];
		for (const k in o) { const v = String(o[k]); if (S[k] !== v) { S[k] = v; const g = k.match(/^repeating_ledger_.+?_(ledger_[a-z_]+)$/); if (g) ev.push([g[1], k, v]); } }
		if (!(a && a.silent)) ev.forEach(([attr, k, v]) => fire(`change:repeating_ledger:${attr}`, { sourceAttribute: k, newValue: v }));
		if (done) done();
	},
	getSectionIDs: (s, cb) => cb(rowsOf(s.replace("repeating_", ""))),
	removeRepeatingRow: (p) => { Object.keys(S).forEach((k) => { if (k.startsWith(p + "_")) delete S[k]; }); },
	generateRowID: () => "-Row" + (++seq), getTranslationByKey: (k) => translation[k] || k, getTranslationLanguage: () => "en", setTranslation() {}, startRoll() {}, finishRoll() {},
});
let m;
try { m = new Function(worker + "\nreturn { syncLedgerRetiredLocks, RETIRED_LEDGER_CHOICES };")(); }
catch (e) { say("FAIL — worker threw at load:\n  " + e.message); process.exit(1); }
const ledger = (id, choice, xp) => { S[`repeating_ledger_${id}_ledger_choice`] = choice; S[`repeating_ledger_${id}_ledger_choice_value`] = String(xp); };
const edit = (id, attr, v) => { S[`repeating_ledger_${id}_${attr}`] = String(v); fire(`change:repeating_ledger:${attr}`, { sourceAttribute: `repeating_ledger_${id}_${attr}`, newValue: String(v) }); };
const flag = (id) => S[`repeating_ledger_${id}_ledger_retired_lock`];
eq(m.RETIRED_LEDGER_CHOICES.slice().sort(), ["skill_xp", "xp_allies", "xp_faction", "xp_reputation"], "the retired list holds exactly the four choices");
const aasM = worker.match(/\n(\t*)const afterAllSets = \(\) => \{([\s\S]*?)\n\1\};/);
if (!aasM) fails.push("afterAllSets was not found");
else if (!/\n\t*syncLedgerRetiredLocks\(\);/.test(aasM[2])) fails.push("syncLedgerRetiredLocks is not called on open");

/* 1. a retired pick on a new row is refused and put back, with and without the creation lock */
["0", "1"].forEach((lock) => {
	S = { char_creation_lock: lock };
	["xp_reputation", "xp_faction", "xp_allies", "skill_xp"].forEach((v, i) => {
		const id = `-n${lock}${i}`;
		ledger(id, "0", 0); S[`repeating_ledger_${id}_ledger_choice_value`] = "5";
		edit(id, "ledger_choice", v);
		eq(S[`repeating_ledger_${id}_ledger_choice`], "0", `lock ${lock}: picking ${v} is refused and put back`);
		eq(S.xpledger_reputation_cost + "/" + S.xpledger_faction_cost, "0/0", `lock ${lock}: a refused ${v} pick adds nothing to the totals`);
	});
	const id = `-ok${lock}`; ledger(id, "0", 0); S[`repeating_ledger_${id}_ledger_choice_value`] = "5";
	edit(id, "ledger_choice", "xp_attribute");
	eq(S[`repeating_ledger_${id}_ledger_choice`], "xp_attribute", `lock ${lock}: other choices are not refused`);
	const sid = `-sw${lock}`; ledger(sid, "0", 0);
	S[`repeating_ledger_${sid}_ledger_choice`] = "skill_xp";
	fire("change:repeating_ledger:ledger_choice", { sourceAttribute: `repeating_ledger_${sid}_ledger_choice`, newValue: "skill_xp", sourceType: "sheetworker" });
	eq(S[`repeating_ledger_${sid}_ledger_choice`], "skill_xp", `lock ${lock}: the sheet's own Car. Sec. Skill -> XP row (the later-Career bundle) is not refused`);
});

/* 2. rows that already hold a retired choice are flagged on open, stay, and keep counting */
S = {};
ledger("-r1", "xp_reputation", 4); ledger("-f1", "xp_faction", 6); ledger("-s1", "xp_skill", 2); ledger("-a1", "xp_allies", 10); ledger("-k1", "skill_xp", 5);
m.syncLedgerRetiredLocks();
eq([flag("-r1"), flag("-f1"), flag("-a1"), flag("-k1"), flag("-s1")], ["1", "1", "1", "1", undefined], "on open: the four retired rows are flagged, other rows are not touched");
eq(S["repeating_ledger_-k1_ledger_choice"], "skill_xp", "on open: an old Car. Sec. Skill -> XP row keeps its choice");
eq(S["repeating_ledger_-a1_ledger_choice"], "xp_allies", "on open: the old XP -> Allies row keeps its choice");
eq([S["repeating_ledger_-r1_ledger_choice"], S["repeating_ledger_-f1_ledger_choice"]], ["xp_reputation", "xp_faction"], "on open: the retired rows keep their choice");
fire("change:repeating_ledger:ledger_choice");
eq([S.xpledger_reputation_cost, S.xpledger_faction_cost], ["4", "6"], "the aggregates still sum the retired rows");
Object.assign(S, { background_xp: "50", xpledger_gained_xp: "0", xpledger_spells_cost: "0", xpledger_skill_point_gain: "2" });
fire("change:background_xp");
eq(S.xp_remaining, "38", "XP remaining still subtracts the retired Reputation and Faction rows (50 - 2 - 4 - 6), and the old 10 XP Allies and 5 Car. Sec. Skill -> XP rows not at all");
eq(S.xpledger_allies_cost === undefined || S.xpledger_allies_cost === "" || S.xpledger_allies_cost === "0", true, "the Ledger handler writes nothing to the XP -> Allies Total, which only Contacts sum");
/* 3. a flagged row's value edit is allowed to recompute (read-only is a CSS rule); deleting the row releases its XP */
Object.keys(S).forEach((k) => { if (k.startsWith("repeating_ledger_-f1_")) delete S[k]; });
fire("remove:repeating_ledger");
fire("change:background_xp");
eq([S.xpledger_faction_cost, S.xp_remaining], ["0", "44"], "deleting a retired row removes its cost from XP remaining");
/* 4. a row changed away from a retired choice (stale tab, API) drops the flag */
S["repeating_ledger_-r1_ledger_choice"] = "xp_skill"; fire("change:repeating_ledger:ledger_choice");
eq(flag("-r1"), "0", "a row no longer holding a retired choice loses the flag");

if (fails.length) { say("FAIL (" + fails.length + ")\n  - " + fails.join("\n  - ")); process.exit(1); }
say("PASS — retired ledger destinations (Reputation, Faction, Allies, Car. Sec. Skill -> XP): tracker rows and keys gone, picks refused with and without the lock, old rows flagged read-only, XP remaining unchanged");
