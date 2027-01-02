#!/usr/bin/env node
/* test_field_gear.js — the Volume II field gear catalogs: clothing, Omnis, OmniDecks, arcane supplies, security, communications,
 * professional tools, P-CELLs and survival gear (Todo 57, 2027-01-01).
 *
 * Kameron ruled 2027-01-01: a preset Volume II does not print stays pickable until the author answers Q33 (Todo 83), flagged `legacy: true`
 * and listed in its own group, "Not in Volume II", after the book's items. Executes the whole worker under stub Roll20 globals.
 *
 * Disguise & Identity Gear merged into Security & Infiltration (bypass) and Communications & Signal into Surveillance, as the book lists
 * them, with owners' preset and typed rows; the restraints moved there from General Utility Gear (Kameron, same day).
 *
 *   A  catalog   each section's DataMap holds the book's items at its price and
 *                rarity (profiles, deck statistics, uses), citing Volume II; every other preset is legacy, is on the list sent to the author
 *                (Documentation/GoA_Legacy_Presets.json) at the price it has there, and is not retired
 *   P  pickers   each preset select lists every key once, in three groups, each sorted by label: the book's items, legacy ones after the
 *                legacy separator and pickable, retired or moved ones disabled after the retired separator
 *   X  move      on open a General Utility Gear row of Veil-Sight Goggles becomes an Arcane Supplies row, Qty and Equipped carried, one
 *                Moved line; the next open moves and logs nothing
 *   L  log       a changed price, effect summary (old to new) and uses are each named in one Updated line; a legacy row is not logged and
 *                keeps its effect; a fresh pick logs nothing
 *   G  merge     the two merged sections' preset rows move to the section the book lists them in, with their changed effect logged; every
 *                typed row moves with every field and one Moved line, a blank one is only removed; a fixed row from before Todo 190 goes
 *                straight to its new section; the next open does nothing
 *   M  markup    each preset row holds its hidden revision date; the merged sections keep only hidden fieldsets holding every field the
 *                moves read, in a block CSS hides; the headings read as the book's lists
 *
 * Usage: node test_field_gear.js ghost_of_arcadia.html
 */
const fs = require("fs");
const nodePath = require("path");
const say = console.log.bind(console);
console.log = () => {};
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const html = fs.readFileSync(htmlPath, "utf8").replace(/\r/g, "").replace(/<option value="sep" disabled/g, '<option value="" disabled');	/* a separator reads as an empty disabled option below; its real value is test_weapon_rows_kept.js S1 */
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
	W = new Function(worker + "\nreturn { clothingDataMap, omniDevicesDataMap, omnidecksDataMap, arcaneSuppliesDataMap, utilityGearDataMap, bypassToolsDataMap, surveillanceDataMap, professionalToolsDataMap, disguiseGearDataMap, commsDataMap, survivalGearDataMap, MERGED_GEAR_SECTIONS, MANUAL_GEAR_FIELDS, initGearPresets, applyGearPreset, migrateMergedManualRows, migrateFixedGearRows };")();
} catch (e) { say(`FAIL — worker threw at load: ${e.message}`); process.exit(1); }
CAPTURE = null;
const MAPS = { clothing: W.clothingDataMap, omnidevice: W.omniDevicesDataMap, omnideck: W.omnidecksDataMap, arcanesupply: W.arcaneSuppliesDataMap, utility: W.utilityGearDataMap, bypass: W.bypassToolsDataMap, surveillance: W.surveillanceDataMap, tools: W.professionalToolsDataMap, survival: W.survivalGearDataMap };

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
/* Security & Infiltration Gear Catalog [cost, rarity] */
const SECURITY = {
	polymer_restraints: [ 25, "common" ], security_cuffs: [ 150, "common" ], precision_lockpick_set: [ 200, "common" ], door_override_spike: [ 500, "permit" ], maglock_service_rig: [ 1000, "permit" ],
	facial_sculptor_gel: [ 1200, "permit" ], credential_cloner: [ 1500, "restricted" ], ward_survey_probe: [ 2000, "permit" ], thermal_breaching_cutter: [ 2500, "permit" ],
	biometric_counterfeit_kit: [ 3000, "restricted" ], identity_chip_spoofer: [ 3500, "restricted" ], arcane_suppression_restraints: [ 5000, "restricted" ], deep_cover_identity: [ 8000, "illegal" ],
};
/* Communications, Surveillance & Sensors Catalog [cost, rarity] */
const COMMS = {
	fiber_optic_inspection_probe: [ 150, "common" ], audio_bug: [ 200, "common" ], tracking_tag: [ 200, "common" ], adhesive_microcamera: [ 250, "common" ], motion_sensor: [ 300, "common" ],
	secure_team_transceiver: [ 600, "common" ], signal_sweep_scanner: [ 800, "permit" ], directional_microphone: [ 900, "permit" ], signal_repeater: [ 1000, "common" ],
	long_range_burst_transmitter: [ 1500, "permit" ], multispectrum_optics: [ 1800, "permit" ], privacy_field_generator: [ 2500, "permit" ], signal_jammer: [ 3500, "restricted" ],
};
/* Professional & Technical Tools Catalog [cost, rarity, equipment bonus] */
const TOOLS = { cybernetic_install_kit: [ 2000, "permit", 0 ],	/* the book's Cyberware Installation Kit, Field equipment and supplies (Kameron, 2027-01-01: the same item) */
	cosmetic_disguise_kit: [ 300, "common", 10 ], field_repair_kit: [ 500, "common", 10 ], forensic_field_kit: [ 750, "common", 10 ], arcanotech_service_kit: [ 1500, "permit", undefined ], portable_workshop: [ 4000, "common", 20 ] };
/* P-CELLs [cost, rarity] */
const PCELL = { standard_pcell: [ 300, "permit" ], industrial_pcell: [ 1500, "permit" ] };
/* Survival & Environmental Gear Catalog, and Field equipment and supplies [cost, rarity, equipment bonus] */
const SURVIVAL = {
	thermal_emergency_wrap: [ 75, "common", undefined ], veil_stable_field_lamp: [ 200, "common", undefined ], expedition_shelter: [ 500, "common", 10 ], heated_field_layer: [ 600, "common", undefined ],
	wet_weather_field_gear: [ 250, "common", 10 ], hot_weather_field_gear: [ 300, "common", 10 ], cold_weather_field_gear: [ 350, "common", 10 ],
	professional_wet_weather_gear: [ 750, "common", 20 ], professional_hot_weather_gear: [ 900, "common", 20 ], professional_cold_weather_gear: [ 1000, "common", 20 ],
	veil_zone_field_gear: [ 750, "common", 10 ], cold_veil_operations_gear: [ 1500, "permit", 10 ], professional_veil_zone_gear: [ 2000, "permit", 20 ], professional_cold_veil_operations_gear: [ 3500, "permit", 20 ],
	field_climbing_kit: [ 400, "common", undefined ], industrial_respirator: [ 150, "common", undefined ], resonance_containment_wrap: [ 1200, "permit", 20 ],
	expedition_survival_kit: [ 300, "common", undefined ], aquatic_rebreather: [ 1500, "common", undefined ], aquatic_operations_suit: [ 1200, "common", 10 ],
	field_evacuation_kit: [ 400, "common", undefined ], emergency_fire_suppressant: [ 150, "common", undefined ],
};
const FIELDS = { utility: [], survival: [ "skill_bonus_pct" ], bypass: [], surveillance: [], tools: [ "skill_bonus_pct" ], clothing: [], omnidevice: [ "profiles" ], omnideck: [ "stability", "program_slots", "mod_slots" ], arcanesupply: [ "uses" ] };
const BOOK = { clothing: CLOTHING, omnidevice: OMNI, omnideck: DECK, arcanesupply: ARCANE, bypass: SECURITY, surveillance: COMMS, tools: TOOLS, utility: PCELL, survival: SURVIVAL };
/* The list sent to the author for Q33: key to its price there */
const legacyList = {};
const listPath = nodePath.join(__dirname, "..", "Documentation", "GoA_Legacy_Presets.json");
Object.values(JSON.parse(fs.readFileSync(listPath, "utf8")).presets).flat().forEach((r) => { legacyList[`${r.datamap}.${r.key}`] = Number(String(r.cost).replace(/[^0-9]/g, "")); });
/* the list names the map each preset was in on 2026-12-26; these are the maps whose presets each section now holds */
const MAP_NAME = { clothing: [ "clothingDataMap" ], omnidevice: [ "omniDevicesDataMap" ], omnideck: [ "omnidecksDataMap" ], arcanesupply: [ "arcaneSuppliesDataMap" ], tools: [ "professionalToolsDataMap" ],
	bypass: [ "bypassToolsDataMap", "disguiseGearDataMap" ], surveillance: [ "surveillanceDataMap", "commsDataMap" ], utility: [ "utilityGearDataMap" ], survival: [ "survivalGearDataMap" ] };
const MOVED_IN = {
	bypass: [ "utilityGearDataMap.standard_restraint_kit", "utilityGearDataMap.veil_binders" ], surveillance: [ "utilityGearDataMap.tactical_optics_visor" ],
	tools: [ "arcano_calibration_lens", "cybernetic_install_kit", "field_mechanic_rig", "micro_welder_torch", "tech_tool_basic_kit" ].map((k) => `utilityGearDataMap.${k}`),
};
const movedOut = new Set(Object.values(MOVED_IN).flat());
const listedFor = (sec) => Object.keys(legacyList).filter((x) => (MAP_NAME[sec].includes(x.split(".")[0]) && !movedOut.has(x)) || (MOVED_IN[sec] || []).includes(x));
Object.entries(BOOK).forEach(([ sec, book ]) => {
	const map = MAPS[sec];
	Object.keys(book).forEach((k) => {
		const e = map[k] || {};
		eq(`A1 ${sec}.${k} matches the catalog`, [ e.cost, e.rarity ].concat(FIELDS[sec].map((f) => e[f])), book[k]);
		check(`A2 ${sec}.${k} is current and cites Volume II`, !e.retired && !e.legacy && e.source && e.source.doc === "field_reference-u" && e.source.version === "3.261221");
		check(`A3 ${sec}.${k} has its name and effect text`, !!TRANS[e.name_key] && !!TRANS[e.effect_key]);
	});
	const rest = Object.keys(map).filter((k) => !book[k] && !map[k].moved_to);
	rest.forEach((k) => check(`A4 ${sec}.${k} is legacy, not retired, and on the author's list at its price`,
		map[k].legacy === true && !map[k].retired && listedFor(sec).some((x) => x.split(".")[1] === k && legacyList[x] === map[k].cost)));
	const listed = listedFor(sec).map((x) => x.split(".")[1]).filter((k) => !book[k]).sort();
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

STORE = {
	"repeating_utilitygear_-k1_utility_preset": "cybernetic_install_kit", "repeating_utilitygear_-k1_utility_qty": "2", "repeating_utilitygear_-k2_utility_preset": "field_mechanic_rig",
	"repeating_utilitygear_-k3_utility_preset": "tactical_optics_visor", "repeating_utilitygear_-k4_utility_preset": "standard_pcell", "repeating_utilitygear_-k5_utility_preset": "heavy_pcell",
};
W.initGearPresets();
const mv = (k, to) => [ T("changelog_change_moved-u"), T(k), T("changelog_detail_gear_moved-u").replace("{from}", T("general_utility_gear-u")).replace("{to}", T(to)) ];
eq("L5 the tools and the optics visor leave Utility Gear, the install kit's price and effect named, and the P-CELL's price and rarity", logRows().sort(), [
	mv("gear_cybernetic_install_kit-u", "professional_tools-u"), mv("gear_field_mechanic_rig-u", "professional_tools-u"), mv("gear_tactical_optics_visor-u", "surveillance_equipment-u"),
	[ upd, "Cyberware Installation Kit", `${price("1,000", "2,000")}; ${eff("gear_cybernetic_install_kit_short_before-u", "gear_cybernetic_install_kit_short-u")}` ],
	[ upd, "Standard P-CELL", `${price("200", "300")}; ${T("gear_rarity-u")} ${T("rarity_common-u")} → ${T("rarity_permit-u")}` ],
].sort());
eq("L6 only the P-CELLs stay", rowIds("repeating_utilitygear").map((id) => STORE[`repeating_utilitygear_${id}_utility_preset`]).sort(), [ "heavy_pcell", "standard_pcell" ]);
eq("L7 the kit keeps its Qty", rowIds("repeating_toolsgear").filter((id) => STORE[`repeating_toolsgear_${id}_tools_preset`] === "cybernetic_install_kit").map((id) => STORE[`repeating_toolsgear_${id}_tools_qty`]), [ "2" ]);

/* ── G. the merged sections ───────────────────────────────────────────── */
eq("G1 what merged into what", W.MERGED_GEAR_SECTIONS, { comms: "surveillance", disguise: "bypass" });
[ [ "disguise", W.disguiseGearDataMap ], [ "comms", W.commsDataMap ] ].forEach(([ sec, map ]) => Object.keys(map).forEach((k) => {
	const to = map[k].moved_to || {};
	check(`G2 ${sec}.${k} is retired and moves to a current entry`, map[k].retired === true && MAPS[to.section] && MAPS[to.section][to.key] && !MAPS[to.section][to.key].retired);
}));
const movedLine = (name, from, to) => [ T("changelog_change_moved-u"), name, T("changelog_detail_gear_moved-u").replace("{from}", T(from)).replace("{to}", T(to)) ];
STORE = {
	"repeating_disguisegear_-d1_disguise_preset": "facial_sculptor_gel", "repeating_disguisegear_-d1_disguise_qty": "3", "repeating_disguisegear_-d1_disguise_equipped_checkbox": "on",
	"repeating_disguisegear_-d2_disguise_preset": "cosmetic_disguise_kit",
	"repeating_commsgear_-c1_comms_preset": "signaltac_whispercom", "repeating_commsgear_-c1_comms_qty": "4",
	"repeating_utilitygear_-u1_utility_preset": "veil_binders",
	"repeating_disguisemanual_-m1_disguise_name_mdr": "Mask of Nobody", "repeating_disguisemanual_-m1_disguise_rarity_mdr": "I", "repeating_disguisemanual_-m1_disguise_equipped_checkbox": "on",
	"repeating_disguisemanual_-m1_disguise_qty": "2", "repeating_disguisemanual_-m1_disguise_price_mdr": "950", "repeating_disguisemanual_-m1_disguise_effect_mdr": "Looks like nobody",
	"repeating_disguisemanual_-m2_disguise_rarity_mdr": "C", "repeating_disguisemanual_-m2_disguise_qty": "1",
	"repeating_commsmanual_-m3_comms_effect_mdr": "Hums",
	comms1_preset: "echolock_comms_encoder", comms1_qty: "5",
};
W.migrateFixedGearRows(); W.initGearPresets(); W.migrateMergedManualRows();
const held = (sec) => rowIds(`repeating_${sec}gear`).map((id) => [ STORE[`repeating_${sec}gear_${id}_${sec}_preset`], STORE[`repeating_${sec}gear_${id}_${sec}_qty`] || "", STORE[`repeating_${sec}gear_${id}_${sec}_equipped_checkbox`] || "" ]).sort();
eq("G3 the security rows", held("bypass"), [ [ "facial_sculptor_gel", "3", "on" ], [ "veil_binders", "", "" ] ]);
eq("G4 the tools row", held("tools"), [ [ "cosmetic_disguise_kit", "", "" ] ]);
eq("G5 the communications rows, the old fixed row's included", held("surveillance"), [ [ "echolock_comms_encoder", "5", "" ], [ "signaltac_whispercom", "4", "" ] ]);
const typed = (sec) => rowIds(`repeating_${sec}manual`).map((id) => W.MANUAL_GEAR_FIELDS.map((f) => STORE[`repeating_${sec}manual_${id}_${sec}_${f}`] || ""));
eq("G6 a typed row keeps every field; a blank one is not copied", typed("bypass"), [ [ "Mask of Nobody", "I", "on", "2", "950", "Looks like nobody" ] ]);
eq("G7 a typed row with no name still moves", typed("surveillance"), [ [ "", "", "", "", "", "Hums" ] ]);
eq("G8 nothing is left in the merged sections", [ "commsgear", "commsmanual", "disguisegear", "disguisemanual", "utilitygear" ].flatMap((s) => rowIds(`repeating_${s}`)), []);
eq("G9 the Change Log: one Moved line each, and the gel's changed effect", logRows().sort(), [
	movedLine(T("gear_facial_sculptor_gel-u"), "disguise_gear-u", "bypass_tools-u"), movedLine("Disguise Kit", "disguise_gear-u", "professional_tools-u"),
	movedLine(T("gear_signaltac_whispercom-u"), "comms_signal-u", "surveillance_equipment-u"), movedLine(T("gear_echolock_comms_encoder-u"), "comms_signal-u", "surveillance_equipment-u"),
	movedLine(T("gear_veil_binders-u"), "general_utility_gear-u", "bypass_tools-u"), movedLine("Mask of Nobody", "disguise_gear-u", "bypass_tools-u"),
	movedLine(T("changelog_item_unnamed-u"), "comms_signal-u", "surveillance_equipment-u"),
	[ upd, T("gear_facial_sculptor_gel-u"), eff("gear_facial_sculptor_gel_short_before-u", "gear_facial_sculptor_gel_short-u") ],
].sort());
const before = JSON.stringify(STORE);
W.migrateFixedGearRows(); W.initGearPresets(); W.migrateMergedManualRows();
eq("G10 the next open changes nothing", JSON.stringify(STORE) === before, true);
/* Roll20 answers initGearPresets with the rows that existed before migrateFixedGearRows wrote, so the move cannot be left to it: the new row would sit unseen until the next open */
STORE = { disguise1_preset: "facial_sculptor_gel", disguise1_qty: "2" };
W.migrateFixedGearRows();
eq("G12 an old fixed row goes straight to its new section", [ held("bypass"), rowIds("repeating_disguisegear") ], [ [ [ "facial_sculptor_gel", "2", "" ] ], [] ]);
const openSrc = worker.slice(worker.indexOf("const afterAllSets"));
check("G11 the open path moves the typed rows after the presets", openSrc.indexOf("initGearPresets();") > 0 && openSrc.indexOf("migrateMergedManualRows();") > openSrc.indexOf("initGearPresets();"));

/* ── M. markup ────────────────────────────────────────────────────────── */
const mergedBlock = (markup.match(/<div class="sheet-merged-gear-sections">([\s\S]*?)<\/div>/) || [])[1] || "";
Object.keys(W.MERGED_GEAR_SECTIONS).forEach((sec) => {
	const fs1 = (s) => (mergedBlock.match(new RegExp(`<fieldset class="repeating_${sec}${s}">([\\s\\S]*?)</fieldset>`)) || [])[1] || "";
	[ "preset", "rev", "qty", "equipped_checkbox" ].forEach((f) => check(`M2 the hidden ${sec} preset rows hold ${f}`, fs1("gear").includes(`type="hidden" name="attr_${sec}_${f}"`)));
	W.MANUAL_GEAR_FIELDS.forEach((f) => check(`M3 the hidden ${sec} typed rows hold ${f}`, fs1("manual").includes(`type="hidden" name="attr_${sec}_${f}"`)));
	check(`M4 ${sec} has no other markup`, (markup.match(new RegExp(`repeating_${sec}(gear|manual)"`, "g")) || []).length === 2 && !markup.includes(`gear_${sec}_collapse`));
});
const css = fs.readFileSync(nodePath.join(nodePath.dirname(htmlPath), "ghost_of_arcadia.css"), "utf8").replace(/\r/g, "").replace(/\/\*[\s\S]*?\*\//g, "");
check("M5 CSS hides the merged block", /\.sheet-merged-gear-sections \{ display: none; \}/.test(css));
eq("M6 the headings", [ T("bypass_tools-u"), T("surveillance_equipment-u"), T("professional_tools-u") ], [ "Security & Infiltration", "Communications, Surveillance & Sensors", "Professional & Technical Tools" ]);
Object.keys(BOOK).forEach((sec) => check(`M1 the ${sec} row holds its revision date`, new RegExp(`<input type="hidden" name="attr_${sec}_rev" value=""/>\\s*<select name="attr_${sec}_preset"`).test(markup)));

if (fails.length) { say(`FAIL — ${fails.length}:\n   ${fails.join("\n   ")}`); process.exit(1); }
say("PASS — nine field gear sections follow Volume II; presets the book lacks stay pickable in their own group; moved and merged sections' rows move once, whole and logged");
