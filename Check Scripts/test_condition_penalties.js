#!/usr/bin/env node
/* Condition penalties (Todo 45 and 46, ruled 2026-12-21; Volume I, Core Rules, Exceptional Penalties; Volume II, Combat Conditions).
 *  - Bloodied and Tired start BELOW half maximum: exactly half is not Bloodied or Tired (PC dice modifier, NPC rows, the status slots).
 *  - The ordinary modifier is held to ±20, the exceptional penalties (Majorly Wounded, Bloodied, Tired, -10 each) are added in full, and the
 *    final value is never worse than -30. Positive ordinary bonuses still offset the penalties.
 * Executes the worker with a getAttrs/setAttrs store.
 * Usage: node test_condition_penalties.js ghost_of_arcadia.html */
const fs = require("fs");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const html = fs.readFileSync(htmlPath, "utf8");
const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const say = console.log.bind(console); console.log = () => {};
const fails = [];
const eq = (g, w, what) => { if (JSON.stringify(g) !== JSON.stringify(w)) fails.push(`${what}: got ${JSON.stringify(g)} want ${JSON.stringify(w)}`); };

let S = {};
Object.assign(globalThis, {
	on() {},
	getAttrs: (ks, cb) => cb(Object.fromEntries(ks.map((k) => [k, S[k] !== undefined ? S[k] : ""]))),
	setAttrs: (o, a, b) => { for (const k in o) S[k] = String(o[k]); const done = typeof a === "function" ? a : b; if (done) done(); },
	getSectionIDs: (s, cb) => cb([]), getSectionIDsOrdered: (s, cb) => cb([]), removeRepeatingRow() {}, generateRowID: () => "-x",
	getTranslationByKey: (k) => k, getTranslationLanguage: () => "en", setTranslation() {}, startRoll() {}, finishRoll() {},
});
let m;
try { m = new Function(worker + "\nreturn { finalDiceModifier, ORDINARY_MODIFIER_LIMIT, FINAL_PENALTY_FLOOR, recalcDiceModifier, recalcMinionDiceModifier };")(); }
catch (e) { say("FAIL — worker threw at load:\n  " + e.message); process.exit(1); }

eq([m.ORDINARY_MODIFIER_LIMIT, m.FINAL_PENALTY_FLOOR], [20, -30], "the ordinary limit and the final floor");
/* the book's examples */
eq(m.finalDiceModifier(-30, -20), -30, "Drift: ordinary -30 held to -20, then -20 more, stops at -30");
eq(m.finalDiceModifier(0, -30), -30, "Bloodied, Majorly Wounded and Tired with nothing else sit at exactly -30");
eq(m.finalDiceModifier(20, -30), -10, "a +20 ordinary bonus still offsets the penalties");
eq(m.finalDiceModifier(30, 0), 20, "the ordinary bonus is held to +20");
eq(m.finalDiceModifier(-10, -10), -20, "small totals are untouched");

const pc = (st) => { S = Object.assign({ dice_modifier_manual: "0", major_wounds_checkbox: "0", hp: "20", pulphp_max: "20", strain: "20", strain_max: "20" }, st); m.recalcDiceModifier(); return [S.dice_modifier_checkbox, S.bloodied_css, S.strained_css]; };
eq(pc({ hp: "10" }), ["0", "0", "0"], "PC: HP at exactly half is not Bloodied");
eq(pc({ hp: "9" }), ["-10", "1", "0"], "PC: HP below half is Bloodied");
eq(pc({ strain: "10" }), ["0", "0", "0"], "PC: Strain at exactly half is not Tired");
eq(pc({ strain: "9" }), ["-10", "0", "1"], "PC: Strain below half is Tired");
eq(pc({ hp: "9", strain: "9", major_wounds_checkbox: "1" }), ["-30", "1", "1"], "PC: all three conditions reach -30 (the old cap was -20)");
eq(pc({ hp: "9", strain: "9", major_wounds_checkbox: "1", dice_modifier_manual: "-20" }), ["-30", "1", "1"], "PC: never worse than -30");
eq(pc({ hp: "9", strain: "9", dice_modifier_manual: "20" }), ["0", "1", "1"], "PC: a +20 manual bonus offsets two conditions");

const R = "repeating_minion_-r_";
const npc = (st) => { S = Object.assign({ dice_modifier_manual: "0", [`${R}minionhp`]: "20", [`${R}minionhp_max`]: "20", [`${R}minionmp`]: "20", [`${R}minionmp_max`]: "20", [`${R}minion_major_wounds_checkbox`]: "0" }, st); m.recalcMinionDiceModifier("-r"); return [S[`${R}minion_dice_modifier_checkbox`], S[`${R}minion_bloodied_css`], S[`${R}minion_strained_css`]]; };
eq(npc({ [`${R}minionhp`]: "10", [`${R}minionmp`]: "10" }), ["0", "0", "0"], "NPC: exactly half is neither Bloodied nor Tired");
eq(npc({ [`${R}minionhp`]: "9", [`${R}minionmp`]: "9", [`${R}minion_major_wounds_checkbox`]: "1" }), ["-30", "1", "1"], "NPC: all three conditions reach -30");

/* the Volume II conditions the sheet was missing (Todo 71): each has an entry, a label and rules text */
{	const cm = new Function(worker + "\nreturn conditionsDataMap;")();
	const TR = JSON.parse(fs.readFileSync(require("path").join(require("path").dirname(htmlPath), "translation.json"), "utf8"));
	[["bleeding", "Bleeding"], ["majorly_wounded", "Majorly Wounded"], ["unconscious", "Unconscious"]].forEach(([k, label]) => {
		const e = cm[k];
		eq(e ? [TR[e.name_key], !!TR[e.rule_text_key], e.source.doc] : null, [label, true, "field_reference-u"], `the ${label} condition exists with its label, rules text and Volume II stamp`);
	});
}

/* the status slots and MOV use the same threshold */
eq(/hp <= hpMax \/ 2|strain <= strainMax \/ 2|mp <= mpMax \/ 2|curStrain <= maxStrain \/ 2/.test(worker), false, "no Bloodied or Tired check uses at-or-below half");

if (fails.length) { say("FAIL (" + fails.length + ")\n  - " + fails.join("\n  - ")); process.exit(1); }
say("PASS — Bloodied and Tired start below half; ordinary modifier held to ±20, conditions added in full, final floor -30 (PC and NPC)");
