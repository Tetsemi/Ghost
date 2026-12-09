#!/usr/bin/env node
/*
 * Ghost of Arcadia — Background XP Start retirement proof (2026-12-09).
 *
 * The 30 XP in "Background XP Start" was the version 1 pool that paid for background talents. Backgrounds no longer grant talents, so
 * nothing in the rules grants it. A character that already holds it keeps its XP Pool Remaining: `migrateBackgroundXp` moves the value into ONE
 * XP Gained ledger row and zeroes the old attr; the field is gone from the markup and nothing forces it back to 30 on open. The harness EXECUTES
 * the whole worker and dispatches change: events from setAttrs (honouring { silent: true }), because the pool is recomputed by the ledger
 * aggregator's own watcher and a harness that did not dispatch would pass a migration whose row never reaches the pool.
 *
 * Usage: node test_background_xp.js ghost_of_arcadia.html [css] [translation.json]
 */
const fs = require("fs");
const path = require("path");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const cssPath = process.argv[3] || htmlPath.replace(/\.html$/, ".css");
const trPath = process.argv[4] || path.join(path.dirname(htmlPath), "translation.json");
const raw = fs.readFileSync(htmlPath, "utf8");
const css = fs.readFileSync(cssPath, "utf8");
const trRaw = fs.readFileSync(trPath, "utf8");
const TR = JSON.parse(trRaw);
const js = raw.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const markup = raw.slice(0, raw.indexOf('<script type="text/worker">'));
const stripped = js.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const REAL_LOG = console.log;
console.log = () => {};
const fails = [];
const bad = (m) => fails.push(m);
const eq = (got, want, what) => { if (got !== want) bad(`${what}: got ${JSON.stringify(got)} want ${JSON.stringify(want)}`); };

/* ── Roll20 stubs with event dispatch ────────────────────────────────── */
let STORE = {};
let RAWKEYS = [];
const H = {};
let ROWSEQ = 0;
const rowIds = (sec) => { const p = `repeating_${sec}_`; return [...new Set(Object.keys(STORE).filter((k) => k.startsWith(p)).map((k) => k.slice(p.length).split("_")[0]))]; };
const fire = (ev, attr) => {
  Object.keys(H).forEach((e) => {
    let hit = e === ev;
    const m = e.match(/^change:repeating_([a-z]+):(.+)$/);
    if (!hit && m && ev.startsWith(`change:repeating_${m[1]}_`)) hit = ev.endsWith("_" + m[2]);
    if (hit) H[e].slice().forEach((f) => f({ sourceAttribute: attr || "" }));
  });
};
const on = (ev, fn) => String(ev).split(/\s+/).forEach((e) => (H[e] = H[e] || []).push(fn));
const getAttrs = (keys, cb) => { const o = {}; keys.forEach((k) => { const lk = k.toLowerCase(); o[k] = STORE[lk] !== undefined ? STORE[lk] : ""; }); cb(o); };
const setAttrs = (obj, opt, cb) => {
  const silent = opt && typeof opt === "object" && opt.silent;
  const done = typeof opt === "function" ? opt : cb;
  const changed = [];
  Object.keys(obj).forEach((r) => { RAWKEYS.push(r); const k = r.toLowerCase(); if (STORE[k] !== obj[r]) changed.push(k); STORE[k] = obj[r]; });
  if (!silent) changed.forEach((k) => fire(`change:${k}`, k));
  if (typeof done === "function") done();
};
const getSectionIDs = (sec, cb) => cb(rowIds(sec.replace(/^repeating_/, "")));
const generateRowID = () => "-Row" + (++ROWSEQ);
Object.assign(globalThis, { on, getAttrs, setAttrs, getSectionIDs, generateRowID, removeRepeatingRow: () => {},
  getTranslationByKey: (k) => TR[k] !== undefined ? TR[k] : k });

let mod;
try {
  mod = new Function(js + "\nreturn { migrateBackgroundXp };")();
} catch (e) { REAL_LOG("FAIL — worker threw at load:\n  " + e.message); process.exit(1); }

const fresh = (extra) => { STORE = { ...(extra || {}) }; RAWKEYS = []; ROWSEQ = 0; };
const ledger = () => rowIds("ledger").map((id) => ({ id, choice: STORE[`repeating_ledger_${id}_ledger_choice`], value: STORE[`repeating_ledger_${id}_ledger_choice_value`], desc: STORE[`repeating_ledger_${id}_ledger_choice_description`] }));
const pool = () => STORE.xp_remaining;
/* the pool as the worker computes it, fired the way a talent tick would */
const recompute = () => fire("change:xp_spent_talent", "xp_spent_talent");

/* ── 1. Static: markup, call site, data ──────────────────────────────── */
{
  if (/attr_background_xp/.test(markup)) bad("attr_background_xp is still in the markup");
  if (/xp_bg_start-u/.test(markup) || /xp_bg_start-u/.test(trRaw)) bad("xp_bg_start-u is still referenced or defined");
  if (/Background XP Start"/.test(markup)) bad("the Background XP Start label is still in the markup");
  if (/sheet-xp-base/.test(css) || /sheet-xp-base/.test(markup)) bad(".sheet-xp-base is still used or styled");
  if (/normalUpdates\.background_xp\s*=/.test(stripped) || /background_xp\s*=\s*30/.test(stripped)) bad("the open handler still forces background_xp to 30");
  if (/getAttrs\(\[[^\]]*"background_xp"[^\]]*"new_character_flag"/.test(stripped) || /"new_character_flag"[^\]]*"background_xp"/.test(stripped)) bad("the open handler still fetches background_xp");
  eq((stripped.match(/const migrateBackgroundXp\s*=/g) || []).length, 1, "migrateBackgroundXp declarations");
  if (!/afterAllSets\s*=\s*\(\)\s*=>\s*\{[\s\S]{0,6000}?migrateBackgroundXp\s*\(\s*\)\s*;/.test(stripped)) bad("migrateBackgroundXp() is not called from afterAllSets");
  if (!/toInt\(values\["background_xp"\]\)/.test(stripped)) bad("the pool formula no longer reads background_xp, so an unmigrated character would be short");
  eq((H["change:background_xp"] || []).length >= 1, true, "the pool watcher is still registered on change:background_xp");
  ["ledger_foundational_xp-u", "changelog_detail_background_xp_moved-u"].forEach((k) => { if (!TR[k]) bad(`translation key ${k} is missing`); });
  const keys = [...trRaw.matchAll(/^\t"([^"]+)":/gm)].map((m) => m[1]);
  eq(JSON.stringify(keys), JSON.stringify([...keys].sort()), "translation.json is alphabetical");
  eq(keys.length, new Set(keys).size, "translation.json keys are unique");
}

/* ── 2. Existing character: the 30 moves, the pool does not ──────────── */
fresh({ background_xp: "30", xpledger_gained_xp: "0", xp_spent_talent: "-10", xp_spent_career_talent: "-5" });
recompute();
const before = pool();
eq(before, 45, "pool before the migration (30 + 10 + 5)");
mod.migrateBackgroundXp();
{
  const rows = ledger();
  eq(rows.length, 1, "one ledger row is created");
  eq(rows[0] && rows[0].choice, "xp_gained", "the row's choice is XP Gained");
  eq(rows[0] && rows[0].value, "30", "the row carries the stored 30");
  eq(rows[0] && rows[0].desc, TR["ledger_foundational_xp-u"], "the row is described");
  eq(STORE.background_xp, "0", "the old attr is zeroed");
  eq(STORE.xpledger_gained_xp, 30, "XP Gained Total picks the row up through the aggregator");
  eq(pool(), before, "XP Pool Remaining is unchanged by the migration");
  const own = RAWKEYS.filter((k) => /^repeating_ledger_/.test(k));
  if (!own.length || !own.every((k) => /^repeating_ledger_-Row\d+_/.test(k))) bad("the row id was not kept exactly as generated: " + JSON.stringify(own));
  const log = Object.keys(STORE).filter((k) => /^repeating_changelog_.*_log_detail$/.test(k)).map((k) => STORE[k]);
  eq(log.length, 1, "one Change Log row is written");
  if (!log[0] || !log[0].includes("30")) bad("the Change Log detail does not name the 30: " + JSON.stringify(log));
  eq(STORE[Object.keys(STORE).find((k) => /^repeating_changelog_.*_log_area$/.test(k))], TR["changelog_area_background-u"], "the Change Log row is filed under Background");
}

/* ── 3. Idempotent, and a deleted row is never recreated ─────────────── */
mod.migrateBackgroundXp(); mod.migrateBackgroundXp();
eq(ledger().length, 1, "running it again adds no row");
{
  const id = ledger()[0].id;
  Object.keys(STORE).filter((k) => k.startsWith(`repeating_ledger_${id}_`)).forEach((k) => delete STORE[k]);
  mod.migrateBackgroundXp();
  eq(ledger().length, 0, "a row the player deleted is not recreated on the next open");
}

/* ── 4. New character: nothing stored, nothing created ───────────────── */
fresh({ xpledger_gained_xp: "0", xp_spent_talent: "-10", xp_spent_career_talent: "-5" });
mod.migrateBackgroundXp();
eq(ledger().length, 0, "a new character gets no ledger row");
eq(STORE.background_xp, undefined, "a new character gets no background_xp");
recompute();
eq(pool(), 15, "a new character's pool is the two free-pick credits only");

/* ── 5. Garbage values do not create rows ────────────────────────────── */
["", "0", "-5", "abc"].forEach((val) => {
  fresh({ background_xp: val });
  mod.migrateBackgroundXp();
  eq(ledger().length, 0, `background_xp ${JSON.stringify(val)} creates no row`);
});
/* a stored value that is not 30 moves as stored */
fresh({ background_xp: "40", xpledger_gained_xp: "0", xp_spent_talent: "0", xp_spent_career_talent: "0" });
mod.migrateBackgroundXp();
eq(ledger()[0] && ledger()[0].value, "40", "a stored value other than 30 moves as stored");

console.log = REAL_LOG;
if (fails.length) { REAL_LOG("FAIL (" + fails.length + ")\n  " + fails.join("\n  ")); process.exit(1); }
REAL_LOG("PASS — Background XP Start retired: static checks, existing character keeps its pool, idempotent, new character starts without it");
