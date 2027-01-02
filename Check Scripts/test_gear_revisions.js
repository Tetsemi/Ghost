#!/usr/bin/env node
/* test_gear_revisions.js — the Volume II armor catalog and the gear revision log (Todo 57, 2026-12-30).
 *
 * Kameron ruled for every Volume II gear update (items 56, 57, 62, 63, 67, 72, 73 and 78): an item the book dropped stays in its DataMap
 * flagged retired and is listed disabled in its picker; an item the book changed reaches its owners on open; each owned item changed or
 * retired gets one Change Log line, once per row and change. Executes the whole worker under stub Roll20 globals.
 *
 *   A  armor     armorDataMap matches the Volume II Chapter 11 Armor Catalog (Soak, layer, price, rarity, traits in the book's order,
 *                the three powered suits' Unpowered Soak); Duskweave is retired and kept; every trait has a label; a source
 *   V  revisions every revision is dated, a change names only fields the entry has and each old value differs from the value after
 *                it; a retired entry's last revision is the retirement
 *   P  picker    each armor preset select lists every key once: current items enabled and sorted by label under the three layer
 *                separators, retired items disabled after the retired separator; the three selects are identical
 *   L  log       on open, a row holding a changed preset and no stored revision date gets one Updated line naming each field old to
 *                new, a retired preset one Retired line, an unchanged preset none; the next open logs nothing; a fresh pick stores the
 *                newest date and logs nothing (every row an added row since Todo 190); a later revision is logged from the earlier one's
 *                value, not the current one
 *   T  traits    the Traits column reads the book's names, and a powered suit's Powered trait carries its Unpowered Soak
 *   M  markup    the Category column is gone, Price stands in its place in the header, totals, repeating and manual rows;
 *                each preset row holds its hidden revision date; the second Soak column reads Veil
 *
 * Usage: node test_gear_revisions.js ghost_of_arcadia.html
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
const sectionIds = (s) => [ ...new Set(Object.keys(STORE).filter((k) => k.startsWith(`${s}_`)).map((k) => k.slice(s.length + 1).split("_")[0])) ].map((x) => x);
const getSectionIDs = (s, cb) => cb(sectionIds(s));
const fire = (token, info) => HANDLERS.filter((h) => h.events.includes(token)).forEach((h) => h.fn(info || { sourceAttribute: token }));
Object.assign(globalThis, { on, getAttrs, setAttrs, getSectionIDs, removeRepeatingRow() {}, generateRowID: () => `-log${String(++NEXT).padStart(4, "0")}`, getTranslationByKey: (k) => TRANS[k], startRoll() {}, finishRoll() {} });

let W;
try {
	CAPTURE = HANDLERS;
	W = new Function(worker + "\nreturn { armorDataMap, gearPresetSections, initGearPresets, armorTraitText, gearRevisionLogRows };")();
} catch (e) { say(`FAIL — worker threw at load: ${e.message}`); process.exit(1); }
CAPTURE = null;
const AM = W.armorDataMap;

/* ── A. the Volume II Armor Catalog ───────────────────────────────────── */
/* Volume II: Field Reference, Chapter 11, Armor Catalog table and the Full Body entries (Unpowered Soak). [P, V, layer, cost, rarity, traits, unpowered] */
const BOOK = {
	reflexweave_undersuit:          [ 1, 0, "underlayer", 1000, "common", [ "concealed" ] ],
	subdermal_mesh_liner:           [ 2, 1, "underlayer", 2200, "permit", [ "concealed" ] ],
	skinlace_bodysuit:              [ 1, 2, "underlayer", 2400, "permit", [ "concealed", "veil_shielded" ] ],
	ghostweave_jacket:              [ 2, 0, "outerlayer", 1000, "common", [ "concealed" ] ],
	urban_reclaimer_coat:           [ 2, 1, "outerlayer", 2500, "common", [ "concealed", "modular_1" ] ],
	wardweave_longcoat:             [ 3, 2, "outerlayer", 4500, "permit", [ "concealed", "veil_shielded" ] ],
	streetguard_laminate:           [ 5, 0, "outerlayer", 4500, "common", [ "encumbering", "stealth_penalty_20" ] ],
	corsec_tactical_vest:           [ 4, 1, "outerlayer", 6000, "permit", [ "modular_2", "stealth_penalty_10" ] ],
	veilguard_operative_coat:       [ 3, 3, "outerlayer", 7500, "permit", [ "modular_1", "veil_shielded" ] ],
	arcplate_warden_harness:        [ 5, 3, "outerlayer", 12000, "restricted", [ "modular_2", "stealth_penalty_10" ] ],
	wraithguard_armor:              [ 7, 4, "full_body", 18000, "restricted", [ "adaptive_camo", "modular_1" ] ],
	ironveil_bulwark_suit:          [ 9, 4, "full_body", 32000, "restricted", [ "powered", "sealed", "modular_2" ], [ 4, 1 ] ],
	sablecorp_aggressor_frame:      [ 10, 2, "full_body", 36000, "restricted", [ "powered", "sealed", "modular_2" ], [ 5, 0 ] ],
	verdant_enclave_sentinel_plate: [ 8, 6, "full_body", 45000, "restricted", [ "powered", "sealed", "veil_shielded", "modular_2" ], [ 4, 2 ] ],
};
const RETIRED = [ "duskweave_jacket" ];
eq("A1 the map holds the fourteen book items and the retired ones", Object.keys(AM).sort(), Object.keys(BOOK).concat(RETIRED).sort());
Object.keys(BOOK).forEach((k) => {
	const e = AM[k] || {}, b = BOOK[k];
	eq(`A2 ${k} matches the catalog`, [ e.physical, e.veil, e.layer, e.cost, e.rarity, e.traits, e.unpowered ? [ e.unpowered.physical, e.unpowered.veil ] : undefined ], b.concat(b.length < 7 ? [ undefined ] : []).slice(0, 7));
	check(`A3 ${k} is current`, !e.retired && e.layer_key === `armor_layer_${e.layer}-u` && !!TRANS[e.name_key]);
	check(`A4 ${k} cites Volume II`, e.source && e.source.doc === "field_reference-u" && /^3\.\d{6}$/.test(e.source.version) && !!TRANS[e.source.section]);
	check(`A5 ${k} needs a P-CELL only when powered`, e.pcell_required === !!e.unpowered);
});
RETIRED.forEach((k) => check(`A6 ${k} is retired and kept`, AM[k] && AM[k].retired === true && typeof AM[k].physical === "number" && !!TRANS[AM[k].name_key]));
const traitKeys = [ ...new Set(Object.values(AM).flatMap((e) => (e.traits || []).concat((e.revisions || []).flatMap((r) => (r.from && r.from.traits) || [])))) ];
const noLabel = traitKeys.filter((t) => !TRANS[`armor_trait_${t}-u`]);
check("A7 every trait, current or in a revision, has a label", noLabel.length === 0, noLabel.join(", "));

/* ── V. revisions ─────────────────────────────────────────────────────── */
Object.entries(AM).forEach(([k, e]) => {
	(e.revisions || []).forEach((r, i) => {
		check(`V1 ${k} revision ${i} is dated`, /^\d{4}-\d{2}-\d{2}$/.test(r.date || ""));
		if (i) check(`V2 ${k} revisions are oldest first`, r.date >= e.revisions[i - 1].date);
		if (r.retired) return;
		Object.keys(r.from || {}).forEach((f) => {
			check(`V3 ${k} revision ${i} names a field the entry has: ${f}`, f in e);
			const next = e.revisions.slice(i + 1).find((n) => n.from && f in n.from);
			check(`V4 ${k} revision ${i} ${f} changed`, JSON.stringify(r.from[f]) !== JSON.stringify(next ? next.from[f] : e[f]));
		});
	});
	if (e.retired) check(`V5 ${k} is retired by its last revision`, !!(e.revisions && e.revisions.length && e.revisions[e.revisions.length - 1].retired));
});

/* ── P. the picker ────────────────────────────────────────────────────── */
const selects = [ ...markup.matchAll(/<select name="attr_(armor\d?_preset_mdr)"[^>]*>([\s\S]*?)<\/select>/g) ];
eq("P1 one armor preset select, the added row's (the fixed rows moved into added rows, Todo 190)", selects.map((m) => m[1]), [ "armor_preset_mdr" ]);
const optsOf = (body) => [ ...body.matchAll(/<option value="([^"]*)"( disabled)?(?: data-i18n="([^"]+)")?>([^<]*)<\/option>/g) ].map((m) => ({ v: m[1], dis: !!m[2], key: m[3], text: m[4] }));
const first = selects.length ? optsOf(selects[0][2]) : [];
selects.forEach((m) => eq(`P2 ${m[1]} lists the same options`, optsOf(m[2]), first));
const valued = first.filter((o) => o.v);
eq("P3 every key once", valued.map((o) => o.v).sort(), Object.keys(AM).sort());
valued.forEach((o) => check(`P4 ${o.v} is disabled only when retired`, o.dis === !!(AM[o.v] || {}).retired));
const seps = first.filter((o) => !o.v && o.dis).map((o) => o.key);
eq("P5 the layer separators, then the retired one", seps, [ "select_sep_underlayer-u", "select_sep_outerlayer-u", "select_sep_fullbody-u", "select_sep_retired_gear-u" ]);
let group = null; const groups = {};
first.forEach((o) => { if (!o.v && o.dis) { group = o.key; groups[group] = []; } else if (o.v && group) groups[group].push(o); });
const layerSep = { underlayer: "select_sep_underlayer-u", outerlayer: "select_sep_outerlayer-u", full_body: "select_sep_fullbody-u" };
valued.forEach((o) => { const e = AM[o.v] || {}; check(`P6 ${o.v} sits under its separator`, (groups[e.retired ? "select_sep_retired_gear-u" : layerSep[e.layer]] || []).includes(o)); });
Object.entries(groups).forEach(([g, list]) => { const t = list.map((o) => TRANS[o.key].toLowerCase()); eq(`P7 ${g} is sorted by label`, t, t.slice().sort()); });
first.forEach((o) => check(`P8 option ${o.v || o.key} text equals its translation`, o.key && TRANS[o.key] === o.text));

/* ── L. the Change Log on open ────────────────────────────────────────── */
const logRows = () => Object.keys(STORE).filter((k) => /^repeating_changelog_[^_]+_log_subject$/.test(k)).sort().map((k) => {
	const p = k.replace(/log_subject$/, "");
	return [ STORE[p + "log_area"], STORE[p + "log_change"], STORE[k], STORE[p + "log_detail"] ];
});
const R = "repeating_armorsmdr";
const nm = (k) => TRANS[(AM[k] || {}).name_key];
STORE = { [`${R}_-r_armor_preset_mdr`]: "reflexweave_undersuit", [`${R}_-g_armor_preset_mdr`]: "ghostweave_jacket", [`${R}_-a_armor_preset_mdr`]: "duskweave_jacket", [`${R}_-b_armor_preset_mdr`]: "sablecorp_aggressor_frame" };
W.initGearPresets();
const reflexDetail = `${TRANS["armor_physical_soak-u"]} 2 → 1; ${TRANS["gear_price-u"]} 1,200 → 1,000; ${TRANS["armor_traits-u"]} ${TRANS["armor_trait_flexible-u"]} → ${TRANS["armor_trait_concealed-u"]}`;
const sableTraits = (list) => list.map((t) => TRANS[`armor_trait_${t}-u`]).join(", ");
const sableDetail = `${TRANS["armor_physical_soak-u"]} 11 → 10; ${TRANS["armor_veil_soak-u"]} 1 → 2; ${TRANS["gear_price-u"]} 40,000 → 36,000; ${TRANS["armor_traits-u"]} ${sableTraits([ "bulky", "requires_pcell", "sealed", "stealth_penalty_die" ])} → ${sableTraits([ "powered", "sealed", "modular_2" ])}`;
const want = [
	[ TRANS["changelog_area_gear-u"], TRANS["changelog_change_updated-u"], nm("reflexweave_undersuit"), reflexDetail ],
	[ TRANS["changelog_area_gear-u"], TRANS["changelog_change_retired-u"], nm("duskweave_jacket"), TRANS["changelog_detail_gear_retired-u"] ],
	[ TRANS["changelog_area_gear-u"], TRANS["changelog_change_updated-u"], nm("sablecorp_aggressor_frame"), sableDetail ],
];
eq("L1 first open: a changed row, a retired row and a changed repeating row are logged; the unchanged Ghostweave is not", logRows().sort(), want.slice().sort());
eq("L2 each logged row now holds the newest revision date", [ STORE[`${R}_-r_armor_rev`], STORE[`${R}_-a_armor_rev`], STORE[`${R}_-b_armor_rev`], STORE[`${R}_-g_armor_rev`] ], [ "2026-12-30", "2026-12-30", "2026-12-30", undefined ]);
eq("L3 the re-apply wrote the book's values", [ STORE[`${R}_-r_armor_physical_mdr`], STORE[`${R}_-r_armor_price`], STORE[`${R}_-b_armor_physical_mdr`], STORE[`${R}_-b_armor_arcane_mdr`] ], [ "1", "1,000", "10", "2" ]);
const afterFirst = logRows().length;
W.initGearPresets();
eq("L4 the next open logs nothing", logRows().length, afterFirst);
STORE[`${R}_-c_armor_preset_mdr`] = "wardweave_longcoat";
fire(`change:${R}:armor_preset_mdr`, { sourceAttribute: `${R}_-c_armor_preset_mdr` });
STORE[`${R}_-g_armor_preset_mdr`] = "corsec_tactical_vest";
fire(`change:${R}:armor_preset_mdr`, { sourceAttribute: `${R}_-g_armor_preset_mdr` });
eq("L5 a fresh pick stores the newest date", [ STORE[`${R}_-c_armor_rev`], STORE[`${R}_-g_armor_rev`] ], [ "2026-12-30", "2026-12-30" ]);
W.initGearPresets();
eq("L6 and is not logged on the next open", logRows().length, afterFirst);
/* a later revision is told from the earlier one's value */
const fake = { name_key: AM.ghostweave_jacket.name_key, cost: 1500, revisions: [ { date: "2026-12-30", from: { cost: 900 } }, { date: "2027-02-01", from: { cost: 1000 } } ] };
const lines = (rev) => W.gearRevisionLogRows("armor", fake, rev).map((r) => r.detail);
eq("L7 two pending revisions: 900 → 1,000, then 1,000 → 1,500", lines(""), [ `${TRANS["gear_price-u"]} 900 → 1,000`, `${TRANS["gear_price-u"]} 1,000 → 1,500` ]);
eq("L8 a row already told about the first gets only the second", lines("2026-12-30"), [ `${TRANS["gear_price-u"]} 1,000 → 1,500` ]);
eq("L9 a row told about both gets nothing", lines("2027-02-01"), []);
check("L10 initGearPresets logs with always (a rules update, not a player choice)", /logChange\(logRows, \{ always: true \}\)/.test(worker.slice(worker.indexOf("const initGearPresets"), worker.indexOf("const gearMovedDetail"))));

/* ── T. the Traits column ─────────────────────────────────────────────── */
eq("T1 Veil-Shielded and Modular read as the book writes them", W.armorTraitText(AM.veilguard_operative_coat), `${TRANS["armor_trait_modular_1-u"]}, ${TRANS["armor_trait_veil_shielded-u"]}`);
eq("T2 the labels", [ TRANS["armor_trait_veil_shielded-u"], TRANS["armor_trait_modular_1-u"], TRANS["armor_trait_adaptive_camo-u"], TRANS["armor_trait_encumbering-u"] ], [ "Veil-Shielded", "Modular 1", "Adaptive Camo", "Encumbering" ]);
eq("T3 a powered suit carries its Unpowered Soak", W.armorTraitText(AM.verdant_enclave_sentinel_plate), `${TRANS["armor_trait_powered-u"]} (${TRANS["armor_trait_unpowered-u"]} 4/2), ${TRANS["armor_trait_sealed-u"]}, ${TRANS["armor_trait_veil_shielded-u"]}, ${TRANS["armor_trait_modular_2-u"]}`);

/* ── M. markup ────────────────────────────────────────────────────────── */
const armorBlock = markup.slice(markup.indexOf('<div class="sheet-armor-totals">'), markup.indexOf("</fieldset>", markup.indexOf('<fieldset class="repeating_armormanual">')));
check("M1 no Category column is left", !/armor-category|armor_category/.test(armorBlock));
eq("M2 a Price cell in the totals, header, repeating and manual rows", (armorBlock.match(/class="flex-cell armor-price"/g) || []).length, 4);
check("M3 the header reads Price", armorBlock.includes('<div class="flex-cell armor-price"><span data-i18n="gear_price-u">Price</span></div>'));
[ "armor_price" ].forEach((a) => check(`M4 ${a} is shown`, armorBlock.includes(`<span name="attr_${a}"></span>`)));
check("M5 a manual row types its own price", /<fieldset class="repeating_armormanual">[\s\S]*name="attr_armor_price_mdr"/.test(armorBlock));
[ "armor_rev" ].forEach((a) => check(`M6 ${a} is held in its row`, armorBlock.includes(`<input type="hidden" name="attr_${a}" value=""/>`)));
const repRow = armorBlock.slice(armorBlock.indexOf('<fieldset class="repeating_armorsmdr">'), armorBlock.indexOf("</fieldset>", armorBlock.indexOf('<fieldset class="repeating_armorsmdr">')));
check("M7 the repeating row's revision date is inside its fieldset", repRow.includes('name="attr_armor_rev"'));
eq("M8 the second Soak column reads Veil", [ TRANS["armor_arcane-u"], TRANS["armor_arcane_abbrev-u"], (armorBlock.match(/data-i18n="armor_arcane-u">([^<]*)</) || [])[1] ], [ "Veil", "V", "Veil" ]);

if (fails.length) { say(`FAIL — ${fails.length}:\n   ${fails.join("\n   ")}`); process.exit(1); }
say("PASS — armor follows the Volume II catalog, retired presets stay disabled, and each owned item a rules update changed is logged once");
