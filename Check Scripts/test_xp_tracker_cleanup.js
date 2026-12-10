#!/usr/bin/env node
/*
 * Ghost of Arcadia — XP tracker watcher cleanup proof (2026-12-09).
 *
 * registerXPTrackerWatcher is LIVE: it writes xp_spent_talent (the ancestry talent spend, with the free -10 credit), which feeds the XP Pool
 * Remaining formula and the Ledger display, and it resets skill_points_talent_refund. What was dead inside it:
 *   - xp_pool_total_talent: watched and read, never written and never declared in the markup, so the pool total was always 0;
 *   - xp_remaining_talent: written (always 0 for that reason), read by nothing;
 *   - skillPointRefunds: an empty map for every ancestry since the 2026-01-21 Human rewrite, so the refund was always 0.
 * The refund RESET stays on purpose. A character last saved before January 2026 may still hold a stored skill_points_talent_refund (the old Human
 * talents paid -10 / -10 / -30), calculateAndUpdateSkillValues still adds it to Skills Spent, and the next talent change has always zeroed it here.
 * Deleting the write would pin such a character's figure for good.
 *
 * The harness EXECUTES the whole worker, captures the handler registerXPTrackerWatcher registers, and compares its setAttrs against an independent
 * transcription of the behaviour: spent = -10 + the cost of every ticked talent, refund = 0, Skills Spent moves by (0 - the stored refund).
 * Optional `--against <old.html>` also runs the pre-change worker and requires identical writes apart from xp_remaining_talent (a one-off).
 *
 * Usage: node test_xp_tracker_cleanup.js ghost_of_arcadia.html [css] [translation.json] [--against old.html]
 */
const fs = require("fs");
const path = require("path");
const args = process.argv.slice(2);
const ai = args.indexOf("--against");
const againstPath = ai >= 0 ? args.splice(ai, 2)[1] : null;
const htmlPath = args[0] || "ghost_of_arcadia.html";
const trPath = args[2] || path.join(path.dirname(htmlPath), "translation.json");
const TR = JSON.parse(fs.readFileSync(trPath, "utf8"));
const REAL_LOG = console.log;
console.log = () => {};
const fails = [];
const bad = (m) => fails.push(m);
const eq = (got, want, what) => { if (JSON.stringify(got) !== JSON.stringify(want)) bad(`${what}: got ${JSON.stringify(got)} want ${JSON.stringify(want)}`); };
const strip = (t) => t.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const workerOf = (file) => fs.readFileSync(file, "utf8").match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];

/* ── harness: stores, handlers, capture of the watcher under test ────── */
let STORE = {};
let WRITES = [];
let CAP = null;
const H = {};
globalThis.on = (ev, fn) => { if (CAP) { CAP.push({ ev: String(ev), fn }); return; } String(ev).split(/\s+/).forEach((e) => (H[e] = H[e] || []).push(fn)); };
globalThis.getAttrs = (keys, cb) => { const o = {}; keys.forEach((k) => { const v = STORE[k.toLowerCase()]; o[k] = v !== undefined ? v : ""; }); cb(o); };
globalThis.setAttrs = (obj, opt, cb) => {
  const done = typeof opt === "function" ? opt : cb;
  WRITES.push({ ...obj });
  Object.keys(obj).forEach((k) => { STORE[k.toLowerCase()] = obj[k]; });
  if (typeof done === "function") done();
};
globalThis.getSectionIDs = (s, cb) => cb([]);
globalThis.generateRowID = () => "-Row1";
globalThis.removeRepeatingRow = () => {};
globalThis.getTranslationByKey = (k) => (TR[k] !== undefined ? TR[k] : k);

const load = (file) => {
  const js = workerOf(file);
  let m;
  try { m = new Function(js + "\nreturn { registerXPTrackerWatcher, ancestryDataMap };")(); }
  catch (e) { REAL_LOG(`FAIL — worker threw at load (${file}):\n  ` + e.message); process.exit(1); }
  CAP = [];
  m.registerXPTrackerWatcher();
  const reg = CAP; CAP = null;
  if (reg.length !== 1) { REAL_LOG(`FAIL — registerXPTrackerWatcher registered ${reg.length} handlers, want 1`); process.exit(1); }
  return { events: reg[0].ev.split(/\s+/), fire: reg[0].fn, map: m.ancestryDataMap };
};

const cur = load(htmlPath);
const src = strip(workerOf(htmlPath));
const markup = fs.readFileSync(htmlPath, "utf8");
const markupOnly = markup.slice(0, markup.indexOf('<script type="text/worker">'));

/* ── 1. Static ───────────────────────────────────────────────────────── */
{
  if (/xp_pool_total_talent/.test(src) || /xp_pool_total_talent/.test(markupOnly)) bad("xp_pool_total_talent is still referenced");
  if (/xp_remaining_talent/.test(src) || /xp_remaining_talent/.test(markupOnly)) bad("xp_remaining_talent is still referenced");
  if (/skillPointRefunds/.test(src)) bad("the empty skillPointRefunds map is still in the worker");
  eq(cur.events.includes("change:xp_pool_total_talent"), false, "the watcher is still registered on change:xp_pool_total_talent");
  eq(cur.events.includes("change:showracials"), true, "the watcher no longer fires on change:showracials");
  /* it must still fire for every ancestry talent checkbox */
  const want = [];
  Object.entries(cur.map).forEach(([race, d]) => Object.keys(d.talents || {}).forEach((k) => want.push(`change:${race}_${k}`)));
  eq(want.every((e) => cur.events.includes(e)), true, "a talent checkbox event is missing from the watcher");
  /* the refund reset stays: attr declared, read by the skill recompute, written by the watcher */
  if (!/name="attr_skill_points_talent_refund"/.test(markupOnly)) bad("attr_skill_points_talent_refund is gone from the markup");
  if (!/const refund = parseInt\(values\.skill_points_talent_refund, 10\) \|\| 0;/.test(src)) bad("calculateAndUpdateSkillValues no longer reads the stored refund");
  if (!/skill_points_talent_refund:\s*refund/.test(src)) bad("the watcher no longer resets skill_points_talent_refund");
  if (!/xp_spent_talent:\s*spent/.test(src)) bad("the watcher no longer writes xp_spent_talent");
}

/* ── 2. Behaviour against the independent transcription ──────────────── */
const scenarios = [
  { name: "no talents ticked", race: "alteri", ticked: 0, refund: "", sps: "40" },
  { name: "one talent ticked", race: "human", ticked: 1, refund: "0", sps: "40" },
  { name: "three ticked, lyranni", race: "lyranni", ticked: 3, refund: "0", sps: "75" },
  { name: "stored legacy refund -10 is reset and Skills Spent moves by +10", race: "human", ticked: 2, refund: "-10", sps: "30" },
  { name: "stored legacy refund -30", race: "draevi", ticked: 1, refund: "-30", sps: "10" },
  { name: "no showracials falls back to alteri", race: "", ticked: 2, refund: "0", sps: "20" },
];
const expected = (map, sc) => {
  const race = sc.race || "alteri";
  const keys = Object.keys(map[race].talents);
  const n = sc.ticked;
  let spent = -10;
  keys.slice(0, n).forEach((k) => { spent += parseInt(map[race].talents[k].cost, 10) || 0; });
  const prev = parseInt(sc.refund, 10) || 0;
  return { xp_spent_talent: spent, skill_points_talent_refund: 0, total_skill_points_spent: (parseInt(sc.sps, 10) || 0) + (0 - prev) };
};
const run = (loaded, sc) => {
  STORE = { showracials: sc.race, skill_points_talent_refund: sc.refund, total_skill_points_spent: sc.sps };
  const race = sc.race || "alteri";
  const keys = Object.keys(loaded.map[race].talents);
  const n = sc.ticked;
  keys.slice(0, n).forEach((k) => { STORE[`${race}_${k}`] = "1"; });
  WRITES = [];
  loaded.fire({ sourceAttribute: "showracials" });
  return WRITES;
};
scenarios.forEach((sc) => {
  const w = run(cur, sc);
  if (w.length !== 1) { bad(`${sc.name}: ${w.length} setAttrs calls, want 1`); return; }
  eq(w[0], expected(cur.map, sc), sc.name);
  if ("xp_remaining_talent" in w[0]) bad(`${sc.name}: still writes xp_remaining_talent`);
});

/* ── 3. Optional differential against the pre-change worker ──────────── */
if (againstPath) {
  const old = load(againstPath);
  scenarios.forEach((sc) => {
    const a = { ...run(old, sc)[0] };
    delete a.xp_remaining_talent;
    const b = run(cur, sc)[0];
    eq(b, a, `differential: ${sc.name}`);
  });
}

console.log = REAL_LOG;
if (fails.length) { console.log("FAIL — " + fails.length + " problem(s):\n  " + fails.join("\n  ")); process.exit(1); }
console.log(`PASS — xp tracker watcher: dead pool attrs and empty refund map gone, xp_spent_talent and the refund reset unchanged across ${scenarios.length} scenarios${againstPath ? ", identical to the pre-change worker" : ""}`);
