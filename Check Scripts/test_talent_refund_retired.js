#!/usr/bin/env node
/*
 * Ghost of Arcadia — skill_points_talent_refund retirement proof (2026-12-09).
 *
 * The attr held the skill points the old Human ancestry talents paid back (-10 / -10 / -30) until the 2026-01-21 rewrite removed those talents.
 * Since then nothing set it, the XP tracker watcher reset it to 0 on every talent change, and calculateAndUpdateSkillValues still added a stored
 * value to Skills Spent. It is retired completely: the hidden input, the reader, the watch-list entry and the watcher's refund chain are gone, and
 * `migrateTalentSkillRefund` (called from afterAllSets) zeroes a stored nonzero value and writes ONE Change Log row under Ancestry. Skills Spent is
 * recomputed from scratch on every open, so the migration chains no recompute.
 *
 * The harness EXECUTES the whole worker with change-event dispatch (a migration that ignored its own watchers would otherwise look fine) and captures
 * the handler registerXPTrackerWatcher registers, to prove that the watcher now writes xp_spent_talent and nothing else.
 *
 * Usage: node test_talent_refund_retired.js ghost_of_arcadia.html [css] [translation.json]
 */
const fs = require("fs");
const path = require("path");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const trPath = process.argv[4] || path.join(path.dirname(htmlPath), "translation.json");
const raw = fs.readFileSync(htmlPath, "utf8");
const trRaw = fs.readFileSync(trPath, "utf8");
const TR = JSON.parse(trRaw);
const js = raw.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const markup = raw.slice(0, raw.indexOf('<script type="text/worker">'));
const stripped = js.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const REAL_LOG = console.log;
console.log = () => {};
const fails = [];
const bad = (m) => fails.push(m);
const eq = (got, want, what) => { if (JSON.stringify(got) !== JSON.stringify(want)) bad(`${what}: got ${JSON.stringify(got)} want ${JSON.stringify(want)}`); };

/* ── Roll20 stubs with event dispatch ────────────────────────────────── */
let STORE = {};
let WRITES = [];
let CAP = null;
const H = {};
const rowIds = (sec) => { const p = `repeating_${sec}_`; return [...new Set(Object.keys(STORE).filter((k) => k.startsWith(p)).map((k) => k.slice(p.length).split("_")[0]))]; };
const fire = (ev, attr) => {
  Object.keys(H).forEach((e) => {
    let hit = e === ev;
    const m = e.match(/^change:repeating_([a-z]+):(.+)$/);
    if (!hit && m && ev.startsWith(`change:repeating_${m[1]}_`)) hit = ev.endsWith("_" + m[2]);
    if (hit) H[e].slice().forEach((f) => f({ sourceAttribute: attr || "" }));
  });
};
globalThis.on = (ev, fn) => { if (CAP) { CAP.push({ ev: String(ev), fn }); return; } String(ev).split(/\s+/).forEach((e) => (H[e] = H[e] || []).push(fn)); };
globalThis.getAttrs = (keys, cb) => { const o = {}; keys.forEach((k) => { const v = STORE[k.toLowerCase()]; o[k] = v !== undefined ? v : ""; }); cb(o); };
globalThis.setAttrs = (obj, opt, cb) => {
  const silent = opt && typeof opt === "object" && opt.silent;
  const done = typeof opt === "function" ? opt : cb;
  WRITES.push({ ...obj });
  const changed = [];
  Object.keys(obj).forEach((r) => { const k = r.toLowerCase(); if (STORE[k] !== obj[r]) changed.push(k); STORE[k] = obj[r]; });
  if (!silent) changed.forEach((k) => fire(`change:${k}`, k));
  if (typeof done === "function") done();
};
globalThis.getSectionIDs = (sec, cb) => cb(rowIds(sec.replace(/^repeating_/, "")));
let ROWSEQ = 0;
globalThis.generateRowID = () => "-Row" + (++ROWSEQ);
globalThis.removeRepeatingRow = () => {};
globalThis.getTranslationByKey = (k) => (TR[k] !== undefined ? TR[k] : k);

let mod;
try { mod = new Function(js + "\nreturn { migrateTalentSkillRefund, registerXPTrackerWatcher, ancestryDataMap };")(); }
catch (e) { REAL_LOG("FAIL — worker threw at load:\n  " + e.message); process.exit(1); }
const fresh = (extra) => { STORE = { ...(extra || {}) }; WRITES = []; ROWSEQ = 0; };
const logRows = () => rowIds("changelog").map((id) => ({
  area: STORE[`repeating_changelog_${id}_log_area`], detail: STORE[`repeating_changelog_${id}_log_detail`], by: STORE[`repeating_changelog_${id}_log_by`] }));

/* ── 1. Static ───────────────────────────────────────────────────────── */
{
  if (/skill_points_talent_refund/.test(markup)) bad("skill_points_talent_refund is still in the markup");
  const uses = (stripped.match(/skill_points_talent_refund/g) || []).length;
  eq(uses, 3, "worker mentions of skill_points_talent_refund (the migration's fetch, read and write, nothing else)");
  if (/totalSkillPointsSpent\s*\+=\s*refund/.test(stripped)) bad("calculateAndUpdateSkillValues still adds a refund to Skills Spent");
  if (/skillPointRefunds|previousRefund|refundDelta|adjustedSkillSpent/.test(stripped)) bad("the watcher's refund chain is still in the worker");
  eq((stripped.match(/const migrateTalentSkillRefund\s*=/g) || []).length, 1, "migrateTalentSkillRefund declarations");
  if (!/afterAllSets\s*=\s*\(\)\s*=>\s*\{[\s\S]{0,6000}?migrateTalentSkillRefund\s*\(\s*\)\s*;/.test(stripped)) bad("migrateTalentSkillRefund() is not called from afterAllSets");
  if (!TR["changelog_detail_talent_skill_refund-u"]) bad("translation key changelog_detail_talent_skill_refund-u is missing");
  const keys = [...trRaw.matchAll(/^\t"([^"]+)":/gm)].map((m) => m[1]);
  eq(JSON.stringify(keys), JSON.stringify([...keys].sort()), "translation.json is alphabetical");
  eq(keys.length, new Set(keys).size, "translation.json keys are unique");
}

/* ── 2. Migration ────────────────────────────────────────────────────── */
fresh({ skill_points_talent_refund: "-10", total_skill_points_spent: "545" });
mod.migrateTalentSkillRefund();
eq(STORE.skill_points_talent_refund, "0", "a stored -10 is zeroed");
eq(STORE.total_skill_points_spent, "545", "the migration does not touch Skills Spent (it is recomputed on open)");
{
  const rows = logRows();
  eq(rows.length, 1, "one Change Log row is written");
  eq(rows[0] && rows[0].area, TR["changelog_area_ancestry-u"], "the row is filed under Ancestry");
  if (!rows[0] || !/-10 -> 0/.test(rows[0].detail || "") || !(rows[0].detail || "").includes(TR["changelog_detail_talent_skill_refund-u"])) bad("the row's detail does not name the retired refund and -10 -> 0: " + JSON.stringify(rows));
}
mod.migrateTalentSkillRefund(); mod.migrateTalentSkillRefund();
eq(logRows().length, 1, "running it again adds no row (idempotent)");
fresh({ skill_points_talent_refund: "30" });
mod.migrateTalentSkillRefund();
eq(STORE.skill_points_talent_refund, "0", "a stored positive value is zeroed too");
eq(logRows().length, 1, "a stored positive value is logged");
["", "0", "abc", undefined].forEach((val) => {
  fresh(val === undefined ? {} : { skill_points_talent_refund: val });
  mod.migrateTalentSkillRefund();
  eq([WRITES.length, logRows().length], [0, 0], `stored ${JSON.stringify(val)} writes nothing and logs nothing`);
});

/* ── 3. The XP tracker watcher writes xp_spent_talent and nothing else ── */
CAP = [];
mod.registerXPTrackerWatcher();
const reg = CAP; CAP = null;
eq(reg.length, 1, "registerXPTrackerWatcher registers one handler");
const watcher = reg[0].fn;
[["alteri", 0, ""], ["human", 2, "-10"], ["lyranni", 3, "0"], ["draevi", 1, "-30"]].forEach(([race, n, stored]) => {
  fresh({ showracials: race, total_skill_points_spent: "100", skill_points_talent_refund: stored });
  const keys = Object.keys(mod.ancestryDataMap[race].talents);
  let want = -10;
  keys.slice(0, n).forEach((k) => { STORE[`${race}_${k}`] = "1"; want += parseInt(mod.ancestryDataMap[race].talents[k].cost, 10) || 0; });
  watcher({ sourceAttribute: "showracials" });
  /* the dispatching harness also runs the pool watcher that xp_spent_talent triggers, so judge the watcher by its own (first) write and by every write */
  eq(WRITES[0], { xp_spent_talent: want }, `${race}: the watcher's own write is xp_spent_talent only`);
  eq(WRITES.some((w) => "skill_points_talent_refund" in w || "total_skill_points_spent" in w), false, `${race}: nothing writes the refund or Skills Spent`);
  eq(STORE.total_skill_points_spent, "100", `${race}: Skills Spent is not touched by the watcher`);
  eq(STORE.skill_points_talent_refund, stored, `${race}: the watcher no longer resets the refund (the migration owns that)`);
});

console.log = REAL_LOG;
if (fails.length) { console.log("FAIL — " + fails.length + " problem(s):\n  " + fails.join("\n  ")); process.exit(1); }
console.log("PASS — skill_points_talent_refund retired: attr, reader and watcher chain gone, a stored value is zeroed once and logged, the XP tracker watcher writes xp_spent_talent only");
