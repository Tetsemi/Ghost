#!/usr/bin/env node
/* The four Specialist careers' entry requirements are Volume I Revision 1.2's (Todo 60, ruled by the author 2026-12-26, Q38).
 * Executes evalEntryRequirements on careerDataMap's own entries, so a change to the data or to the evaluator shows here.
 *   AG  Arcane Gunslinger: a Marksman, Operator or Arcane capstone and Firearms 60% in one skill or 50% in two; no Arcana
 *   BW  Bladeweaver: a Shadowblade, Street Ronin or Arcane capstone and Melee Weapons 60%; no Unarmed route, no Arcana
 *   SF  Soul Forger: a Combat Engineer, Codeweaver or Spirit Warden capstone and Arcanotech or Mechanics 60%, or both 50%;
 *       no Engineering, no Arcana
 *   BF  Bioforged: an Alteri Tier 4 capstone alone; no physical skill condition
 *   AW  none of the four asks for Awakening
 * Usage: node test_specialist_entry.js ghost_of_arcadia.html */
const fs = require("fs");
const html = fs.readFileSync(process.argv[2] || "ghost_of_arcadia.html", "utf8").replace(/\r/g, "");
const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const say = console.log.bind(console); console.log = () => {};
Object.assign(globalThis, {
	on() {}, getAttrs() {}, setAttrs() {}, getSectionIDs() {}, getSectionIDsOrdered() {}, removeRepeatingRow() {},
	generateRowID: () => "-x", getTranslationByKey: (k) => k, getTranslationLanguage: () => "en", setTranslation() {}, startRoll() {}, finishRoll() {},
});
let m;
try { m = new Function(worker + "\nreturn { evalEntryRequirements, careerDataMap };")(); }
catch (e) { say("FAIL — worker threw at load:\n  " + e.message); process.exit(1); }
const fails = [];
const req = (k) => m.careerDataMap[k].entry_requirements;
const ok = (k, skills, caps, anc) => m.evalEntryRequirements(req(k), skills, caps || {}, anc || {});
const expect = (id, got, want, what) => { if (got !== want) fails.push(`${id} ${what}: ${got ? "qualifies" : "does not qualify"}, want ${want ? "qualifies" : "does not"}`); };
const arcane = Object.keys(m.careerDataMap).find((k) => m.careerDataMap[k].career_type === "arcane");

/* AG */
expect("AG1", ok("arcane_gunslinger", { firearms_handgun: 60 }, { marksman: true }), true, "Marksman capstone, Handgun 60%, no Arcana");
expect("AG2", ok("arcane_gunslinger", { firearms_rifle: 50, firearms_smg: 50 }, { [arcane]: true }), true, "Arcane capstone, two Firearms at 50%");
expect("AG3", ok("arcane_gunslinger", { firearms_handgun: 59, arcana: 90 }, { operator: true }), false, "Operator capstone, Handgun 59%");
expect("AG4", ok("arcane_gunslinger", { firearms_handgun: 60 }, {}), false, "no capstone");
/* BW */
expect("BW1", ok("hexbreaker", { melee_weapons: 60 }, { shadowblade: true }), true, "Shadowblade capstone, Melee Weapons 60%, no Arcana");
expect("BW2", ok("hexbreaker", { unarmed: 90 }, { street_ronin: true }), false, "Street Ronin capstone, Unarmed 90% and no Melee Weapons");
expect("BW3", ok("hexbreaker", { melee_weapons: 50, unarmed: 50 }, { [arcane]: true }), false, "Melee Weapons and Unarmed at 50%");
/* SF */
expect("SF1", ok("soul_forger", { arcanotech: 60 }, { codeweaver: true }), true, "Codeweaver capstone, Arcanotech 60%, no Arcana");
expect("SF2", ok("soul_forger", { arcanotech: 50, mechanics: 50 }, { spirit_warden: true }), true, "Arcanotech and Mechanics at 50%");
expect("SF3", ok("soul_forger", { engineering: 90 }, { combat_engineer: true }), false, "Engineering 90% alone");
expect("SF4", ok("soul_forger", { arcanotech: 50, engineering: 50 }, { combat_engineer: true }), false, "Arcanotech and Engineering at 50%");
/* BF */
expect("BF1", ok("bioforged", {}, {}, { alteri: true }), true, "Alteri capstone, no physical skill");
expect("BF2", ok("bioforged", { athletics: 90, unarmed: 90 }, {}, { alteri: false }), false, "no Alteri capstone");
/* AW */
const walk = (n, f) => { if (!n) return; f(n); (n.all || []).forEach((x) => walk(x, f)); (n.any || []).forEach((x) => walk(x, f)); };
["arcane_gunslinger", "hexbreaker", "soul_forger", "bioforged"].forEach((k) => {
	walk(req(k), (n) => {
		if (n.type === "awakened") fails.push(`AW ${k} asks for Awakening`);
		if (n.key === "arcana" || (n.keys || []).includes("arcana")) fails.push(`AW ${k} still asks for Arcana`);
	});
	const s = m.careerDataMap[k].source || {};
	if (s.doc !== "characters_and_city-u" || s.version !== "3.261226") fails.push(`AW ${k}: source is ${s.doc} ${s.version}, want characters_and_city-u 3.261226`);
});

if (fails.length) { say(`FAIL — ${fails.length} problem(s):\n  ` + fails.join("\n  ")); process.exit(1); }
say("PASS — the four Specialist entry requirements are Revision 1.2's: 13 executed cases, no Arcana, no Awakening, stamped 3.261226");
