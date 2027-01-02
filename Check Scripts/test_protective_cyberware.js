#!/usr/bin/env node
/* test_protective_cyberware.js — Dermal Plating's Physical Soak and Protective Cyberware (Todo 188, ruled by Kameron 2027-01-01).
 *
 * Volume II Chapter 12: Dermal Plating gives +1 (Level 1) or +2 (Level 2) Physical Soak, Level 2 replacing Level 1; Bone Lacing and
 * Dermal Plating are Protective Cyberware, which takes 10 off a Physical Major Wound's Severity Roll, once, and nothing off a Veil one.
 * Executes the whole worker under stub Roll20 globals.
 *
 *   D  data      the three Bone Lacings and two Dermal Platings carry `protective`, the Platings `soak_physical` 1 and 2, nothing else
 *                carries either
 *   S  soak      recalcCyberwareBonuses writes the best implant's Soak (Level 1 and Level 2 together give 2) and whether any Protective
 *                Cyberware is installed; the Armor Totals add the Soak to worn armor and Khadra's +1, and the bubble names the parts
 *   R  replaced  (Todo 197) of two Bone Lacings or Dermal Platings only the best row's HP, Unarmed and Soak count, and the others'
 *                Prerequisites cell turns red naming what replaces them, with a note in its bubble
 *   W  wounds    the P box: a wound from the Major Wounds button starts ticked while Protective Cyberware is installed; a ticked
 *                Physical wound's Severity counts its roll less 10, a Veil or unticked one its roll; a +Add row is decided at its first edit,
 *                whatever the field, and a player's later untick stands; the migration keeps rows from before the box unticked, once; the BioKnit pick
 *                names the wound by the same Severity
 *   M  markup    the P column sits after Roll with its themed bubble, the row holds the box and its hidden decided flag, the Armor Totals
 *                bubble shows the parts, and the column has its width
 *
 * Usage: node test_protective_cyberware.js ghost_of_arcadia.html
 */
const fs = require("fs");
const nodePath = require("path");
const say = console.log.bind(console);
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const dir = nodePath.dirname(htmlPath);
const html = fs.readFileSync(htmlPath, "utf8").replace(/\r/g, "");
const css = fs.readFileSync(nodePath.join(dir, "ghost_of_arcadia.css"), "utf8").replace(/\r/g, "");
const TR = JSON.parse(fs.readFileSync(nodePath.join(dir, "translation.json"), "utf8"));
const markup = html.slice(0, html.indexOf('<script type="text/worker">'));
const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const fails = [];
const check = (name, ok, detail) => { if (!ok) fails.push(`${name}${detail !== undefined ? ` — ${typeof detail === "string" ? detail : JSON.stringify(detail)}` : ""}`); };
const eq = (name, got, want) => check(name, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);

let STORE = {}, ID = 0;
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
	getSectionIDs: (s, cb) => cb(rowsOf(s)), removeRepeatingRow: (r) => { Object.keys(STORE).forEach((k) => { if (k.startsWith(r + "_")) delete STORE[k]; }); },
	generateRowID: () => `-New${++ID}`, getTranslationByKey: (k) => TR[k] || false, getTranslationLanguage: () => "en", setTranslation() {},
	startRoll: (t, cb) => { if (cb) cb({ rollId: "r", results: {} }); }, finishRoll() {},
});
const quiet = console.log; console.log = () => {};
let W;
try { W = new Function(worker + "\nreturn { internalCyberDataMap, majorWoundDataMap, recalcCyberPrereqs, recalcCyberwareBonuses, recalcArmorTotals, recalcMajorWounds, migrateMajorWoundProtection, mwEffectiveRoll };")(); }
catch (e) { console.log = quiet; say("FAIL — worker threw at load: " + e.message); process.exit(1); }
console.log = quiet;
const fire = (event, info) => { const q = console.log; console.log = () => {}; (handlers[event] || []).forEach((fn) => fn(info || {})); console.log = q; };
const call = (fn, ...args) => { const q = console.log; console.log = () => {}; fn(...args); console.log = q; };
const sev = (roll) => TR[(W.majorWoundDataMap.severity.find((b) => roll <= b.max) || {}).label];

/* ── D. data ── */
const icd = W.internalCyberDataMap;
const PROTECTIVE = [ "bone_lacing_arcanotech", "bone_lacing_duracore", "bone_lacing_titanium", "dermal_plating_level_1", "dermal_plating_level_2" ];
eq("D1 the Protective Cyberware", Object.keys(icd).filter((k) => icd[k].protective).sort(), PROTECTIVE);
eq("D2 Dermal Plating's Physical Soak", Object.fromEntries(Object.keys(icd).filter((k) => icd[k].soak_physical).map((k) => [ k, icd[k].soak_physical ])), { dermal_plating_level_1: 1, dermal_plating_level_2: 2 });

/* ── S. soak ── */
const IN = "repeating_internal";
const soakRun = (presets, extra) => {
	STORE = Object.assign({ showracials: "human" }, extra || {});
	presets.forEach((k, i) => {
		STORE[`${IN}_-i${i}_int_preset`] = k;
		STORE[`${IN}_-i${i}_int_hp_bonus`] = String(icd[k].hp_bonus || 0);
		STORE[`${IN}_-i${i}_int_unarmed_bonus`] = String(icd[k].unarmed_damage_bonus || 0);
	});
	call(W.recalcCyberwareBonuses);
};
soakRun([ "dermal_plating_level_1" ]);
eq("S1 Level 1: +1 Soak, Protective", [ STORE.ct_soak_physical_total, STORE.ct_protective, STORE.armor_total_physical ], [ "1", "1", "1" ]);
soakRun([ "dermal_plating_level_1", "dermal_plating_level_2" ]);
eq("S2 Level 1 and Level 2 together give 2, named by Level 2", [ STORE.ct_soak_physical_total, STORE.ct_soak_physical_from ], [ "2", TR[icd.dermal_plating_level_2.name_key] ]);
soakRun([ "bone_lacing_duracore" ]);
eq("S3 Bone Lacing: Protective, no Soak", [ STORE.ct_soak_physical_total, STORE.ct_protective ], [ "0", "1" ]);
soakRun([ "cybernetic_heart" ]);
eq("S4 no Protective Cyberware", [ STORE.ct_soak_physical_total, STORE.ct_protective ], [ "0", "0" ]);
soakRun([ "dermal_plating_level_2" ], { showracials: "khadra", "repeating_armorsmdr_-a1_armor_equipped_checkbox": "on", "repeating_armorsmdr_-a1_armor_physical_mdr": "3", "repeating_armorsmdr_-a1_armor_arcane_mdr": "1", "repeating_armorsmdr_-a1_armor_layer_mdr": "" });
eq("S5 the total adds worn armor, the implant and Khadra", [ STORE.armor_total_physical, STORE.armor_total_arcane ], [ "6", "1" ]);
eq("S6 the bubble names the parts", STORE.armor_total_physical_parts, TR["armor_physical_parts-u"].replace("{parts}", `${TR["armor_part_worn-u"].replace("{n}", 3)}, ${TR[icd.dermal_plating_level_2.name_key]} +2, ${TR["khadra-u"]} +1`));

/* ── R. replaced implants (Todo 197) ── */
soakRun([ "bone_lacing_duracore", "bone_lacing_titanium" ]);
eq("R1 two Bone Lacings: only Titanium's HP and Unarmed count", [ STORE.ct_hp_bonus_total, STORE.ct_unarmed_bonus_total ], [ "8", "2" ]);
soakRun([ "bone_lacing_arcanotech", "bone_lacing_duracore" ]);
eq("R2 Arcanotech over Duracore", [ STORE.ct_hp_bonus_total, STORE.ct_unarmed_bonus_expr ], [ "10", "1d4" ]);
soakRun([ "bone_lacing_duracore", "cybernetic_heart" ]);
eq("R3 one Bone Lacing counts in full", STORE.ct_hp_bonus_total, "4");
const RP = (presets) => { STORE = {}; presets.forEach((k, i) => { STORE[`${IN}_-i${i}_int_preset`] = k; }); call(W.recalcCyberPrereqs); };
RP([ "bone_lacing_duracore", "bone_lacing_titanium", "dermal_plating_level_1", "dermal_plating_level_2", "bio_monitor" ]);
eq("R4 the replaced rows turn red and name what replaces them", [ STORE[`${IN}_-i0_int_prereq_missing`], STORE[`${IN}_-i0_int_prereq_missing_mdr`], STORE[`${IN}_-i2_int_prereq_missing_mdr`] ],
	[ "1", TR["cw_replaced_by-u"].replace("{name}", TR[icd.bone_lacing_titanium.name_key]), TR["cw_replaced_by-u"].replace("{name}", TR[icd.dermal_plating_level_2.name_key]) ]);
eq("R5 the best rows and others are not flagged", [ STORE[`${IN}_-i1_int_prereq_missing`], STORE[`${IN}_-i3_int_prereq_missing`], STORE[`${IN}_-i4_int_prereq_missing`] ], [ "0", "0", "0" ]);
check("R6 the replaced row's bubble explains", STORE[`${IN}_-i0_int_replaced_note`] === TR["cw_replaced_note-u"].replace("{name}", TR[icd.bone_lacing_titanium.name_key]) && STORE[`${IN}_-i1_int_replaced_note`] === " ");
eq("R7 the groups and tiers", Object.fromEntries(Object.keys(icd).filter((k) => icd[k].replaces).map((k) => [ k, `${icd[k].replaces.group} ${icd[k].replaces.tier}` ])),
	{ bone_lacing_arcanotech: "bone_lacing 3", bone_lacing_duracore: "bone_lacing 1", bone_lacing_titanium: "bone_lacing 2", dermal_plating_level_1: "dermal_plating 1", dermal_plating_level_2: "dermal_plating 2" });
check("R8 the Internal bubble holds the note", /<span name="attr_int_prerequisites_mdr"><\/span>\s*<span name="attr_int_replaced_note"><\/span>/.test(markup));

/* ── W. wounds ── */
const MW = "repeating_majorwounds";
STORE = { ct_protective: "1", mw_protected_migrated: "1" };
fire("clicked:major_wounds", {});
let [ id ] = rowsOf(MW);
eq("W1 a button wound starts ticked while Protective Cyberware is installed", [ STORE[`${MW}_${id}_mw_protected`], STORE[`${MW}_${id}_mw_protected_set`] ], [ "1", "1" ]);
STORE[`${MW}_${id}_mw_roll`] = "60";
call(W.recalcMajorWounds);
eq("W2 a ticked Physical wound counts its roll less 10", STORE[`${MW}_${id}_mw_severity_display`], sev(50));
STORE[`${MW}_${id}_mw_type`] = "veil"; call(W.recalcMajorWounds);
eq("W3 a Veil wound counts its roll", STORE[`${MW}_${id}_mw_severity_display`], sev(60));
STORE[`${MW}_${id}_mw_type`] = "physical"; STORE[`${MW}_${id}_mw_protected`] = "0"; call(W.recalcMajorWounds);
eq("W4 an unticked wound counts its roll", STORE[`${MW}_${id}_mw_severity_display`], sev(60));
STORE = { ct_protective: "0", mw_protected_migrated: "1" };
fire("clicked:major_wounds", {});
[ id ] = rowsOf(MW);
eq("W5 without Protective Cyberware a button wound starts unticked", STORE[`${MW}_${id}_mw_protected`], "0");

STORE = { ct_protective: "1", mw_protected_migrated: "1", [`${MW}_-Add1_mw_type`]: "physical" };
call(W.recalcMajorWounds);
eq("W6 a +Add row with no roll is not decided yet", [ STORE[`${MW}_-Add1_mw_protected`], STORE[`${MW}_-Add1_mw_protected_set`] ], [ undefined, undefined ]);
STORE[`${MW}_-Add1_mw_roll`] = "58";
call(W.recalcMajorWounds);
eq("W7 entering its roll ticks it while Protective Cyberware is installed", [ STORE[`${MW}_-Add1_mw_protected`], STORE[`${MW}_-Add1_mw_severity_display`] ], [ "1", sev(48) ]);
/* the Todo 188 sandbox: a row whose Location was picked first was never ticked */
STORE[`${MW}_-Add2_mw_location`] = "leg";
fire("change:repeating_majorwounds", { sourceAttribute: `${MW}_-add2_mw_location`, sourceType: "player", newValue: "leg" });
eq("W8 a +Add row is decided at its first edit, whatever the field", [ STORE[`${MW}_-Add2_mw_protected`], STORE[`${MW}_-Add2_mw_protected_set`] ], [ "1", "1" ]);
STORE[`${MW}_-Add2_mw_protected`] = "0";
fire("change:repeating_majorwounds", { sourceAttribute: `${MW}_-add2_mw_protected`, sourceType: "player", newValue: "0" });
STORE[`${MW}_-Add2_mw_roll`] = "58";
fire("change:repeating_majorwounds", { sourceAttribute: `${MW}_-add2_mw_roll`, sourceType: "player", newValue: "58" });
eq("W8 then the player's untick stands when the roll is entered", [ STORE[`${MW}_-Add2_mw_protected`], STORE[`${MW}_-Add2_mw_severity_display`] ], [ "0", sev(58) ]);
STORE.ct_protective = "0"; STORE[`${MW}_-Add4_mw_protected`] = "1";
fire("change:repeating_majorwounds", { sourceAttribute: `${MW}_-add4_mw_protected`, sourceType: "player", newValue: "1" });
eq("W8 a first touch that ticks P stands without Protective Cyberware", STORE[`${MW}_-Add4_mw_protected`], "1");
STORE.ct_protective = "1";
STORE[`${MW}_-Add3_mw_type`] = "veil"; STORE[`${MW}_-Add3_mw_roll`] = "70";
call(W.recalcMajorWounds);
eq("W9 a +Add Veil wound is left unticked", STORE[`${MW}_-Add3_mw_protected`], "0");

STORE = { ct_protective: "1", [`${MW}_-Old1_mw_type`]: "physical", [`${MW}_-Old1_mw_roll`]: "60" };
call(W.migrateMajorWoundProtection, () => call(W.recalcMajorWounds));
eq("W10 a wound from before the box stays unticked, its Severity unmoved", [ STORE[`${MW}_-Old1_mw_protected`], STORE[`${MW}_-Old1_mw_protected_set`], STORE[`${MW}_-Old1_mw_severity_display`], STORE.mw_protected_migrated ], [ "0", "1", sev(60), "1" ]);
STORE[`${MW}_-Old1_mw_protected`] = "1";
call(W.migrateMajorWoundProtection);
eq("W11 the migration runs once", STORE[`${MW}_-Old1_mw_protected`], "1");
eq("W12 the effective roll", [ W.mwEffectiveRoll("60", "physical", "1"), W.mwEffectiveRoll("60", "veil", "1"), W.mwEffectiveRoll("60", "physical", "0"), W.mwEffectiveRoll("", "physical", "1") ], [ 50, 60, 60, "" ]);
check("W13 the BioKnit pick names the wound by the same Severity", /mwSeverity\(mwEffectiveRoll\(w\[`repeating_majorwounds_\$\{id\}_mw_roll`\]/.test(worker));
check("W14 the migration runs between the wound-row migration and the recount on open", worker.includes("migrateMajorWoundRecords(() => migrateMajorWoundProtection(() => recalcMajorWounds()));"));

/* ── M. markup ── */
const header = markup.slice(markup.indexOf('<div class="sheet-mw-header">'), markup.indexOf('<fieldset class="repeating_majorwounds">'));
check("M1 the P column sits after Roll, before Severity", header.indexOf('class="flex-cell mw-roll"') < header.indexOf('class="flex-cell mw-protected"') && header.indexOf('class="flex-cell mw-protected"') < header.indexOf('class="flex-cell mw-severity"'));
check("M2 its header has a themed bubble", /class="flex-cell mw-protected">\s*<div class="sheet-skill-tooltip has-notes">[\s\S]{0,200}data-i18n="mw_col_protected-u"[\s\S]{0,200}data-i18n="mw_col_protected_title-u"[\s\S]{0,100}data-i18n="mw_protected_help-u"/.test(header));
check("M3 the row holds the box and its decided flag", /<div class="flex-cell mw-protected"><input type="hidden" name="attr_mw_protected_set" value=""\/><input type="checkbox" name="attr_mw_protected" value="1"\/><\/div>/.test(markup));
check("M4 the Armor Totals bubble shows the parts", /data-i18n="armor_totals-u"[\s\S]{0,800}<span name="attr_armor_total_physical_parts"><\/span>/.test(markup));
check("M5 the P column has its width", /\.mw-protected \{ flex: 0 0 28px; width: 28px;/.test(css));
for (const k of [ "armor_part_worn-u", "armor_physical_parts-u", "mw_col_protected-u", "mw_col_protected_title-u", "mw_protected_help-u" ]) check(`M6 ${k} in translation.json`, !!TR[k]);

if (fails.length) { say(`FAIL - ${fails.length}:`); fails.forEach((f) => say(`   ${f}`)); process.exit(1); }
say("PASS — Dermal Plating's Soak in the Armor Totals with its parts named, and the Major Wound P box for Protective Cyberware");
