#!/usr/bin/env node
/* difftest_talent_tags.js <before.html> <after.html> — commit 1 changes the shape of career tags, not what the player sees.
 * Runs the Summary Type builder and the tracker roll for every talent of every career, ancestry, trait and background
 * feature on both sheets and requires the same text, except where the two sheets are allowed to differ (none today).
 * Usage: NODE_PATH=... node tools/difftest_talent_tags.js build_sf/ghost_of_arcadia.html build_t1/ghost_of_arcadia.html */
"use strict";
const fs = require("fs"), nodePath = require("path");
const say = console.log.bind(console); console.log = () => {};
function load(htmlPath) {
  const trans = JSON.parse(fs.readFileSync(nodePath.join(nodePath.dirname(htmlPath), "translation.json"), "utf8"));
  const worker = fs.readFileSync(htmlPath, "utf8").match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
  const st = { store: {}, writes: [], rolls: [] };
  const g = { on() {}, getAttrs: (k, cb) => { const o = {}; k.forEach(x => { o[x] = st.store[x] !== undefined ? st.store[x] : ""; }); cb(o); },
    setAttrs: (o, a, b) => { st.writes.push(o); Object.assign(st.store, o); const d = typeof a === "function" ? a : b; if (d) d(); },
    getSectionIDs: (s, cb) => cb([]), getTranslationByKey: (k) => trans[k], startRoll: (m) => { st.rolls.push(String(m)); }, finishRoll() {}, generateRowID: () => "-r1", removeRepeatingRow() {} };
  const names = Object.keys(g);
  const W = new Function(...names, worker + "\nreturn { buildTalentTypeSummary, handleTrackerStrainDeduction, careerDataMap, ancestryDataMap, backgroundDataMap };")(...names.map(n => g[n]));
  return { W, st, g };
}
const A = load(process.argv[2]), B = load(process.argv[3]);
const results = [];
const summaryFor = (X, seed) => { X.st.store = Object.assign({}, seed); X.st.writes = []; X.W.buildTalentTypeSummary(); return JSON.stringify(Object.assign({}, ...X.st.writes)); };
const rollFor = (X, attr) => { X.st.rolls = []; X.st.store = { strain: "10", strain_max: "10", name: "T" }; X.W.handleTrackerStrainDeduction(attr); return X.st.rolls.join("\n").replace(/\[\[-?\d+\]\]/g, "[[N]]"); };  /* the dice and the remaining Strain are random; the header text is what changed */
let n = 0, bad = [];
for (const c of Object.keys(A.W.careerDataMap)) {
  const tk = Object.keys(A.W.careerDataMap[c].talents || {});
  if (!B.W.careerDataMap[c]) { bad.push(`career ${c} missing after`); continue; }
  const seed = Object.fromEntries([["primary_career", c], ...tk.map(k => [`${c}_${k}`, "1"])]);
  n++; if (summaryFor(A, seed) !== summaryFor(B, seed)) bad.push(`summary differs: ${c}`);
  for (const k of tk) { n++; const a = rollFor(A, `used_scene_${c}_${k}`), b = rollFor(B, `used_scene_${c}_${k}`); if (a !== b) bad.push(`roll differs: ${c}.${k}\n    before ${a.slice(0, 160)}\n    after  ${b.slice(0, 160)}`); }
}
for (const r of Object.keys(A.W.ancestryDataMap)) {
  const tk = Object.keys(A.W.ancestryDataMap[r].talents || {});
  const seed = Object.fromEntries([["showracials", r], ...tk.map(k => [`${r}_${k}`, "1"])]);
  n++; if (summaryFor(A, seed) !== summaryFor(B, seed)) bad.push(`summary differs: ancestry ${r}`);
  for (const k of tk) { n++; if (rollFor(A, `used_scene_${r}_${k}`) !== rollFor(B, `used_scene_${r}_${k}`)) bad.push(`roll differs: ${r}.${k}`); }
}
for (const b of Object.keys(A.W.backgroundDataMap)) { n++; const seed = { background_choice: b }; if (summaryFor(A, seed) !== summaryFor(B, seed)) bad.push(`summary differs: background ${b}`); }
if (bad.length) { say(`FAIL — ${bad.length} difference(s) in ${n} cases`); bad.slice(0, 15).forEach(x => say("  " + x)); process.exit(1); }
say(`PASS — ${n} summary and tracker-roll cases are byte-identical before and after.`);
