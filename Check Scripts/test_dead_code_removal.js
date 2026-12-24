#!/usr/bin/env node
/* test_dead_code_removal.js — guards the Todo 10 dead-code removal (finished 2026-10-15). Static checks only.

   Usage
     node test_dead_code_removal.js <sheet.html> --phase post

   --phase post  asserts every removal target is still gone and every protected binding is still present.
   --phase pre   asserts every removal target exists as inventoried; only meaningful on the pre-removal file.

   The differential half (--save / --check against a baseline) was retired 2026-12-16: it needed a baseline file that
   is not kept in the repository, so it never ran. Comments are stripped before every textual scan. */
"use strict";
const fs = require("fs");

const args = process.argv.slice(2);
const flag = (n) => args.includes(n);
const opt = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const HTML = args.find((a) => !a.startsWith("--") && /\.html$/.test(a)) || "ghost_of_arcadia.html";
const PHASE = opt("--phase");
if (PHASE !== "pre" && PHASE !== "post") { console.error("--phase pre|post is required"); process.exit(2); }

const raw = fs.readFileSync(HTML, "utf8");
const jsRaw = raw.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const js = strip(jsRaw);

const fails = [];
const bad = (m) => fails.push(m);
const ok = (m) => console.log("  ok   " + m);

/* ───────────────────────── 1. static inventory ─────────────────────────
   Each target: [name, regex that matches its DECLARATION in comment-stripped
   source, expected declaration count before removal]. Protected: bindings that
   look adjacent to a target and must survive. */
const wordCount = (name) => (js.match(new RegExp("(?<![\\w$])" + name + "(?![\\w$])", "g")) || []).length;
const TARGETS = [
  /* [id, name, declaration regex, expected declarations pre-removal] */
  ["flaw5Keys",            "flaw5Keys",            /const\s+flaw5Keys\b/g, 1],
  ["flaw10Keys",           "flaw10Keys",           /const\s+flaw10Keys\b/g, 1],
  ["picked5",              "picked5",              /let\s+picked5\b/g, 1],
  ["picked10 (flaw+perk)", "picked10",             /let\s+picked10\b/g, 2],
  ["picked15 (perk)",      "picked15",             /let\s+picked15\b/g, 1],
  ["bgLimiterRegistered",  "bgLimiterRegistered",  /const\s+bgLimiterRegistered\b/g, 1],
  ["talentSkills(calc)",   "talentSkills",         /const\s+talentSkills\s*=\s*Object\.entries/g, 1],
  ["iage",                 "iage",                 /const\s+iage\b/g, 1],
  ["iedu",                 "iedu",                 /const\s+iedu\b/g, 1],
  ["iwound",               "iwound",               /const\s+iwound\b/g, 1],
  ["slots(initWeapon)",    "slots",                /const\s+slots\s*=\s*entry\.mod_slots/g, 1],
  ["reflexRanges",         "reflexRanges",         /const\s+reflexRanges\b/g, 1],
  /* phase 2 (orphan functions) */
  ["applyAllSkillBonuses", "applyAllSkillBonuses", /function\s+applyAllSkillBonuses\b/g, 1],
  ["getAllTalentSkills",   "getAllTalentSkills",   /function\s+getAllTalentSkills\b/g, 1],
  ["handleRaceChange",     "handleRaceChange",     /function\s+handleRaceChange\b/g, 1],
  ["lastRaceHandled",      "lastRaceHandled",      /let\s+lastRaceHandled\b/g, 1],
  ["removeExhaustedStatus","removeExhaustedStatus",/function\s+removeExhaustedStatus\b/g, 1],
  ["applyTiredStatus",     "applyTiredStatus",     /function\s+applyTiredStatus\b/g, 1],
  ["removeTiredStatus",    "removeTiredStatus",    /function\s+removeTiredStatus\b/g, 1],
  ["computeWeaponAPTotal", "computeWeaponAPTotal", /function\s+computeWeaponAPTotal\b/g, 1],
];
/* names whose removal is phase-gated, so the harness can be run after phase 1 only */
const PHASE2 = new Set(["applyAllSkillBonuses","getAllTalentSkills","handleRaceChange","lastRaceHandled",
  "removeExhaustedStatus","applyTiredStatus","removeTiredStatus","computeWeaponAPTotal"]);
const PHASE_ARG = opt("--scope") || "all"; // phase1 | all

/* Things that must NEVER be removed by this work. [description, regex, min count] */
const PROTECTED = [
  ["flawKeys still declared and used",              /const\s+flawKeys\b/g, 1],
  ["flawKeys still used >= 4 times",                /(?<![\w$])flawKeys(?![\w$])/g, 4],
  ["BG_LIMITER_V2_REGISTERED guard intact",         /BG_LIMITER_V2_REGISTERED/g, 3],
  ["stat watched array keeps \"age\"",              /"age",\s*"str"/g, 1],
  ["stat watched array keeps \"edu\"",              /"app",\s*"edu",\s*"siz"/g, 1],
  ["stat watched array keeps \"major_wounds\"",     /"char_creation_lock",\s*"major_wounds"/g, 1],
  ["stat handler still writes major_wounds",        /update\["major_wounds"\]/g, 1],
  ["calc still applies talentBonus",                /const\s+talentBonus\b/g, 1],
  ["setDefaultTalentBonuses retained (live)",       /function\s+setDefaultTalentBonuses\b/g, 1],
  ["ensureRaceWatchers retained (live)",            /function\s+ensureRaceWatchers\b/g, 1],
  ["initializeRaceState retained (live)",           /function\s+initializeRaceState\b/g, 1],
  ["detonatorDataMap retained (Todo 8)",            /const\s+detonatorDataMap\b/g, 1],
  ["computeModButtons retained",                    /function\s+computeModButtons\b/g, 1],
  ["longRanges/closeRanges retained",               /const\s+closeRanges\b/g, 1],
  ["computeWeaponHit reflex literal retained",      /reflexBonus\s*=\s*\(optics === "reflex"/g, 1],
  ["buildTagsStr reflexActive retained",            /const\s+reflexActive\b/g, 1],
  ["ammoEffects retained (replaces AP helper)",     /const\s+ammoEffects\b/g, 1],
  ["Exhausted/Tired inline logic in change:strain", /getConditionLabel\("exhausted"\)/g, 1],
];

console.log(`\n== static checks (${PHASE}) on ${HTML} ==`);
try { new Function(jsRaw); ok("worker parses"); } catch (e) { bad("worker does not parse: " + e.message); }

for (const [id, name, declRe, expect] of TARGETS) {
  if (PHASE_ARG === "phase1" && PHASE2.has(name)) continue;
  const decl = (js.match(declRe) || []).length;
  if (PHASE === "pre") {
    if (decl !== expect) bad(`${id}: expected ${expect} declaration(s) before removal, found ${decl}`);
    else ok(`${id}: declaration present (${wordCount(name)} word occurrence(s))`);
  } else {
    const left = wordCount(name);
    /* `slots`, `talentSkills`, `picked5` and `getConditionLabel`-style names are shared by other
       scopes, so the declaration regex is authoritative; the word count is advisory. */
    if (decl !== 0) bad(`${id}: declaration still present after removal`);
    else ok(`${id}: declaration gone`);
    if (!["slots", "talentSkills"].includes(name) && left !== 0)
      bad(`${id}: ${left} residual occurrence(s) of the identifier remain (non-comment)`);
  }
}
/* talentSkills must be gone from BOTH sites at the end of phase 2 */
if (PHASE === "post" && PHASE_ARG !== "phase1") {
  const n = (js.match(/(?<![\w$])talentSkills(?![\w$])/g) || []).length;
  if (n !== 0) bad(`talentSkills: ${n} residual occurrence(s) after phase 2 (expected 0)`);
}
for (const [d, re, min] of PROTECTED) {
  const n = (js.match(re) || []).length;
  if (n < min) bad(`PROTECTED binding damaged: ${d} (found ${n}, need >= ${min})`);
  else ok("protected: " + d);
}
/* The only legitimate remaining references to the retired names are NONE;
   catch accidental retention of a call site to a removed function. */
if (PHASE === "post" && PHASE_ARG !== "phase1") {
  for (const n of ["applyAllSkillBonuses","getAllTalentSkills","handleRaceChange","removeExhaustedStatus",
                   "applyTiredStatus","removeTiredStatus","computeWeaponAPTotal"]) {
    if (wordCount(n) !== 0) bad(`${n} still referenced after removal`);
  }
}

finish();

function finish() {
  console.log("");
  if (fails.length) { console.log("FAIL (" + fails.length + ")"); fails.forEach((f) => console.log("  - " + f)); process.exit(1); }
  console.log("PASS");
  process.exit(0);
}
