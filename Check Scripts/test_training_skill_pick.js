#!/usr/bin/env node
/*
 * Ghost of Arcadia — the Lifestyle Training Facility's skill choice uses the skill pick pattern (design reuse review D3, 2026-12-22).
 *
 * Volume II, Chapter 20, Training Facility: "designate one specific Skill", with arcane skills named among the Advanced tier, so the
 * facility offers every Skill. Language (Own) is left out: every character has it trained, and the facility gives nothing for a
 * trained Skill. The April 2026 build used its own design (a worker-written _ctrl copy of the category, .lf-skill-group-block CSS, no
 * Language); it now uses the shared .sheet-skill-pick markup and CSS, with the attr names it always had, so stored picks keep working.
 *
 *   P1  the cell is a .sheet-skill-pick: a hidden attr_lf_training_skill_group (.sheet-pick-cat) right before the category select of
 *       the same name (.sheet-pick-category)
 *   P2  one skill select per category, attr_lf_training_skill_<category> with .sheet-pick-skill .sheet-pick-<category>, for the twelve
 *       categories including Language and Magic
 *   P3  every skill in skillDataMap except Language (Own) and those marked pickable: false (Language (Linguist)) is offered exactly once, under a
 *       category that skillDataMap gives it
 *   P4  the shared skill pick CSS has a show rule for every category the picker offers
 *   P5  the old design is gone: no lf_training_skill_group_ctrl attr or write, no .lf-skill-group-block markup or CSS
 *   W1  executed: every skill select is watched, and picking Caltheran writes its label to lf_training_skill_mdr
 *
 * Usage: node test_training_skill_pick.js ghost_of_arcadia.html
 */
const fs = require("fs"), nodePath = require("path");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const dir = nodePath.dirname(htmlPath);
const raw = fs.readFileSync(htmlPath, "utf8").replace(/\r/g, "");
const css = fs.readFileSync(nodePath.join(dir, "ghost_of_arcadia.css"), "utf8").replace(/\r/g, "").replace(/\/\*[\s\S]*?\*\//g, "");
const TRANS = JSON.parse(fs.readFileSync(nodePath.join(dir, "translation.json"), "utf8"));
const js = raw.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const fails = [];
const bad = (id, msg) => fails.push(`${id}: ${msg}`);

const CATS = ["combat", "etiquette", "knowledge", "language", "magic", "perform", "physical", "pilot", "science", "social", "survival", "techcyber"];
const cellM = raw.match(/<div class="flex-cell lf-skill">([\s\S]*?)<\/div><!-- \.lf-skill -->/);
const cell = cellM ? cellM[1] : "";
if (!cell) bad("P1", "the Training Facility skill cell was not found");

/* P1 */
if (!/<div class="lf-training-select-block sheet-skill-pick">\s*<input type="hidden" name="attr_lf_training_skill_group" class="sheet-pick-cat"\/>\s*<select name="attr_lf_training_skill_group" class="sheet-pick-category">/.test(cell))
	bad("P1", "the cell is not a .sheet-skill-pick with a hidden .sheet-pick-cat copy right before the category select");
const catSel = (cell.match(/<select name="attr_lf_training_skill_group" class="sheet-pick-category">([\s\S]*?)<\/select>/) || [])[1] || "";
const catOpts = [...catSel.matchAll(/<option value="([a-z]+)"/g)].map((m) => m[1]);
if (JSON.stringify(catOpts) !== JSON.stringify(CATS)) bad("P1", `categories are ${catOpts.join(", ")}, expected ${CATS.join(", ")}`);

/* P2 and P3 */
const realLog = console.log;
console.log = () => {};
let STORE = {}, HANDLERS = {};
Object.assign(globalThis, {
	on: (ev, fn) => String(ev).split(/\s+/).forEach((e) => { (HANDLERS[e] = HANDLERS[e] || []).push(fn); }),
	getAttrs: (k, cb) => { const o = {}; k.forEach((x) => (o[x] = STORE[x] !== undefined ? STORE[x] : "")); cb(o); },
	setAttrs: (o, opt, cb) => { Object.assign(STORE, o); const d = typeof opt === "function" ? opt : cb; if (typeof d === "function") d(); },
	getSectionIDs: (s, cb) => cb([]), getTranslationByKey: (k) => TRANS[k] || false, generateRowID: () => "-r",
	removeRepeatingRow: () => {}, setSectionOrder: () => {},
});
let mod;
try { mod = new Function(js + "\nreturn { skillDataMap };")(); }
catch (e) { console.log = realLog; console.log("FAIL - the worker threw while loading: " + e.message); process.exit(1); }
const offered = {};
CATS.forEach((c) => {
	const m = cell.match(new RegExp(`<select name="attr_lf_training_skill_${c}" class="sheet-pick-skill sheet-pick-${c}">([\\s\\S]*?)</select>`));
	if (!m) { bad("P2", `no skill pick select for ${c}`); return; }
	[...m[1].matchAll(/<option value="([a-z_0-9]+)"/g)].forEach(([, k]) => {
		if (offered[k]) bad("P3", `${k} is offered twice`);
		offered[k] = c;
		const g = mod.skillDataMap[k]?.group;
		const groups = Array.isArray(g) ? g : [g];
		if (!mod.skillDataMap[k]) bad("P3", `${k} under ${c} is not in skillDataMap`);
		else if (!groups.includes(c) && !(c === "language" && /^(language_|otherskill3$)/.test(k))) bad("P3", `${k} is offered under ${c}, not one of its groups (${groups.join(", ")})`);
	});
});
Object.keys(mod.skillDataMap).forEach((k) => {
	if (k === "language_own") { if (offered[k]) bad("P3", "Language (Own) is offered; every character has it trained"); return; }
	if (mod.skillDataMap[k].pickable === false) { if (offered[k]) bad("P3", `${k} is offered, but only its own source trains it (pickable false)`); return; }	/* Language (Linguist), Todo 129 */
	if (!offered[k]) bad("P3", `${k} is not offered`);
});

/* P4 */
CATS.forEach((c) => {
	if (!new RegExp(`\\.sheet-skill-pick input\\.sheet-pick-cat\\[value="${c}"\\] ~ select\\.sheet-pick-${c}[,\\s{]`).test(css))
		bad("P4", `the skill pick CSS has no show rule for ${c}`);
});

/* P5 */
if (/lf_training_skill_group_ctrl/.test(raw) || /lf_training_skill_group_ctrl/.test(css)) bad("P5", "lf_training_skill_group_ctrl is still in the sheet");
if (/lf-skill-group-block/.test(raw) || /lf-skill-group-block/.test(css)) bad("P5", ".lf-skill-group-block is still in the sheet");

/* W1 */
try {
	CATS.forEach((c) => { if (!HANDLERS[`change:repeating_lifestylefeatures:lf_training_skill_${c}`]) bad("W1", `the ${c} skill select is not watched`); });
	const p = "repeating_lifestylefeatures_-abc_";
	STORE = { [p + "lf_training_skill_language"]: "language_caltheran" };
	(HANDLERS["change:repeating_lifestylefeatures:lf_training_skill_language"] || []).forEach((fn) => fn({ sourceAttribute: p + "lf_training_skill_language" }));
	const want = TRANS[mod.skillDataMap.language_caltheran.label];
	if (STORE[p + "lf_training_skill_mdr"] !== want) bad("W1", `picking Caltheran wrote ${JSON.stringify(STORE[p + "lf_training_skill_mdr"])}, expected ${JSON.stringify(want)}`);
} catch (e) { bad("W1", "threw: " + e.message); }

console.log = realLog;
if (fails.length) { fails.forEach((f) => console.log("FAIL - " + f)); process.exit(1); }
console.log(`PASS - the Training Facility skill choice is a skill pick: ${CATS.length} categories, ${Object.keys(offered).length} skills, shared CSS, watched`);
