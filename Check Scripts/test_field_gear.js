#!/usr/bin/env node
/* test_field_gear.js — the Volume II clothing, Omni, OmniDeck and arcane supply catalogs (Todo 57, 2027-01-01).
 *
 * Kameron ruled 2027-01-01: a preset Volume II does not print stays pickable until the author answers Q33 (Todo 83), flagged `legacy: true`
 * and listed in its own group, "Not in Volume II", after the book's items. Executes the whole worker under stub Roll20 globals.
 *
 *   A  catalog   clothingDataMap, omniDevicesDataMap, omnidecksDataMap and arcaneSuppliesDataMap hold the book's items at its price and
 *                rarity (profiles, deck statistics, uses), citing Volume II; every other preset is legacy, is on the list sent to the author
 *                (Documentation/GoA_Legacy_Presets.json) at the price it has there, and is not retired
 *   P  pickers   each preset select lists every key once, in three groups, each sorted by label: the book's items, legacy ones after the
 *                legacy separator and pickable, retired or moved ones disabled after the retired separator
 *   X  move      on open a General Utility Gear row of Veil-Sight Goggles becomes an Arcane Supplies row, Qty and Equipped carried, one
 *                Moved line; the next open moves and logs nothing
 *   L  log       a changed price, effect summary (old to new) and uses are each named in one Updated line; a legacy row is not logged and
 *                keeps its effect; a fresh pick logs nothing
 *   M  markup    each preset row of the four sections holds its hidden revision date
 *
 * Usage: node test_field_gear.js ghost_of_arcadia.html
 */
const fs = require("fs");
const nodePath = require("path");
const say = console.log.bind(console);
console.log = () => {};
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const html = fs.readFileSync(htmlPath, "utf8").replace(/\r/g, "");
const TRANS = JSON.parse(fs.readFileSync(nodePath.join(nodePath.dirname(htmlPath), "translation.json"), "utf8"));
const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const markup = html.slice(0, html.indexOf('<script type="text/worker">')).replace(/<!--[\s\S]*?-->/g, "");
const fails = [];
const check = (name, ok, detail) => { if (!ok) fails.push(`${name}${detail ? ` — ${detail}` : ""}`); };
const eq = (name, got, want) => check(name, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);

/* ── stubs ────────────────────────────────────────────────────────────── */
let STORE = {}, CAPTURE = null, NEXT = 0;
const HANDLERS = [];
const on = (ev, fn) => { if (CAPTURE) CAPTURE.push({ events: String(ev).split(/\s+/), fn }); };
const getAttrs = (keys, cb) => { const out = {}; keys.forEach((k) => { out[k] = STORE[k] !== undefined ? STORE[k] : ""; }); cb(out); };
const setAttrs = (obj, opt, cb) => { Object.keys(obj).forEach((k) => { STORE[k] = String(obj[k]); }); const done = typeof opt === "function" ? opt : cb; if (typeof done === "function") done(); };
const rowIds = (s) => [ ...new Set(Object.keys(STORE).filter((k) => k.startsWith(`${s}_`)).map((k) => k.slice(s.length + 1).split("_")[0])) ];
const getSectionIDs = (s, cb) => cb(rowIds(s));
const removeRepeatingRow = (row) => Object.keys(STORE).filter((k) => k.startsWith(row + "_")).forEach((k) => { delete STORE[k]; });
Object.assign(globalThis, { on, getAttrs, setAttrs, getSectionIDs, removeRepeatingRow, generateRowID: () => `-new${String(++NEXT).padStart(4, "0")}`, getTranslationByKey: (k) => TRANS[k], startRoll() {}, finishRoll() {} });
let W;
try {
	CAPTURE = HANDLERS;
	W = new Function(worker + "\nreturn { clothingDataMap, omniDevicesDataMap, omnidecksDataMap, arcaneSuppliesDataMap, utilityGearDataMap, initGearPresets, applyGearPreset };")();
} catch (e) { say(`FAIL — worker threw at load: ${e.message}`); process.exit(1); }
CAPTURE = null;
const MAPS = { clothing: W.clothingDataMap, omnidevice: W.omniDevicesDataMap, omnideck: W.omnidecksDataMap, arcanesupply: W.arcaneSuppliesDataMap, utility: W.utilityGearDataMap };

/* ── A. the catalogs ──────────────────────────────────────────────────── */
/* Volume II: Field Reference, Chapter 11. Clothing [cost, rarity] (Common unless sourced specially) */
const CLOTHING = {
	street_clothing: [ 75, "common" ], workwear: [ 150, "common" ], corporate_attire: [ 500, "common" ], upscale_attire: [ 1000, "common" ],
	dreamline_formal_attire: [ 1500, "common" ], house_courtier_attire: [ 1800, "common" ], affiliation_attire: [ 400, "common" ],
	haute_couture: [ 5000, "common" ], electrochromatic_threads: [ 600, "common" ],
};
/* Omni Catalog [cost, rarity, profiles] */
const OMNI = { burner_omni: [ 100, "common", 1 ], standard_omni: [ 300, "common", 1 ], rugged_omni: [ 600, "common", 1 ], secure_omni: [ 1200, "permit", 1 ], ghost_omni: [ 2500, "restricted", 3 ] };
/* OmniDeck Catalog [cost, rarity, stability, programs, mods] */
const DECK = {
	streetplug_mini: [ 6000, "common", 1, 1, 0 ], omni_lite_c1: [ 10000, "common", 2, 1, 0 ], omni_core_pro: [ 18000, "permit", 3, 2, 1 ], stratos_v_trace: [ 25000, "permit", 3, 2, 2 ],
	omniphantom_mkiii: [ 40000, "restricted", 4, 3, 2 ], wraith_x_ghostdeck: [ 60000, "restricted", 5, 4, 2 ], neuronedge_x_drive: [ 90000, "restricted", 6, 5, 2 ], vantix_void_mirror: [ 150000, "illegal", 7, 6, 3 ],
};
/* Arcane Supplies Catalog [cost, rarity, uses] */
const ARCANE = {
	veil_exposure_badge: [ 150, "common", 1 ], ritual_supply_pack: [ 300, "common", 3 ], null_seal_flask: [ 400, "common", 2 ], veil_survey_meter: [ 600, "common", null ],
	veil_containment_vessel: [ 800, "permit", null ], veil_echo_dampener: [ 2000, "permit", null ], veil_sight_goggles: [ 15000, "restricted", null ],
};
const FIELDS = { clothing: [], omnidevice: [ "profiles" ], omnideck: [ "stability", "program_slots", "mod_slots" ], arcanesupply: [ "uses" ] };
const BOOK = { clothing: CLOTHING, omnidevice: OMNI, omnideck: DECK, arcanesupply: ARCANE };
/* The list sent to the author for Q33: key to its price there */
const legacyList = {};
const listPath = nodePath.join(__dirname, "..", "Documentation", "GoA_Legacy_Presets.json");
Object.values(JSON.parse(fs.readFileSync(listPath, "utf8")).presets).flat().forEach((r) => { legacyList[`${r.datamap}.${r.key}`] = Number(String(r.cost).replace(/[^0-9]/g, "")); });
const MAP_NAME = { clothing: "clothingDataMap", omnidevice: "omniDevicesDataMap", omnideck: "omnidecksDataMap", arcanesupply: "arcaneSuppliesDataMap" };
Object.entries(BOOK).forEach(([ sec, book ]) => {
	const map = MAPS[sec];
	Object.keys(book).forEach((k) => {
		const e = map[k] || {};
		eq(`A1 ${sec}.${k} matches the catalog`, [ e.cost, e.rarity ].concat(FIELDS[sec].map((f) => e[f])), book[k]);
		check(`A2 ${sec}.${k} is current and cites Volume II`, !e.retired && !e.legacy && e.source && e.source.doc === "field_reference-u" && e.source.version === "3.261221");
		check(`A3 ${sec}.${k} has its name and effect text`, !!TRANS[e.name_key] && !!TRANS[e.effect_key]);
	});
	const rest = Object.keys(map).filter((k) => !book[k]);
	rest.forEach((k) => check(`A4 ${sec}.${k} is legacy, not retired, and on the author's list at its price`,
		map[k].legacy === true && !map[k].retired && legacyList[`${MAP_NAME[sec]}.${k}`] === map[k].cost, String(legacyList[`${MAP_NAME[sec]}.${k}`])));
	const listed = Object.keys(legacyList).filter((x) => x.startsWith(MAP_NAME[sec] + ".")).map((x) => x.split(".")[1]).sort();
	eq(`A5 ${sec} keeps every preset on the author's list`, rest.sort(), listed);
});
eq("A6 the goggles' old entry moves to Arcane Supplies", [ MAPS.utility.veil_sight_goggles.retired, MAPS.utility.veil_sight_goggles.moved_to ], [ true, { section: "arcanesupply", key: "veil_sight_goggles" } ]);
/* the book: clothing gives no numerical bonus; only a legacy item still promises one */
Object.keys(CLOTHING).forEach((k) => check(`A7 ${k} promises no bonus to a roll`, !/\+\d+%|bonus die/i.test(TRANS[(MAPS.clothing[k] || {}).effect_key] + TRANS[(MAPS.clothing[k] || {}).effect_short_key])));

/* ── P. pickers ───────────────────────────────────────────────────────── */
const optsOf = (body) => [ ...body.matchAll(/<option value="([^"]*)"( disabled)?(?: data-i18n="([^"]+)")?>([^<]*)<\/option>/g) ].map((m) => ({ v: m[1], dis: !!m[2], key: m[3], text: m[4] }));
const sorted = (list) => { const t = list.map((o) => TRANS[o.key].toLowerCase()); return JSON.stringify(t) === JSON.stringify(t.slice().sort()); };
Object.keys(MAPS).forEach((sec) => {
	const m = markup.match(new RegExp(`<select name="attr_${sec}_preset"[^>]*>([\\s\\S]*?)</select>`));
	if (!m) { check(`P1 the ${sec} select exists`, false); return; }
	const opts = optsOf(m[1]), valued = opts.filter((o) => o.v);
	eq(`P2 ${sec} lists every key once`, valued.map((o) => o.v).sort(), Object.keys(MAPS[sec]).sort());
	valued.forEach((o) => check(`P3 ${sec} ${o.v} is disabled only when retired`, o.dis === !!(MAPS[sec][o.v] || {}).retired));
	const at = (key) => opts.findIndex((o) => o.key === key);
	const leg = at("select_sep_legacy_gear-u"), ret = at("select_sep_retired_gear-u");
	const group = (o) => { const i = opts.indexOf(o); return ret >= 0 && i > ret ? "retired" : leg >= 0 && i > leg ? "legacy" : "book"; };
	valued.forEach((o) => { const e = MAPS[sec][o.v] || {}; eq(`P4 ${sec} ${o.v} is in its group`, group(o), e.retired ? "retired" : e.legacy ? "legacy" : "book"); });
	[ "book", "legacy", "retired" ].forEach((g) => check(`P5 ${sec}'s ${g} items are sorted by label`, sorted(valued.filter((o) => group(o) === g))));
	check(`P6 ${sec} has a separator only for a group with items`, (leg >= 0) === valued.some((o) => group(o) === "legacy") && (ret >= 0) === valued.some((o) => group(o) === "retired"));
	opts.forEach((o) => check(`P7 ${sec} option ${o.v || o.key} text equals its translation`, o.key && TRANS[o.key] === o.text));
});

/* ── X. the move, L. the log ──────────────────────────────────────────── */
const logRows = () => Object.keys(STORE).filter((k) => /^repeating_changelog_[^_]+_log_subject$/.test(k)).sort().map((k) => {
	const p = k.replace(/log_subject$/, "");
	return [ STORE[p + "log_change"], STORE[k], STORE[p + "log_detail"] ];
});
STORE = {
	"repeating_utilitygear_-u1_utility_preset": "veil_sight_goggles", "repeating_utilitygear_-u1_utility_qty": "2", "repeating_utilitygear_-u1_utility_equipped_checkbox": "on",
	"repeating_clothinggear_-c1_clothing_preset": "dreamline_formal_attire", "repeating_clothinggear_-c2_clothing_preset": "house_courtier_attire", "repeating_clothinggear_-c3_clothing_preset": "veil_treated_duster",
	"repeating_arcanesupplygear_-a1_arcanesupply_preset": "ritual_supply_pack",
	"repeating_omnidecksmdr_-d1_omnideck_preset": "streetplug_mini",
	"repeating_omnidevicegear_-o1_omnidevice_preset": "omni_lite",
};
W.initGearPresets();
const AS = "repeating_arcanesupplygear";
const gog = rowIds(AS).filter((id) => STORE[`${AS}_${id}_arcanesupply_preset`] === "veil_sight_goggles");
eq("X1 the utility row is gone and one Arcane Supplies row replaces it", [ rowIds("repeating_utilitygear").length, gog.length ], [ 0, 1 ]);
if (gog.length) eq("X2 it keeps Qty and Equipped and shows the book's price", [ "qty", "equipped_checkbox", "price" ].map((f) => STORE[`${AS}_${gog[0]}_arcanesupply_${f}`]), [ "2", "on", "15,000" ]);
const T = (k) => TRANS[k], upd = T("changelog_change_updated-u"), eff = (a, b) => `${T("gear_effect-u")} ${T(a)} → ${T(b)}`, price = (a, b) => `${T("gear_price-u")} ${a} → ${b}`;
const want = [
	[ T("changelog_change_moved-u"), T("gear_veil_sight_goggles-u"), T("changelog_detail_gear_moved-u").replace("{from}", T("general_utility_gear-u")).replace("{to}", T("arcane_supplies-u")) ],
	[ upd, "Formal Attire", `${price("1,000", "1,500")}; ${eff("clothing_dreamline_formal_attire_short_before-u", "clothing_dreamline_formal_attire_short-u")}` ],
	[ upd, "House Attire", eff("clothing_house_courtier_attire_short_before-u", "clothing_house_courtier_attire_short-u") ],
	[ upd, "Ritual Supply Pack", `${T("medtech_uses-u")} — → 3` ],
	[ upd, "StreetPlug Mini", price("15,000", "6,000") ],
];
eq("L1 first open: one Moved and four Updated lines, none for the legacy items", logRows().sort(), want.slice().sort());
check("L2 the old summaries differ from the new ones", want.every((w) => { const m = w[2].match(/Effect (.+) → (.+)$/); return !m || (m[1] !== m[2] && m[1] !== "undefined"); }));
eq("L3 a legacy row keeps its effect", STORE["repeating_clothinggear_-c3_clothing_effect"], T(W.clothingDataMap.veil_treated_duster.effect_key));
const n = logRows().length, size = Object.keys(STORE).length;
W.initGearPresets();
eq("X3 the next open moves and logs nothing", [ logRows().length, Object.keys(STORE).length ], [ n, size ]);
STORE = { "repeating_clothinggear_-n1_clothing_preset": "dreamline_formal_attire" };
W.applyGearPreset("clothing", "repeating_clothinggear_-n1_", "dreamline_formal_attire");
W.initGearPresets();
eq("L4 a fresh pick logs nothing", logRows().length, 0);

/* ── M. markup ────────────────────────────────────────────────────────── */
Object.keys(BOOK).forEach((sec) => check(`M1 the ${sec} row holds its revision date`, new RegExp(`<input type="hidden" name="attr_${sec}_rev" value=""/>\\s*<select name="attr_${sec}_preset"`).test(markup)));

if (fails.length) { say(`FAIL — ${fails.length}:\n   ${fails.join("\n   ")}`); process.exit(1); }
say("PASS — clothing, Omnis, OmniDecks and arcane supplies follow Volume II; presets the book lacks stay pickable in their own group; the goggles move with their rows");
