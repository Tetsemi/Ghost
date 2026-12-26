#!/usr/bin/env node
/* Slots over the limit on the Primary Residence and each safehouse (Todo 139). Executes the worker.
 *   O1  recalcLifestyleTotals writes lifestyle_slots_over and each <row>_safehouse_slots_over: "1" while the Features and Amenities placed
 *       there take more slots than the location's limit, "0" at or under it; nothing is refused (the Loc ticks stay)
 *   O2  on open the totals run after the safehouses are repriced, with or without safehouse rows, so a character saved over its slots shows
 *       the warning
 *   O3  markup and CSS: the overflow warning's flag directly before each Slots cell, the cell form of the shared rule turning it light red
 *       over the input colour (Kameron, 2026-12-26: on the safehouse's darker read-only cell the plain red was too faint), and no base
 *       colour of its own
 * Usage: node test_lifestyle_slots.js ghost_of_arcadia.html */
const fs = require("fs");
const path = require("path");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const dir = path.dirname(htmlPath);
const raw = fs.readFileSync(htmlPath, "utf8").replace(/\r/g, "");
const css = fs.readFileSync(path.join(dir, "ghost_of_arcadia.css"), "utf8").replace(/\r/g, "").replace(/\/\*[\s\S]*?\*\//g, "");
const TR = JSON.parse(fs.readFileSync(path.join(dir, "translation.json"), "utf8"));
const worker = raw.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const html = raw.slice(0, raw.indexOf('<script type="text/worker">')).replace(/<!--[\s\S]*?-->/g, "");
const say = console.log.bind(console); console.log = () => {};
const fails = [];
const eq = (g, w, what) => { if (JSON.stringify(g) !== JSON.stringify(w)) fails.push(`${what}: got ${JSON.stringify(g)} want ${JSON.stringify(w)}`); };

let S = {}, IDS = {};
Object.assign(globalThis, {
	on() {},
	getAttrs: (ks, cb) => cb(Object.fromEntries(ks.map((k) => [k, S[k] !== undefined ? S[k] : ""]))),
	setAttrs: (o, a, b) => { for (const k in o) S[k] = String(o[k]); const done = typeof a === "function" ? a : b; if (done) done(); },
	getSectionIDs: (s, cb) => cb(IDS[s] || []), getSectionIDsOrdered: (s, cb) => cb([]),
	removeRepeatingRow() {}, generateRowID: () => "-x",
	getTranslationByKey: (k) => TR[k] || false, getTranslationLanguage: () => "en", setTranslation() {}, startRoll() {}, finishRoll() {},
});
let m;
try {
	m = new Function(worker + "\nreturn { recalcLifestyleTotals, initLifestylePresets };")();
} catch (e) { say("FAIL — worker threw at load:\n  " + e.message); process.exit(1); }

/* Two features at the residence (2 slots each) and one at safehouse 1 (1 slot) */
const base = () => {
	IDS = { repeating_safehouses: ["-s1"], repeating_lifestylefeatures: ["-f1", "-f2", "-f3"], repeating_lifestyleamenities: [] };
	return {
		lifestyle_slots_total_mdr: "3",
		"repeating_safehouses_-s1_safehouse_slots_total_mdr": "1", "repeating_safehouses_-s1_safehouse_split": "1",
		"repeating_lifestylefeatures_-f1_lf_installed": "1", "repeating_lifestylefeatures_-f1_lf_loc_r": "1", "repeating_lifestylefeatures_-f1_lf_slots_mdr": "2",
		"repeating_lifestylefeatures_-f2_lf_installed": "1", "repeating_lifestylefeatures_-f2_lf_loc_r": "1", "repeating_lifestylefeatures_-f2_lf_slots_mdr": "2",
		"repeating_lifestylefeatures_-f3_lf_installed": "1", "repeating_lifestylefeatures_-f3_lf_loc_1": "1", "repeating_lifestylefeatures_-f3_lf_slots_mdr": "1",
	};
};

/* ── O1 ── */
S = base(); m.recalcLifestyleTotals();
eq([S.lifestyle_slots_used_mdr, S.lifestyle_slots_over], ["4", "1"], "O1 four slots used of three at the residence: the warning is on");
eq([S["repeating_safehouses_-s1_safehouse_slots_used_mdr"], S["repeating_safehouses_-s1_safehouse_slots_over"]], ["1", "0"], "O1 one of one at the safehouse: no warning");
eq(S["repeating_lifestylefeatures_-f2_lf_loc_r"], "1", "O1 nothing is refused: the Loc tick stays");
S = Object.assign(base(), { lifestyle_slots_total_mdr: "4", "repeating_lifestylefeatures_-f3_lf_slots_mdr": "2" }); m.recalcLifestyleTotals();
eq([S.lifestyle_slots_over, S["repeating_safehouses_-s1_safehouse_slots_over"]], ["0", "1"], "O1 four of four at the residence clears it; two of one at the safehouse sets it");

/* ── O2 ── */
S = Object.assign(base(), { lifestyle_slots_over: "0" }); m.initLifestylePresets();
eq(S.lifestyle_slots_over, "1", "O2 on open, a character saved over its residence slots gets the warning");
S = Object.assign(base(), { lifestyle_slots_over: "0" }); IDS.repeating_safehouses = []; m.initLifestylePresets();
eq(S.lifestyle_slots_over, "1", "O2 on open with no safehouse rows, the totals still run");

/* ── O3 ── */
eq(/<input type="hidden" class="sheet-overflow-mirror" name="attr_lifestyle_slots_over" value="0"\/>\s*<div class="flex-cell ls-slots sheet-overflow-sensitive-cell">/.test(html), true,
	"O3 the residence's flag sits directly before its Slots cell");
eq(/<input type="hidden" class="sheet-overflow-mirror" name="attr_safehouse_slots_over" value="0"\/>\s*<div class="flex-cell ls-slots sheet-overflow-sensitive-cell">/.test(html), true,
	"O3 each safehouse's flag sits directly before its Slots cell");
eq(/input\.sheet-overflow-mirror\[value="1"\] ~ \.flex-cell\.sheet-overflow-sensitive-cell \{\s*background-color: var\(--cs_input_bg\);\s*background-image: linear-gradient\(var\(--cs_budget_over_bg\), var\(--cs_budget_over_bg\)\);/.test(css), true,
	"O3 the cell form lays the light red over the input colour, so a read-only cell shows it as strongly as a field");
eq(/(?:^|\})\s*[^{}]*\.sheet-overflow-sensitive-cell\s*\{/.test(css.replace(/[^{}]*~ \.flex-cell\.sheet-overflow-sensitive-cell \{[^}]*\}/, "")), false, "O3 the cell has no base colour of its own");

if (fails.length) { say("FAIL (" + fails.length + ")\n  - " + fails.join("\n  - ")); process.exit(1); }
say("PASS — the residence and each safehouse warn when their Features and Amenities take more slots than they have, refreshed on open");
