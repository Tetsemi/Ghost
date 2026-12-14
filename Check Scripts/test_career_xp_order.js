#!/usr/bin/env node
/* test_career_xp_order.js — the career talent XP total is right when Roll20 runs the two XP watchers interleaved.
 *
 * Both career XP watchers listen to the same triggers (a talent tick, xpledger_recalc_tick). The primary one
 * writes primary_career_xp_total; the secondary one reads it to build xp_spent_career_talent. In Roll20 every
 * getAttrs, getSectionIDs and setAttrs completes later, in order, so the secondary read happens before the
 * primary write and the stored total keeps the OLD primary figure. The other harnesses complete each call at
 * once, which runs the primary watcher to the end first and cannot show this. This one queues every call.
 *
 *   X1  one tick, primary talents refunded: xp_spent_career_talent = new primary total + secondary total
 *   X2  the same with no secondary rows (the secondary zeroing path must not disturb the primary figure)
 *   X3  the secondary watcher is registered on change:primary_career_xp_total (the mechanism, asserted on the source)
 *   X4  with that event removed from the registration, X5 fails
 *   X5  a late write to primary_career_xp_total (the stale-read state seen in the sandbox) brings the total back into line
 *
 * Usage: node test_career_xp_order.js ghost_of_arcadia.html
 */
const fs = require("fs");
const say = console.log.bind(console);
console.log = () => {};
const html = fs.readFileSync(process.argv[2] || "ghost_of_arcadia.html", "utf8");
const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const strip = (js) => js.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const fails = [];
const check = (n, ok, d) => { if (!ok) fails.push(`${n}${d ? ` — ${d}` : ""}`); };

let STORE = {}, QUEUE = [], HANDLERS = [], CAPTURE = false;
const on = (ev, fn) => { if (CAPTURE) HANDLERS.push({ events: String(ev).split(/\s+/), fn }); };
const defer = (f) => QUEUE.push(f);
const getAttrs = (keys, cb) => defer(() => { const o = {}; keys.forEach(k => { o[k] = STORE[k] !== undefined ? STORE[k] : ""; }); cb(o); });
const getSectionIDs = (sec, cb) => defer(() => { const ids = new Set(); const re = new RegExp(`^${sec}_(-[^_]+)_`); Object.keys(STORE).forEach(k => { const m = k.match(re); if (m) ids.add(m[1]); }); cb([...ids]); });
let LATENCY = 0;   /* a write lands this many queue turns after it is issued; reads are cheap, writes are round trips */
const later = (n, f) => (n > 0 ? defer(() => later(n - 1, f)) : f());
const setAttrs = (obj, opt, cb) => defer(() => later(LATENCY, () => {
  const done = typeof opt === "function" ? opt : cb;
  const changed = [];
  Object.keys(obj).forEach(k => { const nv = String(obj[k]); if (STORE[k] !== nv) changed.push([k, STORE[k], nv]); STORE[k] = nv; });
  changed.forEach(([k, pv, nv]) => HANDLERS.filter(h => h.events.includes(`change:${k}`)).forEach(h => h.fn({ sourceAttribute: k, previousValue: pv, newValue: nv, sourceType: "sheetworker" })));
  if (typeof done === "function") done();
}));
const drain = () => { let n = 0; while (QUEUE.length) { QUEUE.shift()(); if (++n > 100000) throw new Error("queue did not drain"); } };
const generateRowID = () => "-r1";
const getTranslationByKey = (k) => k;
Object.assign(globalThis, { on, getAttrs, setAttrs, getSectionIDs, generateRowID, getTranslationByKey, removeRepeatingRow: () => {} });

const load = (src) => new Function(src + `
return { registerPrimaryCareerXPWatcher, registerSecondaryCareerXPWatcher, careerDataMap };`)();
const run = (src, scenario) => {
  STORE = {}; QUEUE = []; HANDLERS = [];
  const W = load(src);
  CAPTURE = true; W.registerPrimaryCareerXPWatcher(); W.registerSecondaryCareerXPWatcher(); CAPTURE = false;
  const CDM = W.careerDataMap;
  CDM.zz_xp = { name: "zz", talents: { a: { tier: 1, cost: 10 }, b: { tier: 1, cost: 10 }, c: { tier: 1, cost: 10 } } };
  const sec = Object.keys(CDM.combat_medic.talents)[0];
  const secCost = parseInt(CDM.combat_medic.talents[sec].cost, 10);
  scenario(CDM, sec, secCost);
};
/* The refund as updateCareerTalentEnables does it: unticks written first (their change events start the primary watcher),
   and the recalculation tick written from that write's callback, while the watcher it started is still in flight. */
const tick = (clears) => { setAttrs(clears, { silent: true }, () => { setAttrs({ xpledger_recalc_tick: "t1" }); }); drain(); };

const x1 = (src) => { let got; run(src, (CDM, sec, secCost) => {
  /* three ticks were bought (25 stored); one has since been refunded, so two remain: 2 x 10 - 5 = 15 */
  STORE = { primary_career: "zz_xp", zz_xp_a: "1", zz_xp_b: "1", zz_xp_c: "1", primary_career_xp_total: "25", primary_career_xp_spent: "25",
    "repeating_secondarycareer_-s1_secondary_career": "combat_medic", [`combat_medic_${sec}`]: "1", xp_spent_career_talent: "999" };
  tick({ zz_xp_c: "0" });
  got = { total: STORE.xp_spent_career_talent, want: String(15 + secCost), primary: STORE.primary_career_xp_total };
}); return got; };
const x2 = (src) => { let got; run(src, () => {
  STORE = { primary_career: "zz_xp", zz_xp_a: "1", zz_xp_b: "1", zz_xp_c: "1", primary_career_xp_total: "25", xp_spent_career_talent: "999" };
  tick({ zz_xp_c: "0" });
  got = { total: STORE.xp_spent_career_talent, want: "15" };
}); return got; };

const sweep = (src, fn, ok) => { const bad = []; for (LATENCY = 0; LATENCY <= 6; LATENCY++) { const g = fn(src); if (!ok(g)) bad.push(`latency ${LATENCY}: ${JSON.stringify(g)}`); } LATENCY = 0; return bad; };
const ok1 = (g) => g.total === g.want && g.primary === "15";
const ok2 = (g) => g.total === g.want;
const b1 = sweep(worker, x1, ok1); check("X1 primary refund with a secondary row: total follows the new primary figure at every write latency", !b1.length, b1.join("; "));
const b2 = sweep(worker, x2, ok2); check("X2 primary refund, no secondary rows, at every write latency", !b2.length, b2.join("; "));
/* The property the fix gives: whatever order the two watchers ran in, a later change to the primary total
   brings the combined total back into line. State is the one the sandbox showed: the combined total was
   built from a stale primary figure (25) and the primary write (15) lands afterwards. */
const x5 = (src) => { let got; run(src, (CDM, sec, secCost) => {
  STORE = { primary_career: "zz_xp", zz_xp_a: "1", zz_xp_b: "1", zz_xp_c: "0", primary_career_xp_total: "25", primary_career_xp_spent: "25",
    "repeating_secondarycareer_-s1_secondary_career": "combat_medic", [`combat_medic_${sec}`]: "1",
    secondary_career_xp_total: String(secCost), xp_spent_career_talent: String(25 + secCost) };
  setAttrs({ primary_career_xp_total: "15" }); drain();
  got = { total: STORE.xp_spent_career_talent, want: String(15 + secCost) };
}); return got; };
const g5 = x5(worker); check("X5 a late primary write brings xp_spent_career_talent back into line", g5.total === g5.want, JSON.stringify(g5));
const code = strip(worker);
const reg = code.match(/const registerSecondaryCareerXPWatcher[\s\S]*?on\(\[\.\.\.talentChangeEvents, \.\.\.baseEvents\]/);
check("X3 secondary watcher listens to change:primary_career_xp_total", !!reg && /"change:primary_career_xp_total"/.test(reg[0]));
if (reg) {
  const mutant = worker.replace(/\s*"change:primary_career_xp_total",?/, (m) => (/,$/.test(m) ? "" : ""));
  const bad = mutant !== worker ? x5(mutant) : null;
  check("X4 with that event removed, X5 fails (the stale total stays)", bad !== null && bad.total !== bad.want, JSON.stringify(bad));
}
if (fails.length) { say(`FAIL (${fails.length})`); fails.forEach(f => say("  " + f)); process.exit(1); }
say("PASS test_career_xp_order.js — 5 checks");
