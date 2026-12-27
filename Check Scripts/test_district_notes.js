#!/usr/bin/env node
/* District Quick Reference v1.0 (Todo 99 (a) and (b); the author's ruling of 2026-12-21, Q19: the Quick Reference is the controlling district data,
 * exceptions included). Reads Source/GoA-New-Arcadia-District-Quick-Reference-v1.0.csv beside the sheet, or in this repository.
 *   D1  every districtDataMap entry cites the Ghost Guide to New Arcadia's District Quick Reference (1.261121, 2026-11-21)
 *   D2  every entry has a note key whose text is the Quick Reference's tiers and exceptions, "Tiers: <available tiers>. <exceptions>"; its rent
 *       and Event modifiers equal the CSV's defaults (the split rents of item 99 (c) are not built)
 *   D4  every entry's tiers array follows the Quick Reference's available tiers: a tier it lists is 1, one it qualifies in brackets is 2
 *       (restricted: the note says how), one it leaves out is 0 (Kameron 2026-12-25, Todo 137: the restricted flags follow the book)
 *   D3  executed: picking a District writes its note; on open, initLifestylePresets rewrites a stored character's note from its District, so
 *       older note text does not stay
 * Usage: node test_district_notes.js ghost_of_arcadia.html */
const fs = require("fs");
const path = require("path");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const dir = path.dirname(htmlPath);
const html = fs.readFileSync(htmlPath, "utf8").replace(/\r/g, "");
const TR = JSON.parse(fs.readFileSync(path.join(dir, "translation.json"), "utf8"));
const CSV_NAME = "GoA-New-Arcadia-District-Quick-Reference-v1.0.csv";
const csvPath = [path.join(dir, "Source", CSV_NAME), path.join(__dirname, "..", "Source", CSV_NAME)].find((f) => fs.existsSync(f));
if (!csvPath) { console.log("FAIL — " + CSV_NAME + " is not in Source/ beside the sheet or in the repository"); process.exit(1); }
const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const say = console.log.bind(console); console.log = () => {};
const fails = [];
const eq = (g, w, what) => { if (JSON.stringify(g) !== JSON.stringify(w)) fails.push(`${what}: got ${JSON.stringify(g)} want ${JSON.stringify(w)}`); };

/* a small CSV reader: quoted fields may hold commas */
const parseCsv = (text) => {
	const rows = []; let row = [], f = "", q = false;
	for (let i = 0; i < text.length; i++) {
		const c = text[i];
		if (q) { if (c === '"' && text[i + 1] === '"') { f += '"'; i++; } else if (c === '"') q = false; else f += c; }
		else if (c === '"') q = true;
		else if (c === ",") { row.push(f); f = ""; }
		else if (c === "\n") { row.push(f); rows.push(row); row = []; f = ""; }
		else if (c !== "\r") f += c;
	}
	if (f || row.length) { row.push(f); rows.push(row); }
	const [head, ...body] = rows;
	return body.filter((r) => r.length > 1).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] || ""])));
};
const csv = parseCsv(fs.readFileSync(csvPath, "utf8").replace(/^\uFEFF/, ""));

let S = {};
const H = {};
Object.assign(globalThis, {
	on: (evs, fn) => String(evs).split(/\s+/).filter(Boolean).forEach((e) => { (H[e] = H[e] || []).push(fn); }),
	getAttrs: (ks, cb) => cb(Object.fromEntries(ks.map((k) => [k, S[k] !== undefined ? S[k] : ""]))),
	setAttrs: (o, a, b) => { for (const k in o) S[k] = String(o[k]); const done = typeof a === "function" ? a : b; if (done) done(); },
	getSectionIDs: (s, cb) => cb([]), getSectionIDsOrdered: (s, cb) => cb([]),
	removeRepeatingRow() {}, generateRowID: () => "-x",
	getTranslationByKey: (k) => TR[k] || false, getTranslationLanguage: () => "en", setTranslation() {}, startRoll() {}, finishRoll() {},
});
let m;
try {
	m = new Function(worker + "\nreturn { districtDataMap, applyDistrictPreset, initLifestylePresets };")();
} catch (e) { say("FAIL — worker threw at load:\n  " + e.message); process.exit(1); }

const ARCOLOGY = { praxis_spire: "Praxis Spire Arcology", luminous_reliquary: "the Luminous Reliquary", civic_crown: "Civic Crown Arcology", hollowspire: "Hollowspire Arcology" };
const keys = Object.keys(m.districtDataMap);
eq([keys.length, csv.length], [36, 36], "the sheet's districts and arcologies against the Quick Reference's locations");
for (const k of keys) {
	const d = m.districtDataMap[k];
	/* ── D1 ── */
	eq(d.source, { doc: "ghost_guide_to_new_arcadia-u", version: "1.261121", date: "2026-11-21", section: "district_quick_reference-u" }, `D1 ${k} source`);
	/* ── D2 ── */
	const row = ARCOLOGY[k] ? csv.find((r) => r.location.startsWith(ARCOLOGY[k])) : csv.find((r) => r.location === TR[`district_${k}-u`]);
	if (!row) { fails.push(`D2 ${k}: no Quick Reference row for "${TR[`district_${k}-u`]}"`); continue; }
	/* the house term: Guide, not GM (Todo 146, 2026-12-27) */
	const want = (`Tiers: ${row.available_tiers}.` + (row.exceptions.trim() ? " " + row.exceptions.trim() : ""))
		.replace(/at GM discretion/g, "at the Guide's discretion").replace(/\bGM\b/g, "Guide");
	eq(d.note_key, `district_${k}_note-u`, `D2 ${k} note key`);
	eq(TR[d.note_key], want, `D2 ${k} note text`);
	eq([d.cost_mod, d.dt_mod], [Number(row.default_rent_percent), Number(row.default_event_modifier)], `D2 ${k} rent and Event modifiers`);
	/* ── D4 ── */
	const TIER = { squatter: 0, low: 1, middle: 2, high: 3, luxury: 4, "protected enclave": 5 };
	const want4 = [0, 0, 0, 0, 0, 0];
	for (const part of row.available_tiers.split(" / ")) {
		const mm = part.trim().match(/^([A-Za-z ]+?)\s*(\(.*\))?$/);
		const i = mm ? TIER[mm[1].toLowerCase()] : undefined;
		if (i === undefined) { fails.push(`D4 ${k}: cannot read the tier "${part}"`); continue; }
		want4[i] = mm[2] ? 2 : 1;
	}
	eq(d.tiers, want4, `D4 ${k} tiers (${row.available_tiers})`);
}
for (const t of ["ghost_guide_to_new_arcadia-u", "district_quick_reference-u"]) if (!TR[t]) fails.push(`D1 ${t} has no translation`);

/* ── D3 ── */
S = {};
m.applyDistrictPreset("lifestyle_", "halcyon_quay");
eq(S.lifestyle_district_note_mdr, TR["district_halcyon_quay_note-u"], "D3 picking Halcyon Quay writes its note");
m.applyDistrictPreset("lifestyle_", "");
eq(S.lifestyle_district_note_mdr, " ", "D3 no District: the note is blank");
S = { lifestyle_tier: "low", lifestyle_zone_select: "fringe", lifestyle_district_mdr: "the_stacks", lifestyle_district_note_mdr: "Unstable infrastructure. GM may impose environmental conditions." };
m.initLifestylePresets();
eq(S.lifestyle_district_note_mdr, TR["district_the_stacks_note-u"], "D3 on open, a stored character's old note is replaced by its District's");

if (fails.length) { say("FAIL (" + fails.length + ")\n  - " + fails.slice(0, 20).join("\n  - ")); process.exit(1); }
say(`PASS — ${keys.length} districts and arcologies cite the District Quick Reference and carry its tiers and exceptions as their note, refreshed on open, and its available and restricted tiers`);
