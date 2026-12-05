#!/usr/bin/env node
/* test_career_reconcile.js — updateCareerTalentEnables unticks and refunds ticked talents whose prerequisites are unmet.
 *
 * Executes the whole worker under stub Roll20 globals whose setAttrs dispatches change: events (honouring
 * silent), registers the real primary and secondary XP watchers, and asserts behaviour:
 *
 *   U  rules      updateCareerTalentEnables on an injected career: OR, AND, tier-count, every-field-must-hold, cascade,
 *                 a legal set untouched, and the result independent of visiting order
 *   D  data       Combat Medic's Golden Hour Doctrine ticked without Triage Commander is unticked, its XP
 *                 refunded through the real watcher, its flags cleared and a Sheet / Career / Unticked row logged
 *   C  cascade    a dependent of an unmet talent goes with it; usage boxes and counters are zeroed
 *   S  scope      a secondary-career talent is reconciled, a talent of an inactive career is left alone
 *   I  idempotent a second run changes nothing and logs nothing; a legal character is never written to
 *   L  log        rows are By Sheet, written with opts.always before the creation lock, split at eight per tier
 *   G  guard      the only functions that call logChange are the toggle watcher and the two career summary writers;
 *                 a new caller fails here until it is classified, and the watcher keeps the rule that skips sheet unticks;
 *                 Clear Inactive Careers, run with events dispatched on silent writes, logs one Cleared row and no Removed rows
 *   W  wiring     no second function exists (the rule lives in updateCareerTalentEnables), the three translation keys exist in position
 *
 * Usage: node test_career_reconcile.js ghost_of_arcadia.html
 */
const fs = require("fs");
const nodePath = require("path");
const say = console.log.bind(console);
console.log = () => {};
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const html = fs.readFileSync(htmlPath, "utf8");
const TRANS = JSON.parse(fs.readFileSync(nodePath.join(nodePath.dirname(htmlPath), "translation.json"), "utf8"));
const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const strip = (js) => js.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const code = strip(worker);
const fails = [];
const check = (n, ok, d) => { if (!ok) fails.push(`${n}${d ? ` — ${d}` : ""}`); };
const eq = (n, g, w) => check(n, JSON.stringify(g) === JSON.stringify(w), `got ${JSON.stringify(g)} want ${JSON.stringify(w)}`);

let STORE = {}, ROWSEQ = 0, WRITES = 0;
const HANDLERS = [];
let CAPTURE = null;
const on = (ev, fn) => { if (CAPTURE) CAPTURE.push({ events: String(ev).split(/\s+/), fn }); };
const getAttrs = (keys, cb) => { const o = {}; keys.forEach(k => { o[k] = STORE[k] !== undefined ? STORE[k] : ""; }); cb(o); };
/* Observed in the Roll20 sandbox 2026-12-05: a { silent: true } write still delivers change events to the
   sheet's watchers (sourceType "sheetworker"). The harness does the same, so a handler that would duplicate a
   row or restore Strain on a silent write shows up here instead of in the sandbox. */
const setAttrs = (obj, opt, cb) => {
  const silent = false;
  const done = typeof opt === "function" ? opt : cb;
  const changed = [];
  Object.keys(obj).forEach(k => { const nv = String(obj[k]); if (STORE[k] !== nv) { changed.push([k, STORE[k], nv]); } STORE[k] = nv; });
  WRITES++;
  if (!silent) changed.forEach(([k, pv, nv]) => HANDLERS.filter(h => h.events.includes(`change:${k}`)).forEach(h => h.fn({ sourceAttribute: k, previousValue: pv, newValue: nv, sourceType: "sheetworker" })));
  if (typeof done === "function") done();
};
const getSectionIDs = (sec, cb) => { const ids = new Set(); const re = new RegExp(`^${sec}_(-[^_]+)_`); Object.keys(STORE).forEach(k => { const m = k.match(re); if (m) ids.add(m[1]); }); cb([...ids]); };
const removeRepeatingRow = (p) => Object.keys(STORE).forEach(k => { if (k.startsWith(p + "_")) delete STORE[k]; });
const generateRowID = () => `-r${++ROWSEQ}`;
const getTranslationByKey = (k) => TRANS[k];
Object.assign(globalThis, { on, getAttrs, setAttrs, getSectionIDs, removeRepeatingRow, generateRowID, getTranslationByKey });

let W;
try {
  W = new Function(worker + `
return { updateCareerTalentEnables, cleanupInactiveCareers, registerChangeLogWatchers, registerPrimaryCareerXPWatcher, registerSecondaryCareerXPWatcher, careerDataMap };`)();
} catch (e) { say(`FAIL — worker threw at load: ${e.message}`); process.exit(1); }
say("module loaded and evaluated without error");
CAPTURE = HANDLERS; W.registerPrimaryCareerXPWatcher(); W.registerSecondaryCareerXPWatcher(); W.registerChangeLogWatchers(); CAPTURE = null;

const CDM = W.careerDataMap;
const rows = () => { const o = []; getSectionIDs("repeating_changelog", ids => ids.forEach(id => { const p = `repeating_changelog_${id}_`; const r = {}; Object.keys(STORE).filter(k => k.startsWith(p)).forEach(k => { r[k.slice(p.length)] = STORE[k]; }); o.push(r); })); return o.sort((a, b) => (+a.log_time) - (+b.log_time)); };
const reset = (s) => { STORE = Object.assign({}, s || {}); WRITES = 0; };
/* Run it the way initCareers does: once per active career (primary and each secondary row). */
const run = () => {
  const cs = new Set([STORE.primary_career, ...Object.keys(STORE).filter(k => /^repeating_secondarycareer_.*_secondary_career$/.test(k)).map(k => STORE[k])].filter(c => CDM[c]));
  cs.forEach(c => W.updateCareerTalentEnables(c));
};
const sortedRemoved = (talents, ticked) => {
  CDM.zz_rules = { name: "zz", talents };
  reset({ primary_career: "zz_rules", ...Object.fromEntries(ticked.map(k => [`zz_rules_${k}`, "1"])) });
  W.updateCareerTalentEnables("zz_rules");
  return ticked.filter(k => STORE[`zz_rules_${k}`] === "0").sort();
};

/* ── U. Rules, on an injected career ───────────────────────────────── */
const T = (tier, extra) => Object.assign({ tier, cost: 10 }, extra || {});
const fake = {
  a1: T(1), a2: T(1), a3: T(1),
  or1: T(2, { prerequisite: ["a1", "a2"] }),
  all1: T(3, { prerequisiteAll: ["a1", "a2"] }),
  tier1: T(3, { prerequisiteAny: { tier: 1, count: 2 } }),
  both: T(4, { prerequisite: "or1", prerequisiteAny: { tier: 1, count: 2 } }),
  chain: T(5, { prerequisite: ["both"] }),
  str: T(2, { prerequisite: "a1" }),
  named: T(3, { prerequisite: "a1", prerequisiteAny: { tier: 1, count: 2 } })
};
eq("U1 legal set untouched", sortedRemoved(fake, ["a1", "a2", "or1", "all1"]), []);
eq("U2 OR met by either alternative", sortedRemoved(fake, ["a2", "or1"]), []);
eq("U3 OR unmet", sortedRemoved(fake, ["or1"]), ["or1"]);
eq("U4 AND needs every member", sortedRemoved(fake, ["a1", "all1"]), ["all1"]);
eq("U5 tier count met", sortedRemoved(fake, ["a1", "a2", "tier1"]), []);
eq("U6 tier count one short", sortedRemoved(fake, ["a1", "tier1"]), ["tier1"]);
eq("U7 every field must hold: OR met, tier count short", sortedRemoved(fake, ["a1", "or1", "both"]), ["both"]);
eq("U8 cascade to dependents", sortedRemoved(fake, ["or1", "both", "chain"]), ["both", "chain", "or1"]);
eq("U8b cascade when dependents are visited first", sortedRemoved(fake, ["chain", "both", "or1"]), ["both", "chain", "or1"]);
eq("U9 named prerequisite is not counted toward the tier rule", sortedRemoved(fake, ["a1", "a2", "or1", "both"]), []);
eq("U9b a named prerequisite in the counted tier is not counted (a1 named, only a2 counts)", sortedRemoved(fake, ["a1", "a2", "named"]), ["named"]);
eq("U9c two others besides the named prerequisite satisfy it", sortedRemoved(fake, ["a1", "a2", "a3", "named"]), []);
{
  const base = ["or1", "both", "chain", "a3", "tier1", "str"];
  const want = sortedRemoved(fake, base);
  let ok = true;
  for (let i = 0; i < 24; i++) { const p = base.slice().sort(() => Math.random() - 0.5); if (JSON.stringify(sortedRemoved(fake, p)) !== JSON.stringify(want)) ok = false; }
  check("U10 result independent of order", ok);
}

/* ── D. Golden Hour Doctrine on the real data ─────────────────────── */
const cm = CDM.combat_medic;
check("D0 Combat Medic declares golden_hour_doctrine", !!cm?.talents?.golden_hour_doctrine);
const gh = cm.talents.golden_hour_doctrine;
const ghPre = [].concat(gh.prerequisite || [], gh.prerequisiteAll || []);
check("D0 Golden Hour Doctrine names Triage Commander", ghPre.includes("triage_commander"), JSON.stringify(ghPre));
reset({ char_creation_lock: "1", primary_career: "combat_medic", combat_medic_golden_hour_doctrine: "1", combat_medic_golden_hour_doctrine_enabled: "0", show_combat_medic_golden_hour_doctrine: "1", used_session_combat_medic_golden_hour_doctrine: "1" });
run();
eq("D1 talent unticked", STORE.combat_medic_golden_hour_doctrine, "0");
eq("D2 tracker mirror cleared", STORE.show_combat_medic_golden_hour_doctrine, "0");
eq("D3 session usage box zeroed", STORE.used_session_combat_medic_golden_hour_doctrine, "0");
eq("D4 XP refunded through the real watcher (base -5, nothing ticked)", STORE.primary_career_xp_spent, "-5");
let lr = rows();
eq("D5 exactly one log row: the sheet writes its summary and the toggle watcher adds no second Removed row", lr.length, 1);
eq("D6 by Sheet", lr[0]?.log_by, TRANS["changelog_by_sheet-u"]);
eq("D7 area Career", lr[0]?.log_area, TRANS["changelog_area_career-u"]);
eq("D8 change Unticked", lr[0]?.log_change, TRANS["changelog_change_unticked-u"]);
check("D9 detail names the talent, the refund and the reason",
  (lr[0]?.log_detail || "").includes(TRANS[gh.name_key]) && lr[0].log_detail.includes(`${gh.cost} XP refunded`) && lr[0].log_detail.includes("prerequisite no longer met"), lr[0]?.log_detail);

/* The row is written even before Character Creation is locked (opts.always). */
reset({ primary_career: "combat_medic", combat_medic_golden_hour_doctrine: "1" });
run();
eq("D11 logged before the creation lock", rows().length, 1);
reset({ char_creation_lock: "1", primary_career: "combat_medic", combat_medic_golden_hour_doctrine: "1", combat_medic_golden_hour_doctrine_enabled: "0", show_combat_medic_golden_hour_doctrine: "1", used_session_combat_medic_golden_hour_doctrine: "1" });
run();

/* ── I. Idempotence, and a legal character is never written to ────── */
{
  const before = JSON.stringify(STORE); run();
  eq("I1 second run changes nothing", JSON.stringify(STORE), before);
  eq("I2 second run adds no row", rows().length, 1);
}

/* ── C. Cascade and usage reset on an injected career ─────────────── */
CDM.zz_test = { name: "zz", talents: {
  root: T(1, { name_key: "k_root" }),
  mid: { tier: 2, cost: 20, name_key: "k_mid", prerequisite: "ghost_root", usage_limit: "scene", usage_tracker: "counter" },
  top: { tier: 3, cost: 30, name_key: "k_top", prerequisite: "mid", usage_limit: ["session", "scene"] },
  ghost_root: { tier: 1, cost: 10, name_key: "k_gr", prerequisite: "never_there" }
} };
reset({ char_creation_lock: "1", primary_career: "zz_test", zz_test_root: "1", zz_test_mid: "1", zz_test_top: "1",
  used_scene_zz_test_mid: "1", used_scene_zz_test_mid_uses: "3", used_session_zz_test_top: "1", used_scene_zz_test_top: "1" });
run();
eq("C1 independent talent kept", STORE.zz_test_root, "1");
eq("C2 unmet talent unticked", STORE.zz_test_mid, "0");
eq("C3 its dependent unticked by cascade", STORE.zz_test_top, "0");
eq("C4 counter box zeroed", STORE.used_scene_zz_test_mid, "0");
eq("C5 use count zeroed", STORE.used_scene_zz_test_mid_uses, "0");
eq("C6 session and scene boxes of the dependent zeroed", [STORE.used_session_zz_test_top, STORE.used_scene_zz_test_top], ["0", "0"]);
lr = rows();
eq("C7 one row per tier (tier 2 and tier 3)", lr.length, 2);
check("C8 tier 2 row carries its own refund", /Tier 2: .*- 20 XP refunded/.test(lr[0]?.log_detail || ""), lr[0]?.log_detail);
check("C9 tier 3 row carries its own refund", /Tier 3: .*- 30 XP refunded/.test(lr[1]?.log_detail || ""), lr[1]?.log_detail);

/* ── I (cont). A legal character is never unticked ──────────────── */
reset({ char_creation_lock: "1", primary_career: "zz_test", zz_test_root: "1" });
run();
eq("I3 legal character: root stays ticked, no recalculation tick fired", [STORE.zz_test_root, STORE.xpledger_recalc_tick], ["1", undefined]);
eq("I4 legal character: no rows", rows().length, 0);

/* ── S. Scope ─────────────────────────────────────────────────────── */
reset({ primary_career: "zz_test", "repeating_secondarycareer_-s1_secondary_career": "combat_medic",
  combat_medic_golden_hour_doctrine: "1", zz_test_mid: "1",
  /* an inactive career carrying an illegal tick */ ...(() => { const o = {}; const other = Object.keys(CDM).find(c => c !== "combat_medic" && c !== "zz_test" && Object.values(CDM[c].talents || {}).some(t => t.prerequisite)); const k = Object.keys(CDM[other].talents).find(t => CDM[other].talents[t].prerequisite); o.__other = other; o.__k = k; o[`${other}_${k}`] = "1"; return o; })() });
const otherCareer = STORE.__other, otherKey = STORE.__k; delete STORE.__other; delete STORE.__k;
run();
eq("S1 secondary-career talent reconciled", STORE.combat_medic_golden_hour_doctrine, "0");
eq("S2 primary-career talent reconciled", STORE.zz_test_mid, "0");
eq("S3 inactive career left alone", STORE[`${otherCareer}_${otherKey}`], "1");
eq("S4 secondary XP refunded through the real watcher", STORE.secondary_career_xp_total, "0");

/* ── L. Chunking at eight per tier ────────────────────────────────── */
CDM.zz_many = { name: "zz", talents: Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`t${i}`, { tier: 1, cost: 5, name_key: `k_t${i}`, prerequisite: "missing" }])) };
reset({ char_creation_lock: "1", primary_career: "zz_many", ...Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`zz_many_t${i}`, "1"])) });
run();
lr = rows();
eq("L1 ten talents in one tier make two rows", lr.length, 2);
check("L2 first row holds eight", (lr[0]?.log_detail.match(/\bt\d\b/g) || []).length === 8, lr[0]?.log_detail);
check("L3 refunds add up (40 + 10)", /- 40 XP refunded/.test(lr[0]?.log_detail || "") && /- 10 XP refunded/.test(lr[1]?.log_detail || ""));
delete CDM.zz_test; delete CDM.zz_many; delete CDM.zz_rules;


/* ── G. Guard: who may write the Change Log ───────────────────────── */
{
  /* The toggle watcher logs player ticks and unticks. updateCareerTalentEnables and cleanupInactiveCareers unick
     career talents themselves and write one summary row, so the watcher skips non-player career unticks. A new
     function that calls logChange must be classified against that rule: if it unticks career talents it needs a
     summary row of its own, otherwise the watcher's skip would leave it unlogged. Add it to ALLOWED once decided. */
  const ALLOWED = { registerChangeLogWatchers: "watcher", updateCareerTalentEnables: "summary writer", cleanupInactiveCareers: "summary writer" };
  const tops = [...code.matchAll(/^const (\w+) = /gm)].map(m => [m.index, m[1]]);
  const callers = new Set();
  for (const m of code.matchAll(/(?<![\w.])logChange\(/g)) {
    const owner = tops.filter(([i]) => i < m.index).pop();
    callers.add(owner ? owner[1] : "(top level)");
  }
  callers.delete("logChange");
  callers.forEach(c => check(`G1 ${c} calls logChange but is not classified`, ALLOWED[c] !== undefined, "decide whether it unticks career talents, then add it to ALLOWED"));
  Object.keys(ALLOWED).forEach(c => check(`G2 ${c} still calls logChange`, callers.has(c)));
  check("G3 the watcher skips sheet-originated career unticks", /change === "removed" && d\.area === "career" && eventInfo\.sourceType !== "player"\) return;/.test(code));
  /* Clear Inactive Careers end to end, events dispatched on silent writes */
  reset({ char_creation_lock: "1", primary_career: "combat_medic", combat_medic_ready: "1" });
  const idle = Object.keys(CDM).find(c => c !== "combat_medic" && Object.keys(CDM[c].talents || {}).length > 2);
  Object.keys(CDM[idle].talents).slice(0, 3).forEach(k => { STORE[`${idle}_${k}`] = "1"; });
  W.cleanupInactiveCareers();
  const cr = rows();
  eq("G4 Clear Inactive Careers logs one row", cr.length, 1);
  eq("G5 it is the Cleared row, By Player", [cr[0]?.log_change, cr[0]?.log_by], [TRANS["changelog_change_cleared-u"], TRANS["changelog_by_player-u"]]);
  eq("G6 the talents were cleared", Object.keys(CDM[idle].talents).slice(0, 3).map(k => STORE[`${idle}_${k}`]), ["0", "0", "0"]);
}

/* ── W. Wiring ────────────────────────────────────────────────────── */
check("W1 no separate reconciler or rule function", !/reconcileCareerPrerequisites|careerUnmetTalents/.test(code));
check("W1b updateCareerTalentEnables is still called on open from initCareers", /initCareers[\s\S]{0,3000}?updateCareerTalentEnables\(primary\)/.test(code));
const keys = Object.keys(TRANS);
["changelog_change_unticked-u", "changelog_detail_refunded-u", "changelog_detail_unmet-u"].forEach(k => {
  check(`W2 ${k} exists`, TRANS[k] !== undefined);
  const i = keys.indexOf(k);
  check(`W3 ${k} in alphabetical position`, i > 0 && keys[i - 1] < k && (i === keys.length - 1 || keys[i + 1] > k));
});
check("W4 declared once", (code.match(/const updateCareerTalentEnables\s*=/g) || []).length === 1);

if (fails.length) { say(`FAIL (${fails.length})`); fails.forEach(f => say("  - " + f)); process.exit(1); }
say("PASS");
