#!/usr/bin/env node
/* Build and Damage Bonus from STR + SIZ (Todo 95). Runs the worker's own band code, cut from the sheet.
 *   B1  every printed band of Volume I Revision 1.2 (Build and Damage Bonus table), at both edges
 *   B2  above 444 each further 80 points adds Build +1 and Damage Bonus +1d6 (445–524 is +6 / 5d6), so 525 and beyond have a value;
 *       until 2026-12-27 the bands stopped at 524 and a larger total wrote nothing
 *   B3  every Damage Bonus the code can write up to STR + SIZ 924 is an option of the Damage Bonus select, which lists up to +10d6
 * Usage: node test_build_bands.js ghost_of_arcadia.html */
const fs = require("fs");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const html = fs.readFileSync(htmlPath, "utf8").replace(/\r/g, "");
const fails = [];
const eq = (g, w, what) => { if (JSON.stringify(g) !== JSON.stringify(w)) fails.push(`${what}: got ${JSON.stringify(g)} want ${JSON.stringify(w)}`); };

const code = (html.match(/\/\/ Damage Bonus and Build\n([\s\S]*?)\n\t+update\.mdr_dex_crit_threshold/) || [])[1];
if (!code) { console.log("FAIL — the Damage Bonus and Build code was not found"); process.exit(1); }
const band = (tot) => { const update = {}; new Function("istr", "isiz", "update", code)(tot, 0, update); return [update.build, update.damage_bonus]; };

/* ── B1 ── */
const printed = [[2, 64, "-2", "-2"], [65, 84, "-1", "-1"], [85, 124, "0", "0"], [125, 164, "+1", "1d4"], [165, 204, "+2", "1d6"],
	[205, 284, "+3", "2d6"], [285, 364, "+4", "3d6"], [365, 444, "+5", "4d6"], [445, 524, "+6", "5d6"]];
printed.forEach(([lo, hi, b, d]) => { eq(band(lo), [b, d], `B1 STR + SIZ ${lo}`); eq(band(hi), [b, d], `B1 STR + SIZ ${hi}`); });

/* ── B2 ── */
eq(band(525), ["+7", "6d6"], "B2 525 starts the next band");
eq(band(604), ["+7", "6d6"], "B2 604 ends it");
eq(band(605), ["+8", "7d6"], "B2 605 starts the one after");
eq(band(924), ["+11", "10d6"], "B2 924, the top of the +10d6 band");

/* ── B3 ── */
const sel = (html.match(/<select class="sheet-select-full" name="attr_damage_bonus">([\s\S]*?)<\/select>/) || [])[1] || "";
const opts = new Set([...sel.matchAll(/<option value="([^"]*)"/g)].map((m) => m[1]));
const missing = [];
for (let t = 2; t <= 924; t++) { const d = band(t)[1]; if (!opts.has(d)) missing.push(`${t}: ${d}`); }
eq(missing.slice(0, 5), [], "B3 every Damage Bonus up to STR + SIZ 924 is a select option");

if (fails.length) { console.log(`FAIL (${fails.length})`); fails.forEach((f) => console.log("  - " + f)); process.exit(1); }
console.log("PASS — Build and Damage Bonus: the printed bands, one more band per 80 points above 444, and a select option for each");
