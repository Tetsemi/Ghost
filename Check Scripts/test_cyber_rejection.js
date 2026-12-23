#!/usr/bin/env node
/*
 * Ghost of Arcadia — Cyber Rejection adds 1 Load per costed implant (Todo 30; Volume I, Perks and Flaws, optional playtest).
 *
 * Executes recalcCtVitalityTotal through its real watcher with Roll20 stubs:
 *   R1  without the Flaw, Vitality Used is the sum of the Vitality Costs and Vitality is POW minus it
 *   R2  with the Flaw, every implant whose Vitality Cost is above 0 adds 1: a manual cyberware row, a neuralware, internal
 *       and cyberlimb row, and the eye and ear items; a zero-cost row adds nothing
 *   R3  ticking and unticking the Flaw fires the recalc (change:flaw_cyber_rejection is watched)
 *   R4  Vitality never goes below 0
 *
 * Usage: node test_cyber_rejection.js ghost_of_arcadia.html
 */
const fs = require("fs");
const html = fs.readFileSync(process.argv[2] || "ghost_of_arcadia.html", "utf8").replace(/\r/g, "");
const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const say = console.log.bind(console); console.log = () => {};
const H = {};
let S = {};
let sections = {};
const fire = (attr, val) => {
	S[attr] = val;
	(H[`change:${attr}`] || []).forEach((h) => h({ sourceAttribute: attr, newValue: val, sourceType: "player" }));
};
Object.assign(globalThis, {
	on: (evs, fn) => String(evs).split(/\s+/).filter(Boolean).forEach((e) => { (H[e] = H[e] || []).push(fn); }),
	getAttrs: (ks, cb) => cb(Object.fromEntries(ks.map((k) => [k, S[k] !== undefined ? S[k] : ""]))),
	setAttrs: (o, a, b) => { for (const k in o) S[k] = String(o[k]); const d = typeof a === "function" ? a : b; if (d) d(); },
	getSectionIDs: (s, cb) => cb((sections[s] || []).slice()), getSectionIDsOrdered: (s, cb) => cb((sections[s] || []).slice()),
	removeRepeatingRow() {}, generateRowID: () => "-x", getTranslationByKey: (k) => k, getTranslationLanguage: () => "en",
	setTranslation() {}, startRoll() {}, finishRoll() {},
});
try { new Function(worker)(); }
catch (e) { say("FAIL — worker threw at load:\n  " + e.message); process.exit(1); }
const fails = [];
const eq = (got, want, what) => { if (String(got) !== String(want)) fails.push(`${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`); };

/* A character with POW 60 and one of each kind of implant, plus a zero-cost manual row. Costs: 2 + 0 + 3 + 1 + 4 + 2 + 1 = 13. */
const base = () => {
	sections = {
		repeating_ct:         ["-c1", "-c0"],
		repeating_neuralware: ["-n1"],
		repeating_internal:   ["-i1"],
		repeating_cyberlimbs: ["-l1"],
	};
	return {
		pow: "60",
		"repeating_ct_-c1_ct_vitality": "2", "repeating_ct_-c0_ct_vitality": "0",
		"repeating_neuralware_-n1_neu_vitality": "3", "repeating_neuralware_-n1_neu_neuralware_slots": "1",
		"repeating_internal_-i1_int_vitality": "1",
		"repeating_cyberlimbs_-l1_limb_vitality": "4",
		cyberoptics_vitality: "2", cyberaudio_vitality: "1",
		flaw_cyber_rejection: "0",
	};
};
if (!(H["change:flaw_cyber_rejection"] || []).length) fails.push("R3: nothing watches change:flaw_cyber_rejection");

S = base(); fire("pow", "60");
eq(S.ct_vitality_total, 13, "R1 Vitality Used without the Flaw");
eq(S.vitality, 47, "R1 Vitality without the Flaw (60 - 13)");

fire("flaw_cyber_rejection", "1");
eq(S.ct_vitality_total, 19, "R2/R3 Vitality Used with the Flaw (13 + 6 costed implants; the zero-cost row adds nothing)");
eq(S.vitality, 41, "R2/R3 Vitality with the Flaw (60 - 19)");

fire("flaw_cyber_rejection", "0");
eq(S.ct_vitality_total, 13, "R3 unticking the Flaw removes the surcharge");

S = base(); S.cyberoptics_vitality = "0"; S.cyberaudio_vitality = "0"; S.flaw_cyber_rejection = "1"; fire("pow", "60");
eq(S.ct_vitality_total, 14, "R2 with the Flaw and no eye or ear item (10 + 4 costed rows)");

S = base(); S.pow = "15"; S.flaw_cyber_rejection = "1"; fire("pow", "15");
eq(S.vitality, 0, "R4 Vitality floors at 0 (15 - 19)");

if (fails.length) { say("FAIL (" + fails.length + ")\n  - " + fails.join("\n  - ")); process.exit(1); }
say("PASS — Cyber Rejection adds 1 Load per implant with a Vitality Cost, only while ticked; zero-cost rows and mods add nothing");
