#!/usr/bin/env node
/* The Linguist language (Todo 129; Volume I, Chapter 4, Linguist; ruled by Kameron 2026-12-24). "Choose one additional language. It is trained,
 * with a minimum rating of 75%. ... Gain no additional Skill Points." On a character stamped skill_pool_split "1" the Perk shows the static
 * Language (Linguist) row, trains it through the linguist_skill grant, names it "Linguist" for the player to overwrite, and gives it Bs 75; it
 * gives no points. An older character keeps the 75-point grant and no row.
 *   L1  executed: the Perk's recalc shows the row, sets the grant and the name and gives no points on a split character, mirrors the T box, and
 *       undoes it on unticking (a typed name stays); an older character keeps perk_linguist_sp 75 and no row
 *   L2  executed: the skill calculator gives the row Bs 75 only while it is active; capSkill refuses points at creation (75 is the cap) and
 *       takes them after the lock
 *   L3  executed: the pools pay points past 75 from Personal or the Ledger points, not Career and Background, and the T box carries the
 *       Personal-only mark; there is no Linguist pool
 *   L4  data and markup: pickable false keeps it out of the skill picks and the Mundane bonus; the row's five cells carry the hide class after
 *       their controller; the CSS hides them unless the controller is "1"; the translations; Linguist's description is the book's; the Ledger's
 *       Linguist points row reads "Perk->Linguist" from a key of its own (Todo 132)
 * Usage: node test_linguist_language.js ghost_of_arcadia.html */
const fs = require("fs");
const path = require("path");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const dir = path.dirname(htmlPath);
const html = fs.readFileSync(htmlPath, "utf8").replace(/\r/g, "");
const css = fs.readFileSync(path.join(dir, "ghost_of_arcadia.css"), "utf8").replace(/\r/g, "");
const TR = JSON.parse(fs.readFileSync(path.join(dir, "translation.json"), "utf8"));
const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const say = console.log.bind(console); console.log = () => {};
const fails = [];
const eq = (g, w, what) => { if (JSON.stringify(g) !== JSON.stringify(w)) fails.push(`${what}: got ${JSON.stringify(g)} want ${JSON.stringify(w)}`); };

let S = {};
const H = {};
Object.assign(globalThis, {
	on: (evs, fn) => String(evs).split(/\s+/).filter(Boolean).forEach((e) => { (H[e] = H[e] || []).push(fn); }),
	getAttrs: (ks, cb) => cb(Object.fromEntries(ks.map((k) => [k, S[k] !== undefined ? S[k] : ""]))),
	setAttrs: (o, a, b) => { for (const k in o) S[k] = String(o[k]); const done = typeof a === "function" ? a : b; if (done) done(); },
	getSectionIDs: (s, cb) => cb([]), getSectionIDsOrdered: (s, cb) => cb([]), removeRepeatingRow() {}, generateRowID: () => "-x",
	getTranslationByKey: (k) => TR[k] || k, getTranslationLanguage: () => "en", setTranslation() {}, startRoll() {}, finishRoll() {},
});
let m;
try {
	m = new Function(worker + "\nregisterPerkSummaryWatcher();\nreturn { recalcPerkSummary, calculateAndUpdateSkillValues, capSkill, recalcSkillPointsRemaining,"
		+ " skillDataMap, mundaneBonusEligible, LINGUIST_LANGUAGE_BASE: typeof LINGUIST_LANGUAGE_BASE === 'undefined' ? null : LINGUIST_LANGUAGE_BASE };")();
} catch (e) { say("FAIL — worker threw at load:\n  " + e.message); process.exit(1); }
if (!m.skillDataMap.language_linguist || m.LINGUIST_LANGUAGE_BASE === null) { say("FAIL — no language_linguist skill or LINGUIST_LANGUAGE_BASE"); process.exit(1); }

/* ── L1 ── */
const perk = (st) => { S = Object.assign({ char_creation_lock: "0" }, st); m.recalcPerkSummary(); return S; };
perk({ skill_pool_split: "1", perk_linguist: "1" });
eq([S.language_linguist_show, S.linguist_skill, S.language_linguist_mdr_name, S.perk_linguist_sp, S.language_linguist_mdr_checkbox], ["1", "language_linguist", "Linguist", "0", "1"],
	"L1 a split character ticks Linguist: the row shows, is granted and trained, is named Linguist, and no points are given");
S.perk_linguist = "0"; m.recalcPerkSummary();
eq([S.language_linguist_show, S.linguist_skill, S.language_linguist_mdr_name, S.language_linguist_mdr_checkbox], ["0", "", "", "0"], "L1 unticking hides the row, untrains it and clears the Linguist name");
perk({ skill_pool_split: "1", perk_linguist: "1", language_linguist_mdr_name: "Kitsune" });
eq(S.language_linguist_mdr_name, "Kitsune", "L1 a typed name is kept on ticking");
S.perk_linguist = "0"; m.recalcPerkSummary();
eq(S.language_linguist_mdr_name, "Kitsune", "L1 a typed name is kept on unticking");
perk({ skill_pool_split: "", perk_linguist: "1" });
eq([S.perk_linguist_sp, S.language_linguist_show, S.linguist_skill], ["75", "0", ""], "L1 an older character keeps the 75-point grant and gets no row");

/* ── L2 ── */
const bsOf = (st) => { S = {}; const v = Object.assign({ edu: "60", dex: "50", char_creation_lock: "0" }, st); const set0 = globalThis.setAttrs; let out = {}; globalThis.setAttrs = (o, a, b) => { Object.assign(out, o); const d = typeof a === "function" ? a : b; if (d) d(); }; try { m.calculateAndUpdateSkillValues("human", v, { silent: true }); } finally { globalThis.setAttrs = set0; } return [String(out.language_linguist_base_mdr), String(out.language_linguist_mdr)]; };
eq(bsOf({ skill_pool_split: "1", perk_linguist: "1" }), ["75", "75"], "L2 an active row has Bs 75 and Val 75");
eq(bsOf({ skill_pool_split: "1", perk_linguist: "0" }), ["0", "0"], "L2 without Linguist the row has Bs 0");
eq(bsOf({ skill_pool_split: "", perk_linguist: "1" }), ["0", "0"], "L2 an older character's row has Bs 0");
const cap = (typed, st) => { S = Object.assign({ language_linguist_base_mdr: "75" }, st, { language_linguist_sp_mdr: String(typed) }); m.capSkill({ sourceAttribute: "language_linguist_sp_mdr", newValue: String(typed) }); return S.language_linguist_sp_mdr; };
eq(cap(10, { char_creation_lock: "0", skill_pool_split: "1", language_linguist_mdr_checkbox: "1" }), "", "L2 no points at creation: 75 is the creation cap");
eq(cap(10, { char_creation_lock: "1", skill_pool_split: "1", language_linguist_mdr_checkbox: "1" }), "10", "L2 points after the lock");

/* ── L3 ── */
S = { skill_pool_split: "1", char_creation_lock: "0", primary_career: "codeweaver", primary_career_skill_points: "260", personal_skill_points: "100",
	language_linguist_mdr_checkbox: "1", language_linguist_sp_mdr: "40", total_skill_points_spent: "40" };
m.recalcSkillPointsRemaining();
eq([S.skill_pool_cb_remain, S.skill_pool_personal_remain, S.language_linguist_personal_only], ["260", "60", "1"], "L3 points on the Linguist row come from Personal, and its T box is marked");
eq(Object.keys(S).filter((k) => /linguist_(remain|over)$/.test(k)), [], "L3 no Linguist pool is written");

/* ── L4 ── */
eq([m.skillDataMap.language_linguist.pickable, m.mundaneBonusEligible("language_linguist")], [false, false], "L4 pickable false: no skill pick or Mundane bonus offers it");
const lang = html.slice(html.indexOf('name="roll_otherskill3_mdr_check"'), html.indexOf("<!-- Magic -->", html.indexOf('name="roll_otherskill3_mdr_check"')));
eq(/<input type="hidden" class="sheet-linguist-show" name="attr_language_linguist_show" value="0"\/>/.test(lang), true, "L4 the controller sits in the Language grid after Language (Other)");
const cells = (lang.slice(lang.indexOf("sheet-linguist-show")).match(/<div class="[^"]*sheet-linguist-cell[^"]*">/g) || []).length;
eq(cells, 5, "L4 all five cells of the row carry the hide class, after the controller");
["attr_language_linguist_mdr_checkbox", "attr_language_linguist_mdr_name", "attr_language_linguist_base_mdr", "attr_language_linguist_sp_mdr", "attr_language_linguist_mdr", "attr_language_linguist_personal_only"].forEach((n) => {
	eq((lang.match(new RegExp(`name="${n}"`, "g")) || []).length, 1, `L4 the row declares ${n} once`);
});
eq(/name="roll_language_linguist_mdr_check" value="&\{template:coc-1\} \{\{name=@\{language_linguist_mdr_name\} Roll\}\}/.test(lang), true, "L4 the row rolls under its typed name");
const live = css.replace(/\/\*[\s\S]*?\*\//g, "");
eq(/input\.sheet-linguist-show:not\(\[value="1"\]\) ~ \.sheet-linguist-cell \{\s*display: none;/.test(live), true, "L4 the CSS hides the row unless the controller is 1");
eq([!!TR["language_linguist-u"], !!TR["language_linguist_desc-u"]], [true, true], "L4 the row's translations exist");
eq(/It is trained, with a minimum rating of 75%\. Keep any higher rating\. Restricted languages need approval\. Gain no additional Skill Points\.$/.test(TR["perk_linguist_description-u"] || ""), true,
	"L4 Linguist's description is the book's");

eq([/<div class="sheet-ledger-label" data-i18n="perk_linguist_sp-u">Perk->Linguist<\/div>\s*<input [^>]*name="attr_perk_linguist_sp"\/>/.test(html), TR["perk_linguist_sp-u"]], [true, "Perk->Linguist"],
	"L4 the Ledger's Linguist points row has a label key of its own, \"Perk->Linguist\", fallback and translation alike (Todo 132)");

if (fails.length) { say("FAIL (" + fails.length + ")\n  - " + fails.join("\n  - ")); process.exit(1); }
say("PASS — the Linguist language: the row, its grant, name, Bs 75 and no points on a split character; the 75-point grant kept on an older one");
