#!/usr/bin/env node
/*
 * Ghost of Arcadia — tracker counter ceiling, pool and free first use (2026-12-09).
 *
 * Three career talents needed more than a fixed Strain figure:
 *   sigilbound.warded_advance   1 Strain per use, the player sets 1-5 by raising the counter (usage_max: 5), and each use adds 2 to a Ward Pool
 *                               (usage_pool: 2) that the player lowers by hand as it absorbs damage or is shared
 *   combat_engineer.hijack_protocol  the first round is free (usage_first_free), each extension charges 1
 *   bioforged.tendon_drive      2 per drag attempt, a plain counter
 * The harness EXECUTES the whole worker and drives the one registered tracker handler through a store that dispatches a change event for EVERY write, silent
 * ones too (the Roll20 sandbox delivers silent writes to handlers, seen 2026-12-07), so a handler that only works when silent writes are invisible fails here.
 *
 * Usage: node test_counter_pool.js ghost_of_arcadia.html [css] [translation.json]
 */
const fs = require("fs");
const path = require("path");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const cssPath = process.argv[3] || path.join(path.dirname(htmlPath), "ghost_of_arcadia.css");
const trPath = process.argv[4] || path.join(path.dirname(htmlPath), "translation.json");
const raw = fs.readFileSync(htmlPath, "utf8");
const css = fs.existsSync(cssPath) ? fs.readFileSync(cssPath, "utf8") : "";
const TR = JSON.parse(fs.readFileSync(trPath, "utf8"));
const js = raw.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const REAL_LOG = console.log;
console.log = () => {};
const fails = [];
const bad = (m) => fails.push(m);
const eq = (got, want, what) => { if (JSON.stringify(got) !== JSON.stringify(want)) bad(`${what}: got ${JSON.stringify(got)} want ${JSON.stringify(want)}`); };

/* ── stubs: a store that dispatches a change event for every write ─── */
let STORE = {}, ROLLS = [], HANDLERS = [];
globalThis.on = (events, fn) => { HANDLERS.push([String(events), fn]); };
globalThis.getAttrs = (keys, cb) => { const o = {}; keys.forEach((k) => { const v = STORE[k.toLowerCase()]; o[k] = v !== undefined ? v : ""; }); cb(o); };
const trackerHandler = (attr) => (HANDLERS.find(([ev]) => ev.split(" ").includes(`change:${attr}`)) || [])[1];
globalThis.setAttrs = (obj, opt, cb) => {
  const done = typeof opt === "function" ? opt : cb;
  const changed = [];
  Object.keys(obj).forEach((k) => { const key = k.toLowerCase(), prev = STORE[key], next = String(obj[k]); STORE[key] = obj[k]; if (String(prev ?? "") !== next) changed.push([key, prev, next]); });
  changed.forEach(([key, prev, next]) => { const h = trackerHandler(key); if (h) h({ sourceAttribute: key, newValue: next, previousValue: prev }); });
  if (typeof done === "function") done();
};
globalThis.getSectionIDs = (s, cb) => cb([]);
globalThis.generateRowID = () => "-Row1";
globalThis.removeRepeatingRow = () => {};
globalThis.getTranslationByKey = (k) => (TR[k] !== undefined ? TR[k] : k);
globalThis.startRoll = (msg, cb) => { ROLLS.push(msg); if (typeof cb === "function") cb({ rollId: "r1" }); };
globalThis.finishRoll = () => {};
let W;
try { W = new Function(js + "\nreturn { careerDataMap, trackerChangeEvent, trackerPoolAttrs };")(); }
catch (e) { REAL_LOG("FAIL — worker threw at load:\n  " + e.message); process.exit(1); }
const cdm = W.careerDataMap;

/* ── 1. data ──────────────────────────────────────────────────────────── */
const wa = cdm.sigilbound?.talents?.warded_advance, hp = cdm.combat_engineer?.talents?.hijack_protocol, td = cdm.bioforged?.talents?.tendon_drive;
eq([wa?.strain, wa?.usage_tracker, wa?.usage_max, wa?.usage_pool, wa?.usage_first_free], ["1", "counter", 5, 2, undefined], "warded_advance fields");
eq([hp?.strain, hp?.usage_tracker, hp?.usage_first_free, hp?.usage_max, hp?.usage_pool], ["1", "counter", true, undefined, undefined], "hijack_protocol fields");
eq([td?.strain, td?.usage_tracker, td?.usage_max, td?.usage_pool, td?.usage_first_free], ["2", "counter", undefined, undefined, undefined], "tendon_drive fields");
const withPool = [], withMax = [], withFree = [];
Object.entries(cdm).forEach(([ck, c]) => Object.entries(c.talents || {}).forEach(([tk, t]) => {
  if (t.usage_pool !== undefined) withPool.push(`${ck}.${tk}`);
  if (t.usage_max !== undefined) withMax.push(`${ck}.${tk}`);
  if (t.usage_first_free !== undefined) withFree.push(`${ck}.${tk}`);
}));
eq(withPool, ["sigilbound.warded_advance"], "the only talent with a pool");
eq(withMax, ["sigilbound.warded_advance"], "the only talent with a ceiling");
eq(withFree, ["combat_engineer.hijack_protocol"], "the only talent with a free first use");
["sigilbound", "combat_engineer", "bioforged"].forEach((ck) => eq([cdm[ck].source.version, cdm[ck].source.date], ["arcane_gunslinger", "bioforged", "codeweaver", "combat_engineer", "combat_medic", "dreamshaper", "faceman", "gravesinger", "hexbreaker", "icon", "investigator", "marksman", "mindbender", "operator", "pathfinder", "pilot", "shadowblade", "sigilbound", "slicer", "soul_forger", "soulmender", "spirit_warden", "stormweaver", "street_ronin", "vanguard", "veil_dancer"].includes(ck) ? ["3.261226", "2026-12-26"] /* Revision 1.2, Todo 59 */ : ck === "combat_engineer" ? ["3.261219", "2026-12-19"] : ck === "sigilbound" ? ["3.261224", "2026-12-24"] /* Etiquette (Specify) list, Todo 125 */ : ["3.261226", "2026-12-26"] /* Bioforged: Revision 1.2 entry requirements, Todo 60 */, `${ck}: source stamp`));
eq(W.trackerPoolAttrs, ["used_scene_sigilbound_warded_advance"], "trackerPoolAttrs");
eq(W.trackerChangeEvent.split(" ").includes("change:used_scene_sigilbound_warded_advance_pool"), true, "the pool attr is on the tracker event");

/* ── 2. Warded Advance: tick, step, ceiling, pool ─────────────────────── */
const BOX = "used_scene_sigilbound_warded_advance", USES = BOX + "_uses", POOL = BOX + "_pool";
const fresh = (strain) => { STORE = { strain: String(strain), strain_max: "10", name: "Test", [BOX]: "0", [USES]: "0", [POOL]: "0" }; ROLLS = []; };
const set = (attr, val) => {
  const key = attr.toLowerCase(), prev = STORE[key], h = trackerHandler(key);
  STORE[key] = String(val);
  if (!h) { bad(`no handler is registered for change:${key}, so setting it to ${JSON.stringify(val)} does nothing`); return; }   // fail by name, not by crashing
  h({ sourceAttribute: key, newValue: String(val), previousValue: prev });
};
const st = () => ({ strain: +STORE.strain, uses: STORE[USES], pool: STORE[POOL] });

fresh(10); set(BOX, "on");
eq(st(), { strain: 9, uses: "1", pool: "2" }, "tick: 1 Strain, count 1, pool 2");
eq(ROLLS.length, 1, "tick posts one roll line, not two");
set(USES, 3);
eq(st(), { strain: 7, uses: "3", pool: "6" }, "raise 1 to 3: 2 more Strain, pool +4");
set(POOL, 3);
eq(st().pool, "3", "the player can lower the pool by hand and it stays");
set(USES, 4);
eq(st(), { strain: 6, uses: "4", pool: "5" }, "raise 3 to 4 after a hand-lowered pool: pool 3 + 2 = 5, not 2 x 4");
set(USES, 2);
eq(st(), { strain: 6, uses: "2", pool: "5" }, "lowering the count refunds nothing and leaves the pool alone");
set(USES, 4);   // 2 -> 4 is two further uses, charged again
eq(st(), { strain: 4, uses: "4", pool: "9" }, "stepping back up charges again and adds to the pool (the sheet's own grant is never refused, the hand-lowered pool + 4)");

fresh(10); set(BOX, "on"); set(USES, 5);
eq(st(), { strain: 5, uses: "5", pool: "10" }, "five uses: 5 Strain, pool 10");
set(USES, 6);
eq(st(), { strain: 5, uses: "5", pool: "10" }, "a step past the ceiling is refused: count back to 5, no Strain, no pool");
set(USES, 9);
eq(st(), { strain: 5, uses: "5", pool: "10" }, "a number typed far past the ceiling is refused the same way");
fresh(10); set(BOX, "on"); set(USES, 3);
set(USES, 9);
eq(st(), { strain: 7, uses: "3", pool: "6" }, "typing 9 from 3 is refused outright, not clamped to 5");

fresh(10); set(BOX, "on"); set(USES, 3);   // pool 6, limit 6
set(POOL, 3); set(POOL, 5);
eq(st().pool, "5", "raising a lowered pool by hand is allowed up to what the uses bought (6)");
set(POOL, 7);
eq(st().pool, "5", "raising the pool past 2 x the count is refused: back to the previous value");
set(POOL, "");
eq(st().pool, "0", "a blank pool reads as 0");
set(POOL, -4);
eq(st().pool, "0", "a negative pool reads as 0");

fresh(10); set(BOX, "on"); set(USES, 2);
set(BOX, "0");
eq(st(), { strain: 8, uses: "0", pool: "0" }, "unticking zeroes the count and the pool with no refund");
set(BOX, "on");
eq(st(), { strain: 7, uses: "1", pool: "2" }, "ticking again starts a fresh pool of 2, not the old one");
set(POOL, 3);
eq(st().pool, "2", "a fresh tick also resets what the sheet has granted: the pool cannot be raised past its new 2");

// only a talent minimum still blocks; without one a use at 0 Strain is paid from HP
wa.min_strain = 1;
fresh(0); set(BOX, "on");
eq([STORE[BOX], STORE[USES], STORE[POOL], +STORE.strain], ["0", "0", "0", 0], "a tick at 0 Strain is blocked: box reset, no count, no pool");
fresh(10); set(BOX, "on"); STORE.strain = "0"; set(USES, 2);
eq(st(), { strain: 0, uses: "1", pool: "2" }, "a step at 0 Strain is blocked: the count goes back and the pool is not raised");
delete wa.min_strain;
fresh(0); STORE.hp = "10"; set(BOX, "on");
eq([STORE[BOX], STORE[USES], STORE[POOL], +STORE.strain, +STORE.hp], ["on", "1", "2", 0, 9], "a tick at 0 Strain is paid from HP and opens the pool");

/* ── 3. Hijack Protocol: the first round is free ──────────────────────── */
const HBOX = "used_session_combat_engineer_hijack_protocol", HUSES = HBOX + "_uses";
STORE = { strain: "10", strain_max: "10", name: "Test", [HBOX]: "0", [HUSES]: "0" }; ROLLS = [];
set(HBOX, "on");
eq([+STORE.strain, STORE[HUSES], ROLLS.length], [10, "1", 1], "Hijack Protocol: the first round costs nothing, count 1, one line posted");
set(HUSES, 2);
eq([+STORE.strain, STORE[HUSES]], [9, "2"], "Hijack Protocol: the first extension costs 1");
set(HUSES, 4);
eq([+STORE.strain, STORE[HUSES]], [7, "4"], "Hijack Protocol: two more extensions cost 2");
set(HBOX, "0"); set(HBOX, "on");
eq([+STORE.strain, STORE[HUSES]], [7, "1"], "Hijack Protocol: a fresh tick is free again");

/* ── 4. Tendon Drive: 2 per attempt ───────────────────────────────────── */
const TBOX = "used_scene_bioforged_tendon_drive", TUSES = TBOX + "_uses";
STORE = { strain: "10", strain_max: "10", name: "Test", [TBOX]: "0", [TUSES]: "0" }; ROLLS = [];
set(TBOX, "on"); eq(+STORE.strain, 8, "Tendon Drive: the first attempt costs 2");
set(TUSES, 3); eq(+STORE.strain, 4, "Tendon Drive: two more attempts cost 4");

/* ── 5. markup, CSS, translation ──────────────────────────────────────── */
const poolInputs = [...raw.matchAll(/name="attr_used_\w+_pool"/g)].map((m) => m[0]);
eq(poolInputs, ['name="attr_used_scene_sigilbound_warded_advance_pool"'], "exactly one pool input in the markup");
check_markup: {
  const row = raw.match(/<div class="sheet-tracker-item[^"]*sheet-sigilbound-warded-advance">[\s\S]*?<\/div>/);
  const ok = row && /type="checkbox"[^>]*sheet-tracker-checkbox[\s\S]*_uses"[^>]*sheet-tracker-counter[\s\S]*sheet-tracker-pool-label[\s\S]*_pool"[^>]*sheet-tracker-counter sheet-tracker-pool[^>]*min="0"/.test(row[0]);
  if (!ok) bad("the Warded Advance row is not checkbox, counter, pool label, pool input in that order");
}
const code = raw.replace(/\/\*[\s\S]*?\*\//g, "");
if (css) {
  const c = css.replace(/\/\*[\s\S]*?\*\//g, "");
  if (!/span\.sheet-tracker-pool-label\s*\{\s*display:\s*none/.test(c)) bad("CSS: the pool label is not hidden by default");
  if (!/input\.sheet-tracker-checkbox:checked\s*~\s*span\.sheet-tracker-pool-label\s*\{\s*display:\s*inline/.test(c)) bad("CSS: the pool label is not revealed with the ticked box");
  if (!/input\.sheet-tracker-checkbox:checked\s*~\s*input\.sheet-tracker-counter\s*\{\s*display:\s*block/.test(c)) bad("CSS: the counter reveal rule the pool input shares is missing");
}
if (!TR["tracker_pool-u"]) bad("translation.json has no tracker_pool-u");
const keys = Object.keys(TR); if (JSON.stringify(keys) !== JSON.stringify([...keys].sort())) bad("translation.json is not sorted");

console.log = REAL_LOG;
if (fails.length) { console.log("FAIL — " + fails.length + " problem(s):\n  " + fails.join("\n  ")); process.exit(1); }
console.log("PASS — counter ceiling, pool and free first use: Warded Advance, Hijack Protocol and Tendon Drive behave as ruled, with silent writes delivered");
