#!/usr/bin/env node
/* difftest_spell_apply.js <before.html> <after.html>
 * One-off for the reflexive -> close_cast rename and the applySpellPreset refactor. Runs applySpellPreset for every
 * spell in both sheets under the same seeded character and requires identical writes (merged), and that each spell's
 * close_cast equals its former reflexive. Each sheet is loaded in its own process: loading two workers into one
 * process lets the second disturb the first (found when the first run reported 45 false differences).
 * gate.sh skips it because it compares two sheets. */
const fs = require("fs");
const { spawnSync } = require("child_process");
const say = console.log.bind(console);
const args = process.argv.slice(2);

if (args[0] === "--dump") {
  const html = fs.readFileSync(args[1], "utf8");
  const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
  const seed = () => ({ magic_elemental_mdr: "45", magic_universal_mdr: "30", primary_arcane_career: "@{magic_elemental_mdr}", char_creation_lock: "1" });
  const store = seed();
  let writes = [];
  console.log = () => {};
  Object.assign(globalThis, {
    on: () => {}, generateRowID: () => "-x", getTranslationByKey: (k) => k,
    getAttrs: (keys, cb) => { const o = {}; keys.forEach((k) => { o[k] = store[k] !== undefined ? store[k] : ""; }); cb(o); },
    setAttrs: (o, opt, cb) => { writes.push(Object.assign({}, o)); Object.assign(store, o); const f = typeof opt === "function" ? opt : cb; if (f) f(); },
    getSectionIDs: (s, cb) => cb([]), removeRepeatingRow: () => {},
  });
  const api = new Function(worker + "\nreturn { spellDataMap, applySpellPreset };")();
  const out = {};
  for (const school of Object.keys(api.spellDataMap)) {
    for (const key of Object.keys(api.spellDataMap[school])) {
      Object.keys(store).forEach((k) => delete store[k]); Object.assign(store, seed()); writes = [];
      api.applySpellPreset("repeating_spellpreset_-t_", school, key, () => {});
      const d = api.spellDataMap[school][key];
      out[`${school}.${key}`] = { flag: Boolean("close_cast" in d ? d.close_cast : d.reflexive), writes: Object.assign({}, ...writes) };
    }
  }
  console.log = say;
  fs.writeFileSync(args[2], JSON.stringify(out));
  process.exit(0);
}

const [beforePath, afterPath] = args;
if (!beforePath || !afterPath) { say("usage: difftest_spell_apply.js <before.html> <after.html>"); process.exit(2); }
const dump = (p) => {
  const tmp = require("path").join(require("os").tmpdir(), `spell_apply_${process.pid}_${Math.random().toString(36).slice(2)}.json`);
  const r = spawnSync(process.execPath, [__filename, "--dump", p, tmp], { encoding: "utf8" });
  if (r.status !== 0 || !fs.existsSync(tmp)) { say(`FAIL — could not load ${p}: ${(r.stderr || "").slice(0, 300)}`); process.exit(1); }
  const out = JSON.parse(fs.readFileSync(tmp, "utf8")); fs.unlinkSync(tmp); return out;
};
const B = dump(beforePath), A = dump(afterPath);
let bad = 0, flagged = 0;
for (const id of Object.keys(B)) {
  if (!A[id]) { say(`MISSING after: ${id}`); bad++; continue; }
  if (B[id].flag !== A[id].flag) { say(`FLAG DIFF ${id}: before ${B[id].flag} after ${A[id].flag}`); bad++; }
  if (B[id].flag) flagged++;
  for (const k of new Set([...Object.keys(B[id].writes), ...Object.keys(A[id].writes)])) {
    if (String(B[id].writes[k]) !== String(A[id].writes[k])) { say(`WRITE DIFF ${id} ${k}: before ${JSON.stringify(B[id].writes[k])} after ${JSON.stringify(A[id].writes[k])}`); bad++; }
  }
}
for (const id of Object.keys(A)) if (!B[id]) { say(`EXTRA after: ${id}`); bad++; }
if (bad) { say(`FAIL — ${bad} difference(s) across ${Object.keys(B).length} spells`); process.exit(1); }
say(`PASS — applySpellPreset writes are identical for all ${Object.keys(B).length} spells; close_cast equals reflexive for each (${flagged} flagged).`);
