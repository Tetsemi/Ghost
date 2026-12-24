#!/usr/bin/env node
/* Ancestry tab colors. Two checks on the stylesheet:
 *   C1  every comment closer has an opener. A comment that lost its "/" swallowed the whole Alteri header rule from 2026-03-17 to 2026-12-15.
 *   C2  for each ancestry, the palette colors assigned to the Ancestry tab roles (--at_*) give 4.5:1 for header text on
 *       both gradient stops, row text and the prereq toggle. The section and tier body text roles are not checked: no text
 *       renders directly on those backgrounds, since every trait and talent row paints its own.
 *   C3  each ancestry's theme variable block also applies to the Ancestry tab, so fields, buttons and borders there keep
 *       the ancestry colors whatever the sheet theme is.
 *   C4  the Tracker's Health and Strain meter labels carry their own background, with 4.5:1 text on it. As red and blue
 *       text on the theme background they failed in all eleven looks.
 *   C5  the Death Save and Rest headings use the Tracker header class, and the Khadra and Kitsu theme backgrounds give
 *       their light text 4.5:1.
 * Usage: node test_ancestry_contrast.js ghost_of_arcadia.html [ghost_of_arcadia.css]
 */
const fs = require("fs");
const p = process.argv[2] || "ghost_of_arcadia.html";
const raw = fs.readFileSync(process.argv[3] || p.replace(/\.html$/, ".css"), "utf8");
const html = fs.readFileSync(p, "utf8");
const css = raw.replace(/\/\*[\s\S]*?\*\//g, "");
const fails = [];
if (css.includes("*/")) css.split("*/").slice(0, -1).forEach((s) => fails.push("C1 comment closer with no opener after: " + s.trim().slice(-120)));
const vars = {};
for (const m of css.matchAll(/--(as_\w+):\s*(#[0-9a-fA-F]{6})/g)) vars[m[1]] = m[2];
const alias = Object.fromEntries([...css.matchAll(/--(as_\w+):\s*var\(--(as_\w+)\)/g)].map((m) => [m[1], m[2]]));
for (const k of Object.keys(alias)) { let t = alias[k]; while (alias[t]) t = alias[t]; if (vars[t]) vars[k] = vars[t]; }
const lum = (h) => { const f = (i) => { const c = parseInt(h.substr(i, 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(1) + 0.7152 * f(3) + 0.0722 * f(5); };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => m - n); return (y + 0.05) / (x + 0.05); };
let checked = 0;
const PAIRS = [["head_text", "head_start"], ["head_text", "head_end"], ["row_text", "row_bg"], ["body_text", "toggle_bg"]];
for (const r of "alteri draevi feran human khadra kitsu lyranni veyra".split(" ")) {
	const block = css.match(new RegExp(`input\\[name="attr_showracials"\\]\\[value="${r}"\\] ~ \\* \\{([^{}]*--at_[^{}]*)\\}`));
	if (!block) { fails.push(`C2 ${r} has no Ancestry tab color roles`); continue; }
	const role = Object.fromEntries([...block[1].matchAll(/--at_(\w+):\s*var\(--(as_\w+)\)/g)].map((x) => [x[1], x[2]]));
	for (const [fg, bg] of PAIRS) {
		if (!vars[role[fg]] || !vars[role[bg]]) { fails.push(`C2 ${r}: --at_${fg} or --at_${bg} does not resolve to a palette color`); continue; }
		checked++;
		const c = ratio(vars[role[fg]], vars[role[bg]]);
		if (c < 4.5) fails.push(`C2 ${c.toFixed(2)}:1  ${r} --at_${fg} (--${role[fg]}) on --at_${bg} (--${role[bg]})`);
	}
}
for (const r of "alteri draevi feran human khadra kitsu lyranni veyra".split(" ")) {
	const block = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].find((b) => b[1].includes(`theme-controller[value="${r}"] ~ *`) && b[2].includes("--cs_input_bg"));
	if (!block || !block[1].includes(`.sheet-tab-content.sheet-ancestry input[name="attr_showracials"][value="${r}"] ~ *`)) fails.push(`C3 the ${r} theme variables do not apply to the Ancestry tab`);
}
const rootVar = (n) => (css.match(new RegExp(`--${n}:\\s*(#[0-9a-fA-F]{6})`)) || [])[1];
for (const [meter, v] of [["health", "cs_health_danger_color"], ["strain", "cs_strain_color"]]) {
	const rule = new RegExp(`\\.sheet-${meter}-meter \\.sheet-tracker-label \\{\\s*background-color:\\s*var\\(--${v}\\);\\s*\\}`);
	if (!rule.test(css)) { fails.push(`C4 the ${meter} meter label does not take --${v} as its background`); continue; }
	const r = ratio(rootVar("cs_meter_label_text"), rootVar(v));
	if (!(r >= 4.5)) fails.push(`C4 ${meter} meter label text is ${r.toFixed(2)}:1`);
}
/* The Rest heading carries its help in the themed bubble since 2026-12-22 (design reuse review D1), so its text is a span inside the h4. */
for (const k of ["death_save", "rest"]) if (!html.includes(`<h4 class="sheet-tracker-stim-header" data-i18n="${k}-u">`) && !new RegExp(`<h4 class="sheet-tracker-stim-header">\\s*<div class="sheet-skill-tooltip has-notes">\\s*<span class="skill-label" data-i18n="${k}-u">`).test(html)) fails.push(`C5 the ${k} heading does not use the Tracker header class`);
for (const r of ["khadra", "kitsu"]) { const x = ratio(vars[`as_${r}_txt_color_light`], vars[`as_${r}_bg_color`]); if (x < 4.5) fails.push(`C5 ${r} light text on its theme background is ${x.toFixed(2)}:1`); }
if (checked !== 32) fails.push(`C2 checked ${checked} pairs, expected 32`);
if (fails.length) { console.log(`FAIL — ${fails.length}:`); fails.forEach((f) => console.log("   " + f)); process.exit(1); }
console.log(`PASS — ${checked} Ancestry tab color pairs at 4.5:1 or better, no unopened comment closers`);
