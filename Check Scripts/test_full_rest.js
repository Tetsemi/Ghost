#!/usr/bin/env node
/*
 * Ghost of Arcadia — Full Rest refills Strain, clears Healing Saturation and resets the Strain compound dose limit.
 *
 * 2026-12-18: the handler zeroed each Strain compound row's Used Today count, preset and manual rows alike. Since Todo 69 (2026-12-31) the
 * book's one shared limit replaces those counts (Volume II §18.3 and §18.6, Volume I §9.8): Full Rest clears the three Healing Saturation
 * pips, the Strain Doses count, pips and badge, and the per-Scene flags, and writes no row attr at all (the old strain_used_mdr stays as it was).
 *
 * The harness EXECUTES the whole worker, captures the real handler registered by on("clicked:strain_full_rest"), and drives it.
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
	health_meter_1: "1", health_meter_2: "1", health_meter_3: "1", strain_meter_1: "1", strain_meter_2: "1", strain_meter_3: "1",
	strain_dose_count: "5", strain_dose_over: "+2", strain_dose_scene: "1", stimpax_scene: "1", field_treatment_scene: "1",
	"repeating_strainmanual_-m1_strain_used_mdr": "3",
};
if (handlers[0]) handlers[0]();
eq(["health_meter_1", "health_meter_2", "health_meter_3"].map((k) => STORE[k]), ["0", "0", "0"], "Healing Saturation cleared");
eq(["strain_meter_1", "strain_meter_2", "strain_meter_3", "strain_dose_count", "strain_dose_over"].map((k) => STORE[k]), ["0", "0", "0", "0", ""], "Strain Doses reset");
eq(["strain_dose_scene", "stimpax_scene", "field_treatment_scene"].map((k) => STORE[k]), ["0", "0", "0"], "the per-Scene flags cleared");
eq(STORE["repeating_strainmanual_-m1_strain_used_mdr"], "3", "no row attr written");
eq(STORE.strain, 12, "Strain refilled to maximum");
eq(ROLLS.length, 1, "one Full Rest roll posted");
check_none: {
	const rep = Object.keys(STORE).filter((k) => k.includes("repeating") && k !== "repeating_strainmanual_-m1_strain_used_mdr");
	eq(rep, [], "no repeating attrs written");
}

console.log = REAL_LOG;
if (fails.length) { REAL_LOG("FAIL (" + fails.length + ")\n  " + fails.join("\n  ")); process.exit(1); }
REAL_LOG("PASS test_full_rest: Strain refilled, Healing Saturation cleared, Strain Doses and the per-Scene flags reset");
