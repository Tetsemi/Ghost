#!/usr/bin/env node
/* Ancestry tab colors. Two checks on the stylesheet:
 *   C1  every comment closer has an opener. A comment that lost its "/" swallowed the whole Alteri header rule from 2026-03-17 to 2026-12-15.
 *   C2  for each ancestry, the palette colors assigned to the Ancestry tab roles (--at_*) give 4.5:1 for header text on
 *       both gradient stops, row text, row text on a chosen talent's row (--at_row_chosen_bg, Todo 148) and the prereq toggle,
 *       and 3:1 for the toolbar ticks, the body text colour on the body background (a control; Khadra's was 2.93:1 until
 *       2026-12-28). The section text role is not checked: no text renders directly on that background, since every trait and
 *       talent row paints its own.
 *   C3  each ancestry's theme variable block also applies to the Ancestry tab, so fields, buttons and borders there keep
 *       the ancestry colors whatever the sheet theme is.
 *   C4  the Tracker's Health and Strain meter labels carry their own background, with 4.5:1 text on it. As red and blue
 *       text on the theme background they failed in all eleven looks.
 *   C5  the Death Save and Rest headings use the Tracker header class, and the Khadra and Kitsu theme backgrounds give
 *       their light text 4.5:1.
 *   C6  the talent states (Todo 148, ruled by Kameron 2026-12-28): on the Ancestry and Career tabs an available talent is not
 *       dimmed (no rule takes --cs_opacity_dim for an enabled talent's label or description, and the Career tab's label,
 *       description and prereq carry no opacity of their own, while the Ancestry tab sets its three to 1); a chosen talent's row
 *       takes the chosen colour through :has(), and nothing else: no bar or shadow (Kameron, 2026-12-28); each career type sets
 *       --ct_row_chosen_bg to its Accent - Complimentary, which gives its light text 4.5:1. A talent that cannot be taken keeps
 *       its dim: WCAG exempts an inactive control.
 *   C7  the Perks and Flaws rows take the same states (Todo 161, 2026-12-28): the tab sets the label and description to full
 *       strength, a row whose _lockflag is 1 and box unticked keeps --cs_opacity_locked on its label, flavor and description, and a
 *       chosen Perk or Flaw row takes --cs_perk_row_chosen_bg or --cs_flaw_row_chosen_bg and nothing else; the dark text gives
 *       4.5:1 on both chosen colours.
 *   C8  every chosen row differs from its unchosen row by at least 1.35:1 (Todo 162, ruled by Kameron 2026-12-28), so the highlight
 *       stays visible: the eight ancestry palettes, the three career types and the Perk and Flaw rows. Toward white the light rows
 *       reached only 1.10:1; 15% toward black gives 1.37 to 1.41.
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
const PAIRS = [["head_text", "head_start", 4.5], ["head_text", "head_end", 4.5], ["row_text", "row_bg", 4.5], ["row_text", "row_chosen_bg", 4.5], ["body_text", "toggle_bg", 4.5], ["body_text", "body_bg", 3]];
for (const r of "alteri draevi feran human khadra kitsu lyranni veyra".split(" ")) {
	const block = css.match(new RegExp(`input\\[name="attr_showracials"\\]\\[value="${r}"\\] ~ \\* \\{([^{}]*--at_[^{}]*)\\}`));
	if (!block) { fails.push(`C2 ${r} has no Ancestry tab color roles`); continue; }
	const role = Object.fromEntries([...block[1].matchAll(/--at_(\w+):\s*var\(--(as_\w+)\)/g)].map((x) => [x[1], x[2]]));
	for (const [fg, bg, floor] of PAIRS) {
		if (!vars[role[fg]] || !vars[role[bg]]) { fails.push(`C2 ${r}: --at_${fg} or --at_${bg} does not resolve to a palette color`); continue; }
		checked++;
		const c = ratio(vars[role[fg]], vars[role[bg]]);
		if (c < floor) fails.push(`C2 ${c.toFixed(2)}:1  ${r} --at_${fg} (--${role[fg]}) on --at_${bg} (--${role[bg]}), below ${floor}:1`);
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
if (checked !== 48) fails.push(`C2 checked ${checked} pairs, expected 48`);
/* ── C6 ── */
const rulesC = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ sel: m[1].trim(), body: m[2] }));
for (const r of rulesC) {
	const dims = /opacity:\s*var\(--cs_opacity_dim\)/.test(r.body);
	if (dims && r.sel.split(",").some((q) => /_enabled"\]\[value="1"\]/.test(q) && /(talent-label|talent-description)\s*$/.test(q.trim()))) fails.push(`C6 an available talent is dimmed: ${r.sel.split(",")[0].trim().slice(-110)}`);
	if (/^\.ui-dialog \.tab-content \.charsheet \.sheet-career-talent-(label|description|prereq)$/.test(r.sel) && /opacity/.test(r.body)) fails.push(`C6 ${r.sel.split(" ").pop()} carries an opacity of its own`);
}
const full = rulesC.find((r) => r.sel.split(",").map((q) => q.trim()).join("|") === [".sheet-talent-label", ".sheet-talent-description", ".sheet-talent-prereq"].map((k) => ".ui-dialog .tab-content .charsheet .sheet-ancestry-talents " + k).join("|"));
if (!full || !/opacity:\s*1;/.test(full.body)) fails.push("C6 the Ancestry tab does not set its talent label, description and prereq to full strength");
const ancChosen = rulesC.find((r) => r.sel.includes(".sheet-talent-row:has(> input.sheet-talent-checkbox:checked)") && !r.sel.includes("> .sheet-talent-label") && /background-color:\s*var\(--at_row_chosen_bg\)/.test(r.body));
if (!ancChosen || ancChosen.sel.split(",").length !== 8) fails.push("C6 the Ancestry tab's chosen row rule is missing, or does not cover all eight row containers");
const carChosen = rulesC.find((r) => r.sel === ".ui-dialog .tab-content .charsheet .sheet-career-talent-row:has(> input.sheet-career-talent-checkbox:checked)");
if (!carChosen || !/background-color:\s*var\(--ct_row_chosen_bg\)/.test(carChosen.body)) fails.push("C6 the Career tab's chosen row rule is missing or does not use --ct_row_chosen_bg");
for (const t of ["arcane", "core", "specialist"]) {
	const tier = rulesC.find((r) => new RegExp(`background-color:\\s*var\\(--ct_${t}_bg_color\\)`).test(r.body) && /sheet-career-talent-tier$/.test(r.sel.split(",")[0].trim()));
	if (!tier || !tier.body.includes(`--ct_row_chosen_bg:     var(--ct_${t}_ac_color);`)) { fails.push(`C6 the ${t} career tier does not set its chosen row colour`); continue; }
	const x = ratio(rootVar(`ct_${t}_txt_color_light`), rootVar(`ct_${t}_ac_color`));
	if (!(x >= 4.5)) fails.push(`C6 ${t} light text on its chosen row is ${x.toFixed(2)}:1`);
}
/* C6 and C7: a chosen row sets its background and nothing else. Kameron ruled on 2026-12-28 that the background and the ticked box mark a
   chosen row, with no bar or shadow: the bar added in item 148 was not an existing design. */
for (const r of rulesC) if (r.sel.includes("-row:has(> input.sheet-") && r.body.replace(/background-color:[^;]*;/, "").trim()) fails.push(`C6 a chosen row rule sets more than its background: ${r.sel.split(",")[0].trim().slice(-90)}`);
/* ── C7 ── */
const pfFull = rulesC.find((r) => r.sel.split(",").map((q) => q.trim()).join("|") === [".sheet-talent-label", ".sheet-talent-description"].map((k) => ".ui-dialog .tab-content .charsheet .sheet-perks-flaws " + k).join("|"));
if (!pfFull || !/opacity:\s*1;/.test(pfFull.body)) fails.push("C7 the Perks and Flaws tab does not set its label and description to full strength");
const pfLock = rulesC.find((r) => r.sel.includes('.sheet-perks-flaws input[name$="_lockflag"][value="1"] ~ input[type="checkbox"].sheet-talent-checkbox:not(:checked) ~ .sheet-talent-label') && /opacity:\s*var\(--cs_opacity_locked\)/.test(r.body));
if (!pfLock || pfLock.sel.split(",").length !== 3) fails.push("C7 a Perk or Flaw that cannot be taken is not kept dim on its label, flavor and description");
for (const k of ["perk", "flaw"]) {
	const r = rulesC.find((x) => x.sel === `.ui-dialog .tab-content .charsheet .sheet-${k}s .sheet-talent-row:has(> input.sheet-talent-checkbox:checked)`);
	if (!r || !r.body.includes(`background-color: var(--cs_${k}_row_chosen_bg);`)) { fails.push(`C7 the chosen ${k} row rule is missing or does not use its chosen colour`); continue; }
	const x = ratio(rootVar(`cs_${k}_txt_dark`), rootVar(`cs_${k}_row_chosen_bg`));
	if (!(x >= 4.5)) fails.push(`C7 ${k} text on its chosen row is ${x.toFixed(2)}:1`);
}
/* ── C8 ── */
const SHIFT_MIN = 1.35;
let shifts = 0;
for (const r of "alteri draevi feran human khadra kitsu lyranni veyra".split(" ")) {
	const block = css.match(new RegExp(`input\\[name="attr_showracials"\\]\\[value="${r}"\\] ~ \\* \\{([^{}]*--at_[^{}]*)\\}`));
	if (!block) continue;
	const role = Object.fromEntries([...block[1].matchAll(/--at_(\w+):\s*var\(--(as_\w+)\)/g)].map((x) => [x[1], x[2]]));
	const x = ratio(vars[role.row_bg], vars[role.row_chosen_bg]); shifts++;
	if (!(x >= SHIFT_MIN)) fails.push(`C8 ${r}: a chosen row differs from an unchosen one by ${x.toFixed(2)}:1, below ${SHIFT_MIN}:1`);
}
for (const t of ["arcane", "core", "specialist"]) { const x = ratio(rootVar(`ct_${t}_bg_color`), rootVar(`ct_${t}_ac_color`)); shifts++; if (!(x >= SHIFT_MIN)) fails.push(`C8 ${t} careers: a chosen row differs by ${x.toFixed(2)}:1, below ${SHIFT_MIN}:1`); }
for (const k of ["perk", "flaw"]) { const x = ratio(rootVar(`cs_${k}_row_bg`), rootVar(`cs_${k}_row_chosen_bg`)); shifts++; if (!(x >= SHIFT_MIN)) fails.push(`C8 ${k}s: a chosen row differs by ${x.toFixed(2)}:1, below ${SHIFT_MIN}:1`); }
if (shifts !== 13) fails.push(`C8 measured ${shifts} chosen-row shifts, expected 13`);
if (fails.length) { console.log(`FAIL — ${fails.length}:`); fails.forEach((f) => console.log("   " + f)); process.exit(1); }
console.log(`PASS — ${checked} Ancestry tab color pairs at their floors (4.5:1 text, 3:1 the toolbar ticks), the talent, Perk and Flaw states as ruled, every chosen row at least 1.35:1 from its unchosen row, no unopened comment closers`);
