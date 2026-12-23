#!/usr/bin/env node
/*
 * Ghost of Arcadia — help text uses the themed bubble, never a browser tooltip (design reuse review D1, 2026-12-22).
 *
 * A title or data-i18n-title attribute is drawn by the browser, dark on light whatever the sheet theme, and no CSS
 * reaches it. The sheet's help design is the skill-notes bubble (.sheet-skill-tooltip.has-notes with a
 * .sheet-tooltip-bubble), which follows the theme. This test fails on any title attribute in the sheet markup and
 * checks that each help text moved from a title sits in a bubble.
 *
 * Usage: node test_tooltips.js ghost_of_arcadia.html
 */
const fs = require("fs"), nodePath = require("path");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const raw = fs.readFileSync(htmlPath, "utf8");
const TRANS = JSON.parse(fs.readFileSync(nodePath.join(nodePath.dirname(htmlPath), "translation.json"), "utf8"));
const markup = raw.slice(0, raw.indexOf('<script type="text/worker">')).replace(/<!--[\s\S]*?-->/g, "");
const fails = [];

/* 1. No browser tooltips anywhere in the sheet markup. */
const titles = [...markup.matchAll(/<(\w+)[^>]*\s(data-i18n-title|title)="([^"]*)"/g)];
titles.slice(0, 10).forEach((m) => fails.push(`browser tooltip on <${m[1]}>: ${m[2]}="${m[3].slice(0, 50)}"`));
if (titles.length > 10) fails.push(`…and ${titles.length - 10} more browser tooltips`);

/* 2. The help texts that were titles sit in a themed bubble, under the heading named here. */
const HELP = {
	"major_wounds_threshold_title-u": "major-wounds-u",
	"major_wounds_active_title-u": "major-wounds-u",
	"armor_total_physical_title-u": "armor_totals-u",
	"armor_total_arcane_title-u": "armor_totals-u",
	"armor_layer_limited_title-u": "armor_totals-u",
	"full_rest_title-u": "rest-u",
	"ct_vitality_total_title-u": "ct_vitality_totals-u",
	"ct_vitality_max_title-u": "ct_vitality_totals-u",
	"ct_neuralware_slots_used_title-u": "ct_neuralware_slots_totals-u",
	"ct_neuralware_slots_max_title-u": "ct_neuralware_slots_totals-u",
	"changelog_expand_title-u": "changelog_detail-u"
};
for (const [key, head] of Object.entries(HELP)) {
	if (!TRANS[key]) fails.push(`${key} is missing from translation.json`);
	const re = new RegExp(`<div class="sheet-skill-tooltip has-notes[^"]*">[\\s\\S]{0,600}?<div class="sheet-tooltip-bubble">\\s*<div class="tooltip-label" data-i18n="${head}">[^<]*</div>(?:\\s*<span data-i18n="[^"]+">[^<]*</span>)*?\\s*<span data-i18n="${key}">`);
	if (!re.test(markup)) fails.push(`${key} is not in a themed bubble headed ${head}`);
}

/* 3. Every bubble that carries help is switched on (has-notes) and has a visible hover target. */
const wrappers = [...markup.matchAll(/<div class="sheet-skill-tooltip((?:\s[^"]*)?)">/g)];
wrappers.forEach((m) => { if (!/\bhas-notes\b|\bsheet-ammo-tip\b/.test(m[1])) fails.push(`a tooltip wrapper without has-notes: class="sheet-skill-tooltip${m[1]}"`); });

if (fails.length) { console.log("FAIL\n  " + fails.join("\n  ")); process.exit(1); }
console.log(`PASS — no browser tooltips; ${Object.keys(HELP).length} help texts in themed bubbles`);
