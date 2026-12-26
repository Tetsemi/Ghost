#!/usr/bin/env node
/* A safehouse's District (Todo 136). Executes the worker.
 *   S1  picking a safehouse District writes safehouse_district_mdr and safehouse_district_note_mdr (the attrs the row and recalcSafehouseCost
 *       use), and the row's rent takes the district's cost_mod; nothing is written to the old <row>_district_mdr names
 *   S2  a new Zone clears the District, its resolved key and note, and the rent returns to the tier price
 *   S3  on open, a District picked before the fix (only in its zone's select) is restored, with its note and rent
 *   S4  the note's layout (Kameron's sandbox, 2026-12-25): every .repitem is a flex row, so the safehouse items wrap and the note row takes the
 *       full width on its own line, in the residence's Note design (an .ls-row with the Note label at its residence width and the .ls-note-cell
 *       box straight after it); a hidden copy of the note directly before the note row hides it while the note is empty or " "; the Home
 *       District's bonus line uses the same box
 * Usage: node test_safehouse_district.js ghost_of_arcadia.html */
const fs = require("fs");
const path = require("path");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const html = fs.readFileSync(htmlPath, "utf8").replace(/\r/g, "");
const TR = JSON.parse(fs.readFileSync(path.join(path.dirname(htmlPath), "translation.json"), "utf8"));
const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const say = console.log.bind(console); console.log = () => {};
const fails = [];
const eq = (g, w, what) => { if (JSON.stringify(g) !== JSON.stringify(w)) fails.push(`${what}: got ${JSON.stringify(g)} want ${JSON.stringify(w)}`); };

let S = {};
const H = {};
const ROW = "-r1";
const fire = (attr, sourceType = "player") => {
	const m = attr.match(/^repeating_([a-z]+)_[^_]+_(.+)$/);
	const evs = m ? [`change:repeating_${m[1]}:${m[2]}`, `change:repeating_${m[1]}`] : [`change:${attr}`];
	for (const e of evs) for (const h of H[e] || []) h({ sourceAttribute: attr, newValue: S[attr], sourceType });
};
Object.assign(globalThis, {
	on: (evs, fn) => String(evs).split(/\s+/).filter(Boolean).forEach((e) => { (H[e] = H[e] || []).push(fn); }),
	getAttrs: (ks, cb) => cb(Object.fromEntries(ks.map((k) => [k, S[k] !== undefined ? S[k] : ""]))),
	setAttrs: (o, a, b) => {
		const silent = a && typeof a === "object" && a.silent;
		const changed = Object.keys(o).filter((k) => S[k] !== String(o[k]));
		for (const k in o) S[k] = String(o[k]);
		if (!silent) changed.forEach((k) => fire(k, "sheetworker"));
		const done = typeof a === "function" ? a : b; if (done) done();
	},
	getSectionIDs: (s, cb) => cb(s === "repeating_safehouses" ? [ROW] : []), getSectionIDsOrdered: (s, cb) => cb([]),
	removeRepeatingRow() {}, generateRowID: () => "-x",
	getTranslationByKey: (k) => TR[k] || false, getTranslationLanguage: () => "en", setTranslation() {}, startRoll() {}, finishRoll() {},
});
let m;
try {
	m = new Function(worker + "\nreturn { districtDataMap, lifestyleTierDataMap, initLifestylePresets, lsFmtCr };")();
} catch (e) { say("FAIL — worker threw at load:\n  " + e.message); process.exit(1); }

const p = `repeating_safehouses_${ROW}_`;
const tierIdx = { squatter: 0, low: 1, middle: 2, high: 3, luxury: 4, protected_enclave: 5 };
/* a district that offers the safehouse default tier (Low) and changes its rent */
const [dk, dd] = Object.entries(m.districtDataMap).find(([, d]) => d.cost_mod && d.tiers[tierIdx.low]);
const base = m.lifestyleTierDataMap.low.cost.apartment;
const priced = m.lsFmtCr(Math.floor(base * (1 + dd.cost_mod / 100)));

/* ── S1 ── */
S = { [p + "safehouse_zone"]: dd.zone, [p + "safehouse_zone_ctrl"]: dd.zone, [p + `safehouse_district_${dd.zone}`]: dk };
fire(p + `safehouse_district_${dd.zone}`);
eq(S[p + "safehouse_district_mdr"], dk, `S1 ${dk} is the row's resolved District`);
eq(S[p + "safehouse_district_note_mdr"], TR[dd.note_key], "S1 the row shows the District's note");
eq(S[p + "safehouse_cost_mdr"], priced, `S1 a Low apartment in ${dk} costs ${priced} (cost_mod ${dd.cost_mod}%)`);
eq([p + "district_mdr", p + "district_note_mdr", p + "dt_district_mdr"].filter((k) => k in S), [], "S1 nothing is written to the names the row never reads");

/* ── S2 ── */
const other = m.districtDataMap[Object.keys(m.districtDataMap).find((k) => m.districtDataMap[k].zone !== dd.zone)].zone;
S[p + "safehouse_zone"] = other;
fire(p + "safehouse_zone");
eq([S[p + `safehouse_district_${dd.zone}`], S[p + "safehouse_district_mdr"], S[p + "safehouse_district_note_mdr"], S[p + "safehouse_zone_ctrl"]], ["", "", " ", other],
	"S2 a new Zone clears the District, its key and note");
eq(S[p + "safehouse_cost_mdr"], m.lsFmtCr(base), "S2 the rent returns to the tier price");

/* ── S3 ── */
S = { [p + "safehouse_zone"]: dd.zone, [p + `safehouse_district_${dd.zone}`]: dk, [p + "district_mdr"]: dk };
m.initLifestylePresets();
eq([S[p + "safehouse_district_mdr"], S[p + "safehouse_district_note_mdr"], S[p + "safehouse_cost_mdr"]], [dk, TR[dd.note_key], priced],
	"S3 on open, a District picked before the fix is restored with its note and rent");

/* ── S4 ── */
const css = fs.readFileSync(path.join(path.dirname(htmlPath), "ghost_of_arcadia.css"), "utf8").replace(/\r/g, "").replace(/\/\*[\s\S]*?\*\//g, "");
const fieldset = html.match(/<fieldset class="repeating_safehouses">([\s\S]*?)<\/fieldset>/)?.[1].replace(/<!--[\s\S]*?-->/g, "") || "";
eq(/<\/div>\s*<input type="hidden" class="sheet-ls-sh-note-ctrl" name="attr_safehouse_district_note_mdr" value=""\/>\s*<div class="ls-row ls-safehouse-note-row">\s*<div class="ls-label-cell ls-label-note"><span data-i18n="lifestyle_district_note-u">Note<\/span><\/div>\s*<div class="ls-control-cell ls-note-cell">\s*<span class="ls-note-text" name="attr_safehouse_district_note_mdr"><\/span>\s*<\/div>\s*<\/div>\s*$/.test(fieldset), true,
	"S4 the note's hidden copy sits directly before the note row, after the main row, and the note row is the residence's Note label and box");
eq(/\.ls-safehouse-note-row \.ls-label-note\b/.test(css), false, "S4 the Note label keeps the residence's width, so the box follows it directly (Kameron, 2026-12-25)");
/* the Home District's bonus line is the same kind of text, so it is in the Note box too */
eq(/<div class="ls-control-cell ls-note-cell"><span class="ls-note-text" data-i18n="home_district_hint-u">/.test(html), true, "S4 the Home District bonus line sits in the Note box");
eq(/\.repcontainer\[data-groupname="repeating_safehouses"\] \.repitem \{\s*flex-wrap: wrap;/.test(css), true, "S4 the safehouse items wrap");
eq(/\.ls-safehouse-note-row \{\s*flex: 1 1 100%;/.test(css), true, "S4 the note row takes the full width");
eq(/input\.sheet-ls-sh-note-ctrl\[value=""\] \+ \.ls-safehouse-note-row,\s*[^{]*input\.sheet-ls-sh-note-ctrl\[value=" "\] \+ \.ls-safehouse-note-row \{\s*display: none;/.test(css), true,
	"S4 an empty note hides its row");

if (fails.length) { say("FAIL (" + fails.length + ")\n  - " + fails.join("\n  - ")); process.exit(1); }
say(`PASS — a safehouse District prices the row and shows its note, a new Zone clears it, and an older pick is restored on open (${dk}); the note has a line of its own`);
