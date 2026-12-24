#!/usr/bin/env node
/* Retired vehicle mods (Todo 82, ruled 2026-12-21). Additional Hardpoint is gone from vehicleModsDataMap and from the Mod select (Volume II: modifications
 * cannot add Hardpoints). A vehicle mod row that still holds a retired preset is cleared on open by initVehicleModPresets, its derived fields are blanked,
 * and one Change Log row records it; a second open finds nothing and logs nothing. Other rows are applied as before.
 * Executes the worker with a repeating-section store.
 * Usage: node test_retired_vehicle_mods.js ghost_of_arcadia.html */
const fs = require("fs");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const html = fs.readFileSync(htmlPath, "utf8");
const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const say = console.log.bind(console); console.log = () => {};
const fails = [];
const eq = (g, w, what) => { if (JSON.stringify(g) !== JSON.stringify(w)) fails.push(`${what}: got ${JSON.stringify(g)} want ${JSON.stringify(w)}`); };

let S = {};
const rowsOf = (section) => { const set = new Set(); Object.keys(S).forEach((k) => { const m = k.match(new RegExp(`^repeating_${section}_(.+?)_[a-z_0-9]+$`)); if (m) set.add(m[1]); }); return [...set]; };
let rowN = 0;
Object.assign(globalThis, {
	on() {},
	getAttrs: (ks, cb) => cb(Object.fromEntries(ks.map((k) => [k, S[k] !== undefined ? S[k] : ""]))),
	setAttrs: (o, a, b) => { for (const k in o) S[k] = String(o[k]); const done = typeof a === "function" ? a : b; if (done) done(); },
	getSectionIDs: (s, cb) => cb(rowsOf(s.replace("repeating_", ""))),
	getSectionIDsOrdered: (s, cb) => cb(rowsOf(s.replace("repeating_", ""))),
	removeRepeatingRow() {}, generateRowID: () => "-Log" + String(++rowN).padStart(4, "0"),
	getTranslationByKey: (k) => k, getTranslationLanguage: () => "en", setTranslation() {}, startRoll() {}, finishRoll() {},
});
let m;
try { m = new Function(worker + "\nreturn { RETIRED_VEHICLE_MODS, vehicleModsDataMap, initVehicleModPresets };")(); }
catch (e) { say("FAIL — worker threw at load:\n  " + e.message); process.exit(1); }

eq(Object.keys(m.RETIRED_VEHICLE_MODS), ["additional_hardpoint"], "Additional Hardpoint is the retired vehicle mod");
eq("additional_hardpoint" in m.vehicleModsDataMap, false, "the retired preset is not in vehicleModsDataMap");
eq(/<option value="additional_hardpoint"/.test(html), false, "the retired preset is not offered in the Mod select");
const tr = JSON.parse(fs.readFileSync(require("path").join(require("path").dirname(htmlPath), "translation.json"), "utf8"));
["changelog_area_vehicle-u", "changelog_detail_vmod_retired-u", "vmod_additional_hardpoint-u"].forEach((k) => eq(k in tr, true, `translation key ${k} exists`));
eq("vmod_additional_hardpoint_effect-u" in tr, false, "the retired effect text is gone");

const P = "repeating_vehiclemodgear_";
S = { [`${P}-a_vmod_preset`]: "additional_hardpoint", [`${P}-a_vmod_category_mdr`]: "weapons_tactical", [`${P}-a_vmod_slots_mdr`]: "1",
	[`${P}-b_vmod_preset`]: "engine_tune", char_creation_lock: "1" };
m.initVehicleModPresets();
eq([S[`${P}-a_vmod_preset`], S[`${P}-a_vmod_category_mdr`], S[`${P}-a_vmod_slots_mdr`]], ["", " ", "0"], "a row holding the retired preset is cleared and its fields blanked");
eq(S[`${P}-b_vmod_preset`], "engine_tune", "another mod row keeps its preset");
eq(S[`${P}-b_vmod_category_mdr`], m.vehicleModsDataMap.engine_tune.category, "another mod row is still applied from the DataMap");
const logs = () => rowsOf("changelog");
eq(logs().length, 1, "one Change Log row records the retirement");
const r = logs()[0] ? Object.fromEntries(Object.entries(S).filter(([k]) => k.startsWith(`repeating_changelog_${logs()[0]}_`)).map(([k, v]) => [k.replace(/^repeating_changelog_.+?_/, ""), v])) : {};
eq([r.log_by, r.log_area, r.log_change, r.log_subject, r.log_detail], ["changelog_by_sheet-u", "changelog_area_vehicle-u", "changelog_change_retired-u", "vmod_additional_hardpoint-u", "changelog_detail_vmod_retired-u"], "the Change Log row names the sheet, Vehicle, Retired, the mod and the reason");
m.initVehicleModPresets();
eq(logs().length, 1, "a second open logs nothing more");

if (fails.length) { say("FAIL (" + fails.length + ")\n  - " + fails.join("\n  - ")); process.exit(1); }
say("PASS — Additional Hardpoint is retired: no preset or option, an owned row is cleared and logged once on open, other mod rows unchanged");
