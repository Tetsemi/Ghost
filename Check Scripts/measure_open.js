#!/usr/bin/env node
/* measure_open.js — what one more open costs, in one shared worker session.
 *
 * Opens N characters back to back (the Roll20 sandbox keeps one worker alive) and prints, per open: handlers
 * registered in total, change handlers INVOKED while the open ran (the init cascade), getAttrs and setAttrs calls.
 * A flat column means the open costs the same every time; a growing one is accumulation. Read-only, no asserts.
 *
 * Usage: node measure_open.js ghost_of_arcadia.html [opens=5]
 */
const fs = require("fs"), nodePath = require("path");
const say = console.log.bind(console);
console.log = () => {}; console.warn = () => {};
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const html = fs.readFileSync(htmlPath, "utf8");
const TRANS = JSON.parse(fs.readFileSync(nodePath.join(nodePath.dirname(htmlPath), "translation.json"), "utf8"));
const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const strip = (js) => js.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const code = strip(worker);
const fails = [];
const check = (n, ok, d) => { if (!ok) fails.push(`${n}${d ? ` — ${d}` : ""}`); };
const eq = (n, g, w) => check(n, JSON.stringify(g) === JSON.stringify(w), `got ${JSON.stringify(g)} want ${JSON.stringify(w)}`);

let STORE = {}, ROWSEQ = 0; const H = {}; const ERRORS = [];
const on = (ev, fn) => String(ev).trim().split(/\s+/).forEach((k) => (H[k] = H[k] || []).push(fn));
let INVOKED = 0, GETS = 0, SETS = 0;
const fire = (ev, info) => (H[ev] || []).slice().forEach((h) => { if (ev !== 'sheet:opened') INVOKED++; try { h(info || {}); } catch (e) { ERRORS.push(`${ev}: ${e.message}`); } });
const ROW = /^(repeating_[a-z-]+)_(-[^_]+)_(.+)$/;
const getAttrs = (keys, cb) => { GETS++; const o = {}; keys.forEach((k) => { o[k] = STORE[k] !== undefined ? STORE[k] : ""; }); cb(o); };
const setAttrs = (obj, opt, cb) => { SETS++;
  const done = typeof opt === "function" ? opt : cb;
  const changed = [];
  Object.keys(obj).forEach((k) => { const nv = String(obj[k]); if (STORE[k] !== nv) changed.push([k, STORE[k], nv]); STORE[k] = nv; });
  changed.forEach(([k, pv, nv]) => {
    const info = { sourceAttribute: k, previousValue: pv, newValue: nv, sourceType: "sheetworker" };
    const m = k.match(ROW);
    if (m) fire(`change:${m[1]}:${m[3]}`, info);
    fire(`change:${k}`, info);
  });
  if (typeof done === "function") done();
};
const getSectionIDs = (sec, cb) => { const ids = new Set(); const re = new RegExp(`^${sec}_(-[^_]+)_`); Object.keys(STORE).forEach((k) => { const m = k.match(re); if (m) ids.add(m[1]); }); cb([...ids]); };
Object.assign(globalThis, {
  on, getAttrs, setAttrs, getSectionIDs,
  removeRepeatingRow: (p) => Object.keys(STORE).forEach((k) => { if (k.startsWith(p + "_")) delete STORE[k]; }),
  generateRowID: () => `-r${++ROWSEQ}`,
  getTranslationByKey: (k) => TRANS[k], getTranslationLanguage: () => "en", setTranslation: () => {},
  startRoll: () => {}, finishRoll: () => {},
});
let W;
try { W = new Function(worker + `\nreturn { careerDataMap };`)(); } catch (e) { say(`FAIL — worker threw at load: ${e.message}`); process.exit(1); }
const N = parseInt(process.argv[3] || "5", 10);
const total = () => Object.values(H).reduce((a, hs) => a + hs.length, 0);
const rows = [];
for (let n = 1; n <= N; n++) {
  STORE = { showracials: "alteri", primary_career: "gravesinger", new_character_flag: "0", gravesinger_entropy_mark: "1", gravesinger_wither: "1" };
  const h0 = total(); INVOKED = GETS = SETS = 0;
  const t0 = process.hrtime.bigint();
  fire("sheet:opened", {});
  const ms = Number(process.hrtime.bigint() - t0) / 1e6;
  rows.push({ open: n, handlers: total(), added: total() - h0, invoked: INVOKED, getAttrs: GETS, setAttrs: SETS, ms: +ms.toFixed(1) });
}
say("open  handlers  added  invoked  getAttrs  setAttrs  ms");
rows.forEach((r) => say([r.open, r.handlers, r.added, r.invoked, r.getAttrs, r.setAttrs, r.ms].map((v, i) => String(v).padStart([4, 9, 6, 8, 9, 9, 7][i])).join(" ")));
const SNAP = {};
if (process.env.SHOW_GROWTH) { /* re-run one more open and list events whose handler list grew */
  Object.entries(H).forEach(([k, v]) => (SNAP[k] = v.length));
  STORE = { showracials: "alteri", primary_career: "gravesinger", new_character_flag: "0" }; fire("sheet:opened", {});
  const g = Object.entries(H).filter(([k, v]) => v.length > SNAP[k]).map(([k, v]) => k);
  say("events that gained a handler on the last open (" + g.length + "):\n  " + g.join("\n  "));
}
if (ERRORS.length) say("handler errors: " + ERRORS.length + " e.g. " + ERRORS[0]);
