#!/usr/bin/env node
/*
 * Ghost of Arcadia — the firing-mode penalty is dice only (Todo 110, 2026-12-23).
 *
 * Burst Fire and Full Auto cost penalty dice (computeWeaponDice); the flat attrs weapon_mode_penalty_mdr and
 * weapon1_mdr_mode_penalty stay in the roll strings at 0. Until 2026-12-23 initWeaponComputedAttrs wrote -10 per die
 * on open while every other writer wrote 0, so the on-open value hung on which write landed last.
 *   M1  every worker write of either attr is the literal 0
 *   M2  executed: initWeaponComputedAttrs on a Burst Fire and a Full Auto row writes 0 for both
 *
 * Usage: node test_weapon_mode_penalty.js ghost_of_arcadia.html
 */
const fs = require("fs");
const html = fs.readFileSync(process.argv[2] || "ghost_of_arcadia.html", "utf8").replace(/\r/g, "");
const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const code = worker.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const fails = [];

/* M1 — `...mode_penalty_mdr"] = X`, `...mode_penalty_mdr`] = X`, `"...mode_penalty_mdr"]: X` and `weapon1_mdr_mode_penalty: X` */
let writes = 0;
for (const m of code.matchAll(/(weapon_mode_penalty_mdr["`]\]|weapon1_mdr_mode_penalty)\s*[:=]\s*([^,;\n]+)/g)) {
	writes++;
	if (m[2].trim() !== "0") fails.push(`M1: a write of ${m[1].replace(/["`\]]/g, "")} is ${JSON.stringify(m[2].trim())}, want 0`);
}
if (writes < 5) fails.push(`M1: found ${writes} writes of the mode penalty attrs, expected at least 5; the pattern no longer matches the code`);

/* M2 — execute the init */
const say = console.log.bind(console); console.log = () => {};
let S = {};
const ids = ["-bf", "-fa"];
Object.assign(globalThis, {
	on() {}, getAttrs: (ks, cb) => cb(Object.fromEntries(ks.map((k) => [k, S[k] !== undefined ? S[k] : ""]))),
	setAttrs: (o, a, b) => { for (const k in o) S[k] = String(o[k]); const d = typeof a === "function" ? a : b; if (d) d(); },
	getSectionIDs: (s, cb) => cb(s === "repeating_weaponsmdr" ? ids.slice() : []), getSectionIDsOrdered: (s, cb) => cb([]),
	removeRepeatingRow() {}, generateRowID: () => "-x", getTranslationByKey: (k) => k, getTranslationLanguage: () => "en",
	setTranslation() {}, startRoll() {}, finishRoll() {},
});
let init;
try { init = new Function(worker + "\nreturn initWeaponComputedAttrs;")(); }
catch (e) { say("FAIL — worker threw at load:\n  " + e.message); process.exit(1); }
S = { "repeating_weaponsmdr_-bf_weapon_mode_mdr": "bf", "repeating_weaponsmdr_-fa_weapon_mode_mdr": "fa" };
try { init(); } catch (e) { fails.push("M2: initWeaponComputedAttrs threw: " + e.message); }
for (const id of ids) {
	const v = S[`repeating_weaponsmdr_${id}_weapon_mode_penalty_mdr`];
	if (v !== "0") fails.push(`M2: initWeaponComputedAttrs wrote ${JSON.stringify(v)} for the ${id.slice(1).toUpperCase()} row, want "0"`);
}

if (fails.length) { say("FAIL (" + fails.length + ")\n  - " + fails.join("\n  - ")); process.exit(1); }
say(`PASS — the firing-mode penalty is dice only: all ${writes} writes of the flat attrs are 0, and the on-open init writes 0 for BF and FA`);
