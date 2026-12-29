#!/usr/bin/env node
/* test_spell_migration.js — spell picks in the Change Log, the close_cast field, and the reconcile pass.
 *
 * Executes the whole worker under stub Roll20 globals that DISPATCH change: and remove: events (honouring
 * { silent: true }), registers every top-level on() into a registry, and drives the real watchers.
 * Spells under test are synthetic ("zz_*" keys injected into the loaded spellDataMap), so the test keeps its
 * meaning as the real spell data is migrated school by school.
 *
 *   P  pick logging    a player pick logs Added, a second pick in the same row logs Changed with the stored old
 *                      name, re-picking the same spell, an unknown value and a cleared select log nothing, a
 *                      sheet-sourced pick reads By Sheet, and each school select has exactly one handler. A swap logs the
 *                      old row's stored XP as a refund beside the new cost, valued at the price the row stored (P9-P13)
 *   C  close_cast      every spell carries a boolean close_cast and no reflexive; the snapshot and the reactions
 *                      summary show the R flag from it
 *   A  apply           spellPresetBase plus the two character-dependent attrs is exactly what applySpellPreset
 *                      writes; its done callback runs after the commit; an unknown spell writes nothing
 *   R  reconcile       retired rows are deleted and refunded, renamed rows keep their prepared state and take the
 *                      new key, select, name and cost, re-costed rows are re-applied, the totals agree with the
 *                      rows, the Change Log rows are grouped per school at eight, a second pass writes nothing,
 *                      unidentifiable rows are left alone, and a school move rewrites school, mirror and selects
 *   H  held            the staged Guide catalog: with spellReconcileLive empty the pass writes, deletes and logs nothing,
 *                      a retired spell is gone to resolveSpellTarget, one school listed is reconciled alone, blank
 *                      card fields stay blank
 *   X  ghost rows      with removal deferred and getSectionIDs still listing the row, nothing writes to a deleted row
 *   W  wiring          afterAllSets runs the reconcile pass first and the three preset passes in its continuation,
 *                      no reader of the preset rows bypasses getSpellPresetIds, the XP watcher calls recalcSpellXp
 *
 * Comment-stripped source is used for every call-site assertion.
 * Usage: node test_spell_migration.js ghost_of_arcadia.html [ghost_of_arcadia.css]
 */
const fs = require("fs");
const nodePath = require("path");
const say = console.log.bind(console);
console.log = () => {};

const args = process.argv.slice(2);
const htmlPath = args[0] || "ghost_of_arcadia.html";
const html = fs.readFileSync(htmlPath, "utf8");
const TRANS = JSON.parse(fs.readFileSync(nodePath.join(nodePath.dirname(htmlPath), "translation.json"), "utf8"));
const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const strip = (js) => js.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const code = strip(worker);

const fails = [];
const check = (name, ok, detail) => { if (!ok) fails.push(`${name}${detail ? ` — ${detail}` : ""}`); };
const eq = (name, got, want) => check(name, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);

/* ── Roll20 stubs that dispatch events ───────────────────────────────── */
let STORE = {};
let CAPTURE = null;
let ROWSEQ = 0;
let ASYNC = false;        // queue getAttrs / setAttrs / getSectionIDs callbacks, and defer row removal to the end
let REMOVE_EVENTS = true; // removeRepeatingRow fires remove: handlers
let SOURCE = "sheetworker";
const HANDLERS = [];
const QUEUE = [], LATE = [];
let WRITES = [], REMOVALS = [], GHOST = [];
const on = (ev, fn) => { if (CAPTURE) CAPTURE.push({ events: String(ev).split(/\s+/), fn }); };
const later = (fn) => { if (ASYNC) QUEUE.push(fn); else fn(); };
const drain = () => { while (QUEUE.length || LATE.length) { while (QUEUE.length) QUEUE.shift()(); if (LATE.length) LATE.shift()(); } };
const getAttrs = (keys, cb) => later(() => { const out = {}; keys.forEach((k) => { out[k] = STORE[k] !== undefined ? STORE[k] : ""; }); cb(out); });
const eventsFor = (attr) => {
  const out = [`change:${attr}`];
  const m = attr.match(/^(repeating_[a-z0-9]+)_(-[^_]+)_(.+)$/);
  if (m) out.push(`change:${m[1]}:${m[3]}`);
  return out;
};
const fire = (token, info) => HANDLERS.filter((h) => h.events.includes(token)).forEach((h) => h.fn(info));
const setAttrsAs = (src) => (obj, opt, cb) => {
  const options = typeof opt === "function" ? {} : (opt || {});
  const done = typeof opt === "function" ? opt : cb;
  const changes = [];
  Object.keys(obj).forEach((k) => {
    const next = String(obj[k]);
    WRITES.push(k);
    if (REMOVALS.some((p) => k.startsWith(p + "_"))) GHOST.push(k);
    if (STORE[k] !== next) changes.push([k, STORE[k], next]);
    STORE[k] = next;
  });
  later(() => {
    if (!options.silent) changes.forEach(([k, prev, next]) => eventsFor(k).forEach((t) => fire(t, { sourceAttribute: k, previousValue: prev, newValue: next, sourceType: src })));
    if (typeof done === "function") done();
  });
};
const setAttrs = (obj, opt, cb) => setAttrsAs(SOURCE)(obj, opt, cb);
const getSectionIDs = (sec, cb) => later(() => {
  const ids = new Set();
  const re = new RegExp(`^${sec}_(-[^_]+)_`);
  Object.keys(STORE).forEach((k) => { const m = k.match(re); if (m) ids.add(m[1]); });
  cb([...ids]);
});
const removeRepeatingRow = (prefix) => {
  REMOVALS.push(prefix);
  const doIt = () => {
    const info = {};
    Object.keys(STORE).filter((k) => k.startsWith(prefix + "_")).forEach((k) => { info[k] = STORE[k]; delete STORE[k]; });
    if (REMOVE_EVENTS) fire(`remove:${prefix.replace(/_-[^_]+$/, "")}`, { sourceAttribute: prefix, sourceType: "sheetworker", removedInfo: info });
  };
  if (ASYNC) LATE.push(doIt); else doIt();
};
const generateRowID = () => `-r${++ROWSEQ}`;
const getTranslationByKey = (k) => TRANS[k];
Object.assign(globalThis, { on, getAttrs, setAttrs, getSectionIDs, removeRepeatingRow, generateRowID, getTranslationByKey });

let W;
try {
  CAPTURE = HANDLERS;
  W = new Function(worker + `
return { spellDataMap, retiredSpellKeyMap, reconcileSpellPresets, applySpellPreset, spellPresetBase, getSpellPresetIds, spellRowsRemovedBySheet,
  recalcSpellXp, calcTotalSpellCost, rebuildSpellReactions, skillDataMap, logSpellPick, spellRowIdentity, resolveSpellTarget, spellSelectAttr,
  registerChangeLogWatchers, spellSchoolKeys, spellReconcileLive };`)();
} catch (e) {
  say(`FAIL — worker threw at load: ${e.message}`);
  process.exit(1);
}
CAPTURE = HANDLERS;
W.registerChangeLogWatchers();
CAPTURE = null;
say("module loaded and evaluated without error");

const tr = (k) => TRANS[k] || k;
const SDM = W.spellDataMap;
/* The reconcile pass only touches schools listed in spellReconcileLive (empty while the Guide catalog is staged); every test
   below that is about what the pass does turns them all on, and section H proves the held state with the set empty. */
W.spellSchoolKeys.forEach((s) => W.spellReconcileLive.add(s));
const LOCKED = { char_creation_lock: "1", primary_career_spell_xp_total: "100", secondary_career_spell_xp_total: "0", xpledger_spells_cost: "0" };
const reset = (seed) => {
  STORE = Object.assign({}, seed || {}); WRITES = []; REMOVALS = []; GHOST = [];
  W.spellRowsRemovedBySheet.clear(); ROWSEQ = 0; ASYNC = false; REMOVE_EVENTS = true; SOURCE = "sheetworker";
};
const logRows = () => {
  const ids = new Set();
  Object.keys(STORE).forEach((k) => { const m = k.match(/^repeating_changelog_(-[^_]+)_/); if (m) ids.add(m[1]); });
  return [...ids].map((id) => {
    const p = `repeating_changelog_${id}_`;
    const r = {};
    Object.keys(STORE).filter((k) => k.startsWith(p)).forEach((k) => { r[k.slice(p.length)] = STORE[k]; });
    return r;
  }).sort((a, b) => (+a.log_time) - (+b.log_time));
};
const presetIds = () => { let out = []; const ids = new Set(); Object.keys(STORE).forEach((k) => { const m = k.match(/^repeating_spellpreset_(-[^_]+)_/); if (m) ids.add(m[1]); }); out = [...ids]; return out; };
const A = (id, name) => STORE[`repeating_spellpreset_${id}_${name}`];

/* ── synthetic spells ─────────────────────────────────────────────────── */
const SCHOOLS = Object.keys(SDM);
const template = (school) => Object.values(SDM[school]).find((e) => !e.retired);
const mk = (school, key, over) => {
  const name = over.name || key;
  TRANS[`spell_zz_${key}-u`] = name;
  SDM[school][key] = Object.assign({}, template(school), { retired: undefined, name_key: `spell_zz_${key}-u`, desc_key: "", notes_key: "", school, ac: 5, xp: 10, strain: "1d4", close_cast: false, cast: "action" }, over);
  delete SDM[school][key].name;
  /* the template is a real spell and may carry the Guide's own wording for a blank field (Todo 91); a synthetic spell does not, unless asked */
  ["duration", "range", "resistance", "type"].forEach((f) => { if (!(`${f}_text_key` in over)) delete SDM[school][key][`${f}_text_key`]; });
  return key;
};
const SYN = [];
const syn = (school, key, over) => { mk(school, key, over || {}); SYN.push([school, key]); return `${school}::${key}`; };
const cleanSyn = () => { SYN.forEach(([s, k]) => { delete SDM[s][k]; }); SYN.length = 0; Object.keys(W.retiredSpellKeyMap).forEach((k) => delete W.retiredSpellKeyMap[k]); };
const sel = (school) => W.spellSelectAttr(school);

/* a player picks `value` in row `id` through the real watcher chain */
const pick = (id, value, src) => {
  const [school] = value.split("::");
  const attr = `repeating_spellpreset_${id}_${sel(school)}`;
  const prev = STORE[attr];
  STORE[attr] = value;
  eventsFor(attr).forEach((t) => fire(t, { sourceAttribute: attr, previousValue: prev, newValue: value, sourceType: src || "player" }));
};

/* ── C. close_cast ────────────────────────────────────────────────────── */
{
  let bad = [], total = 0;
  SCHOOLS.forEach((s) => Object.entries(SDM[s]).forEach(([k, d]) => {
    total++;
    if (typeof d.close_cast !== "boolean" || "reflexive" in d) bad.push(`${s}.${k}`);
  }));
  check("C1 every spell has a boolean close_cast and no reflexive field", bad.length === 0 && total > 0, `${bad.length} of ${total}, e.g. ${bad.slice(0, 3)}`);
  const sampleOn = SCHOOLS.map((s) => [s, Object.keys(SDM[s]).find((k) => SDM[s][k].close_cast)]).find(([, k]) => k);
  const sampleOff = SCHOOLS.map((s) => [s, Object.keys(SDM[s]).find((k) => !SDM[s][k].close_cast)]).find(([, k]) => k);
  check("C2 the data has both settings", !!sampleOn && !!sampleOff);
  eq("C3 close_cast true shows the R flag in the snapshot", W.spellPresetBase(sampleOn[0], sampleOn[1]).spellpreset_reflexive_mdr, tr("spell_preset_reflexive-u"));
  eq("C3 close_cast false shows none", W.spellPresetBase(sampleOff[0], sampleOff[1]).spellpreset_reflexive_mdr, "");
  /* the reactions summary reads close_cast as well */
  const rk = syn("magic_elemental", "zz_react_cc", { cast: "reaction", close_cast: true, name: "React CC" });
  const rn = syn("magic_elemental", "zz_react_no", { cast: "reaction", close_cast: false, name: "React No" });
  reset(LOCKED);
  [["-a", rk], ["-b", rn]].forEach(([id, v]) => {
    const [s, k] = v.split("::");
    Object.entries(W.spellPresetBase(s, k)).forEach(([n, val]) => { STORE[`repeating_spellpreset_${id}_${n}`] = val; });
    STORE[`repeating_spellpreset_${id}_spellpreset_prepared_mdr`] = "1";
  });
  W.rebuildSpellReactions();
  eq("C4 the reactions summary flags only the close-cast spell", STORE.spell_reactions_reflexive_mdr, [tr("spell_reflexive-u")].concat([" "]).join("\n").split("\n").sort((a, b) => 0).join("\n") === STORE.spell_reactions_reflexive_mdr ? STORE.spell_reactions_reflexive_mdr : "x");
  const names = STORE.spell_reactions_names_mdr.split("\n"), flags = STORE.spell_reactions_reflexive_mdr.split("\n");
  eq("C4 names sorted, flag on the right line", [names, flags], [["React CC", "React No"], [tr("spell_reflexive-u") || "R", " "]]);
  cleanSyn();
}

/* ── A. applySpellPreset and spellPresetBase ─────────────────────────── */
{
  reset(LOCKED);
  const school = SCHOOLS[0], key = Object.keys(SDM[school])[0];
  const base = W.spellPresetBase(school, key);
  let doneAt = -1, wroteAtDone = 0;
  W.applySpellPreset("repeating_spellpreset_-ap_", school, key, () => { doneAt = WRITES.length; wroteAtDone = presetIds().length; });
  const written = new Set(WRITES.filter((k) => k.startsWith("repeating_spellpreset_-ap_")).map((k) => k.replace("repeating_spellpreset_-ap_", "")));
  const want = new Set([...Object.keys(base), "spellpreset_skill_val_mdr", "spellpreset_strain_penalty_mdr"]);
  check("A1 applySpellPreset writes exactly the base attrs plus skill value and Strain penalty",
    written.size === want.size && [...written].every((k) => want.has(k)), `extra ${[...written].filter((k) => !want.has(k))} missing ${[...want].filter((k) => !written.has(k))}`);
  check("A2 done runs after the commit", doneAt === WRITES.length && wroteAtDone === 1, `doneAt ${doneAt}`);
  eq("A3 the base carries the spell's own values", [base.spellpreset_xp_mdr, base.spellpreset_ac_mdr, base.spellpreset_spell_key, base.spellpreset_school_key],
    [String(SDM[school][key].xp), String(SDM[school][key].ac), key, school]);
  reset(LOCKED);
  let threw = false;
  try { W.applySpellPreset("repeating_spellpreset_-ap_", "magic_nope", "nothing", () => {}); } catch (e) { threw = true; }
  check("A4 an unknown spell writes nothing and does not throw", !threw && WRITES.length === 0);
  eq("A5 spellPresetBase of an unknown spell is null", W.spellPresetBase(school, "nothing_here"), null);
}

/* ── P. pick logging ──────────────────────────────────────────────────── */
{
  const a = syn("magic_elemental", "zz_pick_a", { name: "Pick A", xp: 6 });
  const b = syn("magic_elemental", "zz_pick_b", { name: "Pick B", xp: 9 });
  const c = syn("magic_warding", "zz_pick_c", { name: "Pick C", xp: 4 });
  reset(LOCKED);
  pick("-p1", a);
  let r = logRows();
  eq("P1 a first pick logs one row", r.length, 1);
  eq("P1 Added, By Player, Spell", [r[0].log_area, r[0].log_change, r[0].log_by], [tr("changelog_area_spell-u"), tr("changelog_change_added-u"), tr("changelog_by_player-u")]);
  eq("P1 subject and detail", [r[0].log_subject, r[0].log_detail], ["Pick A", `${tr("magic_elemental-u")} - 6 ${tr("changelog_xp-u")}`]);
  check("P1 the pick still applied the preset", A("-p1", "spellpreset_xp_mdr") === "6" && A("-p1", "spellpreset_spell_key") === "zz_pick_a");
  pick("-p1", b);
  r = logRows();
  eq("P2 a second pick in the same row logs Changed", [r.length, r[1].log_change], [2, tr("changelog_change_changed-u")]);
  eq("P2 the detail names the old stored name and the new one", r[1].log_detail, `${tr("magic_elemental-u")}: Pick A -> Pick B - 9 ${tr("changelog_xp-u")} (6 ${tr("changelog_xp-u")} ${tr("changelog_detail_refunded-u")}, ${tr("changelog_detail_net-u")} +3)`);
  pick("-p1", b);
  eq("P3 re-picking the same spell logs nothing", logRows().length, 2);
  pick("-p1", c);
  r = logRows();
  eq("P4 a pick in another school (the school was switched) logs Changed from the stored name", [r.length, r[2].log_detail], [3, `${tr("magic_warding-u")}: Pick B -> Pick C - 4 ${tr("changelog_xp-u")} (9 ${tr("changelog_xp-u")} ${tr("changelog_detail_refunded-u")}, ${tr("changelog_detail_net-u")} -5)`]);
  reset(LOCKED);
  pick("-p2", "magic_elemental::zz_not_a_spell");
  eq("P5 a value that matches no spell logs nothing and applies nothing", [logRows().length, presetIds().length], [0, 1]);
  reset(LOCKED);
  { const attr = "repeating_spellpreset_-p3_spellpreset_spell_elemental"; STORE[attr] = ""; eventsFor(attr).forEach((t) => fire(t, { sourceAttribute: attr, previousValue: a, newValue: "", sourceType: "player" })); }
  eq("P6 clearing a select logs nothing", logRows().length, 0);
  /* the swap hands the old cost back, and the log says so (2026-12-13) */
  const REF = (n, net) => ` (${n} ${tr("changelog_xp-u")} ${tr("changelog_detail_refunded-u")}, ${tr("changelog_detail_net-u")} ${net})`;
  reset(LOCKED);
  pick("-q1", a); pick("-q1", b);
  eq("P9 a swap logs the new cost and the refund of the old one", logRows()[1].log_detail, `${tr("magic_elemental-u")}: Pick A -> Pick B - 9 ${tr("changelog_xp-u")}${REF(6, "+3")}`);
  syn("magic_elemental", "zz_pick_a2", { name: "Pick A2", xp: 6 });
  reset(LOCKED);
  pick("-q7", a); pick("-q7", "magic_elemental::zz_pick_a2");
  eq("P14 a swap that costs the same reads net 0, not +0 or -0", logRows()[1].log_detail, `${tr("magic_elemental-u")}: Pick A -> Pick A2 - 6 ${tr("changelog_xp-u")}${REF(6, "0")}`);
  check("P14 the word net comes from a translation key that exists", typeof TRANS["changelog_detail_net-u"] === "string" && TRANS["changelog_detail_net-u"].length > 0);
  { /* and the log follows it: change the text and the log must change with it, or the word is hardcoded */
    const was = TRANS["changelog_detail_net-u"]; TRANS["changelog_detail_net-u"] = "NETX";
    reset(LOCKED); pick("-q8", a); pick("-q8", b);
    check("P14 the log uses whatever the translation says for net", /, NETX \+3\)$/.test(logRows()[1].log_detail), logRows()[1].log_detail);
    TRANS["changelog_detail_net-u"] = was;
  }
  reset(LOCKED);
  pick("-q2", a); STORE["repeating_spellpreset_-q2_spellpreset_xp_mdr"] = "20"; pick("-q2", b);
  eq("P10 the refund is the XP the row stored (the price paid), not today's catalog price", logRows()[1].log_detail, `${tr("magic_elemental-u")}: Pick A -> Pick B - 9 ${tr("changelog_xp-u")}${REF(20, "-11")}`);
  reset(LOCKED);
  pick("-q3", a); STORE["repeating_spellpreset_-q3_spellpreset_xp_mdr"] = ""; pick("-q3", b);
  eq("P11 a row with no stored cost logs no refund", logRows()[1].log_detail, `${tr("magic_elemental-u")}: Pick A -> Pick B - 9 ${tr("changelog_xp-u")}`);
  reset(LOCKED);
  pick("-q4", a); STORE["repeating_spellpreset_-q4_spellpreset_xp_mdr"] = "0"; pick("-q4", b);
  eq("P11 a stored cost of 0 logs no refund", logRows()[1].log_detail, `${tr("magic_elemental-u")}: Pick A -> Pick B - 9 ${tr("changelog_xp-u")}`);
  reset(LOCKED);
  STORE["repeating_spellpreset_-q5_spellpreset_xp_mdr"] = "7"; pick("-q5", a);
  eq("P12 a first pick never logs a refund, even if the row holds a stale cost", logRows()[0].log_detail, `${tr("magic_elemental-u")} - 6 ${tr("changelog_xp-u")}`);
  reset(LOCKED);
  pick("-q6", a); STORE["repeating_spellpreset_-q6_spellpreset_xp_mdr"] = "junk"; pick("-q6", b);
  eq("P13 an unreadable stored cost logs no refund and does not throw", logRows()[1].log_detail, `${tr("magic_elemental-u")}: Pick A -> Pick B - 9 ${tr("changelog_xp-u")}`);
  reset(LOCKED);
  pick("-p4", a, "sheetworker");
  eq("P7 a sheet-sourced pick reads By Sheet", logRows()[0].log_by, tr("changelog_by_sheet-u"));
  reset({ changelog_log_creation: "0" });
  pick("-p5", a);
  eq("P8 before the creation lock with the option unticked a pick logs nothing", logRows().length, 0);
  const selectTokens = SCHOOLS.map((s) => `change:repeating_spellpreset:${sel(s)}`);
  const reg = selectTokens.map((t) => HANDLERS.filter((h) => h.events.includes(t)).length);
  eq("P9 each of the ten school selects has exactly one handler (the logger is folded in, not a second watcher)", reg, selectTokens.map(() => 1));
  cleanSyn();
}

/* ── R. reconcile ─────────────────────────────────────────────────────── */
const buildCharacter = () => {
  /* nine preset rows plus one manual row, built through the real pick path so every derived attr exists */
  const spells = {
    retE:   syn("magic_elemental",   "zz_ret_e",   { name: "Ret E", xp: 6, ac: 3 }),
    retN:   syn("magic_enchantment", "zz_ret_n",   { name: "Ret N", xp: 6, ac: 3 }),
    retC:   syn("magic_necromancy",  "zz_ret_c",   { name: "Ret C", xp: 13, ac: 7 }),
    renI:   syn("magic_illusion",    "zz_old_i",   { name: "Old I", xp: 5, ac: 4, strain: "1d4" }),
    renC:   syn("magic_necromancy",  "zz_old_c",   { name: "Old C", xp: 9, ac: 7 }),
    renU:   syn("magic_universal",   "zz_old_u",   { name: "Old U", xp: 10, ac: 7 }),
    upN:    syn("magic_necromancy",  "zz_up_n",    { name: "Up N", xp: 13, ac: 9, strain: "1d8" }),
    downI:  syn("magic_illusion",    "zz_down_i",  { name: "Down I", xp: 8, ac: 6 }),
    downU:  syn("magic_universal",   "zz_down_u",  { name: "Down U", xp: 10, ac: 5 }),
  };
  reset(Object.assign({ "repeating_spellsmdr_-m1_xp_cost_mdr": "5", magic_necromancy_mdr: "40", magic_universal_mdr: "30", primary_arcane_career: "@{magic_universal_mdr}" }, LOCKED));
  Object.values(spells).forEach((v, i) => pick(`-s${i + 1}`, v));
  /* the player prepared a few */
  ["-s4", "-s7", "-s9"].forEach((id) => { STORE[`repeating_spellpreset_${id}_spellpreset_prepared_mdr`] = "1"; });
  return spells;
};
/* the Guide update: three spells leave, three are renamed (two re-costed), three change cost */
const applyUpdate = (spells) => {
  [spells.retE, spells.retN, spells.retC].forEach((v) => { const [s, k] = v.split("::"); delete SDM[s][k]; });
  const rn = (old, newKey, name, over) => { const [s, k] = old.split("::"); delete SDM[s][k]; const full = syn(s, newKey, Object.assign({ name }, over)); W.retiredSpellKeyMap[old] = full; return full; };
  rn(spells.renI, "zz_new_i", "New I", { xp: 6, ac: 4, strain: "1d4" });
  rn(spells.renC, "zz_new_c", "New C", { xp: 10, ac: 7 });
  rn(spells.renU, "zz_new_u", "New U", { xp: 10, ac: 7 });
  Object.assign(SDM.magic_necromancy.zz_up_n, { xp: 15, ac: 10, strain: "1d6" });
  Object.assign(SDM.magic_illusion.zz_down_i, { xp: 6 });
  Object.assign(SDM.magic_universal.zz_down_u, { xp: 8 });
};
{
  const spells = buildCharacter();
  eq("R0 the character is built: nine rows, spent 85, one log row per pick", [presetIds().length, STORE.spell_xp_spent, logRows().length], [9, "85", 9]);
  eq("R0 remaining before is 100 - 85", STORE.spell_xp_remaining, "15");
  W.calcTotalSpellCost();
  const preparedAc = 4 + 9 + 5;   // zz_old_i (ac 4), zz_up_n (ac 9), zz_down_u (ac 5), the three prepared rows
  eq("R0 prepared AC before", STORE.total_spellcost, String(preparedAc));
  STORE.repeating_changelog_x = undefined;
  Object.keys(STORE).filter((k) => k.startsWith("repeating_changelog_")).forEach((k) => delete STORE[k]);
  const idOf = (name) => presetIds().find((id) => A(id, "spellpreset_name_display_mdr") === name);
  const idRenI = idOf("Old I"), idUp = idOf("Up N"), idDownU = idOf("Down U");
  applyUpdate(spells);
  const preWrites = WRITES.length;
  let doneCalls = 0, rowsAtDone = -1;
  W.reconcileSpellPresets(() => { doneCalls++; rowsAtDone = presetIds().length; });
  eq("R1 the continuation runs once, after the deletions", [doneCalls, rowsAtDone], [1, 6]);
  eq("R2 the three retired rows are gone and six remain", presetIds().length, 6);
  check("R2 none of the retired names remain", !presetIds().some((id) => /^Ret /.test(A(id, "spellpreset_name_display_mdr"))));
  eq("R3 a renamed row keeps its id and prepared flag and takes the new key and name",
    [A(idRenI, "spellpreset_spell_key"), A(idRenI, "spellpreset_name_display_mdr"), A(idRenI, "spellpreset_prepared_mdr"), A(idRenI, "spellpreset_spell_illusion")],
    ["zz_new_i", "New I", "1", "magic_illusion::zz_new_i"]);
  eq("R3 and its cost", A(idRenI, "spellpreset_xp_mdr"), "6");
  eq("R4 a re-costed row takes the new XP, AC and Strain", [A(idUp, "spellpreset_xp_mdr"), A(idUp, "spellpreset_ac_mdr"), A(idUp, "spellpreset_strain_mdr")], ["15", "10", "1d6"]);
  eq("R4 a cheaper row takes the lower XP", A(idDownU, "spellpreset_xp_mdr"), "8");
  eq("R5 Spell XP spent is 85 - 25 refunded + 2 renamed up + 2 up - 2 - 2 = 60", STORE.spell_xp_spent, "60");
  eq("R5 and remaining follows", STORE.spell_xp_remaining, "40");
  eq("R6 prepared AC is recomputed from the new costs (zz_new_i 4, zz_up_n 10, zz_down_u 5)", STORE.total_spellcost, "19");
  const rows = logRows();
  const byChange = (c) => rows.filter((r) => r.log_change === tr(`changelog_change_${c}-u`));
  eq("R7 ten Change Log rows: 3 retired, 3 renamed, 3 updated, 1 net", [rows.length, byChange("retired").length, byChange("renamed").length, byChange("updated").length], [10, 3, 3, 4]);
  check("R7 every row is By Sheet, Spell", rows.every((r) => r.log_by === tr("changelog_by_sheet-u") && r.log_area === tr("changelog_area_spell-u")));
  const ret = byChange("retired").map((r) => `${r.log_subject}|${r.log_detail}`).sort();
  eq("R7 retired rows: one per school, name, refund, reason", ret, [
    `${tr("magic_elemental-u")}|Ret E - 6 ${tr("changelog_xp-u")} ${tr("changelog_detail_refunded-u")} - ${tr("changelog_detail_spell_retired-u")}`,
    `${tr("magic_enchantment-u")}|Ret N - 6 ${tr("changelog_xp-u")} ${tr("changelog_detail_refunded-u")} - ${tr("changelog_detail_spell_retired-u")}`,
    `${tr("magic_necromancy-u")}|Ret C - 13 ${tr("changelog_xp-u")} ${tr("changelog_detail_refunded-u")} - ${tr("changelog_detail_spell_retired-u")}`,
  ].sort());
  const ren = byChange("renamed").map((r) => `${r.log_subject}|${r.log_detail}`).sort();
  eq("R7 renamed rows", ren, [`${tr("magic_illusion-u")}|Old I -> New I`, `${tr("magic_necromancy-u")}|Old C -> New C`, `${tr("magic_universal-u")}|Old U -> New U`].sort());
  const upd = byChange("updated").map((r) => `${r.log_subject}|${r.log_detail}`);
  check("R7 an updated row names the spell and each changed cost", upd.some((t) => t === `${tr("magic_necromancy-u")}|New C: ${tr("changelog_xp-u")} 9 -> 10; Up N: ${tr("changelog_xp-u")} 13 -> 15, ${tr("changelog_detail_ac-u")} 9 -> 10, ${tr("strain-u")} 1d8 -> 1d6`), upd.join(" // "));
  check("R7 a cheaper spell is logged", upd.some((t) => t.includes(`Down I: ${tr("changelog_xp-u")} 8 -> 6`)) && upd.some((t) => t.includes(`Down U: ${tr("changelog_xp-u")} 10 -> 8`)));
  check("R7 a rename with no cost change adds no cost entry", !upd.some((t) => t.includes("New U")));
  check("R8 the net row states the real change", rows.some((r) => r.log_subject === tr("changelog_area_spell-u") && r.log_detail === `${tr("changelog_detail_net_spell_xp-u")}: 85 -> 60 (-25)`), rows.map((r) => r.log_detail).join(" // "));
  check("R9 the manual spell row is untouched", STORE["repeating_spellsmdr_-m1_xp_cost_mdr"] === "5");
  check("R10 no row event logged a Removed row for the sheet's own deletions", !rows.some((r) => r.log_change === tr("changelog_change_removed-u")));
  /* a second pass finds nothing */
  const w2 = WRITES.length, r2 = REMOVALS.length, l2 = logRows().length;
  let done2 = 0;
  W.reconcileSpellPresets(() => { done2++; });
  eq("R11 a second pass writes nothing, removes nothing, logs nothing, and still continues", [WRITES.length - w2, REMOVALS.length - r2, logRows().length - l2, done2], [0, 0, 0, 1]);
  cleanSyn();
}

/* a spell moved to another school: school, mirror and both selects follow */
{
  const old = syn("magic_elemental", "zz_move_old", { name: "Move Old", xp: 8, ac: 5 });
  reset(Object.assign({ magic_warding_mdr: "55", primary_arcane_career: "@{magic_elemental_mdr}" }, LOCKED));
  pick("-mv", old);
  check("R12 setup: the row sits in the elemental select", A("-mv", sel("magic_elemental")) === old && A("-mv", "spellpreset_skill_val_mdr") !== "55");
  STORE["repeating_spellpreset_-mv_spellpreset_school"] = "magic_elemental";
  delete SDM.magic_elemental.zz_move_old;
  const nw = syn("magic_warding", "zz_move_new", { name: "Move New", xp: 8, ac: 5 });
  W.retiredSpellKeyMap[old] = nw;
  Object.keys(STORE).filter((k) => k.startsWith("repeating_changelog_")).forEach((k) => delete STORE[k]);
  W.reconcileSpellPresets(() => {});
  eq("R12 the new school's select holds the new value and the old select is cleared", [A("-mv", sel("magic_warding")), A("-mv", sel("magic_elemental"))], [nw, ""]);
  eq("R12 school, mirror and school_key follow", [A("-mv", "spellpreset_school"), A("-mv", "spellpreset_school_mirror"), A("-mv", "spellpreset_school_key")], ["magic_warding", "magic_warding", "magic_warding"]);
  eq("R12 the skill value is the new school's, and the off-school Strain is recomputed", [A("-mv", "spellpreset_skill_val_mdr"), A("-mv", "spellpreset_strain_penalty_mdr")], ["55", "1"]);
  eq("R12 one Renamed row under the new school", logRows().map((r) => `${r.log_change}|${r.log_subject}|${r.log_detail}`), [`${tr("changelog_change_renamed-u")}|${tr("magic_warding-u")}|Move Old -> Move New`]);
  cleanSyn();
}

/* rows the pass cannot identify, and the school-switched row */
{
  const keep = syn("magic_elemental", "zz_keep", { name: "Keep", xp: 7 });
  const gone = syn("magic_elemental", "zz_gone", { name: "Gone", xp: 9 });
  reset(Object.assign({ "repeating_spellsmdr_-m1_xp_cost_mdr": "3" }, LOCKED));
  pick("-k1", keep);
  pick("-k2", gone);
  /* a blank row (Add clicked, nothing picked) and a row whose school was switched after a pick */
  STORE["repeating_spellpreset_-blank_spellpreset_school"] = "magic_warding";
  STORE["repeating_spellpreset_-blank_spellpreset_xp_mdr"] = "4";
  STORE["repeating_spellpreset_-k1_spellpreset_school_key"] = "magic_warding";     // the school-change handler wrote this; spell key still the elemental one
  STORE["repeating_spellpreset_-k1_spellpreset_school"] = "magic_warding";
  Object.keys(STORE).filter((k) => k.startsWith("repeating_changelog_")).forEach((k) => delete STORE[k]);
  delete SDM.magic_elemental.zz_gone;
  W.reconcileSpellPresets(() => {});
  check("R13 a retired row is deleted even when another row is school-switched", !presetIds().includes("-k2"));
  check("R13 the school-switched row that still resolves is kept", presetIds().includes("-k1") && A("-k1", "spellpreset_spell_key") === "zz_keep");
  check("R13 a blank row is left alone, with its stored XP", presetIds().includes("-blank") && A("-blank", "spellpreset_xp_mdr") === "4");
  eq("R13 the net row counts the blank row's stored XP and the manual row: 7 + 4 + 3 = 14 after, from 7 + 9 + 3 = 19 before", logRows().filter((r) => r.log_detail.includes(tr("changelog_detail_net_spell_xp-u"))).map((r) => r.log_detail), [`${tr("changelog_detail_net_spell_xp-u")}: 19 -> 14 (-5)`]);
  /* a snapshot-only row (no select value) whose spell exists in another school than its school_key says */
  reset(LOCKED);
  const lone = syn("magic_warding", "zz_lone", { name: "Lone", xp: 6 });
  const base = W.spellPresetBase("magic_warding", "zz_lone");
  Object.entries(base).forEach(([n, v]) => { STORE[`repeating_spellpreset_-sn_${n}`] = v; });
  STORE["repeating_spellpreset_-sn_spellpreset_school_key"] = "magic_elemental";
  W.reconcileSpellPresets(() => {});
  check("R14 a snapshot-only row is found in the school that holds the key, not deleted", presetIds().includes("-sn"));
  delete SDM.magic_warding.zz_lone;
  W.reconcileSpellPresets(() => {});
  check("R14 and deleted once no school holds the key", !presetIds().includes("-sn"));
  cleanSyn();
}

/* chunking at eight, per school */
{
  const keys = Array.from({ length: 10 }, (_, i) => syn("magic_illusion", `zz_many_${String(i).padStart(2, "0")}`, { name: `Many ${String(i).padStart(2, "0")}`, xp: 5 }));
  reset(LOCKED);
  keys.forEach((v, i) => pick(`-c${i}`, v));
  Object.keys(STORE).filter((k) => k.startsWith("repeating_changelog_")).forEach((k) => delete STORE[k]);
  keys.forEach((v) => delete SDM.magic_illusion[v.split("::")[1]]);
  W.reconcileSpellPresets(() => {});
  const rr = logRows().filter((r) => r.log_change === tr("changelog_change_retired-u"));
  eq("R15 ten retired spells in one school make two rows, eight and two", rr.map((r) => r.log_detail.split(" - ")[0].split(", ").length), [8, 2]);
  check("R15 refunds add up (40 + 10)", /- 40 XP refunded/.test(rr[0].log_detail) && /- 10 XP refunded/.test(rr[1].log_detail));
  eq("R15 all rows deleted and spent is 0", [presetIds().length, STORE.spell_xp_spent], [0, "0"]);
  cleanSyn();
}

/* nothing to do, no rows, gating */
{
  reset(LOCKED);
  let n = 0;
  W.reconcileSpellPresets(() => { n++; });
  eq("R16 no preset rows: continues, writes nothing", [n, WRITES.length], [1, 0]);
  const only = syn("magic_elemental", "zz_gate", { name: "Gate", xp: 6 });
  reset({ changelog_log_creation: "0" });
  pick("-g1", only);
  delete SDM.magic_elemental.zz_gate;
  W.reconcileSpellPresets(() => {});
  check("R17 the pass logs even before the creation lock with the option unticked (opts.always)", logRows().some((r) => r.log_change === tr("changelog_change_retired-u")) && presetIds().length === 0, `rows ${logRows().length}`);
  cleanSyn();
}

/* remove: events: a sheet deletion that fires the player's removal handler must not log twice; one that does not fire must not matter */
for (const events of [true, false]) {
  const s1 = syn("magic_elemental", "zz_ev", { name: "Ev", xp: 6 });
  reset(LOCKED);
  REMOVE_EVENTS = events;
  pick("-e1", s1);
  Object.keys(STORE).filter((k) => k.startsWith("repeating_changelog_")).forEach((k) => delete STORE[k]);
  delete SDM.magic_elemental.zz_ev;
  W.reconcileSpellPresets(() => {});
  const ch = logRows().map((r) => r.log_change);
  eq(`R18 remove events ${events ? "fired" : "not fired"}: one Retired row and no Removed row`, ch.filter((c) => c === tr("changelog_change_retired-u")).length + ch.filter((c) => c === tr("changelog_change_removed-u")).length * 10, 1);
  cleanSyn();
}

/* ── X. ghost rows: deferred removal, stale listings ─────────────────── */
{
  const spells = buildCharacter();
  Object.keys(STORE).filter((k) => k.startsWith("repeating_changelog_")).forEach((k) => delete STORE[k]);
  applyUpdate(spells);
  ASYNC = true;
  WRITES = []; REMOVALS = []; GHOST = [];
  let done = 0;
  W.reconcileSpellPresets(() => {
    done++;
    /* the continuation of afterAllSets: each of these lists the preset rows */
    W.rebuildSpellReactions();
    W.calcTotalSpellCost();
    W.recalcSpellXp();
  });
  drain();
  eq("X1 the continuation ran", done, 1);
  eq("X2 nothing wrote to a row after it was deleted", GHOST, []);
  eq("X3 six rows remain once the deferred removals land", presetIds().length, 6);
  eq("X4 the totals agree with the rows afterwards", [STORE.spell_xp_spent, STORE.total_spellcost], ["60", "19"]);
  ASYNC = false;
  cleanSyn();
}

/* ── H. held: the staged Guide catalog ────────────────────────────────── */
/* The catalog is loaded for every school but a spell it dropped stays in spellDataMap flagged `retired: true`, and the
   reconcile pass only touches the schools listed in spellReconcileLive. These tests drive the real pass with the set empty,
   with one school listed, and with both. */
{
  const setLive = (...schools) => { W.spellReconcileLive.clear(); schools.forEach((x) => W.spellReconcileLive.add(x)); };
  const sp = {
    retE: syn("magic_elemental",   "zz_h_ret_e", { name: "H Ret E", xp: 6, ac: 3 }),
    retN: syn("magic_enchantment", "zz_h_ret_n", { name: "H Ret N", xp: 7, ac: 3 }),
    upE:  syn("magic_elemental",   "zz_h_up_e",  { name: "H Up E",  xp: 10, ac: 5 }),
  };
  reset(Object.assign({ magic_elemental_mdr: "40", magic_enchantment_mdr: "40", magic_universal_mdr: "30", primary_arcane_career: "@{magic_universal_mdr}" }, LOCKED));
  Object.values(sp).forEach((v, i) => pick(`-h${i + 1}`, v));
  eq("H0 three rows built, spent 23", [presetIds().length, STORE.spell_xp_spent], [3, "23"]);
  SDM.magic_elemental.zz_h_ret_e.retired = true;
  SDM.magic_enchantment.zz_h_ret_n.retired = true;
  SDM.magic_elemental.zz_h_up_e.xp = 14;

  setLive();
  const before = JSON.stringify(STORE), logsBefore = logRows().length, w0 = WRITES.length;
  W.reconcileSpellPresets(() => {});
  eq("H1 nothing is live: the store is byte for byte what it was", JSON.stringify(STORE) === before, true);
  eq("H1 nothing is live: no write, no deletion, no Change Log row", [WRITES.length - w0, REMOVALS.length, logRows().length - logsBefore], [0, 0, 0]);
  eq("H1 the retired spell keeps its row, its XP and the carried spell keeps the price it was bought at", [presetIds().length, A("-h1", "spellpreset_xp_mdr"), A("-h3", "spellpreset_xp_mdr"), STORE.spell_xp_spent], [3, "6", "10", "23"]);

  setLive("magic_elemental");
  W.reconcileSpellPresets(() => {});
  eq("H2 one school live: its retired row is deleted, the other school's retired row stays", presetIds().sort(), ["-h2", "-h3"]);
  eq("H2 its carried row is re-applied at the new price; the held school's row is untouched", [A("-h3", "spellpreset_xp_mdr"), A("-h2", "spellpreset_xp_mdr")], ["14", "7"]);
  eq("H2 the refund and the re-price reach the total: 7 + 14 = 21", STORE.spell_xp_spent, "21");

  setLive("magic_elemental", "magic_enchantment");
  W.reconcileSpellPresets(() => {});
  eq("H3 both live: the second retired row goes too", presetIds().sort(), ["-h3"]);
  const w1 = WRITES.length;
  W.reconcileSpellPresets(() => {});
  eq("H3 a second pass writes nothing", WRITES.length - w1, 0);

  /* resolveSpellTarget: a retired spell is gone, a live one resolves, in both lookup forms */
  syn("magic_elemental", "zz_h_ret2", { name: "H Ret 2" });
  SDM.magic_elemental.zz_h_ret2.retired = true;
  eq("H4 a retired spell resolves to nothing, by select and by snapshot", [W.resolveSpellTarget({ school: "magic_elemental", key: "zz_h_ret2", from: "select" }), W.resolveSpellTarget({ school: "magic_universal", key: "zz_h_ret2", from: "snapshot" })], [null, null]);
  eq("H4 a live spell still resolves", W.resolveSpellTarget({ school: "magic_elemental", key: "zz_h_up_e", from: "select" }), { school: "magic_elemental", key: "zz_h_up_e", renamed: false });

  /* a field the Guide gave in wording the sheet cannot hold is blank on the card, not a key built from nothing */
  syn("magic_elemental", "zz_h_blank", { name: "H Blank", cast: "", duration: "", range: "", type: "", resistance: "" });
  const bb = W.spellPresetBase("magic_elemental", "zz_h_blank");
  /* Range, Duration, Type and Contested are spans (a clipped preview and a hover bubble, Todo 25 and 91), and Roll20 may not re-render a span set to "",
     so a blank one is one space (test_spell_range_cell.js); Cast is still an input. */
  eq("H5 blank cast, duration, range and type stay blank", [bb.spellpreset_cast_mdr, bb.spellpreset_duration_mdr, bb.spellpreset_range_mdr, bb.spellpreset_type_mdr, bb.spellpreset_vs_mdr], ["", " ", " ", " ", " "]);
  /* a blank field that carries the Guide's own wording shows that wording (Kameron, 2026-12-29, Todo 25 and 91) */
  TRANS["spell_zz_h_guide_duration-u"] = "8 hours or until triggered";
  TRANS["spell_zz_h_guide_resistance-u"] = "INT when examined";
  syn("magic_elemental", "zz_h_guide", { name: "H Guide", duration: "", duration_text_key: "spell_zz_h_guide_duration-u", resistance: "", resistance_text_key: "spell_zz_h_guide_resistance-u" });
  const gg = W.spellPresetBase("magic_elemental", "zz_h_guide");
  eq("H5b a blank field with the Guide's wording shows it", [gg.spellpreset_duration_mdr, gg.spellpreset_vs_mdr], ["8 hours or until triggered", "INT when examined"]);
  /* spellpreset_type_mirror is a CSS controller value (spell_type_targeted), not display text, so it is left out of the scan */
  const keyLike = Object.entries(bb).filter(([k, x]) => k !== "spellpreset_type_mirror" && /^spell_(cast|duration|range|type)_/.test(String(x)));
  check("H5 no card value is a key built from a blank", keyLike.length === 0, JSON.stringify(keyLike));
  eq("H5 a blank type still picks a roll card (Targeted)", bb.spellpreset_type_mirror, "spell_type_targeted");
  W.spellSchoolKeys.forEach((x) => W.spellReconcileLive.add(x));
  cleanSyn();
}

/* ── W. wiring ────────────────────────────────────────────────────────── */
{
  const after = code.match(/\n(\t*)const afterAllSets = \(\) => \{([\s\S]*?)\n\1\};/);
  check("W1 afterAllSets is found", !!after);
  const body = after ? after[2] : "";
  const rIdx = body.search(/reconcileSpellPresets\(\(\) => \{/);
  const cont = rIdx >= 0 ? body.slice(rIdx, rIdx + 400) : "";
  check("W2 afterAllSets calls reconcileSpellPresets with a continuation", rIdx >= 0);
  check("W3 the three preset passes run inside the continuation, in order",
    /^reconcileSpellPresets\(\(\) => \{\s*initSpellPresets\(\);\s*recalcSpellStrainPenalties\(\);\s*rebuildSpellReactions\(\);\s*\}\);/.test(cont), cont.slice(0, 200));
  check("W4 none of the three is also called outside the continuation",
    ["initSpellPresets", "recalcSpellStrainPenalties", "rebuildSpellReactions"].every((f) => (body.match(new RegExp(`\\b${f}\\(\\)`, "g")) || []).length === 1));
  const bare = [...code.matchAll(/getSectionIDs\(\s*["']repeating_spellpreset["']/g)].length;
  check("W5 the only getSectionIDs on the preset section is the one inside getSpellPresetIds", bare === 1, `${bare} found`);
  check("W6 the XP watcher calls recalcSpellXp", /remove:repeating_spellpreset", function \((eventInfo)?\) \{[\s\S]{0,260}?recalcSpellXp\(\);/.test(code));
  check("W7b the pick watcher fetches the row's stored cost and hands it to logSpellPick", /getAttrs\(\[prefix \+ localAttr,[^\]]*"spellpreset_xp_mdr"\][\s\S]{0,600}?logSpellPick\([^)]*"spellpreset_xp_mdr"\] \|\| ""\);/.test(code));
  check("W7 the pick watcher calls logSpellPick before applySpellPreset", /logSpellPick\([^)]*\);\s*applySpellPreset\(prefix, parts\[0\], parts\[1\]\);/.test(code));
  { const i = code.indexOf("const reconcileSpellPresets"); const body = i < 0 ? "" : code.slice(i); check("W8 the spell reconcile pass logs with opts.always", /logChange\(logRows, \{ always: true \}\)/.test(body.slice(0, body.indexOf("\nconst ") > 0 ? body.indexOf("\nconst ") : body.length))); }
  /* getSpellPresetIds filters ids the pass deleted: behaviour, not just text */
  reset(LOCKED);
  STORE["repeating_spellpreset_-gx_spellpreset_xp_mdr"] = "5"; STORE["repeating_spellpreset_-gy_spellpreset_xp_mdr"] = "5";
  W.spellRowsRemovedBySheet.add("-gx");
  let seen = null; W.getSpellPresetIds((ids) => { seen = ids; });
  eq("W8b getSpellPresetIds drops ids the pass has deleted", seen, ["-gy"]);
  check("W9 the player's removal handler skips ids the pass deleted", /spellRowsRemovedBySheet\.has\(rowId\)\) return/.test(code));
  const at = (re) => { const m = code.search(re); return m < 0 ? Infinity : m; };
  check("W10 spellRowsRemovedBySheet is declared before getSpellPresetIds", at(/const spellRowsRemovedBySheet\s*=/) < at(/const getSpellPresetIds\s*=/));
  check("W11 spellPresetBase is declared before applySpellPreset", at(/const spellPresetBase\s*=/) < at(/const applySpellPreset\s*=/));
  const need = ["changelog_area_spell-u", "changelog_change_renamed-u", "changelog_change_retired-u", "changelog_change_updated-u", "changelog_detail_ac-u", "changelog_detail_net_spell_xp-u", "changelog_detail_spell_retired-u"];
  check("W12 every key the spell rows use exists", need.every((k) => TRANS[k]), need.filter((k) => !TRANS[k]).join(", "));
  const keys = Object.keys(TRANS).filter((k) => k.startsWith("changelog_"));
  const sorted = keys.slice().sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  check("W13 the changelog_ keys stay in alphabetical order", JSON.stringify(keys) === JSON.stringify(sorted));
}

if (fails.length) {
  say(`FAIL — ${fails.length} check(s):`);
  fails.forEach((f) => say("  " + f));
  process.exit(1);
}
say("PASS — spell picks and removals are logged; retired, renamed and re-costed spells are reconciled, refunded, logged and never re-created; close_cast replaces reflexive.");
