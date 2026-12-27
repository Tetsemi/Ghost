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
 *   T  talent rows (added 2026-12-27, Todo 58, after a label-only rename left We Carry One Another above Unshaken Presence): each
 *      run of Career talent rows of one career and tier, Ancestry talent rows of one ancestry and tier, and Tracker rows of one
 *      owner and cadence, by the talent's shown name (its label span resolved through translation.json), ignoring case and
 *      punctuation. A rename of a label moves its row; keys and the DataMap stay sorted by key.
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
/* T: talent rows. A row starts at its "<!-- … Talent: … | key: … -->" comment and ends at the next blank line; a run is the rows that
   follow one another with only blank lines between, of one kind, one owner, and one tier (main rows) or cadence (Tracker rows). */
const lines = html.slice(0, html.indexOf('<script type="text/worker">')).split("\n");
const norm = (t) => t.toLowerCase().replace(/[^a-z0-9 ]/g, "");
const rows = [];
lines.forEach((l, i) => {
	const m = l.match(/<!-- (Career Talent|Ancestry Talent|Tracker Career Talent|Tracker Ancestry Talent): .*? \| key: (\w+) \| cost: (\d+) XP(?: \| cadence: (\w+))?.*?attrs: attr_(?:show_)?(\w+?)[, ]/);
	if (!m) return;
	let end = i + 1;
	while (end < lines.length && lines[end].trim() !== "") end++;
	const body = lines.slice(i + 1, end).join("\n");
	const key = (body.match(/class="sheet-tracker-label" data-i18n="([^"]+)"/) || body.match(/<label class="sheet-(?:career-)?talent-label">(?:<span[^>]*><\/span>|<span class="sheet-talent-tier-pill"[^>]*>[^<]*<\/span>)*<span data-i18n="([^"]+)"/) || [])[1];
	const owner = m[1] === "Career Talent" ? m[2].replace(/^career_/, "").split("_")[0] : m[5].split("_")[0];
	rows.push({ i, end, kind: m[1], owner, group: m[1].startsWith("Tracker") ? (m[4] || "") : m[3], key });
});
let talentRuns = 0;
for (let a = 0; a < rows.length;) {
	let b = a;
	while (b + 1 < rows.length && rows[b + 1].kind === rows[a].kind && rows[b + 1].owner === rows[a].owner && rows[b + 1].group === rows[a].group
		&& lines.slice(rows[b].end, rows[b + 1].i).every((x) => x.trim() === "")) b++;
	const run = rows.slice(a, b + 1);
	if (run.some((r) => !r.key || !TR[r.key])) fails.push(`${run[0].kind} rows of ${run[0].owner}: a row's label key was not found`);
	else {
		const shown = run.map((r) => norm(TR[r.key]));
		talentRuns++;
		if (shown.join("|") !== [...shown].sort().join("|")) fails.push(`${run[0].kind} rows of ${run[0].owner} (${run[0].kind.startsWith("Tracker") ? "cadence" : "cost"} ${run[0].group}) are not in label order: ${run.map((r) => TR[r.key]).join(", ")}`);
	}
	a = b + 1;
}
if (rows.length < 900 || talentRuns < 200) fails.push(`scan found ${rows.length} talent rows in ${talentRuns} runs; expected at least 900 and 200`);
if (grids.length < 8 || selects < 100) fails.push(`scan found ${grids.length} skill sections and ${selects} skill selects; expected at least 8 and 100`);

if (fails.length) {
	console.log(`FAIL test_list_order: ${fails.length} list(s) out of label order`);
	fails.slice(0, 20).forEach((f) => console.log("  " + f));
	process.exit(1);
}
console.log(`PASS test_list_order: ${lists} lists (${grids.length} Skills tab sections, the career and background skill columns, ${selects} skill selects, ${talentRuns} runs of talent rows) are in label order`);
