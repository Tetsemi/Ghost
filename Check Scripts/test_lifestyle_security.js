#!/usr/bin/env node
/* Lifestyle security (Todo 49, ruled 2026-12-22; Volume II, Downtime and Lifestyles): only the best paid security package counts toward the
 * residence DT (Basic +5, Enhanced +10, Private +20); every ticked package is still paid for. Executes recalcLifestyleTotals with no
 * safehouses, features or amenities.
 * Usage: node test_lifestyle_security.js ghost_of_arcadia.html */
const fs = require("fs");
const html = fs.readFileSync(process.argv[2] || "ghost_of_arcadia.html", "utf8");
const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const say = console.log.bind(console); console.log = () => {};
let S = {};
Object.assign(globalThis, {
	on() {},
	getAttrs: (ks, cb) => cb(Object.fromEntries(ks.map((k) => [k, S[k] !== undefined ? S[k] : ""]))),
	setAttrs: (o, a, b) => { for (const k in o) S[k] = String(o[k]); const done = typeof a === "function" ? a : b; if (done) done(); },
	getSectionIDs: (s, cb) => cb([]), getSectionIDsOrdered: (s, cb) => cb([]), removeRepeatingRow() {}, generateRowID: () => "-x",
	getTranslationByKey: (k) => k, getTranslationLanguage: () => "en", setTranslation() {}, startRoll() {}, finishRoll() {},
});
let m;
try { m = new Function(worker + "\nreturn { recalcLifestyleTotals };")(); }
catch (e) { say("FAIL — worker threw at load:\n  " + e.message); process.exit(1); }
const fails = [];
const eq = (g, w, what) => { if (JSON.stringify(g) !== JSON.stringify(w)) fails.push(`${what}: got ${JSON.stringify(g)} want ${JSON.stringify(w)}`); };
const run = (b, e, p) => {
	S = { lifestyle_dt_tier_mdr: "+2", lifestyle_dt_district_mdr: "0", lifestyle_final_cost_mdr: "0", lifestyle_split: "1",
		lifestyle_sec_basic: b ? "1" : "0", lifestyle_sec_enhanced: e ? "1" : "0", lifestyle_sec_private: p ? "1" : "0" };
	m.recalcLifestyleTotals();
	return [S.lifestyle_dt_security_mdr, S.lifestyle_dt_total_mdr, S.lifestyle_security_total_mdr];
};
eq(run(0, 0, 0).slice(0, 2), ["0", "+2"], "no security: no DT");
eq(run(1, 0, 0).slice(0, 2), ["+5", "+7"], "Basic alone: +5");
eq(run(1, 1, 0).slice(0, 2), ["+10", "+12"], "Basic and Enhanced: only Enhanced counts (+10, not +15)");
eq(run(1, 1, 1).slice(0, 2), ["+20", "+22"], "all three: only Private counts (+20, not +35)");
eq(run(0, 1, 1).slice(0, 2), ["+20", "+22"], "Enhanced and Private: only Private counts");
const allCost = run(1, 1, 1)[2], privCost = run(0, 0, 1)[2];
eq(allCost !== privCost, true, "every ticked package is still paid for");
eq(/17[,.]?000/.test(allCost), true, `all three cost 17,000 Cr a month (got ${allCost})`);

if (fails.length) { say("FAIL (" + fails.length + ")\n  - " + fails.join("\n  - ")); process.exit(1); }
say("PASS — only the best security package counts toward the residence DT, and every ticked package is still paid for");
