#!/usr/bin/env node
/* Lifestyle security (Todo 49, ruled 2026-12-22; Volume II, Downtime and Lifestyles): a residence has one security package, and the best paid
 * package sets the DT (Basic +5, Enhanced +10, Private +20). Executes the worker:
 *  - the real change watcher: ticking a package unticks the other two; unticking leaves the others alone;
 *  - recalcLifestyleTotals: the DT and the monthly cost come from the one package; a character saved with more than one ticked keeps the best,
 *    and the others are unticked.
 * Usage: node test_lifestyle_security.js ghost_of_arcadia.html */
const fs = require("fs");
const html = fs.readFileSync(process.argv[2] || "ghost_of_arcadia.html", "utf8");
const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const say = console.log.bind(console); console.log = () => {};
const H = {};
let S = {};
const fire = (attr, val) => { S[attr] = val; (H[`change:${attr}`] || []).forEach((h) => h({ sourceAttribute: attr, newValue: val })); };
Object.assign(globalThis, {
	on: (evs, fn) => String(evs).split(/\s+/).filter(Boolean).forEach((e) => { (H[e] = H[e] || []).push(fn); }),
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
const base = () => ({ lifestyle_dt_tier_mdr: "+2", lifestyle_dt_district_mdr: "0", lifestyle_final_cost_mdr: "0", lifestyle_split: "1",
	lifestyle_sec_basic: "0", lifestyle_sec_enhanced: "0", lifestyle_sec_private: "0" });
const ticks = () => ["basic", "enhanced", "private"].map((k) => S[`lifestyle_sec_${k}`]);
const digits = (x) => String(x || "").replace(/[^0-9]/g, "");

S = base(); m.recalcLifestyleTotals();
eq([S.lifestyle_dt_security_mdr, S.lifestyle_dt_total_mdr], ["0", "+2"], "no security: no DT");
S = base(); fire("lifestyle_sec_basic", "1");
eq([ticks(), S.lifestyle_dt_security_mdr, digits(S.lifestyle_security_total_mdr)], [["1", "0", "0"], "+5", "1000"], "Basic: +5 at 1,000 Cr");
fire("lifestyle_sec_private", "1");
eq([ticks(), S.lifestyle_dt_security_mdr, S.lifestyle_dt_total_mdr, digits(S.lifestyle_security_total_mdr)], [["0", "0", "1"], "+20", "+22", "12000"], "ticking Private unticks Basic: +20 at 12,000 Cr");
fire("lifestyle_sec_enhanced", "1");
eq([ticks(), S.lifestyle_dt_security_mdr, digits(S.lifestyle_security_total_mdr)], [["0", "1", "0"], "+10", "4000"], "ticking a cheaper one replaces the dearer one too");
fire("lifestyle_sec_enhanced", "0");
eq([ticks(), S.lifestyle_dt_security_mdr, digits(S.lifestyle_security_total_mdr)], [["0", "0", "0"], "0", "0"], "unticking leaves no package");
/* a character saved before the change with several packages ticked */
S = Object.assign(base(), { lifestyle_sec_basic: "1", lifestyle_sec_enhanced: "1", lifestyle_sec_private: "1" });
m.recalcLifestyleTotals();
eq([ticks(), S.lifestyle_dt_security_mdr, digits(S.lifestyle_security_total_mdr)], [["0", "0", "1"], "+20", "12000"], "an old sheet with all three keeps Private only and pays for it alone");

if (fails.length) { say("FAIL (" + fails.length + ")\n  - " + fails.join("\n  - ")); process.exit(1); }
say("PASS — one security package per residence: ticking one unticks the others, and the DT and cost come from it alone");
