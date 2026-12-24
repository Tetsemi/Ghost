#!/usr/bin/env node
/* test_ancestry_reconcile.js — updateTalentEnables unticks, logs and refunds ancestry talents the 3.0 chapter retired
 * or whose prerequisites are no longer met.
 *
 * Executes the whole worker. Reads and write callbacks are QUEUED, as in Roll20, so calls made back to back all read
 * the sheet as it was before any of them wrote; change events are delivered even for silent writes, as the sandbox does.
 *
 *   M  migrate    the Lyranni test character (six old talents, two used boxes, 120 XP): one new-tree talent stays, the
 *                 refund is 120 -> 0, one row per tier and reason plus a net row, three calls log nothing twice
 *   C  counter    the carried Veilsight tick counts as one use and charges no Strain
 *   I  idempotent a second pass writes no row and changes no tick
 *   N  new tree   the new chain can be ticked and is charged by the XP watcher; a middle talent removed takes the
 *                 talents above it
 *   S  scope      a character on another ancestry keeps its XP total and gets no Lyranni net row
 *   R  refund     the reconcile writes the refunded total without relying on the XP watcher
 *   O  open       sheet:opened performs the same migration
 *   A  alteri     the Alteri test character: two talents stay, 120 -> 20
 *   T  trackers   Shifting Form's two counters charge 1 and 2 Strain and Clear Scene empties them
 *
 * Usage: node test_ancestry_reconcile.js ghost_of_arcadia.html
 */
const fs = require("fs"), nodePath = require("path");
const say = console.log.bind(console);
console.log = () => {}; console.warn = () => {};
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const html = fs.readFileSync(htmlPath, "utf8");
const TRANS = JSON.parse(fs.readFileSync(nodePath.join(nodePath.dirname(htmlPath), "translation.json"), "utf8"));
const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const fails = [];
const check = (n, ok, d) => { if (!ok) fails.push(`${n}${d ? ` — ${d}` : ""}`); };
const eq = (n, g, w) => check(n, JSON.stringify(g) === JSON.stringify(w), `got ${JSON.stringify(g)} want ${JSON.stringify(w)}`);

let STORE = {}, ROWSEQ = 0; const H = {}; const ERRORS = []; let QUEUE = [];
const on = (ev, fn) => String(ev).trim().split(/\s+/).forEach((k) => (H[k] = H[k] || []).push(fn));
const fire = (ev, info) => (H[ev] || []).slice().forEach((h) => { try { h(info || {}); } catch (e) { ERRORS.push(`${ev}: ${e.message}`); } });
const ROW = /^(repeating_[a-z-]+)_(-[^_]+)_(.+)$/;
const getAttrs = (keys, cb) => QUEUE.push(() => { const o = {}; keys.forEach((k) => { o[k] = STORE[k] !== undefined ? STORE[k] : ""; }); cb(o); });
const setAttrs = (obj, opt, cb) => {
  const done = typeof opt === "function" ? opt : cb;
  QUEUE.push(() => {
    const changed = [];
    Object.keys(obj).forEach((k) => { const nv = String(obj[k]); if (STORE[k] !== nv) changed.push([k, STORE[k], nv]); STORE[k] = nv; });
    changed.forEach(([k, pv, nv]) => {
      const info = { sourceAttribute: k, previousValue: pv, newValue: nv, sourceType: opt && opt.player ? "player" : "sheetworker" };
      const m = k.match(ROW);
      if (m) fire(`change:${m[1]}:${m[3]}`, info);
      fire(`change:${k}`, info);
    });
    if (typeof done === "function") done();
  });
};
const getSectionIDs = (sec, cb) => QUEUE.push(() => { const ids = new Set(); const re = new RegExp(`^${sec}_(-[^_]+)_`); Object.keys(STORE).forEach((k) => { const m = k.match(re); if (m) ids.add(m[1]); }); cb([...ids]); });
const drain = () => { let n = 0; while (QUEUE.length) { const f = QUEUE.shift(); try { f(); } catch (e) { ERRORS.push(e.message); } if (++n > 200000) { ERRORS.push("queue did not settle"); QUEUE = []; } } };
Object.assign(globalThis, {
  on, getAttrs, setAttrs, getSectionIDs,
  removeRepeatingRow: (p) => Object.keys(STORE).forEach((k) => { if (k.startsWith(p + "_")) delete STORE[k]; }),
  generateRowID: () => `-r${++ROWSEQ}`,
  getTranslationByKey: (k) => TRANS[k], getTranslationLanguage: () => "en", setTranslation: () => {},
  startRoll: () => {}, finishRoll: () => {},
});
const realSetTimeout = setTimeout;
globalThis.setTimeout = (fn) => { QUEUE.push(fn); return 0; };
let W;
try { W = new Function(worker + `\nreturn { ancestryDataMap, updateTalentEnables, registerXPTrackerWatcher, registerAllTalentChangeWatchers, registerChangeLogWatchers };`)(); }
catch (e) { say(`FAIL — worker threw at load: ${e.message}`); process.exit(1); }
const LY = W.ancestryDataMap.lyranni;

const rows = () => Object.keys(STORE).filter((k) => /^repeating_changelog_.*_log_detail$/.test(k)).map((k) => { const p = k.slice(0, -"log_detail".length); return { area: STORE[p + "log_area"], subject: STORE[p + "log_subject"], detail: STORE[k] }; });
const OLD = ["veilsight", "between_the_currents", "true_veilsight", "the_weight_before_the_step", "born_adjacent", "caste_memory"];
const character = () => ({
  showracials: "lyranni", new_character_flag: "0", changelog_during_creation: "1", xp_spent_talent: "120", strain: "20", strain_max: "20",
  ...Object.fromEntries(OLD.map((k) => [`lyranni_${k}`, "1"])),
  used_scene_lyranni_veilsight: "on", used_session_lyranni_the_weight_before_the_step: "on",
});
const ticked = () => Object.keys(STORE).filter((k) => /^lyranni_[a-z_]+$/.test(k) && !/_(lockflag|enabled|prereq|skill|sources)$/.test(k) && !/lockflag/.test(k) && STORE[k] === "1").sort();
const lyRows = () => rows().filter((r) => /Refunded|refunded|Ancestry talent XP/.test(r.detail));

W.registerXPTrackerWatcher(); W.registerAllTalentChangeWatchers(); W.registerChangeLogWatchers();

/* M */
STORE = character();
W.updateTalentEnables("lyranni"); W.updateTalentEnables("lyranni"); W.updateTalentEnables("lyranni"); drain();
eq("M1 only the free talent stays ticked", ticked(), ["lyranni_veilsight"]);
eq("M2 ancestry XP spent is refunded", STORE.xp_spent_talent, "0");
const T = (k) => TRANS[`talent_lyranni_${k}-u`], R = TRANS["changelog_detail_retired-u"], U = TRANS["changelog_detail_unmet-u"], XP = TRANS["changelog_xp-u"], Rf = TRANS["changelog_detail_refunded-u"], Tr = TRANS["changelog_tier-u"];
const row = (tier, names, cost, why) => `${Tr} ${tier}: ${names.join(", ")} - ${cost} ${XP} ${Rf} - ${why}`;
eq("M3 one row per tier and reason, then the net", lyRows().map((r) => r.detail).sort(), [
  row(1, [T("born_adjacent")], 10, R),
  row(2, [T("between_the_currents"), T("caste_memory")], 40, R),
  row(3, [T("true_veilsight")], 30, U),
  row(4, [T("the_weight_before_the_step")], 40, R),
  `${TRANS["changelog_detail_net_ancestry_xp-u"]}: 120 -> 0 (-120)`,
].sort());
check("M4 rows are filed under Ancestry and Lyranni", lyRows().every((r) => r.area === TRANS["changelog_area_ancestry-u"] && r.subject === TRANS["lyranni-u"]), JSON.stringify(lyRows()));
eq("M5 retired names still resolve", lyRows().some((r) => /undefined|_/.test(r.detail)), false);
eq("M6 retired tracker flags are off", ["between_the_currents", "caste_memory", "the_weight_before_the_step", "born_adjacent", "true_veilsight"].map((k) => STORE[`show_lyranni_${k}`]), ["0", "0", "0", "0", "0"]);
eq("M7 the retired used box is cleared", STORE.used_session_lyranni_the_weight_before_the_step, "0");
eq("M8 Veilsight still shows on the Tracker", STORE.show_lyranni_veilsight, "1");
eq("M9 no other ledger of talent events was added", rows().filter((r) => !lyRows().includes(r) && r.area === TRANS["changelog_area_ancestry-u"]).filter((r) => r.detail && !/refunded|XP: /.test(r.detail)).length, 0);

eq("M10 exactly those five rows are in the log", rows().length, 5);

/* C */
eq("C1 the carried Veilsight tick counts as one use", STORE.used_scene_lyranni_veilsight_uses, "1");
eq("C2 and stays ticked", STORE.used_scene_lyranni_veilsight, "on");
eq("C3 no Strain was charged", STORE.strain, "20");

/* I */
const n = rows().length, snap = JSON.stringify(ticked());
W.updateTalentEnables("lyranni"); drain();
eq("I1 a second pass writes no row", rows().length, n);
eq("I2 and changes no tick", JSON.stringify(ticked()), snap);

/* N */
const tickIt = (k, v) => { setAttrs({ [`lyranni_${k}`]: v }); drain(); };
tickIt("echoes_in_the_veil", "1"); tickIt("true_veilsight", "1"); tickIt("beyond_the_veil", "1");
eq("N1 the new chain stays ticked", ticked(), ["lyranni_beyond_the_veil", "lyranni_echoes_in_the_veil", "lyranni_true_veilsight", "lyranni_veilsight"]);
eq("N2 and is charged 20 + 30 + 40", STORE.xp_spent_talent, "90");
eq("N3 the talent below a ticked one is locked", [STORE.lyranni_echoes_in_the_veil_lockflag, STORE.lyranni_true_veilsight_lockflag], ["1", "1"]);
tickIt("echoes_in_the_veil", "0");
eq("N4 removing a middle talent takes the ones above it", ticked(), ["lyranni_veilsight"]);
eq("N5 and returns their XP", STORE.xp_spent_talent, "0");

eq("N6 ticks are still logged one each, and no sheet untick has a row of its own", [rows().filter((r) => !/refunded|->/.test(r.detail)).length, rows().filter((r) => /refunded/.test(r.detail)).length], [3, 6]);

/* S */
STORE = { showracials: "alteri", new_character_flag: "0", changelog_during_creation: "1", xp_spent_talent: "50", lyranni_born_adjacent: "1" };
W.updateTalentEnables("lyranni"); drain();
eq("S1 the stored ancestry XP is another ancestry's and is left alone", STORE.xp_spent_talent, "50");
check("S2 no net row for an ancestry that is not selected", !rows().some((r) => /->/.test(r.detail)), JSON.stringify(rows()));

/* R: without the XP watcher the reconcile still writes the refunded total itself */
Object.keys(H).forEach((k) => delete H[k]);
W = new Function(worker + `\nreturn { updateTalentEnables };`)();
STORE = character(); W.updateTalentEnables("lyranni"); drain();
eq("R1 the refund does not depend on a change event", STORE.xp_spent_talent, "0");

/* O */
Object.keys(H).forEach((k) => delete H[k]);
W = new Function(worker + `\nreturn { ancestryDataMap };`)();
STORE = character(); fire("sheet:opened", {}); drain();
eq("O1 opening the sheet migrates the character", ticked(), ["lyranni_veilsight"]);
eq("O2 with the same total", STORE.xp_spent_talent, "0");
eq("O3 and the same five rows and no other", [lyRows().length, rows().length], [5, 5]);
eq("O4 no Strain charged on open", STORE.strain, "20");
/* A: the Alteri test character (six old talents, four used boxes, 120 XP); two names survive, one of them a tier lower */
Object.keys(H).forEach((k) => delete H[k]);
W = new Function(worker + `\nreturn { ancestryDataMap };`)();
STORE = {
  showracials: "alteri", new_character_flag: "0", changelog_during_creation: "1", xp_spent_talent: "120", strain: "20", strain_max: "20",
  ...Object.fromEntries(["second_skin", "layered_identity", "seamless_transition", "perfect_adaptation", "social_attunement", "intent_mirroring"].map((k) => [`alteri_${k}`, "1"])),
  used_scene_alteri_social_attunement: "on", used_scene_alteri_intent_mirroring: "on", used_scene_alteri_seamless_transition: "on", used_session_alteri_perfect_adaptation: "on",
};
fire("sheet:opened", {}); drain();
const alteri = () => Object.keys(W.ancestryDataMap.alteri.talents).concat(Object.keys(W.ancestryDataMap.alteri.retired_talents)).filter((k) => STORE[`alteri_${k}`] === "1").sort();
const A = (k) => TRANS[`talent_alteri_${k}-u`];
eq("A1 only Second Skin and Seamless Transition stay ticked", alteri(), ["seamless_transition", "second_skin"]);
eq("A2 ancestry XP goes 120 -> 20", STORE.xp_spent_talent, "20");
eq("A3 one row per tier and reason, then the net", lyRows().map((r) => r.detail).sort(), [
  row(1, [A("social_attunement")], 10, R),
  row(2, [A("intent_mirroring"), A("layered_identity")], 40, R),
  row(4, [A("perfect_adaptation")], 40, R),
  `${TRANS["changelog_detail_net_ancestry_xp-u"]}: 120 -> 20 (-100)`,
].sort());
eq("A4 and nothing else is logged", rows().length, 4);
eq("A5 no Strain is charged", STORE.strain, "20");

/* T: Shifting Form has one counter per Strain cost */
const use = (k, v) => { setAttrs({ [k]: v }, { player: true }); drain(); };
use("used_scene_alteri_minor_shift", "on");
eq("T1 a Minor Shift costs 1", [STORE.strain, STORE.used_scene_alteri_minor_shift_uses], ["19", "1"]);
use("used_scene_alteri_minor_shift_uses", "3");
eq("T2 two more cost 2", STORE.strain, "17");
use("used_scene_alteri_unprepared_appearance", "on");
eq("T3 an Unprepared Appearance costs 2", STORE.strain, "15");
use("used_scene_alteri_adaptive_rapport", "on");
eq("T4 Adaptive Rapport costs nothing", STORE.strain, "15");
fire("clicked:clear_scene_uses", {}); drain();
eq("T5 Clear Scene empties both counters and refunds nothing", [STORE.used_scene_alteri_minor_shift, STORE.used_scene_alteri_minor_shift_uses, STORE.used_scene_alteri_unprepared_appearance_uses, STORE.used_scene_alteri_adaptive_rapport, STORE.strain], ["0", "0", "0", "0", "15"]);
globalThis.setTimeout = realSetTimeout;

check("Z no handler threw", !ERRORS.length, ERRORS.slice(0, 3).join(" | "));
if (fails.length) { say("FAIL"); fails.forEach((f) => say("  " + f)); process.exit(1); }
say("PASS — ancestry talent reconcile");
