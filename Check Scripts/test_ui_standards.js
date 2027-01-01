#!/usr/bin/env node
/* test_ui_standards.js — UI elements held to the sheet's standard sizes and placements (Todo 195, 2027-01-01; item 196 is the wider review).
 *
 *   C  checkbox  the Cybertech checkboxes (the mod rows' E boxes, the Tech/Cyber Show Mod boxes) are the sheet's 13px box, with margins that
 *                keep their 24px column, and the rule sets them after, and more specifically than, the 24px column rules
 *   B  bubble    a bubble in a row's last cell opens from the cell's right edge (the vehicle weapon Traits cell, Todo 194)
 *
 * Static: it reads the CSS text. measure_tooltip_bubbles.js and the checkbox render of Todo 195 check the drawn sizes in Chrome, outside
 * the gate.
 *
 * Usage: node test_ui_standards.js ghost_of_arcadia.html
 */
const fs = require("fs");
const nodePath = require("path");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const css = fs.readFileSync(nodePath.join(nodePath.dirname(htmlPath), "ghost_of_arcadia.css"), "utf8").replace(/\r/g, "").replace(/\/\*[\s\S]*?\*\//g, "");
const fails = [];
const check = (name, ok, detail) => { if (!ok) fails.push(`${name}${detail ? ` — ${detail}` : ""}`); };
const rule = (sel) => { const i = css.indexOf(sel); if (i < 0) return null; const a = css.indexOf("{", i), b = css.indexOf("}", a); return { at: i, body: css.slice(a + 1, b) }; };

/* ── C. checkboxes ── */
const box = rule(".sheet-cybertech input.cw-mod-toggle,\n.ui-dialog .tab-content .charsheet .sheet-cybertech input.ct-mod-checkbox {");
check("C1 the Cybertech checkbox rule", !!box);
if (box) {
	for (const d of [ "flex: 0 0 13px;", "height: 13px;", "width: 13px;", "margin: 0 5.5px;" ]) check(`C2 it sets ${d}`, box.body.includes(d));
	const col = css.indexOf(".sheet-cybertech .cw-mod-toggle       { flex: 0 0 24px;");
	const ctcol = css.indexOf(".sheet-cybertech .ct-mod-checkbox { flex: 0 0 24px; }");
	check("C3 the 24px columns stay", col > 0 && ctcol > 0);
}
check("C4 no other Cybertech checkbox size", !/\.sheet-cybertech input\.ct-mod-checkbox \{\s*height: 14px;/.test(css));

/* ── B. bubbles ── */
const vw = rule(".vweapon-traits .sheet-tooltip-bubble {");
check("B1 the vehicle weapon bubble opens from the right edge", vw && /left: auto;/.test(vw.body) && /right: 0;/.test(vw.body));

if (fails.length) { console.log(`FAIL - ${fails.length}:`); fails.forEach((f) => console.log(`   ${f}`)); process.exit(1); }
console.log("PASS — UI standards: the Cybertech checkboxes at the 13px box in their 24px column, the vehicle weapon bubble on the sheet");
