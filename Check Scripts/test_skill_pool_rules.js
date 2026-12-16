#!/usr/bin/env node
/*
 * Ghost of Arcadia — Career/Background skill pool rules (Step 7), ruled 2026-12-09.
 *
 * The author's formula is (EDU x 3) + 80. careerDataMap still carries the legacy
 * 180 + (EDU x 2) on every core/arcane career, and the new formula applies only to a
 * character stamped attr_skill_pool_rules "2" or "3". "3" also drops the Human and Kitsu +20. The stamp is written by
 * initNewCharacterSkills (new characters only). Roll20 does not commit an HTML hidden
 * default, so a missing stamp cannot be told from "old sheet" any other way: missing,
 * empty and any other value must mean legacy.
 *
 * Executes the whole worker and fires the real primary-career watcher, so a TDZ fault
 * or an undefined identifier fails here as it would in Roll20.
 *
 * Usage: node test_skill_pool_rules.js ghost_of_arcadia.html
 */
const fs = require("fs");
const raw = fs.readFileSync(process.argv[2] || "ghost_of_arcadia.html", "utf8");
const js = raw.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];

let STORE = {}, WRITES = {};
const HANDLERS = {};
const on = (ev, fn) => String(ev).split(/\s+/).forEach((e) => { (HANDLERS[e] = HANDLERS[e] || []).push(fn); });
const getAttrs = (keys, cb) => { const o = {}; keys.forEach((k) => { o[k] = STORE[k] !== undefined ? STORE[k] : ""; }); cb(o); };
const setAttrs = (obj, opt, cb) => {
  Object.assign(STORE, obj); Object.assign(WRITES, obj);
  const d = typeof opt === "function" ? opt : cb; if (typeof d === "function") d();
};
Object.assign(globalThis, { on, getAttrs, setAttrs, getSectionIDs: (s, cb) => cb([]),
  getTranslationByKey: (k) => k, generateRowID: () => "-r", removeRepeatingRow: () => {} });

const _log = console.log; console.log = () => {};
let mod;
try {
  mod = new Function(js + "\nreturn { careerDataMap, initNewCharacterSkills, registerPrimaryCareerXPWatcher, SKILL_POOL_RULES_CURRENT, skillPoolRulesV2 };")();
} catch (e) { console.log = _log; console.log("FAIL — worker threw at load:\n  " + e.message); process.exit(1); }
console.log = _log;
console.log("module loaded and evaluated without error");

const fails = [];
const eq = (g, w, what) => { if (g !== w) fails.push(`${what}: got ${JSON.stringify(g)} want ${JSON.stringify(w)}`); };
const { careerDataMap } = mod;

/* Every career with a primary formula is legacy 180 + EDU x 2 in the DataMap. */
const withFormula = Object.entries(careerDataMap).filter(([, c]) => c.skill_points_primary_formula);
if (withFormula.length < 20) fails.push(`only ${withFormula.length} careers carry a primary formula`);
withFormula.forEach(([k, c]) => {
  eq(c.base_skill_points, 180, `${k}.base_skill_points (legacy value must stay)`);
  eq(JSON.stringify(c.skill_points_primary_formula), JSON.stringify({ attributes: ["EDU"], multipliers: [2] }), `${k} formula (legacy value must stay)`);
});
eq(JSON.stringify(mod.skillPoolRulesV2), JSON.stringify({ base_skill_points: 80, attributes: ["EDU"], multipliers: [3] }), "skillPoolRulesV2");
eq(mod.SKILL_POOL_RULES_CURRENT, "3", "stamp value");

console.log = () => {};
mod.registerPrimaryCareerXPWatcher();
const fire = () => (HANDLERS["change:edu"] || []).forEach((f) => f({ sourceAttribute: "edu" }));
const run = (career, stamp, o = {}) => {
  STORE = { primary_career: career, edu: String(o.edu ?? 65), char_creation_lock: String(o.lock ?? 0), showracials: o.race || "alteri" };
  if (stamp !== undefined) STORE.skill_pool_rules = stamp;
  WRITES = {}; fire(); return WRITES.primary_career_skill_points;
};
const [core] = withFormula[0];

eq(run(core, undefined), 310, "no stamp, EDU 65 -> legacy");
eq(run(core, ""),        310, "empty stamp -> legacy");
eq(run(core, "1"),       310, "stamp '1' -> legacy");
eq(run(core, "2"),       275, "stamp '2', EDU 65 -> author formula");
eq(run(core, "2", { edu: 50 }), 230, "stamp '2', EDU 50 -> 230 (author's worked figure)");
eq(run(core, undefined, { edu: 50 }), 280, "no stamp, EDU 50 -> 280");
eq(run(core, "2", { race: "human" }), 295, "stamp '2' human keeps the +20");
eq(run(core, "2", { race: "kitsu" }), 295, "stamp '2' kitsu keeps the +20");
eq(run(core, "3"), 275, "stamp '3' takes the same pool formula");
eq(run(core, "3", { race: "human" }), 275, "stamp '3' human has no +20 (ruled 2026-12-13)");
eq(run(core, "3", { race: "kitsu" }), 275, "stamp '3' kitsu has no +20");
eq(run(core, undefined, { race: "human" }), 330, "no stamp human keeps the +20");
eq(run(core, "2", { lock: 1 }), undefined, "locked character is never written (new formula)");
eq(run(core, undefined, { lock: 1 }), undefined, "locked character is never written (legacy)");

/* A career without a primary formula (specialist) takes no formula either way. */
const spec = Object.entries(careerDataMap).find(([, c]) => !c.skill_points_primary_formula);
if (spec) eq(run(spec[0], "2"), run(spec[0], undefined), `${spec[0]} (no formula) identical with and without stamp`);

/* Read-only pool fields, 2026-12-15: clearing the career must take the pool with it before lock, and nothing else may zero it. */
const clear = (lock, src) => {
  STORE = { primary_career: "", char_creation_lock: String(lock), primary_career_skill_points: "275" };
  WRITES = {}; (HANDLERS["change:primary_career"] || []).forEach((f) => f({ sourceAttribute: src }));
  return WRITES.primary_career_skill_points;
};
eq(clear(0, "primary_career"), 0, "unlocked, primary career cleared -> pool 0");
eq(clear(1, "primary_career"), undefined, "locked, primary career cleared -> pool untouched");
eq(clear(0, "edu"), undefined, "unlocked, no career, unrelated trigger -> pool untouched");
["primary", "secondary"].forEach((slot) => {
  const tags = raw.match(new RegExp(`<input[^>]*name="attr_${slot}_career_skill_points"[^>]*>`, "g")) || [];
  eq(tags.length, 2, `${slot}_career_skill_points inputs (Careers tab and Ledger)`);
  tags.forEach((x, i) => { if (!/\sreadonly[\s/>]/.test(x)) fails.push(`${slot}_career_skill_points input ${i + 1} is editable: ${x}`); });
});

/* The stamp is written for new characters. */
const init = mod.initNewCharacterSkills();
console.log = _log;
eq(init.skill_pool_rules, "3", "initNewCharacterSkills stamps a new character");
eq(init.new_character_flag, "0", "initNewCharacterSkills still clears the new-character flag");

/* Call-site guard on comment-stripped source: the stamp must be reachable from the open
   path, and nothing else may write it (a second writer could stamp an old sheet). */
const st = js.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
if (!/const isNew\s*=\s*values\.new_character_flag\s*===\s*"1"/.test(st)) fails.push("isNew detection not found");
if (!/if\s*\(\s*isNew\s*\)\s*\{[\s\S]{0,400}?initNewCharacterSkills\s*\(\s*\)/.test(st)) fails.push("initNewCharacterSkills is not called from the isNew branch");
const writers = (st.match(/(?:\.|["'])?skill_pool_rules["']?\s*(?::|=(?!=))/g) || []).length;
eq(writers, 1, "writers of skill_pool_rules (initNewCharacterSkills only)");

if (fails.length) { console.log("FAIL\n  " + fails.join("\n  ")); process.exit(1); }
console.log("PASS — legacy 180+EDUx2 preserved, stamps '2' and '3' give 80+EDUx3, only '3' drops the +20, lock guard intact, stamp written for new characters only");
