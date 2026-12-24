#!/usr/bin/env node
/*
 * Ghost of Arcadia — lists a player reads are sorted by their label (ruled by Kameron 2026-12-23).
 *
 * The career and background skill lists were written in data-key order, so the Science skills (keys alchemy, biology,
 * chemistry, physics: no science_ prefix) sorted under A, B, C and P instead of under Science. The rule (Claude.md,
 * Alphabetical Ordering; goa-house-designs): anything on screen is sorted by the text the player reads, in English;
 * data and translation.json stay sorted by key. Labels are sorted by their family (the text before " (") first, so a
 * family's entries stay together, and a catch-all entry goes last in its family: Magic (Universal) and
 * Etiquette (Other), as Kameron ruled the same day.
 *
 * Checked, with the label each entry shows (its data-i18n key resolved through translation.json):
 *   S  each Skills tab section (a .sheet-skill-grid), by its skill rows
 *   C  each career skill column (Primary Skills, Secondary Skills)
 *   B  each background skill column
 *      (in C and B a skill choice row has no label and is placed by its family placeholder, "— Etiquette —", Todo 127)
 *   O  each select whose options are skills, split at disabled separator options; the empty placeholder is skipped
 *
 * Usage: node test_list_order.js ghost_of_arcadia.html
 */
const fs = require("fs"), nodePath = require("path");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const html = fs.readFileSync(htmlPath, "utf8").replace(/\r/g, "");
const TR = JSON.parse(fs.readFileSync(nodePath.join(nodePath.dirname(htmlPath), "translation.json"), "utf8"));
const markup = html.slice(0, html.indexOf('<script type="text/worker">')).replace(/<!--[\s\S]*?-->/g, "");
const worker = html.slice(html.indexOf('<script type="text/worker">'));
const CATCH_ALL_LAST = new Set(["magic_universal-u", "etiquette_other-u"]);
const fails = [];
/* a skill choice row has no label: its family placeholder ("— Etiquette —", Todo 127) places it, by the family name */
const label = (k) => (TR[k] || k).replace(/^— (.*) —$/, "$1");
const sortKey = (k) => { const l = label(k); return [l.split(" (")[0].toLowerCase(), CATCH_ALL_LAST.has(k) ? 1 : 0, l.toLowerCase(), k]; };
const cmp = (a, b) => { const x = sortKey(a), y = sortKey(b); for (let i = 0; i < x.length; i++) { if (x[i] < y[i]) return -1; if (x[i] > y[i]) return 1; } return 0; };
let lists = 0;
const checkList = (where, keys) => {
	if (keys.length < 2) return;
	lists++;
	const want = [...keys].sort(cmp);
	if (JSON.stringify(keys) !== JSON.stringify(want)) {
		const i = keys.findIndex((k, n) => k !== want[n]);
		fails.push(`${where}: "${label(keys[i])}" is where "${label(want[i])}" belongs (${keys.map(label).join(", ")})`);
	}
};

/* The skill labels, from skillDataMap: the Skills tab check reads only skill rows (other grids share the class) */
const skillLabels = new Set([...worker.matchAll(/^\t[a-z0-9_]+: \{\n\t\tlabel:\t"([a-z0-9_]+-u)"/gm)].map((m) => m[1]));
if (skillLabels.size < 90) fails.push(`only ${skillLabels.size} skill labels found in skillDataMap; the scan is broken`);
/* S: each skill grid, up to the next grid */
const grids = markup.split('<div class="sheet-skill-grid">').slice(1);
grids.forEach((g, i) => checkList(`Skills tab section ${i + 1}`, [...g.matchAll(/class="skill-label" data-i18n="([a-z0-9_]+-u)"/g)].map((m) => m[1]).filter((k) => skillLabels.has(k))));
/* C */
markup.split('<h3 class="sheet-career-skill-header">').slice(1).forEach((c, i) => {
	const body = c.split('<div class="sheet-career-skill-col">')[0];
	const owner = (body.match(/name="attr_cs_([a-z_]+?)_[a-z0-9_]+_mdr_checkbox"/) || [])[1] || `column ${i + 1}`;
	checkList(`career column ${i + 1} (${owner})`, [...body.matchAll(/<label><span data-i18n="([a-z0-9_]+-u)"|<select name="attr_cs_[a-z0-9_]+_choice" class="sheet-skill-choice-select">\s*<option value="" data-i18n="(skill_choice_[a-z0-9_]+-u)"/g)].map((m) => m[1] || m[2]));
});
/* B */
markup.split('<div class="sheet-bg-v2-col-body">').slice(1).forEach((c, i) => {
	const body = c.split('<div class="sheet-bg-v2-col ')[0];
	checkList(`background column ${i + 1}`, [...body.matchAll(/<div class="sheet-bg-skill-label"><span data-i18n="([a-z0-9_]+-u)"|<select name="attr_bg_[a-z0-9_]+_choice" class="sheet-skill-choice-select">\s*<option value="" data-i18n="(skill_choice_[a-z0-9_]+-u)"/g)].map((m) => m[1] || m[2]));
});
/* O: selects whose options are mostly skill labels */
let selects = 0;
for (const s of markup.matchAll(/<select\b[^>]*name="([^"]+)"[^>]*>([\s\S]*?)<\/select>/g)) {
	const groups = [[]];
	for (const o of s[2].matchAll(/<option\b([^>]*)>/g)) {
		if (/\bdisabled\b/.test(o[1])) { groups.push([]); continue; }
		if (/value=""/.test(o[1])) continue;
		const k = (o[1].match(/data-i18n="([^"]+)"/) || [])[1];
		if (k) groups[groups.length - 1].push(k);
	}
	const all = groups.flat();
	if (!all.length || all.filter((k) => skillLabels.has(k)).length / all.length < 0.8) continue;
	selects++;
	groups.forEach((g, n) => checkList(`select ${s[1]}${groups.length > 1 ? ` group ${n + 1}` : ""}`, g));
}
if (grids.length < 8 || selects < 100) fails.push(`scan found ${grids.length} skill sections and ${selects} skill selects; expected at least 8 and 100`);

if (fails.length) {
	console.log(`FAIL test_list_order: ${fails.length} list(s) out of label order`);
	fails.slice(0, 20).forEach((f) => console.log("  " + f));
	process.exit(1);
}
console.log(`PASS test_list_order: ${lists} lists (${grids.length} Skills tab sections, the career and background skill columns, ${selects} skill selects) are in label order`);
