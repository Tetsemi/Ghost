#!/usr/bin/env node
/* STR with cyberware: the player edits the natural score (str_base) and the total is recalculated from it. Runs the worker with a
 * setAttrs that dispatches change events. Ruled 2026-12-16: arms average with the natural score even when that lowers it.
 * Usage: node test_str_natural.js ghost_of_arcadia.html */
const html = require("fs").readFileSync(process.argv[2] || "ghost_of_arcadia.html", "utf8");
const js = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const say = console.log.bind(console); console.log = () => {}; console.warn = () => {};
let S = {}, rows = { cyberlimbs: [], internal: [] }; const H = {};
const fire = (e, i) => (H[e] || []).slice().forEach((h) => h(i));
Object.assign(globalThis, {
	on: (e, f) => String(e).trim().split(/\s+/).forEach((k) => (H[k] = H[k] || []).push(f)),
	getAttrs: (ks, cb) => cb(Object.fromEntries(ks.map((k) => [k, S[k] !== undefined ? S[k] : ""]))),
	setAttrs: (o, a, b) => {
		const done = typeof a === "function" ? a : b, changed = [];
		for (const k in o) { const v = String(o[k]); if (S[k] !== v) { S[k] = v; changed.push(k); } }
		if (!(a && a.silent)) changed.forEach((k) => fire("change:" + k, { sourceAttribute: k, sourceType: "sheetworker" }));
		if (done) done();
	},
	getSectionIDs: (s, cb) => cb(rows[s.replace("repeating_", "")] || []),
	removeRepeatingRow() {}, generateRowID: () => "-x", getTranslationByKey: (k) => k, getTranslationLanguage: () => "en",
	setTranslation() {}, startRoll() {}, finishRoll() {},
});
const m = new Function(js + "\nregisterStatHandler();\nreturn { recalcCyberwareBonuses };")();
const fails = [];
const is = (name, str, base, aug) => {
	const got = [S.str, S.str_base, S.str_augmented_css].join(" / "), want = [str, base, aug].join(" / ");
	if (got !== want) fails.push(`${name}: STR / natural / augmented is ${got}, expected ${want}`);
};
const arms = (...ratings) => {
	rows.cyberlimbs = ratings.map((r, i) => `-a${i}`);
	ratings.forEach((r, i) => Object.assign(S, { [`repeating_cyberlimbs_-a${i}_limb_is_arm`]: "1", [`repeating_cyberlimbs_-a${i}_limb_str`]: String(r), [`repeating_cyberlimbs_-a${i}_limb_side`]: i ? "right" : "left" }));
	m.recalcCyberwareBonuses();
};
const type = (attr, value) => { S[attr] = value; fire("change:" + attr, { sourceAttribute: attr, sourceType: "player" }); };
S = { showracials: "human", str: "55", str_base: "55" };
arms();                    is("no cyberware", "55", "55", "0");
type("str", "63");         is("no cyberware, type STR 63", "65", "65", "0");
type("str", "55");
arms(0);                   is("arm without an enhancer", "55", "55", "0");
arms(70);                  is("one 70 arm", "62", "55", "1");
type("str_base", "45");    is("injury, natural 45", "57", "45", "1");
type("str_base", "53");    is("natural typed 53 rounds to 55", "62", "55", "1");
type("str_base", "");      is("natural emptied is restored", "62", "55", "1");
arms(70, 70);              is("second 70 arm", "70", "55", "1");
arms();                    is("arms removed", "55", "55", "0");
arms(60);                  type("str_base", "70");  is("weaker arm lowers STR", "65", "70", "1");
type("str_base", "60");    is("arm equal to natural is still augmented", "60", "60", "1");
Object.assign(S, { str: "72", str_base: "70", ct_str_bonus_total: "2", str_augmented_css: "" });
m.recalcCyberwareBonuses(); is("stale bonus heals on open", "65", "70", "1");
Object.assign(S, { showracials: "human", str: "45", str_base: "10", ct_str_bonus_total: "35", con: "50" });
fire("change:con", { sourceAttribute: "con", sourceType: "sheetworker" });
if (S.str_below_min_css !== "1") fails.push("natural STR 10 is not flagged below the minimum when cyberware lifts the total over it");
if (!/<span class="sheet-stat-total" name="attr_str"><\/span>/.test(html)) fails.push("the read-only STR total is missing");
if (S.str_natural_below_min_css !== "1") fails.push("the Natural box does not carry the below-minimum flag");
if (!/<input[^>]*name="attr_str_base" type="text"/.test(html)) fails.push("the Natural STR box is missing");
const aasM = js.match(/\n(\t*)const afterAllSets = \(\) => \{([\s\S]*?)\n\1\};/);	/* the body of afterAllSets, found by the function's own indentation */
if (!aasM) fails.push("afterAllSets was not found");
else if (!/\n\t*recalcCyberwareBonuses\(\);/.test(aasM[2])) fails.push("recalcCyberwareBonuses is not called on open");
if (fails.length) { say(`FAIL — ${fails.length}:`); fails.forEach((f) => say("   " + f)); process.exit(1); }
say("PASS — natural STR drives the total: arms, injuries, weaker arms, removal and on-open healing");
