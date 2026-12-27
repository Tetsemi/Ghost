#!/usr/bin/env node
/*
 * Ghost of Arcadia — composite Strain costs, first batch (2026-12-09).
 *
 * Twenty career talents were left with a blank Strain because the file wrote the cost as prose. The rules author's answer 1 (2026-12-09) fixed the
 * amounts. Fifteen of them fit the sheet's existing field (a whole number or a dice string, which parseStrainExpr and handleTrackerStrainDeduction already
 * charge), because Strain is one pool and an "additional" cost is charged by the talent's own tracker box and sums with the base action or spell:
 *   Codeweaver   arc_thread_override 2, cascade_override 2, command_injection 2
 *   Dreamshaper  layered_deception 1, perfect_mask 2, persistent_construct 2
 *   Gravesinger  corpse_channel 2, deep_siphon 2, lingering_weakness 1
 *   Investigator preemptive_positioning 2, ready_before_it_breaks 1
 *   Mindbender   linked_suggestion 2
 *   Soul Forger  linked_restoration 2 (with Resonant Patch's own 2, 4 total)
 *   Spirit Warden shared_resolve 1d4 (only the paid upgrade; the passive range increase is free)
 *   Stormweaver  unbound_power 1d6
 * Hijack Protocol (1), Tendon Drive (2) and Warded Advance (1) joined the list on 2026-12-09 once they had a counter design (usage_first_free, usage_max,
 * usage_pool; test_counter_pool.js drives those). Two stay blank ON PURPOSE and are asserted blank here, so the gap is bounded and visible rather than silent
 * (the same treatment as the deferred weaponModDataMap fields): soul_forger.bonded_construct and workshop_wisp cost credits in Downtime, not Strain, and
 * (ruled 2026-12-09) get no Money Ledger hook because the material costs differently per character. If one is ever ruled, move it from HELD to RULED.
 *
 * The harness EXECUTES the whole worker and drives the real handleTrackerStrainDeduction, so the numbers are what a player's tracker box charges.
 *
 * Usage: node test_composite_strain.js ghost_of_arcadia.html [css] [translation.json]
 */
const fs = require("fs");
const path = require("path");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const trPath = process.argv[4] || path.join(path.dirname(htmlPath), "translation.json");
const raw = fs.readFileSync(htmlPath, "utf8");
const TR = JSON.parse(fs.readFileSync(trPath, "utf8"));
const js = raw.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const REAL_LOG = console.log;
console.log = () => {};
const fails = [];
const bad = (m) => fails.push(m);
const eq = (got, want, what) => { if (JSON.stringify(got) !== JSON.stringify(want)) bad(`${what}: got ${JSON.stringify(got)} want ${JSON.stringify(want)}`); };

const RULED = {
  codeweaver: { arc_thread_override: "2", cascade_override: "2", command_injection: "2" },
  dreamshaper: { layered_deception: "1", perfect_mask: "2", persistent_construct: "2" },
  gravesinger: { corpse_channel: "2", deep_siphon: "2", lingering_weakness: "1" },
  investigator: { preemptive_positioning: "2", ready_before_it_breaks: "1" },
  mindbender: { linked_suggestion: "2" },
  soul_forger: { linked_restoration: "2" },
  spirit_warden: { shared_resolve: "1d4" },
  stormweaver: { unbound_power: "1d6" },
  // the three that needed a counter design (2026-12-09); test_counter_pool.js covers their counter fields
  bioforged: { tendon_drive: "2" },
  combat_engineer: { hijack_protocol: "1" },
  sigilbound: { warded_advance: "1" },
};
const HELD = [["soul_forger", "bonded_construct"], ["soul_forger", "workshop_wisp"]];

/* ── stubs ───────────────────────────────────────────────────────────── */
let STORE = {};
let ROLLS = [];
globalThis.on = () => {};
globalThis.getAttrs = (keys, cb) => { const o = {}; keys.forEach((k) => { const v = STORE[k.toLowerCase()]; o[k] = v !== undefined ? v : ""; }); cb(o); };
globalThis.setAttrs = (obj, opt, cb) => { const done = typeof opt === "function" ? opt : cb; Object.keys(obj).forEach((k) => { STORE[k.toLowerCase()] = obj[k]; }); if (typeof done === "function") done(); };
globalThis.getSectionIDs = (s, cb) => cb([]);
globalThis.generateRowID = () => "-Row1";
globalThis.removeRepeatingRow = () => {};
globalThis.getTranslationByKey = (k) => (TR[k] !== undefined ? TR[k] : k);
globalThis.startRoll = (msg, cb) => { ROLLS.push(msg); if (typeof cb === "function") cb({ rollId: "r1" }); };
globalThis.finishRoll = () => {};
let W;
try { W = new Function(js + "\nreturn { careerDataMap, parseStrainExpr, handleTrackerStrainDeduction };")(); }
catch (e) { REAL_LOG("FAIL — worker threw at load:\n  " + e.message); process.exit(1); }
const cdm = W.careerDataMap;

/* ── 1. The fifteen hold the ruled amount; the stamp follows ─────────── */
let n = 0;
Object.entries(RULED).forEach(([ck, ts]) => {
  // Combat Engineer was re-stamped by the Deadzone Entry ruling of 2026-12-19, and Mindbender and Sigilbound by their Etiquette (Specify) lists (Todo 125,
  // 2026-12-24), and Bioforged and Soul Forger by their Revision 1.2 entry requirements (Todo 60, 2026-12-26); the others keep the 2026-12-09 stamp
  const V1 = ["3.261226", "2026-12-26"];
  // and since Volume I Revision 1.2, every career, whose rules texts Revision 1.2 replaced (Todo 59, 2026-12-27), carry its stamp
  const REV12 = new Set(["arcane_gunslinger", "bioforged", "codeweaver", "combat_engineer", "combat_medic", "dreamshaper", "faceman", "gravesinger", "hexbreaker", "icon", "investigator", "marksman", "mindbender", "operator", "pathfinder", "pilot", "shadowblade", "sigilbound", "slicer", "soul_forger", "soulmender", "spirit_warden", "stormweaver", "street_ronin", "vanguard", "veil_dancer"]);
  const later = REV12.has(ck) ? V1 : { combat_engineer: ["3.261219", "2026-12-19"], mindbender: ["3.261224", "2026-12-24"], sigilbound: ["3.261224", "2026-12-24"], bioforged: V1, soul_forger: V1 }[ck];
  eq(cdm[ck]?.source?.version, later ? later[0] : "3.261209", `${ck}: source version`);
  eq(cdm[ck]?.source?.date, later ? later[1] : "2026-12-09", `${ck}: source date`);
  Object.entries(ts).forEach(([tk, want]) => {
    n++;
    const t = cdm[ck]?.talents?.[tk];
    if (!t) { bad(`${ck}.${tk} is missing`); return; }
    eq(t.strain, want, `${ck}.${tk}: strain`);
    const p = W.parseStrainExpr(t.strain);
    if (/^\d+$/.test(want)) eq([p.isFixed, p.fixedVal], [true, parseInt(want, 10)], `${ck}.${tk}: parses as a fixed cost`);
    else eq([p.isFixed, p.diceExpr], [false, want], `${ck}.${tk}: parses as a dice cost`);
  });
});
eq(n, 18, "number of ruled talents covered");

/* ── 2. The two held ones are still blank, deliberately ─────────────── */
HELD.forEach(([ck, tk]) => {
  const t = cdm[ck]?.talents?.[tk];
  if (!t) { bad(`${ck}.${tk} is missing`); return; }
  eq(t.strain, "", `${ck}.${tk}: held blank (see the header for why)`);
});
/* Resonant Patch's own cost is what Linked Restoration adds to: 2 + 2 = 4 */
eq(cdm.soul_forger.talents.resonant_patch.strain, "2", "soul_forger.resonant_patch: strain (Linked Restoration adds 2, 4 total)");

/* ── 3. The tracker box charges exactly that ─────────────────────────── */
const charge = (ck, tk) => {
  STORE = { strain: "10", strain_max: "10", name: "Test" }; ROLLS = [];
  const cadence = cdm[ck].talents[tk].usage_limit || "scene";
  W.handleTrackerStrainDeduction(`used_${cadence}_${ck}_${tk}`);
  return { left: parseInt(STORE.strain, 10), rolls: ROLLS.length };
};
Object.entries(RULED).forEach(([ck, ts]) => Object.entries(ts).forEach(([tk, want]) => {
  if (/^\d+$/.test(want)) {
    const r = charge(ck, tk);
    eq(r.left, 10 - parseInt(want, 10), `${ck}.${tk}: one tick charges ${want}`);
  } else {
    const sides = parseInt(want.split("d")[1], 10); const seen = new Set();
    for (let i = 0; i < 400; i++) { const r = charge(ck, tk); const spent = 10 - r.left; if (spent < 1 || spent > sides) bad(`${ck}.${tk}: ${want} charged ${spent}`); seen.add(spent); }
    if (seen.size < 2) bad(`${ck}.${tk}: ${want} never varied over 400 ticks, so it is not being rolled`);
  }
}));
HELD.forEach(([ck, tk]) => {
  const r = charge(ck, tk);
  eq(r.left, 10, `${ck}.${tk}: a held talent charges no Strain yet`);
});

console.log = REAL_LOG;
if (fails.length) { console.log("FAIL — " + fails.length + " problem(s):\n  " + fails.join("\n  ")); process.exit(1); }
console.log("PASS — composite Strain: 18 ruled costs stored and charged by the tracker box, 2 held blank on purpose, every career stamp at 3.261226 (Revision 1.2)");
