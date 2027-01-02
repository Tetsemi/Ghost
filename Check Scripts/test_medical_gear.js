#!/usr/bin/env node
/* test_medical_gear.js — the Volume II medical, Strain compound and pharmaceutical catalogs (Todo 57, 2026-12-31).
 *
 * Kameron ruled 2026-12-31: an item Volume II lists in another section (ShockBright, now an Operational Pharmaceutical; the BioKnit
 * Recovery Patch, now Medical Equipment) moves with its owners' rows on open, Qty and Equipped carried, logged once; the Strain Compounds
 * Daily Limit column shows Doses (what one use counts toward the shared limit of three); the Lifeline VitalBand (Common until the author
 * says) and the Combat Medkit resupply pack are new Medtech presets. Executes the whole worker under stub Roll20 globals.
 *
 *   A  catalog   medtechDataMap, strainCompoundsDataMap and pharmaceuticalsDataMap equal Volume II Chapter 11 (price, rarity, Uses,
 *                roll and bonus, heal roll, Strain restored, doses); dropped items retired and kept; moved items retired with moved_to
 *                naming a current entry; every name and effect key translated; Volume II cited
 *   P  pickers   each of the three preset selects lists every key once, current items enabled and sorted by label, retired and moved
 *                ones disabled after the retired separator
 *   X  moves     on open a Strain Compounds ShockBright row and a Pharmaceuticals BioKnit row become a Pharmaceuticals and a Medtech row
 *                with their Qty and Equipped, filled from the new preset; the old rows are gone; one Moved line each; the next open
 *                moves and logs nothing
 *   L  log       a changed Medtech row is logged with its heal roll and roll (StimPax 1d6 to 1d4+2; NanoClot First Aid to none), a
 *                retired compound Retired
 *   D  doses     the Strain Compounds column reads Doses and shows each compound's dose count (CryoChill IV 2); every compound whose
 *                Use button rolls sends a dice expression, and CryoChill IV ("all") takes the no-roll card with a note
 *
 * Usage: node test_medical_gear.js ghost_of_arcadia.html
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
	W = new Function(worker + "\nreturn { medtechDataMap, strainCompoundsDataMap, pharmaceuticalsDataMap, initGearPresets, skillDataMap };")();
} catch (e) { say(`FAIL — worker threw at load: ${e.message}`); process.exit(1); }
CAPTURE = null;
const MAPS = { medtech: W.medtechDataMap, strain: W.strainCompoundsDataMap, pharma: W.pharmaceuticalsDataMap };

/* ── A. the catalogs ──────────────────────────────────────────────────── */
/* Volume II: Field Reference, Chapter 11: Medical Equipment Catalog and entries [cost, rarity, uses, roll, bonus %, heal roll] */
const MED = {
	nanoclot_injector:      [ 150, "common", 1, null, 0, undefined ],
	quickpatch:             [ 250, "common", 3, "first_aid", 20, undefined ],
	bioknit_recovery_patch: [ 250, "common", 1, null, 0, undefined ],
	stimpax_basic:          [ 300, "common", 1, null, 0, "1d4+2" ],
	trauma_patch:           [ 500, "permit", 1, null, 0, undefined ],
	stimpax_advanced:       [ 600, "permit", 1, null, 0, "1d4+4" ],
	field_surgery_kit:      [ 750, "permit", null, "medicine", 0, undefined ],
	combat_medkit:          [ 1000, "permit", 3, "medicine", 20, undefined ],
	combat_medkit_resupply: [ 300, "permit", 1, null, 0, undefined ],
	lifeline_vitalband:     [ 750, "common", null, null, 0, undefined ],
	sterile_field_emitter:  [ 1500, "common", 5, null, 0, undefined ],
};
/* Strain Compound Catalog [cost, rarity, restore, doses] */
const STRAIN = { adrenapatch: [ 250, "common", "1d6+3", 1 ], ghostline: [ 800, "restricted", "2d6+2", 1 ], psytranz: [ 1500, "permit", "4d6", 1 ], cryochill_iv: [ 2000, "permit", "all", 2 ] };
/* Medical, Operational and Illicit pharmaceutical tables [cost, rarity] */
const PHARMA = {
	calm: [ 200, "common" ], neurocleen: [ 400, "common" ], veillotion_patch: [ 500, "common" ], veillotion_injection: [ 2000, "common" ],
	shockbright: [ 300, "common" ], clarity: [ 500, "permit" ], adrenamax: [ 1200, "permit" ],
	pulseglass: [ 800, "illegal" ], spiraldust: [ 900, "illegal" ], snapcharge: [ 900, "illegal" ], red_reign: [ 1000, "illegal" ], veilkiss: [ 2500, "illegal" ],
};
const RETIRED = { medtech: [], strain: [ "shockbright", "voxstim" ], pharma: [ "bioknit_recovery_patch", "synthdream" ] };
const BOOK = { medtech: MED, strain: STRAIN, pharma: PHARMA };
Object.entries(BOOK).forEach(([sec, book]) => {
	eq(`A1 ${sec} holds the book's items and the retired ones`, Object.keys(MAPS[sec]).sort(), Object.keys(book).concat(RETIRED[sec]).sort());
	Object.keys(book).forEach((k) => {
		const e = MAPS[sec][k] || {}, b = book[k];
		const got = sec === "medtech" ? [ e.cost, e.rarity, e.uses, e.roll_required, e.skill_bonus_pct, e.heal_roll ]
			: sec === "strain" ? [ e.cost, e.rarity, e.strain_restore, e.dose_count ] : [ e.cost, e.rarity ];
		eq(`A2 ${sec}.${k} matches the catalog`, got, b);
		check(`A3 ${sec}.${k} is current and cites Volume II`, !e.retired && e.source && e.source.doc === "field_reference-u" && /^3\.\d{6}$/.test(e.source.version));
		check(`A4 ${sec}.${k} has its name and effect text`, !!TRANS[e.name_key] && !!TRANS[e.effect_key]);
		if (sec === "medtech") check(`A5 ${k} ticks Healing Saturation only when it heals`, e.ticks_saturation === !!e.heal_roll);
	});
	RETIRED[sec].forEach((k) => {
		const e = MAPS[sec][k] || {};
		check(`A6 ${sec}.${k} is retired and kept`, e.retired === true && typeof e.cost === "number" && !!TRANS[e.name_key]);
		if (e.moved_to) check(`A7 ${sec}.${k} moves to a current entry`, !!MAPS[e.moved_to.section] && !!MAPS[e.moved_to.section][e.moved_to.key] && !MAPS[e.moved_to.section][e.moved_to.key].retired);
		else check(`A8 ${sec}.${k} is retired by its last revision`, !!(e.revisions && e.revisions[e.revisions.length - 1].retired));
	});
});
eq("A9 the two moved items", [ MAPS.strain.shockbright.moved_to, MAPS.pharma.bioknit_recovery_patch.moved_to ], [ { section: "pharma", key: "shockbright" }, { section: "medtech", key: "bioknit_recovery_patch" } ]);
check("A10 no Strain compound keeps a per-item daily limit", Object.entries(STRAIN).every(([k]) => !("daily_limit" in MAPS.strain[k])));

/* ── P. pickers ───────────────────────────────────────────────────────── */
const optsOf = (body) => [ ...body.matchAll(/<option value="([^"]*)"( disabled)?(?: data-i18n="([^"]+)")?>([^<]*)<\/option>/g) ].map((m) => ({ v: m[1], dis: !!m[2], key: m[3], text: m[4] }));
Object.entries({ medtech: "medtech_preset", strain: "strain_preset", pharma: "pharma_preset" }).forEach(([sec, attr]) => {
	const m = markup.match(new RegExp(`<select name="attr_${attr}"[^>]*>([\\s\\S]*?)</select>`));
	if (!m) { check(`P1 the ${attr} select exists`, false); return; }
	const opts = optsOf(m[1]);
	const valued = opts.filter((o) => o.v);
	eq(`P2 ${attr} lists every key once`, valued.map((o) => o.v).sort(), Object.keys(MAPS[sec]).sort());
	valued.forEach((o) => check(`P3 ${attr} ${o.v} is disabled only when retired`, o.dis === !!(MAPS[sec][o.v] || {}).retired));
	const sep = opts.findIndex((o) => o.key === "select_sep_retired_gear-u");
	const cur = valued.filter((o) => !o.dis), ret = valued.filter((o) => o.dis);
	check(`P4 ${attr} retired items sit after the retired separator`, ret.length === 0 ? sep < 0 : ret.every((o) => opts.indexOf(o) > sep) && cur.every((o) => opts.indexOf(o) < sep));
	const t = cur.map((o) => TRANS[o.key].toLowerCase());
	eq(`P5 ${attr} current items are sorted by label`, t, t.slice().sort());
	opts.forEach((o) => check(`P6 ${attr} option ${o.v || o.key} text equals its translation`, o.key && TRANS[o.key] === o.text));
});

/* ── X. moves, L. log ─────────────────────────────────────────────────── */
const logRows = () => Object.keys(STORE).filter((k) => /^repeating_changelog_[^_]+_log_subject$/.test(k)).sort().map((k) => {
	const p = k.replace(/log_subject$/, "");
	return [ STORE[p + "log_change"], STORE[k], STORE[p + "log_detail"] ];
});
STORE = {
	"repeating_straingear_-s1_strain_preset": "shockbright", "repeating_straingear_-s1_strain_qty": "3", "repeating_straingear_-s1_strain_equipped_checkbox": "1",
	"repeating_straingear_-s2_strain_preset": "voxstim",
	"repeating_pharmagear_-p1_pharma_preset": "bioknit_recovery_patch", "repeating_pharmagear_-p1_pharma_qty": "2",
	"repeating_medtechgear_-m1_medtech_preset": "stimpax_basic",
	"repeating_medtechgear_-m2_medtech_preset": "nanoclot_injector",
};
W.initGearPresets();
const rowsWith = (sec, field, val) => rowIds(sec).filter((id) => STORE[`${sec}_${id}_${field}`] === val);
check("X1 the old ShockBright and BioKnit rows are gone", !STORE["repeating_straingear_-s1_strain_preset"] && !STORE["repeating_pharmagear_-p1_pharma_preset"]);
const sb = rowsWith("repeating_pharmagear", "pharma_preset", "shockbright");
const bk = rowsWith("repeating_medtechgear", "medtech_preset", "bioknit_recovery_patch");
eq("X2 one new row in each target section", [ sb.length, bk.length ], [ 1, 1 ]);
if (sb.length) eq("X3 ShockBright keeps Qty and Equipped and is filled from the pharmaceutical", [ STORE[`repeating_pharmagear_${sb[0]}_pharma_qty`], STORE[`repeating_pharmagear_${sb[0]}_pharma_equipped_checkbox`], STORE[`repeating_pharmagear_${sb[0]}_pharma_price_mdr`], STORE[`repeating_pharmagear_${sb[0]}_pharma_effect_full_mdr`] ], [ "3", "1", "300", TRANS["pharma_shockbright_effect-u"] ]);
if (bk.length) eq("X4 BioKnit keeps Qty and is filled from the Medtech entry", [ STORE[`repeating_medtechgear_${bk[0]}_medtech_qty`], STORE[`repeating_medtechgear_${bk[0]}_medtech_uses_mdr`], STORE[`repeating_medtechgear_${bk[0]}_medtech_effect_mdr`] ], [ "2", "1", TRANS["gear_bioknit_recovery_patch_effect-u"] ]);
const moved = (from, to) => TRANS["changelog_detail_gear_moved-u"].replace("{from}", TRANS[from]).replace("{to}", TRANS[to]);
const med = (k) => TRANS[W.medtechDataMap[k].name_key];
const want = [
	[ TRANS["changelog_change_moved-u"], TRANS["gear_shockbright-u"], moved("strain_source-u", "pharma_source-u") ],
	[ TRANS["changelog_change_moved-u"], TRANS["pharma_bioknit_recovery_patch-u"], moved("pharma_source-u", "medtech_source-u") ],
	[ TRANS["changelog_change_retired-u"], TRANS["gear_voxstim-u"], TRANS["changelog_detail_gear_retired-u"] ],
	[ TRANS["changelog_change_updated-u"], med("stimpax_basic"), `${TRANS["medtech_heal_roll-u"]} 1d6 → 1d4+2` ],
	[ TRANS["changelog_change_updated-u"], med("nanoclot_injector"), `${TRANS["gear_price-u"]} 400 → 150; ${TRANS["medtech_roll_req-u"]} ${TRANS[W.skillDataMap.first_aid.label]} → ${TRANS["medtech_no_roll-u"]}` ],
];
eq("X5/L1 first open: two Moved lines, one Retired, two Updated naming heal roll, price and roll", logRows().sort(), want.slice().sort());
const n = logRows().length, rows = Object.keys(STORE).length;
W.initGearPresets();
eq("X6 the next open moves and logs nothing", [ logRows().length, Object.keys(STORE).length ], [ n, rows ]);

/* ── D. doses ─────────────────────────────────────────────────────────── */
eq("D1 the column reads Doses", TRANS["strain_daily_limit-u"], "Doses");
STORE = { "repeating_straingear_-c1_strain_preset": "cryochill_iv", "repeating_straingear_-c2_strain_preset": "psytranz" };
W.initGearPresets();
eq("D2 CryoChill IV counts 2 doses, PsyTranz 1", [ STORE["repeating_straingear_-c1_strain_daily_mdr"], STORE["repeating_straingear_-c2_strain_daily_mdr"] ], [ "2", "1" ]);
/* D4: the Use button rolls [[strain_restore_mdr]], so anything but a dice expression posts no card (CryoChill IV "all", found 2026-12-31) */
const DICE = /^\d*d?\d+(?:[+-]\d*d?\d+)*$/;
Object.entries(W.strainCompoundsDataMap).forEach(([k]) => {
	STORE = { "repeating_straingear_-r1_strain_preset": k };
	W.initGearPresets();
	const g = (f) => STORE[`repeating_straingear_-r1_${f}`];
	if (g("strain_roll_type_mdr") === "restore") check(`D4 ${k} rolls a dice expression`, DICE.test(g("strain_restore_mdr")), g("strain_restore_mdr"));
});
STORE = { "repeating_straingear_-c1_strain_preset": "cryochill_iv" };
W.initGearPresets();
const cg = (f) => STORE[`repeating_straingear_-c1_${f}`];
eq("D5 CryoChill IV takes the no-roll card, reads All and says what it restores", [ cg("strain_roll_type_mdr"), cg("strain_roll_toggle_mdr"), cg("strain_restore_display_mdr"), cg("strain_self_note_mdr").startsWith(TRANS["strain_restore_all_note-u"]) ], [ "none", "none-self", TRANS["strain_restore_all-u"], true ]);
check("D3 both header cells say Doses", (markup.match(/<span data-i18n="strain_daily_limit-u">Doses<\/span>/g) || []).length === 2);

if (fails.length) { say(`FAIL — ${fails.length}:\n   ${fails.join("\n   ")}`); process.exit(1); }
say("PASS — medical, Strain compound and pharmaceutical presets follow Volume II; moved items move with their rows, logged once");
