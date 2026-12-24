#!/usr/bin/env node
/* test_summary_on_open.js — the Career Talents Skill Summary and the Racial Talents summaries are recomputed on every open.
 *
 * Both were written only by change: handlers, so a character whose talents had not been touched since a DataMap
 * correction kept the old summary until someone unticked and reticked a talent (found 2026-12-07 after the
 * affected_skill re-derivation: the summary showed the pre-fix lists until a talent was toggled). The same family as the
 * Money Ledger totals and modes_available: a computed display needs an on-open writer, or it is right only for
 * characters edited since the watcher shipped.
 *
 *   S1  career summary    a character opened with stored talents and a stale or empty summary gets the current one
 *   S2  racial summary    likewise for talent_summary and racial_skill_summary
 *   S3  second character  a second character opened in the same module instance is recomputed from ITS talents,
 *                         not left on the first character's summary
 *   S4  registration      opening again registers no handler twice
 *   S6  change path      ticking a talent after the open still updates both summaries (the handlers are still registered)
 *   S7  trait summary     trait_summary lists every Ancestry Trait of the active ancestry with its rules, for all eight,
 *                         follows an ancestry change, and blanks when no ancestry is selected
 *   S5  wiring            both recomputes are called from afterAllSets (comment-stripped source)
 *
 * Usage: node test_summary_on_open.js ghost_of_arcadia.html
 */
const fs = require("fs"), nodePath = require("path");
const say = console.log.bind(console);
console.log = () => {}; console.warn = () => {};
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const html = fs.readFileSync(htmlPath, "utf8");
const TRANS = JSON.parse(fs.readFileSync(nodePath.join(nodePath.dirname(htmlPath), "translation.json"), "utf8"));
const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const strip = (js) => js.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const code = strip(worker);
const fails = [];
const check = (n, ok, d) => { if (!ok) fails.push(`${n}${d ? ` — ${d}` : ""}`); };
const eq = (n, g, w) => check(n, JSON.stringify(g) === JSON.stringify(w), `got ${JSON.stringify(g)} want ${JSON.stringify(w)}`);

let STORE = {}, ROWSEQ = 0; const H = {}; const ERRORS = [];
const on = (ev, fn) => String(ev).trim().split(/\s+/).forEach((k) => (H[k] = H[k] || []).push(fn));
const fire = (ev, info) => (H[ev] || []).slice().forEach((h) => { try { h(info || {}); } catch (e) { ERRORS.push(`${ev}: ${e.message}`); } });
const ROW = /^(repeating_[a-z-]+)_(-[^_]+)_(.+)$/;
const getAttrs = (keys, cb) => { const o = {}; keys.forEach((k) => { o[k] = STORE[k] !== undefined ? STORE[k] : ""; }); cb(o); };
const setAttrs = (obj, opt, cb) => {
  const done = typeof opt === "function" ? opt : cb;
  const changed = [];
  Object.keys(obj).forEach((k) => { const nv = String(obj[k]); if (STORE[k] !== nv) changed.push([k, STORE[k], nv]); STORE[k] = nv; });
  changed.forEach(([k, pv, nv]) => {
    const info = { sourceAttribute: k, previousValue: pv, newValue: nv, sourceType: "sheetworker" };
    const m = k.match(ROW);
    if (m) fire(`change:${m[1]}:${m[3]}`, info);
    fire(`change:${k}`, info);
  });
  if (typeof done === "function") done();
};
const getSectionIDs = (sec, cb) => { const ids = new Set(); const re = new RegExp(`^${sec}_(-[^_]+)_`); Object.keys(STORE).forEach((k) => { const m = k.match(re); if (m) ids.add(m[1]); }); cb([...ids]); };
Object.assign(globalThis, {
  on, getAttrs, setAttrs, getSectionIDs,
  removeRepeatingRow: (p) => Object.keys(STORE).forEach((k) => { if (k.startsWith(p + "_")) delete STORE[k]; }),
  generateRowID: () => `-r${++ROWSEQ}`,
  getTranslationByKey: (k) => TRANS[k], getTranslationLanguage: () => "en", setTranslation: () => {},
  startRoll: () => {}, finishRoll: () => {},
});
let W;
try { W = new Function(worker + `\nreturn { careerDataMap, ancestryDataMap, skillDataMap };`)(); } catch (e) { say(`FAIL — worker threw at load: ${e.message}`); process.exit(1); }
const CDM = W.careerDataMap, ADM = W.ancestryDataMap;
const tName = (k) => TRANS[k] || k;
const pick = (career, tk) => ({ [`${career}_${tk}`]: "1" });
/* a racial talent that lists a skill, so racial_skill_summary is non-blank */
const raceTalent = (race) => Object.entries(ADM[race].talents).find(([, t]) => (t.affected_skill || []).length);
const racesWith = Object.keys(ADM).filter((r) => raceTalent(r));
const [raceA, raceB] = racesWith; const [rA] = raceTalent(raceA), [rB] = raceTalent(raceB);
check("S0 the fixture needs two ancestries with a skill-listing talent", !!raceB, `found ${racesWith}`);
const A = () => ({ showracials: raceA, primary_career: "codeweaver", new_character_flag: "0", ...pick("codeweaver", "signal_sync"), [`${raceA}_${rA}`]: "1", career_skill_summary: "STALE", talent_summary: "STALE", racial_skill_summary: "STALE" });
const B = () => ({ showracials: raceB, primary_career: "soul_forger", new_character_flag: "0", ...pick("soul_forger", "resonant_patch"), [`${raceB}_${rB}`]: "1" });
const open = (store) => { STORE = store; fire("sheet:opened", {}); };

open(A());
const cs = STORE.career_skill_summary || "";
check("S1 career summary replaces the stale text", cs !== "STALE" && cs.trim() !== "", JSON.stringify(cs));
check("S1b Signal Sync is filed under Slicing and not Magic (Technomancy)", /Slicing\n\t+Signal Sync/.test(cs) && !/Technomancy/.test(cs), JSON.stringify(cs));
check("S2 talent_summary replaces the stale text", STORE.talent_summary !== "STALE" && (STORE.talent_summary || "").trim() !== "", JSON.stringify(STORE.talent_summary));
check("S2b racial_skill_summary replaces the stale text", STORE.racial_skill_summary !== "STALE" && (STORE.racial_skill_summary || "").trim() !== "", JSON.stringify(STORE.racial_skill_summary));
for (const race of Object.keys(ADM)) {
  open({ showracials: race, new_character_flag: "0", trait_summary: "STALE" });
  const got = STORE.trait_summary || "";
  const want = Object.values(ADM[race].traits).filter((t) => t.tracker_only !== true);
  check(`S7 ${race} has traits to list`, want.length >= 4, String(want.length));
  eq(`S7 ${race} trait summary`, got, want.map((t) => `${tName(t.name_key)} — ${tName(t.rule_text_key)}`).join("\n\n"));
}
setAttrs({ showracials: "kitsu" });
check("S7b changing ancestry replaces the traits", (STORE.trait_summary || "").includes(tName(Object.values(ADM.kitsu.traits)[0].name_key)), JSON.stringify(STORE.trait_summary));
setAttrs({ showracials: "" });
eq("S7c no ancestry selected blanks the summary", STORE.trait_summary, " ");
open(A());
open(B());
const cs2 = STORE.career_skill_summary || "";
check("S3 the second character gets its own career summary", /Arcanotech\n\t+Resonant Patch/.test(cs2) && /Mechanics\n\t+Resonant Patch/.test(cs2) && !/Signal Sync/.test(cs2), JSON.stringify(cs2));
check("S3b and its own racial summary", (STORE.racial_skill_summary || "").trim() !== "" && !(STORE.racial_skill_summary || "").includes(tName(ADM[raceA].talents[rA].name_key)), JSON.stringify(STORE.racial_skill_summary));
const allFirst = Object.values(H).reduce((a, hs) => a + hs.length, 0);   /* after both races have registered their per-race watchers */
open(A());
open(B());
check("S4 opening again registers no handler twice (total " + allFirst + ")", Object.values(H).reduce((a, hs) => a + hs.length, 0) === allFirst, `${allFirst} -> ${Object.values(H).reduce((a, hs) => a + hs.length, 0)}`);
open(A());
setAttrs({ codeweaver_clean_loop_feedback: "1" });
check("S6a ticking a career talent still updates the career summary", /Slicing\n[\t ]*(?:[^\n]*\n[\t ]*)*Clean Loop Feedback/.test(STORE.career_skill_summary || ""), JSON.stringify(STORE.career_skill_summary));
const [rA2] = Object.entries(ADM[raceA].talents).filter(([k, t]) => k !== rA && (t.affected_skill || []).length).map(([k]) => k);
if (rA2) { const before = STORE.racial_skill_summary; setAttrs({ [`${raceA}_${rA2}`]: "1" }); check("S6b ticking a racial talent still updates the racial summary", STORE.racial_skill_summary !== before, JSON.stringify(STORE.racial_skill_summary)); }
const aas = code.match(/\n(\t*)const afterAllSets = \(\) => \{([\s\S]*?)\n\1\};/);	/* the body is aas[2]; the function's own indentation closes it, whatever its depth */
check("S5a afterAllSets recomputes the career summary", !!aas && /careerTalentSummaryRecalc\s*\(\s*\)/.test(aas[2]), "no call");
check("S5b afterAllSets recomputes the racial summary", !!aas && /talentSummaryRecalc\s*\(\s*\)/.test(aas[2]), "no call");
const reg = (n) => (code.match(new RegExp("on\\(allChangeEvents\\.join\\(\" \"\"?\\), " + n + "\\)", "g")) || []).length;
check("S4c each summary handler is registered exactly once (a second registration double-writes)", reg("careerTalentSummaryRecalc") === 1 && reg("talentSummaryRecalc") === 1, `career ${reg("careerTalentSummaryRecalc")}, racial ${reg("talentSummaryRecalc")}`);
if (ERRORS.length) fails.push("handler errors: " + ERRORS.slice(0, 3).join("; "));
if (fails.length) { say("FAIL — " + fails.length + " failure(s)\n  " + fails.join("\n  ")); process.exit(1); }
say("PASS — both skill summaries are recomputed on every open, per character, with no handler registered twice");
