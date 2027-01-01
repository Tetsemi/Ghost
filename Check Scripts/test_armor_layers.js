#!/usr/bin/env node
/* Armor layers (Todo 50, ruled 2026-12-22; Volume II, Armor): one Underlayer and one Outerlayer, adding both pieces' Soak, or one Full Body piece.
 * Executes the worker: armorLayerTotals counts the better legal combination (Physical, then Veil) and reports a piece left out; recalcArmorTotals
 * reads both repeating sections (the two fixed slots moved into repeating_armorsmdr, Todo 190), adds the Khadra +1, and writes the note. A piece with no readable layer counts in full.
 * Usage: node test_armor_layers.js ghost_of_arcadia.html */
const fs = require("fs");
const path = require("path");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const html = fs.readFileSync(htmlPath, "utf8");
const TR = JSON.parse(fs.readFileSync(path.join(path.dirname(htmlPath), "translation.json"), "utf8"));
const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const say = console.log.bind(console); console.log = () => {};
let S = {};
const rowsOf = (section) => { const set = new Set(); Object.keys(S).forEach((k) => { const m = k.match(new RegExp(`^${section}_(-[A-Za-z0-9]+)_`)); if (m) set.add(m[1]); }); return [...set]; };
Object.assign(globalThis, {
	on() {},
	getAttrs: (ks, cb) => cb(Object.fromEntries(ks.map((k) => [k, S[k] !== undefined ? S[k] : ""]))),
	setAttrs: (o, a, b) => { for (const k in o) S[k] = String(o[k]); const done = typeof a === "function" ? a : b; if (done) done(); },
	getSectionIDs: (s, cb) => cb(rowsOf(s)), getSectionIDsOrdered: (s, cb) => cb(rowsOf(s)), removeRepeatingRow() {}, generateRowID: () => "-x",
	getTranslationByKey: (k) => TR[k] || k, getTranslationLanguage: () => "en", setTranslation() {}, startRoll() {}, finishRoll() {},
});
let m;
try { m = new Function(worker + "\nreturn { armorLayerOf, armorLayerTotals, recalcArmorTotals };")(); }
catch (e) { say("FAIL — worker threw at load:\n  " + e.message); process.exit(1); }
const fails = [];
const eq = (g, w, what) => { if (JSON.stringify(g) !== JSON.stringify(w)) fails.push(`${what}: got ${JSON.stringify(g)} want ${JSON.stringify(w)}`); };
const U = TR["armor_layer_underlayer-u"], O = TR["armor_layer_outerlayer-u"], F = TR["armor_layer_full_body-u"];
const pc = (layer, p, v) => ({ layer, p, v });

eq([U, O, F, "full body", "Outer layer", "", "Helmet"].map(m.armorLayerOf), ["underlayer", "outerlayer", "full_body", "full_body", "outerlayer", "", ""], "layer names are read from the label or the plain words");
eq(m.armorLayerTotals([pc(U, 2, 1), pc(O, 4, 1)]), { p: 6, v: 2, limited: false }, "an Underlayer and an Outerlayer add together");
eq(m.armorLayerTotals([pc(O, 2, 0), pc(O, 5, 0)]), { p: 5, v: 0, limited: true }, "two Outerlayers: only the better one counts");
eq(m.armorLayerTotals([pc(U, 1, 0), pc(U, 2, 1), pc(O, 3, 2)]), { p: 5, v: 3, limited: true }, "two Underlayers: only the better one counts");
eq(m.armorLayerTotals([pc(F, 9, 4), pc(U, 2, 1), pc(O, 5, 0)]), { p: 9, v: 4, limited: true }, "Full Body beats a weaker pair and the pair does not add");
eq(m.armorLayerTotals([pc(F, 7, 4), pc(U, 2, 1), pc(O, 5, 3)]), { p: 7, v: 4, limited: true }, "Physical ties go to the higher Veil Soak");
eq(m.armorLayerTotals([pc(F, 6, 0), pc(U, 2, 1), pc(O, 5, 0)]), { p: 7, v: 1, limited: true }, "a stronger pair beats Full Body");
eq(m.armorLayerTotals([pc(F, 8, 4), pc(F, 9, 4)]), { p: 9, v: 4, limited: true }, "only one Full Body counts");
eq(m.armorLayerTotals([pc("", 2, 1), pc(O, 3, 0), pc(O, 1, 0)]), { p: 5, v: 1, limited: true }, "a piece with no readable layer counts in full");
eq(m.armorLayerTotals([]), { p: 0, v: 0, limited: false }, "nothing equipped");

S = {
	showracials: "khadra",
	"repeating_armorsmdr_-u_armor_equipped_checkbox": "on", "repeating_armorsmdr_-u_armor_physical_mdr": "2", "repeating_armorsmdr_-u_armor_arcane_mdr": "1", "repeating_armorsmdr_-u_armor_layer_mdr": U,
	"repeating_armorsmdr_-o_armor_equipped_checkbox": "on", "repeating_armorsmdr_-o_armor_physical_mdr": "4", "repeating_armorsmdr_-o_armor_arcane_mdr": "1", "repeating_armorsmdr_-o_armor_layer_mdr": O,
	/* a fixed slot's old attrs no longer count */
	armor1_equipped_checkbox: "on", armor1_physical_mdr: "20", armor1_arcane_mdr: "20", armor1_layer_mdr: "",
	"repeating_armorsmdr_-a_armor_equipped_checkbox": "on", "repeating_armorsmdr_-a_armor_physical_mdr": "5", "repeating_armorsmdr_-a_armor_arcane_mdr": "0", "repeating_armorsmdr_-a_armor_layer_mdr": O,
	"repeating_armormanual_-b_armor_equipped_checkbox": "0", "repeating_armormanual_-b_armor_physical_mdr": "9", "repeating_armormanual_-b_armor_arcane_mdr": "4", "repeating_armormanual_-b_armor_layer_mdr": F,
};
m.recalcArmorTotals();
eq([S.armor_total_physical, S.armor_total_arcane, S.armor_layer_note], ["8", "1", TR["armor_layer_limited-u"]], "the sheet: Underlayer 2/1 plus the better Outerlayer 5/0, Khadra +1, note shown");
S["repeating_armorsmdr_-a_armor_equipped_checkbox"] = "0";
m.recalcArmorTotals();
eq([S.armor_total_physical, S.armor_total_arcane, S.armor_layer_note], ["7", "2", " "], "a legal pair: both count and the note clears");
S["repeating_armormanual_-b_armor_equipped_checkbox"] = "on";
m.recalcArmorTotals();
eq([S.armor_total_physical, S.armor_total_arcane, S.armor_layer_note], ["10", "4", TR["armor_layer_limited-u"]], "a manual Full Body 9/4 replaces the pair");

if (fails.length) { say("FAIL (" + fails.length + ")\n  - " + fails.join("\n  - ")); process.exit(1); }
say("PASS — armor counts one Underlayer and one Outerlayer, or one Full Body, and notes a piece left out");
