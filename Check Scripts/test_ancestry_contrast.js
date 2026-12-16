#!/usr/bin/env node
/* Ancestry tab colors. Two checks on the stylesheet:
 *   C1  every comment closer has an opener. A comment that lost its "/" swallowed the whole Alteri header rule from 2026-03-17 to 2026-12-15.
 *   C2  every Ancestry tab rule that sets both a text color and a background from the --as_* palette has 4.5:1 contrast,
 *       against both stops when the background is a gradient. The bare `~ .sheet-section` rule is skipped: its text color
 *       is overridden on everything rendered inside it.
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
const lum = (h) => { const f = (i) => { const c = parseInt(h.substr(i, 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(1) + 0.7152 * f(3) + 0.0722 * f(5); };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => m - n); return (y + 0.05) / (x + 0.05); };
let checked = 0;
for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
	const sel = m[1].trim(), body = m[2];
	if (!/attr_showracials"\]\[value="\w+"\] ~ \.sheet-(section|racial)/.test(sel) || /~ \.sheet-section$/.test(sel)) continue;
	const fg = body.match(/(?:^|[;\s])color:\s*var\(--(as_\w+)\)/);
	if (!fg) continue;
	const grad = body.match(/linear-gradient\(([^;]*)\)\s*;/);
	const bgs = grad ? [...grad[1].matchAll(/--(as_\w+)/g)].map((x) => x[1]) : [...body.matchAll(/background-color:\s*var\(--(as_\w+)\)/g)].map((x) => x[1]).slice(-1);
	for (const bg of bgs) {
		/* a later rule with the same last selector replaces this background */
		const last = sel.split(",").pop().trim();
		if ([...last.matchAll(/\.(sheet-[\w-]+)/g)].some((c) => !html.includes(c[1]))) continue; /* rule for markup that no longer exists */
		const later = [...css.slice(m.index + m[0].length).matchAll(/([^{}]+)\{([^{}]*)\}/g)].some((n) => n[1].split(",").map((s) => s.trim()).includes(last) && /background-color:/.test(n[2]));
		if (later) continue;
		checked++;
		const r = ratio(vars[fg[1]], vars[bg]);
		if (r < 4.5) fails.push(`C2 ${r.toFixed(2)}:1  --${fg[1]} on --${bg}  ${last}`);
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
for (const k of ["death_save", "rest"]) if (!html.includes(`<h4 class="sheet-tracker-stim-header" data-i18n="${k}-u">`)) fails.push(`C5 the ${k} heading does not use the Tracker header class`);
for (const r of ["khadra", "kitsu"]) { const x = ratio(vars[`as_${r}_txt_color_light`], vars[`as_${r}_bg_color`]); if (x < 4.5) fails.push(`C5 ${r} light text on its theme background is ${x.toFixed(2)}:1`); }
if (checked < 30) fails.push(`C2 only ${checked} pairs found; the selectors this test reads have changed`);
if (fails.length) { console.log(`FAIL — ${fails.length}:`); fails.forEach((f) => console.log("   " + f)); process.exit(1); }
console.log(`PASS — ${checked} Ancestry tab color pairs at 4.5:1 or better, no unopened comment closers`);
