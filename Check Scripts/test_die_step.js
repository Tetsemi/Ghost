#!/usr/bin/env node
/* The damage die step-down (Todo 48, ruled 2026-12-21; Volume II, Weapons): d12 -> d10 -> d8 -> d6 -> d4 -> d3, and a d3 cannot be reduced
 * further. A die with nothing below it on the ladder stays as it is, so a die off the ladder never steps up. Executes the worker.
 * Usage: node test_die_step.js ghost_of_arcadia.html */
const fs = require("fs");
const html = fs.readFileSync(process.argv[2] || "ghost_of_arcadia.html", "utf8");
const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const say = console.log.bind(console); console.log = () => {};
Object.assign(globalThis, { on() {}, getAttrs() {}, setAttrs() {}, getSectionIDs() {}, getSectionIDsOrdered() {}, removeRepeatingRow() {}, generateRowID: () => "-x",
	getTranslationByKey: (k) => k, getTranslationLanguage: () => "en", setTranslation() {}, startRoll() {}, finishRoll() {} });
let m;
try { m = new Function(worker + "\nreturn { DIE_STEPS, stepDownDie, computeEffectiveDamage };")(); }
catch (e) { say("FAIL — worker threw at load:\n  " + e.message); process.exit(1); }
const fails = [];
const eq = (g, w, what) => { if (JSON.stringify(g) !== JSON.stringify(w)) fails.push(`${what}: got ${JSON.stringify(g)} want ${JSON.stringify(w)}`); };
eq(m.DIE_STEPS, [3, 4, 6, 8, 10, 12], "the ladder is d3 to d12");
eq([12, 10, 8, 6, 4].map(m.stepDownDie), [10, 8, 6, 4, 3], "each die steps one rung down, d4 to d3");
eq(m.stepDownDie(3), 3, "a d3 cannot be reduced further");
eq(m.stepDownDie("6"), 4, "a stored string die steps too");
eq(m.stepDownDie(2), 2, "a die below the ladder never steps up");
eq(m.stepDownDie(20), 12, "a die above the ladder steps to the top rung");
const ap = Object.keys(m.computeEffectiveDamage(1, 4, 0, "ap_rounds", "1", "w", "w")).length > 0 ? m.computeEffectiveDamage(1, 4, 0, "ap_rounds", "1", "w", "w") : {};
eq([ap.w_damage, ap.w_dicesize], ["1d3", 3], "AP rounds on a d4 weapon roll a d3, not a d2");
if (fails.length) { say("FAIL (" + fails.length + ")\n  - " + fails.join("\n  - ")); process.exit(1); }
say("PASS — the damage die steps down d12 to d3 and stops at d3");
