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
 *   R  retired    Codeweaver's retired Backdoor Ritual and Veil-Reactor Stabilizer are unticked, zeroed, refunded and logged
 *                 as "talent retired"; an unmet capstone in the same pass gets its own row; the new chain is untouched
 *   S  scope      a secondary-career talent is reconciled, a talent of an inactive career is left alone
 *   I  idempotent a second run changes nothing and logs nothing; a legal character is never written to
 *   L  log        rows are By Sheet, written with opts.always before the creation lock, split at eight per tier
 *   G  guard      the only functions that call logChange are the toggle watcher, the two career summary writers, the two spell writers, the background XP migration and the primary Spell XP sync;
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
const MISSES = [];
const getTranslationByKey = (k) => { if (TRANS[k] === undefined) MISSES.push(k); return TRANS[k]; };
Object.assign(globalThis, { on, getAttrs, setAttrs, getSectionIDs, removeRepeatingRow, generateRowID, getTranslationByKey });

let W;
try {
  W = new Function(worker + `
return { updateCareerTalentEnables, cleanupInactiveCareers, registerChangeLogWatchers, registerPrimaryCareerXPWatcher, registerSecondaryCareerXPWatcher, careerDataMap };`)();
} catch (e) { say(`FAIL — worker threw at load: ${e.message}`); process.exit(1); }
say("module loaded and evaluated without error");
CAPTURE = HANDLERS; W.registerPrimaryCareerXPWatcher(); W.registerSecondaryCareerXPWatcher(); W.registerChangeLogWatchers(); CAPTURE = null;

const CDM = W.careerDataMap;
/* The scenarios below replay each career's migration (November and December 2026) against the prerequisites it was migrated to. Volume I
   Revision 1.2 changed 26 of them on 2026-12-27 (Todo 59); test_rev12_prereqs.js holds the new ones and replays their reconcile. So that
   these records stay true, the 26 are put back to their earlier values here, in the loaded worker only. */
const PRE_REV12_PREREQS = {
	"combat_medic.quickdraw_injector": {"prerequisite": "painkiller_protocol"},
	"combat_medic.veil_immunologist": {"prerequisite": "pressure_seal"},
	"icon.resonant_persona": {"prerequisite": "", "prerequisiteAll": ["emotional_contagion", "stagecraft"]},
	"icon.cultural_gravity": {"prerequisite": "resonant_persona"},
	"icon.this_moment_will_be_remembered": {"prerequisite": "cultural_gravity"},
	"investigator.reconstructive_pass": {"prerequisite": ["resonance_trace", "deliberate_follow_up"]},
	"investigator.veil_discontinuity_sense": {"prerequisite": "reconstructive_pass"},
	"investigator.decisive_leverage": {"prerequisite": "casefile_momentum"},
	"marksman.counter_sniper_protocol": {"prerequisite": ["advanced_spotter_doctrine", "glint_trap"]},
	"pathfinder.trail_hardened": {"prerequisite": "", "prerequisiteAll": ["strain_buffer", "sure_footing"]},
	"shadowblade.final_knife": {"prerequisite": "phantom_reversal"},
	"slicer.predictive_override": {"prerequisite": ["aggressive_handshake", "null_pulse_routine"]},
	"slicer.silent_loop": {"prerequisite": "trace_evasion_protocol"},
	"slicer.iceburn_protocol": {"prerequisite": "predictive_override"},
	"street_ronin.stillness_in_motion": {"prerequisite": "slip_the_gap"},
	"street_ronin.duelmasters_claim": {"prerequisite": "steel_calm"},
	"vanguard.fire_and_adapt": {"prerequisite": "covering_fire"},
	"vanguard.fieldcraft": {"prerequisite": "covering_fire"},
	"gravesinger.deathmark": {"prerequisite": "deep_siphon"},
	"mindbender.sever_influence": {"prerequisite": "interrupt_intention"},
	"hexbreaker.dancing_weapon": {"prerequisite": "folded_assault"},
	"soul_forger.borrowed_hands": {"prerequisite": "", "prerequisiteAll": ["workshop_wisp", "resonant_patch"]},
	"soul_forger.linked_restoration": {"prerequisite": "borrowed_hands"},
	"soul_forger.stand_behind_me": {"prerequisite": "resonant_armament"},
	"soul_forger.cathedral_of_scrap": {"prerequisite": "instinctive_partnership"},
	"soul_forger.unbroken_creation": {"prerequisite": ["instinctive_partnership", "linked_restoration"]}
};
/* Revision 1.2 also changed four cadences (Todo 81): two At-will talents gained a tracker for their limited second effect, and two
   Session talents became Scene. The replays below were written against the earlier cadences, so these are put back too. */
const PRE_REV12_USAGE = { "icon.cultural_gravity": "", "shadowblade.crimson_cascade": "", "combat_engineer.precision_override": "session", "marksman.counter_sniper_protocol": "session" };
const REV12_USAGE = Object.fromEntries(Object.keys(PRE_REV12_USAGE).map((ck) => { const [career, key] = ck.split("."); return [ck, CDM[career].talents[key].usage_limit]; }));
Object.entries(PRE_REV12_USAGE).forEach(([ck, was]) => { const [career, key] = ck.split("."); CDM[career].talents[key].usage_limit = was; });
/* The replays also pin each career's source stamp as it was when that career was migrated; Revision 1.2 re-stamped every career, so the
   earlier stamps are put back for them too, and R12l checks the new ones. */
const PRE_REV12_SOURCE = {
	codeweaver: { doc: "careers-u", version: "3.261209", date: "2026-12-09", section: "careers-u" },
	combat_engineer: { doc: "careers-u", version: "3.261219", date: "2026-12-19", section: "careers-u" },
	combat_medic: { doc: "careers-u", version: "3.261223", date: "2026-12-23", section: "careers-u" },
	dreamshaper: { doc: "careers-u", version: "3.261209", date: "2026-12-09", section: "careers-u" },
	faceman: { doc: "careers-u", version: "3.261224", date: "2026-12-24", section: "careers-u" },
	gravesinger: { doc: "careers-u", version: "3.261209", date: "2026-12-09", section: "careers-u" },
	icon: { doc: "careers-u", version: "3.261101", date: "2026-11-01", section: "careers-u" },
	investigator: { doc: "careers-u", version: "3.261209", date: "2026-12-09", section: "careers-u" },
	marksman: { doc: "careers-u", version: "3.261101", date: "2026-11-01", section: "careers-u" },
	mindbender: { doc: "careers-u", version: "3.261224", date: "2026-12-24", section: "careers-u" },
	operator: { doc: "careers-u", version: "3.261101", date: "2026-11-01", section: "careers-u" },
	pilot: { doc: "careers-u", version: "3.261101", date: "2026-11-01", section: "careers-u" },
	shadowblade: { doc: "careers-u", version: "3.261101", date: "2026-11-01", section: "careers-u" },
	sigilbound: { doc: "careers-u", version: "3.261224", date: "2026-12-24", section: "careers-u" },
	slicer: { doc: "careers-u", version: "3.261101", date: "2026-11-01", section: "careers-u" },
	soulmender: { doc: "careers-u", version: "3.261101", date: "2026-11-01", section: "careers-u" },
	spirit_warden: { doc: "careers-u", version: "3.261209", date: "2026-12-09", section: "careers-u" },
	stormweaver: { doc: "careers-u", version: "3.261209", date: "2026-12-09", section: "careers-u" },
	street_ronin: { doc: "careers-u", version: "3.261101", date: "2026-11-01", section: "careers-u" },
	vanguard: { doc: "careers-u", version: "3.261101", date: "2026-11-01", section: "careers-u" },
	veil_dancer: { doc: "careers-u", version: "3.261101", date: "2026-11-01", section: "careers-u" }
};
const REV12_SOURCE = Object.fromEntries(Object.keys(PRE_REV12_SOURCE).map((c) => [c, CDM[c].source]));
Object.entries(PRE_REV12_SOURCE).forEach(([c, was]) => { CDM[c].source = was; });
const REV12_SOURCE_CAREERS = ["arcane_gunslinger", "bioforged", "codeweaver", "combat_engineer", "combat_medic", "dreamshaper", "faceman", "gravesinger", "hexbreaker", "icon", "investigator", "marksman", "mindbender", "operator", "pathfinder", "pilot", "shadowblade", "sigilbound", "slicer", "soul_forger", "soulmender", "spirit_warden", "stormweaver", "street_ronin", "vanguard", "veil_dancer"];
const REV12_PREREQS = Object.fromEntries(Object.keys(PRE_REV12_PREREQS).map((ck) => { const [career, key] = ck.split(".");
	const t = CDM[career].talents[key]; return [ck, JSON.parse(JSON.stringify({ prerequisite: t.prerequisite, ...(t.prerequisiteAll ? { prerequisiteAll: t.prerequisiteAll } : {}) }))]; }));
Object.entries(PRE_REV12_PREREQS).forEach(([ck, was]) => {
	const [career, key] = ck.split(".");
	const t = CDM[career].talents[key];
	delete t.prerequisiteAll;
	Object.assign(t, JSON.parse(JSON.stringify(was)));
});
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

/* ── R. Retired talents, on the real Codeweaver data ───────────────── */
const cw = CDM.codeweaver;
check("R0 Codeweaver declares retired_talents", !!cw?.retired_talents && Object.keys(cw.retired_talents).sort().join() === "backdoor_ritual,veil_reactor_stabilizer", JSON.stringify(Object.keys(cw?.retired_talents || {})));
check("R0b a retired key is never also a live talent", Object.keys(cw.retired_talents).every(k => !cw.talents[k]));
const br = cw.retired_talents.backdoor_ritual;
const cwBase = { char_creation_lock: "1", primary_career: "codeweaver" };
/* A character who bought Backdoor Ritual: it is cleared, its boxes zeroed, refunded and logged as retired. */
reset({ ...cwBase, codeweaver_backdoor_ritual: "1", show_codeweaver_backdoor_ritual: "1", used_scene_codeweaver_backdoor_ritual: "1" });
run();
eq("R1 retired talent unticked", STORE.codeweaver_backdoor_ritual, "0");
eq("R2 its tracker mirror cleared", STORE.show_codeweaver_backdoor_ritual, "0");
eq("R3 its scene usage box zeroed", STORE.used_scene_codeweaver_backdoor_ritual, "0");
lr = rows();
eq("R4 exactly one log row", lr.length, 1);
eq("R5 by Sheet, Career, Unticked", [lr[0]?.log_by, lr[0]?.log_area, lr[0]?.log_change], [TRANS["changelog_by_sheet-u"], TRANS["changelog_area_career-u"], TRANS["changelog_change_unticked-u"]]);
check("R6 detail names the talent, tier, refund and the retired reason (not the prerequisite reason)",
  (lr[0]?.log_detail || "").includes(TRANS[br.name_key]) && lr[0].log_detail.includes(`${TRANS["changelog_tier-u"]} ${br.tier}:`) &&
  lr[0].log_detail.includes(`${br.cost} XP refunded`) && lr[0].log_detail.includes(TRANS["changelog_detail_retired-u"]) && !lr[0].log_detail.includes(TRANS["changelog_detail_unmet-u"]), lr[0]?.log_detail);
check("R7 the retired name key still resolves", !!TRANS[br.name_key]);
const afterR = JSON.stringify(STORE); run();
eq("R8 idempotent: a second run changes nothing", JSON.stringify(STORE), afterR); eq("R8b and logs nothing", rows().length, 1);
/* Both retired talents at once share one row (same tier), a different cadence is still cleared. */
reset({ ...cwBase, codeweaver_backdoor_ritual: "1", codeweaver_veil_reactor_stabilizer: "1", used_session_codeweaver_veil_reactor_stabilizer: "1" });
run();
eq("R9 both cleared", [STORE.codeweaver_backdoor_ritual, STORE.codeweaver_veil_reactor_stabilizer], ["0", "0"]);
eq("R9b the session box of the second is zeroed", STORE.used_session_codeweaver_veil_reactor_stabilizer, "0");
lr = rows(); eq("R9c one tier-4 row names both", lr.length, 1);
check("R9d with the summed refund", (lr[0]?.log_detail || "").includes("40 XP refunded"), lr[0]?.log_detail);
/* A retired talent plus an unmet prerequisite in one pass: two rows (reasons differ), nothing lost. */
reset({ ...cwBase, codeweaver_backdoor_ritual: "1", codeweaver_protocol_ascendance: "1" });
run();
eq("R10 the unmet capstone is unticked too (it now needs Accelerated Execution)", STORE.codeweaver_protocol_ascendance, "0");
lr = rows(); eq("R10b two rows, one per reason", lr.length, 2);
check("R10c one row says retired and one says prerequisite no longer met", lr.some(r => r.log_detail.includes(TRANS["changelog_detail_retired-u"])) && lr.some(r => r.log_detail.includes(TRANS["changelog_detail_unmet-u"])));
/* The new chain is legal and is never touched. */
const tick = (...ks) => Object.fromEntries(ks.map(k => [`codeweaver_${k}`, "1"]));
const stays = (label, ticked) => { reset({ ...cwBase, ...tick(...ticked) }); run(); eq(label, ticked.map(k => STORE[`codeweaver_${k}`]), ticked.map(() => "1")); eq(label + " (no row)", rows().length, 0); };
stays("R11 the chain through Accelerated Execution to Protocol Ascendance stays ticked", ["signal_sync", "code_injection", "arc_thread_override", "accelerated_execution", "protocol_ascendance"]);
/* A character who never held a retired talent is not written a row by it. */
reset({ ...cwBase, codeweaver_signal_sync: "1" }); run();
eq("R12 no retired talent held, no row", rows().length, 0);
/* System Sovereignty Protocol: Command Injection OR Accelerated Execution, each through its own chain. */
stays("R13 System Sovereignty Protocol through Command Injection", ["veil_thread_tap", "arc_sigil_link", "subroutine_leash", "command_injection", "system_sovereignty_protocol"]);
stays("R13b System Sovereignty Protocol through Accelerated Execution alone", ["signal_sync", "code_injection", "arc_thread_override", "accelerated_execution", "system_sovereignty_protocol"]);
reset({ ...cwBase, ...tick("command_injection", "system_sovereignty_protocol") }); run();
eq("R13c Command Injection without its own prerequisite (Subroutine Leash) takes the capstone with it", [STORE.codeweaver_command_injection, STORE.codeweaver_system_sovereignty_protocol], ["0", "0"]);
/* Reality Patch: Emergency Safeguard OR Live Patch Redirect. */
stays("R14 Reality Patch through Live Patch Redirect", ["signal_sync", "code_injection", "arc_thread_override", "live_patch_redirect", "reality_patch"]);
stays("R14b Reality Patch through Emergency Safeguard (any one Tier 3 talent suffices)", ["signal_sync", "code_injection", "arc_thread_override", "emergency_safeguard", "reality_patch"]);
reset({ ...cwBase, ...tick("emergency_safeguard", "reality_patch") }); run();
eq("R14c Emergency Safeguard with no Tier 3 talent is unticked, and Reality Patch with it", [STORE.codeweaver_emergency_safeguard, STORE.codeweaver_reality_patch], ["0", "0"]);
reset({ ...cwBase, ...tick("reality_patch", "veil_reactor_stabilizer") }); run();
eq("R15 a retired talent does not satisfy Reality Patch", STORE.codeweaver_reality_patch, "0");
/* The old chain: a Protocol Ascendance bought on Backdoor Ritual is cleared on both counts. */
reset({ ...cwBase, ...tick("signal_sync", "code_injection", "arc_thread_override", "backdoor_ritual", "protocol_ascendance") }); run();
eq("R16 old chain: Backdoor Ritual retired, Protocol Ascendance no longer met, the rest stays", ["signal_sync", "code_injection", "arc_thread_override", "backdoor_ritual", "protocol_ascendance"].map(k => STORE[`codeweaver_${k}`]), ["1", "1", "1", "0", "0"]);
lr = rows(); eq("R16b two rows: one retired, one unmet", lr.map(r => r.log_detail.includes(TRANS["changelog_detail_retired-u"]) ? "retired" : "unmet").sort(), ["retired", "unmet"]);

/* ── D. Dreamshaper: the retired chain, survivors and a freed capstone, on the real data ─────────── */
const ds = CDM.dreamshaper;
check("D0 Dreamshaper retires exactly Phantom Sound and Phantom Threat", !!ds?.retired_talents && Object.keys(ds.retired_talents).sort().join() === "phantom_sound,phantom_threat", JSON.stringify(Object.keys(ds?.retired_talents || {})));
check("D0b no retired key is also live, and the replacements are", Object.keys(ds.retired_talents).every(k => !ds.talents[k]) && !!ds.talents.distracting_echo && !!ds.talents.threatening_apparition);
const dsBase = { char_creation_lock: "1", primary_career: "dreamshaper" };
const dtick = (...ks) => Object.fromEntries(ks.map(k => [`dreamshaper_${k}`, "1"]));
const dstays = (label, ticked) => { reset({ ...dsBase, ...dtick(...ticked) }); run(); eq(label, ticked.map(k => STORE[`dreamshaper_${k}`]), ticked.map(() => "1")); eq(label + " (no row)", rows().length, 0); };
/* Group A: the whole old chain, usage boxes ticked. Two retired, three left without a prerequisite. */
reset({ ...dsBase, ...dtick("phantom_sound", "phantom_threat", "false_terrain", "phantom_formation", "the_scene_is_mine"),
  used_scene_dreamshaper_phantom_sound: "1", used_scene_dreamshaper_phantom_formation: "1", used_session_dreamshaper_the_scene_is_mine: "1" });
run();
eq("D1 all five unticked", ["phantom_sound", "phantom_threat", "false_terrain", "phantom_formation", "the_scene_is_mine"].map(k => STORE[`dreamshaper_${k}`]), ["0", "0", "0", "0", "0"]);
eq("D2 their usage boxes zeroed", [STORE.used_scene_dreamshaper_phantom_sound, STORE.used_scene_dreamshaper_phantom_formation, STORE.used_session_dreamshaper_the_scene_is_mine], ["0", "0", "0"]);
lr = rows();
eq("D3 five rows: tiers 1 and 2 retired, tiers 3 to 5 unmet", lr.map(r => (r.log_detail.match(/(\d+):/) || [])[1] + (r.log_detail.includes(TRANS["changelog_detail_retired-u"]) ? "R" : "U")).sort(), ["1R", "2R", "3U", "4U", "5U"]);
eq("D4 refunds 5, 10, 15, 20 and 30 (80 XP)", lr.map(r => +(r.log_detail.match(/- (\d+) XP refunded/) || [])[1]).sort((a, b) => a - b), [5, 10, 15, 20, 30]);
const afterD = JSON.stringify(STORE); run();
eq("D5 idempotent: a second run changes nothing and logs nothing more", [JSON.stringify(STORE), rows().length], [afterD, 5]);
/* The new chain is legal and re-ticking it is never refused. */
dstays("D6 Distracting Echo, Threatening Apparition, False Terrain, Phantom Formation, The Scene Is Mine", ["distracting_echo", "threatening_apparition", "false_terrain", "phantom_formation", "the_scene_is_mine"]);
/* Group B with Group A on one character: the capstone slot is freed once The Scene Is Mine goes. */
reset({ ...dsBase, ...dtick("sensory_read", "exploit_misjudgment", "sensory_overload", "perceptual_isolation", "phantom_sound", "phantom_threat", "false_terrain", "phantom_formation", "the_scene_is_mine") });
run();
eq("D7 the Group B chain survives", ["sensory_read", "exploit_misjudgment", "sensory_overload", "perceptual_isolation"].map(k => STORE[`dreamshaper_${k}`]), ["1", "1", "1", "1"]);
eq("D8 the capstone is unlocked for Total Perceptual Collapse once The Scene Is Mine is gone", [STORE.dreamshaper_the_scene_is_mine, STORE.dreamshaper_total_perceptual_collapse_lockflag], ["0", "0"]);
/* A survivor with a changed cadence is not disturbed, and no row is written for it. */
dstays("D9 Sensory Overload and Perceptual Isolation moved from session to scene", ["sensory_read", "exploit_misjudgment", "sensory_overload", "perceptual_isolation", "total_perceptual_collapse"]);
dstays("D10 Layered Deception and Persistent Construct, which gain a scene limit", ["false_cue", "layered_deception", "persistent_construct"]);
/* A retired talent alone, nothing above it, is the simple case. */
reset({ ...dsBase, ...dtick("phantom_sound") }); run();
eq("D11 Phantom Sound alone: unticked, one row, 5 XP", [STORE.dreamshaper_phantom_sound, rows().length, (rows()[0]?.log_detail || "").includes("5 XP refunded")], ["0", 1, true]);
reset({ ...dsBase, ...dtick("phantom_threat") }); run();
check("D12 Phantom Threat alone is retired, not read as a prerequisite failure", STORE.dreamshaper_phantom_threat === "0" && (rows()[0]?.log_detail || "").includes(TRANS["changelog_detail_retired-u"]), rows()[0]?.log_detail);

/* ── G2. Gravesinger: nineteen retired talents, six survivors, two counters, on the real data ─────── */
const gs = CDM.gravesinger;
const GS_RETIRED = "army_of_dusk,corpse_anchor,dead_pull,death_curse,drain_momentum,entropy_aura,entropy_mark,grave_pact,hold_the_body,life_siphon,pale_dominion,pale_servant,pale_shroud,pale_sight,raise_the_dead,soul_harvest,soul_rend,vitality_tap,wither";
check("GS0 Gravesinger retires exactly the nineteen replaced talents", !!gs?.retired_talents && Object.keys(gs.retired_talents).sort().join() === GS_RETIRED, JSON.stringify(Object.keys(gs?.retired_talents || {}).sort()));
check("GS0b no retired key is live, and the six survivors are", Object.keys(gs.retired_talents).every(k => !gs.talents[k]) && ["death_sense", "pale_resonance", "strain_buffer", "deathmark", "death_knell", "the_last_word"].every(k => !!gs.talents[k]));
check("GS0c Animate Corpse and Shared Senses are counters", gs.talents.animate_corpse?.usage_tracker === "counter" && gs.talents.shared_senses?.usage_tracker === "counter");
const gsBase = { char_creation_lock: "1", primary_career: "gravesinger" };
const gtick = (...ks) => Object.fromEntries(ks.map(k => [`gravesinger_${k}`, "1"]));
const gdetail = (r) => (r.log_detail.match(/(\d+):/) || [])[1] + (r.log_detail.includes(TRANS["changelog_detail_retired-u"]) ? "R" : "U");
/* Character 1: a retired chain through a surviving Tier 4, a retired capstone, and three untouched survivors. */
reset({ ...gsBase, ...gtick("entropy_mark", "wither", "death_curse", "deathmark", "pale_dominion", "death_sense", "pale_resonance", "strain_buffer"),
  used_scene_gravesinger_wither: "1", used_scene_gravesinger_deathmark: "1", used_session_gravesinger_pale_dominion: "1", used_scene_gravesinger_death_sense: "1" });
run();
eq("GS1 the five chain talents are unticked", ["entropy_mark", "wither", "death_curse", "deathmark", "pale_dominion"].map(k => STORE[`gravesinger_${k}`]), ["0", "0", "0", "0", "0"]);
eq("GS2 the three untouched survivors stay ticked", ["death_sense", "pale_resonance", "strain_buffer"].map(k => STORE[`gravesinger_${k}`]), ["1", "1", "1"]);
eq("GS3 usage boxes of the removed are zeroed, Death Sense keeps its used box", [STORE.used_scene_gravesinger_wither, STORE.used_scene_gravesinger_deathmark, STORE.used_session_gravesinger_pale_dominion, STORE.used_scene_gravesinger_death_sense], ["0", "0", "0", "1"]);
lr = rows();
eq("GS4 five rows: T1 T2 T3 T5 retired, T4 (Deathmark) prerequisite no longer met", lr.map(gdetail).sort(), ["1R", "2R", "3R", "4U", "5R"]);
eq("GS5 refunds 5, 10, 15, 20 and 30", lr.map(r => +(r.log_detail.match(/- (\d+) XP refunded/) || [])[1]).sort((a, b) => a - b), [5, 10, 15, 20, 30]);
const afterG = JSON.stringify(STORE); run();
eq("GS6 idempotent", [JSON.stringify(STORE), rows().length], [afterG, 5]);
/* Character 2: a retired chain under a surviving capstone. */
reset({ ...gsBase, ...gtick("vitality_tap", "drain_momentum", "life_siphon", "soul_rend", "death_knell"),
  used_session_gravesinger_vitality_tap: "1", used_session_gravesinger_soul_rend: "1", used_session_gravesinger_death_knell: "1" });
run();
eq("GS7 all five unticked", ["vitality_tap", "drain_momentum", "life_siphon", "soul_rend", "death_knell"].map(k => STORE[`gravesinger_${k}`]), ["0", "0", "0", "0", "0"]);
eq("GS8 the session boxes are zeroed", [STORE.used_session_gravesinger_vitality_tap, STORE.used_session_gravesinger_soul_rend, STORE.used_session_gravesinger_death_knell], ["0", "0", "0"]);
lr = rows();
eq("GS9 T1 to T4 retired, T5 (Death Knell) prerequisite no longer met", lr.map(gdetail).sort(), ["1R", "2R", "3R", "4R", "5U"]);
eq("GS10 80 XP refunded in all", lr.reduce((a, r) => a + +(r.log_detail.match(/- (\d+) XP refunded/) || [])[1], 0), 80);
/* A surviving capstone alone, with a prerequisite that is now retired, is the sharpest case. */
reset({ ...gsBase, ...gtick("death_knell") }); run();
check("GS11 Death Knell alone is unticked as unmet, not retired", STORE.gravesinger_death_knell === "0" && rows().length === 1 && gdetail(rows()[0]) === "5U", JSON.stringify(rows().map(gdetail)));
/* The new chains are legal. */
const gstays = (label, ticked) => { reset({ ...gsBase, ...gtick(...ticked) }); run(); eq(label, ticked.map(k => STORE[`gravesinger_${k}`]), ticked.map(() => "1")); eq(label + " (no row)", rows().length, 0); };
gstays("GS12 Borrowed Strength to The Last Word through Deathmark", ["borrowed_strength", "lingering_weakness", "deep_siphon", "deathmark", "the_last_word"]);
gstays("GS13 Borrowed Strength to Death Knell through Stolen Recovery", ["borrowed_strength", "lingering_weakness", "deep_siphon", "stolen_recovery", "death_knell"]);
gstays("GS14 the Animate Corpse chain to Command the Dead", ["animate_corpse", "quick_command", "practiced_movements", "efficient_command", "command_the_dead"]);
gstays("GS15 the Pale Resonance passive chain", ["pale_resonance", "preserve_the_evidence", "persistent_servant"]);
gstays("GS16 Death Sense to Dead Hands", ["death_sense", "shared_senses", "corpse_channel", "dead_hands"]);
reset({ ...gsBase, ...gtick("deathmark", "the_last_word") }); run();
eq("GS17 Deathmark without Deep Siphon takes The Last Word with it", [STORE.gravesinger_deathmark, STORE.gravesinger_the_last_word], ["0", "0"]);

/* ── G3. Mindbender: twenty-one retired talents, four survivors, a renamed capstone and a cadence change, on the real data ─────── */
const mb = CDM.mindbender;
const MB_RETIRED = "cascade_failure,ego_death,emotional_contagion,emotional_surge,false_allegiance,fractured_reality,inevitable_choice,memory_fog,mind_bastion,overwhelming_urge,planted_certainty,press_the_advantage,psychic_aegis,psychic_lash,psychic_scream,psychic_shell,read_the_room,subtle_suggestion,thought_leech,turn_the_knife,unassailable_mind";
check("MB0 Mindbender retires exactly the twenty-one replaced talents", !!mb?.retired_talents && Object.keys(mb.retired_talents).sort().join() === MB_RETIRED, JSON.stringify(Object.keys(mb?.retired_talents || {}).sort()));
check("MB0b no retired key is live; the four survivors, the new gate and the renamed capstone are", Object.keys(mb.retired_talents).every(k => !mb.talents[k]) && ["mental_ward", "strain_buffer", "planted_impulse", "puppet_string", "leading_thought", "unassailable_minds"].every(k => !!mb.talents[k]));
check("MB0c Planted Impulse needs Leading Thought, Puppet String is now a scene talent", mb.talents.planted_impulse?.prerequisite === "leading_thought" && mb.talents.puppet_string?.usage_limit === "scene");
const mbBase = { char_creation_lock: "1", primary_career: "mindbender" };
const mtick = (...ks) => Object.fromEntries(ks.map(k => [`mindbender_${k}`, "1"]));
const mdetail = gdetail;
/* Character A: retired chains, two kept talents whose prerequisite is gone, a retired capstone, two untouched survivors. */
reset({ ...mbBase, ...mtick("psychic_lash", "emotional_surge", "psychic_scream", "emotional_contagion", "read_the_room", "thought_leech", "memory_fog", "subtle_suggestion", "planted_impulse", "puppet_string", "cascade_failure", "overwhelming_urge", "mental_ward", "strain_buffer"),
  used_scene_mindbender_psychic_lash: "1", used_scene_mindbender_emotional_surge: "1", used_session_mindbender_psychic_scream: "1", used_scene_mindbender_emotional_contagion: "1",
  used_scene_mindbender_read_the_room: "1", used_scene_mindbender_thought_leech: "1", used_scene_mindbender_memory_fog: "1", used_scene_mindbender_subtle_suggestion: "1",
  used_scene_mindbender_planted_impulse: "1", used_session_mindbender_puppet_string: "1", used_session_mindbender_cascade_failure: "1", used_session_mindbender_overwhelming_urge: "1",
  used_scene_mindbender_mental_ward: "1" });
run();
const MB_GONE = ["psychic_lash", "emotional_surge", "psychic_scream", "emotional_contagion", "read_the_room", "thought_leech", "memory_fog", "subtle_suggestion", "planted_impulse", "puppet_string", "cascade_failure", "overwhelming_urge"];
eq("MB1 the twelve are unticked", MB_GONE.map(k => STORE[`mindbender_${k}`]), MB_GONE.map(() => "0"));
eq("MB2 Mental Ward and Strain Buffer stay ticked", ["mental_ward", "strain_buffer"].map(k => STORE[`mindbender_${k}`]), ["1", "1"]);
eq("MB3 every usage box of the removed is zeroed, including Puppet String's OLD session box", [
  STORE.used_scene_mindbender_psychic_lash, STORE.used_scene_mindbender_emotional_surge, STORE.used_session_mindbender_psychic_scream, STORE.used_scene_mindbender_emotional_contagion,
  STORE.used_scene_mindbender_read_the_room, STORE.used_scene_mindbender_thought_leech, STORE.used_scene_mindbender_memory_fog, STORE.used_scene_mindbender_subtle_suggestion,
  STORE.used_scene_mindbender_planted_impulse, STORE.used_session_mindbender_puppet_string, STORE.used_session_mindbender_cascade_failure, STORE.used_session_mindbender_overwhelming_urge], MB_GONE.map(() => "0"));
eq("MB3b Mental Ward keeps its used box", STORE.used_scene_mindbender_mental_ward, "1");
lr = rows();
const mbRetiredDetail = (r) => r.log_detail.includes(TRANS["changelog_detail_retired-u"]);
eq("MB4 ten talents are logged retired, two as prerequisite no longer met (Planted Impulse, Puppet String)", [lr.filter(mbRetiredDetail).length, lr.filter(r => !mbRetiredDetail(r)).length > 0], [lr.filter(mbRetiredDetail).length, true]);
const mbUnmet = lr.filter(r => !mbRetiredDetail(r)).map(r => r.log_detail).join(" | ");
check("MB4b the unmet rows name Planted Impulse and Puppet String and nothing retired", /Planted Impulse/.test(mbUnmet) && /Puppet String/.test(mbUnmet) && !/Cascade Failure/.test(mbUnmet), mbUnmet);
eq("MB5 refunds total 160 XP (170 ticked less the 10 that stays)", lr.reduce((a, r) => a + +(r.log_detail.match(/- (\d+) XP refunded/) || [])[1], 0), 160);
const afterM = JSON.stringify(STORE), nM = rows().length; run();
eq("MB6 idempotent", [JSON.stringify(STORE), rows().length], [afterM, nM]);
/* Character B: the renamed capstone and a retired chain under a surviving first-tier talent. */
reset({ ...mbBase, ...mtick("mental_ward", "psychic_shell", "mind_bastion", "psychic_aegis", "unassailable_mind"),
  used_scene_mindbender_mental_ward: "1", used_scene_mindbender_psychic_shell: "1", used_scene_mindbender_mind_bastion: "1", used_session_mindbender_psychic_aegis: "1", used_session_mindbender_unassailable_mind: "1" });
run();
eq("MB7 only Mental Ward remains", ["mental_ward", "psychic_shell", "mind_bastion", "psychic_aegis", "unassailable_mind"].map(k => STORE[`mindbender_${k}`]), ["1", "0", "0", "0", "0"]);
eq("MB8 the four boxes are zeroed and Mental Ward's survives", [STORE.used_scene_mindbender_psychic_shell, STORE.used_scene_mindbender_mind_bastion, STORE.used_session_mindbender_psychic_aegis, STORE.used_session_mindbender_unassailable_mind, STORE.used_scene_mindbender_mental_ward], ["0", "0", "0", "0", "1"]);
lr = rows();
eq("MB9 all four are logged retired, one row per tier", lr.map(mdetail).sort(), ["2R", "3R", "4R", "5R"]);
eq("MB10 refunds 10, 15, 20 and 30", lr.map(r => +(r.log_detail.match(/- (\d+) XP refunded/) || [])[1]).sort((a, b) => a - b), [10, 15, 20, 30]);
eq("MB10b the renamed capstone is the old key; the new key is untouched and unticked", [STORE.mindbender_unassailable_minds ?? "", STORE.show_mindbender_unassailable_mind], ["", "0"]);
/* A surviving talent whose prerequisite is now a NEW talent, with and without it. */
reset({ ...mbBase, ...mtick("planted_impulse") }); run();
check("MB11 Planted Impulse alone is unticked as unmet, not retired", STORE.mindbender_planted_impulse === "0" && rows().length === 1 && mdetail(rows()[0]) === "2U", JSON.stringify(rows().map(mdetail)));
reset({ ...mbBase, ...mtick("planted_impulse", "puppet_string"), used_session_mindbender_puppet_string: "1" }); run();
eq("MB11b Puppet String goes with it and its old session box is cleared", [STORE.mindbender_puppet_string, STORE.used_session_mindbender_puppet_string], ["0", "0"]);
/* The new chains are legal. */
const mstays = (label, ticked) => { reset({ ...mbBase, ...mtick(...ticked) }); run(); eq(label, ticked.map(k => STORE[`mindbender_${k}`]), ticked.map(() => "1")); eq(label + " (no row)", rows().length, 0); };
mstays("MB12 Leading Thought to Direct Control through Planted Impulse, Puppet String and Redirect Aggression", ["leading_thought", "planted_impulse", "puppet_string", "redirect_aggression", "direct_control"]);
mstays("MB13 Read Their Priorities to Unassailable Minds (the renamed capstone)", ["read_their_priorities", "divert_attention", "interrupt_intention", "sever_influence", "unassailable_minds"]);
mstays("MB14 Read Their Priorities to Mass Compulsion through Linked Suggestion", ["read_their_priorities", "borrowed_recognition", "delayed_suggestion", "linked_suggestion", "mass_compulsion"]);
mstays("MB15 Unspoken Influence to Shared Consciousness", ["unspoken_influence", "shared_recollection", "borrowed_senses", "borrowed_expertise", "shared_consciousness"]);
mstays("MB15b Unspoken Influence to Rewrite Memory", ["unspoken_influence", "shared_recollection", "mental_probe", "erase_encounter", "rewrite_memory"]);
reset({ ...mbBase, ...mtick("redirect_aggression", "direct_control") }); run();
eq("MB16 Redirect Aggression without Puppet String takes Direct Control with it", [STORE.mindbender_redirect_aggression, STORE.mindbender_direct_control], ["0", "0"]);

/* ── G4. Sigilbound: thirteen retired talents, twelve survivors, three cadence changes, a dropped tier gate, on the real data ─────── */
const sb = CDM.sigilbound;
const SB_RETIRED = "arcane_lock,arcane_reversal,counterglyph,line_unbroken,mirror_sigil,reflective_ward,runesovereign,sigil_hardened,sigil_pulse,sigil_reservoir,sigilburst_protocol,veil_seal,wardmasters_command";
check("SB0 Sigilbound retires exactly the thirteen replaced talents", !!sb?.retired_talents && Object.keys(sb.retired_talents).sort().join() === SB_RETIRED, JSON.stringify(Object.keys(sb?.retired_talents || {}).sort()));
check("SB0b no retired key is live; the twelve survivors and the new gates are", Object.keys(sb.retired_talents).every(k => !sb.talents[k]) && ["aegis_absolute", "barrier_projection", "glyph_warder", "glyphstep", "null_field", "runesight", "sanctum_sigil", "sigil_of_anchoring", "stabilization_glyph", "strain_buffer", "warded_advance", "warding_matrix", "guardians_mark", "threshold_seal", "deflecting_ward"].every(k => !!sb.talents[k]));
check("SB0c Sanctum Sigil lost its any-Tier-2 rule and takes either of two named talents", sb.talents.sanctum_sigil?.prerequisiteAny === undefined && JSON.stringify(sb.talents.sanctum_sigil?.prerequisite) === JSON.stringify(["stabilization_glyph", "sigil_of_anchoring"]), JSON.stringify(sb.talents.sanctum_sigil));
check("SB0d Glyphstep is scene, Runesight has no usage limit, Glyph Warder gained a scene limit", sb.talents.glyphstep?.usage_limit === "scene" && !sb.talents.runesight?.usage_limit && sb.talents.glyph_warder?.usage_limit === "scene");
const sbBase = { char_creation_lock: "1", primary_career: "sigilbound" };
const sbtick = (...ks) => Object.fromEntries(ks.map(k => [`sigilbound_${k}`, "1"]));
/* Character A: nearly the whole old tree. */
const SB_A = ["arcane_lock", "glyphstep", "runesight", "sigil_hardened", "strain_buffer", "barrier_projection", "reflective_ward", "sigil_of_anchoring", "stabilization_glyph", "warded_advance", "arcane_reversal", "counterglyph", "null_field", "sanctum_sigil", "sigil_pulse", "glyph_warder", "mirror_sigil", "sigil_reservoir", "veil_seal", "warding_matrix", "aegis_absolute"];
const SB_A_STAY = ["glyphstep", "runesight", "strain_buffer", "sigil_of_anchoring", "sanctum_sigil", "warding_matrix"];
const SB_A_GONE = SB_A.filter(k => !SB_A_STAY.includes(k));
const sbScene = ["arcane_lock", "barrier_projection", "reflective_ward", "stabilization_glyph", "warded_advance", "null_field", "sigil_pulse", "sigil_reservoir", "runesight", "sigil_of_anchoring", "sanctum_sigil", "warding_matrix"];
const sbSession = ["glyphstep", "arcane_reversal", "counterglyph", "mirror_sigil", "veil_seal", "aegis_absolute"];
const sbBoxes = { ...Object.fromEntries(sbScene.map(k => [`used_scene_sigilbound_${k}`, "1"])), ...Object.fromEntries(sbSession.map(k => [`used_session_sigilbound_${k}`, "1"])) };
reset({ ...sbBase, ...sbtick(...SB_A), ...sbBoxes });
run();
eq("SB1 the fifteen are unticked", SB_A_GONE.map(k => STORE[`sigilbound_${k}`]), SB_A_GONE.map(() => "0"));
eq("SB2 the six survivors stay ticked", SB_A_STAY.map(k => STORE[`sigilbound_${k}`]), SB_A_STAY.map(() => "1"));
const sbBox = (k) => STORE[`used_scene_sigilbound_${k}`] === "1" || STORE[`used_session_sigilbound_${k}`] === "1";
eq("SB3 every usage box of the removed is zeroed, in both cadences", SB_A_GONE.filter(sbBox), []);
eq("SB3b the surviving talents keep their used boxes", ["runesight", "sigil_of_anchoring", "sanctum_sigil", "warding_matrix"].map(k => STORE[`used_scene_sigilbound_${k}`]).concat(STORE.used_session_sigilbound_glyphstep), ["1", "1", "1", "1", "1"]);
lr = rows();
eq("SB4 eight rows: T1 R, T2 R and U, T3 R and U, T4 R and U, T5 U", lr.map(gdetail).sort(), ["1R", "2R", "2U", "3R", "3U", "4R", "4U", "5U"]);
const sbUnmet = lr.filter(r => !r.log_detail.includes(TRANS["changelog_detail_retired-u"])).map(r => r.log_detail).join(" | ");
check("SB4b the unmet rows name the six kept talents", ["Barrier Projection", "Stabilization Glyph", "Warded Advance", "Null Field", "Glyph Warder", "Aegis Absolute"].every(n => sbUnmet.includes(n)) && !/Arcane Lock|Mirror Sigil/.test(sbUnmet), sbUnmet);
eq("SB5 refunds total 220 XP", lr.reduce((a, r) => a + +(r.log_detail.match(/- (\d+) XP refunded/) || [])[1], 0), 220);
const afterSb = JSON.stringify(STORE), nSb = rows().length; run();
eq("SB6 idempotent", [JSON.stringify(STORE), rows().length], [afterSb, nSb]);
/* Character B: the old Tier 2 gate satisfied by a retired talent, and a survivor that falls without it. */
reset({ ...sbBase, ...sbtick("runesight", "strain_buffer", "reflective_ward", "sanctum_sigil", "warding_matrix", "veil_seal", "wardmasters_command"),
  used_scene_sigilbound_runesight: "1", used_scene_sigilbound_reflective_ward: "1", used_scene_sigilbound_sanctum_sigil: "1", used_scene_sigilbound_warding_matrix: "1", used_session_sigilbound_veil_seal: "1", used_session_sigilbound_wardmasters_command: "1" });
run();
eq("SB7 only Runesight and Strain Buffer remain", ["runesight", "strain_buffer", "reflective_ward", "sanctum_sigil", "warding_matrix", "veil_seal", "wardmasters_command"].map(k => STORE[`sigilbound_${k}`]), ["1", "1", "0", "0", "0", "0", "0"]);
eq("SB8 the five boxes are zeroed", [STORE.used_scene_sigilbound_reflective_ward, STORE.used_scene_sigilbound_sanctum_sigil, STORE.used_scene_sigilbound_warding_matrix, STORE.used_session_sigilbound_veil_seal, STORE.used_session_sigilbound_wardmasters_command], ["0", "0", "0", "0", "0"]);
lr = rows();
eq("SB9 five rows: T2 R, T3 U, T4 R and U, T5 R", lr.map(gdetail).sort(), ["2R", "3U", "4R", "4U", "5R"]);
eq("SB10 refunds total 95 XP", lr.reduce((a, r) => a + +(r.log_detail.match(/- (\d+) XP refunded/) || [])[1], 0), 95);
/* Sanctum Sigil needs one of two named talents now, not any Tier 2 talent. */
reset({ ...sbBase, ...sbtick("glyphstep", "reflective_ward", "sanctum_sigil") }); run();
eq("SB11 Sanctum Sigil falls with only a retired Tier 2 talent beneath it", [STORE.sigilbound_sanctum_sigil, STORE.sigilbound_reflective_ward], ["0", "0"]);
/* The new chains are legal. */
const sbstays = (label, ticked) => { reset({ ...sbBase, ...sbtick(...ticked) }); run(); eq(label, ticked.map(k => STORE[`sigilbound_${k}`]), ticked.map(() => "1")); eq(label + " (no row)", rows().length, 0); };
sbstays("SB12 Glyphstep to Warding Matrix through Sigil of Anchoring and Sanctum Sigil", ["glyphstep", "sigil_of_anchoring", "sanctum_sigil", "warding_matrix"]);
sbstays("SB13 Threshold Seal to Fortress Sigil through Barrier Projection, Spirit Boundary and Glyph Warder", ["threshold_seal", "barrier_projection", "spirit_boundary", "glyph_warder", "fortress_sigil"]);
sbstays("SB14 Guardian's Mark to Guardian's Recall", ["guardians_mark", "warded_advance", "guardians_step", "shelter_the_vulnerable", "guardians_recall"]);
sbstays("SB15 Guardian's Mark to Binding Sanctum through Stabilization Glyph, Sanctum Sigil and Unbroken Will", ["guardians_mark", "stabilization_glyph", "sanctum_sigil", "unbroken_will", "binding_sanctum"]);
sbstays("SB16 Runesight to Aegis Absolute through Deflecting Ward, Null Field and Counterseal", ["runesight", "deflecting_ward", "null_field", "counterseal", "aegis_absolute"]);
reset({ ...sbBase, ...sbtick("warding_matrix") }); run();
eq("SB17 Warding Matrix without Sanctum Sigil is unticked as unmet", [STORE.sigilbound_warding_matrix, rows().length, rows().length ? gdetail(rows()[0]) : ""], ["0", 1, "4U"]);

/* ── G5. Soulmender: eighteen retired talents, seven survivors, a cadence flip and a tier move, on the real data ─────────────────── */
const sm = CDM.soulmender;
const SM_RETIRED = "corruption_wall,draw_out_the_taint,emergency_rite,full_purge,mass_restoration,mending_attunement,mending_overflow,purifying_presence,resonant_channel,restoration_without_end,soul_catch,soul_sovereign,soul_tether,stabilizing_touch,the_mending_holds,triage_read,veil_scar_mapping,wardens_grace";
check("SM0 Soulmender retires exactly the eighteen replaced talents", !!sm?.retired_talents && Object.keys(sm.retired_talents).sort().join() === SM_RETIRED, JSON.stringify(Object.keys(sm?.retired_talents || {}).sort()));
check("SM0b no retired key is live; the seven survivors and the new gates are", Object.keys(sm?.retired_talents || {}).every(k => !sm.talents[k]) && ["corruption_sense", "draw_back_from_the_edge", "purification_absolute", "read_the_wound", "restoration_surge", "strain_buffer", "the_body_remembers", "clean_closure", "steady_hands", "nerve_jolt"].every(k => sm.talents[k]));
check("SM0c Restoration Surge is a scene talent behind Clean Closure", sm.talents.restoration_surge?.usage_limit === "scene" && sm.talents.restoration_surge?.prerequisite === "clean_closure", JSON.stringify(sm.talents.restoration_surge));
check("SM0d The Body Remembers moved to Tier 5 as a 30 XP session capstone", sm.talents.the_body_remembers?.tier === 5 && sm.talents.the_body_remembers?.cost === 30 && sm.talents.the_body_remembers?.capstone === true && sm.talents.the_body_remembers?.usage_limit === "session", JSON.stringify(sm.talents.the_body_remembers));
const smBase = { char_creation_lock: "1", primary_career: "soulmender" };
const smtick = (...ks) => Object.fromEntries(ks.map(k => [`soulmender_${k}`, "1"]));
const smBoxes = (scene, session) => ({ ...Object.fromEntries(scene.map(k => [`used_scene_soulmender_${k}`, "1"])), ...Object.fromEntries(session.map(k => [`used_session_soulmender_${k}`, "1"])) });
const smBox = (k) => STORE[`used_scene_soulmender_${k}`] === "1" || STORE[`used_session_soulmender_${k}`] === "1";
const smRefund = (lr) => lr.reduce((a, r) => a + +(r.log_detail.match(/- (\d+) XP refunded/) || [])[1], 0);
/* Character A: the whole old tree through Tier 4 and one capstone. */
const SM_A = ["corruption_sense", "mending_attunement", "read_the_wound", "stabilizing_touch", "strain_buffer", "draw_out_the_taint", "mending_overflow", "resonant_channel", "soul_catch", "triage_read", "emergency_rite", "purifying_presence", "restoration_surge", "soul_tether", "veil_scar_mapping", "corruption_wall", "full_purge", "mass_restoration", "the_body_remembers", "wardens_grace", "draw_back_from_the_edge"];
const SM_A_STAY = ["corruption_sense", "read_the_wound", "strain_buffer"];
const SM_A_GONE = SM_A.filter(k => !SM_A_STAY.includes(k));
const smAScene = ["mending_attunement", "read_the_wound", "stabilizing_touch", "draw_out_the_taint", "mending_overflow", "resonant_channel", "triage_read", "emergency_rite", "soul_tether", "corruption_wall", "the_body_remembers"];
const smASession = ["soul_catch", "restoration_surge", "veil_scar_mapping", "full_purge", "mass_restoration", "wardens_grace", "draw_back_from_the_edge"];
reset({ ...smBase, ...smtick(...SM_A), ...smBoxes(smAScene, smASession) });
run();
eq("SM1 the eighteen are unticked", SM_A_GONE.map(k => STORE[`soulmender_${k}`]), SM_A_GONE.map(() => "0"));
eq("SM2 the three survivors stay ticked", SM_A_STAY.map(k => STORE[`soulmender_${k}`]), SM_A_STAY.map(() => "1"));
eq("SM3 every usage box of the removed is zeroed, in both cadences", SM_A_GONE.filter(smBox), []);
eq("SM3b Read the Wound keeps its scene box", STORE.used_scene_soulmender_read_the_wound, "1");
lr = rows();
eq("SM4 six rows: T1 R, T2 R, T3 U and R, T4 R, T5 U", lr.map(gdetail).sort(), ["1R", "2R", "3R", "3U", "4R", "5U"]);
const smUnmet = lr.filter(r => !r.log_detail.includes(TRANS["changelog_detail_retired-u"])).map(r => r.log_detail).join(" | ");
check("SM4b the unmet rows name the three kept talents", ["Restoration Surge", "The Body Remembers", "Draw Back From the Edge"].every(n => smUnmet.includes(n)), smUnmet);
/* The log reads each talent's CURRENT cost, so The Body Remembers (paid at 20 in Tier 4, now 30) is listed at 30: 275 here against a 265 XP change. */
eq("SM5 refunds total 275 XP", smRefund(lr), 275);
const afterSm = JSON.stringify(STORE), nSm = rows().length; run();
eq("SM6 idempotent", [JSON.stringify(STORE), rows().length], [afterSm, nSm]);
/* Character B: a chain to the other kept capstone, and Restoration Surge's session box under its new scene cadence. */
const SM_B = ["corruption_sense", "mending_attunement", "strain_buffer", "draw_out_the_taint", "resonant_channel", "restoration_surge", "veil_scar_mapping", "full_purge", "purification_absolute"];
const SM_B_STAY = ["corruption_sense", "strain_buffer"];
const SM_B_GONE = SM_B.filter(k => !SM_B_STAY.includes(k));
reset({ ...smBase, ...smtick(...SM_B), ...smBoxes(["mending_attunement", "draw_out_the_taint", "resonant_channel"], ["restoration_surge", "veil_scar_mapping", "full_purge", "purification_absolute"]) });
run();
eq("SM7 only Corruption Sense and Strain Buffer remain", [...SM_B_STAY, ...SM_B_GONE].map(k => STORE[`soulmender_${k}`]), [...SM_B_STAY.map(() => "1"), ...SM_B_GONE.map(() => "0")]);
eq("SM8 all seven boxes are zeroed, including Restoration Surge's old session box", SM_B_GONE.filter(smBox), []);
lr = rows();
eq("SM9 six rows: T1 R, T2 R, T3 U and R, T4 R, T5 U", lr.map(gdetail).sort(), ["1R", "2R", "3R", "3U", "4R", "5U"]);
eq("SM10 refunds total 105 XP", smRefund(lr), 105);
/* A kept talent whose old prerequisite is retired falls with it. */
reset({ ...smBase, ...smtick("resonant_channel", "restoration_surge") }); run();
eq("SM11 Restoration Surge falls with only a retired Resonant Channel beneath it", [STORE.soulmender_restoration_surge, STORE.soulmender_resonant_channel], ["0", "0"]);
/* The new chains are legal. */
const smstays = (label, ticked) => { reset({ ...smBase, ...smtick(...ticked) }); run(); eq(label, ticked.map(k => STORE[`soulmender_${k}`]), ticked.map(() => "1")); eq(label + " (no row)", rows().length, 0); };
smstays("SM12 Steady Hands to Living Renewal through Clean Closure, Restoration Surge and Restorative Buffer", ["steady_hands", "clean_closure", "restoration_surge", "restorative_buffer", "living_renewal"]);
smstays("SM13 Nerve Jolt to Cascade Failure through Motor Disruption, Pain Interruption and System Shock", ["nerve_jolt", "motor_disruption", "pain_interruption", "system_shock", "cascade_failure"]);
smstays("SM14 Corruption Sense to Purification Absolute through Guided Purification, Contain the Taint and Deep Extraction", ["corruption_sense", "guided_purification", "contain_the_taint", "deep_extraction", "purification_absolute"]);
smstays("SM15 Read the Wound to Draw Back From the Edge through Triage Step, Functional Recovery and Emergency Intervention", ["read_the_wound", "triage_step", "functional_recovery", "emergency_intervention", "draw_back_from_the_edge"]);
smstays("SM16 Steady Hands to The Body Remembers through Keep Breathing, Functional Recovery and Adaptive Recovery", ["steady_hands", "keep_breathing", "functional_recovery", "adaptive_recovery", "the_body_remembers"]);
smstays("SM17b the other branch of the same gate: Keep Breathing through Read the Wound alone", ["read_the_wound", "keep_breathing"]);
smstays("SM17 either named talent satisfies an OR gate: Emergency Intervention through Restoration Surge alone", ["steady_hands", "clean_closure", "restoration_surge", "emergency_intervention"]);
reset({ ...smBase, ...smtick("the_body_remembers") }); run();
eq("SM18 The Body Remembers without its new Tier 4 talents is unticked as unmet", [STORE.soulmender_the_body_remembers, rows().length, rows().length ? gdetail(rows()[0]) : ""], ["0", 1, "5U"]);

/* ── N. Net XP row: one closing row states the real change, because the per-tier refunds read CURRENT costs ── */
const netLabel = () => TRANS["changelog_detail_net_xp-u"];
const isNet = (r) => (r.log_detail || "").startsWith(netLabel() + ":");
const netRows = () => rows().filter(isNet);
reset({ ...smBase, primary_career_xp_spent: "275", ...smtick(...SM_A) }); run();
eq("N1 Character A: the stored 275 against the 10 that remains", netRows().map(r => r.log_detail), [`${netLabel()}: 275 -> 10 (-265)`]);
eq("N2 it is one extra row beside the six tier rows, By Sheet, area career", [rows().length, netRows()[0]?.log_by, netRows()[0]?.log_area], [7, TRANS["changelog_by_sheet-u"], "Career"]);
eq("N3 the tier rows still carry the 275 of refunds at current cost", smRefund(rows().filter(r => !isNet(r))), 275);
const afterN = JSON.stringify(STORE), nN = rows().length; run();
eq("N4 idempotent: a second run adds no row", [JSON.stringify(STORE), rows().length], [afterN, nN]);
reset({ ...smBase, primary_career_xp_spent: "110", ...smtick(...SM_B) }); run();
eq("N5 Character B: 110 -> 5, and here the rows agree (105)", [netRows().map(r => r.log_detail), smRefund(rows().filter(r => !isNet(r)))], [[`${netLabel()}: 110 -> 5 (-105)`], 105]);
reset({ ...smBase, ...smtick(...SM_A) }); run();
eq("N6 no stored total: no net row, the tier rows are unchanged", [netRows().length, rows().length], [0, 6]);
reset({ ...smBase, primary_career_xp_spent: "10", ...smtick(...SM_A) }); run();
eq("N7 a stored total already equal to the result: no net row", netRows().length, 0);
reset({ char_creation_lock: "1", primary_career: "combat_medic", "repeating_secondarycareer_-n1_secondary_career": "soulmender", "repeating_secondarycareer_-n1_secondary_career_xp_spent": "35", ...smtick("corruption_sense", "mending_attunement", "restoration_surge") }); run();
eq("N8 a secondary career reads its own row: 35 -> 5 with no -5 base", netRows().map(r => r.log_detail), [`${netLabel()}: 35 -> 5 (-30)`]);
reset({ char_creation_lock: "1", primary_career: "combat_medic", primary_career_xp_spent: "99", ...smtick("corruption_sense", "mending_attunement") }); run();
eq("N9 a career that is neither primary nor secondary has no stored total to compare: no net row", netRows().length, 0);
reset({ ...smBase, primary_career_xp_spent: "5", ...smtick("corruption_sense", "mending_attunement") }); run();
eq("N10 a small drop reads with its sign", netRows().map(r => r.log_detail), [`${netLabel()}: 5 -> 0 (-5)`]);

/* ── G6. Stormweaver: twenty-two retired, three survivors, a kept talent that changes gate and cadence, and four Channels that share one use ── */
const sw = CDM.stormweaver;
const SW_RETIRED = "arc_feedback,arc_flare,burn_current,burnline_pressure,dig_in_the_storm,flashfire_assault,flashstep,hold_the_current,scorchmark,shockstep_conduit,singularity_discharge,stormbreak,stormcallers_edge,stormpulse_drive,surge_engine,tinder_spark,total_elemental_collapse,veil_backlash,veilcore_meltdown,veilstorm_mantle,volcanic_path,voltaic_reflex";
const SW_CHANNELS = ["air_channel", "earth_channel", "fire_channel", "water_channel"];
check("SW0 Stormweaver retires exactly the twenty-two replaced talents", !!sw?.retired_talents && Object.keys(sw.retired_talents).sort().join() === SW_RETIRED, JSON.stringify(Object.keys(sw?.retired_talents || {}).sort()));
check("SW0b no retired key is live; the three survivors and the new gates are", Object.keys(sw?.retired_talents || {}).every(k => !sw?.talents?.[k]) && ["strain_buffer", "killzone_instinct", "eye_of_the_storm", ...SW_CHANNELS, "unyielding_stance", "effortless_channel"].every(k => sw?.talents?.[k]) && Object.keys(sw?.talents || {}).length === 25);
check("SW0c Killzone Instinct now needs Unyielding Stance, is a scene talent and no longer counts a Tier 2 pool", sw?.talents?.killzone_instinct?.prerequisite === "unyielding_stance" && sw.talents.killzone_instinct?.usage_limit === "scene" && !sw.talents.killzone_instinct?.prerequisiteAny, JSON.stringify(sw?.talents?.killzone_instinct));
check("SW0d Eye of the Storm now needs Effortless Channel alone", sw?.talents?.eye_of_the_storm?.prerequisite === "effortless_channel" && sw.talents.eye_of_the_storm?.capstone === true && sw.talents.eye_of_the_storm?.usage_limit === "session", JSON.stringify(sw?.talents?.eye_of_the_storm));
check("SW0e the four Channels, and only they, share the 'channels' use group", SW_CHANNELS.every(k => sw?.talents?.[k]?.usage_group === "channels" && sw.talents[k]?.usage_limit === "scene") && Object.keys(sw?.talents || {}).filter(k => sw.talents[k].usage_group).length === 4);
check("SW0f the five Tier 2 talents take any one of the four Channels (an OR list; Strain Buffer is Tier 1 too, so a tier count would be wrong)", ["attuned_aim", "elemental_reprisal", "instinctive_guard", "steady_channel", "unyielding_stance"].every(k => JSON.stringify([...(sw.talents[k]?.prerequisite || [])].sort()) === JSON.stringify([...SW_CHANNELS].sort()) && !sw.talents[k]?.prerequisiteAny));
const swBase = { char_creation_lock: "1", primary_career: "stormweaver" };
const swtick = (...ks) => Object.fromEntries(ks.map(k => [`stormweaver_${k}`, "1"]));
const swBoxes = (scene, session) => ({ ...Object.fromEntries(scene.map(k => [`used_scene_stormweaver_${k}`, "1"])), ...Object.fromEntries(session.map(k => [`used_session_stormweaver_${k}`, "1"])) });
const swBox = (k) => STORE[`used_scene_stormweaver_${k}`] === "1" || STORE[`used_session_stormweaver_${k}`] === "1";
const swTier = () => rows().filter(r => !isNet(r));
const swRefund = () => swTier().reduce((a, r) => a + +(r.log_detail.match(/- (\d+) XP refunded/) || [])[1], 0);
/* Character A as built in the sandbox: all of Tiers 1 to 4, Veilcore Meltdown as the one capstone, every box used except Flashfire Assault's session box. */
const SW_A = ["flashstep", "hold_the_current", "strain_buffer", "tinder_spark", "veil_backlash", "arc_feedback", "dig_in_the_storm", "scorchmark", "stormpulse_drive", "voltaic_reflex", "burnline_pressure", "killzone_instinct", "shockstep_conduit", "stormcallers_edge", "volcanic_path", "arc_flare", "burn_current", "flashfire_assault", "surge_engine", "veilstorm_mantle", "veilcore_meltdown"];
const SW_A_GONE = SW_A.filter(k => k !== "strain_buffer");
const swAScene = ["flashstep", "hold_the_current", "veil_backlash", "arc_feedback", "dig_in_the_storm", "scorchmark", "stormpulse_drive", "burnline_pressure", "stormcallers_edge", "arc_flare", "burn_current", "veilstorm_mantle"];
const swASession = ["tinder_spark", "voltaic_reflex", "shockstep_conduit", "volcanic_path", "surge_engine", "veilcore_meltdown"];
reset({ ...swBase, primary_career_xp_spent: "275", ...swtick(...SW_A), ...swBoxes(swAScene, swASession) });
run();
eq("SW1 the twenty are unticked", SW_A_GONE.map(k => STORE[`stormweaver_${k}`]), SW_A_GONE.map(() => "0"));
eq("SW2 only Strain Buffer stays ticked", STORE.stormweaver_strain_buffer, "1");
eq("SW3 every usage box of the removed is zeroed, in both cadences", SW_A_GONE.filter(swBox), []);
eq("SW3b Flashfire Assault's unused session box stays unused", STORE.used_session_stormweaver_flashfire_assault || "0", "0");
eq("SW4 six tier rows: T1 R, T2 R, T3 U and R, T4 R, T5 R", swTier().map(gdetail).sort(), ["1R", "2R", "3R", "3U", "4R", "5R"]);
check("SW4b the one unmet row is Killzone Instinct", /Killzone Instinct/.test(swTier().find(r => gdetail(r) === "3U")?.log_detail || "") && /Veilcore Meltdown/.test(swTier().find(r => gdetail(r) === "5R")?.log_detail || ""), JSON.stringify(swTier().map(r => r.log_detail)));
eq("SW5 refunds total 275 XP, which is the real change because no kept talent changed cost", swRefund(), 275);
eq("SW5b the net row reads 275 -> 0 (-275)", netRows().map(r => r.log_detail), [`${netLabel()}: 275 -> 0 (-275)`]);
const afterSw = JSON.stringify(STORE), nSw = rows().length; run();
eq("SW6 idempotent", [JSON.stringify(STORE), rows().length], [afterSw, nSw]);
/* Character B as built: the chain to Eye of the Storm, Killzone Instinct beside it. */
const SW_B = ["veil_backlash", "strain_buffer", "tinder_spark", "arc_feedback", "scorchmark", "killzone_instinct", "stormcallers_edge", "veilstorm_mantle", "arc_flare", "eye_of_the_storm"];
const SW_B_GONE = SW_B.filter(k => k !== "strain_buffer");
reset({ ...swBase, primary_career_xp_spent: "130", ...swtick(...SW_B), ...swBoxes(["arc_feedback", "arc_flare", "scorchmark", "stormcallers_edge", "veil_backlash", "veilstorm_mantle"], ["eye_of_the_storm", "tinder_spark"]) });
run();
eq("SW7 only Strain Buffer remains", [STORE.stormweaver_strain_buffer, ...SW_B_GONE.map(k => STORE[`stormweaver_${k}`])], ["1", ...SW_B_GONE.map(() => "0")]);
eq("SW8 all eight boxes are zeroed, including Eye of the Storm's session box", SW_B_GONE.filter(swBox), []);
eq("SW9 six tier rows: T1 R, T2 R, T3 U and R, T4 R, T5 U", swTier().map(gdetail).sort(), ["1R", "2R", "3R", "3U", "4R", "5U"]);
check("SW9b Eye of the Storm is the unmet T5 row, not a retired one", /Eye of the Storm/.test(swTier().find(r => gdetail(r) === "5U")?.log_detail || ""), JSON.stringify(swTier().map(r => r.log_detail)));
eq("SW10 refunds total 130 XP and the net row agrees", [swRefund(), netRows().map(r => r.log_detail)], [130, [`${netLabel()}: 130 -> 0 (-130)`]]);
/* Killzone Instinct alone: it used to need any Tier 2 talent and now needs Unyielding Stance. */
reset({ ...swBase, ...swtick("killzone_instinct") }); run();
eq("SW11 Killzone Instinct without Unyielding Stance is unticked as unmet", [STORE.stormweaver_killzone_instinct, rows().length, rows().length ? gdetail(rows()[0]) : ""], ["0", 1, "3U"]);
/* The new tree is legal. */
const swstays = (label, ticked) => { reset({ ...swBase, ...swtick(...ticked) }); run(); eq(label, ticked.map(k => STORE[`stormweaver_${k}`]), ticked.map(() => "1")); eq(label + " (no row)", rows().length, 0); };
swstays("SW12 Unyielding Stance to Shelter of the Elements through Killzone Instinct and Elemental Aegis", ["air_channel", "unyielding_stance", "killzone_instinct", "elemental_aegis", "shelter_of_the_elements"]);
swstays("SW13 Elemental Reprisal to Primal Ruin through Conduit Step and Elemental Eruption", ["fire_channel", "elemental_reprisal", "conduit_step", "elemental_eruption", "primal_ruin"]);
swstays("SW14 Steady Channel to Eye of the Storm through Measured Release and Effortless Channel", ["earth_channel", "steady_channel", "measured_release", "effortless_channel", "eye_of_the_storm"]);
swstays("SW15 Instinctive Guard to Unstoppable Advance through Flow of Battle and Woven Assault", ["water_channel", "instinctive_guard", "flow_of_battle", "woven_assault", "unstoppable_advance"]);
swstays("SW16 Attuned Aim to Unbound Power through Forked Casting and Elemental Divide", ["air_channel", "attuned_aim", "forked_casting", "elemental_divide", "unbound_power"]);
SW_CHANNELS.forEach((c, i) => swstays(`SW17${"abcd"[i]} any single Channel satisfies the Tier 2 gate: ${c} to Attuned Aim`, [c, "attuned_aim"]));
reset({ ...swBase, ...swtick("attuned_aim") }); run();
eq("SW18 Attuned Aim with no Channel is unticked as unmet", [STORE.stormweaver_attuned_aim, rows().length, rows().length ? gdetail(rows()[0]) : ""], ["0", 1, "2U"]);
reset({ ...swBase, ...swtick("air_channel", "attuned_aim", "forked_casting") }); run();
eq("SW19 a chain keeps standing while a Channel stands beneath it", [STORE.stormweaver_attuned_aim, STORE.stormweaver_forked_casting, rows().length], ["1", "1", 0]);
reset({ ...swBase, ...swtick("forked_casting") }); run();
eq("SW20 Forked Casting without Attuned Aim is unticked as unmet", [STORE.stormweaver_forked_casting, rows().length ? gdetail(rows()[0]) : ""], ["0", "3U"]);

/* ── G7. Veil Dancer: fourteen retired, eight survivors with a new gate, one that moves tier up and one down, and a kept talent that gains a use ── */
const vd = CDM.veil_dancer;
const VD_RETIRED = "borrowed_step,break_the_rhythm,claim_the_space,gravity_hold,grounded_form,latch_the_moment,shear_and_slip,stonefall_stance,the_veil_will_not_let_you_fall,the_world_says_no,turn_the_rush,veil_economy,veilstep,you_dont_leave_me";
check("VD0 Veil Dancer retires exactly the fourteen replaced talents", !!vd?.retired_talents && Object.keys(vd.retired_talents).sort().join() === VD_RETIRED, JSON.stringify(Object.keys(vd?.retired_talents || {}).sort()));
check("VD0b no retired key is live, and the new tree has twenty-five talents", Object.keys(vd?.retired_talents || {}).every(k => !vd?.talents?.[k]) && Object.keys(vd?.talents || {}).length === 25);
check("VD0c Slip Inside the Strike is now Tier 2 at 10 XP behind Reading the Weight; Impossible Footing is Tier 3 at 15 XP behind Soft Landing",
  vd?.talents?.slip_inside_the_strike?.tier === 2 && vd.talents.slip_inside_the_strike.cost === 10 && vd.talents.slip_inside_the_strike.prerequisite === "reading_the_weight"
  && vd?.talents?.impossible_footing?.tier === 3 && vd.talents.impossible_footing.cost === 15 && vd.talents.impossible_footing.prerequisite === "soft_landing", JSON.stringify([vd?.talents?.slip_inside_the_strike, vd?.talents?.impossible_footing]));
check("VD0d Reading the Weight is no longer passive: a Free Action with 1 Strain, once per scene", vd?.talents?.reading_the_weight?.type?.economy === "free_action" && vd.talents.reading_the_weight.strain === "1" && vd.talents.reading_the_weight.usage_limit === "scene", JSON.stringify(vd?.talents?.reading_the_weight));
check("VD0e Feather Step and Passing Strike are the two counter talents", Object.keys(vd?.talents || {}).filter(k => vd.talents[k].usage_tracker === "counter").sort().join() === "feather_step,passing_strike");
check("VD0f exactly one capstone tier of five 2d6 session talents", Object.keys(vd?.talents || {}).filter(k => vd.talents[k].capstone).length === 5 && Object.keys(vd.talents).filter(k => vd.talents[k].capstone).every(k => vd.talents[k].strain === "2d6" && vd.talents[k].usage_limit === "session"));
const vdBase = { char_creation_lock: "1", primary_career: "veil_dancer" };
const vdtick = (...ks) => Object.fromEntries(ks.map(k => [`veil_dancer_${k}`, "1"]));
const vdBox = (k) => STORE[`used_scene_veil_dancer_${k}`] === "1" || STORE[`used_session_veil_dancer_${k}`] === "1";
const vdTier = () => rows().filter(r => !isNet(r));
const vdRefund = () => vdTier().reduce((a, r) => a + +(r.log_detail.match(/- (\d+) XP refunded/) || [])[1], 0);
/* Character A as built in the sandbox (primary): all of Tiers 1 to 4 and Zero-Point Mastery. Every scene box is used, and so is the session box. */
const VD_A = ["grounded_form", "reading_the_weight", "slip_inside_the_strike", "strain_buffer", "veilstep", "borrowed_step", "gravity_hold", "latch_the_moment", "shear_and_slip", "veil_economy", "break_the_rhythm", "claim_the_space", "stonefall_stance", "turn_the_rush", "you_dont_leave_me", "borrowed_horizon", "impossible_footing", "the_world_says_no", "unbound_dance", "veilbreaker_palm", "zero_point_mastery"];
const VD_KEPT = ["reading_the_weight", "slip_inside_the_strike", "strain_buffer"];
const VD_A_GONE = VD_A.filter(k => !VD_KEPT.includes(k));
const vdAScene = ["borrowed_horizon", "borrowed_step", "break_the_rhythm", "claim_the_space", "gravity_hold", "grounded_form", "impossible_footing", "latch_the_moment", "shear_and_slip", "slip_inside_the_strike", "stonefall_stance", "the_world_says_no", "turn_the_rush", "unbound_dance", "veil_economy", "veilbreaker_palm", "veilstep"];
reset({ ...vdBase, primary_career_xp_spent: "275", ...vdtick(...VD_A), ...Object.fromEntries(vdAScene.map(k => [`used_scene_veil_dancer_${k}`, "1"])), used_session_veil_dancer_zero_point_mastery: "1" });
run();
eq("VD1 the eighteen are unticked", VD_A_GONE.map(k => STORE[`veil_dancer_${k}`]), VD_A_GONE.map(() => "0"));
eq("VD2 the three survivors stay ticked", VD_KEPT.map(k => STORE[`veil_dancer_${k}`]), VD_KEPT.map(() => "1"));
eq("VD3 every usage box of the removed is zeroed, in both cadences", VD_A_GONE.filter(vdBox), []);
eq("VD3b Slip Inside the Strike is kept, so its used box stays used", STORE.used_scene_veil_dancer_slip_inside_the_strike, "1");
eq("VD4 seven tier rows: T1 R, T2 R, T3 R and U, T4 R and U, T5 U", vdTier().map(gdetail).sort(), ["1R", "2R", "3R", "3U", "4R", "4U", "5U"]);
check("VD4b the unmet rows are Impossible Footing (T3), the three T4 survivors, and Zero-Point Mastery (T5)",
  /Impossible Footing/.test(vdTier().find(r => gdetail(r) === "3U")?.log_detail || "") && ["Borrowed Horizon", "Unbound Dance", "Veilbreaker Palm"].every(n => (vdTier().find(r => gdetail(r) === "4U")?.log_detail || "").includes(n)) && /Zero-Point Mastery/.test(vdTier().find(r => gdetail(r) === "5U")?.log_detail || ""), JSON.stringify(vdTier().map(r => r.log_detail)));
eq("VD5 refunds total 260 XP: Impossible Footing's 5 less and Slip Inside the Strike's 5 more cancel", vdRefund(), 260);
eq("VD5b the net row reads 275 -> 15 (-260), the primary career starting at -5", netRows().map(r => r.log_detail), [`${netLabel()}: 275 -> 15 (-260)`]);
const afterVd = JSON.stringify(STORE), nVd = rows().length; run();
eq("VD6 idempotent", [JSON.stringify(STORE), rows().length], [afterVd, nVd]);
/* Zero-Point Mastery's new gate is Borrowed Horizon, which is itself refunded: both must go whichever is visited first. */
reset({ ...vdBase, ...vdtick("impossible_footing", "borrowed_horizon", "zero_point_mastery") }); run();
eq("VD7 a chain whose middle is refunded takes the capstone with it", [STORE.veil_dancer_impossible_footing, STORE.veil_dancer_borrowed_horizon, STORE.veil_dancer_zero_point_mastery], ["0", "0", "0"]);
/* Character B (secondary career): the retired talents only, the survivors rising in cost. */
const VD_B = ["reading_the_weight", "slip_inside_the_strike", "strain_buffer", "veil_economy", "you_dont_leave_me"];
reset({ char_creation_lock: "1", primary_career: "zz_none", "repeating_secondarycareer_-v1_secondary_career": "veil_dancer", "repeating_secondarycareer_-v1_secondary_career_xp_spent": "40", ...vdtick(...VD_B), used_scene_veil_dancer_veil_economy: "1", used_scene_veil_dancer_slip_inside_the_strike: "1" });
run();
eq("VD8 only the two retired talents are unticked", VD_B.map(k => STORE[`veil_dancer_${k}`]), ["1", "1", "1", "0", "0"]);
eq("VD9 two tier rows, T2 R and T3 R, 25 XP in all", [vdTier().map(gdetail).sort(), vdRefund()], [["2R", "3R"], 25]);
eq("VD10 the net row reads 40 -> 20 (-20): the 5 that Slip Inside the Strike now costs is not in any refund row", netRows().map(r => r.log_detail), [`${netLabel()}: 40 -> 20 (-20)`]);
eq("VD11 the retired talent's used box is cleared, the kept one's is not", [vdBox("veil_economy"), STORE.used_scene_veil_dancer_slip_inside_the_strike], [false, "1"]);
/* Slip Inside the Strike without Reading the Weight: the gate it gained on moving to Tier 2. */
reset({ ...vdBase, ...vdtick("slip_inside_the_strike") }); run();
eq("VD12 Slip Inside the Strike alone is unticked as unmet at Tier 2", [STORE.veil_dancer_slip_inside_the_strike, rows().length ? gdetail(rows()[0]) : ""], ["0", "2U"]);
/* Nothing to refund: the pass stays silent. */
reset({ ...vdBase, ...vdtick("reading_the_weight", "slip_inside_the_strike", "strain_buffer") }); run();
eq("VD13 a legal set is untouched and writes no row", [VD_KEPT.map(k => STORE[`veil_dancer_${k}`]), rows().length], [["1", "1", "1"], 0]);
/* Zero-Point Mastery used to need Impossible Footing and now needs Borrowed Horizon: Impossible Footing beneath it is not enough. */
reset({ ...vdBase, ...vdtick("feather_step", "soft_landing", "impossible_footing", "zero_point_mastery") }); run();
eq("VD13b Zero-Point Mastery with Impossible Footing but no Borrowed Horizon is unticked as unmet at Tier 5", [STORE.veil_dancer_impossible_footing, STORE.veil_dancer_zero_point_mastery, rows().length ? gdetail(rows()[0]) : ""], ["1", "0", "5U"]);
/* The new tree is legal. */
const vdstays = (label, ticked) => { reset({ ...vdBase, ...vdtick(...ticked) }); run(); eq(label, ticked.map(k => STORE[`veil_dancer_${k}`]), ticked.map(() => "1")); eq(label + " (no row)", rows().length, 0); };
vdstays("VD14 Feather Step to Zero-Point Mastery through Soft Landing, Impossible Footing and Borrowed Horizon", ["feather_step", "soft_landing", "impossible_footing", "borrowed_horizon", "zero_point_mastery"]);
vdstays("VD15 Tempered Form to Seven Shadows Strike through Turning Blow, Weight Spike and Veilbreaker Palm", ["tempered_form", "turning_blow", "weight_spike", "veilbreaker_palm", "seven_shadows_strike"]);
vdstays("VD16 Feather Step to Heaven-Shattering Sequence through Swift Entry, Passing Strike and Unbound Dance", ["feather_step", "swift_entry", "passing_strike", "unbound_dance", "heaven_shattering_sequence"]);
vdstays("VD17 Rooted Balance to Falling Star Impact through Borrowed Mass, Redirecting Throw and Earthshaking Step", ["rooted_balance", "borrowed_mass", "redirecting_throw", "earthshaking_step", "falling_star_impact"]);
vdstays("VD18 Reading the Weight to Stillness Between Heartbeats through Slip, Flowing Defense and Borrowed Momentum", ["reading_the_weight", "slip_inside_the_strike", "flowing_defense", "borrowed_momentum", "stillness_between_heartbeats"]);
vdstays("VD19 either of the two Tier 1 talents opens Borrowed Mass, Swift Entry and Turning Blow", ["tempered_form", "borrowed_mass", "swift_entry", "turning_blow"]);

/* ── G8. Arcane Gunslinger: thirteen retired, seven survivors that all gain a gate nobody could own, five new Tier 4 capstones ── */
const ag = CDM.arcane_gunslinger;
const AG_RETIRED = "arcane_cartridge,blackout_salvo,bound_reload,close_orbit,corner_cut,deadmark_beacon,overcharged_cartridge,phase_pin,rangefold_nudge,severing_round,short_fold,spell_conduit_round,spellmark";
check("AG0 Arcane Gunslinger retires exactly the thirteen replaced talents", !!ag?.retired_talents && Object.keys(ag.retired_talents).sort().join() === AG_RETIRED, JSON.stringify(Object.keys(ag?.retired_talents || {}).sort()));
check("AG0b no retired key is live, and the new tree has twenty talents in four tiers", Object.keys(ag?.retired_talents || {}).every(k => !ag?.talents?.[k]) && Object.keys(ag?.talents || {}).length === 20 && Math.max(...Object.values(ag.talents).map(t => t.tier)) === 4);
check("AG0c five capstones, all Tier 4 at 40 XP; Anchor Shot follows the file (4 Strain, once per scene, behind Binding Mark) and the other four are once per session",
  Object.keys(ag?.talents || {}).filter(k => ag.talents[k].capstone).sort().join() === "anchor_shot,crossfire_sequence,exposing_mark,impossible_angle,wardbreaker_round"
  && Object.values(ag.talents).filter(t => t.capstone).every(t => t.tier === 4 && t.cost === 40 && t.strain === "4")
  && ag.talents.anchor_shot.usage_limit === "scene" && ag.talents.anchor_shot.prerequisite === "binding_mark"
  && ["crossfire_sequence", "exposing_mark", "impossible_angle", "wardbreaker_round"].every(k => ag.talents[k].usage_limit === "session"), JSON.stringify(ag?.talents?.anchor_shot));
check("AG0d the six counter talents are Distance Fold, Sighting Mark, Veil Round, Cover Bend, Disruptive Round and Ward-Piercing Round",
  Object.keys(ag?.talents || {}).filter(k => ag.talents[k].usage_tracker === "counter").sort().join() === "cover_bend,disruptive_round,distance_fold,sighting_mark,veil_round,ward_piercing_round");
check("AG0e the gates: Chain Shot needs Disruptive Round alone, and Flicker Ward, Rangefold Step, Overcharged Round and Impossible Angle each take an OR pair",
  ag?.talents?.chain_shot?.prerequisite === "disruptive_round"
  && [["flicker_ward", "close_quarters_attunement,sighting_mark"], ["rangefold_step", "distance_fold,focus_reload"], ["overcharged_round", "disruptive_round,ward_piercing_round"], ["impossible_angle", "break_contact,distant_curve"]]
    .every(([k, v]) => [].concat(ag?.talents?.[k]?.prerequisite || []).slice().sort().join() === v), JSON.stringify(ag?.talents?.chain_shot));
check("AG0f no composite Strain and no tier-count or AND gate on this career", Object.values(ag?.talents || {}).every(t => /^\d*$/.test(t.strain) && !t.prerequisiteAny && !t.prerequisiteAll));
const agBase = { char_creation_lock: "1", primary_career: "stormweaver", stormweaver_air_channel: "1", stormweaver_earth_channel: "1", used_scene_stormweaver_air_channel: "1", used_scene_stormweaver_earth_channel: "1" };
const agSec = (xp) => ({ "repeating_secondarycareer_-a1_secondary_career": "arcane_gunslinger", "repeating_secondarycareer_-a1_secondary_career_xp_spent": String(xp) });
const agtick = (...ks) => Object.fromEntries(ks.map(k => [`arcane_gunslinger_${k}`, "1"]));
const agBox = (k) => STORE[`used_scene_arcane_gunslinger_${k}`] === "1" || STORE[`used_session_arcane_gunslinger_${k}`] === "1";
const agTier = () => rows().filter(r => !isNet(r));
const agRefund = () => agTier().reduce((a, r) => a + +(r.log_detail.match(/- (\d+) XP refunded/) || [])[1], 0);
const agStorm = () => ["stormweaver_air_channel", "stormweaver_earth_channel", "used_scene_stormweaver_air_channel", "used_scene_stormweaver_earth_channel"].map(k => STORE[k]);
/* Character A as built in the sandbox (secondary career): all of Tiers 1 to 3 and Anchor Shot. Seven scene boxes, the session box and a Disruptive Round counter of 3 are set. */
const AG_A = ["arcane_cartridge", "bound_reload", "close_orbit", "rangefold_nudge", "spellmark", "corner_cut", "disruptive_round", "flicker_ward", "rangefold_step", "ward_piercing_round", "break_contact", "chain_shot", "overcharged_cartridge", "phase_pin", "short_fold", "anchor_shot"];
const agAScene = ["bound_reload", "break_contact", "chain_shot", "disruptive_round", "flicker_ward", "rangefold_step", "short_fold"];
reset({ ...agBase, ...agSec(340), ...agtick(...AG_A), ...Object.fromEntries(agAScene.map(k => [`used_scene_arcane_gunslinger_${k}`, "1"])), used_session_arcane_gunslinger_anchor_shot: "1", used_scene_arcane_gunslinger_disruptive_round_uses: "3" });
run();
eq("AG1 all sixteen are unticked: no survivor can keep a tick, because every survivor's gate is a retired or an unowned talent", AG_A.map(k => STORE[`arcane_gunslinger_${k}`]), AG_A.map(() => "0"));
eq("AG2 every usage box is zeroed in both cadences, and so is the Disruptive Round counter", [AG_A.filter(agBox), STORE.used_scene_arcane_gunslinger_disruptive_round_uses], [[], "0"]);
eq("AG3 six tier rows: T1 R, T2 R and U, T3 R and U, T4 U", agTier().map(gdetail).sort(), ["1R", "2R", "2U", "3R", "3U", "4U"]);
check("AG3b Corner Cut is the lone T2 retired row, Break Contact and Chain Shot are the T3 unmet rows, and Anchor Shot is the T4 unmet row",
  /Corner Cut/.test(agTier().find(r => gdetail(r) === "2R")?.log_detail || "")
  && ["Break Contact", "Chain Shot"].every(n => (agTier().find(r => gdetail(r) === "3U")?.log_detail || "").includes(n))
  && /Anchor Shot/.test(agTier().find(r => gdetail(r) === "4U")?.log_detail || ""), JSON.stringify(agTier().map(r => r.log_detail)));
eq("AG4 refunds total 340 XP: 50 + 20 + 80 + 90 + 60 + 40", agRefund(), 340);
eq("AG4b the net row reads 340 -> 0 (-340)", netRows().map(r => r.log_detail), [`${netLabel()}: 340 -> 0 (-340)`]);
eq("AG5 the primary Stormweaver ticks and used boxes are untouched", agStorm(), ["1", "1", "1", "1"]);
const afterAg = JSON.stringify(STORE), nAg = rows().length; run();
eq("AG6 idempotent", [JSON.stringify(STORE), rows().length], [afterAg, nAg]);
/* Character B (secondary career): a retired capstone, which Character A cannot hold alongside Anchor Shot. */
const AG_B = ["rangefold_nudge", "rangefold_step", "short_fold", "spell_conduit_round"];
reset({ ...agBase, ...agSec(100), ...agtick(...AG_B), used_scene_arcane_gunslinger_rangefold_step: "1", used_scene_arcane_gunslinger_short_fold: "1", used_session_arcane_gunslinger_spell_conduit_round: "1" });
run();
eq("AG7 all four are unticked and their boxes cleared", [AG_B.map(k => STORE[`arcane_gunslinger_${k}`]), AG_B.filter(agBox)], [["0", "0", "0", "0"], []]);
eq("AG8 four tier rows, T1 R, T2 U, T3 R and T4 R, 100 XP in all", [agTier().map(gdetail).sort(), agRefund()], [["1R", "2U", "3R", "4R"], 100]);
eq("AG8b the net row reads 100 -> 0 (-100)", netRows().map(r => r.log_detail), [`${netLabel()}: 100 -> 0 (-100)`]);
check("AG8c Spell Conduit Round is the retired Tier 4 row", /Spell Conduit Round/.test(agTier().find(r => gdetail(r) === "4R")?.log_detail || ""), JSON.stringify(agTier().map(r => r.log_detail)));
eq("AG8d the Stormweaver ticks and boxes are untouched", agStorm(), ["1", "1", "1", "1"]);
/* Gates the old tree did not have. */
reset({ ...agBase, ...agSec(0), ...agtick("break_contact") }); run();
eq("AG9 Break Contact without Rangefold Step is unticked as unmet at Tier 3", [STORE.arcane_gunslinger_break_contact, rows().length ? gdetail(rows()[0]) : ""], ["0", "3U"]);
reset({ ...agBase, ...agSec(0), ...agtick("veil_round", "ward_piercing_round", "chain_shot") }); run();
eq("AG10 Chain Shot with only Ward-Piercing Round beneath it is unticked as unmet: the OR pair is gone", [STORE.arcane_gunslinger_veil_round, STORE.arcane_gunslinger_ward_piercing_round, STORE.arcane_gunslinger_chain_shot, agTier().map(gdetail)], ["1", "1", "0", ["3U"]]);
reset({ ...agBase, ...agSec(0), ...agtick("cover_bend") }); run();
eq("AG11 Cover Bend without Distance Fold is unticked as unmet at Tier 2", [STORE.arcane_gunslinger_cover_bend, rows().length ? gdetail(rows()[0]) : ""], ["0", "2U"]);
/* A retired gate cannot satisfy a new one: Anchor Shot needs Binding Mark now, not Phase Pin. */
reset({ ...agBase, ...agSec(0), ...agtick("veil_round", "ward_piercing_round", "phase_pin", "anchor_shot") }); run();
eq("AG12 Anchor Shot with Phase Pin but no Binding Mark is unticked as unmet at Tier 4, and Phase Pin is refunded as retired", [STORE.arcane_gunslinger_phase_pin, STORE.arcane_gunslinger_anchor_shot, agTier().map(gdetail).sort()], ["0", "0", ["3R", "4U"]]);
/* Nothing to refund: the pass stays silent. */
reset({ ...agBase, ...agSec(0), ...agtick("veil_round", "disruptive_round") }); run();
eq("AG13 a legal pair is untouched and writes no row", [STORE.arcane_gunslinger_veil_round, STORE.arcane_gunslinger_disruptive_round, rows().length], ["1", "1", 0]);
/* The new tree is legal. */
const agstays = (label, ticked, extra) => { reset({ ...agBase, ...agSec(0), ...agtick(...ticked), ...(extra || {}) }); run(); eq(label, ticked.map(k => STORE[`arcane_gunslinger_${k}`]), ticked.map(() => "1")); eq(label + " (no row)", rows().length, 0); };
agstays("AG14 Veil Round to Crossfire Sequence through Disruptive Round and Chain Shot", ["veil_round", "disruptive_round", "chain_shot", "crossfire_sequence"]);
agstays("AG15 Distance Fold to Impossible Angle through Cover Bend and Distant Curve", ["distance_fold", "cover_bend", "distant_curve", "impossible_angle"]);
agstays("AG16 Focus Reload to Impossible Angle through Rangefold Step and Break Contact", ["focus_reload", "rangefold_step", "break_contact", "impossible_angle"]);
agstays("AG17 Veil Round to Exposing Mark through Ward-Piercing Round and Binding Mark", ["veil_round", "ward_piercing_round", "binding_mark", "exposing_mark"]);
agstays("AG18 Veil Round to Anchor Shot through Ward-Piercing Round and Binding Mark", ["veil_round", "ward_piercing_round", "binding_mark", "anchor_shot"]);
agstays("AG19 Veil Round to Wardbreaker Round through Ward-Piercing Round and Overcharged Round", ["veil_round", "ward_piercing_round", "overcharged_round", "wardbreaker_round"]);
agstays("AG20 either Tier 1 talent opens Flicker Ward: Close-Quarters Attunement, or Sighting Mark", ["close_quarters_attunement", "flicker_ward"]);
agstays("AG20b Sighting Mark opens Flicker Ward", ["sighting_mark", "flicker_ward"]);
agstays("AG21 a legal counter talent keeps its count", ["distance_fold", "cover_bend"], { used_scene_arcane_gunslinger_distance_fold: "1", used_scene_arcane_gunslinger_distance_fold_uses: "2" });
eq("AG21b the count and used box of a legal counter talent survive", [STORE.used_scene_arcane_gunslinger_distance_fold, STORE.used_scene_arcane_gunslinger_distance_fold_uses], ["1", "2"]);

/* ── G9. Bioforged: nineteen retired, one survivor that changes gate and Strain, two new Strain counters and a held composite, on the real data ── */
const bf = CDM.bioforged;
const BF_RETIRED = "adamant_frame,adaptive_apex,adaptive_stance,bone_weaponization,breath_control,density_reinforcement,density_stance,explosive_entry,extreme_adaptation,fleshcraft_blades,inertial_bracing,kinetic_singularity,kinetic_stance,momentum_pressure,no_safety_margin,reactive_hardening,structural_interface,thorn_mantle,unyielding_physiology";
check("BF0 Bioforged retires exactly the nineteen replaced talents", !!bf?.retired_talents && Object.keys(bf.retired_talents).sort().join() === BF_RETIRED, JSON.stringify(Object.keys(bf?.retired_talents || {}).sort()));
check("BF0b no retired key is live, and the new tree has twenty talents, five to each of four tiers",
  Object.keys(bf?.retired_talents || {}).every(k => !bf?.talents?.[k]) && Object.keys(bf?.talents || {}).length === 20
  && [1, 2, 3, 4].every(n => Object.values(bf.talents).filter(t => t.tier === n).length === 5 && Object.values(bf.talents).filter(t => t.tier === n).every(t => t.cost === n * 10)));
check("BF0c five capstones, all Tier 4 at 40 XP and 4 Strain: Living Bulwark and Protean Anatomy are once per scene, Perfected Fleshcraft, Sovereign Strength and Unbroken Motion once per session",
  Object.keys(bf?.talents || {}).filter(k => bf.talents[k].capstone).sort().join() === "living_bulwark,perfected_fleshcraft,protean_anatomy,sovereign_strength,unbroken_motion"
  && Object.values(bf.talents).filter(t => t.capstone).every(t => t.tier === 4 && t.cost === 40 && t.strain === "4")
  && ["living_bulwark", "protean_anatomy"].every(k => bf.talents[k].usage_limit === "scene")
  && ["perfected_fleshcraft", "sovereign_strength", "unbroken_motion"].every(k => bf.talents[k].usage_limit === "session"), JSON.stringify(bf?.talents?.perfected_fleshcraft));
check("BF0d the survivor Perfected Fleshcraft is now a Free Action at 4 Strain behind Wounding Shapes, and takes the file's tag list (none)",
  bf?.talents?.perfected_fleshcraft?.type?.economy === "free_action" && JSON.stringify(bf.talents.perfected_fleshcraft.type.tags) === JSON.stringify([]) && bf.talents.perfected_fleshcraft.strain === "4" && bf.talents.perfected_fleshcraft.prerequisite === "wounding_shapes", JSON.stringify(bf?.talents?.perfected_fleshcraft));
check("BF0e the three counters are Compression Anatomy, Tendon Drive and Wounding Shapes, all scene-limited",
  Object.keys(bf?.talents || {}).filter(k => bf.talents[k].usage_tracker === "counter").sort().join() === "compression_anatomy,tendon_drive,wounding_shapes"
  && ["compression_anatomy", "tendon_drive", "wounding_shapes"].every(k => bf.talents[k].usage_limit === "scene"));
check("BF0f Tendon Drive is Passive / Maneuver and now stores 2 Strain per drag attempt (ruled 2026-12-09, a counter); every other Strain is a plain number",
  bf?.talents?.tendon_drive?.type?.economy === "passive_maneuver" && bf.talents.tendon_drive.strain === "2" && bf.talents.tendon_drive.usage_tracker === "counter"
  && Object.keys(bf?.talents || {}).filter(k => k !== "tendon_drive").every(k => /^\d*$/.test(bf.talents[k].strain)), JSON.stringify(bf?.talents?.tendon_drive));
check("BF0g every Tier 2 to 4 talent has exactly one named prerequisite from the tier below, and no OR list, AND list or tier count anywhere",
  Object.values(bf?.talents || {}).every(t => !t.prerequisiteAny && !t.prerequisiteAll && (t.tier === 1 ? !t.prerequisite : (typeof t.prerequisite === "string" && bf.talents[t.prerequisite]?.tier === t.tier - 1))));
const BF_CHAINS = [
  ["load_bearing_frame", "anchor_response", "tendon_drive", "sovereign_strength"],
  ["traction_pads", "catch_and_carry", "springline_leap", "unbroken_motion"],
  ["folding_frame", "slip_the_hold", "compression_anatomy", "protean_anatomy"],
  ["impact_web", "layered_anatomy", "interlocking_guard", "living_bulwark"],
  ["cultivated_weapons", "living_arsenal", "wounding_shapes", "perfected_fleshcraft"]];
check("BF0h the five chains in the data are exactly the five the plan lists, one capstone each", BF_CHAINS.every(c => c.every((k, i) => i === 0 || bf?.talents?.[k]?.prerequisite === c[i - 1])), JSON.stringify(BF_CHAINS));
/* The base character: Mindbender primary, Icon and Bioforged as the two secondary rows. Mindbender and Icon hold legal ticks and used boxes; they are the guard. */
const BF_MB = ["leading_thought", "read_their_priorities", "borrowed_recognition", "delayed_suggestion"];   // 5 + 5 + 10 + 15, so 35 and a primary figure of 30
const BF_IC = ["command_the_stage", "encore_effect", "emotional_contagion", "pulse_of_the_crowd"];             // 5 + 5 + 10 + 10 = 30
const bfGuard = () => ({
  ...Object.fromEntries(BF_MB.map(k => [`mindbender_${k}`, "1"])), ...Object.fromEntries(BF_IC.map(k => [`icon_${k}`, "1"])),
  used_scene_mindbender_leading_thought: "1", used_scene_mindbender_delayed_suggestion: "1", used_scene_icon_command_the_stage: "1", used_session_icon_encore_effect: "1", used_session_icon_pulse_of_the_crowd: "1" });
const bfSec = (bfXp, bfFirst) => {
  const ic = { secondary_career: "icon", secondary_career_xp_spent: "30" }, bfr = { secondary_career: "bioforged", secondary_career_xp_spent: String(bfXp) };
  const [one, two] = bfFirst ? [bfr, ic] : [ic, bfr];
  return Object.fromEntries([["-a1", one], ["-a2", two]].flatMap(([id, r]) => Object.entries(r).map(([k, v]) => [`repeating_secondarycareer_${id}_${k}`, v])));
};
const bfBase = (bfXp, bfFirst) => ({ char_creation_lock: "1", primary_career: "mindbender", primary_career_xp_spent: "30", ...bfGuard(), ...bfSec(bfXp, bfFirst) });
const bftick = (...ks) => Object.fromEntries(ks.map(k => [`bioforged_${k}`, "1"]));
const bfBox = (k) => STORE[`used_scene_bioforged_${k}`] === "1" || STORE[`used_session_bioforged_${k}`] === "1";
const bfTier = () => rows().filter(r => !isNet(r));
const bfRefund = () => bfTier().reduce((a, r) => a + +(r.log_detail.match(/- (\d+) XP refunded/) || [])[1], 0);
const bfOthers = () => [...BF_MB.map(k => STORE[`mindbender_${k}`]), ...BF_IC.map(k => STORE[`icon_${k}`]),
  STORE.used_scene_mindbender_leading_thought, STORE.used_scene_mindbender_delayed_suggestion, STORE.used_scene_icon_command_the_stage, STORE.used_session_icon_encore_effect, STORE.used_session_icon_pulse_of_the_crowd,
  STORE.primary_career_xp_spent, STORE["repeating_secondarycareer_-a1_secondary_career_xp_spent"] === undefined ? undefined : null];
const bfIconXp = (bfFirst) => STORE[`repeating_secondarycareer_${bfFirst ? "-a2" : "-a1"}_secondary_career_xp_spent`];
/* Character A as built in the sandbox: all of Tiers 1 to 3 and Perfected Fleshcraft, thirteen scene boxes and the session box set. */
const BF_A = ["adaptive_stance", "breath_control", "density_stance", "inertial_bracing", "kinetic_stance", "bone_weaponization", "density_reinforcement", "explosive_entry", "no_safety_margin", "reactive_hardening", "extreme_adaptation", "fleshcraft_blades", "momentum_pressure", "structural_interface", "thorn_mantle", "perfected_fleshcraft"];
const bfAScene = ["adaptive_stance", "density_stance", "inertial_bracing", "kinetic_stance", "bone_weaponization", "density_reinforcement", "explosive_entry", "reactive_hardening", "extreme_adaptation", "fleshcraft_blades", "momentum_pressure", "structural_interface", "thorn_mantle"];
reset({ ...bfBase(340, false), ...bftick(...BF_A), ...Object.fromEntries(bfAScene.map(k => [`used_scene_bioforged_${k}`, "1"])), used_session_bioforged_perfected_fleshcraft: "1" });
run();
eq("BF1 all sixteen are unticked: fifteen are retired and the survivor's new gate (Wounding Shapes) is unowned", BF_A.map(k => STORE[`bioforged_${k}`]), BF_A.map(() => "0"));
eq("BF2 every usage box is zeroed in both cadences", BF_A.filter(bfBox), []);
eq("BF3 four tier rows: T1 R, T2 R, T3 R and T4 U", bfTier().map(gdetail).sort(), ["1R", "2R", "3R", "4U"]);
check("BF3b each retired tier row names its five talents, and the Tier 4 unmet row is Perfected Fleshcraft",
  [["1R", ["Adaptive Stance", "Breath Control", "Density Stance", "Inertial Bracing", "Kinetic Stance"]], ["2R", ["Bone Weaponization", "Density Reinforcement", "Explosive Entry", "No Safety Margin", "Reactive Hardening"]], ["3R", ["Extreme Adaptation", "Fleshcraft Blades", "Momentum Pressure", "Structural Interface", "Thorn Mantle"]]]
    .every(([g, ns]) => ns.every(n => (bfTier().find(r => gdetail(r) === g)?.log_detail || "").includes(n)))
  && /Perfected Fleshcraft/.test(bfTier().find(r => gdetail(r) === "4U")?.log_detail || ""), JSON.stringify(bfTier().map(r => r.log_detail)));
eq("BF4 refunds total 340 XP: 50 + 100 + 150 + 40", bfRefund(), 340);
eq("BF4b the net row reads 340 -> 0 (-340)", netRows().map(r => r.log_detail), [`${netLabel()}: 340 -> 0 (-340)`]);
eq("BF5 the Mindbender and Icon ticks, used boxes and row figures are untouched (primary 30, Icon row 30)", [bfOthers().slice(0, -1), bfIconXp(false)], [[...BF_MB.map(() => "1"), ...BF_IC.map(() => "1"), "1", "1", "1", "1", "1", "30"], "30"]);
eq("BF5b no log row names a Mindbender or Icon talent", bfTier().filter(r => /Leading Thought|Delayed Suggestion|Command the Stage|Encore Effect|Pulse of the Crowd|Emotional Contagion/.test(r.log_detail)).length, 0);
const afterBf = JSON.stringify(STORE), nBf = rows().length; run();
eq("BF6 idempotent", [JSON.stringify(STORE), rows().length], [afterBf, nBf]);
/* Character B: Bioforged is the FIRST secondary row and Icon the second, so the net row's row lookup is exercised, and the chain ends in a retired capstone. */
const BF_B = ["density_stance", "density_reinforcement", "extreme_adaptation", "adaptive_apex"];
reset({ ...bfBase(100, true), ...bftick(...BF_B), used_scene_bioforged_density_stance: "1", used_scene_bioforged_density_reinforcement: "1", used_scene_bioforged_extreme_adaptation: "1", used_session_bioforged_adaptive_apex: "1" });
run();
eq("BF7 all four are unticked and their boxes cleared", [BF_B.map(k => STORE[`bioforged_${k}`]), BF_B.filter(bfBox)], [["0", "0", "0", "0"], []]);
eq("BF8 four tier rows, all retired, 100 XP in all, and no unmet row", [bfTier().map(gdetail).sort(), bfRefund()], [["1R", "2R", "3R", "4R"], 100]);
eq("BF8b the net row reads 100 -> 0 (-100): it took Bioforged's row, the first, not Icon's", netRows().map(r => r.log_detail), [`${netLabel()}: 100 -> 0 (-100)`]);
check("BF8c Adaptive Apex is the retired Tier 4 row", /Adaptive Apex/.test(bfTier().find(r => gdetail(r) === "4R")?.log_detail || ""), JSON.stringify(bfTier().map(r => r.log_detail)));
eq("BF8d the Mindbender and Icon ticks, boxes and figures are untouched, with Icon second", [bfOthers().slice(0, -1), bfIconXp(true)], [[...BF_MB.map(() => "1"), ...BF_IC.map(() => "1"), "1", "1", "1", "1", "1", "30"], "30"]);
/* Gates the old tree did not have. */
reset({ ...bfBase(0, false), ...bftick("anchor_response") }); run();
eq("BF9 Anchor Response without Load-Bearing Frame is unticked as unmet at Tier 2", [STORE.bioforged_anchor_response, bfTier().map(gdetail)], ["0", ["2U"]]);
reset({ ...bfBase(0, false), ...bftick("fleshcraft_blades", "perfected_fleshcraft") }); run();
eq("BF10 a retired gate cannot satisfy the new one: Perfected Fleshcraft with Fleshcraft Blades but no Wounding Shapes is unticked as unmet, and Fleshcraft Blades is refunded as retired", [STORE.bioforged_fleshcraft_blades, STORE.bioforged_perfected_fleshcraft, bfTier().map(gdetail).sort()], ["0", "0", ["3R", "4U"]]);
reset({ ...bfBase(0, false), ...bftick("impact_web", "layered_anatomy", "living_bulwark") }); run();
eq("BF11 Living Bulwark with Layered Anatomy but no Interlocking Guard is unticked as unmet; Impact Web and Layered Anatomy beneath it stay", [STORE.bioforged_impact_web, STORE.bioforged_layered_anatomy, STORE.bioforged_living_bulwark, bfTier().map(gdetail)], ["1", "1", "0", ["4U"]]);
reset({ ...bfBase(0, false), ...bftick("cultivated_weapons", "wounding_shapes") }); run();
eq("BF12 Wounding Shapes without Living Arsenal is unticked as unmet at Tier 3, though Cultivated Weapons is owned: the gate is the tier below", [STORE.bioforged_cultivated_weapons, STORE.bioforged_wounding_shapes, bfTier().map(gdetail)], ["1", "0", ["3U"]]);
/* Nothing to refund: the pass stays silent. */
reset({ ...bfBase(0, false), ...bftick("impact_web", "layered_anatomy") }); run();
eq("BF13 a legal pair is untouched and writes no row", [STORE.bioforged_impact_web, STORE.bioforged_layered_anatomy, rows().length], ["1", "1", 0]);
/* The new tree is legal. */
const bfstays = (label, ticked, extra) => { reset({ ...bfBase(0, false), ...bftick(...ticked), ...(extra || {}) }); run(); eq(label, ticked.map(k => STORE[`bioforged_${k}`]), ticked.map(() => "1")); eq(label + " (no row)", rows().length, 0); };
bfstays("BF14 Load-Bearing Frame to Sovereign Strength through Anchor Response and Tendon Drive", BF_CHAINS[0]);
bfstays("BF15 Traction Pads to Unbroken Motion through Catch and Carry and Springline Leap", BF_CHAINS[1]);
bfstays("BF16 Folding Frame to Protean Anatomy through Slip the Hold and Compression Anatomy", BF_CHAINS[2]);
bfstays("BF17 Impact Web to Living Bulwark through Layered Anatomy and Interlocking Guard", BF_CHAINS[3]);
bfstays("BF18 Cultivated Weapons to Perfected Fleshcraft through Living Arsenal and Wounding Shapes", BF_CHAINS[4]);
bfstays("BF19 a legal counter talent keeps its count (Compression Anatomy 2)", ["folding_frame", "slip_the_hold", "compression_anatomy"], { used_scene_bioforged_compression_anatomy: "1", used_scene_bioforged_compression_anatomy_uses: "2" });
eq("BF19b the count and used box of a legal counter talent survive", [STORE.used_scene_bioforged_compression_anatomy, STORE.used_scene_bioforged_compression_anatomy_uses], ["1", "2"]);
bfstays("BF20 Tendon Drive, the composite, keeps its count with no Strain restored", ["load_bearing_frame", "anchor_response", "tendon_drive"], { used_scene_bioforged_tendon_drive: "1", used_scene_bioforged_tendon_drive_uses: "3" });
eq("BF20b the Tendon Drive count and box survive", [STORE.used_scene_bioforged_tendon_drive, STORE.used_scene_bioforged_tendon_drive_uses], ["1", "3"]);

/* ── G10. Bladeweaver (sheet key hexbreaker): nineteen retired, one survivor that is unchanged, five scene counters and a web of OR prerequisites, on the real data ── */
const hx = CDM.hexbreaker;
const HX_RETIRED = "break_the_pattern,breakers_reversal,claim_the_exchange,crack_the_timing,disruptive_grip,edge_of_attrition,faultline_strike,final_rend,fracture_edge,lockstep_advance,marked_by_contact,oath_of_the_breach,press_the_fault,punishing_focus,rend_the_ward,shatter_the_seal,stand_the_line,stay_the_blade,turn_the_guard";
check("HX0 Bladeweaver keeps the sheet key hexbreaker under the new display name, and retires exactly the nineteen replaced talents", hx?.name === "Bladeweaver" && !!hx?.retired_talents && Object.keys(hx.retired_talents).sort().join() === HX_RETIRED, JSON.stringify(Object.keys(hx?.retired_talents || {}).sort()));
check("HX0b no retired key is live, and the new tree has twenty talents, five to each of four tiers",
  Object.keys(hx?.retired_talents || {}).every(k => !hx?.talents?.[k]) && Object.keys(hx?.talents || {}).length === 20
  && [1, 2, 3, 4].every(n => Object.values(hx.talents).filter(t => t.tier === n).length === 5 && Object.values(hx.talents).filter(t => t.tier === n).every(t => t.cost === n * 10)));
check("HX0c five capstones, all Tier 4 at 40 XP, 4 Strain and once per session",
  Object.keys(hx?.talents || {}).filter(k => hx.talents[k].capstone).sort().join() === "dancing_weapon,guardians_reach,phantom_flurry,unbroken_binding,weave_the_battlefield"
  && Object.values(hx.talents).filter(t => t.capstone).every(t => t.tier === 4 && t.cost === 40 && t.strain === "4" && t.usage_limit === "session"));
check("HX0d the survivor Close-In Guard is unchanged in every stored field except its tag list, which the file leaves empty: a Reaction at 1 Strain, once per scene, no prerequisite",
  JSON.stringify(hx?.talents?.close_in_guard?.type) === JSON.stringify({ economy: "reaction", tags: [] }) && hx.talents.close_in_guard.strain === "1" && hx.talents.close_in_guard.usage_limit === "scene" && hx.talents.close_in_guard.prerequisite === "" && hx.talents.close_in_guard.tier === 1 && hx.talents.close_in_guard.cost === 10, JSON.stringify(hx?.talents?.close_in_guard));
check("HX0e the five counters are Veil Temper, Weapon Recall, Slipstream Cut, Breaching Temper and Disrupting Blow, all scene-limited; Charged Temper has no Strain, no cadence and no counter",
  Object.keys(hx?.talents || {}).filter(k => hx.talents[k].usage_tracker === "counter").sort().join() === "breaching_temper,disrupting_blow,slipstream_cut,veil_temper,weapon_recall"
  && ["breaching_temper", "disrupting_blow", "slipstream_cut", "veil_temper", "weapon_recall"].every(k => hx.talents[k].usage_limit === "scene")
  && hx?.talents?.charged_temper?.strain === "" && hx.talents.charged_temper.usage_limit === "" && !hx.talents.charged_temper.usage_tracker, JSON.stringify(hx?.talents?.charged_temper));
check("HX0f no Strain is composite or blank except Charged Temper, and the two Infuse-and-Form capstones store both tags",
  Object.keys(hx?.talents || {}).filter(k => k !== "charged_temper").every(k => /^\d+$/.test(hx.talents[k].strain))
  && JSON.stringify(hx?.talents?.phantom_flurry?.type?.tags) === JSON.stringify(["infuse", "form"]) && JSON.stringify(hx?.talents?.weave_the_battlefield?.type?.tags) === JSON.stringify(["infuse", "form"]), JSON.stringify([hx?.talents?.phantom_flurry?.type, hx?.talents?.weave_the_battlefield?.type]));
const HX_PRE = { breaching_temper: ["veil_temper"], disrupting_blow: ["false_edge", "veil_temper"], reaching_arc: ["veil_temper", "weapon_recall"], reversing_current: ["close_in_guard", "slipstream_cut"], shared_guard: ["close_in_guard"],
  binding_cut: ["disrupting_blow", "reversing_current"], charged_temper: ["breaching_temper", "disrupting_blow"], echoing_cut: ["reaching_arc"], folded_assault: ["reaching_arc", "reversing_current"], interceding_blade: ["shared_guard"],
  dancing_weapon: ["folded_assault"], guardians_reach: ["interceding_blade"], phantom_flurry: ["charged_temper", "echoing_cut"], unbroken_binding: ["binding_cut"], weave_the_battlefield: ["echoing_cut", "folded_assault"] };
const hxPre = (t) => [].concat(t.prerequisite || []).sort();
check("HX0g the prerequisites are the fifteen in the file: single names or OR pairs from the tier below, Tier 1 free, and no AND list or tier count anywhere",
  Object.keys(hx?.talents || {}).every(k => { const t = hx.talents[k]; return !t.prerequisiteAny && !t.prerequisiteAll && JSON.stringify(hxPre(t)) === JSON.stringify((HX_PRE[k] || []).slice().sort()) && hxPre(t).every(p => hx.talents[p]?.tier === t.tier - 1); }));
/* The base character: Mindbender primary, Icon and Bladeweaver as the two secondary rows. Mindbender and Icon hold legal ticks and used boxes; they are the guard. */
const hxGuard = () => ({
  ...Object.fromEntries(BF_MB.map(k => [`mindbender_${k}`, "1"])), ...Object.fromEntries(BF_IC.map(k => [`icon_${k}`, "1"])),
  used_scene_mindbender_leading_thought: "1", used_scene_mindbender_delayed_suggestion: "1", used_scene_icon_command_the_stage: "1", used_session_icon_encore_effect: "1", used_session_icon_pulse_of_the_crowd: "1" });
const hxSec = (hxXp, hxFirst) => {
  const ic = { secondary_career: "icon", secondary_career_xp_spent: "30" }, hxr = { secondary_career: "hexbreaker", secondary_career_xp_spent: String(hxXp) };
  const [one, two] = hxFirst ? [hxr, ic] : [ic, hxr];
  return Object.fromEntries([["-a1", one], ["-a2", two]].flatMap(([id, r]) => Object.entries(r).map(([k, v]) => [`repeating_secondarycareer_${id}_${k}`, v])));
};
const hxBase = (hxXp, hxFirst) => ({ char_creation_lock: "1", primary_career: "mindbender", primary_career_xp_spent: "30", ...hxGuard(), ...hxSec(hxXp, hxFirst) });
const hxtick = (...ks) => Object.fromEntries(ks.map(k => [`hexbreaker_${k}`, "1"]));
const hxBox = (k) => STORE[`used_scene_hexbreaker_${k}`] === "1" || STORE[`used_session_hexbreaker_${k}`] === "1";
const hxTier = () => rows().filter(r => !isNet(r));
const hxRefund = () => hxTier().reduce((a, r) => a + +(r.log_detail.match(/- (\d+) XP refunded/) || [])[1], 0);
const hxOthers = () => [...BF_MB.map(k => STORE[`mindbender_${k}`]), ...BF_IC.map(k => STORE[`icon_${k}`]),
  STORE.used_scene_mindbender_leading_thought, STORE.used_scene_mindbender_delayed_suggestion, STORE.used_scene_icon_command_the_stage, STORE.used_session_icon_encore_effect, STORE.used_session_icon_pulse_of_the_crowd];
const hxIconXp = (hxFirst) => STORE[`repeating_secondarycareer_${hxFirst ? "-a2" : "-a1"}_secondary_career_xp_spent`];
const HX_GUARD_OK = [...BF_MB.map(() => "1"), ...BF_IC.map(() => "1"), "1", "1", "1", "1", "1"];
/* Character A as built in the sandbox: Icon first, Bladeweaver second, all of Tiers 1 to 3 and Oath of the Breach, the nine scene boxes and the Oath session box set. */
const HX_T1 = ["close_in_guard", "disruptive_grip", "fracture_edge", "lockstep_advance", "press_the_fault"];
const HX_T2 = ["crack_the_timing", "punishing_focus", "rend_the_ward", "stay_the_blade", "turn_the_guard"];
const HX_T3 = ["breakers_reversal", "claim_the_exchange", "faultline_strike", "marked_by_contact", "shatter_the_seal"];
const HX_A = [...HX_T1, ...HX_T2, ...HX_T3, "oath_of_the_breach"];
const hxScene = ["close_in_guard", "disruptive_grip", "press_the_fault", "crack_the_timing", "stay_the_blade", "turn_the_guard", "breakers_reversal", "faultline_strike", "marked_by_contact"];
reset({ ...hxBase(340, false), ...hxtick(...HX_A), ...Object.fromEntries(hxScene.map(k => [`used_scene_hexbreaker_${k}`, "1"])), used_session_hexbreaker_oath_of_the_breach: "1" });
run();
eq("HX1 Close-In Guard, the one survivor, stays ticked with its used box; the other fifteen are unticked", [STORE.hexbreaker_close_in_guard, HX_A.filter(k => k !== "close_in_guard").map(k => STORE[`hexbreaker_${k}`])], ["1", HX_A.slice(1).map(() => "0")]);
eq("HX2 every retired talent's usage box is zeroed, and the survivor's stays set", [HX_A.filter(k => k !== "close_in_guard").filter(hxBox), STORE.used_scene_hexbreaker_close_in_guard], [[], "1"]);
eq("HX3 four tier rows, all retired: there is no unmet row because the survivor has no prerequisite", hxTier().map(gdetail).sort(), ["1R", "2R", "3R", "4R"]);
check("HX3b each tier row names its retired talents: Tier 1 omits Close-In Guard, Tier 4 is Oath of the Breach",
  [["1R", ["Disruptive Grip", "Fracture Edge", "Lockstep Advance", "Press the Fault"]], ["2R", ["Crack the Timing", "Punishing Focus", "Rend the Ward", "Stay the Blade", "Turn the Guard"]], ["3R", ["Breaker’s Reversal", "Claim the Exchange", "Faultline Strike", "Marked by Contact", "Shatter the Seal"]], ["4R", ["Oath of the Breach"]]]
    .every(([g, ns]) => ns.every(n => (hxTier().find(r => gdetail(r) === g)?.log_detail || "").includes(n)))
  && !/Close-In Guard/.test(hxTier().map(r => r.log_detail).join("|")), JSON.stringify(hxTier().map(r => r.log_detail)));
eq("HX4 refunds total 330 XP: 40 + 100 + 150 + 40", hxRefund(), 330);
eq("HX4b the net row reads 340 -> 10 (-330): the survivor's 10 XP is what is kept", netRows().map(r => r.log_detail), [`${netLabel()}: 340 -> 10 (-330)`]);
eq("HX5 the Mindbender and Icon ticks, used boxes and row figures are untouched (primary 30, Icon row 30, Icon first)", [hxOthers(), STORE.primary_career_xp_spent, hxIconXp(false)], [HX_GUARD_OK, "30", "30"]);
eq("HX5b no log row names a Mindbender or Icon talent", hxTier().filter(r => /Leading Thought|Delayed Suggestion|Command the Stage|Encore Effect|Pulse of the Crowd|Emotional Contagion/.test(r.log_detail)).length, 0);
const afterHx = JSON.stringify(STORE), nHx = rows().length; run();
eq("HX6 idempotent", [JSON.stringify(STORE), rows().length], [afterHx, nHx]);
/* Character B: Bladeweaver is the FIRST secondary row, so the net row's row lookup is exercised, and the capstone is Break the Pattern. */
const HX_B = [...HX_T1, ...HX_T2, ...HX_T3, "break_the_pattern"];
reset({ ...hxBase(340, true), ...hxtick(...HX_B), ...Object.fromEntries(hxScene.map(k => [`used_scene_hexbreaker_${k}`, "1"])), used_session_hexbreaker_break_the_pattern: "1" });
run();
eq("HX7 the same outcome with Bladeweaver first: only Close-In Guard survives, boxes cleared, four retired rows and a 340 -> 10 net row", [STORE.hexbreaker_close_in_guard, HX_B.slice(1).map(k => STORE[`hexbreaker_${k}`]), HX_B.slice(1).filter(hxBox), hxTier().map(gdetail).sort(), hxRefund(), netRows().map(r => r.log_detail)],
  ["1", HX_B.slice(1).map(() => "0"), [], ["1R", "2R", "3R", "4R"], 330, [`${netLabel()}: 340 -> 10 (-330)`]]);
check("HX7b Break the Pattern is the retired Tier 4 row", /Break the Pattern/.test(hxTier().find(r => gdetail(r) === "4R")?.log_detail || ""), JSON.stringify(hxTier().map(r => r.log_detail)));
eq("HX7c the net row took Bladeweaver's row (the first), and Mindbender and Icon are untouched, with Icon second", [hxOthers(), hxIconXp(true)], [HX_GUARD_OK, "30"]);
/* The seven-tick set the test plan first proposed: the survivor at the root of a retired chain. */
const HX_C = ["close_in_guard", "stay_the_blade", "breakers_reversal", "disruptive_grip", "turn_the_guard", "claim_the_exchange", "edge_of_attrition"];
reset({ ...hxBase(160, true), ...hxtick(...HX_C), used_scene_hexbreaker_close_in_guard: "1", used_scene_hexbreaker_stay_the_blade: "1", used_session_hexbreaker_edge_of_attrition: "1" });
run();
eq("HX8 a retired dependent of the survivor is refunded as retired, not unmet, and the survivor stays: four rows, 150 XP, net 160 -> 10",
  [STORE.hexbreaker_close_in_guard, STORE.used_scene_hexbreaker_close_in_guard, HX_C.slice(1).map(k => STORE[`hexbreaker_${k}`]), hxTier().map(gdetail).sort(), hxRefund(), netRows().map(r => r.log_detail)],
  ["1", "1", HX_C.slice(1).map(() => "0"), ["1R", "2R", "3R", "4R"], 150, [`${netLabel()}: 160 -> 10 (-150)`]]);
/* Gates the old tree did not have. */
reset({ ...hxBase(0, false), ...hxtick("shared_guard") }); run();
eq("HX9 Shared Guard without Close-In Guard is unticked as unmet at Tier 2", [STORE.hexbreaker_shared_guard, hxTier().map(gdetail)], ["0", ["2U"]]);
reset({ ...hxBase(0, false), ...hxtick("press_the_fault", "reaching_arc") }); run();
eq("HX10 a retired talent cannot satisfy a new gate: Reaching Arc over Press the Fault is unticked as unmet, and Press the Fault is refunded as retired", [STORE.hexbreaker_press_the_fault, STORE.hexbreaker_reaching_arc, hxTier().map(gdetail).sort()], ["0", "0", ["1R", "2U"]]);
reset({ ...hxBase(0, false), ...hxtick("disrupting_blow") }); run();
eq("HX11 Disrupting Blow with neither False Edge nor Veil Temper is unticked as unmet: the OR pair is empty", [STORE.hexbreaker_disrupting_blow, hxTier().map(gdetail)], ["0", ["2U"]]);
reset({ ...hxBase(0, false), ...hxtick("close_in_guard", "shared_guard", "binding_cut") }); run();
eq("HX12 Binding Cut over Shared Guard is unticked as unmet at Tier 3: its pair is Disrupting Blow or Reversing Current", [STORE.hexbreaker_close_in_guard, STORE.hexbreaker_shared_guard, STORE.hexbreaker_binding_cut, hxTier().map(gdetail)], ["1", "1", "0", ["3U"]]);
/* Nothing to refund: the pass stays silent. */
reset({ ...hxBase(0, false), ...hxtick("veil_temper", "breaching_temper") }); run();
eq("HX13 a legal pair is untouched and writes no row", [STORE.hexbreaker_veil_temper, STORE.hexbreaker_breaching_temper, rows().length], ["1", "1", 0]);
/* The new tree is legal, by every route the OR pairs allow. */
const hxstays = (label, ticked, extra) => { reset({ ...hxBase(0, false), ...hxtick(...ticked), ...(extra || {}) }); run(); eq(label, ticked.map(k => STORE[`hexbreaker_${k}`]), ticked.map(() => "1")); eq(label + " (no row)", rows().length, 0); };
hxstays("HX14 Veil Temper to Phantom Flurry through Breaching Temper and Charged Temper", ["veil_temper", "breaching_temper", "charged_temper", "phantom_flurry"]);
hxstays("HX15 False Edge to Unbroken Binding through Disrupting Blow and Binding Cut", ["false_edge", "disrupting_blow", "binding_cut", "unbroken_binding"]);
hxstays("HX16 Close-In Guard to Guardian’s Reach through Shared Guard and Interceding Blade", ["close_in_guard", "shared_guard", "interceding_blade", "guardians_reach"]);
hxstays("HX17 Weapon Recall to Dancing Weapon through Reaching Arc and Folded Assault", ["weapon_recall", "reaching_arc", "folded_assault", "dancing_weapon"]);
hxstays("HX18 Slipstream Cut to Weave the Battlefield through Reversing Current and Folded Assault", ["slipstream_cut", "reversing_current", "folded_assault", "weave_the_battlefield"]);
hxstays("HX19 either name opens a pair: Veil Temper alone opens Disrupting Blow, and Close-In Guard alone opens Reversing Current", ["veil_temper", "disrupting_blow", "close_in_guard", "reversing_current"]);
hxstays("HX19b either Tier 3 talent opens Phantom Flurry: Charged Temper or Echoing Cut (Weapon Recall, Reaching Arc, Echoing Cut)", ["weapon_recall", "reaching_arc", "echoing_cut", "phantom_flurry"]);
hxstays("HX20 a legal counter talent keeps its count (Veil Temper 2)", ["veil_temper"], { used_scene_hexbreaker_veil_temper: "1", used_scene_hexbreaker_veil_temper_uses: "2" });
eq("HX20b the count and used box of a legal counter talent survive", [STORE.used_scene_hexbreaker_veil_temper, STORE.used_scene_hexbreaker_veil_temper_uses], ["1", "2"]);
hxstays("HX21 Disrupting Blow, a per-round counter, keeps its count", ["false_edge", "disrupting_blow"], { used_scene_hexbreaker_disrupting_blow: "1", used_scene_hexbreaker_disrupting_blow_uses: "3" });
eq("HX21b the Disrupting Blow count and box survive", [STORE.used_scene_hexbreaker_disrupting_blow, STORE.used_scene_hexbreaker_disrupting_blow_uses], ["1", "3"]);

/* ── G11. Soul Forger (sheet key soul_forger): seventeen retired, three survivors whose prerequisites or Strain changed, the first AND prerequisites, on the real data ── */
const sf = CDM.soul_forger;
const SF_RETIRED = "bound_warchassis,chassis_ride,circuit_apotheosis,city_weave_circuit,counteremp_veil,hand_of_the_forge,helmgeist_protocol,infused_shielding,lockout_sigil,nullwave_bloom,overclock_lattice,seat_the_spirit,soulstitch,spirit_lattice_field,spirit_patch,spirit_static,spitework_rewrite";
check("SF0 Soul Forger retires exactly the seventeen replaced talents and carries the 3.261226 source (2026-12-09: Linked Restoration's composite Strain ruled and stored; re-stamped 2026-12-26 for the Revision 1.2 entry requirements, Todo 60)", sf?.name === "Soul Forger" && !!sf?.retired_talents && Object.keys(sf.retired_talents).sort().join() === SF_RETIRED && sf.source?.version === "3.261226" && sf.source?.date === "2026-12-26", JSON.stringify(Object.keys(sf?.retired_talents || {}).sort()));
check("SF0b no retired key is live, and the new tree has twenty talents, five to each of four tiers",
  Object.keys(sf?.retired_talents || {}).every(k => !sf?.talents?.[k]) && Object.keys(sf?.talents || {}).length === 20
  && [1, 2, 3, 4].every(n => Object.values(sf.talents).filter(t => t.tier === n).length === 5 && Object.values(sf.talents).filter(t => t.tier === n).every(t => t.cost === n * 10)));
check("SF0c five capstones, all Tier 4 at 40 XP and once per session: Cathedral of Scrap at 5 Strain, the other four at 4",
  Object.keys(sf?.talents || {}).filter(k => sf.talents[k].capstone).sort().join() === "aegis_engine,cathedral_of_scrap,living_workshop,masterwork_bond,unbroken_creation"
  && Object.values(sf.talents).filter(t => t.capstone).every(t => t.tier === 4 && t.cost === 40 && t.usage_limit === "session")
  && sf.talents.cathedral_of_scrap.strain === "5" && ["aegis_engine", "living_workshop", "masterwork_bond", "unbroken_creation"].every(k => sf.talents[k].strain === "4"));
check("SF0d the three survivors: Workshop Wisp is now a Downtime Activity with the file's empty tag list; Battlefield Reclamation needs Emergency Restart at 3 Strain; Cathedral of Scrap needs Instinctive Partnership",
  JSON.stringify(sf?.talents?.workshop_wisp?.type) === JSON.stringify({ economy: "downtime_activity", tags: [] }) && sf.talents.workshop_wisp.strain === "" && sf.talents.workshop_wisp.usage_limit === "" && sf.talents.workshop_wisp.prerequisite === ""
  && sf.talents.battlefield_reclamation.prerequisite === "emergency_restart" && sf.talents.battlefield_reclamation.strain === "3" && sf.talents.battlefield_reclamation.usage_limit === "scene"
  && sf.talents.cathedral_of_scrap.prerequisite === "instinctive_partnership" && sf.talents.cathedral_of_scrap.usage_limit === "session", JSON.stringify([sf?.talents?.workshop_wisp, sf?.talents?.battlefield_reclamation, sf?.talents?.cathedral_of_scrap]));
check("SF0e the three counters are Resonant Patch, Crew Signals and Emergency Restart, all scene-limited; the four Strain-free or credit-cost talents hold a blank Strain, Linked Restoration holds the ruled 2 (adds 2 to Resonant Patch, 4 total) and the rest a number",
  Object.keys(sf?.talents || {}).filter(k => sf.talents[k].usage_tracker === "counter").sort().join() === "crew_signals,emergency_restart,resonant_patch"
  && ["crew_signals", "emergency_restart", "resonant_patch"].every(k => sf.talents[k].usage_limit === "scene")
  && Object.keys(sf.talents).filter(k => sf.talents[k].strain === "").sort().join() === "bonded_construct,borrowed_hands,instinctive_partnership,workshop_wisp" && sf.talents.linked_restoration.strain === "2" && sf.talents.resonant_patch.strain === "2"
  && Object.keys(sf.talents).filter(k => sf.talents[k].strain !== "").every(k => /^\d+$/.test(sf.talents[k].strain))
  && !sf.talents.instinctive_partnership.usage_limit && !sf.talents.borrowed_hands.usage_limit && !sf.talents.bonded_construct.usage_limit, JSON.stringify(Object.keys(sf?.talents || {}).filter(k => sf.talents[k].strain === "")));
const SF_PRE = { emergency_restart: ["resonant_patch"], resonant_armament: ["bonded_construct"], second_current: ["brace_the_frame", "wake_the_mechanism"],
  battlefield_reclamation: ["emergency_restart"], instinctive_partnership: ["crew_signals", "resonant_armament"], linked_restoration: ["borrowed_hands"], return_to_the_bond: ["second_current"], stand_behind_me: ["resonant_armament"],
  aegis_engine: ["stand_behind_me"], cathedral_of_scrap: ["instinctive_partnership"], living_workshop: ["linked_restoration"], masterwork_bond: ["instinctive_partnership", "return_to_the_bond"], unbroken_creation: ["instinctive_partnership", "linked_restoration"] };
const SF_ALL = { borrowed_hands: ["resonant_patch", "workshop_wisp"], crew_signals: ["bonded_construct", "workshop_wisp"] };
const sfList = (v) => [].concat(v || []).sort();
check("SF0f the prerequisites are the file's: single names and OR pairs from the tier below, two AND pairs at Tier 2 (Borrowed Hands, Crew Signals), Tier 1 free, and no tier count anywhere",
  Object.keys(sf?.talents || {}).every(k => { const t = sf.talents[k]; return !t.prerequisiteAny && JSON.stringify(sfList(t.prerequisite)) === JSON.stringify((SF_PRE[k] || []).slice().sort()) && JSON.stringify(sfList(t.prerequisiteAll)) === JSON.stringify((SF_ALL[k] || []).slice().sort()) && [].concat(t.prerequisite || [], t.prerequisiteAll || []).every(p => sf.talents[p]?.tier === t.tier - 1); }));
/* The base character as built in the sandbox: Codeweaver primary (it carries the entry gate's capstone), Soul Forger and Slicer as secondary rows. Codeweaver and Slicer hold legal ticks and used boxes; they are the guard. */
const sfCwT1 = Object.keys(CDM.codeweaver.talents).filter(k => { const t = CDM.codeweaver.talents[k]; return t.tier === 1 && !t.prerequisite && !t.prerequisiteAll; }).slice(0, 3);
const sfSlT1 = Object.keys(CDM.slicer.talents).filter(k => { const t = CDM.slicer.talents[k]; return t.tier === 1 && !t.prerequisite && !t.prerequisiteAll; }).slice(0, 2);
/* The recompute rewrites a career row's XP from its ticked talents, so the guard's stored figures are the costs of what the guard ticks. */
const sfCwXp = sfCwT1.reduce((a, k) => a + CDM.codeweaver.talents[k].cost, 0), sfSlXp = sfSlT1.reduce((a, k) => a + CDM.slicer.talents[k].cost, 0);
const sfCwBox = sfCwT1.find(k => CDM.codeweaver.talents[k].usage_limit === "scene"), sfSlBox = sfSlT1.find(k => CDM.slicer.talents[k].usage_limit === "scene");
const sfGuard = () => ({ ...Object.fromEntries(sfCwT1.map(k => [`codeweaver_${k}`, "1"])), ...Object.fromEntries(sfSlT1.map(k => [`slicer_${k}`, "1"])),
  ...(sfCwBox ? { [`used_scene_codeweaver_${sfCwBox}`]: "1" } : {}), ...(sfSlBox ? { [`used_scene_slicer_${sfSlBox}`]: "1" } : {}) });
const sfGuardNow = () => [...sfCwT1.map(k => STORE[`codeweaver_${k}`]), ...sfSlT1.map(k => STORE[`slicer_${k}`]), STORE[`used_scene_codeweaver_${sfCwBox}`], STORE[`used_scene_slicer_${sfSlBox}`]];
const SF_GUARD_OK = [...sfCwT1.map(() => "1"), ...sfSlT1.map(() => "1"), "1", "1"];
check("SF0g the guard has something to protect: Codeweaver and Slicer Tier 1 talents with a scene used box each", sfCwT1.length === 3 && sfSlT1.length === 2 && !!sfCwBox && !!sfSlBox, JSON.stringify([sfCwT1, sfSlT1, sfCwBox, sfSlBox]));
const sfSec = (sfXp, sfSecond) => {
  const sl = { secondary_career: "slicer", secondary_career_xp_spent: String(sfSlXp) }, sfr = { secondary_career: "soul_forger", secondary_career_xp_spent: String(sfXp) };
  const list = sfSecond ? [["-a1", sl], ["-a2", sfr]] : [["-a1", sfr]];
  return Object.fromEntries(list.flatMap(([id, r]) => Object.entries(r).map(([k, v]) => [`repeating_secondarycareer_${id}_${k}`, v])));
};
const sfBase = (sfXp, sfSecond) => ({ char_creation_lock: "1", primary_career: "codeweaver", primary_career_xp_spent: String(sfCwXp), ...sfGuard(), ...sfSec(sfXp, sfSecond) });
const sftick = (...ks) => Object.fromEntries(ks.map(k => [`soul_forger_${k}`, "1"]));
const sfBox = (k) => STORE[`used_scene_soul_forger_${k}`] === "1" || STORE[`used_session_soul_forger_${k}`] === "1";
const sfTier = () => rows().filter(r => !isNet(r));
const sfRefund = () => sfTier().reduce((a, r) => a + +(r.log_detail.match(/- (\d+) XP refunded/) || [])[1], 0);
const SF_T1 = ["lockout_sigil", "seat_the_spirit", "spirit_patch", "spirit_static", "workshop_wisp"];
const SF_T2 = ["chassis_ride", "counteremp_veil", "infused_shielding", "overclock_lattice", "soulstitch"];
const SF_T3 = ["battlefield_reclamation", "hand_of_the_forge", "helmgeist_protocol", "spirit_lattice_field", "spitework_rewrite"];
const SF_A = [...SF_T1, ...SF_T2, ...SF_T3, "cathedral_of_scrap"];
const sfSceneA = ["spirit_static", "counteremp_veil", "infused_shielding", "overclock_lattice", "soulstitch", "hand_of_the_forge", "helmgeist_protocol", "spirit_lattice_field", "spitework_rewrite", "battlefield_reclamation"];
/* Character A as built in the sandbox: Soul Forger the only secondary row, all of Tiers 1 to 3 and Cathedral of Scrap (a survivor whose prerequisite is gone), ten scene boxes and the Cathedral session box set. */
reset({ ...sfBase(340, false), ...sftick(...SF_A), ...Object.fromEntries(sfSceneA.map(k => [`used_scene_soul_forger_${k}`, "1"])), used_session_soul_forger_cathedral_of_scrap: "1" });
run();
eq("SF1 Workshop Wisp, the one survivor with no prerequisite, stays ticked; the other fifteen are unticked, Battlefield Reclamation and Cathedral of Scrap among them", [STORE.soul_forger_workshop_wisp, SF_A.filter(k => k !== "workshop_wisp").map(k => STORE[`soul_forger_${k}`])], ["1", SF_A.filter(k => k !== "workshop_wisp").map(() => "0")]);
eq("SF2 every usage box of every unticked talent is zeroed", SF_A.filter(sfBox), []);
eq("SF3 five tier rows: Tier 1 and 2 retired, Tier 3 one unmet and one retired, Tier 4 unmet (Cathedral of Scrap survived the retirement but lost its gate)", sfTier().map(gdetail).sort(), ["1R", "2R", "3R", "3U", "4U"]);
eq("SF3b within Tier 3 the unmet row comes before the retired row", sfTier().filter(r => /^\S*\s*3/.test(r.log_detail) || /3:/.test(r.log_detail)).map(gdetail), ["3U", "3R"]);
check("SF3c each row names its talents: Tier 1 omits Workshop Wisp, Tier 3 unmet is Battlefield Reclamation alone, Tier 4 is Cathedral of Scrap",
  [["1R", ["Lockout Sigil", "Seat the Spirit", "Spirit Patch", "Spirit Static"]], ["2R", ["Chassis Ride", "Counter-EMP Veil", "Infused Shielding", "Overclock Lattice", "Soulstitch"]], ["3U", ["Battlefield Reclamation"]], ["3R", ["Hand of the Forge", "Helmgeist Protocol", "Spirit Lattice Field", "Spitework Rewrite"]], ["4U", ["Cathedral of Scrap"]]]
    .every(([g, ns]) => ns.every(n => (sfTier().find(r => gdetail(r) === g)?.log_detail || "").includes(n)))
  && !/Workshop Wisp/.test(sfTier().map(r => r.log_detail).join("|")), JSON.stringify(sfTier().map(r => r.log_detail)));
eq("SF4 refunds total 330 XP: 40 + 100 + 30 + 120 + 40", sfRefund(), 330);
eq("SF4b the net row reads 340 -> 10 (-330): Workshop Wisp's 10 XP is what is kept", netRows().map(r => r.log_detail), [`${netLabel()}: 340 -> 10 (-330)`]);
eq("SF5 the Codeweaver and Slicer ticks and used boxes are untouched, and the primary row keeps the cost of its ticks less the 5 XP base", [sfGuardNow(), STORE.primary_career_xp_spent], [SF_GUARD_OK, String(sfCwXp - 5)]);
const afterSf = JSON.stringify(STORE), nSf = rows().length; run();
eq("SF6 idempotent", [JSON.stringify(STORE), rows().length], [afterSf, nSf]);
/* Character B: Slicer first, Soul Forger SECOND (the net row must find the second secondary row), and the capstone is Circuit Apotheosis, a retired one. */
const SF_B = [...SF_T1, ...SF_T2, ...SF_T3, "circuit_apotheosis"];
reset({ ...sfBase(340, true), ...sftick(...SF_B), ...Object.fromEntries(["spirit_static", "overclock_lattice", "spirit_lattice_field"].map(k => [`used_scene_soul_forger_${k}`, "1"])), used_session_soul_forger_circuit_apotheosis: "1" });
run();
eq("SF7 only Workshop Wisp survives; every other tick is cleared with its boxes; five rows, the capstone refunded as retired, and a 340 -> 10 net row",
  [STORE.soul_forger_workshop_wisp, SF_B.filter(k => k !== "workshop_wisp").map(k => STORE[`soul_forger_${k}`]), SF_B.filter(sfBox), sfTier().map(gdetail).sort(), sfRefund(), netRows().map(r => r.log_detail)],
  ["1", SF_B.filter(k => k !== "workshop_wisp").map(() => "0"), [], ["1R", "2R", "3R", "3U", "4R"], 330, [`${netLabel()}: 340 -> 10 (-330)`]]);
check("SF7b Circuit Apotheosis is the retired Tier 4 row", /Circuit Apotheosis/.test(sfTier().find(r => gdetail(r) === "4R")?.log_detail || ""), JSON.stringify(sfTier().map(r => r.log_detail)));
eq("SF7c Slicer (first) and Codeweaver are untouched, and the Slicer row keeps the cost of its ticks while the Soul Forger row (second) takes the net", [sfGuardNow(), STORE["repeating_secondarycareer_-a1_secondary_career_xp_spent"], STORE["repeating_secondarycareer_-a2_secondary_career_xp_spent"]], [SF_GUARD_OK, String(sfSlXp), "10"]);
/* Gates the old tree did not have. */
reset({ ...sfBase(0, false), ...sftick("battlefield_reclamation") }); run();
eq("SF8 Battlefield Reclamation with nothing beneath it is unticked as unmet at Tier 3", [STORE.soul_forger_battlefield_reclamation, sfTier().map(gdetail)], ["0", ["3U"]]);
reset({ ...sfBase(0, false), ...sftick("spirit_patch", "emergency_restart") }); run();
eq("SF9 a retired talent cannot satisfy a new gate: Emergency Restart over Spirit Patch is unticked as unmet, and Spirit Patch is refunded as retired", [STORE.soul_forger_spirit_patch, STORE.soul_forger_emergency_restart, sfTier().map(gdetail).sort()], ["0", "0", ["1R", "2U"]]);
reset({ ...sfBase(0, false), ...sftick("workshop_wisp", "borrowed_hands") }); run();
eq("SF10 Borrowed Hands needs BOTH Workshop Wisp and Resonant Patch: with only the Wisp it is unticked as unmet", [STORE.soul_forger_workshop_wisp, STORE.soul_forger_borrowed_hands, sfTier().map(gdetail)], ["1", "0", ["2U"]]);
reset({ ...sfBase(0, false), ...sftick("resonant_patch", "borrowed_hands") }); run();
eq("SF10b Borrowed Hands with only Resonant Patch is unticked as unmet too: the AND list is not an OR", [STORE.soul_forger_resonant_patch, STORE.soul_forger_borrowed_hands, sfTier().map(gdetail)], ["1", "0", ["2U"]]);
reset({ ...sfBase(0, false), ...sftick("bonded_construct", "crew_signals") }); run();
eq("SF11 Crew Signals needs BOTH Bonded Construct and Workshop Wisp: with only Bonded Construct it is unticked as unmet", [STORE.soul_forger_bonded_construct, STORE.soul_forger_crew_signals, sfTier().map(gdetail)], ["1", "0", ["2U"]]);
reset({ ...sfBase(0, false), ...sftick("second_current") }); run();
eq("SF12 Second Current with neither Wake the Mechanism nor Brace the Frame is unticked as unmet: the OR pair is empty", [STORE.soul_forger_second_current, sfTier().map(gdetail)], ["0", ["2U"]]);
reset({ ...sfBase(0, false), ...sftick("workshop_wisp", "resonant_armament") }); run();
eq("SF13 Resonant Armament needs Bonded Construct, which a Workshop Wisp does not stand in for", [STORE.soul_forger_resonant_armament, sfTier().map(gdetail)], ["0", ["2U"]]);
reset({ ...sfBase(0, false), ...sftick("bonded_construct", "resonant_armament", "instinctive_partnership", "unbroken_creation") }); run();
eq("SF14 Unbroken Creation over Instinctive Partnership alone is legal: its pair is Instinctive Partnership or Linked Restoration. Instinctive Partnership over Resonant Armament alone is legal too", [STORE.soul_forger_unbroken_creation, STORE.soul_forger_instinctive_partnership, rows().length], ["1", "1", 0]);
/* Nothing to refund: the pass stays silent. */
reset({ ...sfBase(0, false), ...sftick("resonant_patch", "workshop_wisp", "borrowed_hands") }); run();
eq("SF15 a legal AND pair is untouched and writes no row", [STORE.soul_forger_borrowed_hands, rows().length], ["1", 0]);
/* The new tree is legal by every route its prerequisites allow. */
const sfstays = (label, ticked, extra) => { reset({ ...sfBase(0, false), ...sftick(...ticked), ...(extra || {}) }); run(); eq(label, ticked.map(k => STORE[`soul_forger_${k}`]), ticked.map(() => "1")); eq(label + " (no row)", rows().length, 0); };
sfstays("SF16 Wake the Mechanism to Masterwork Bond through Second Current and Return to the Bond", ["wake_the_mechanism", "second_current", "return_to_the_bond", "masterwork_bond"]);
sfstays("SF17 Brace the Frame opens Second Current as well", ["brace_the_frame", "second_current"]);
sfstays("SF18 Bonded Construct to Aegis Engine through Resonant Armament and Stand Behind Me", ["bonded_construct", "resonant_armament", "stand_behind_me", "aegis_engine"]);
sfstays("SF19 Workshop Wisp and Resonant Patch to Living Workshop through Borrowed Hands and Linked Restoration", ["workshop_wisp", "resonant_patch", "borrowed_hands", "linked_restoration", "living_workshop"]);
sfstays("SF20 Resonant Patch to Battlefield Reclamation through Emergency Restart, the kept Tier 3 talent under its new gate", ["resonant_patch", "emergency_restart", "battlefield_reclamation"]);
sfstays("SF21 Bonded Construct and Workshop Wisp to Cathedral of Scrap through Crew Signals and Instinctive Partnership, the kept capstone under its new gate", ["bonded_construct", "workshop_wisp", "crew_signals", "instinctive_partnership", "cathedral_of_scrap"]);
sfstays("SF22 either Tier 3 talent opens Masterwork Bond: Instinctive Partnership alone is enough", ["bonded_construct", "resonant_armament", "instinctive_partnership", "masterwork_bond"]);
sfstays("SF23 a legal counter talent keeps its count (Resonant Patch 2)", ["resonant_patch"], { used_scene_soul_forger_resonant_patch: "1", used_scene_soul_forger_resonant_patch_uses: "2" });
eq("SF23b the count and used box of a legal counter talent survive", [STORE.used_scene_soul_forger_resonant_patch, STORE.used_scene_soul_forger_resonant_patch_uses], ["1", "2"]);
sfstays("SF24 Emergency Restart and Crew Signals keep their counts", ["resonant_patch", "emergency_restart", "bonded_construct", "workshop_wisp", "crew_signals"], { used_scene_soul_forger_emergency_restart: "1", used_scene_soul_forger_emergency_restart_uses: "3", used_scene_soul_forger_crew_signals: "1", used_scene_soul_forger_crew_signals_uses: "1" });
eq("SF24b both counts survive", [STORE.used_scene_soul_forger_emergency_restart_uses, STORE.used_scene_soul_forger_crew_signals_uses], ["3", "1"]);
sfstays("SF25 a legal Cathedral of Scrap keeps its session box", ["bonded_construct", "workshop_wisp", "crew_signals", "instinctive_partnership", "cathedral_of_scrap"], { used_session_soul_forger_cathedral_of_scrap: "1" });
eq("SF25b the Cathedral of Scrap session box survives", STORE.used_session_soul_forger_cathedral_of_scrap, "1");

/* ── G12. Icon: one retired talent, one new Tier 3 talent, three prerequisite changes (one AND), three cadence-of-economy changes, on the real data ── */
const ic = CDM.icon;
check("IC0 Icon retires exactly Hold the Line and carries the 2026-11-01 source", ic?.name === "Icon" && !!ic?.retired_talents && Object.keys(ic.retired_talents).join() === "hold_the_line" && ic.source?.version === "3.261101" && ic.source?.date === "2026-11-01", JSON.stringify(Object.keys(ic?.retired_talents || {})));
check("IC0b no retired key is live, and the tree has twenty-five talents, five to each of five tiers at 5, 10, 15, 20 and 30 XP, five capstones all Tier 5",
  !ic?.talents?.hold_the_line && Object.keys(ic?.talents || {}).length === 25 && [1, 2, 3, 4, 5].every(n => Object.values(ic.talents).filter(t => t.tier === n).length === 5 && Object.values(ic.talents).filter(t => t.tier === n).every(t => t.cost === [0, 5, 10, 15, 20, 30][n]))
  && Object.keys(ic.talents).filter(k => ic.talents[k].capstone).sort().join() === "crowdcarver,echo_beyond_the_feed,living_legend,signature_crescendo,this_moment_will_be_remembered" && Object.values(ic.talents).filter(t => t.capstone).every(t => t.tier === 5));
check("IC0c the file lists no tag on any Icon talent, so every talent stores an empty tag list", Object.values(ic?.talents || {}).every(t => Array.isArray(t.type?.tags) && t.type.tags.length === 0), JSON.stringify(Object.values(ic?.talents || {}).map(t => t.type)));
check("IC0d Rally Under Fire is new: Tier 3, Reaction, 2 Strain, once per scene, behind Street Stage Discipline",
  JSON.stringify(ic?.talents?.rally_under_fire?.type) === JSON.stringify({ economy: "reaction", tags: [] }) && ic.talents.rally_under_fire.tier === 3 && ic.talents.rally_under_fire.strain === "2" && ic.talents.rally_under_fire.usage_limit === "scene" && ic.talents.rally_under_fire.prerequisite === "street_stage_discipline", JSON.stringify(ic?.talents?.rally_under_fire));
check("IC0e three kept talents change economy: Encore Effect to Reaction, Emotional Contagion to Action, This Moment Will Be Remembered to Free Action",
  ic?.talents?.encore_effect?.type?.economy === "reaction" && ic.talents.emotional_contagion.type.economy === "action" && ic.talents.this_moment_will_be_remembered.type.economy === "free_action");
check("IC0f the prerequisites that changed: Resonant Persona needs BOTH Emotional Contagion and Stagecraft (an AND list, no OR list), This Moment Will Be Remembered needs Cultural Gravity, Signature Crescendo needs Iconic Rally OR All Eyes on Me; no tier count anywhere",
  JSON.stringify(ic?.talents?.resonant_persona?.prerequisiteAll) === JSON.stringify(["emotional_contagion", "stagecraft"]) && !ic.talents.resonant_persona.prerequisite
  && ic.talents.this_moment_will_be_remembered.prerequisite === "cultural_gravity" && JSON.stringify(ic.talents.signature_crescendo.prerequisite) === JSON.stringify(["iconic_rally", "all_eyes_on_me"])
  && Object.values(ic.talents).every(t => !t.prerequisiteAny), JSON.stringify([ic?.talents?.resonant_persona, ic?.talents?.signature_crescendo]));
check("IC0g no Icon talent is a counter, and no Strain is composite text (the dice Strains are the file's own: 1d4 and 1d6)", Object.values(ic?.talents || {}).every(t => !t.usage_tracker) && Object.values(ic.talents).every(t => /^(\d+|1d\d)?$/.test(t.strain)));
/* The base character as built in the sandbox: Icon primary, Investigator and Slicer (the 2.0 trees, not yet migrated) as the two secondary rows. Their ticks and used boxes are the guard. */
const icT1 = (ck) => Object.keys(CDM[ck].talents).filter(k => { const t = CDM[ck].talents[k]; return t.tier === 1 && !t.prerequisite && !t.prerequisiteAll; }).slice(0, 2);
const icInvT1 = icT1("investigator"), icSlT1 = icT1("slicer");
const icInvXp = icInvT1.reduce((a, k) => a + CDM.investigator.talents[k].cost, 0), icSlXp = icSlT1.reduce((a, k) => a + CDM.slicer.talents[k].cost, 0);
const icInvBox = icInvT1.find(k => CDM.investigator.talents[k].usage_limit), icSlBox = icSlT1.find(k => CDM.slicer.talents[k].usage_limit);
const icGuard = () => ({ ...Object.fromEntries(icInvT1.map(k => [`investigator_${k}`, "1"])), ...Object.fromEntries(icSlT1.map(k => [`slicer_${k}`, "1"])),
  ...(icInvBox ? { [`used_${CDM.investigator.talents[icInvBox].usage_limit}_investigator_${icInvBox}`]: "1" } : {}), ...(icSlBox ? { [`used_${CDM.slicer.talents[icSlBox].usage_limit}_slicer_${icSlBox}`]: "1" } : {}) });
const icGuardNow = () => [...icInvT1.map(k => STORE[`investigator_${k}`]), ...icSlT1.map(k => STORE[`slicer_${k}`]), STORE[`used_${CDM.investigator.talents[icInvBox]?.usage_limit}_investigator_${icInvBox}`], STORE[`used_${CDM.slicer.talents[icSlBox]?.usage_limit}_slicer_${icSlBox}`]];
const IC_GUARD_OK = [...icInvT1.map(() => "1"), ...icSlT1.map(() => "1"), icInvBox ? "1" : undefined, icSlBox ? "1" : undefined];
check("IC0h the guard has something to protect: two Tier 1 talents each of Investigator and Slicer", icInvT1.length === 2 && icSlT1.length === 2, JSON.stringify([icInvT1, icSlT1, icInvBox, icSlBox]));
/* iconFirst false: Icon primary with the two 2.0 careers secondary. iconFirst true: Slicer primary, Icon the FIRST secondary row and Investigator the second. */
const icBase = (iconXp, asSecondary) => asSecondary
  ? { char_creation_lock: "1", primary_career: "slicer", primary_career_xp_spent: String(icSlXp), ...Object.fromEntries(icSlT1.map(k => [`slicer_${k}`, "1"])), ...Object.fromEntries(icInvT1.map(k => [`investigator_${k}`, "1"])),
      "repeating_secondarycareer_-a1_secondary_career": "icon", "repeating_secondarycareer_-a1_secondary_career_xp_spent": String(iconXp),
      "repeating_secondarycareer_-a2_secondary_career": "investigator", "repeating_secondarycareer_-a2_secondary_career_xp_spent": String(icInvXp) }
  : { char_creation_lock: "1", primary_career: "icon", primary_career_xp_spent: String(Math.max(0, iconXp - 5)), ...icGuard(),
      "repeating_secondarycareer_-a1_secondary_career": "investigator", "repeating_secondarycareer_-a1_secondary_career_xp_spent": String(icInvXp),
      "repeating_secondarycareer_-a2_secondary_career": "slicer", "repeating_secondarycareer_-a2_secondary_career_xp_spent": String(icSlXp) };
const ictick = (...ks) => Object.fromEntries(ks.map(k => [`icon_${k}`, "1"]));
const icBox = (k) => STORE[`used_scene_icon_${k}`] === "1" || STORE[`used_session_icon_${k}`] === "1";
const icTier = () => rows().filter(r => !isNet(r));
const icRefund = () => icTier().reduce((a, r) => a + +(r.log_detail.match(/- (\d+) XP refunded/) || [])[1], 0);
const IC_T1 = ["command_the_stage", "encore_effect", "neurolinked_presence", "showstopper", "strain_buffer"];
const IC_T2 = ["crowd_momentum", "emotional_contagion", "pulse_of_the_crowd", "stagecraft", "street_stage_discipline"];
const IC_T3 = ["burn_it_brighter", "hold_the_line", "resonant_persona", "shared_spotlight", "voice_of_the_moment"];
const IC_T4 = ["all_eyes_on_me", "burning_signature", "cultural_gravity", "encore_of_will", "iconic_rally"];
const IC_A = [...IC_T1, ...IC_T2, ...IC_T3, ...IC_T4, "living_legend"];
const icSceneA = ["all_eyes_on_me", "burn_it_brighter", "burning_signature", "command_the_stage", "crowd_momentum", "hold_the_line"];
const icSessionA = ["emotional_contagion", "encore_effect", "iconic_rally", "shared_spotlight"];
/* Character A as built in the sandbox: every Tier 1 to 4 talent of the OLD tree (Hold the Line included), Living Legend, six scene boxes and four session boxes set. */
reset({ ...icBase(280, false), ...ictick(...IC_A), ...Object.fromEntries(icSceneA.map(k => [`used_scene_icon_${k}`, "1"])), ...Object.fromEntries(icSessionA.map(k => [`used_session_icon_${k}`, "1"])) });
run();
eq("IC1 Hold the Line, the one retired talent, is unticked and its scene box zeroed; the other twenty-four ticks and every other used box stay", [STORE.icon_hold_the_line, icBox("hold_the_line"), IC_A.filter(k => k !== "hold_the_line").map(k => STORE[`icon_${k}`]), [...icSceneA.filter(k => k !== "hold_the_line"), ...icSessionA].map(k => icBox(k))],
  ["0", false, IC_A.filter(k => k !== "hold_the_line").map(() => "1"), [...icSceneA.filter(k => k !== "hold_the_line"), ...icSessionA].map(() => true)]);
eq("IC2 one tier row: Tier 3, retired, 15 XP refunded, naming Hold the Line", [icTier().map(gdetail), icRefund(), /Hold the Line/.test(icTier()[0]?.log_detail || "")], [["3R"], 15, true]);
eq("IC2b the net row reads 275 -> 260 (-15): the primary row holds the cost of its ticks less the 5 XP base, and drops by the refunded 15", [netRows().map(r => r.log_detail), STORE.primary_career_xp_spent], [[`${netLabel()}: 275 -> 260 (-15)`], "260"]);
eq("IC3 the Investigator and Slicer ticks, used boxes and row figures are untouched", [icGuardNow(), STORE["repeating_secondarycareer_-a1_secondary_career_xp_spent"], STORE["repeating_secondarycareer_-a2_secondary_career_xp_spent"]], [IC_GUARD_OK, String(icInvXp), String(icSlXp)]);
eq("IC3b the only log row is the Hold the Line row: nothing names an Investigator or Slicer talent", icTier().length, 1);
const afterIc = JSON.stringify(STORE), nIc = rows().length; run();
eq("IC4 idempotent", [JSON.stringify(STORE), rows().length], [afterIc, nIc]);
/* Character B: Slicer primary, Icon the FIRST secondary row. It holds the chain that the new gates break, and the retired talent. */
reset({ ...icBase(110, true), ...ictick("command_the_stage", "emotional_contagion", "street_stage_discipline", "showstopper", "hold_the_line", "resonant_persona", "burning_signature", "this_moment_will_be_remembered"),
  used_scene_icon_hold_the_line: "1", used_scene_icon_burning_signature: "1", used_session_icon_this_moment_will_be_remembered: "1", used_session_icon_emotional_contagion: "1" });
run();
eq("IC5 Resonant Persona, held on Emotional Contagion alone, is unticked as unmet (the AND list now wants Stagecraft too); Burning Signature and This Moment Will Be Remembered go with it; Hold the Line is retired; Command the Stage, Showstopper, Street Stage Discipline and Emotional Contagion stay",
  [["hold_the_line", "resonant_persona", "burning_signature", "this_moment_will_be_remembered"].map(k => STORE[`icon_${k}`]), ["command_the_stage", "emotional_contagion", "street_stage_discipline", "showstopper"].map(k => STORE[`icon_${k}`])], [["0", "0", "0", "0"], ["1", "1", "1", "1"]]);
eq("IC5b the usage boxes of the unticked talents are zeroed, and Emotional Contagion's own session box stays", [icBox("hold_the_line"), icBox("burning_signature"), icBox("this_moment_will_be_remembered"), icBox("emotional_contagion")], [false, false, false, true]);
eq("IC5c four tier rows: Tier 3 unmet (Resonant Persona) and retired (Hold the Line, after it), Tier 4 unmet, Tier 5 unmet; 80 XP refunded in all", [icTier().map(gdetail), icRefund()], [["3U", "3R", "4U", "5U"], 80]);
eq("IC5d the net row reads 110 -> 30 (-80) and lands on Icon, the FIRST secondary row; Investigator (second) and Slicer (primary, less the 5 XP base) keep their figures", [netRows().map(r => r.log_detail), STORE["repeating_secondarycareer_-a1_secondary_career_xp_spent"], STORE["repeating_secondarycareer_-a2_secondary_career_xp_spent"], STORE.primary_career_xp_spent], [[`${netLabel()}: 110 -> 30 (-80)`], "30", String(icInvXp), String(icSlXp - 5)]);
/* Gates the old tree did not have. */
reset({ ...icBase(0, false), ...ictick("emotional_contagion", "command_the_stage", "stagecraft", "resonant_persona") }); run();
eq("IC6 Resonant Persona with BOTH Emotional Contagion and Stagecraft is legal", [STORE.icon_resonant_persona, rows().length], ["1", 0]);
reset({ ...icBase(0, false), ...ictick("command_the_stage", "stagecraft", "resonant_persona") }); run();
eq("IC7 Resonant Persona with Stagecraft alone is unticked as unmet: the AND list is not an OR", [STORE.icon_stagecraft, STORE.icon_resonant_persona, icTier().map(gdetail)], ["1", "0", ["3U"]]);
reset({ ...icBase(0, false), ...ictick("showstopper", "street_stage_discipline", "rally_under_fire") }); run();
eq("IC8 the new Rally Under Fire is legal behind Street Stage Discipline", [STORE.icon_rally_under_fire, rows().length], ["1", 0]);
reset({ ...icBase(0, false), ...ictick("rally_under_fire") }); run();
eq("IC8b Rally Under Fire with nothing beneath it is unticked as unmet at Tier 3", [STORE.icon_rally_under_fire, icTier().map(gdetail)], ["0", ["3U"]]);
const icstays = (label, ticked, extra) => { reset({ ...icBase(0, false), ...ictick(...ticked), ...(extra || {}) }); run(); eq(label, ticked.map(k => STORE[`icon_${k}`]), ticked.map(() => "1")); eq(label + " (no row)", rows().length, 0); };
icstays("IC9 Signature Crescendo through All Eyes on Me alone is legal, the alternative the new tree added: Showstopper's chain does not reach it, Voice of the Moment's does", ["showstopper", "crowd_momentum", "voice_of_the_moment", "all_eyes_on_me", "signature_crescendo"]);
icstays("IC9b Signature Crescendo through Iconic Rally is legal as before", ["command_the_stage", "encore_effect", "pulse_of_the_crowd", "shared_spotlight", "iconic_rally", "signature_crescendo"]);
icstays("IC10 This Moment Will Be Remembered through Cultural Gravity, the new gate", ["command_the_stage", "emotional_contagion", "stagecraft", "resonant_persona", "cultural_gravity", "this_moment_will_be_remembered"]);
reset({ ...icBase(0, false), ...ictick("command_the_stage", "emotional_contagion", "stagecraft", "resonant_persona", "burning_signature", "this_moment_will_be_remembered") }); run();
eq("IC11 This Moment Will Be Remembered over Burning Signature alone is unticked as unmet: the retired gate cannot satisfy the new one", [STORE.icon_burning_signature, STORE.icon_this_moment_will_be_remembered, icTier().map(gdetail)], ["1", "0", ["5U"]]);

/* ── G13. Investigator: one retired talent, one new Tier 1 talent, five gate changes (three of them wider), two cadence flips, on the real data ── */
const iv = CDM.investigator;
check("IV0 Investigator retires exactly Pressure Point and carries the 3.261209 source (2026-12-09: the composite Strain of two talents ruled and stored)", iv?.name === "Investigator" && !!iv?.retired_talents && Object.keys(iv.retired_talents).join() === "pressure_point" && iv.source?.version === "3.261209" && iv.source?.date === "2026-12-09", JSON.stringify(Object.keys(iv?.retired_talents || {})));
check("IV0b no retired key is live; twenty-five talents, five to each of five tiers at 5, 10, 15, 20 and 30 XP; five capstones, all Tier 5; the file lists no tag, so every talent stores an empty list",
  !iv?.talents?.pressure_point && Object.keys(iv?.talents || {}).length === 25 && [1, 2, 3, 4, 5].every(n => Object.values(iv.talents).filter(t => t.tier === n).length === 5 && Object.values(iv.talents).filter(t => t.tier === n).every(t => t.cost === [0, 5, 10, 15, 20, 30][n]))
  && Object.keys(iv.talents).filter(k => iv.talents[k].capstone).sort().join() === "absolute_reconstruction,cold_case_instinct,decisive_leverage,operational_override,temporal_intuition" && Object.values(iv.talents).filter(t => t.capstone).every(t => t.tier === 5)
  && Object.values(iv.talents).every(t => Array.isArray(t.type?.tags) && t.type.tags.length === 0));
check("IV0c Find the Leverage is new: Tier 1, 5 XP, Maneuver, no Strain, once per scene, no prerequisite",
  JSON.stringify(iv?.talents?.find_the_leverage?.type) === JSON.stringify({ economy: "maneuver", tags: [] }) && iv.talents.find_the_leverage.tier === 1 && iv.talents.find_the_leverage.cost === 5 && iv.talents.find_the_leverage.strain === "" && iv.talents.find_the_leverage.usage_limit === "scene" && !iv.talents.find_the_leverage.prerequisite, JSON.stringify(iv?.talents?.find_the_leverage));
check("IV0d the prerequisites that changed: Exploit Tension needs Find the Leverage, Decisive Leverage needs Casefile Momentum, and three talents gain a second alternative as an OR list; no AND list and no tier count anywhere",
  iv?.talents?.exploit_tension?.prerequisite === "find_the_leverage" && iv.talents.decisive_leverage.prerequisite === "casefile_momentum"
  && JSON.stringify(iv.talents.reconstructive_pass.prerequisite) === JSON.stringify(["resonance_trace", "deliberate_follow_up"])
  && JSON.stringify(iv.talents.cold_case_instinct.prerequisite) === JSON.stringify(["broad_spectrum_assessment", "veil_discontinuity_sense"])
  && JSON.stringify(iv.talents.temporal_intuition.prerequisite) === JSON.stringify(["veil_discontinuity_sense", "preemptive_positioning"])
  && Object.values(iv.talents).every(t => !t.prerequisiteAll && !t.prerequisiteAny));
check("IV0e Resonance Trace and Reconstructive Pass are now once per scene; Ready Before It Breaks and Preemptive Positioning become Passive and hold the ruled Strain (1 and 2: each is an additional cost, charged by the talent's own box)",
  iv?.talents?.resonance_trace?.usage_limit === "scene" && iv.talents.reconstructive_pass.usage_limit === "scene"
  && iv.talents.ready_before_it_breaks.strain === "1" && iv.talents.preemptive_positioning.strain === "2" && ["ready_before_it_breaks", "preemptive_positioning"].every(k => iv.talents[k].type.economy === "passive"));
const ivCost = (k) => (iv.talents[k] || iv.retired_talents[k]).cost;
const ivBase = (xp) => ({ char_creation_lock: "1", primary_career: "icon", primary_career_xp_spent: "0", ...Object.fromEntries(icSlT1.map(k => [`slicer_${k}`, "1"])), ...(icSlBox ? { [`used_${CDM.slicer.talents[icSlBox].usage_limit}_slicer_${icSlBox}`]: "1" } : {}), ...ictick("command_the_stage"),
  "repeating_secondarycareer_-v1_secondary_career": "investigator", "repeating_secondarycareer_-v1_secondary_career_xp_spent": String(xp),
  "repeating_secondarycareer_-v2_secondary_career": "slicer", "repeating_secondarycareer_-v2_secondary_career_xp_spent": String(icSlXp) });
const ivtick = (...ks) => Object.fromEntries(ks.map(k => [`investigator_${k}`, "1"]));
const ivBox = (k) => STORE[`used_scene_investigator_${k}`] === "1" || STORE[`used_session_investigator_${k}`] === "1";
const ivTier = () => rows().filter(r => !isNet(r));
const ivRefund = () => ivTier().reduce((a, r) => a + +(r.log_detail.match(/- (\d+) XP refunded/) || [])[1], 0);
const IV_T14 = Object.keys(iv.talents).filter(k => iv.talents[k].tier <= 4 && k !== "find_the_leverage").sort();   // the old tree had no Find the Leverage
const IV_A = [...IV_T14, "pressure_point", "absolute_reconstruction", "decisive_leverage"];
const IV_XP = IV_A.reduce((a, k) => a + ivCost(k), 0);
/* Character A as built in the sandbox: Investigator as the first secondary row, every Tier 1 to 4 talent of the old tree with Pressure Point, plus two capstones; boxes set on a survivor, on the retired talent and on the dependents that go. */
reset({ ...ivBase(IV_XP), ...ivtick(...IV_A), used_session_investigator_resonance_trace: "1", used_scene_investigator_initial_read: "1", used_scene_investigator_pressure_point: "1", used_scene_investigator_exploit_tension: "1", used_session_investigator_crack_the_mask: "1" });
run();
eq("IV1 Pressure Point (retired) is unticked; Exploit Tension (no Find the Leverage under it) goes as unmet and Crack the Mask goes with it; every other tick stays, Decisive Leverage included because Casefile Momentum is ticked",
  [["pressure_point", "exploit_tension", "crack_the_mask"].map(k => STORE[`investigator_${k}`]), IV_A.filter(k => !["pressure_point", "exploit_tension", "crack_the_mask"].includes(k)).map(k => STORE[`investigator_${k}`])],
  [["0", "0", "0"], IV_A.filter(k => !["pressure_point", "exploit_tension", "crack_the_mask"].includes(k)).map(() => "1")]);
eq("IV1b three tier rows (Tier 1 retired, Tier 2 unmet, Tier 3 unmet) refund 5 + 10 + 15 = 30 XP", [ivTier().map(gdetail).sort(), ivRefund()], [["1R", "2U", "3U"], 30]);
eq("IV1c the boxes of the unticked are zeroed; the survivors' boxes are not disturbed, including Resonance Trace's old session box now that it is a scene talent", [ivBox("pressure_point"), ivBox("exploit_tension"), ivBox("crack_the_mask"), ivBox("initial_read"), STORE.used_session_investigator_resonance_trace], [false, false, false, true, "1"]);
eq("IV1d the net row reads the stored figure less the refunds, and lands on the Investigator row", [netRows().map(r => r.log_detail), STORE["repeating_secondarycareer_-v1_secondary_career_xp_spent"]], [[`${netLabel()}: ${IV_XP} -> ${IV_XP - 30} (-30)`], String(IV_XP - 30)]);
eq("IV1e the Icon tick and the Slicer ticks, boxes and row figure are untouched, and nothing names an Icon or Slicer talent", [STORE.icon_command_the_stage, STORE["repeating_secondarycareer_-v2_secondary_career_xp_spent"], ivTier().length], ["1", String(icSlXp), 3]);
const afterIv = JSON.stringify(STORE), nIv = rows().length; run();
eq("IV2 idempotent", [JSON.stringify(STORE), rows().length], [afterIv, nIv]);
/* Character B: the old Crack the Mask route to the Decisive Leverage capstone. */
reset({ ...ivBase(0), ...ivtick("pressure_point", "exploit_tension", "crack_the_mask", "decisive_leverage") }); run();
eq("IV3 the old route to Decisive Leverage breaks at both ends: Pressure Point retired, Exploit Tension and Crack the Mask unmet, Decisive Leverage unmet (it now wants Casefile Momentum); 60 XP refunded",
  [["pressure_point", "exploit_tension", "crack_the_mask", "decisive_leverage"].map(k => STORE[`investigator_${k}`]), ivTier().map(gdetail).sort(), ivRefund()], [["0", "0", "0", "0"], ["1R", "2U", "3U", "5U"], 60]);
/* The new tree is legal, including the three wider gates. */
const ivstays = (label, ticked) => { reset({ ...ivBase(0), ...ivtick(...ticked) }); run(); eq(label, ticked.map(k => STORE[`investigator_${k}`]), ticked.map(() => "1")); eq(label + " (no row)", rows().length, 0); };
ivstays("IV4 Find the Leverage opens Exploit Tension", ["find_the_leverage", "exploit_tension"]);
ivstays("IV4b Find the Leverage alone is legal (Tier 1, no prerequisite)", ["find_the_leverage"]);
ivstays("IV5 Reconstructive Pass through Deliberate Follow-Up alone, the alternative the new tree added", ["methodical_approach", "deliberate_follow_up", "reconstructive_pass"]);
ivstays("IV5b Reconstructive Pass through Resonance Trace alone, as before", ["initial_read", "resonance_trace", "reconstructive_pass"]);
ivstays("IV6 Cold Case Instinct through Broad Spectrum Assessment alone, the alternative the new tree added", ["initial_read", "resonance_trace", "reconstructive_pass", "broad_spectrum_assessment", "cold_case_instinct"]);
ivstays("IV6b Cold Case Instinct through Veil Discontinuity Sense alone, as before", ["initial_read", "resonance_trace", "reconstructive_pass", "veil_discontinuity_sense", "cold_case_instinct"]);
ivstays("IV7 Temporal Intuition through Preemptive Positioning alone, the alternative the new tree added", ["situational_awareness", "ready_before_it_breaks", "poised_under_fire", "preemptive_positioning", "temporal_intuition"]);
ivstays("IV8 Decisive Leverage through Casefile Momentum", ["initial_read", "resonance_trace", "reconstructive_pass", "casefile_momentum", "decisive_leverage"]);
ivstays("IV9 a legal cadence-flipped talent keeps its tick", ["initial_read", "resonance_trace"]);
/* Gates that did not widen still bind. */
reset({ ...ivBase(0), ...ivtick("reconstructive_pass") }); run();
eq("IV10 Reconstructive Pass with neither alternative is unticked as unmet at Tier 3", [STORE.investigator_reconstructive_pass, ivTier().map(gdetail)], ["0", ["3U"]]);
reset({ ...ivBase(0), ...ivtick("exploit_tension") }); run();
eq("IV10b Exploit Tension with nothing beneath it is unticked as unmet at Tier 2", [STORE.investigator_exploit_tension, ivTier().map(gdetail)], ["0", ["2U"]]);
reset({ ...ivBase(0), ...ivtick("initial_read", "resonance_trace", "reconstructive_pass", "casefile_momentum", "crack_the_mask", "decisive_leverage") }); run();
eq("IV10c Crack the Mask no longer opens Decisive Leverage: with Casefile Momentum absent, Decisive Leverage is unmet whatever else is ticked", [STORE.investigator_decisive_leverage, STORE.investigator_casefile_momentum], ["1", "1"]);
reset({ ...ivBase(0), ...ivtick("initial_read", "resonance_trace", "reconstructive_pass", "veil_discontinuity_sense", "decisive_leverage") }); run();
eq("IV10d Decisive Leverage with Veil Discontinuity Sense but no Casefile Momentum is unticked as unmet", [STORE.investigator_decisive_leverage, ivTier().map(gdetail)], ["0", ["5U"]]);

/* ── G14. Slicer: nothing retired, four gate changes (one widened to an OR), seven Strain changes, six cadence flips, on the real data ── */
const sl = CDM.slicer;
check("SL0 Slicer retires nothing, carries no retired block, and the 2026-11-01 source", sl?.name === "Slicer" && !sl.retired_talents && sl.source?.version === "3.261101" && sl.source?.date === "2026-11-01", JSON.stringify([sl?.retired_talents, sl?.source]));
check("SL0b twenty-five talents, five to each of five tiers at 5, 10, 15, 20 and 30 XP; five capstones, all Tier 5; the file lists no tag, so every talent stores an empty list; no counter, no AND list, no tier count",
  Object.keys(sl?.talents || {}).length === 25 && [1, 2, 3, 4, 5].every(n => Object.values(sl.talents).filter(t => t.tier === n).length === 5 && Object.values(sl.talents).filter(t => t.tier === n).every(t => t.cost === [0, 5, 10, 15, 20, 30][n]))
  && Object.keys(sl.talents).filter(k => sl.talents[k].capstone).sort().join() === "dead_mans_switch,digital_ghost_state,failsafe_override_core,root_authority_rewrite,total_signal_collapse" && Object.values(sl.talents).filter(t => t.capstone).every(t => t.tier === 5)
  && Object.values(sl.talents).every(t => Array.isArray(t.type?.tags) && t.type.tags.length === 0 && !t.usage_tracker && !t.prerequisiteAll && !t.prerequisiteAny));
check("SL0c the four gates that changed: Predictive Override needs Aggressive Handshake OR Null Pulse Routine, Silent Loop needs Trace Evasion Protocol, Iceburn Protocol needs Predictive Override, Total Signal Collapse needs Expanded Node Logic",
  JSON.stringify(sl?.talents?.predictive_override?.prerequisite) === JSON.stringify(["aggressive_handshake", "null_pulse_routine"]) && sl.talents.silent_loop.prerequisite === "trace_evasion_protocol" && sl.talents.iceburn_protocol.prerequisite === "predictive_override" && sl.talents.total_signal_collapse.prerequisite === "expanded_node_logic");
check("SL0d Strain: 1 on ICEbreaker Thread, Null Pulse Routine, Command Fork, Kill Switch Routine, Predictive Override and Silent Loop; 2 on Iceburn Protocol and Pulse Cloak Shell; the dice are the file's own, 1d6 on Digital Ghost State and Root Authority Rewrite",
  ["icebreaker_thread", "null_pulse_routine", "command_fork", "kill_switch_routine", "predictive_override", "silent_loop"].every(k => sl?.talents?.[k]?.strain === "1") && ["iceburn_protocol", "pulse_cloak_shell"].every(k => sl.talents[k].strain === "2") && ["digital_ghost_state", "root_authority_rewrite"].every(k => sl.talents[k].strain === "1d6"));
check("SL0e the cadence flips: ICEbreaker Thread, Omnideck Recompiler, Command Fork, Kill Switch Routine and Silent Loop are once per scene, Predictive Override gains a scene limit, and Deck Hardening Suite and Expanded Node Logic carry none",
  ["icebreaker_thread", "omnideck_recompiler", "command_fork", "kill_switch_routine", "silent_loop", "predictive_override"].every(k => sl?.talents?.[k]?.usage_limit === "scene") && ["deck_hardening_suite", "expanded_node_logic"].every(k => !sl.talents[k].usage_limit));
const slCost = (k) => sl.talents[k].cost;
const slBase = (xp) => ({ char_creation_lock: "1", primary_career: "icon", primary_career_xp_spent: "0", ...ictick("command_the_stage"),
  ...Object.fromEntries(icInvT1.map(k => [`investigator_${k}`, "1"])), ...(icInvBox ? { [`used_${CDM.investigator.talents[icInvBox].usage_limit}_investigator_${icInvBox}`]: "1" } : {}),
  "repeating_secondarycareer_-w1_secondary_career": "slicer", "repeating_secondarycareer_-w1_secondary_career_xp_spent": String(xp),
  "repeating_secondarycareer_-w2_secondary_career": "investigator", "repeating_secondarycareer_-w2_secondary_career_xp_spent": String(icInvXp) });
const sltick = (...ks) => Object.fromEntries(ks.map(k => [`slicer_${k}`, "1"]));
const slBox = (k) => STORE[`used_scene_slicer_${k}`] === "1" || STORE[`used_session_slicer_${k}`] === "1";
const slTier = () => rows().filter(r => !isNet(r));
const slRefund = () => slTier().reduce((a, r) => a + +(r.log_detail.match(/- (\d+) XP refunded/) || [])[1], 0);
/* Character A as built in the sandbox: every Tier 1 to 4 talent of the old tree and Root Authority Rewrite (280 XP), session boxes set on talents that are now per-scene. Under the new gates every one of them is legal. */
const SL_A = Object.keys(sl.talents).filter(k => sl.talents[k].tier <= 4).concat("root_authority_rewrite");
const SL_A_XP = SL_A.reduce((a, k) => a + slCost(k), 0);
reset({ ...slBase(SL_A_XP), ...sltick(...SL_A), used_session_slicer_icebreaker_thread: "1", used_session_slicer_command_fork: "1", used_session_slicer_deck_hardening_suite: "1", used_scene_slicer_code_pressure: "1" });
const slData = () => JSON.stringify(Object.keys(STORE).filter(k => /^(slicer_[a-z_]+|used_.*|.*xp_spent|.*xp_total)$/.test(k) && !/lockflag|_enabled$/.test(k)).sort().map(k => [k, STORE[k]]));   // the ticks, the used boxes and the XP figures; the pass also rewrites its own enable and lock flags and the derived summary text
const beforeSl = slData(); run();
eq("SL1 the sandbox character is legal under the new gates: nothing is unticked, no row is written, and no tick, used box or XP figure changes", [SL_A_XP, SL_A.map(k => STORE[`slicer_${k}`]), rows().length, slData() === beforeSl], [280, SL_A.map(() => "1"), 0, true]);
eq("SL1b the used boxes are not disturbed, including the old session boxes of the talents that are now per scene", [slBox("icebreaker_thread"), slBox("command_fork"), slBox("deck_hardening_suite"), slBox("code_pressure")], [true, true, true, true]);
/* The old single gates. */
reset({ ...slBase(0), ...sltick("code_pressure", "icebreaker_thread", "kill_switch_routine", "predictive_override", "iceburn_protocol"), used_session_slicer_iceburn_protocol: "1", used_scene_slicer_predictive_override: "1" }); run();
eq("SL2 Predictive Override held on ICEbreaker Thread alone is unticked as unmet (it now wants Aggressive Handshake or Null Pulse Routine) and Iceburn Protocol goes with it; ICEbreaker Thread, Code Pressure and Kill Switch Routine stay",
  [["predictive_override", "iceburn_protocol"].map(k => STORE[`slicer_${k}`]), ["code_pressure", "icebreaker_thread", "kill_switch_routine"].map(k => STORE[`slicer_${k}`]), slTier().map(gdetail).sort(), slRefund(), [slBox("predictive_override"), slBox("iceburn_protocol")]],
  [["0", "0"], ["1", "1", "1"], ["3U", "4U"], 35, [false, false]]);
reset({ ...slBase(0), ...sltick("system_sniffer", "null_pulse_routine", "silent_loop", "pulse_cloak_shell", "digital_ghost_state") }); run();
eq("SL3 Silent Loop held on Null Pulse Routine alone is unticked as unmet (it now wants Trace Evasion Protocol); Pulse Cloak Shell and Digital Ghost State follow; 15 + 20 + 30 XP refunded", [["silent_loop", "pulse_cloak_shell", "digital_ghost_state"].map(k => STORE[`slicer_${k}`]), slTier().map(gdetail).sort(), slRefund()], [["0", "0", "0"], ["3U", "4U", "5U"], 65]);
reset({ ...slBase(0), ...sltick("fastjack_ready", "omnideck_recompiler", "emergency_partition", "black_trace_nullifier", "total_signal_collapse") }); run();
eq("SL4 Total Signal Collapse held on Black Trace Nullifier alone is unticked as unmet (it now wants Expanded Node Logic); 30 XP refunded", [STORE.slicer_total_signal_collapse, STORE.slicer_black_trace_nullifier, slTier().map(gdetail), slRefund()], ["0", "1", ["5U"], 30]);
/* The net row, on the Slicer row (the first secondary row), for the Silent Loop chain. */
const slChain = ["system_sniffer", "null_pulse_routine", "silent_loop", "pulse_cloak_shell", "digital_ghost_state"], slChainXp = slChain.reduce((a, k) => a + slCost(k), 0);
reset({ ...slBase(slChainXp), ...sltick(...slChain) }); run();
eq("SL4b the net row reads the stored figure less the 65 refunded, and lands on the Slicer row; the Investigator row and the Icon tick are untouched",
  [netRows().map(r => r.log_detail), STORE["repeating_secondarycareer_-w1_secondary_career_xp_spent"], STORE["repeating_secondarycareer_-w2_secondary_career_xp_spent"], STORE.icon_command_the_stage], [[`${netLabel()}: ${slChainXp} -> ${slChainXp - 65} (-65)`], String(slChainXp - 65), String(icInvXp), "1"]);
const afterSl = JSON.stringify(STORE), nSl = rows().length; run();
eq("SL4c idempotent", [JSON.stringify(STORE), rows().length], [afterSl, nSl]);
/* The new tree is legal, including the one widened gate. */
const slstays = (label, ticked) => { reset({ ...slBase(0), ...sltick(...ticked) }); run(); eq(label, ticked.map(k => STORE[`slicer_${k}`]), ticked.map(() => "1")); eq(label + " (no row)", rows().length, 0); };
slstays("SL5 Predictive Override through Aggressive Handshake alone, one of the two alternatives", ["system_sniffer", "aggressive_handshake", "predictive_override"]);
slstays("SL5b Predictive Override through Null Pulse Routine alone, the other alternative", ["system_sniffer", "null_pulse_routine", "predictive_override"]);
slstays("SL5c Predictive Override through both alternatives", ["system_sniffer", "aggressive_handshake", "null_pulse_routine", "predictive_override"]);
slstays("SL6 Silent Loop through Trace Evasion Protocol", ["signal_ghost", "trace_evasion_protocol", "silent_loop"]);
slstays("SL7 Iceburn Protocol through Predictive Override", ["system_sniffer", "aggressive_handshake", "predictive_override", "iceburn_protocol"]);
slstays("SL8 Total Signal Collapse through Expanded Node Logic", ["fastjack_ready", "omnideck_recompiler", "command_fork", "expanded_node_logic", "total_signal_collapse"]);
slstays("SL9 a legal talent whose cadence flipped keeps its tick", ["code_pressure", "icebreaker_thread"]);
/* Gates that did not widen still bind. */
reset({ ...slBase(0), ...sltick("predictive_override") }); run();
eq("SL10 Predictive Override with neither alternative is unticked as unmet at Tier 3", [STORE.slicer_predictive_override, slTier().map(gdetail)], ["0", ["3U"]]);
reset({ ...slBase(0), ...sltick("code_pressure", "icebreaker_thread", "kill_switch_routine", "iceburn_protocol") }); run();
eq("SL10b Iceburn Protocol behind Kill Switch Routine, the old gate, is unticked as unmet at Tier 4", [STORE.slicer_iceburn_protocol, STORE.slicer_kill_switch_routine, slTier().map(gdetail)], ["0", "1", ["4U"]]);
reset({ ...slBase(0), ...sltick("system_sniffer", "null_pulse_routine", "silent_loop") }); run();
eq("SL10c Silent Loop behind Null Pulse Routine, the old gate, is unticked as unmet at Tier 3", [STORE.slicer_silent_loop, slTier().map(gdetail)], ["0", ["3U"]]);

/* ── G15. Spirit Warden: the whole tree is replaced, twenty-five talents retired and twenty-five new, none shared, on the real data ── */
const spw = CDM.spirit_warden;
const SPW_OLD = ["avatars_mandate", "basic_ritual_circle", "bound_spirit_partner", "circle_flow_discipline", "circle_marked_recall", "confront_the_echo", "custodians_stand", "domain_resonance_circle", "eidolon_apotheosis", "grand_exorcism_rite", "lesser_companion_bond", "lesser_spirit_conjuration", "line_held_against_the_veil", "purifications_edge", "rite_efficiency", "rite_of_echo_severance", "sanctify_the_ground", "silencing_hand", "sovereign_pattern", "spirit_economy", "spirit_sense_attunement", "wardbreaker_gesture", "wardens_barrier_sigil", "wardens_binding_circle", "wardens_wards"];
const SPW_NEW = ["banish_the_hostile", "bind_the_presence", "borrowed_aspect", "break_the_influence", "companions_senses", "deepened_bond", "greater_accord", "hold_your_ground", "mend_spirit", "practiced_mending", "practiced_partnership", "preserve_the_spirit", "restore_the_spirit", "reveal_presence", "sever_the_working", "shared_audience", "shared_blessing", "shared_resolve", "shelter_the_displaced", "spirit_companion", "spirit_courtesy", "spirit_guardian", "spirit_strike", "take_the_blow", "true_partnership"];
check("SW0 Spirit Warden retires exactly the twenty-five old talents, carries no live talent of the old tree, and the 3.261209 source (2026-12-09: Shared Resolve's composite Strain ruled and stored)",
  spw?.name === "Spirit Warden" && Object.keys(spw?.retired_talents || {}).sort().join() === SPW_OLD.join() && SPW_OLD.every(k => !spw.talents[k]) && spw.source?.version === "3.261209" && spw.source?.date === "2026-12-09", JSON.stringify([Object.keys(spw?.retired_talents || {}).length, spw?.source]));
check("SW0b twenty-five new talents, five to each of five tiers at 5, 10, 15, 20 and 30 XP; five capstones, all Tier 5; every retired entry keeps its name key, tier, cost and cadence",
  Object.keys(spw?.talents || {}).sort().join() === SPW_NEW.join() && [1, 2, 3, 4, 5].every(n => Object.values(spw.talents).filter(t => t.tier === n).length === 5 && Object.values(spw.talents).filter(t => t.tier === n).every(t => t.cost === [0, 5, 10, 15, 20, 30][n]))
  && Object.keys(spw.talents).filter(k => spw.talents[k].capstone).sort().join() === "banish_the_hostile,greater_accord,restore_the_spirit,spirit_guardian,true_partnership" && Object.values(spw.talents).filter(t => t.capstone).every(t => t.tier === 5)
  && Object.values(spw.retired_talents).every(r => r.name_key && r.tier && r.cost && "usage_limit" in r));
check("SW0c five parallel chains: every Tier 1 talent has no prerequisite and every later talent names exactly one talent of the tier below, no OR list, no AND list, no tier count",
  Object.values(spw.talents).filter(t => t.tier === 1).every(t => !t.prerequisite) && Object.values(spw.talents).filter(t => t.tier > 1).every(t => typeof t.prerequisite === "string" && t.prerequisite && spw.talents[t.prerequisite]?.tier === t.tier - 1) && Object.values(spw.talents).every(t => !t.prerequisiteAll && !t.prerequisiteAny)
  && ["spirit_companion>companions_senses>deepened_bond>practiced_partnership>true_partnership", "spirit_courtesy>shared_audience>borrowed_aspect>shared_blessing>greater_accord", "spirit_strike>reveal_presence>bind_the_presence>sever_the_working>banish_the_hostile", "hold_your_ground>break_the_influence>take_the_blow>shared_resolve>spirit_guardian", "mend_spirit>shelter_the_displaced>practiced_mending>preserve_the_spirit>restore_the_spirit"].every(ch => { const c = ch.split(">"); return c.slice(1).every((k, i) => spw.talents[k].prerequisite === c[i]); }));
const spwScene = Object.keys(spw.talents).filter(k => spw.talents[k].usage_limit === "scene").sort(), spwSession = Object.keys(spw.talents).filter(k => spw.talents[k].usage_limit === "session").sort(), spwNone = Object.keys(spw.talents).filter(k => !spw.talents[k].usage_limit).sort();
check("SW0d cadence: fifteen per scene, six per session (the five capstones and Preserve the Spirit), four with none (the passives); the five At-will talents that cost Strain are scene counters",
  spwScene.length === 15 && spwSession.join() === "banish_the_hostile,greater_accord,preserve_the_spirit,restore_the_spirit,spirit_guardian,true_partnership" && spwNone.join() === "deepened_bond,practiced_mending,practiced_partnership,shared_blessing"
  && Object.keys(spw.talents).filter(k => spw.talents[k].usage_tracker === "counter").sort().join() === "companions_senses,shelter_the_displaced,spirit_companion,spirit_courtesy,spirit_strike");
check("SW0e Strain: the file's own figure on every talent; Shared Resolve ('1d4 additional Strain', ruled 2026-12-09) stores 1d4; the passives carry none; Mend Spirit 1d4, Restore the Spirit 2d6",
  spw.talents.shared_resolve.strain === "1d4" && ["deepened_bond", "practiced_mending", "practiced_partnership", "shared_blessing"].every(k => spw.talents[k].strain === "") && spw.talents.mend_spirit.strain === "1d4" && spw.talents.restore_the_spirit.strain === "2d6" && spw.talents.sever_the_working.strain === "3" && spw.talents.spirit_companion.strain === "2");
check("SW0f economy and tags come from the file: Shelter the Displaced is 1 Minute and Restore the Spirit is Full Scene; Break the Influence, Sever the Working, Preserve the Spirit and Banish the Hostile carry spell and close_cast; Bind the Presence carries spell and concentration; Spirit Strike carries spell and v; Spirit Courtesy carries spell and subtle; Hold Your Ground carries none",
  spw.talents.shelter_the_displaced.type.economy === "one_minute" && spw.talents.restore_the_spirit.type.economy === "full_scene" && ["break_the_influence", "sever_the_working", "preserve_the_spirit", "banish_the_hostile"].every(k => JSON.stringify(spw.talents[k].type.tags) === JSON.stringify(["spell", "close_cast"])) && JSON.stringify(spw.talents.bind_the_presence.type.tags) === JSON.stringify(["spell", "concentration"]) && JSON.stringify(spw.talents.spirit_strike.type.tags) === JSON.stringify(["spell", "v"]) && JSON.stringify(spw.talents.spirit_courtesy.type.tags) === JSON.stringify(["spell", "subtle"]) && spw.talents.hold_your_ground.type.tags.length === 0);
const spwCostOld = (k) => spw.retired_talents[k].cost, spwCostNew = (k) => spw.talents[k].cost;
const spwBase = (xp) => ({ char_creation_lock: "1", primary_career: "spirit_warden", primary_career_xp_spent: String(xp) });
const spwtick = (...ks) => Object.fromEntries(ks.map(k => [`spirit_warden_${k}`, "1"]));
const spwBox = (k) => STORE[`used_scene_spirit_warden_${k}`] === "1" || STORE[`used_session_spirit_warden_${k}`] === "1";
const spwTier = () => rows().filter(r => !isNet(r));
const spwRefund = () => spwTier().reduce((a, r) => a + +(r.log_detail.match(/- (\d+) XP refunded/) || [])[1], 0);
/* Character A as built in the sandbox: Spirit Warden primary, every Tier 1 to 4 talent of the old tree and Sanctify the Ground (280 XP of ticks, stored as 275 once the free first Tier 1 pick is taken off), with used boxes set on talents of the old tree. */
const SPW_A = SPW_OLD.filter(k => spw.retired_talents[k].tier <= 4).concat("sanctify_the_ground");
const SPW_A_XP = SPW_A.reduce((a, k) => a + spwCostOld(k), 0);
reset({ ...spwBase(SPW_A_XP - 5), ...spwtick(...SPW_A), used_scene_spirit_warden_basic_ritual_circle: "1", used_session_spirit_warden_sanctify_the_ground: "1", used_session_spirit_warden_domain_resonance_circle: "1" });
run();
eq("SW1 the sandbox character: all twenty-one old ticks are cleared and no new talent is ticked", [SPW_A.map(k => STORE[`spirit_warden_${k}`]), SPW_NEW.map(k => STORE[`spirit_warden_${k}`] || "0")], [SPW_A.map(() => "0"), SPW_NEW.map(() => "0")]);
eq("SW1b five tier rows, every one 'talent retired', refunding 25 + 50 + 75 + 100 + 30 = 280 XP", [spwTier().map(gdetail).sort(), spwRefund(), SPW_A_XP], [["1R", "2R", "3R", "4R", "5R"], 280, 280]);
eq("SW1c the used boxes of the retired talents are zeroed", [spwBox("basic_ritual_circle"), spwBox("sanctify_the_ground"), spwBox("domain_resonance_circle")], [false, false, false]);
eq("SW1d the net row reads 275 -> -5 (-280): a primary career stores its ticks less the free first Tier 1 pick, so the sandbox figure is 275, and the figure lands on that same -5 base as every other primary career once the tree is empty", [netRows().map(r => r.log_detail), STORE.primary_career_xp_spent], [[`${netLabel()}: ${SPW_A_XP - 5} -> -5 (-280)`], "-5"]);
const afterSpw = JSON.stringify(STORE), nSpw = rows().length; run();
eq("SW1e idempotent: a second pass writes no row and changes nothing", [JSON.stringify(STORE), rows().length], [afterSpw, nSpw]);
/* A character who never held an old talent is not written a row. */
reset({ ...spwBase(0), ...spwtick("spirit_companion", "companions_senses") }); run();
eq("SW2 a new-tree character is left alone", [STORE.spirit_warden_spirit_companion, STORE.spirit_warden_companions_senses, rows().length], ["1", "1", 0]);
/* The new tree walk: every chain is legal link by link. */
const spwchain = (label, ch) => { reset({ ...spwBase(0), ...spwtick(...ch) }); run(); eq(label, [ch.map(k => STORE[`spirit_warden_${k}`]), rows().length], [ch.map(() => "1"), 0]); };
spwchain("SW3 the Companion chain, Tier 1 to the capstone", ["spirit_companion", "companions_senses", "deepened_bond", "practiced_partnership", "true_partnership"]);
spwchain("SW3b the Courtesy chain", ["spirit_courtesy", "shared_audience", "borrowed_aspect", "shared_blessing", "greater_accord"]);
spwchain("SW3c the Strike chain", ["spirit_strike", "reveal_presence", "bind_the_presence", "sever_the_working", "banish_the_hostile"]);
spwchain("SW3d the Hold Your Ground chain", ["hold_your_ground", "break_the_influence", "take_the_blow", "shared_resolve", "spirit_guardian"]);
spwchain("SW3e the Mend chain", ["mend_spirit", "shelter_the_displaced", "practiced_mending", "preserve_the_spirit", "restore_the_spirit"]);
/* A gate binds: a talent ticked without its own link is unticked as unmet. */
reset({ ...spwBase(0), ...spwtick("spirit_companion", "shared_audience") }); run();
eq("SW4 Shared Audience without Spirit Courtesy is unticked as unmet even with another Tier 1 talent ticked", [STORE.spirit_warden_shared_audience, STORE.spirit_warden_spirit_companion, spwTier().map(gdetail)], ["0", "1", ["2U"]]);
reset({ ...spwBase(0), ...spwtick("spirit_companion", "companions_senses", "deepened_bond", "practiced_partnership", "greater_accord") }); run();
eq("SW4b a capstone on another chain's Tier 4 is unticked as unmet", [STORE.spirit_warden_greater_accord, STORE.spirit_warden_practiced_partnership, spwTier().map(gdetail), spwRefund()], ["0", "1", ["5U"], 30]);
reset({ ...spwBase(0), ...spwtick("spirit_companion", "companions_senses", "deepened_bond", "practiced_partnership", "true_partnership", "spirit_strike", "reveal_presence", "bind_the_presence", "sever_the_working", "banish_the_hostile") }); run();
eq("SW5 two capstones: the one-capstone rule is a lock on the UI, not a reconciler rule, so both stay and no row is written", [STORE.spirit_warden_true_partnership, STORE.spirit_warden_banish_the_hostile, rows().length], ["1", "1", 0]);
/* A character holding an old talent beside a legal new chain: only the old one goes. */
reset({ ...spwBase(5 + 10 + 5), ...spwtick("basic_ritual_circle", "spirit_companion", "companions_senses") }); run();
eq("SW6 an old Tier 1 talent beside a legal new chain: the old tick is cleared, the new ones stay, 5 XP is refunded", [STORE.spirit_warden_basic_ritual_circle, STORE.spirit_warden_spirit_companion, STORE.spirit_warden_companions_senses, spwTier().map(gdetail), spwRefund()], ["0", "1", "1", ["1R"], 5]);

/* ── G16. Combat Engineer: Deadzone Entry retired, Breach and Advance new at Tier 2, one cadence flip, two economy changes, on the real data ── */
const cen = CDM.combat_engineer;
check("CE0 Combat Engineer retires nothing (Deadzone Entry is back under its own name), has no Breach and Advance, and carries the 3.261219 source (stamped 2026-12-09 for Hijack Protocol's counter, re-stamped 2026-12-19 for the Deadzone Entry ruling)", cen?.name === "Combat Engineer" && Object.keys(cen?.retired_talents || {}).length === 0 && !cen?.talents?.breach_and_advance && !!cen?.talents?.deadzone_entry && cen.source?.version === "3.261219" && cen.source?.date === "2026-12-19", JSON.stringify([Object.keys(cen?.retired_talents || {}), cen?.source]));
check("CE0b twenty-five talents, five to each of five tiers at 5, 10, 15, 20 and 30 XP; five capstones, all Tier 5; the file lists no tag, so every talent stores an empty list",
  Object.keys(cen?.talents || {}).length === 25 && [1, 2, 3, 4, 5].every(n => Object.values(cen.talents).filter(t => t.tier === n).length === 5 && Object.values(cen.talents).filter(t => t.tier === n).every(t => t.cost === [0, 5, 10, 15, 20, 30][n]))
  && Object.keys(cen.talents).filter(k => cen.talents[k].capstone).sort().join() === "catastrophe_buffer,failsafe_codex,field_constructor,master_of_collapse,system_subjugation" && Object.values(cen.talents).filter(t => t.capstone).every(t => t.tier === 5)
  && Object.values(cen.talents).every(t => Array.isArray(t.type?.tags) && t.type.tags.length === 0));
check("CE0c Deadzone Entry (Combat Engineer): Tier 2, 10 XP, Passive, no Strain, once per scene, gated on Breachfinder's Eye; the rules text is the book's (Volume I Revision 1.2 since 2026-12-27, Todo 59; the December 8 text before): move one Range Band as part of that Maneuver, other movement restrictions and terrain damage still apply",
  JSON.stringify(cen?.talents?.deadzone_entry?.type) === JSON.stringify({ economy: "passive", tags: [] }) && cen.talents.deadzone_entry.tier === 2 && cen.talents.deadzone_entry.cost === 10 && cen.talents.deadzone_entry.strain === "" && cen.talents.deadzone_entry.usage_limit === "scene" && cen.talents.deadzone_entry.prerequisite === "breachfinders_eye" && /^Type: Passive .* Usage: 1\/Scene .* move one Range Band as part of that Maneuver, without spending another Maneuver\..*Other movement restrictions and any damage caused by the terrain still apply\.$/.test(TRANS["career_combat_engineer_deadzone_entry_rules-u"] || ""), JSON.stringify(cen?.talents?.deadzone_entry));
check("CE0d no gate changed: every Tier 2 to 5 talent is gated as before (Auto-Repair Subroutines on Reactive Primer or Power Splice, Reactive Tune-Up on Field Fix or Improvised Expertise, every other on one talent of the tier below); Field Constructor's single prerequisite is a string; no AND list and no tier count",
  Object.values(cen?.talents || {}).filter(t => t.tier === 1).every(t => !t.prerequisite) && Object.values(cen.talents).every(t => !t.prerequisiteAll && !t.prerequisiteAny)
  && JSON.stringify([...cen.talents.auto_repair_subroutines.prerequisite].sort()) === JSON.stringify(["power_splice", "reactive_primer"]) && JSON.stringify([...cen.talents.reactive_tune_up.prerequisite].sort()) === JSON.stringify(["field_fix", "improvised_expertise"])
  && cen.talents.field_constructor.prerequisite === "auto_repair_subroutines"
  && Object.keys(cen.talents).filter(k => !["auto_repair_subroutines", "reactive_tune_up"].includes(k) && cen.talents[k].tier > 1).every(k => typeof cen.talents[k].prerequisite === "string" && cen.talents[cen.talents[k].prerequisite]?.tier === cen.talents[k].tier - 1));
check("CE0e Auto-Repair Subroutines is now once per scene; Precision Override and Saboteur's Signature become Free Actions; Hijack Protocol stores 1 Strain (first round free, 2026-12-09); thirteen scene talents, twelve session, Hijack Protocol the only counter",
  cen?.talents?.auto_repair_subroutines?.usage_limit === "scene" && ["precision_override", "saboteurs_signature"].every(k => cen.talents[k].type.economy === "free_action") && cen.talents.hijack_protocol.strain === "1" && cen.talents.hijack_protocol.usage_first_free === true
  && Object.keys(cen.talents).filter(k => cen.talents[k].usage_limit === "scene").length === 13 && Object.keys(cen.talents).filter(k => cen.talents[k].usage_limit === "session").length === 12 && Object.keys(cen.talents).filter(k => cen.talents[k].usage_tracker).join() === "hijack_protocol"
  && cen.talents.failsafe_architect.strain === "2" && cen.talents.field_constructor.strain === "1d4" && cen.talents.master_of_collapse.strain === "1d6");
const cenCost = (k) => (cen.talents[k] || (cen.retired_talents || {})[k]).cost;
const cenBase = (xp) => ({ char_creation_lock: "1", primary_career: "combat_engineer", primary_career_xp_spent: String(xp) });
const centick = (...ks) => Object.fromEntries(ks.map(k => [`combat_engineer_${k}`, "1"]));
const cenBox = (k) => STORE[`used_scene_combat_engineer_${k}`] === "1" || STORE[`used_session_combat_engineer_${k}`] === "1";
const cenTier = () => rows().filter(r => !isNet(r));
const cenRefund = () => cenTier().reduce((a, r) => a + +(r.log_detail.match(/- (\d+) XP refunded/) || [])[1], 0);
/* Character A as built in the sandbox before the rename: Combat Engineer as the primary career, all twenty Tier 1 to 4 talents (Deadzone Entry in) plus Field Constructor; four used boxes. Deadzone Entry is a live talent again, so nothing here is retired. */
const CEN_A = [...Object.keys(cen.talents).filter(k => cen.talents[k].tier <= 4), "field_constructor"].sort();
const CEN_XP = CEN_A.reduce((a, k) => a + cenCost(k), 0);
reset({ ...cenBase(CEN_XP - 5), ...centick(...CEN_A), used_scene_combat_engineer_deadzone_entry: "1", used_scene_combat_engineer_reactive_scaffold: "1", used_session_combat_engineer_auto_repair_subroutines: "1", used_session_combat_engineer_hijack_protocol: "1" });
run();
eq("CE1 the sandbox character: all twenty-one ticks, Deadzone Entry included, stay as they were, and no Breach and Advance tick appears", [CEN_A.map(k => STORE[`combat_engineer_${k}`]), STORE.combat_engineer_breach_and_advance || "0"], [CEN_A.map(() => "1"), "0"]);
eq("CE1b no tier row and no refund: the total stays at the sandbox figure", [cenTier().map(gdetail), cenRefund(), netRows().length, STORE.primary_career_xp_spent], [[], 0, 0, String(CEN_XP - 5)]);
eq("CE1c every used box stays, Deadzone Entry's included", [cenBox("deadzone_entry"), STORE.used_scene_combat_engineer_reactive_scaffold, STORE.used_session_combat_engineer_hijack_protocol, STORE.used_session_combat_engineer_auto_repair_subroutines], [true, "1", "1", "1"]);
const afterCen = JSON.stringify(STORE), nCen = rows().length; run();
eq("CE2 idempotent", [JSON.stringify(STORE), rows().length], [afterCen, nCen]);
/* A character who holds only Deadzone Entry and its gate. */
reset({ ...cenBase(10), ...centick("breachfinders_eye", "deadzone_entry") }); run();
eq("CE3 Deadzone Entry beside Breachfinder's Eye: both ticks stay, no row, no refund", [STORE.combat_engineer_deadzone_entry, STORE.combat_engineer_breachfinders_eye, cenTier().map(gdetail), cenRefund()], ["1", "1", [], 0]);
/* The new tree is legal. */
const censtays = (label, ticked) => { reset({ ...cenBase(0), ...centick(...ticked) }); run(); eq(label, ticked.map(k => STORE[`combat_engineer_${k}`]), ticked.map(() => "1")); eq(label + " (no row)", rows().length, 0); };
censtays("CE4 Deadzone Entry through Breachfinder's Eye", ["breachfinders_eye", "deadzone_entry"]);
censtays("CE4b Field Constructor through Reactive Primer", ["rapid_jury_rig", "rigged_countermeasure", "reactive_primer", "auto_repair_subroutines", "field_constructor"]);
censtays("CE4c Auto-Repair Subroutines through Power Splice alone, the other half of its OR pair", ["improvised_expertise", "reactive_tune_up", "power_splice", "auto_repair_subroutines"]);
censtays("CE4d Master of Collapse through the Structural chain", ["breachfinders_eye", "structural_familiarity", "structural_collapse", "collapse_engineer", "master_of_collapse"]);
censtays("CE4e System Subjugation through the Quick Bypass chain", ["quick_bypass", "precision_override", "tactical_recompiler", "hijack_protocol", "system_subjugation"]);
censtays("CE4f Failsafe Codex and Catastrophe Buffer on one Failsafe Architect line (the one-capstone rule is the sheet's lock, not the reconciler's)", ["rapid_jury_rig", "rigged_countermeasure", "reactive_scaffold", "failsafe_architect", "failsafe_codex"]);
/* Gates still bind. */
reset({ ...cenBase(0), ...centick("deadzone_entry") }); run();
eq("CE5 Deadzone Entry without Breachfinder's Eye is unticked as unmet at Tier 2", [STORE.combat_engineer_deadzone_entry, cenTier().map(gdetail)], ["0", ["2U"]]);
/* No migration ships for the rename (only test characters held Breach and Advance), so a stored tick on the old attr is simply unknown: left in the store, never counted, never logged. */
reset({ ...cenBase(0), ...centick("breachfinders_eye", "breach_and_advance") }); run();
eq("CE5d a leftover Breach and Advance tick is ignored: it stays stored, earns no XP and writes no row", [STORE.combat_engineer_breach_and_advance, cenTier().map(gdetail), STORE.primary_career_xp_spent], ["1", [], "0"]);
reset({ ...cenBase(0), ...centick("field_fix", "reactive_tune_up", "field_constructor") }); run();
eq("CE5b Field Constructor without Auto-Repair Subroutines is unticked as unmet at Tier 5", [STORE.combat_engineer_field_constructor, STORE.combat_engineer_reactive_tune_up, cenTier().map(gdetail)], ["0", "1", ["5U"]]);
reset({ ...cenBase(0), ...centick("breachfinders_eye", "structural_familiarity", "structural_collapse", "collapse_engineer", "system_subjugation") }); run();
eq("CE5c a capstone on another line's Tier 4 is unticked as unmet", [STORE.combat_engineer_system_subjugation, STORE.combat_engineer_collapse_engineer, cenTier().map(gdetail)], ["0", "1", ["5U"]]);


/* ── G17. Faceman: two retired talents, two new ones on one line, a capstone re-gated, a gate widened, seven economy changes, three Strain changes, on the real data ── */
const fm = CDM.faceman;
check("FM0 Faceman retires exactly Everyone Watches You Bleed and All Eyes, No Cover and carries the 2026-12-24 source (Etiquette (Specify) list, Todo 125; the talents are the 2026-11-01 rewrite)", fm?.name === "Faceman" && Object.keys(fm?.retired_talents || {}).sort().join() === "all_eyes_no_cover,everyone_watches_you_bleed" && !fm?.talents?.everyone_watches_you_bleed && !fm?.talents?.all_eyes_no_cover && fm.source?.version === "3.261224" && fm.source?.date === "2026-12-24", JSON.stringify([Object.keys(fm?.retired_talents || {}), fm?.source]));
check("FM0b twenty-five talents, five to each of five tiers at 5, 10, 15, 20 and 30 XP; five capstones, all Tier 5; the file lists no tag, so every talent stores an empty list",
  Object.keys(fm?.talents || {}).length === 25 && [1, 2, 3, 4, 5].every(n => Object.values(fm.talents).filter(t => t.tier === n).length === 5 && Object.values(fm.talents).filter(t => t.tier === n).every(t => t.cost === [0, 5, 10, 15, 20, 30][n]))
  && Object.keys(fm.talents).filter(k => fm.talents[k].capstone).sort().join() === "dead_man_walking,no_second_chances,the_exit_was_always_there,the_long_con,the_perfect_setup" && Object.values(fm.talents).filter(t => t.capstone).every(t => t.tier === 5)
  && Object.values(fm.talents).every(t => Array.isArray(t.type?.tags) && t.type.tags.length === 0));
check("FM0c Take the Heat and Break Their Confidence are new: Tier 3 at 15 XP (Reaction, 1 Strain) gated on Follow My Lead, and Tier 4 at 20 XP (Action, 2 Strain) gated on Take the Heat, both once per scene",
  fm?.talents?.take_the_heat?.tier === 3 && fm.talents.take_the_heat.cost === 15 && fm.talents.take_the_heat.type.economy === "reaction" && fm.talents.take_the_heat.strain === "1" && fm.talents.take_the_heat.usage_limit === "scene" && fm.talents.take_the_heat.prerequisite === "follow_my_lead"
  && fm.talents.break_their_confidence.tier === 4 && fm.talents.break_their_confidence.cost === 20 && fm.talents.break_their_confidence.type.economy === "action" && fm.talents.break_their_confidence.strain === "2" && fm.talents.break_their_confidence.usage_limit === "scene" && fm.talents.break_their_confidence.prerequisite === "take_the_heat");
check("FM0d Dead Man Walking now needs Break Their Confidence; Force the Tell now needs Control the Narrative or Slip the Moment (an OR list); no AND list and no tier count anywhere; every other Tier 2 to 5 talent is gated on one talent of the tier below",
  fm?.talents?.dead_man_walking?.prerequisite === "break_their_confidence" && JSON.stringify([...fm.talents.force_the_tell.prerequisite].sort()) === JSON.stringify(["control_the_narrative", "slip_the_moment"])
  && Object.values(fm.talents).every(t => !t.prerequisiteAll && !t.prerequisiteAny) && Object.values(fm.talents).filter(t => t.tier === 1).every(t => !t.prerequisite)
  && Object.keys(fm.talents).filter(k => k !== "force_the_tell" && fm.talents[k].tier > 1).every(k => typeof fm.talents[k].prerequisite === "string" && fm.talents[fm.talents[k].prerequisite]?.tier === fm.talents[k].tier - 1));
check("FM0e economy changes (Speak Their Language free_action, Familiar Signals action, Follow My Lead free_action, Keep It Messy reaction, False Opening maneuver, Burn the Opening free_action, Force the Tell maneuver), the three 1d4 to 1 Strain changes, nineteen scene talents, five session, Read the Gate none, no counter",
  [["speak_their_language", "free_action"], ["familiar_signals", "action"], ["follow_my_lead", "free_action"], ["keep_it_messy", "reaction"], ["false_opening", "maneuver"], ["burn_the_opening", "free_action"], ["force_the_tell", "maneuver"]].every(([k, e]) => fm?.talents?.[k]?.type?.economy === e)
  && ["false_opening", "slip_the_moment", "burn_the_opening"].every(k => fm.talents[k].strain === "1") && fm.talents.break_their_rhythm.strain === "1d4"
  && Object.keys(fm.talents).filter(k => fm.talents[k].usage_limit === "scene").length === 19 && Object.keys(fm.talents).filter(k => fm.talents[k].usage_limit === "session").length === 5 && !fm.talents.read_the_gate.usage_limit && !Object.values(fm.talents).some(t => t.usage_tracker));
const fmCost = (k) => (fm.talents[k] || fm.retired_talents[k]).cost;
const fmBase = (xp) => ({ char_creation_lock: "1", primary_career: "faceman", primary_career_xp_spent: String(xp) });
const fmtick = (...ks) => Object.fromEntries(ks.map(k => [`faceman_${k}`, "1"]));
const fmBox = (k) => STORE[`used_scene_faceman_${k}`] === "1" || STORE[`used_session_faceman_${k}`] === "1";
const fmTier = () => rows().filter(r => !isNet(r));
const fmRefund = () => fmTier().reduce((a, r) => a + +(r.log_detail.match(/- (\d+) XP refunded/) || [])[1], 0);
/* Character A as built in the sandbox: Faceman as the primary career, all twenty Tier 1 to 4 talents of the old tree (the two new ones not yet existing) plus Dead Man Walking; every scene used box and Dead Man Walking's session box ticked. */
const FM_A = [...Object.keys(fm.talents).filter(k => fm.talents[k].tier <= 4 && !["take_the_heat", "break_their_confidence"].includes(k)), "everyone_watches_you_bleed", "all_eyes_no_cover", "dead_man_walking"].sort();
const FM_XP = FM_A.reduce((a, k) => a + fmCost(k), 0);
const FM_GOES = ["everyone_watches_you_bleed", "all_eyes_no_cover", "dead_man_walking"];
const FM_SCENE_A = FM_A.filter(k => (fm.talents[k] || fm.retired_talents[k]).usage_limit === "scene");
reset({ ...fmBase(FM_XP - 5), ...fmtick(...FM_A), ...Object.fromEntries(FM_SCENE_A.map(k => [`used_scene_faceman_${k}`, "1"])), used_session_faceman_dead_man_walking: "1" });
run();
eq("FM1 the sandbox character: both retired ticks go and Dead Man Walking goes as unmet; the other eighteen ticks stay and neither new talent is ticked", [FM_GOES.map(k => STORE[`faceman_${k}`]), FM_A.filter(k => !FM_GOES.includes(k)).map(k => STORE[`faceman_${k}`]), STORE.faceman_take_the_heat || "0", STORE.faceman_break_their_confidence || "0"], [FM_GOES.map(() => "0"), FM_A.filter(k => !FM_GOES.includes(k)).map(() => "1"), "0", "0"]);
eq("FM1b three tier rows (Tier 3 retired, Tier 4 retired, Tier 5 unmet) refund 15 + 20 + 30 = 65 XP, and the sandbox total is 275 + 5", [fmTier().map(gdetail).sort(), fmRefund(), FM_XP], [["3R", "4R", "5U"], 65, 280]);
eq("FM1c the used boxes of the three that go are zeroed; every surviving scene box is still ticked", [FM_GOES.map(fmBox), FM_SCENE_A.filter(k => !FM_GOES.includes(k)).map(k => STORE[`used_scene_faceman_${k}`])], [[false, false, false], FM_SCENE_A.filter(k => !FM_GOES.includes(k)).map(() => "1")]);
eq("FM1d the net row reads 275 -> 210 (-65) and the primary career figure follows", [netRows().map(r => r.log_detail), STORE.primary_career_xp_spent], [[`${netLabel()}: ${FM_XP - 5} -> ${FM_XP - 70} (-65)`], String(FM_XP - 70)]);
const afterFm = JSON.stringify(STORE), nFm = rows().length; run();
eq("FM2 idempotent", [JSON.stringify(STORE), rows().length], [afterFm, nFm]);
/* The old line alone. */
reset({ ...fmBase(10 + 5), ...fmtick("plausible_presence", "follow_my_lead", "everyone_watches_you_bleed", "all_eyes_no_cover") }); run();
eq("FM3 the old Tier 3 and Tier 4 talents beside a legal Tier 1 and Tier 2 go; 35 XP refunded", [fmTier().map(gdetail).sort(), fmRefund(), STORE.faceman_follow_my_lead, STORE.faceman_plausible_presence], [["3R", "4R"], 35, "1", "1"]);
/* The new tree is legal. */
const fmstays = (label, ticked) => { reset({ ...fmBase(0), ...fmtick(...ticked) }); run(); eq(label, ticked.map(k => STORE[`faceman_${k}`]), ticked.map(() => "1")); eq(label + " (no row)", rows().length, 0); };
fmstays("FM4 the new line through to Dead Man Walking", ["plausible_presence", "follow_my_lead", "take_the_heat", "break_their_confidence", "dead_man_walking"]);
fmstays("FM4b Force the Tell through Control the Narrative alone, the alternative the widened gate added", ["set_the_tone", "keep_it_messy", "control_the_narrative", "force_the_tell"]);
fmstays("FM4c Force the Tell through Slip the Moment alone, as before", ["set_the_tone", "keep_it_messy", "slip_the_moment", "force_the_tell"]);
fmstays("FM4d The Long Con on Force the Tell", ["set_the_tone", "keep_it_messy", "control_the_narrative", "force_the_tell", "the_long_con"]);
fmstays("FM4e No Second Chances through the False Opening line", ["read_the_gate", "adopt_the_angle", "false_opening", "lock_the_mistake", "no_second_chances"]);
/* Gates still bind. */
reset({ ...fmBase(0), ...fmtick("take_the_heat") }); run();
eq("FM5 Take the Heat without Follow My Lead is unticked as unmet at Tier 3", [STORE.faceman_take_the_heat, fmTier().map(gdetail)], ["0", ["3U"]]);
reset({ ...fmBase(0), ...fmtick("plausible_presence", "follow_my_lead", "break_their_confidence") }); run();
eq("FM5b Break Their Confidence without Take the Heat is unticked as unmet at Tier 4", [STORE.faceman_break_their_confidence, STORE.faceman_follow_my_lead, fmTier().map(gdetail)], ["0", "1", ["4U"]]);
reset({ ...fmBase(0), ...fmtick("plausible_presence", "follow_my_lead", "take_the_heat", "dead_man_walking") }); run();
eq("FM5c Dead Man Walking without Break Their Confidence is unticked as unmet at Tier 5, whatever else is ticked", [STORE.faceman_dead_man_walking, STORE.faceman_take_the_heat, fmTier().map(gdetail)], ["0", "1", ["5U"]]);
reset({ ...fmBase(0), ...fmtick("set_the_tone", "keep_it_messy", "force_the_tell") }); run();
eq("FM5d Force the Tell with neither alternative is unticked as unmet at Tier 4", [STORE.faceman_force_the_tell, fmTier().map(gdetail)], ["0", ["4U"]]);


/* ── G18. Marksman: no talent retired or added, one gate widened, eight economy changes, every tag emptied, on the real data ── */
const mk = CDM.marksman;
check("MK0 Marksman retires nothing and carries the 2026-11-01 source", mk?.name === "Marksman" && !(Object.keys(mk?.retired_talents || {}).length) && mk?.source?.version === "3.261101" && mk?.source?.date === "2026-11-01");
check("MK0b twenty-five talents, five to each of five tiers at 5, 10, 15, 20 and 30 XP; five capstones, all Tier 5; the file lists no tag, so every talent stores an empty list",
  Object.keys(mk?.talents || {}).length === 25 && [1, 2, 3, 4, 5].every(n => Object.values(mk.talents).filter(t => t.tier === n).length === 5 && Object.values(mk.talents).filter(t => t.tier === n).every(t => t.cost === [0, 5, 10, 15, 20, 30][n]))
  && Object.keys(mk.talents).filter(k => mk.talents[k].capstone).sort().join() === "dead_line,ghost_window,impossible_shot,kill_confirmed,overwatch_architect" && Object.values(mk.talents).filter(t => t.capstone).every(t => t.tier === 5)
  && Object.values(mk.talents).every(t => Array.isArray(t.type?.tags) && t.type.tags.length === 0));
check("MK0c Counter Sniper Protocol now needs Advanced Spotter Doctrine or Glint Trap (an OR list); no AND list and no tier count anywhere; every other Tier 2 to 5 talent is gated on one talent of the tier below",
  JSON.stringify([...mk.talents.counter_sniper_protocol.prerequisite].sort()) === JSON.stringify(["advanced_spotter_doctrine", "glint_trap"])
  && Object.values(mk.talents).every(t => !t.prerequisiteAll && !t.prerequisiteAny) && Object.values(mk.talents).filter(t => t.tier === 1).every(t => !t.prerequisite)
  && Object.keys(mk.talents).filter(k => k !== "counter_sniper_protocol" && mk.talents[k].tier > 1).every(k => typeof mk.talents[k].prerequisite === "string" && mk.talents[mk.talents[k].prerequisite]?.tier === mk.talents[k].tier - 1));
check("MK0d eight economy changes (Kill Chain, Lockdown Shot, Through and Through, Windcall, Ricochet Geometry and Kill Confirmed free_action; Range Gate passive; Dead Line action), Strain unchanged, sixteen scene talents, six session, no counter",
  [["kill_chain", "free_action"], ["lockdown_shot", "free_action"], ["through_and_through", "free_action"], ["windcall", "free_action"], ["ricochet_geometry", "free_action"], ["kill_confirmed", "free_action"], ["range_gate", "passive"], ["dead_line", "action"]].every(([k, e]) => mk?.talents?.[k]?.type?.economy === e)
  && mk.talents.kill_chain.strain === "1" && mk.talents.lockdown_shot.strain === "1" && mk.talents.through_and_through.strain === "1d4" && mk.talents.dead_line.strain === "1d4"
  && Object.keys(mk.talents).filter(k => mk.talents[k].usage_limit === "scene").length === 16 && Object.keys(mk.talents).filter(k => mk.talents[k].usage_limit === "session").length === 6 && !Object.values(mk.talents).some(t => t.usage_tracker));
const mkBase = (xp) => ({ char_creation_lock: "1", primary_career: "marksman", primary_career_xp_spent: String(xp) });
const mktick = (...ks) => Object.fromEntries(ks.map(k => [`marksman_${k}`, "1"]));
/* Character A as built in the sandbox: Marksman as the primary career, all twenty Tier 1 to 4 talents plus Dead Line; every scene used box and both session boxes ticked. */
const MK_A = [...Object.keys(mk.talents).filter(k => mk.talents[k].tier <= 4), "dead_line"].sort();
const MK_XP = MK_A.reduce((a, k) => a + mk.talents[k].cost, 0);
const MK_SCENE_A = MK_A.filter(k => mk.talents[k].usage_limit === "scene");
reset({ ...mkBase(MK_XP - 5), ...mktick(...MK_A), ...Object.fromEntries(MK_SCENE_A.map(k => [`used_scene_marksman_${k}`, "1"])), used_session_marksman_counter_sniper_protocol: "1", used_session_marksman_dead_line: "1" });
run();
eq("MK1 the sandbox character is legal under the new tree: every tick stays, no Change Log row, XP unchanged at 275", [MK_A.map(k => STORE[`marksman_${k}`]), rows().length, STORE.primary_career_xp_spent], [MK_A.map(() => "1"), 0, String(MK_XP - 5)]);
eq("MK1b all sixteen scene boxes and both session boxes are still ticked", [MK_SCENE_A.length, MK_SCENE_A.map(k => STORE[`used_scene_marksman_${k}`]), STORE.used_session_marksman_counter_sniper_protocol, STORE.used_session_marksman_dead_line], [16, MK_SCENE_A.map(() => "1"), "1", "1"]);
const afterMk = JSON.stringify(STORE), nMk = rows().length; run();
eq("MK2 idempotent", [JSON.stringify(STORE), rows().length], [afterMk, nMk]);
/* The widened gate. */
const mkstays = (label, ticked) => { reset({ ...mkBase(0), ...mktick(...ticked) }); run(); eq(label, ticked.map(k => STORE[`marksman_${k}`]), ticked.map(() => "1")); eq(label + " (no row)", rows().length, 0); };
mkstays("MK3 Counter Sniper Protocol through Glint Trap alone, the alternative the widened gate added", ["measured_distance", "counter_sniper_drill", "glint_trap", "counter_sniper_protocol"]);
mkstays("MK3b Counter Sniper Protocol through Advanced Spotter Doctrine alone, as before", ["measured_distance", "counter_sniper_drill", "advanced_spotter_doctrine", "counter_sniper_protocol"]);
mkstays("MK3c Ghost Window through Aim Lock and Ghillie Mastery", ["braced_position", "relocation_drill", "ghillie_mastery", "aim_lock", "ghost_window"]);
/* Gates still bind. */
reset({ ...mkBase(0), ...mktick("measured_distance", "counter_sniper_drill", "counter_sniper_protocol") }); run();
eq("MK4 Counter Sniper Protocol with neither alternative is unticked as unmet at Tier 4", [STORE.marksman_counter_sniper_protocol, STORE.marksman_counter_sniper_drill, fmTier().map(gdetail)], ["0", "1", ["4U"]]);
reset({ ...mkBase(0), ...mktick("braced_position", "relocation_drill", "ghillie_mastery", "ghost_window") }); run();
eq("MK4b Ghost Window without Aim Lock is unticked as unmet at Tier 5", [STORE.marksman_ghost_window, STORE.marksman_ghillie_mastery, fmTier().map(gdetail)], ["0", "1", ["5U"]]);

/* ── G19. Operator: no talent retired or added, five Session-to-Scene changes, eight economy changes, every tag emptied, on the real data ── */
const op = CDM.operator;
check("OP0 Operator retires nothing and carries the 2026-11-01 source", op?.name === "Operator" && !(Object.keys(op?.retired_talents || {}).length) && op?.source?.version === "3.261101" && op?.source?.date === "2026-11-01", JSON.stringify(op?.source));
check("OP0b twenty-five talents, five to each of five tiers at 5, 10, 15, 20 and 30 XP; five capstones, all Tier 5; the file lists no tag, so every talent stores an empty list",
  Object.keys(op?.talents || {}).length === 25 && [1, 2, 3, 4, 5].every(n => Object.values(op.talents).filter(t => t.tier === n).length === 5 && Object.values(op.talents).filter(t => t.tier === n).every(t => t.cost === [0, 5, 10, 15, 20, 30][n]))
  && Object.keys(op.talents).filter(k => op.talents[k].capstone).sort().join() === "hard_exit_protocol,last_man_doctrine,shatterpoint_protocol,tactical_lock_in,zeroed_vector_killbox" && Object.values(op.talents).filter(t => t.capstone).every(t => t.tier === 5)
  && Object.values(op.talents).every(t => Array.isArray(t.type?.tags) && t.type.tags.length === 0));
const opOr = (k) => JSON.stringify([...(op.talents[k].prerequisite || [])].sort());
check("OP0c gates unchanged: Endurance Conditioning needs any one Tier 2 talent (a tier count); Hard Exit Protocol, Shatterpoint Protocol and Tactical Lock-In are OR pairs; no AND list; every other Tier 2 to 5 talent is gated on one talent of the tier below",
  JSON.stringify(op.talents.endurance_conditioning.prerequisiteAny) === JSON.stringify({ tier: 2, count: 1 }) && !op.talents.endurance_conditioning.prerequisite
  && opOr("hard_exit_protocol") === JSON.stringify(["grim_resolve", "tactical_apex"]) && opOr("shatterpoint_protocol") === JSON.stringify(["combat_presence", "precision_reacquired"]) && opOr("tactical_lock_in") === JSON.stringify(["combat_presence", "kinetic_retaliation"])
  && Object.values(op.talents).every(t => !t.prerequisiteAll) && Object.values(op.talents).filter(t => t.tier === 1).every(t => !t.prerequisite)
  && Object.keys(op.talents).filter(k => !["endurance_conditioning", "hard_exit_protocol", "shatterpoint_protocol", "tactical_lock_in"].includes(k) && op.talents[k].tier > 1).every(k => typeof op.talents[k].prerequisite === "string" && op.talents[op.talents[k].prerequisite]?.tier === op.talents[k].tier - 1));
check("OP0d eight economy changes (Fire and Fade, Rapid Clearance, Deadzone Entry, Sweep and Reposition, Precision Reacquired, Tactical Apex and Shatterpoint Protocol free_action; Zeroed Vector Killbox maneuver) and Strain unchanged",
  [["fire_and_fade", "free_action"], ["rapid_clearance", "free_action"], ["deadzone_entry", "free_action"], ["sweep_and_reposition", "free_action"], ["precision_reacquired", "free_action"], ["tactical_apex", "free_action"], ["shatterpoint_protocol", "free_action"], ["zeroed_vector_killbox", "maneuver"]].every(([k, e]) => op.talents[k].type.economy === e)
  && op.talents.fire_and_fade.strain === "1d4" && op.talents.suppression_discipline.strain === "1" && op.talents.grim_resolve.strain === "2" && op.talents.hard_exit_protocol.strain === "1d6" && op.talents.zeroed_vector_killbox.strain === "1d6" && !op.talents.quickdraw.strain);
check("OP0e Suppression Discipline, Deadzone Entry, Hard-Coded Reflexes, Saturation Fire and Tactical Apex moved from Session to Scene: twelve scene, nine session, four with no limit",
  ["suppression_discipline", "deadzone_entry", "hard_coded_reflexes", "saturation_fire", "tactical_apex"].every(k => op.talents[k].usage_limit === "scene")
  && Object.values(op.talents).filter(t => t.usage_limit === "scene").length === 12 && Object.values(op.talents).filter(t => t.usage_limit === "session").length === 9 && Object.values(op.talents).filter(t => !t.usage_limit).length === 4);
const opBase = (xp) => ({ char_creation_lock: "1", primary_career: "operator", primary_career_xp_spent: String(xp) });
const optick = (...ks) => Object.fromEntries(ks.map(k => [`operator_${k}`, "1"]));
/* Character A as built in the sandbox: Operator as the primary career, all twenty Tier 1 to 4 talents plus Zeroed Vector Killbox; every scene used box and every owned session box ticked. */
const OP_A = [...Object.keys(op.talents).filter(k => op.talents[k].tier <= 4), "zeroed_vector_killbox"].sort();
const OP_XP = OP_A.reduce((a, k) => a + op.talents[k].cost, 0);
const OP_SCENE_A = OP_A.filter(k => op.talents[k].usage_limit === "scene"), OP_SESSION_A = OP_A.filter(k => op.talents[k].usage_limit === "session");
reset({ ...opBase(OP_XP - 5), ...optick(...OP_A), ...Object.fromEntries(OP_SCENE_A.map(k => [`used_scene_operator_${k}`, "1"])), ...Object.fromEntries(OP_SESSION_A.map(k => [`used_session_operator_${k}`, "1"])) })
run();
eq("OP1 the sandbox character is legal under the new tree: every tick stays, no Change Log row, XP unchanged at 275", [OP_A.map(k => STORE[`operator_${k}`]), rows().length, STORE.primary_career_xp_spent, OP_XP], [OP_A.map(() => "1"), 0, "275", 280]);
eq("OP1b all twelve scene boxes and the five owned session boxes are still ticked", [OP_SCENE_A.length, OP_SESSION_A.length, OP_SCENE_A.map(k => STORE[`used_scene_operator_${k}`]), OP_SESSION_A.map(k => STORE[`used_session_operator_${k}`])], [12, 5, OP_SCENE_A.map(() => "1"), OP_SESSION_A.map(() => "1")]);
const afterOp = JSON.stringify(STORE), nOp = rows().length; run();
eq("OP2 idempotent", [JSON.stringify(STORE), rows().length], [afterOp, nOp]);
/* The OR gates and the tier count, from the legal side. */
const opstays = (label, ticked) => { reset({ ...opBase(0), ...optick(...ticked) }); run(); eq(label, ticked.map(k => STORE[`operator_${k}`]), ticked.map(() => "1")); eq(label + " (no row)", rows().length, 0); };
const OP_APEX = ["cover_discipline", "suppression_discipline", "saturation_fire", "tactical_apex"];
opstays("OP3 Hard Exit Protocol through Tactical Apex alone", [...OP_APEX, "hard_exit_protocol"]);
opstays("OP3b Shatterpoint Protocol through Combat Presence alone", ["cover_discipline", "suppression_discipline", "saturation_fire", "combat_presence", "shatterpoint_protocol"]);
opstays("OP3c Endurance Conditioning with one Tier 2 talent ticked", ["cover_discipline", "suppression_discipline", "endurance_conditioning"]);
/* Gates still bind. */
reset({ ...opBase(0), ...optick("cover_discipline", "suppression_discipline", "saturation_fire", "hard_exit_protocol") }); run();
eq("OP4 Hard Exit Protocol with neither Grim Resolve nor Tactical Apex is unticked as unmet at Tier 5", [STORE.operator_hard_exit_protocol, STORE.operator_saturation_fire, fmTier().map(gdetail)], ["0", "1", ["5U"]]);
reset({ ...opBase(0), ...optick("cover_discipline", "suppression_discipline", "endurance_conditioning") }); run();
const opEnd = STORE.operator_endurance_conditioning;
reset({ ...opBase(0), ...optick("strain_buffer", "endurance_conditioning") }); run();
eq("OP4b Endurance Conditioning with no Tier 2 talent is unticked as unmet at Tier 3; with one it stays", [STORE.operator_endurance_conditioning, opEnd, fmTier().map(gdetail)], ["0", "1", ["3U"]]);

/* ── G20. Pathfinder: Dead Ground retired for Sure Footing, two gates re-pointed, the cascade through both branches, on the real data ── */
const pf = CDM.pathfinder;
check("PF0 Pathfinder retires exactly Dead Ground, adds Sure Footing, and carries the 3.261226 source (2026-11-01 tree; re-stamped 2026-12-26 for Revision 1.2's secondary skills, Todo 61)", pf?.name === "Pathfinder" && Object.keys(pf?.retired_talents || {}).join() === "dead_ground" && !pf.talents.dead_ground && !!pf.talents.sure_footing && pf?.source?.version === "3.261226" && pf?.source?.date === "2026-12-26", JSON.stringify(pf?.source));
check("PF0b twenty-five talents, five to each of five tiers at 5, 10, 15, 20 and 30 XP; five capstones, all Tier 5; the file lists no tag, so every talent stores an empty list",
  Object.keys(pf?.talents || {}).length === 25 && [1, 2, 3, 4, 5].every(n => Object.values(pf.talents).filter(t => t.tier === n).length === 5 && Object.values(pf.talents).filter(t => t.tier === n).every(t => t.cost === [0, 5, 10, 15, 20, 30][n]))
  && Object.values(pf.talents).filter(t => t.capstone).length === 5 && Object.values(pf.talents).filter(t => t.capstone).every(t => t.tier === 5)
  && Object.values(pf.talents).every(t => Array.isArray(t.type?.tags) && t.type.tags.length === 0));
check("PF0c Silent Country now needs Sure Footing; Trail Hardened needs Strain Buffer AND Sure Footing (an AND list); no OR list and no tier count; every other Tier 2 to 5 talent is gated on one talent of the tier below",
  pf.talents.silent_country.prerequisite === "sure_footing" && JSON.stringify([...pf.talents.trail_hardened.prerequisiteAll].sort()) === JSON.stringify(["strain_buffer", "sure_footing"]) && !pf.talents.trail_hardened.prerequisite
  && Object.values(pf.talents).every(t => !t.prerequisiteAny && !(Array.isArray(t.prerequisite))) && Object.values(pf.talents).filter(t => t.tier === 1).every(t => !t.prerequisite)
  && Object.keys(pf.talents).filter(k => k !== "trail_hardened" && pf.talents[k].tier > 1).every(k => typeof pf.talents[k].prerequisite === "string" && pf.talents[pf.talents[k].prerequisite]?.tier === pf.talents[k].tier - 1));
check("PF0d Hollow Watch and Read the Wind are passive; Read the Wind gains a Scene limit, so twelve talents are Scene-limited; Strain is unchanged",
  pf.talents.hollow_watch.type.economy === "passive" && pf.talents.read_the_wind.type.economy === "passive" && pf.talents.read_the_wind.usage_limit === "scene" && pf.talents.hollow_watch.usage_limit === "scene"
  && Object.values(pf.talents).filter(t => t.usage_limit === "scene").length === 12 && pf.talents.corner_of_the_eye.strain === "1" && pf.talents.apex_predator.strain === "1d6" && !pf.talents.sure_footing.strain);
const pfBase = (xp) => ({ char_creation_lock: "1", primary_career: "pathfinder", primary_career_xp_spent: String(xp) });
const pftick = (...ks) => Object.fromEntries(ks.map(k => [`pathfinder_${k}`, "1"]));
/* Character A as built in the sandbox, before migration: all twenty Tier 1 to 4 talents of the OLD tree (Dead Ground, not Sure Footing) plus Shadow of the Fringe. */
const PF_OLD = ["blood_and_dust", "dead_ground", "hollow_watch", "read_the_wind", "strain_buffer", "corner_of_the_eye", "eyes_on_the_quarry", "silent_country", "trail_hardened", "veil_sign", "be_havioral_read", "groundwork", "hostile_ground", "hunters_knowledge", "spotters_call", "breaking_point", "cut_off", "iron_trail", "pinned_ground", "terrain_ghost", "shadow_of_the_fringe"];
const PF_LOST = ["dead_ground", "silent_country", "trail_hardened", "groundwork", "hostile_ground", "terrain_ghost", "iron_trail", "shadow_of_the_fringe"];
const PF_KEPT = PF_OLD.filter(k => !PF_LOST.includes(k));
const PF_COST = { 1: 5, 2: 10, 3: 15, 4: 20, 5: 30 };
const pfOldTier = { dead_ground: 1, silent_country: 2, trail_hardened: 2, groundwork: 3, hostile_ground: 3, terrain_ghost: 4, iron_trail: 4, shadow_of_the_fringe: 5 };
const PF_REFUND = PF_LOST.reduce((a, k) => a + PF_COST[pfOldTier[k]], 0);
reset({ ...pfBase(275), ...pftick(...PF_OLD), ...Object.fromEntries(PF_OLD.filter(k => (pf.talents[k] || {}).usage_limit === "scene").map(k => [`used_scene_pathfinder_${k}`, "1"])) });
run();
eq("PF1 the sandbox character: Dead Ground and everything built on it or on Sure Footing is unticked; the surviving branches stay ticked", [PF_LOST.map(k => STORE[`pathfinder_${k}`]), PF_KEPT.map(k => STORE[`pathfinder_${k}`])], [PF_LOST.map(() => "0"), PF_KEPT.map(() => "1")]);
eq("PF1b the refund is 125 XP and Career XP Spent falls from 275 to 150", [PF_REFUND, STORE.primary_career_xp_spent], [125, "150"]);
const pfRows = rows();
check("PF1c the Change Log holds a retired row for Dead Ground and unmet rows for the rest, nothing for the surviving talents",
  pfRows.some(r => r.log_detail.includes(TRANS["changelog_detail_retired-u"])) && pfRows.some(r => r.log_detail.includes(TRANS["changelog_detail_unmet-u"])) && !pfRows.some(r => PF_KEPT.some(k => r.log_detail.includes(TRANS[pf.talents[k].name_key]))), JSON.stringify(pfRows.map(r => r.log_detail)));
const afterPf = JSON.stringify(STORE), nPf = rows().length; run();
eq("PF2 idempotent", [JSON.stringify(STORE), rows().length], [afterPf, nPf]);
/* The new chain, from the legal side. */
const pfstays = (label, ticked) => { reset({ ...pfBase(0), ...pftick(...ticked) }); run(); eq(label, ticked.map(k => STORE[`pathfinder_${k}`]), ticked.map(() => "1")); eq(label + " (no row)", rows().length, 0); };
pfstays("PF3 Silent Country through Sure Footing, on to Groundwork, Terrain Ghost and Shadow of the Fringe", ["sure_footing", "silent_country", "groundwork", "terrain_ghost", "shadow_of_the_fringe"]);
pfstays("PF3b Trail Hardened with both Strain Buffer and Sure Footing, on to Hostile Ground, Iron Trail and Ghost Country", ["strain_buffer", "sure_footing", "trail_hardened", "hostile_ground", "iron_trail", "ghost_country"]);
/* Gates still bind. */
reset({ ...pfBase(0), ...pftick("strain_buffer", "trail_hardened") }); run();
eq("PF4 Trail Hardened without Sure Footing is unticked as unmet at Tier 2, though Strain Buffer is ticked", [STORE.pathfinder_trail_hardened, STORE.pathfinder_strain_buffer, fmTier().map(gdetail)], ["0", "1", ["2U"]]);
reset({ ...pfBase(0), ...pftick("sure_footing", "trail_hardened") }); run();
eq("PF4b Trail Hardened with Sure Footing but without Strain Buffer is unticked as unmet at Tier 2 (an AND list)", [STORE.pathfinder_trail_hardened, STORE.pathfinder_sure_footing, fmTier().map(gdetail)], ["0", "1", ["2U"]]);

/* ── G21. Pilot: four talents retired and four added along the Combat Rigging line, one gate re-pointed, two Session-to-Scene changes, on the real data ── */
const pl = CDM.pilot;
const PL_RETIRED = ["aerial_pivot_shot", "black_sky_suppression", "rigsight_linkage", "trace_disruptor_grid"];
const PL_ADDED = ["crash_discipline", "emergency_bypass", "last_flight_protocol", "system_isolation"];
check("PL0 Pilot retires exactly Rigsight Linkage, Aerial Pivot Shot, Trace Disruptor Grid and Black Sky Suppression, adds Emergency Bypass, System Isolation, Crash Discipline and Last Flight Protocol, and carries the 2026-11-01 source",
  pl?.name === "Pilot" && Object.keys(pl?.retired_talents || {}).sort().join() === PL_RETIRED.join() && PL_RETIRED.every(k => !pl.talents[k]) && PL_ADDED.every(k => !!pl.talents[k]) && pl?.source?.version === "3.261101" && pl?.source?.date === "2026-11-01", JSON.stringify(pl?.source));
check("PL0b twenty-five talents, five to each of five tiers at 5, 10, 15, 20 and 30 XP; five capstones, all Tier 5; the file lists no tag, so every talent stores an empty list",
  Object.keys(pl?.talents || {}).length === 25 && [1, 2, 3, 4, 5].every(n => Object.values(pl.talents).filter(t => t.tier === n).length === 5 && Object.values(pl.talents).filter(t => t.tier === n).every(t => t.cost === [0, 5, 10, 15, 20, 30][n]))
  && Object.values(pl.talents).filter(t => t.capstone).length === 5 && Object.values(pl.talents).filter(t => t.capstone).every(t => t.tier === 5)
  && Object.values(pl.talents).every(t => Array.isArray(t.type?.tags) && t.type.tags.length === 0));
check("PL0c the new line runs Combat Rigging, Emergency Bypass, System Isolation, Crash Discipline, Last Flight Protocol; Combat Integration Mesh now needs Overclock Sync Node; the two Tier 5 OR pairs are unchanged; no AND list and no tier count",
  pl.talents.emergency_bypass?.prerequisite === "combat_rigging" && pl.talents.system_isolation?.prerequisite === "emergency_bypass" && pl.talents.crash_discipline?.prerequisite === "system_isolation" && pl.talents.last_flight_protocol?.prerequisite === "crash_discipline"
  && pl.talents.combat_integration_mesh?.prerequisite === "overclock_sync_node"
  && JSON.stringify([...pl.talents.burn_vector_gambit?.prerequisite].sort()) === JSON.stringify(["combat_integration_mesh", "drop_vector_override"]) && JSON.stringify([...pl.talents.swarm_logic_override?.prerequisite].sort()) === JSON.stringify(["combat_integration_mesh", "tethered_assault_ai"])
  && Object.values(pl.talents).every(t => !t.prerequisiteAll && !t.prerequisiteAny) && Object.values(pl.talents).filter(t => t.tier === 1).every(t => !t.prerequisite)
  && Object.values(pl.talents).every(t => !t.prerequisite || [].concat(t.prerequisite).every(q => pl.talents[q]?.tier === t.tier - 1)));
check("PL0d Overdrive Calibration and Combat Integration Mesh move from Session to Scene, so eleven talents are Scene-limited and twelve Session-limited, two unlimited; Throttle Reflex is passive; Strain of Mesh is 1 and of Tethered Assault AI is 2",
  pl.talents.overdrive_calibration?.usage_limit === "scene" && pl.talents.combat_integration_mesh?.usage_limit === "scene" && pl.talents.throttle_reflex?.type.economy === "passive"
  && Object.values(pl.talents).filter(t => t.usage_limit === "scene").length === 11 && Object.values(pl.talents).filter(t => t.usage_limit === "session").length === 12 && Object.values(pl.talents).filter(t => !t.usage_limit).length === 2
  && pl.talents.combat_integration_mesh?.strain === "1" && pl.talents.tethered_assault_ai?.strain === "2" && pl.talents.airspace_denial_vector?.strain === "1d6");
const plBase = (xp) => ({ char_creation_lock: "1", primary_career: "pilot", primary_career_xp_spent: String(xp) });
const pltick = (...ks) => Object.fromEntries(ks.map(k => [`pilot_${k}`, "1"]));
/* Character as built in the sandbox, before migration: all twenty Tier 1 to 4 talents of the OLD tree plus Black Sky Suppression. */
const PL_OLD = ["combat_rigging", "remote_override", "strain_buffer", "tactical_uplink", "throttle_reflex", "jet_wash_drift", "overdrive_calibration", "priority_channel", "rigsight_linkage", "suppressive_vectoring", "aerial_pivot_shot", "deadzone_reflex", "drone_lock_protocol", "overclock_sync_node", "thruster_kickout", "combat_integration_mesh", "drop_vector_override", "endurance_conditioning", "tethered_assault_ai", "trace_disruptor_grid", "black_sky_suppression"];
const PL_KEPT = PL_OLD.filter(k => !PL_RETIRED.includes(k));
const plOldTier = { rigsight_linkage: 2, aerial_pivot_shot: 3, trace_disruptor_grid: 4, black_sky_suppression: 5 };
const PL_COST = { 1: 5, 2: 10, 3: 15, 4: 20, 5: 30 };
const PL_REFUND = PL_RETIRED.reduce((a, k) => a + PL_COST[plOldTier[k]], 0);
reset({ ...plBase(275), ...pltick(...PL_OLD) });
run();
eq("PL1 the sandbox character: the four retired talents are unticked, the seventeen others stay ticked (Combat Integration Mesh keeps its tick because Overclock Sync Node is ticked)", [PL_RETIRED.map(k => STORE[`pilot_${k}`]), PL_KEPT.map(k => STORE[`pilot_${k}`])], [PL_RETIRED.map(() => "0"), PL_KEPT.map(() => "1")]);
eq("PL1b the refund is 75 XP and Career XP Spent falls from 275 to 200", [PL_REFUND, STORE.primary_career_xp_spent], [75, "200"]);
const plRows = rows();
check("PL1c the Change Log holds one retired row per retired talent, no unmet row, nothing for the surviving talents",
  PL_RETIRED.every(k => plRows.some(r => r.log_detail.includes(TRANS["changelog_detail_retired-u"]) && r.log_detail.includes(TRANS[`career_pilot_${k}-u`]))) && !plRows.some(r => r.log_detail.includes(TRANS["changelog_detail_unmet-u"])) && !plRows.some(r => PL_KEPT.some(k => r.log_detail.includes(TRANS[pl.talents[k]?.name_key]))), JSON.stringify(plRows.map(r => r.log_detail)));
const afterPl = JSON.stringify(STORE), nPl = rows().length; run();
eq("PL2 idempotent", [JSON.stringify(STORE), rows().length], [afterPl, nPl]);
const plstays = (label, ticked) => { reset({ ...plBase(0), ...pltick(...ticked) }); run(); eq(label, ticked.map(k => STORE[`pilot_${k}`]), ticked.map(() => "1")); eq(label + " (no row)", rows().length, 0); };
plstays("PL3 the new line: Combat Rigging, Emergency Bypass, System Isolation, Crash Discipline, Last Flight Protocol", ["combat_rigging", "emergency_bypass", "system_isolation", "crash_discipline", "last_flight_protocol"]);
plstays("PL3b Remote Override, Priority Channel, Overclock Sync Node, Combat Integration Mesh, then both Tier 5 talents it opens", ["remote_override", "priority_channel", "overclock_sync_node", "combat_integration_mesh", "burn_vector_gambit", "swarm_logic_override"]);
reset({ ...plBase(0), ...pltick("remote_override", "priority_channel", "combat_integration_mesh") }); run();
eq("PL4 Combat Integration Mesh without Overclock Sync Node is unticked as unmet at Tier 4, though its old gate no longer exists", [STORE.pilot_combat_integration_mesh, STORE.pilot_priority_channel, fmTier().map(gdetail)], ["0", "1", ["4U"]]);
reset({ ...plBase(0), ...pltick("combat_rigging", "emergency_bypass", "last_flight_protocol") }); run();
eq("PL4b Last Flight Protocol without Crash Discipline is unticked as unmet at Tier 5", [STORE.pilot_last_flight_protocol, STORE.pilot_emergency_bypass, fmTier().map(gdetail)], ["0", "1", ["5U"]]);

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
  /* logSpellPick and reconcileSpellPresets log spell rows only (test_spell_migration.js); neither touches career talents. migrateBackgroundXp (2026-12-09) logs one
     Background row when it moves the retired Background XP Start into an XP Gained ledger row (test_background_xp.js); it touches no career talent either. syncPrimarySpellXp (2026-12-09) logs one Spell row when it corrects a stale stored primary Spell XP
     (test_spell_xp_rule.js); no career talent either. migrateTalentSkillRefund (2026-12-09) logs one Ancestry row when it zeroes a stored skill_points_talent_refund (test_talent_refund_retired.js); no career talent either. updateTalentEnables (2026-12-13) unticks ANCESTRY talents only and writes its own rows
     (test_ancestry_reconcile.js). syncSkillPicks (2026-12-13) logs Ancestry rows for skill picks and never unticks a talent (test_skill_picks.js).
     initVehicleModPresets (2026-12-21) logs one Vehicle row per retired vehicle mod it clears (test_retired_vehicle_mods.js); no career talent.
     reconcileRetiredCareerSkills (2026-12-23) clears career SKILL ticks a rules change took off a career's list, silently, and writes its own
     Career row (test_skill_group_move.js); it unticks no career talent.
     registerSkillChoiceWatcher (2026-12-24, Todo 127) logs the Background skill ticks a player makes through a skill choice
     row (test_skill_choices.js W6); career skill ticks it writes are not logged, and it unticks no career talent.
     recalcSkillPointsRemaining (2026-12-24, Todo 40) logs one Skill row per skill whose points it refunds when the skill loses the training a
     Step 7 pool needed (test_skill_pools.js); it writes SP boxes only and unticks no career talent.
     careerRefusalOf (2026-12-27, Todo 154) stands for the later career buy-in watcher declared after it, which logs a player's pick on a later
     career row (one Refused row when the XP cannot pay for it; test_career_refusal.js); it writes the select and unticks no career talent.
     mirrorSkills (2026-12-27, Todo 155) logs a Broad Aptitude pick it clears because another source now trains its Skill
     (test_skill_pick_cleared.js); it empties the pick and unticks no career talent.
     initGearPresets (2026-12-30, Todo 57) logs one Gear row per owned gear item a rules update changed or retired (test_gear_revisions.js);
     migrateMergedManualRows (2027-01-01, Todo 57) logs one Gear row per typed row it moves out of a merged section (test_field_gear.js);
     migrateFixedGearRows (2027-01-01, Todo 190) logs the same rows for a fixed gear row it moves, as initGearPresets did for it;
     initWeaponComputedAttrs and initWeapon1ModButtons (2027-01-01, Todo 56) log one Weapon row per owned weapon a rules update changed, and initGrenadeComputedAttrs (2027-01-02) per explosive
     (test_weapon_damage.js);
     they re-apply gear and weapon data and untick no career talent. */
  const ALLOWED = { initGrenadeComputedAttrs: "explosive revision logger", initWeaponComputedAttrs: "weapon revision logger", initWeapon1ModButtons: "weapon revision logger", migrateMergedManualRows: "typed gear rows of a merged section", initVehicleModPresets: "retired vehicle mod clearer", registerSkillChoiceWatcher: "skill choice rows", registerChangeLogWatchers: "watcher", updateCareerTalentEnables: "summary writer", cleanupInactiveCareers: "summary writer", logSpellPick: "spell pick logger", reconcileSpellPresets: "spell reconciler", migrateBackgroundXp: "background XP migration", syncPrimarySpellXp: "primary Spell XP sync", migrateTalentSkillRefund: "talent skill refund retirement", updateTalentEnables: "ancestry reconciler", syncSkillPicks: "skill pick logger", reconcileRetiredCareerSkills: "retired career skill clearer", recalcSkillPointsRemaining: "Step 7 pool refunds", careerRefusalOf: "later career buy-in watcher", mirrorSkills: "Broad Aptitude pick cleared", initGearPresets: "gear revision logger", migrateFixedGearRows: "gear revision logger (a fixed row moved to an added row, Todo 190)", initCosmeticwarePresets: "cyberware revision logger", initNeuralwarePresets: "cyberware revision logger", initInternalPresets: "cyberware revision logger", initCyberlimbPresets: "cyberware revision logger", initCyberOpticsPresets: "cyberware revision logger", initCyberAudioPresets: "cyberware revision logger" };
  const tops = [...code.matchAll(/^const (\w+) = /gm)].map(m => [m.index, m[1]]);
  const callers = new Set();
  for (const m of code.matchAll(/(?<![\w.])logChange\(/g)) {
    const owner = tops.filter(([i]) => i < m.index).pop();
    callers.add(owner ? owner[1] : "(top level)");
  }
  callers.delete("logChange");
  callers.forEach(c => check(`G1 ${c} calls logChange but is not classified`, ALLOWED[c] !== undefined, "decide whether it unticks career talents, then add it to ALLOWED"));
  Object.keys(ALLOWED).forEach(c => check(`G2 ${c} still calls logChange`, callers.has(c)));
  check("G3 the watcher skips sheet-originated career and ancestry unticks", /change === "removed" && \(d\.area === "career" \|\| d\.area === "ancestry"\) && eventInfo\.sourceType !== "player"\) return;/.test(code));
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

/* ── G22. Shadowblade: no talent retired or added, three gates changed (Final Knife narrowed, two Tier 4 widened), one Strain added, economy and tags re-derived, on the real data ── */
const sdb = CDM.shadowblade;
check("SDB0 Shadowblade retires nothing and adds nothing, and carries the 2026-11-01 source",
  sdb?.name === "Shadowblade" && !Object.keys(sdb?.retired_talents || {}).length && Object.keys(sdb?.talents || {}).length === 25 && sdb?.source?.version === "3.261101" && sdb?.source?.date === "2026-11-01", JSON.stringify(sdb?.source));
check("SDB0b five talents to each of five tiers at 5, 10, 15, 20 and 30 XP; five capstones, all Tier 5; the file lists no tag, so every talent stores an empty list",
  [1, 2, 3, 4, 5].every(n => Object.values(sdb?.talents || {}).filter(t => t.tier === n).length === 5 && Object.values(sdb.talents).filter(t => t.tier === n).every(t => t.cost === [0, 5, 10, 15, 20, 30][n]))
  && Object.values(sdb.talents).filter(t => t.capstone).length === 5 && Object.values(sdb.talents).filter(t => t.capstone).every(t => t.tier === 5)
  && Object.values(sdb.talents).every(t => Array.isArray(t.type?.tags) && t.type.tags.length === 0));
const sdbPair = (k) => JSON.stringify([].concat(sdb?.talents?.[k]?.prerequisite || []).sort());
check("SDB0c Phantom Reversal needs Draw and Cut or Momentum Slice, Blurred Step needs Draw and Cut or Phantom Execution, Final Knife needs Phantom Reversal; Momentum Slice keeps its pair; no AND list and no tier count; every prerequisite sits one tier below",
  sdbPair("phantom_reversal") === JSON.stringify(["draw_and_cut", "momentum_slice"]) && sdbPair("blurred_step") === JSON.stringify(["draw_and_cut", "phantom_execution"]) && sdb?.talents?.final_knife?.prerequisite === "phantom_reversal"
  && sdbPair("momentum_slice") === JSON.stringify(["cloak_in_motion", "throw_move_strike"])
  && Object.values(sdb.talents).every(t => !t.prerequisiteAll && !t.prerequisiteAny) && Object.values(sdb.talents).filter(t => t.tier === 1).every(t => !t.prerequisite)
  && Object.values(sdb.talents).every(t => !t.prerequisite || [].concat(t.prerequisite).every(q => sdb.talents[q]?.tier === t.tier - 1)));
check("SDB0d eleven Scene-limited, six Session-limited (Phantom Execution and the five capstones), eight unlimited; Phantom Reversal gains 1 Strain; Draw and Cut is passive and Throw, Move, Strike an action; the capstone Strains are unchanged",
  Object.values(sdb.talents).filter(t => t.usage_limit === "scene").length === 11 && Object.values(sdb.talents).filter(t => t.usage_limit === "session").length === 6 && Object.values(sdb.talents).filter(t => !t.usage_limit).length === 8
  && Object.keys(sdb.talents).filter(k => sdb.talents[k].usage_limit === "session").sort().join() === "fade_from_the_record,final_knife,phantom_execution,shatterpoint_strike,silent_collapse,unerring_step"
  && sdb.talents.phantom_reversal?.strain === "1" && sdb.talents.draw_and_cut?.type.economy === "passive" && sdb.talents.throw_move_strike?.type.economy === "action"
  && [["fade_from_the_record", "1d8"], ["final_knife", "1d6"], ["shatterpoint_strike", "1d6"], ["silent_collapse", "1d6"], ["unerring_step", "1d4"]].every(([k, v]) => sdb.talents[k]?.strain === v));
const sdbBase = (xp) => ({ char_creation_lock: "1", primary_career: "shadowblade", primary_career_xp_spent: String(xp) });
const sdbtick = (...ks) => Object.fromEntries(ks.map(k => [`shadowblade_${k}`, "1"]));
const sdbBox = (k) => STORE[`used_scene_shadowblade_${k}`] === "1" || STORE[`used_session_shadowblade_${k}`] === "1";
const sdbTier = () => rows().filter(r => !isNet(r));
/* Character as built in the sandbox, before migration: all of Tiers 1 to 3, four of Tier 4 (Phantom Reversal left out) and Final Knife, which the old data gated on Draw and Cut. */
const SDB_T1 = ["cut_and_vanish", "ghost_opener", "knifes_memory", "one_among_many", "pressure_point"];
const SDB_T2 = ["cloak_in_motion", "precision_hemorrhage", "strong_arm_form", "throw_move_strike", "vanish_step"];
const SDB_T3 = ["cloaked_predator", "crimson_rhythm", "draw_and_cut", "momentum_slice", "phantom_execution"];
const SDB_T4 = ["blurred_step", "crimson_cascade", "quiet_terror", "spinal_cut"];
const SDB_A = [...SDB_T1, ...SDB_T2, ...SDB_T3, ...SDB_T4, "final_knife"];
const sdbScene = ["cut_and_vanish", "ghost_opener", "pressure_point", "precision_hemorrhage", "throw_move_strike", "vanish_step", "draw_and_cut", "blurred_step", "quiet_terror", "spinal_cut"];
reset({ ...sdbBase(255), ...sdbtick(...SDB_A), ...Object.fromEntries(sdbScene.map(k => [`used_scene_shadowblade_${k}`, "1"])), used_session_shadowblade_phantom_execution: "1", used_session_shadowblade_final_knife: "1" });
run();
eq("SDB1 Final Knife is unticked (Phantom Reversal is unowned) and the twenty-four others stay ticked", [STORE.shadowblade_final_knife, SDB_A.filter(k => k !== "final_knife").map(k => STORE[`shadowblade_${k}`])], ["0", SDB_A.slice(0, -1).map(() => "1")]);
eq("SDB2 Final Knife's used box is cleared; every other used box, Scene and Session, stays set", [sdbBox("final_knife"), sdbScene.every(sdbBox), STORE.used_session_shadowblade_phantom_execution], [false, true, "1"]);
eq("SDB3 one tier row, Tier 5 unmet, naming Final Knife and 30 XP, and no retired row", [sdbTier().map(gdetail), /Final Knife/.test(sdbTier()[0]?.log_detail || ""), /- 30 XP refunded/.test(sdbTier()[0]?.log_detail || "")], [["5U"], true, true]);
eq("SDB3b the net row reads 255 -> 225 (-30)", netRows().map(r => r.log_detail), [`${netLabel()}: 255 -> 225 (-30)`]);
eq("SDB3c the Careers XP figure is 225", STORE.primary_career_xp_spent, "225");
const afterSdb = JSON.stringify(STORE), nSdb = rows().length; run();
eq("SDB4 idempotent", [JSON.stringify(STORE), rows().length], [afterSdb, nSdb]);
/* The upward direction: Phantom Reversal first, then Final Knife. */
reset({ ...sdbBase(255), ...sdbtick(...SDB_T1, ...SDB_T2, ...SDB_T3, ...SDB_T4, "phantom_reversal", "final_knife") }); run();
eq("SDB5 Phantom Reversal and Final Knife are both legal on the full Tier 1 to 4 set, and write no row", [STORE.shadowblade_phantom_reversal, STORE.shadowblade_final_knife, rows().length], ["1", "1", 0]);
/* Gates. */
reset({ ...sdbBase(0), ...sdbtick("knifes_memory", "throw_move_strike", "draw_and_cut", "final_knife") }); run();
eq("SDB6 Final Knife over Draw and Cut, the old gate, is unticked as unmet; the three beneath it stay", [STORE.shadowblade_final_knife, STORE.shadowblade_draw_and_cut, STORE.shadowblade_throw_move_strike, STORE.shadowblade_knifes_memory, sdbTier().map(gdetail)], ["0", "1", "1", "1", ["5U"]]);
reset({ ...sdbBase(0), ...sdbtick("one_among_many", "cloak_in_motion", "momentum_slice", "phantom_reversal") }); run();
eq("SDB7 Phantom Reversal opens through Momentum Slice alone, with no Draw and Cut", [STORE.shadowblade_momentum_slice, STORE.shadowblade_phantom_reversal, rows().length], ["1", "1", 0]);
reset({ ...sdbBase(0), ...sdbtick("cut_and_vanish", "vanish_step", "phantom_execution", "blurred_step") }); run();
eq("SDB8 Blurred Step opens through Phantom Execution alone, with no Draw and Cut", [STORE.shadowblade_phantom_execution, STORE.shadowblade_blurred_step, rows().length], ["1", "1", 0]);
reset({ ...sdbBase(0), ...sdbtick("pressure_point", "precision_hemorrhage", "crimson_rhythm", "phantom_reversal", "blurred_step") }); run();
eq("SDB9 Phantom Reversal and Blurred Step over Crimson Rhythm, which neither pair names, are both unticked as unmet at Tier 4, in one row that names both", [STORE.shadowblade_crimson_rhythm, STORE.shadowblade_phantom_reversal, STORE.shadowblade_blurred_step, sdbTier().map(gdetail).sort(), /Phantom Reversal/.test(sdbTier()[0]?.log_detail || "") && /Blurred Step/.test(sdbTier()[0]?.log_detail || "")], ["1", "0", "0", ["4U"], true]);
const sdbstays = (label, ticked) => { reset({ ...sdbBase(0), ...sdbtick(...ticked) }); run(); eq(label, ticked.map(k => STORE[`shadowblade_${k}`]), ticked.map(() => "1")); eq(label + " (no row)", rows().length, 0); };
sdbstays("SDB10 Cut and Vanish to Silent Collapse through Vanish Step, Phantom Execution and Quiet Terror", ["cut_and_vanish", "vanish_step", "phantom_execution", "quiet_terror", "silent_collapse"]);
sdbstays("SDB10b the same line to Fade from the Record", ["cut_and_vanish", "vanish_step", "phantom_execution", "quiet_terror", "fade_from_the_record"]);
sdbstays("SDB11 One Among Many to Shatterpoint Strike through Cloak in Motion, Cloaked Predator and Spinal Cut", ["one_among_many", "cloak_in_motion", "cloaked_predator", "spinal_cut", "shatterpoint_strike"]);
sdbstays("SDB12 Knife's Memory to Unerring Step through Throw, Move, Strike, Draw and Cut and Blurred Step", ["knifes_memory", "throw_move_strike", "draw_and_cut", "blurred_step", "unerring_step"]);
sdbstays("SDB13 Knife's Memory to Final Knife through Throw, Move, Strike, Draw and Cut and Phantom Reversal", ["knifes_memory", "throw_move_strike", "draw_and_cut", "phantom_reversal", "final_knife"]);
sdbstays("SDB14 Pressure Point to Crimson Cascade through Precision Hemorrhage and Crimson Rhythm", ["pressure_point", "precision_hemorrhage", "crimson_rhythm", "crimson_cascade"]);
sdbstays("SDB15 Knife's Memory to Strong Arm Form, and Ghost Opener alone", ["knifes_memory", "strong_arm_form", "ghost_opener"]);

/* ── G23. Street Ronin: nothing retired or added, five gates changed (the two Tier 2 "any Tier 1" gates named, Hold the Line and Stillness in Motion re-pointed, Duelmaster's Claim re-pointed), cadence and Strain re-derived, tags emptied, on the real data ── */
const sr = CDM.street_ronin;
check("SR0 Street Ronin retires nothing and adds nothing, and carries the 2026-11-01 source",
  sr?.name === "Street Ronin" && !Object.keys(sr?.retired_talents || {}).length && Object.keys(sr?.talents || {}).length === 25 && sr?.source?.version === "3.261101" && sr?.source?.date === "2026-11-01", JSON.stringify(sr?.source));
check("SR0b five talents to each of five tiers at 5, 10, 15, 20 and 30 XP; five capstones, all Tier 5; the file lists no tag, so every talent stores an empty list",
  [1, 2, 3, 4, 5].every(n => Object.values(sr?.talents || {}).filter(t => t.tier === n).length === 5 && Object.values(sr.talents).filter(t => t.tier === n).every(t => t.cost === [0, 5, 10, 15, 20, 30][n]))
  && Object.values(sr.talents).filter(t => t.capstone).length === 5 && Object.values(sr.talents).filter(t => t.capstone).every(t => t.tier === 5)
  && Object.values(sr.talents).every(t => Array.isArray(t.type?.tags) && t.type.tags.length === 0));
check("SR0c Slip the Gap needs Urban Footwork, Steel Reflex needs Disciplined Focus, Hold the Line needs Interception Cut, Stillness in Motion needs Slip the Gap, Duelmaster's Claim needs Steel Calm; no tier count, no AND list, no OR pair; every prerequisite sits one tier below",
  sr?.talents?.slip_the_gap?.prerequisite === "urban_footwork" && sr?.talents?.steel_reflex?.prerequisite === "disciplined_focus" && sr?.talents?.hold_the_line?.prerequisite === "interception_cut"
  && sr?.talents?.stillness_in_motion?.prerequisite === "slip_the_gap" && sr?.talents?.duelmasters_claim?.prerequisite === "steel_calm"
  && Object.values(sr.talents).every(t => !t.prerequisiteAll && !t.prerequisiteAny && typeof (t.prerequisite || "") === "string")
  && Object.values(sr.talents).filter(t => t.tier === 1).every(t => !t.prerequisite)
  && Object.values(sr.talents).every(t => !t.prerequisite || sr.talents[t.prerequisite]?.tier === t.tier - 1));
check("SR0d seven talents move from Session to Scene (Slip the Gap, Steel Reflex, Breath Before the Cut, Draw Cut, Hold the Line, No Second Strike, Steel Calm); Interception Cut's Strain is 1, Breath Before the Cut, Draw Cut and Ghost Step gain 1, Steel Calm gains 2",
  ["slip_the_gap", "steel_reflex", "breath_before_the_cut", "draw_cut", "hold_the_line", "no_second_strike", "steel_calm"].every(k => sr?.talents?.[k]?.usage_limit === "scene")
  && [["interception_cut", "1"], ["breath_before_the_cut", "1"], ["draw_cut", "1"], ["ghost_step", "1"], ["steel_calm", "2"]].every(([k, v]) => sr?.talents?.[k]?.strain === v));
const srBase = (xp) => ({ char_creation_lock: "1", primary_career: "street_ronin", primary_career_xp_spent: String(xp) });
const srtick = (...ks) => Object.fromEntries(ks.map(k => [`street_ronin_${k}`, "1"]));
const srBox = (k) => STORE[`used_scene_street_ronin_${k}`] === "1" || STORE[`used_session_street_ronin_${k}`] === "1";
const srTier = () => rows().filter(r => !isNet(r));
/* Character A as built in the sandbox, before migration: all of Tiers 1 to 4 and Duelmaster's Claim. Every new gate is already met, so nothing is reconciled. */
const SR_T1 = ["clean_entry", "combat_rhythm", "disciplined_focus", "strain_buffer", "urban_footwork"];
const SR_T2 = ["blade_discipline", "interception_cut", "posture_breaker", "slip_the_gap", "steel_reflex"];
const SR_T3 = ["breath_before_the_cut", "counterguard_precision", "draw_cut", "hold_the_line", "stillness_in_motion"];
const SR_T4 = ["flow_reversal", "ghost_step", "moment_severed", "no_second_strike", "steel_calm"];
const SR_A = [...SR_T1, ...SR_T2, ...SR_T3, ...SR_T4, "duelmasters_claim"];
reset({ ...srBase(275), ...srtick(...SR_A), used_scene_street_ronin_combat_rhythm: "1", used_session_street_ronin_slip_the_gap: "1", used_session_street_ronin_duelmasters_claim: "1" }); run();
eq("SR1 the twenty-one talents of Character A all stay ticked and no row is written", [SR_A.map(k => STORE[`street_ronin_${k}`]), rows().length, STORE.primary_career_xp_spent], [SR_A.map(() => "1"), 0, "275"]);
eq("SR1b the used boxes on Combat Rhythm, Slip the Gap and Duelmaster's Claim stay set", [STORE.used_scene_street_ronin_combat_rhythm, STORE.used_session_street_ronin_slip_the_gap, STORE.used_session_street_ronin_duelmasters_claim], ["1", "1", "1"]);
/* Character B: built on the old data through the any-Tier-1 gates (Clean Entry only), Posture Breaker for Hold the Line and Stillness in Motion, and Hold the Line for Duelmaster's Claim. */
const SR_B = ["clean_entry", "posture_breaker", "slip_the_gap", "steel_reflex", "hold_the_line", "stillness_in_motion", "duelmasters_claim"];
reset({ ...srBase(90), ...srtick(...SR_B), used_session_street_ronin_slip_the_gap: "1", used_session_street_ronin_steel_reflex: "1", used_session_street_ronin_hold_the_line: "1", used_session_street_ronin_duelmasters_claim: "1", used_scene_street_ronin_posture_breaker: "1", used_scene_street_ronin_stillness_in_motion: "1" });
run();
eq("SR2 Slip the Gap, Steel Reflex, Hold the Line, Stillness in Motion and Duelmaster's Claim are unticked; Clean Entry and Posture Breaker stay", SR_B.map(k => STORE[`street_ronin_${k}`]), ["1", "1", "0", "0", "0", "0", "0"]);
eq("SR2b three rows, one each at Tiers 2, 3 and 5, all unmet, and no retired row", srTier().map(gdetail).sort(), ["2U", "3U", "5U"]);
eq("SR2c the Tier 2 row names Slip the Gap and Steel Reflex, the Tier 3 row Hold the Line and Stillness in Motion (a cascade from Slip the Gap), the Tier 5 row Duelmaster's Claim; refunds 20, 30 and 30 XP",
  [srTier().filter(r => gdetail(r) === "2U").map(r => /Slip the Gap/.test(r.log_detail) && /Steel Reflex/.test(r.log_detail) && /- 20 XP refunded/.test(r.log_detail)),
   srTier().filter(r => gdetail(r) === "3U").map(r => /Hold the Line/.test(r.log_detail) && /Stillness in Motion/.test(r.log_detail) && /- 30 XP refunded/.test(r.log_detail)),
   srTier().filter(r => gdetail(r) === "5U").map(r => /Duelmaster/.test(r.log_detail) && /- 30 XP refunded/.test(r.log_detail))], [[true], [true], [true]]);
eq("SR2d the net row reads 90 -> 10 (-80) and the Careers XP figure is 10", [netRows().map(r => r.log_detail), STORE.primary_career_xp_spent], [[`${netLabel()}: 90 -> 10 (-80)`], "10"]);
eq("SR2e the used boxes of the five unticked talents are cleared; Posture Breaker's stays set", [["slip_the_gap", "steel_reflex", "hold_the_line", "stillness_in_motion", "duelmasters_claim"].map(srBox), srBox("posture_breaker")], [[false, false, false, false, false], true]);
const afterSr = JSON.stringify(STORE), nSr = rows().length; run();
eq("SR3 idempotent", [JSON.stringify(STORE), rows().length], [afterSr, nSr]);
/* Gates, one at a time. */
const srgate = (label, ticked, gone) => { reset({ ...srBase(0), ...srtick(...ticked) }); run(); eq(label, [gone, ticked.filter(k => k !== gone).every(k => STORE[`street_ronin_${k}`] === "1"), STORE[`street_ronin_${gone}`], srTier().length], [gone, true, "0", 1]); };
srgate("SR4 Slip the Gap over Clean Entry, the old any-Tier-1 gate, is unticked as unmet", ["clean_entry", "slip_the_gap"], "slip_the_gap");
srgate("SR4b Steel Reflex over Clean Entry is unticked as unmet", ["clean_entry", "steel_reflex"], "steel_reflex");
srgate("SR5 Hold the Line over Posture Breaker, the old gate, is unticked as unmet", ["clean_entry", "posture_breaker", "hold_the_line"], "hold_the_line");
srgate("SR5b Stillness in Motion over Posture Breaker, the old gate, is unticked as unmet", ["clean_entry", "posture_breaker", "stillness_in_motion"], "stillness_in_motion");
srgate("SR5c Duelmaster's Claim over Hold the Line, the old gate, is unticked as unmet", ["combat_rhythm", "interception_cut", "hold_the_line", "duelmasters_claim"], "duelmasters_claim");
srgate("SR5d Steel Calm over Combat Rhythm, with no Hold the Line, is unticked as unmet", ["combat_rhythm", "steel_calm"], "steel_calm");
const srstays = (label, ticked) => { reset({ ...srBase(0), ...srtick(...ticked) }); run(); eq(label, ticked.map(k => STORE[`street_ronin_${k}`]), ticked.map(() => "1")); eq(label + " (no row)", rows().length, 0); };
srstays("SR6 Urban Footwork opens Slip the Gap and Slip the Gap opens Stillness in Motion", ["urban_footwork", "slip_the_gap", "stillness_in_motion", "ghost_step", "ghost_walk"]);
srstays("SR6b Disciplined Focus opens Steel Reflex and Blade Discipline", ["disciplined_focus", "steel_reflex", "blade_discipline", "breath_before_the_cut", "moment_severed", "last_breath"]);
srstays("SR6c Combat Rhythm opens Interception Cut, Interception Cut opens Hold the Line and Counterguard Precision", ["combat_rhythm", "interception_cut", "hold_the_line", "counterguard_precision", "flow_reversal", "final_cut_doctrine"]);
srstays("SR6d Hold the Line opens Steel Calm, Steel Calm opens Duelmaster's Claim and Measured Finality", ["combat_rhythm", "interception_cut", "hold_the_line", "steel_calm", "duelmasters_claim", "measured_finality"]);
srstays("SR6e Clean Entry opens Posture Breaker, Posture Breaker opens Draw Cut, Draw Cut opens No Second Strike", ["clean_entry", "posture_breaker", "draw_cut", "no_second_strike"]);

/* ── G24. Vanguard: Iron Gut retired for Endurance Conditioning, Fieldcraft and Last Round re-pointed, three Session-to-Scene changes, Old Dog gains Session, five Strain and five economy changes, tags emptied, on the real data ── */
const vg = CDM.vanguard;
check("VG0 Vanguard retires exactly Iron Gut, adds Endurance Conditioning, and carries the 2026-11-01 source", vg?.name === "Vanguard" && Object.keys(vg?.retired_talents || {}).join() === "iron_gut" && !vg.talents.iron_gut && !!vg.talents.endurance_conditioning && vg?.source?.version === "3.261101" && vg?.source?.date === "2026-11-01", JSON.stringify(vg?.source));
check("VG0b twenty-five talents, five to each of five tiers at 5, 10, 15, 20 and 30 XP; five capstones, all Tier 5; the file lists no tag, so every talent stores an empty list",
  Object.keys(vg?.talents || {}).length === 25 && [1, 2, 3, 4, 5].every(n => Object.values(vg.talents).filter(t => t.tier === n).length === 5 && Object.values(vg.talents).filter(t => t.tier === n).every(t => t.cost === [0, 5, 10, 15, 20, 30][n]))
  && Object.values(vg.talents).filter(t => t.capstone).length === 5 && Object.values(vg.talents).filter(t => t.capstone).every(t => t.tier === 5)
  && Object.values(vg.talents).every(t => Array.isArray(t.type?.tags) && t.type.tags.length === 0));
check("VG0c Endurance Conditioning needs Weight of Experience, Fieldcraft needs Covering Fire, Last Round needs Endurance Conditioning; no tier count, no AND list, no OR list; every prerequisite sits one tier below",
  vg.talents.endurance_conditioning?.prerequisite === "weight_of_experience" && vg.talents.fieldcraft?.prerequisite === "covering_fire" && vg.talents.last_round?.prerequisite === "endurance_conditioning"
  && Object.values(vg.talents).every(t => !t.prerequisiteAll && !t.prerequisiteAny && typeof (t.prerequisite || "") === "string")
  && Object.values(vg.talents).filter(t => t.tier === 1).every(t => !t.prerequisite)
  && Object.values(vg.talents).every(t => !t.prerequisite || vg.talents[t.prerequisite]?.tier === t.tier - 1));
check("VG0d Beaten Zone, Fire and Adapt and Weapon Platform move to Scene, Old Dog gains Session; fourteen Scene, six Session; Strain: Covering Fire 1, Grind Them Down 2, Unit Anchor 2, Last Round 2, Weapon Platform 2, Old Dog 1d4",
  ["beaten_zone", "fire_and_adapt", "weapon_platform"].every(k => vg.talents[k]?.usage_limit === "scene") && vg.talents.old_dog?.usage_limit === "session"
  && Object.values(vg.talents).filter(t => t.usage_limit === "scene").length === 14 && Object.values(vg.talents).filter(t => t.usage_limit === "session").length === 6
  && [["covering_fire", "1"], ["grind_them_down", "2"], ["unit_anchor", "2"], ["last_round", "2"], ["weapon_platform", "2"], ["old_dog", "1d4"]].every(([k, v]) => vg.talents[k]?.strain === v));
check("VG0e economy: Open the Lane, Dead Ground, Old Dog and Unbroken are free actions, Weapon Platform is a maneuver",
  ["open_the_lane", "dead_ground", "old_dog", "unbroken"].every(k => vg.talents[k]?.type?.economy === "free_action") && vg.talents.weapon_platform?.type?.economy === "maneuver");
const vgBase = (xp) => ({ char_creation_lock: "1", primary_career: "vanguard", primary_career_xp_spent: String(xp) });
const vgtick = (...ks) => Object.fromEntries(ks.map(k => [`vanguard_${k}`, "1"]));
const vgBox = (k) => STORE[`used_scene_vanguard_${k}`] === "1" || STORE[`used_session_vanguard_${k}`] === "1";
const vgTier = () => rows().filter(r => !isNet(r));
/* Character A as built in the sandbox, before migration: all of Tiers 1 to 4 of the OLD tree (Iron Gut, not Endurance Conditioning) and Unbroken. */
const VG_T1 = ["battle_hardened", "dig_in", "grunts_eye", "strain_buffer", "weapon_transition"];
const VG_T2 = ["covering_fire", "keep_moving", "read_the_field", "sustained_fire", "weight_of_experience"];
const VG_T3 = ["beaten_zone", "fieldcraft", "fire_and_adapt", "iron_gut", "open_the_lane"];
const VG_T4 = ["controlled_withdrawal", "grind_them_down", "last_round", "unit_anchor", "weapon_platform"];
const VG_A = [...VG_T1, ...VG_T2, ...VG_T3, ...VG_T4, "unbroken"];
const VG_LOST = ["iron_gut", "last_round", "unbroken"];
const VG_KEPT = VG_A.filter(k => !VG_LOST.includes(k));
reset({ ...vgBase(275), ...vgtick(...VG_A), used_scene_vanguard_covering_fire: "1", used_scene_vanguard_unit_anchor: "1", used_session_vanguard_beaten_zone: "1", used_session_vanguard_last_round: "1", used_session_vanguard_unbroken: "1" }); run();
eq("VG1 Iron Gut, Last Round and Unbroken are unticked; the other eighteen talents stay ticked", [VG_LOST.map(k => STORE[`vanguard_${k}`]), VG_KEPT.map(k => STORE[`vanguard_${k}`])], [VG_LOST.map(() => "0"), VG_KEPT.map(() => "1")]);
eq("VG1b one retired row at Tier 3 (Iron Gut) and unmet rows at Tiers 4 and 5, nothing for a surviving talent", [vgTier().map(gdetail).sort(), vgTier().some(r => VG_KEPT.some(k => r.log_detail.includes(TRANS[vg.talents[k].name_key])))], [["3R", "4U", "5U"], false]);
eq("VG1c the rows name Iron Gut, Last Round and Unbroken, refunding 15, 20 and 30 XP",
  [vgTier().filter(r => gdetail(r) === "3R").map(r => /Iron Gut/.test(r.log_detail) && /- 15 XP refunded/.test(r.log_detail)),
   vgTier().filter(r => gdetail(r) === "4U").map(r => /Last Round/.test(r.log_detail) && /- 20 XP refunded/.test(r.log_detail)),
   vgTier().filter(r => gdetail(r) === "5U").map(r => /Unbroken/.test(r.log_detail) && /- 30 XP refunded/.test(r.log_detail))], [[true], [true], [true]]);
eq("VG1d the net row reads 275 -> 210 (-65) and the Careers XP figure is 210", [netRows().map(r => r.log_detail), STORE.primary_career_xp_spent], [[`${netLabel()}: 275 -> 210 (-65)`], "210"]);
eq("VG1e the used boxes of Last Round and Unbroken are cleared; Covering Fire's and Unit Anchor's stay set; Beaten Zone's orphaned Session tick stays in the store", [vgBox("last_round"), vgBox("unbroken"), STORE.used_scene_vanguard_covering_fire, STORE.used_scene_vanguard_unit_anchor, STORE.used_session_vanguard_beaten_zone], [false, false, "1", "1", "1"]);
const afterVg = JSON.stringify(STORE), nVg = rows().length; run();
eq("VG2 idempotent", [JSON.stringify(STORE), rows().length], [afterVg, nVg]);
/* A character the sandbox did not build: Fieldcraft over Read the Field, the old gate, with no Covering Fire, and Controlled Withdrawal above it. */
const VG_B = ["grunts_eye", "read_the_field", "fieldcraft", "controlled_withdrawal"];
reset({ ...vgBase(45), ...vgtick(...VG_B), used_scene_vanguard_fieldcraft: "1", used_scene_vanguard_controlled_withdrawal: "1", used_scene_vanguard_read_the_field: "1" }); run();
eq("VG3 Fieldcraft and Controlled Withdrawal are unticked, Grunt's Eye and Read the Field stay", VG_B.map(k => STORE[`vanguard_${k}`]), ["1", "1", "0", "0"]);
eq("VG3b two unmet rows, at Tiers 3 and 4, refunding 15 and 20 XP; the net row reads 45 -> 10 (-35); the used boxes of the two are cleared and Read the Field's stays",
  [vgTier().map(gdetail).sort(), vgTier().filter(r => gdetail(r) === "3U").map(r => /Fieldcraft/.test(r.log_detail) && /- 15 XP refunded/.test(r.log_detail)), vgTier().filter(r => gdetail(r) === "4U").map(r => /Controlled Withdrawal/.test(r.log_detail) && /- 20 XP refunded/.test(r.log_detail)),
   netRows().map(r => r.log_detail), STORE.primary_career_xp_spent, [vgBox("fieldcraft"), vgBox("controlled_withdrawal")], vgBox("read_the_field")],
  [["3U", "4U"], [true], [true], [`${netLabel()}: 45 -> 10 (-35)`], "10", [false, false], true]);
/* Gates, one at a time. */
const vggate = (label, ticked, gone, nrows = 1) => { reset({ ...vgBase(0), ...vgtick(...ticked) }); run(); eq(label, [gone, ticked.filter(k => k !== gone).every(k => STORE[`vanguard_${k}`] === "1"), STORE[`vanguard_${gone}`], vgTier().length], [gone, true, "0", nrows]); };
vggate("VG4 Fieldcraft over Read the Field, the old gate, is unticked as unmet", ["grunts_eye", "read_the_field", "fieldcraft"], "fieldcraft");
vggate("VG4b Last Round over Weight of Experience with no Endurance Conditioning is unticked as unmet", ["battle_hardened", "weight_of_experience", "last_round"], "last_round");
vggate("VG4c Iron Gut, retired, is unticked and refunded even over a ticked Weight of Experience", ["battle_hardened", "weight_of_experience", "iron_gut"], "iron_gut");
reset({ ...vgBase(0), ...vgtick("battle_hardened", "weight_of_experience", "last_round", "unbroken") }); run();
eq("VG4d Unbroken over a Last Round that is itself unmet is unticked too (a cascade, two rows, Tiers 4 and 5)", [["battle_hardened", "weight_of_experience", "last_round", "unbroken"].map(k => STORE[`vanguard_${k}`]), vgTier().map(gdetail).sort()], [["1", "1", "0", "0"], ["4U", "5U"]]);
const vgstays = (label, ticked) => { reset({ ...vgBase(0), ...vgtick(...ticked) }); run(); eq(label, ticked.map(k => STORE[`vanguard_${k}`]), ticked.map(() => "1")); eq(label + " (no row)", rows().length, 0); };
vgstays("VG5 Weight of Experience opens Endurance Conditioning, Endurance Conditioning opens Last Round, Last Round opens Unbroken", ["battle_hardened", "weight_of_experience", "endurance_conditioning", "last_round", "unbroken"]);
vgstays("VG5b Covering Fire opens Fieldcraft and Fire and Adapt, Fieldcraft opens Controlled Withdrawal, Fire and Adapt opens Grind Them Down, Grind Them Down opens Old Dog", ["weapon_transition", "covering_fire", "fieldcraft", "fire_and_adapt", "controlled_withdrawal", "grind_them_down", "old_dog"]);
vgstays("VG5c Read the Field opens Open the Lane, Open the Lane opens Unit Anchor, Unit Anchor opens Tactical Anchor", ["grunts_eye", "read_the_field", "open_the_lane", "unit_anchor", "tactical_anchor"]);
vgstays("VG5d Dig In opens Sustained Fire, Sustained Fire opens Beaten Zone, Beaten Zone opens Weapon Platform, Weapon Platform opens Dead Ground and Unstoppable Barrage", ["dig_in", "sustained_fire", "beaten_zone", "weapon_platform", "dead_ground", "unstoppable_barrage"]);

/* ── W. Wiring ────────────────────────────────────────────────────── */
check("W1 no separate reconciler or rule function", !/reconcileCareerPrerequisites|careerUnmetTalents/.test(code));
check("W1b updateCareerTalentEnables is still called on open from refreshCareersOnOpen", /refreshCareersOnOpen = [\s\S]{0,3000}?updateCareerTalentEnables\(primary\)/.test(code));
const keys = Object.keys(TRANS);
["changelog_change_unticked-u", "changelog_detail_net_xp-u", "changelog_detail_refunded-u", "changelog_detail_retired-u", "changelog_detail_unmet-u"].forEach(k => {
  check(`W2 ${k} exists`, TRANS[k] !== undefined);
  const i = keys.indexOf(k);
  check(`W3 ${k} in alphabetical position`, i > 0 && keys[i - 1] < k && (i === keys.length - 1 || keys[i + 1] > k));
});
check("W4 declared once", (code.match(/const updateCareerTalentEnables\s*=/g) || []).length === 1);

/* The Change Log subject label must resolve through career_<key>-u; a bare <key>-u lookup misses and silently falls back to the name. */
check("W5 no career key was looked up bare (<career>-u) by the Change Log", !MISSES.some(k => /-u$/.test(k) && Object.keys(CDM).includes(k.slice(0, -2))), JSON.stringify([...new Set(MISSES)].filter(k => Object.keys(CDM).includes(k.slice(0, -2)))));

/* ── R12. Volume I Revision 1.2 prerequisites (Todo 59, 2026-12-27) ─────────────────────────── */
Object.entries(REV12_PREREQS).forEach(([ck, now]) => { const [career, key] = ck.split("."); const t = CDM[career].talents[key]; delete t.prerequisiteAll; Object.assign(t, JSON.parse(JSON.stringify(now))); });
const R12 = {
	"combat_medic.quickdraw_injector": ["or", "injector_harness", "painkiller_protocol"], "combat_medic.veil_immunologist": ["or", "pressure_seal", "vital_scan_overlay"],
	"icon.resonant_persona": ["one", "emotional_contagion"], "icon.cultural_gravity": ["and", "resonant_persona", "stagecraft"],
	"icon.this_moment_will_be_remembered": ["or", "cultural_gravity", "burning_signature"], "investigator.reconstructive_pass": ["or", "initial_read", "deliberate_follow_up"],
	"investigator.veil_discontinuity_sense": ["one", "resonance_trace"], "investigator.decisive_leverage": ["and", "crack_the_mask", "casefile_momentum"],
	"marksman.counter_sniper_protocol": ["one", "counter_sniper_drill"], "pathfinder.trail_hardened": ["one", "strain_buffer"], "shadowblade.final_knife": ["one", "blurred_step"],
	"slicer.predictive_override": ["one", "system_sniffer"], "slicer.silent_loop": ["one", "false_readout"], "slicer.iceburn_protocol": ["one", "aggressive_handshake"],
	"street_ronin.stillness_in_motion": ["one", "urban_footwork"], "street_ronin.duelmasters_claim": ["one", "hold_the_line"], "vanguard.fire_and_adapt": ["one", "weapon_transition"],
	"vanguard.fieldcraft": ["one", "weapon_transition"], "gravesinger.deathmark": ["one", "lingering_weakness"], "mindbender.sever_influence": ["and", "mental_ward", "interrupt_intention"],
	"hexbreaker.dancing_weapon": ["and", "folded_assault", "weapon_recall"], "soul_forger.borrowed_hands": ["one", "workshop_wisp"],
	"soul_forger.linked_restoration": ["or", "borrowed_hands", "emergency_restart"], "soul_forger.stand_behind_me": ["and", "brace_the_frame", "bonded_construct"],
	"soul_forger.cathedral_of_scrap": ["one", "battlefield_reclamation"], "soul_forger.unbroken_creation": ["and", "emergency_restart", "linked_restoration"]
};
Object.entries(R12).forEach(([ck, [kind, ...keys]]) => {
	const t = REV12_PREREQS[ck];
	const want = kind === "one" ? { prerequisite: keys[0] } : kind === "or" ? { prerequisite: keys } : { prerequisite: "", prerequisiteAll: keys };
	check(`R12a ${ck} has the book's prerequisite (${kind})`, JSON.stringify(t) === JSON.stringify(want), JSON.stringify(t));
});
const r12 = (career, ticks, xp) => { reset({ char_creation_lock: "1", primary_career: career, primary_career_xp_spent: String(xp || 500), ...Object.fromEntries(ticks.map((k) => [`${career}_${k}`, "1"])) }); run(); return (k) => STORE[`${career}_${k}`]; };
let got = r12("slicer", ["signal_ghost", "trace_evasion_protocol", "silent_loop"]);
eq("R12b Silent Loop held through Trace Evasion Protocol without False Readout is unticked as unmet", [got("silent_loop"), got("trace_evasion_protocol")], ["0", "1"]);
got = r12("slicer", ["false_readout", "silent_loop"]);
eq("R12c Silent Loop on False Readout alone stays", got("silent_loop"), "1");
got = r12("shadowblade", [...SDB_T1, ...SDB_T2, ...SDB_T3, "blurred_step", "final_knife"]);
eq("R12d Final Knife on Blurred Step stays, without Phantom Reversal", got("final_knife"), "1");
got = r12("shadowblade", [...SDB_T1, ...SDB_T2, ...SDB_T3, "phantom_reversal", "final_knife"]);
eq("R12e Final Knife on Phantom Reversal alone is unticked", got("final_knife"), "0");
got = r12("icon", ["command_the_stage", "emotional_contagion", "resonant_persona"]);
eq("R12f Resonant Persona on Emotional Contagion alone stays (loosened)", got("resonant_persona"), "1");
got = r12("pathfinder", ["strain_buffer", "trail_hardened"]);
eq("R12g Trail Hardened on Strain Buffer alone stays (loosened)", got("trail_hardened"), "1");
got = r12("soul_forger", ["bonded_construct", "resonant_armament", "crew_signals", "instinctive_partnership", "unbroken_creation"]);
eq("R12h Unbroken Creation over Instinctive Partnership is unticked: it needs Emergency Restart and Linked Restoration", got("unbroken_creation"), "0");
got = r12("mindbender", ["read_their_priorities", "divert_attention", "interrupt_intention", "sever_influence"]);
eq("R12i Sever Influence without Mental Ward is unticked; with it, it stays", got("sever_influence"), "0");
got = r12("mindbender", ["mental_ward", "read_their_priorities", "divert_attention", "interrupt_intention", "sever_influence"]);
eq("R12j Sever Influence with Mental Ward and Interrupt Intention stays", got("sever_influence"), "1");
check("R12l every career carries the Revision 1.2 stamp (characters_and_city-u 3.261226, 2026-12-26)", REV12_SOURCE_CAREERS.every((c) => { const t = REV12_SOURCE[c] || CDM[c].source; return t.doc === "characters_and_city-u" && t.version === "3.261226" && t.date === "2026-12-26"; }));
eq("R12k the book's cadences: Cultural Gravity Session, Crimson Cascade, Precision Override and Counter-Sniper Protocol Scene (Todo 81)", REV12_USAGE,
	{ "icon.cultural_gravity": "session", "shadowblade.crimson_cascade": "scene", "combat_engineer.precision_override": "scene", "marksman.counter_sniper_protocol": "scene" });

if (fails.length) { say(`FAIL (${fails.length})`); fails.forEach(f => say("  - " + f)); process.exit(1); }
say("PASS");
