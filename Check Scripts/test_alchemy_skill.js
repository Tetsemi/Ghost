#!/usr/bin/env node
/*
 * Ghost of Arcadia — Science (Alchemy) is a complete skill (Todo 65, ruled by Kameron 2026-12-23).
 *
 * Volume I, Chapter 7 lists Alchemy among the Science specialisations (Science (Specify), base 01%); the sheet had none.
 * A new skill touches many places, and a missed one fails quietly (a row that never computes, a pick list without it,
 * a roll card with no title), so this test checks each:
 *   D  skillDataMap.alchemy: base 1, group science, its label and notes keys, a First Edition source stamp
 *   T  translation.json: "Science (Alchemy)", its roll label, and the book's description
 *   R  the Skills tab row: checkbox, notes bubble, base, SP, total and a roll titled @{alchemy_txt}, sorted by label
 *      between Occult Lore and Science (Anthropology)
 *   P  every Science skill pick list offers it
 *   B  the Academic background ("Science (choose one)") and the Combat Medic career ("Science (Specify)") list it, in
 *      their exclusive Science sets, with a checkbox row each
 *   W  executing the worker: on open the base is 1, the total follows the Skill Points, and alchemy_txt is the roll label
 *
 * Usage: node test_alchemy_skill.js ghost_of_arcadia.html
 */
const fs = require("fs"), nodePath = require("path");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const html = fs.readFileSync(htmlPath, "utf8").replace(/\r/g, "");
const TR = JSON.parse(fs.readFileSync(nodePath.join(nodePath.dirname(htmlPath), "translation.json"), "utf8"));
const js = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const markup = html.slice(0, html.indexOf('<script type="text/worker">')).replace(/<!--[\s\S]*?-->/g, "");
const fails = [];
const check = (n, ok, d) => { if (!ok) fails.push(`${n}${d ? ` — ${d}` : ""}`); };

/* Worker, with queued callbacks and change dispatch for writes that change a value */
const quiet = { log: console.log, warn: console.warn };
console.log = () => {}; console.warn = () => {};
const H = {}; let S = {}; const q = [];
const dispatch = (k, v) => (H[`change:${k}`] || []).forEach((h) => h({ sourceAttribute: k, newValue: v, sourceType: "player", triggerName: `change:${k}` }));
Object.assign(globalThis, {
	on: (e, f) => String(e).split(/\s+/).filter(Boolean).forEach((x) => (H[x] = H[x] || []).push(f)),
	getAttrs: (k, c) => q.push(() => c(Object.fromEntries(k.map((x) => [x, S[x] !== undefined ? S[x] : ""])))),
	setAttrs: (o, a, b) => {
		const done = typeof a === "function" ? a : b;
		const silent = a && typeof a === "object" && a.silent;
		q.push(() => {
			const changed = Object.keys(o).filter((k) => String(S[k] === undefined ? "" : S[k]) !== String(o[k]));
			Object.assign(S, o);
			if (!silent) changed.forEach((k) => dispatch(k, o[k]));
			if (done) done();
		});
	},
	getSectionIDs: (s, c) => q.push(() => c([])), getSectionIDsOrdered: (s, c) => q.push(() => c([])),
	removeRepeatingRow() {}, generateRowID: () => "-x",
	getTranslationByKey: (k) => TR[k] || false, getTranslationLanguage: () => "en", setTranslation() {},
	startRoll() {}, finishRoll() {},
});
const W = new Function(js + "\n;return { skillDataMap, backgroundDataMap, careerDataMap };")();
const drain = () => { let n = 0; while (q.length && n < 300000) { q.shift()(); n++; } if (q.length) fails.push(`the callback queue did not drain (${q.length} left)`); };

/* D */
const d = W.skillDataMap.alchemy || {};
check("D1 skillDataMap has alchemy", !!W.skillDataMap.alchemy);
check("D2 base 01% and the Science group", d.base === 1 && d.group === "science", `base ${d.base}, group ${d.group}`);
check("D3 label, notes and attr names", d.label === "alchemy-u" && d.notes === "alchemy_desc-u" && d.skill === "alchemy_skill_mdr" && d.bonus === "alchemy_mdr");
check("D4 source stamps Volume I", d.source && d.source.doc === "characters_and_city-u" && d.source.section === "skills-u");

/* T */
check("T1 label", TR["alchemy-u"] === "Science (Alchemy)", TR["alchemy-u"]);
check("T2 roll label", TR["alchemy-r-txt"] === "Science (Alchemy) Roll", TR["alchemy-r-txt"]);
check("T3 the book's description", /^Covers magical compounds, elixirs, catalysts, arcane solvents, transmutation/.test(TR["alchemy_desc-u"] || ""));

/* R */
const labels = [...markup.matchAll(/class="skill-label" data-i18n="([a-z0-9_]+)-u"/g)].map((m) => m[1]);
const at = labels.indexOf("alchemy");
check("R1 the Skills tab has one Alchemy row", labels.filter((l) => l === "alchemy").length === 1);
check("R2 sorted by label after Occult Lore and before Science (Anthropology)", labels[at - 1] === "occult_lore" && labels[at + 1] === "anthropology", `${labels[at - 1]} / ${labels[at + 1]}`);
["attr_alchemy_mdr_checkbox", "attr_alchemy_base_mdr", "attr_alchemy_sp_mdr", "attr_alchemy_mdr"].forEach((n) =>
	check(`R3 the row declares ${n}`, markup.includes(`name="${n}"`)));
check("R4 the notes bubble reads the description", markup.includes('<span data-i18n="alchemy_desc-u"></span>'));
const roll = (markup.match(/<button type="roll" name="roll_alchemy_mdr_check" value="([^"]*)"/) || [])[1] || "";
check("R5 the roll is titled @{alchemy_txt} and rolls @{alchemy_mdr}", /\{\{name=@\{alchemy_txt\}\}\}/.test(roll) && /\{\{rating=\[\[@\{alchemy_mdr\}\]\]\}\}/.test(roll));

/* P */
const sciSelects = [...markup.matchAll(/<select name="(attr_[a-z0-9_]+)" class="sheet-pick-skill sheet-pick-science">([\s\S]*?)<\/select>/g)];
check("P1 the Science pick lists were found", sciSelects.length >= 11, `${sciSelects.length}`);
sciSelects.forEach((m) => check(`P2 ${m[1]} offers Alchemy`, /<option value="alchemy" data-i18n="alchemy-u">/.test(m[2])));

/* B */
const acad = W.backgroundDataMap.academic || {};
check("B1 Academic lists Alchemy", acad.trained_skills && acad.trained_skills.alchemy === "alchemy-u");
check("B2 Academic's Science set holds Alchemy", (acad.exclusive_skill_sets || []).some((s) => s.includes("alchemy") && s.includes("chemistry")));
check("B3 the Academic background has an Alchemy row", markup.includes('name="attr_bg_alchemy_lock"') && markup.includes('name="attr_bg_alchemy_mdr_checkbox"'));
const medic = W.careerDataMap.combat_medic || {};
check("B4 Combat Medic lists Alchemy as a secondary skill", medic.secondary_skills && medic.secondary_skills.alchemy === "alchemy-u");
check("B5 Combat Medic's Science set holds Alchemy", (medic.exclusive_skill_sets || []).some((s) => s.includes("alchemy") && s.includes("chemistry")));
check("B6 the Combat Medic career has an Alchemy row", markup.includes('name="attr_cs_combat_medic_alchemy_mdr_checkbox"') && markup.includes('name="attr_cs_combat_medic_alchemy_mdr_checkbox_lock"'));

/* W: the skill totals compute only once an ancestry is chosen */
Object.assign(S, { showracials: "human", edu: "60", dex: "50" });
(H["sheet:opened"] || []).forEach((h) => h({}));
drain();
(async () => {
/* the open pass suppresses watchers until a setTimeout of its own ends it */
await new Promise((r) => setTimeout(r, 20));
drain();
check("W1 on open the base is 1", String(S.alchemy_base_mdr) === "1", `alchemy_base_mdr ${S.alchemy_base_mdr}`);
check("W2 on open the total is the base", String(S.alchemy_mdr) === "1", `alchemy_mdr ${S.alchemy_mdr}`);
check("W3 alchemy_txt is the roll label", S.alchemy_txt === "Science (Alchemy) Roll", `alchemy_txt ${S.alchemy_txt}`);
S.alchemy_sp_mdr = "20"; dispatch("alchemy_sp_mdr", "20"); drain();
await new Promise((r) => setTimeout(r, 20));
drain();
check("W4 20 Skill Points make the total 21", String(S.alchemy_mdr) === "21", `alchemy_mdr ${S.alchemy_mdr}`);

console.log = quiet.log; console.warn = quiet.warn;
if (fails.length) {
	console.log(`FAIL test_alchemy_skill: ${fails.length} problem(s)`);
	fails.forEach((f) => console.log("  " + f));
	process.exit(1);
}
console.log(`PASS test_alchemy_skill: Science (Alchemy) has its data, labels, Skills tab row, ${sciSelects.length} pick lists, Academic and Combat Medic entries, and computes`);
})();
