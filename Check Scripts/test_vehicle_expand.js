#!/usr/bin/env node
/* The stat panel on preset vehicle rows can be opened. It could not from 2026-04-09 to 2026-12-16: the open rule targeted
 * .repeating_vehiclegear, which Roll20 leaves on the hidden fieldset, and the checkbox was display:none with no label.
 *   V1  the checkbox precedes both the row and the stat panel, which its ~ rules need, and is not a sheet-top-collapse.
 *   V2  the open rule and the arrow swap target the rendered repcontainer.
 *   V3  the arrow cell is in the preset row, and both headers and both rows carry the same extra column.
 * Usage: node test_vehicle_expand.js ghost_of_arcadia.html [ghost_of_arcadia.css]
 */
const fs = require("fs");
const p = process.argv[2] || "ghost_of_arcadia.html";
const html = fs.readFileSync(p, "utf8");
const css = fs.readFileSync(process.argv[3] || p.replace(/\.html$/, ".css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const fails = [];
const a = html.indexOf('<fieldset class="repeating_vehiclegear">');
const row = html.slice(a, html.indexOf("</fieldset>", a));
const box = row.match(/<input type="checkbox" class="([^"]*)" name="attr_vehicle_expand"[^>]*>|<input type="checkbox" class="([^"]*)"\s+name="attr_vehicle_expand"[^>]*>/);
if (!box) fails.push("V1 no attr_vehicle_expand checkbox in the preset row");
else {
	if ((box[1] || box[2]).includes("sheet-top-collapse")) fails.push("V1 the checkbox has sheet-top-collapse, which hides it");
	if (!(box.index < row.indexOf('<div class="flex-row">') && box.index < row.indexOf('<div class="sheet-vehicle-statpanel">'))) fails.push("V1 the checkbox does not precede the row and the stat panel");
}
const P = '.repcontainer[data-groupname="repeating_vehiclegear"] input[type="checkbox"].sheet-vehicle-expand:checked ~ ';
if (!css.includes(P + ".sheet-vehicle-statpanel")) fails.push("V2 the open rule does not target the rendered repcontainer");
if (!css.includes(P + ".flex-row .vehicle-expand-cell span::before")) fails.push("V2 the arrow swap does not target the rendered repcontainer");
if (!row.includes('<div class="flex-cell vehicle-expand-cell"><span></span></div>')) fails.push("V3 the preset row has no arrow cell");
const n = (html.match(/class="flex-cell vehicle-expand-cell"/g) || []).length;
if (n !== 4) fails.push(`V3 found ${n} vehicle-expand-cell columns, expected 4 (two headers, two rows)`);
if (fails.length) { console.log(`FAIL — ${fails.length}:`); fails.forEach((f) => console.log("   " + f)); process.exit(1); }
console.log("PASS — vehicle stat panel toggle");
