#!/usr/bin/env node
/*
 * Ghost of Arcadia — Spell XP from career choice, one rule (2026-12-09).
 *
 * A PRIMARY career of type "arcane" grants 30 Spell XP; nothing else does (a secondary career grants none, Awakened is not consulted). The rule lives
 * in the worker (`careerSpellXp`), not in careerDataMap, and it is DERIVED on every call. The old code kept the stored primary_career_spell_xp_total
 * whenever it was non-zero, so a character that switched its primary from Arcane to Core kept the 30. The harness EXECUTES the whole worker and
 * dispatches change: events from setAttrs (honouring { silent: true }), so the real primary-career watcher is what is switched, not a copy of it.
 *
 * Usage: node test_spell_xp_rule.js ghost_of_arcadia.html [css] [translation.json]
 */
const fs = require("fs");
const path = require("path");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const trPath = process.argv[4] || path.join(path.dirname(htmlPath), "translation.json");
const raw = fs.readFileSync(htmlPath, "utf8");
const TR = JSON.parse(fs.readFileSync(trPath, "utf8"));
const js = raw.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const stripped = js.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const REAL_LOG = console.log;
console.log = () => {};
const fails = [];
const bad = (m) => fails.push(m);
const eq = (got, want, what) => { if (JSON.stringify(got) !== JSON.stringify(want)) bad(`${what}: got ${JSON.stringify(got)} want ${JSON.stringify(want)}`); };

let STORE = {};
const H = {};
const on = (ev, fn) => String(ev).split(/\s+/).forEach((e) => (H[e] = H[e] || []).push(fn));
const fire = (ev, attr) => { (H[ev] || []).slice().forEach((f) => f({ sourceAttribute: attr || "", sourceType: "player" })); };
const getAttrs = (keys, cb) => { const o = {}; keys.forEach((k) => { const lk = k.toLowerCase(); o[k] = STORE[lk] !== undefined ? STORE[lk] : ""; }); cb(o); };
const setAttrs = (obj, opt, cb) => {
  const silent = opt && typeof opt === "object" && opt.silent;
  const done = typeof opt === "function" ? opt : cb;
  const changed = [];
  Object.keys(obj).forEach((r) => { const k = r.toLowerCase(); if (STORE[k] !== obj[r]) changed.push(k); STORE[k] = obj[r]; });
  if (!silent) changed.forEach((k) => fire(`change:${k}`, k));
  if (typeof done === "function") done();
};
const getSectionIDs = () => {};
Object.assign(globalThis, { on, getAttrs, setAttrs, getSectionIDs: (s, cb) => cb([]), generateRowID: () => "-Row1", removeRepeatingRow: () => {},
  getTranslationByKey: (k) => TR[k] !== undefined ? TR[k] : k });

let mod;
try {
  mod = new Function(js + "\nreturn { careerSpellXp, syncPrimarySpellXp, careerDataMap, registerPrimaryCareerXPWatcher, recalcSpellXp, SPELL_XP_ARCANE_PRIMARY };")();
} catch (e) { REAL_LOG("FAIL — worker threw at load:\n  " + e.message); process.exit(1); }
const { careerSpellXp, syncPrimarySpellXp, careerDataMap: CDM } = mod;
const fresh = (extra) => { STORE = { ...(extra || {}) }; };
const logs = () => Object.keys(STORE).filter((k) => /^repeating_changelog_.*_log_detail$/.test(k)).map((k) => STORE[k]);

/* ── 1. The rule, over every career ──────────────────────────────────── */
{
  const keys = Object.keys(CDM);
  const types = [...new Set(keys.map((k) => CDM[k].career_type))].sort();
  eq(types, ["arcane", "core", "specialist"], "career types in use");
  const grants = keys.filter((k) => careerSpellXp(k, "primary") === 30).sort();
  eq(grants, keys.filter((k) => CDM[k].career_type === "arcane").sort(), "exactly the Arcane careers grant 30 as a primary");
  eq(grants.length, 9, "nine careers grant it");
  eq(keys.filter((k) => careerSpellXp(k, "primary") !== 0 && careerSpellXp(k, "primary") !== 30).length, 0, "no other figure is ever produced");
  eq(keys.filter((k) => careerSpellXp(k, "secondary") !== 0).length, 0, "no career grants Spell XP as a secondary, Soulmender included");
  eq([careerSpellXp("", "primary"), careerSpellXp(undefined, "primary"), careerSpellXp("no_such_career", "primary")], [0, 0, 0], "blank and unknown careers grant nothing");
  eq(mod.SPELL_XP_ARCANE_PRIMARY, 30, "the figure is a single constant");
  eq(keys.filter((k) => "spell_xp_primary" in CDM[k] || "spell_xp_secondary" in CDM[k]).length, 0, "no career still carries a spell_xp_* field");
  if (/spell_xp_primary|spell_xp_secondary/.test(stripped)) bad("the worker still reads a spell_xp_* field");
  eq((stripped.match(/const SPELL_XP_ARCANE_PRIMARY\s*=/g) || []).length, 1, "SPELL_XP_ARCANE_PRIMARY declarations");
  if (!/afterAllSets\s*=\s*\(\)\s*=>\s*\{[\s\S]{0,6000}?syncPrimarySpellXp\s*\(\s*\)\s*;/.test(stripped)) bad("syncPrimarySpellXp() is not called from afterAllSets");
}

/* ── 2. On open: a stale stored figure is corrected and logged ───────── */
fresh({ primary_career: "combat_medic", primary_career_spell_xp_total: "30" });
syncPrimarySpellXp();
eq(STORE.primary_career_spell_xp_total, 0, "stale 30 under a Core primary is corrected to 0");
eq(logs().length, 1, "one Change Log row for the correction");
if (!logs()[0] || !/30 -> 0/.test(logs()[0])) bad("the Change Log detail does not show 30 -> 0: " + JSON.stringify(logs()));
syncPrimarySpellXp();
eq(logs().length, 1, "a second run changes and logs nothing");

fresh({ primary_career: "codeweaver", primary_career_spell_xp_total: "30" });
syncPrimarySpellXp();
eq([STORE.primary_career_spell_xp_total, logs().length], ["30", 0], "a correct 30 under an Arcane primary is left alone and not logged");

fresh({ primary_career: "codeweaver" });
syncPrimarySpellXp();
eq([STORE.primary_career_spell_xp_total, logs().length], [30, 0], "a blank store under an Arcane primary is filled, not logged");

fresh({ primary_career_spell_xp_total: "30" });
syncPrimarySpellXp();
eq(STORE.primary_career_spell_xp_total, 0, "stored 30 with no primary career at all is cleared");

/* ── 3. The real primary-career watcher: Arcane to Core and back ─────── */
mod.registerPrimaryCareerXPWatcher();
fresh({ primary_career: "codeweaver", primary_career_spell_xp_total: "30", char_creation_lock: "0", showracials: "human" });
setAttrs({ primary_career: "combat_medic" });
eq(STORE.primary_career_spell_xp_total, 0, "switching the primary from Arcane to Core takes the 30 away");
setAttrs({ primary_career: "codeweaver" });
eq(STORE.primary_career_spell_xp_total, 30, "switching back gives it again");
setAttrs({ primary_career: "soulmender" });
eq(STORE.primary_career_spell_xp_total, 30, "Arcane to another Arcane keeps 30, not 60");
setAttrs({ primary_career: "" });
eq(STORE.primary_career_spell_xp_total, 0, "clearing the primary career takes the 30 away");

/* ── 4. Awakened Combat Medic with a Soulmender secondary: no Spell XP, and Spell XP Remaining agrees ── */
fresh({ primary_career: "combat_medic", awakened: "1", primary_career_spell_xp_total: "30", secondary_career_spell_xp_total: "0", xpledger_spells_cost: "0" });
syncPrimarySpellXp();   /* no direct recalc: the write must reach Spell XP Remaining through recalcSpellXp's own watcher */
eq([STORE.primary_career_spell_xp_total, STORE.spell_xp_remaining], [0, 0], "Awakened Core primary with an Arcane secondary starts with 0 Spell XP");
setAttrs({ xpledger_spells_cost: "12" });
eq(STORE.spell_xp_remaining, 12, "XP -> Spells is then the only source");

console.log = REAL_LOG;
if (fails.length) { REAL_LOG("FAIL (" + fails.length + ")\n  " + fails.join("\n  ")); process.exit(1); }
REAL_LOG("PASS — one Spell XP rule: nine Arcane primaries grant 30, nothing else does, the 30 follows a career switch, a stale stored figure is corrected on open");
