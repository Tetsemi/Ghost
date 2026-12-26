#!/usr/bin/env node
/* The Sec. Career Skill -> XP line on the Skill Point Tracker has one writer (Todo 141). Executes the worker.
 *   X1  the XP Ledger watcher does not write xpledger_skill_point_lost: a Car. Sec. Skill -> XP row explains a conversion and changes no total
 *   X2  recalcSkillPointsRemaining writes it from the secondary career rows' Skill->XP boxes
 *   X3  no other statement in the worker writes it (comments stripped)
 * Usage: node test_skill_xp_line.js ghost_of_arcadia.html */
const fs = require("fs");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const raw = fs.readFileSync(htmlPath, "utf8").replace(/\r/g, "");
const worker = raw.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const say = console.log.bind(console); console.log = () => {};
const fails = [];
const eq = (g, w, what) => { if (JSON.stringify(g) !== JSON.stringify(w)) fails.push(`${what}: got ${JSON.stringify(g)} want ${JSON.stringify(w)}`); };

let S = {}, IDS = {}, H = {};
Object.assign(globalThis, {
	on: (events, fn) => events.split(/\s+/).filter(Boolean).forEach((e) => (H[e] = H[e] || []).push(fn)),
	getAttrs: (ks, cb) => cb(Object.fromEntries(ks.map((k) => [k, S[k] !== undefined ? S[k] : ""]))),
	setAttrs: (o, a, b) => { for (const k in o) S[k] = String(o[k]); const done = typeof a === "function" ? a : b; if (done) done(); },
	getSectionIDs: (s, cb) => cb((IDS[s] || []).slice()), getSectionIDsOrdered: (s, cb) => cb([]),
	removeRepeatingRow() {}, generateRowID: () => "-x",
	getTranslationByKey: (k) => k, getTranslationLanguage: () => "en", setTranslation() {}, startRoll() {}, finishRoll() {},
});
let m;
try {
	m = new Function(worker + "\nreturn { recalcSkillPointsRemaining };")();
} catch (e) { say("FAIL — worker threw at load:\n  " + e.message); process.exit(1); }

/* ── X1 ── */
const ledger = (H["change:repeating_ledger:ledger_choice"] || []).find((fn) => /aggregates/.test(String(fn)));
eq(typeof ledger, "function", "X1 the XP Ledger watcher is registered");
if (ledger) {
	IDS = { repeating_ledger: ["-l1", "-l2"] };
	S = { xpledger_skill_point_lost: "5", "repeating_ledger_-l1_ledger_choice": "skill_xp", "repeating_ledger_-l1_ledger_choice_value": "13",
		"repeating_ledger_-l2_ledger_choice": "xp_gained", "repeating_ledger_-l2_ledger_choice_value": "40" };
	/* fired from the XP Gained row: a player's pick of skill_xp is itself refused since Todo 143, so the existing row is the case to check */
	ledger({ sourceAttribute: "repeating_ledger_-l2_ledger_choice_value", sourceType: "player", newValue: "40" });
	eq([S.xpledger_skill_point_lost, S.xpledger_gained_xp], ["5", "40"], "X1 a Car. Sec. Skill -> XP row of 13 leaves the line at 5; XP Gained still totals");
}

/* ── X2 ── */
IDS = { repeating_secondarycareer: ["-r1", "-r2"], repeating_skillsmdr: [] };
S = { char_creation_lock: "1", "repeating_secondarycareer_-r1_secondary_career_skill_to_xp": "13", "repeating_secondarycareer_-r2_secondary_career_skill_to_xp": "4" };
m.recalcSkillPointsRemaining();
eq(S.xpledger_skill_point_lost, "17", "X2 the line is the sum of the career rows' Skill->XP boxes");

/* ── X3 ── */
const code = worker.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");
eq((code.match(/xpledger_skill_point_lost\s*:/g) || []).length, 1, "X3 one statement writes xpledger_skill_point_lost");

if (fails.length) { say(`FAIL — ${fails.length}:`); fails.forEach((f) => say("   " + f)); process.exit(1); }
say("PASS — test_skill_xp_line: the Sec. Career Skill -> XP line has one writer, the career rows.");
