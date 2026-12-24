#!/usr/bin/env node
/*
 * Ghost of Arcadia — Full Rest resets every strain compound dose counter (2026-12-18).
 *
 * `clicked:strain_full_rest` refilled Strain and zeroed `strain_used_mdr`, but only on `repeating_straingear` (preset) rows. Rows in
 * `repeating_strainmanual` kept their Used count after a Full Rest, so a manually added compound stayed at its daily limit. The handler now resets both sections.
 *
 * The harness EXECUTES the whole worker, captures the real handler registered by on("clicked:strain_full_rest"), and drives it against a store holding
 * preset rows, manual rows and a row in an unrelated section whose attr has the same suffix.
 *
 * Usage: node test_full_rest.js ghost_of_arcadia.html [css] [translation.json]
 */
const fs = require("fs");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const raw = fs.readFileSync(htmlPath, "utf8");
const js = raw.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const REAL_LOG = console.log;
console.log = () => {};
const fails = [];
const bad = (m) => fails.push(m);
const eq = (got, want, what) => { if (JSON.stringify(got) !== JSON.stringify(want)) bad(`${what}: got ${JSON.stringify(got)} want ${JSON.stringify(want)}`); };

let STORE = {};
let ROLLS = [];
const HANDLERS = {};
const SECTIONS = { repeating_straingear: ["-g1", "-g2"], repeating_strainmanual: ["-m1", "-m2", "-m3"], repeating_medtechmanual: ["-t1"] };
globalThis.on = (ev, fn) => { ev.split(" ").forEach((e) => { (HANDLERS[e] = HANDLERS[e] || []).push(fn); }); };
globalThis.getAttrs = (keys, cb) => { const o = {}; keys.forEach((k) => { const v = STORE[k.toLowerCase()]; o[k] = v !== undefined ? v : ""; }); cb(o); };
globalThis.setAttrs = (obj, opt, cb) => { const done = typeof opt === "function" ? opt : cb; Object.keys(obj).forEach((k) => { STORE[k.toLowerCase()] = obj[k]; }); if (typeof done === "function") done(); };
globalThis.getSectionIDs = (s, cb) => cb(SECTIONS[s] || []);
globalThis.generateRowID = () => "-Row1";
globalThis.removeRepeatingRow = () => {};
globalThis.getTranslationByKey = (k) => k;
globalThis.startRoll = (msg, cb) => { ROLLS.push(msg); if (typeof cb === "function") cb({ rollId: "r1" }); };
globalThis.finishRoll = () => {};
try { new Function(js)(); }
catch (e) { REAL_LOG("FAIL — worker threw at load:\n  " + e.message); process.exit(1); }

const handlers = HANDLERS["clicked:strain_full_rest"] || [];
eq(handlers.length, 1, "exactly one clicked:strain_full_rest handler");

STORE = {
	strain_max: "12", strain: "3", name: "Test",
	"repeating_straingear_-g1_strain_used_mdr": "2", "repeating_straingear_-g2_strain_used_mdr": "1",
	"repeating_strainmanual_-m1_strain_used_mdr": "3", "repeating_strainmanual_-m2_strain_used_mdr": "1", "repeating_strainmanual_-m3_strain_used_mdr": "0",
	"repeating_medtechmanual_-t1_strain_used_mdr": "5",
};
if (handlers[0]) handlers[0]();

["-g1", "-g2"].forEach((id) => eq(STORE[`repeating_straingear_${id}_strain_used_mdr`], "0", `preset row ${id} reset`));
["-m1", "-m2", "-m3"].forEach((id) => eq(STORE[`repeating_strainmanual_${id}_strain_used_mdr`], "0", `manual row ${id} reset`));
eq(STORE["repeating_medtechmanual_-t1_strain_used_mdr"], "5", "unrelated section left alone");
eq(STORE.strain, 12, "Strain refilled to maximum");
eq(ROLLS.length, 1, "one Full Rest roll posted");

/* Empty sections must not throw or write stray attrs. */
SECTIONS.repeating_straingear = []; SECTIONS.repeating_strainmanual = [];
STORE = { strain_max: "4", name: "Test" };
try { handlers[0] && handlers[0](); } catch (e) { bad("empty sections threw: " + e.message); }
eq(Object.keys(STORE).filter((k) => k.includes("repeating")), [], "no repeating attrs written with no rows");

console.log = REAL_LOG;
if (fails.length) { REAL_LOG("FAIL (" + fails.length + ")\n  " + fails.join("\n  ")); process.exit(1); }
REAL_LOG("PASS test_full_rest: preset rows, manual rows, unrelated section, empty sections");
