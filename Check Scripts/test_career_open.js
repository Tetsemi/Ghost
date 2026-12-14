#!/usr/bin/env node
/* test_career_open.js — the on-open career pass runs for EVERY sheet opened, not once per worker session.
 *
 * The Roll20 sandbox keeps one worker alive while characters are opened one after another, so module state
 * (WATCHERS_BOOTSTRAPPED, careerWatcherInitialized) survives from one sheet:opened to the next. A career pass
 * that hangs off a once-only guard therefore reconciles the first character opened and silently skips the rest
 * (found 2026-12-06: a second Gravesinger left its unmet Death Knell ticked and its tracker row showing).
 *
 *   O1  first open     unmet and retired talents are unticked and refunded
 *   O2  second open    a second character opened in the SAME module instance gets the same treatment
 *   O3  third open     and so does a third, after the first character is opened again
 *   O4  registration   opening again registers no watcher twice: career events (O4) and the TOTAL handler count (O4b)
 *   O5  wiring         the pass is called from afterAllSets (comment-stripped source), and initCareers no longer calls it
 *   O7  per character updateTrainedSkillsSummary and hydrateCareerPrereqText run on every open, not once per session
 *                      (a second character must receive its <career>_prereq_text attrs and be wired in afterAllSets)
 *
 * Usage: node test_career_open.js ghost_of_arcadia.html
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
const fire = (ev, info) => (H[ev] || []).slice().forEach((h) => { try { h(info || {}); } catch (e) { ERRORS.push(`${ev}: ${e.message}`); } });
const ROW = /^(repeating_[a-z-]+)_(-[^_]+)_(.+)$/;
const getAttrs = (keys, cb) => { const o = {}; keys.forEach((k) => { o[k] = STORE[k] !== undefined ? STORE[k] : ""; }); cb(o); };
const setAttrs = (obj, opt, cb) => {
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
const CDM = W.careerDataMap;
const base = { showracials: "alteri", primary_career: "gravesinger", new_character_flag: "0" };
const tick = (...ks) => Object.fromEntries(ks.map((k) => [`gravesinger_${k}`, "1"]));
const A = () => ({ ...base, ...tick("entropy_mark", "wither", "death_curse", "deathmark", "pale_dominion") });
const B = () => ({ ...base, ...tick("vitality_tap", "drain_momentum", "life_siphon", "soul_rend", "death_knell") });
const open = (store) => { STORE = store; fire("sheet:opened", {}); };
const states = (keys) => keys.map((k) => STORE[`gravesinger_${k}`]);
const zeros = (n) => Array(n).fill("0");

open(A());
eq("O1 the first character opened is reconciled", states(["entropy_mark", "wither", "death_curse", "deathmark", "pale_dominion"]), zeros(5));
const careerEvent = (k) => /career|gravesinger|changelog|xp/.test(k);
const handlerCount = (f) => Object.entries(H).filter(([k]) => !f || f(k)).reduce((a, [, hs]) => a + hs.length, 0);
const afterFirst = handlerCount(careerEvent), allFirst = handlerCount(), snap = Object.fromEntries(Object.entries(H).map(([k, v]) => [k, v.length]));
open(B());
eq("O2 a second character opened in the same session is reconciled", states(["vitality_tap", "drain_momentum", "life_siphon", "soul_rend", "death_knell"]), zeros(5));
open(A());
eq("O3 and a third, a character already seen", states(["entropy_mark", "wither", "death_curse", "deathmark", "pale_dominion"]), zeros(5));
check("O4b opening again registers no handler twice, anywhere (total " + allFirst + ")", handlerCount() === allFirst, `${allFirst} -> ${handlerCount()}; grew: ` + Object.entries(H).filter(([k, v]) => v.length > (snap[k] || 0)).map(([k]) => k).slice(0, 6).join(", "));
check("O4 opening again registers no career watcher twice", handlerCount(careerEvent) === afterFirst, `${afterFirst} -> ${handlerCount(careerEvent)}`);
if (process.env.SHOW_GROWTH) say("handlers " + allFirst + " -> " + handlerCount() + "; grew: " + Object.entries(H).filter(([k, v]) => v.length > (snap[k] || 0)).map(([k]) => k).slice(0, 12).join(", "));
check("O7a a later character receives its career prereq text", (STORE.gravesinger_prereq_text || "") !== "", "gravesinger_prereq_text is empty after the third open");
const bootBody = code.slice(code.indexOf("const bootstrapGlobalWatchersOnce"), code.indexOf("const buildSheetMetaUpdates"));
const aasBody = code.slice(code.indexOf("const afterAllSets"));
check("O7b the bootstrap holds no per-character call", !/updateTrainedSkillsSummary\s*\(|hydrateCareerPrereqText\s*\(/.test(bootBody));
check("O7c both are called from afterAllSets", /afterAllSets\s*=\s*\(\)\s*=>\s*\{[\s\S]{0,4000}?updateTrainedSkillsSummary\s*\(\s*\)\s*;[\s\S]{0,4000}?hydrateCareerPrereqText\s*\(\s*\)\s*;/.test(code) || /afterAllSets\s*=\s*\(\)\s*=>\s*\{[\s\S]{0,4000}?hydrateCareerPrereqText\s*\(\s*\)\s*;[\s\S]{0,4000}?updateTrainedSkillsSummary\s*\(\s*\)\s*;/.test(code));
check("O5a the career pass is called from afterAllSets", /afterAllSets\s*=\s*\(\)\s*=>\s*\{[\s\S]{0,4000}?refreshCareersOnOpen\s*\(\s*\)\s*;/.test(code));
check("O5b initCareers no longer calls updateCareerTalentEnables", !/const initCareers\s*=[\s\S]*?updateCareerTalentEnables\(/.test(code.slice(code.indexOf("const initCareers"), code.indexOf("const refreshCareersOnOpen"))));
check("O6 no handler threw during the opens", ERRORS.length === 0, ERRORS.slice(0, 3).join(" | "));
if (fails.length) { say(`FAIL — ${fails.length} failure(s)`); fails.forEach((f) => say("  " + f)); process.exit(1); }
say("PASS — every sheet opened gets its per-character passes, and no handler registers twice");
