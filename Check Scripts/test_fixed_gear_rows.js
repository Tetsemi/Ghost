#!/usr/bin/env node
/* test_fixed_gear_rows.js — the Gear tab and Armor have added rows only (Todo 190, ruled by Kameron 2026-12-31 and 2027-01-01).
 *
 * The twelve Gear sections with two fixed rows (<section>1_, <section>2_) and Combat's Armor had them removed; migrateFixedGearRows moves a
 * fixed row that holds an item into an added row on open. Executes the whole worker under stub Roll20 globals.
 *
 *   M  markup    no fixed row, fixed-row attr or fixed Use button is left in the thirteen sections, each keeps its repeating fieldset, and
 *                the CSS names no fixed-row container
 *   W  worker    gearPresetSections has no staticRows or staticPreset; applyGearPreset, initGearPresets, registerGearPresetWatchers,
 *                recalcArmorTotals and the chip code have no fixed-row branch; migrateSharedGearQty is gone and migrateFixedGearRows is
 *                called from afterAllSets
 *   X  migrate   a fixed row holding an item becomes an added row with its Qty and Equipped, filled from its preset, and the fixed row is
 *                emptied; a row with nothing is left; both rows move, first in the section, ahead of the player's order and then the
 *                unordered rows (setSectionOrder, ids lowercased); an unset Qty takes the old shared <section>_qty, which is reset; an
 *                Armor row with typed Soak and no preset moves and counts in the totals; an Entertainment chip keeps its uses, Skill and
 *                Active state; a rules revision the fixed row had not been told about is logged once, and the move itself is not; a
 *                second run changes nothing; no setSectionOrder does not throw
 *
 * Usage: node test_fixed_gear_rows.js ghost_of_arcadia.html
 */
const fs = require("fs");
const nodePath = require("path");
const say = console.log.bind(console);
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const dir = nodePath.dirname(htmlPath);
const html = fs.readFileSync(htmlPath, "utf8").replace(/\r/g, "");
const css = fs.readFileSync(nodePath.join(dir, "ghost_of_arcadia.css"), "utf8").replace(/\r/g, "").replace(/\/\*[\s\S]*?\*\//g, "");
const TR = JSON.parse(fs.readFileSync(nodePath.join(dir, "translation.json"), "utf8"));
const markup = html.slice(0, html.indexOf('<script type="text/worker">'));
const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const code = worker.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const fails = [];
const check = (name, ok, detail) => { if (!ok) fails.push(`${name}${detail !== undefined ? ` — ${typeof detail === "string" ? detail : JSON.stringify(detail)}` : ""}`); };
const eq = (name, got, want) => check(name, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);
const SECTIONS13 = [ "arcanesupply", "armor", "bots", "bypass", "clothing", "comms", "disguise", "drones", "entertainment", "omnidevice", "surveillance", "survival", "utility" ];

/* ── M. markup ── */
for (const s of SECTIONS13) {
	check(`M1 ${s}: no fixed-row attr`, !new RegExp(`name="attr_${s}[12]_`).test(markup));
	check(`M2 ${s}: no fixed-row container`, !markup.includes(`class="sheet-${s}-default"`));
	check(`M3 ${s}: its added rows stay`, new RegExp(`<fieldset class="repeating_${s === "armor" ? "armorsmdr" : s + "gear"}">`).test(markup));
	check(`M4 ${s}: the CSS names no fixed-row container`, !css.includes(`.sheet-${s}-default`));
}
check("M5 no fixed Use button", !/name="act_ent[12]-use"/.test(markup));

/* ── execute ── */
let STORE = {}, ORDERS = [], ROLLS = [], ID = 0, WITH_ORDER = true;
const rowsOf = (section) => {
	const set = new Set();
	Object.keys(STORE).forEach((k) => { const m = k.match(new RegExp(`^${section}_(-[A-Za-z0-9]+)_`)); if (m) set.add(m[1]); });
	return [ ...set ];
};
const handlers = {};
Object.assign(globalThis, {
	on: (events, fn) => String(events).split(/\s+/).filter(Boolean).forEach((e) => { (handlers[e] = handlers[e] || []).push(fn); }),
	getAttrs: (ks, cb) => cb(Object.fromEntries(ks.map((k) => [ k, STORE[k] ]))),
	setAttrs: (o, a, b) => { for (const k in o) STORE[k] = String(o[k]); const done = typeof a === "function" ? a : b; if (done) done(); },
	getSectionIDs: (s, cb) => cb(rowsOf(s)), getSectionIDsOrdered: (s, cb) => cb(rowsOf(s)), removeRepeatingRow: (r) => { Object.keys(STORE).forEach((k) => { if (k.startsWith(r + "_")) delete STORE[k]; }); },
	generateRowID: () => `-New${++ID}`, getTranslationByKey: (k) => TR[k] || false, getTranslationLanguage: () => "en", setTranslation() {},
	startRoll: (t, cb) => { ROLLS.push(t); if (cb) cb({ rollId: "r", results: {} }); }, finishRoll() {},
});
Object.defineProperty(globalThis, "setSectionOrder", { configurable: true, get: () => (WITH_ORDER ? (s, ids) => ORDERS.push([ s, ids ]) : undefined) });
const quiet = console.log; console.log = () => {};
let W;
try { W = new Function(worker + "\nreturn { gearPresetSections, applyGearPreset, migrateFixedGearRows, clothingDataMap, armorDataMap, entertainmentDataMap };")(); }
catch (e) { console.log = quiet; say("FAIL — worker threw at load: " + e.message); process.exit(1); }
console.log = quiet;
const run = (seed) => { STORE = Object.assign({}, seed); ORDERS = []; ID = 0; const q = console.log; console.log = () => {}; W.migrateFixedGearRows(); console.log = q; };
const logRows = () => Object.keys(STORE).filter((k) => /^repeating_changelog_[^_]+_log_subject$/.test(k)).map((k) => STORE[k]);

/* ── W. worker ── */
for (const [ s, sec ] of Object.entries(W.gearPresetSections)) check(`W1 ${s} has no static rows`, sec.staticRows === undefined && sec.staticPreset === undefined);
eq("W2 applyGearPreset takes section, prefix and preset", W.applyGearPreset.length, 3);
const fnSrc = (name) => { const i = code.indexOf(`const ${name} =`); return i < 0 ? "" : code.slice(i, code.indexOf("\n};", i)); };
for (const f of [ "applyGearPreset", "initGearPresets", "registerGearPresetWatchers" ]) check(`W3 ${f} has no static branch`, fnSrc(f) && !/staticRows|staticPreset|\{n\}/.test(fnSrc(f)));
check("W4 recalcArmorTotals reads no fixed armor row", fnSrc("recalcArmorTotals") && !/armor[12]_|armor\$\{i\}_/.test(fnSrc("recalcArmorTotals")));
check("W5 no watcher on a fixed armor or chip row", !/change:armor[12]_|entertainment[12]_|clicked:ent[12]-use/.test(code));
check("W6 migrateSharedGearQty is gone", !/migrateSharedGearQty/.test(code));
check("W7 migrateFixedGearRows is called from afterAllSets", /afterAllSets\s*=\s*\(\)\s*=>\s*\{[\s\S]{0,6000}?migrateFixedGearRows\(\);/.test(code));

/* ── X. migrate ── */
const CL = "repeating_clothinggear";
const clothKeys = Object.keys(W.clothingDataMap);
run({});
eq("X1 nothing to move: nothing written", Object.keys(STORE).length, 0);

run({ clothing1_preset: clothKeys[1], clothing1_qty: "3", clothing1_equipped_checkbox: "on", clothing2_qty: "5" });
let ids = rowsOf(CL);
eq("X2 one fixed row held an item: one added row", ids.length, 1);
const p1 = `${CL}_${ids[0]}_`;
eq("X3 it carries the item, Qty and Equipped", [ STORE[p1 + "clothing_preset"], STORE[p1 + "clothing_qty"], STORE[p1 + "clothing_equipped_checkbox"] ], [ clothKeys[1], "3", "on" ]);
eq("X4 and is filled from the preset", STORE[p1 + "clothing_effect"], TR[W.clothingDataMap[clothKeys[1]].effect_key]);
eq("X5 the fixed row is emptied; the empty second row is left", [ STORE.clothing1_preset, STORE.clothing1_qty, STORE.clothing2_qty ], [ "", "", "5" ]);
eq("X6 the section is ordered with the moved row first", ORDERS, [ [ "clothinggear", [ ids[0].toLowerCase() ] ] ]);
eq("X7 no Change Log line for the move", logRows(), []);

run({ clothing1_preset: clothKeys[0], clothing2_preset: clothKeys[2], [`${CL}_-Old1_clothing_preset`]: clothKeys[3], [`${CL}_-Old2_clothing_preset`]: clothKeys[4],
	[`${CL}_-Old3_clothing_preset`]: clothKeys[5], _reporder_repeating_clothinggear: "-Old2,-Old1" });
eq("X8 both rows move, first, in fixed-row order, then the player's order, then the rest", ORDERS, [ [ "clothinggear", [ "-new1", "-new2", "-old2", "-old1", "-old3" ] ] ]);
eq("X9 row 1's item in the first moved row", [ STORE[`${CL}_-New1_clothing_preset`], STORE[`${CL}_-New2_clothing_preset`] ], [ clothKeys[0], clothKeys[2] ]);

run({ clothing1_preset: clothKeys[0], clothing_qty: "4" });
eq("X10 an unset Qty takes the old shared Qty, which is reset", [ STORE[`${CL}_-New1_clothing_qty`], STORE.clothing_qty ], [ "4", "1" ]);
run({ clothing1_preset: clothKeys[0], clothing1_qty: "2", clothing_qty: "4" });
eq("X11 a row's own Qty wins", STORE[`${CL}_-New1_clothing_qty`], "2");
run({ clothing1_preset: clothKeys[0], clothing_qty: "1" });
eq("X12 the shared default 1 is not carried", STORE[`${CL}_-New1_clothing_qty`], undefined);

const AR = "repeating_armorsmdr";
run({ armor1_equipped_checkbox: "on", armor1_physical_mdr: "3", armor1_arcane_mdr: "1", armor1_layer_mdr: "Helmet", armor1_traits_mdr: "Homemade" });
eq("X13 an Armor row with typed Soak and no preset moves", [ STORE[`${AR}_-New1_armor_physical_mdr`], STORE[`${AR}_-New1_armor_arcane_mdr`], STORE[`${AR}_-New1_armor_layer_mdr`], STORE[`${AR}_-New1_armor_traits_mdr`], STORE[`${AR}_-New1_armor_equipped_checkbox`] ], [ "3", "1", "Helmet", "Homemade", "on" ]);
eq("X14 and counts in the totals", [ STORE.armor_total_physical, STORE.armor_total_arcane ], [ "3", "1" ]);
eq("X15 the fixed armor row is emptied", [ STORE.armor1_physical_mdr, STORE.armor1_equipped_checkbox ], [ "", "" ]);
const revised = Object.keys(W.armorDataMap).find((k) => (W.armorDataMap[k].revisions || []).length && !W.armorDataMap[k].retired);
run({ armor2_preset_mdr: revised, armor2_equipped_checkbox: "on" });
eq("X16 a revision the fixed row had not been told about is logged once", logRows(), [ TR[W.armorDataMap[revised].name_key] ]);
eq("X17 the moved row holds the newest revision date", STORE[`${AR}_-New1_armor_rev`], W.armorDataMap[revised].revisions.slice(-1)[0].date);

const EN = "repeating_entertainmentgear";
run({ entertainment1_preset: "skillchip_tier2", entertainment1_qty: "1", entertainment1_used_mdr: "1", entertainment1_chip_on: "1", entertainment1_chip_cat: "science", entertainment1_chip_skill_science: "biology" });
const e = `${EN}_-New1_entertainment_`;
eq("X18 a chip keeps its uses, Skill and Active state", [ STORE[e + "preset"], STORE[e + "used_mdr"], STORE[e + "chip_on"], STORE[e + "chip_cat"], STORE[e + "chip_skill_science"] ], [ "skillchip_tier2", "1", "1", "science", "biology" ]);
eq("X19 and its bonus stays", STORE.chip_skill_bonuses, "biology:20");

run({ clothing1_preset: clothKeys[0], armor1_physical_mdr: "2" });
const before = JSON.stringify(STORE);
const q = console.log; console.log = () => {}; ORDERS = []; W.migrateFixedGearRows(); console.log = q;
eq("X20 a second run changes nothing", [ JSON.stringify(STORE) === before, ORDERS.length ], [ true, 0 ]);

WITH_ORDER = false;
let threw = null;
try { run({ clothing1_preset: clothKeys[0] }); } catch (err) { threw = err.message; }
eq("X21 no setSectionOrder: the row still moves, nothing throws", [ threw, rowsOf(CL).length ], [ null, 1 ]);

if (fails.length) { say(`FAIL - ${fails.length}:`); fails.forEach((f) => say(`   ${f}`)); process.exit(1); }
say("PASS — added rows only: no fixed rows in the Gear sections or Armor, and each fixed row that held an item moves into an added row, first, once");
