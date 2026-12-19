#!/usr/bin/env node
/* test_roll_template_contrast.js — result cells in the live chat cards are readable and look alike (Todo 28).
 *
 *   C1  in every live card that has the six result cells (Critical, Extreme, Hard, Success, Fail, Fumble) the cell text against its cell
 *       background is at least 4.5:1 (WCAG AA for normal text; the cards use 13px text).
 *   C2  all six result cells of one card have the same font weight (they were bold for three and regular for three in some cards).
 *   C3  the Minion defence value cell (text on its own cell background) is at least 4.5:1: it was white on light gray, 1.15:1.
 *   C4  the highlighted Result row works: no selector spells tr.template_row_background without the sheet- prefix (that matched
 *       nothing), each live card that uses the row styles tr.sheet-template_row_background, and its Result label text against
 *       the row background is at least 4.5:1 (black on the purple accent was 2.46:1). Todo 28.
 *
 * It resolves the --rt_ roles through the palette, so a color change that breaks a pair fails here. Static: each rule is applied in
 * source order to the cell it names (same specificity inside a card), so it does not replace the Chrome measurement
 * (Check Scripts/measure_* style), but needs no browser.
 *
 * Usage: node test_roll_template_contrast.js ghost_of_arcadia.html ghost_of_arcadia.css
 */
const fs = require("fs");
const html = fs.readFileSync(process.argv[2], "utf8").replace(/\r/g, "");
const css = fs.readFileSync(process.argv[3], "utf8").replace(/\r/g, "").replace(/\/\*[\s\S]*?\*\//g, "");
const fails = [];
const LIVE = ["coc-1", "coc-vehicleattack", "coc-attack-1-impale", "coc-attack-1-noimpale"];
const CELLS = ["critical", "extreme", "hard", "success", "fail", "fumble"];
for (const t of [...LIVE, "coc-miniondef"]) if (!html.includes(`<rolltemplate class="sheet-rolltemplate-${t}">`)) fails.push(`the live card ${t} is not in the html; update the list in this test`);
const NAMED = { black: "#000000", white: "#ffffff", crimson: "#dc143c", darkgreen: "#006400", green: "#008000", lime: "#00ff00", lightgreen: "#90ee90", lightblue: "#add8e6", red: "#ff0000" };
const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ sels: m[1].split(",").map((x) => x.trim().split("\n").pop().trim()), decls: [...m[2].matchAll(/(?:^|;)\s*([\w-]+)\s*:\s*([^;]+)/g)].map((d) => [d[1], d[2].trim()]) }));
const vars = {};
for (const r of rules) if (r.sels.some((s) => /^\.sheet-rolltemplate-coc-1$/.test(s))) for (const [k, v] of r.decls) if (k.startsWith("--rt_")) vars[k] = v;
const resolve = (v, depth = 0) => { v = v.trim(); const m = v.match(/^var\((--[\w-]+)\)$/); if (m) return depth > 5 || !vars[m[1]] ? null : resolve(vars[m[1]], depth + 1); return v; };
const rgb = (c) => { c = (NAMED[c.toLowerCase()] || c).toLowerCase(); const m = c.match(/^#([0-9a-f]{6})$/); if (!m) return null; const n = parseInt(m[1], 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const cell = (root, sel) => {
	const want = `.sheet-rolltemplate-${root} ${sel}`, st = {};
	for (const r of rules) if (r.sels.includes(want)) for (const [k, v] of r.decls) st[k] = v;
	return st;
};
const surface = resolve(vars["--rt_surface"] || "white");
for (const root of LIVE) {
	const weights = {};
	for (const k of CELLS) {
		const st = cell(root, `td.sheet-template_value_${k}`);
		const fg = rgb(resolve(st["color"] || vars["--rt_text"] || "black") || "");
		const bg = rgb(resolve(st["background-color"] || surface) || "");
		if (!fg || !bg) { fails.push(`C1 ${root} ${k}: color or background did not resolve (${st["color"]}, ${st["background-color"]})`); continue; }
		const r = ratio(fg, bg);
		if (r < 4.5) fails.push(`C1 ${root} ${k}: ${r.toFixed(2)}:1 (text ${resolve(st["color"] || "black")} on ${resolve(st["background-color"] || surface)})`);
		weights[k] = st["font-weight"] === "bold" || st["font-weight"] === "700" ? "bold" : (st["font-weight"] || "normal");
	}
	// the grouped rules set weight for a whole selector list; the loop above sees them through r.sels.includes, so the weights are real
	if (new Set(Object.values(weights)).size > 1) fails.push(`C2 ${root}: result cell weights differ: ${JSON.stringify(weights)}`);
}
{
	const st = cell("coc-miniondef", "td.sheet-template_value");
	const fg = rgb(resolve(st["color"] || "black") || ""), bg = rgb(resolve(st["background-color"] || surface) || "");
	if (!fg || !bg) fails.push("C3 coc-miniondef td.sheet-template_value: color or background did not resolve");
	else if (ratio(fg, bg) < 4.5) fails.push(`C3 coc-miniondef value cell: ${ratio(fg, bg).toFixed(2)}:1`);
}
if (/tr\.template_row_background/.test(css)) fails.push("C4 a selector uses tr.template_row_background without the sheet- prefix; Roll20 prefixes the class, so it matches nothing");
for (const root of LIVE) {
	const section = html.split(`<rolltemplate class="sheet-rolltemplate-${root}">`)[1].split("</rolltemplate>")[0];
	if (!section.includes('class="template_row_background"')) { fails.push(`C4 ${root}: no Result row uses template_row_background; update the list in this test`); continue; }
	const row = cell(root, "tr.sheet-template_row_background");
	const lab = cell(root, "tr.sheet-template_row_background td.sheet-template_label");
	const bg = rgb(resolve(row["background-color"] || "") || ""), fg = rgb(resolve(lab["color"] || vars["--rt_text"] || "black") || "");
	if (!bg) { fails.push(`C4 ${root}: the highlighted Result row has no background rule`); continue; }
	if (!fg) { fails.push(`C4 ${root}: the Result label color did not resolve`); continue; }
	if (ratio(fg, bg) < 4.5) fails.push(`C4 ${root}: Result label ${ratio(fg, bg).toFixed(2)}:1 on the highlighted row`);
}
if (fails.length) { console.log(`FAIL — ${fails.length}:`); fails.forEach((f) => console.log("   " + f)); process.exit(1); }
console.log("PASS — result cells: contrast at least 4.5:1, one weight per card, Minion defence value readable, highlighted Result row styled with a readable label");
