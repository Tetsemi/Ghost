#!/usr/bin/env node
/* Theme variables and the :root / Theme Switcher sections of the stylesheet.
 *   T1  a :root variable built from a variable the themes change is declared again in the theme-scope block. var() resolves
 *       where it is declared, so without that the roll hover, tooltip border, disabled button and Background overlay kept
 *       the default theme's colors in all eleven looks. Also: the overlay's text is the color meant for the theme background.
 *   T2  each ancestry theme takes its separator color from its palette background. As a second copy of the hex, the Khadra
 *       and Kitsu separators kept the old color when those backgrounds were darkened.
 *   T3  every var() without a fallback names a variable the stylesheet defines. A misspelled or missing one drops the
 *       whole declaration with no error.
 *   T4  every variable defined is read somewhere; a theme block does not restate a value every theme shares; and the
 *       declarations in each theme block are alphabetical.
 *   T5  the Ancestry tab is painted through the --at_* roles: all eight ancestries assign the same set of roles, every role
 *       the rules read is assigned, and the painting rules skip the "cr" placeholder so no ancestry means sheet theme.
 *   T6  disabled select options (the headings in preset dropdowns) take the input text color, and that color has 4.5:1
 *       on the input background in all eleven themes.
 *   T7  unavailable option buttons take --cs_opacity_unavailable, at 0.65 or more (at 0.25 their labels were 1.5:1 to 2:1),
 *       and disabled field text has 4.5:1 on the disabled background in all eleven themes.
 *   T8  section header text has 4.5:1 on both ends of the header gradient in all eleven themes, both gradient rules use the
 *       header's own end color, and the Backstory labels do not override the header text color.
 *   T9  each ancestry theme's section headers and its Ancestry tab headers both take their colors from that ancestry's --as_<race>_head_* variables.
 *   T10 no rule outside the roll templates uses a direct color (hex, rgb, hsl); colors are defined as variables.
 * Usage: node test_theme_variables.js ghost_of_arcadia.html [ghost_of_arcadia.css]
 */
const fs = require("fs");
const p = process.argv[2] || "ghost_of_arcadia.html";
const css = fs.readFileSync(process.argv[3] || p.replace(/\.html$/, ".css"), "utf8").replace(/\r/g, "").replace(/\/\*[\s\S]*?\*\//g, "");
const fails = [];
const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ sel: m[1].trim(), body: m[2] }));
const decls = (b) => Object.fromEntries([...b.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
const root = decls(rules.find((r) => r.sel === ":root").body);
const themes = {};
for (const r of rules) {
	const m = r.sel.match(/theme-controller\[value="(\w+)"\] ~ \*/);
	if (m && r.body.includes("--cs_input_bg")) themes[m[1]] = decls(r.body);
}
if (Object.keys(themes).length !== 11) fails.push(`found ${Object.keys(themes).length} theme blocks, expected 11`);
/* T1 */
const scopeRule = rules.find((r) => /\.sheet-theme-controller ~ \*/.test(r.sel));
const scope = scopeRule ? decls(scopeRule.body) : {};
const themed = new Set(Object.values(themes).flatMap(Object.keys));
let derived = 0;
for (const [k, v] of Object.entries(root)) {
	if (![...v.matchAll(/var\((--[\w-]+)/g)].some((x) => themed.has(x[1]))) continue;
	if (!css.includes(`var(${k})`)) continue; /* nothing reads it */
	derived++;
	if (scope[k] === v) continue;
	if (Object.values(themes).every((t) => k in t)) continue;
	fails.push(`T1 ${k} is built from a theme variable but only resolves on :root`);
}
if (derived < 6) fails.push(`T1 only ${derived} derived variables found; the parser or :root has changed`);
if (!scopeRule || !scopeRule.sel.includes('.sheet-tab-content.sheet-ancestry input[name="attr_showracials"] ~ *')) fails.push("T1 the theme-scope block does not reach the Ancestry tab");
const overlay = rules.find((r) => /\.sheet-bg-locked-overlay$/.test(r.sel) && r.body.includes("--cs_overlay_bg"));
if (!overlay || !/(^|[;\s])color:\s*var\(--cs_txt_primary\)/.test(overlay.body)) fails.push("T1 the Background overlay text is not --cs_txt_primary");
/* T2 */
for (const r of "alteri draevi feran human khadra kitsu lyranni veyra".split(" ")) {
	const v = (themes[r] || {})["--cs_separator_bg"];
	if (v !== `var(--as_${r}_bg_color)`) fails.push(`T2 the ${r} separator is ${v}, expected var(--as_${r}_bg_color)`);
}
/* T3 */
const defined = new Set([...css.matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1]));
for (const m of css.matchAll(/var\(\s*(--[\w-]+)\s*\)/g)) if (!defined.has(m[1])) fails.push(`T3 ${m[1]} is used but never defined`);
/* T4 */
const html = fs.readFileSync(p, "utf8");
for (const v of defined) if (!css.includes(`var(${v})`) && !css.includes(`var(${v},`) && !html.includes(`var(${v}`)) fails.push(`T4 ${v} is defined but never used`);
for (const [t, d] of Object.entries(themes)) {
	for (const k of ["--cs_btn_danger_bg", "--cs_btn_roll_bg", "--cs_btn_roll_text", "--cs_state_bloodied_bg", "--cs_state_strained_bg"]) if (k in d) fails.push(`T4 the ${t} block restates ${k}`);
	const keys = Object.keys(d), want = [...keys].sort();
	const i = keys.findIndex((k, n) => k !== want[n]);
	if (i >= 0) fails.push(`T4 the ${t} block is not alphabetical at ${keys[i]}`);
}
/* T5 */
const roleSets = {};
for (const r of rules) {
	const m = r.sel.match(/input\[name="attr_showracials"\]\[value="(\w+)"\] ~ \*$/);
	if (m && r.body.includes("--at_")) roleSets[m[1]] = Object.keys(decls(r.body)).sort();
}
const read = [...new Set([...css.matchAll(/var\((--at_\w+)\)/g)].map((m) => m[1]))].sort();
if (read.length !== 11) fails.push(`T5 the rules read ${read.length} roles, expected 11`);
for (const a of "alteri draevi feran human khadra kitsu lyranni veyra".split(" ")) if (String(roleSets[a]) !== String(read)) fails.push(`T5 ${a} does not assign exactly the roles the rules read`);
for (const r of rules) if (/var\(--at_/.test(r.body) && !r.sel.split(",").every((q) => q.includes('[value]:not([value=""]):not([value="cr"])'))) fails.push("T5 a rule reads --at_ roles without excluding the placeholder: " + r.sel.slice(0, 120));
/* T6 */
const opt = rules.find((r) => /select option\[disabled\]$/.test(r.sel));
if (!opt || !/(^|[;\s])color:\s*var\(--cs_input_text\)/.test(opt.body)) fails.push("T6 disabled select options do not take --cs_input_text");
const lum = (h) => { h = h.slice(1); if (h.length === 3) h = [...h].map((c) => c + c).join(""); const f = (i) => { const c = parseInt(h.substr(i, 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(0) + 0.7152 * f(2) + 0.0722 * f(4); };
for (const [t, d] of Object.entries(themes)) {
	const res = (v) => { while (v && v.startsWith("var(")) { const k = v.match(/var\((--[\w-]+)/)[1]; v = d[k] || root[k]; } return v; };
	const [a, b] = ["--cs_input_text", "--cs_input_bg"].map((k) => lum(res(d[k] || root[k]))).sort((m, n) => m - n);
	const c = (b + 0.05) / (a + 0.05);
	if (!(c >= 4.5)) fails.push(`T6 ${t}: dropdown heading text is ${c.toFixed(2)}:1 on the input background`);
}
/* T7 */
if (!(parseFloat(root["--cs_opacity_unavailable"]) >= 0.65)) fails.push("T7 --cs_opacity_unavailable is missing or below 0.65");
for (const r of rules) if (/not-allowed/.test(r.body) && /opacity:\s*0?\.25\b/.test(r.body)) fails.push("T7 an unavailable button rule hardcodes 0.25: " + r.sel.slice(0, 120));
for (const [t, d] of Object.entries(themes)) {
	const [a, b] = ["--cs_disabled_text", "--cs_disabled_bg"].map((k) => lum(d[k] || root[k])).sort((m, n) => m - n);
	const c = (b + 0.05) / (a + 0.05);
	if (!(c >= 4.5)) fails.push(`T7 ${t}: disabled field text is ${c.toFixed(2)}:1`);
}
/* T8 */
if ((css.match(/linear-gradient\(var\(--cs_section_head_bg_color\), var\(--cs_section_head_end_color\)\)/g) || []).length !== 2) fails.push("T8 the two header gradients do not end on --cs_section_head_end_color");
for (const [t, d] of Object.entries(themes)) {
	const res = (k) => { let v = d[k] || root[k]; while (v && v.startsWith("var(")) { const n = v.match(/var\((--[\w-]+)/)[1]; v = d[n] || root[n]; } return v; };
	const tx = res("--cs_section_head_txt");
	for (const k of ["--cs_section_head_bg_color", "--cs_section_head_end_color"]) {
		if (!res(k)) { fails.push(`T8 ${t} has no ${k}`); continue; }
		const [a, b] = [lum(tx), lum(res(k))].sort((m, n) => m - n), c = (b + 0.05) / (a + 0.05);
		if (!(c >= 4.5)) fails.push(`T8 ${t}: header text is ${c.toFixed(2)}:1 on ${k}`);
	}
}
const bl = rules.find((r) => /\.sheet-backstory-label$/.test(r.sel));
if (bl && /(^|[;\s])color:/.test(bl.body)) fails.push("T8 .sheet-backstory-label overrides the header text color");
/* T9 */
for (const r of ["alteri", "draevi", "feran", "human", "khadra", "kitsu", "lyranni", "veyra"]) {
	const v = (k) => `var(--as_${r}_head_${k}_color)`;
	const at = css.match(new RegExp(`--at_head_end:\\s*([^;]+);\\s*--at_head_start:\\s*(var\\(--as_${r}_[^;]+);\\s*--at_head_text:\\s*([^;]+);`));
	if (!at || at[1].trim() !== v("end") || at[2].trim() !== v("start") || at[3].trim() !== v("text")) fails.push(`T9 ${r}: the Ancestry tab headers do not use --as_${r}_head_*`);
	for (const [k, n] of [["--cs_section_head_bg_color", "start"], ["--cs_section_head_end_color", "end"], ["--cs_section_head_txt", "text"]]) {
		const got = ((themes[r] || {})[k] || "").trim();
		if (got !== v(n)) fails.push(`T9 ${r}: ${k} is ${got}, expected ${v(n)}`);
	}
}
/* T10 */
for (const m of css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
	if (/rolltemplate/.test(m[1])) continue;
	for (const d of m[2].matchAll(/(?:^|;)\s*([\w-]+)\s*:\s*([^;]+)/g)) {
		if (d[1].startsWith("--")) continue;
		const hit = d[2].replace(/url\([^)]*\)/g, "").match(/#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?)\(/);
		if (hit) fails.push(`T10 direct color in "${d[1]}: ${d[2].trim()}" on ${m[1].trim().split("\n").pop().trim()}`);
	}
}
/* END */
if (fails.length) { console.log(`FAIL — ${fails.length}:`); fails.forEach((f) => console.log("   " + f)); process.exit(1); }
console.log("PASS — theme variables");
