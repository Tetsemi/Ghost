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
 *   A  every other select (added 2026-12-29, Todo 158), by its options' labels within each group: a disabled separator or a
 *      pickable "── Arcane ──" header option (the career selects) starts a group, and a leading placeholder ("— Level —",
 *      value "") stays first. The selects Claude.md names as ordered by meaning are held to their exact intended order instead
 *      (INTENDED), so a rename or a reorder there fails too, and the rarity selects are left to test_rarity_order.js. In the
 *      selects with grades (GRADED: the Internal cyberware and Lifestyle Feature presets) the families are sorted and a
 *      family's entries keep their grade order, which is held exactly.
 *   P  the Perk and Flaw rows of each group on the Perks tab, by the row's label
 *   F  the Ancestry Feature rows (the three Features and the Inherent Trait) of each ancestry, by the row's name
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
/* A: every select not checked above. INTENDED holds the selects ordered by meaning (Claude.md, Alphabetical Ordering) in their exact
   English order; a select named here and not found fails, so the list cannot go stale. */
const INTENDED = {
	attr_contact_level:        ["Minor", "Moderate", "Major"],
	attr_ct_category:          ["Cosmeticware", "Neuralware", "Cyber Optics", "Cyber Audio", "Internal", "Cyberlimb"],
	attr_damage_bonus:         ["-2", "-1", "None", "+1d4", "+1d6", "+2d6", "+3d6", "+4d6", "+5d6", "+6d6", "+7d6", "+8d6", "+9d6", "+10d6"],
	attr_debt_tier:            ["None", "Minor (+5,000 Cr)", "Moderate (+15,000 Cr)", "Major (+30,000 Cr)"],
	attr_ledger_choice:        ["XP Gained", "Car. Sec. Skill -> XP", "XP -> Skill", "XP -> Skill (Roll)", "XP -> Spells", "XP -> Credits", "XP → Allies (retired)", "XP -> Attribute", "XP -> Reputation (retired)", "XP -> Faction (retired)"],
	attr_lifestyle_size:       ["Studio", "Apartment", "Residence", "Compound"],
	attr_lifestyle_tier:       ["Streets", "Squatter", "Low", "Middle", "High", "Luxury", "Protected Enclave"],
	attr_limb_side:            ["Left", "Right", "Both"],
	attr_money_choice:         ["Income", "Expense", "Debt", "Debt Repayment", "Transfer In", "Transfer Out", "Purchase", "Sale"],
	attr_safehouse_size:       ["Studio", "Apartment", "Residence", "Compound"],
	attr_safehouse_tier:       ["Squatter", "Low", "Middle", "High", "Luxury", "Protected Enclave"],
	attr_spell_type_mdr:       ["Uncontested", "Targeted", "Contested", "Area (Uncontested)", "Area (Contested)"],
	attr_weapon1_mdr_mode_num: ["SS", "SA", "BF", "FA"],
	attr_weapon_mode_num_mdr:  ["SS", "SA", "BF", "FA"],
	attr_weapon_setup_rule_mdr: ["None", "Bipod", "Brace", "Deploy", "Tripod"],
};
/* GRADED: a family (the text before " — " or " (", or before " Level") whose entries are grades, held to this order */
const GRADED = {
	attr_int_preset:       { "Bone Lacing": ["Bone Lacing — Veyshari Arc-Metal Ossification", "Bone Lacing — Duracore Polymer Weave", "Bone Lacing — Titanium Thread Matrix"] },
	attr_lf_preset_select: { "Training Facility": ["Training Facility (Basic)", "Training Facility (Standard)", "Training Facility (Advanced)"] },
};
const isRarity = (n) => /rarity/.test(n);
const optLabel = (attrs, text) => { const k = (attrs.match(/data-i18n="([^"]+)"/) || [])[1]; return k ? (TR[k] || k) : text.trim(); };
const textKey = (l) => l.toLowerCase().replace(/[^a-z0-9 ()]/g, "");
const family = (l) => l.split(/ — | \(| Level /)[0];
const lcmp = (x, y) => { const a = [textKey(family(x)), textKey(x)], b = [textKey(family(y)), textKey(y)]; return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0; };
const seen = new Set();
let otherSelects = 0;
for (const s of markup.matchAll(/<select\b([^>]*)>([\s\S]*?)<\/select>/g)) {
	const name = (s[1].match(/name="([^"]+)"/) || [])[1] || "";
	const opts = [...s[2].matchAll(/<option\b([^>]*)>([^<]*)/g)].map((o) => ({ a: o[1], l: optLabel(o[1], o[2]) }));
	const keys = opts.map((o) => (o.a.match(/data-i18n="([^"]+)"/) || [])[1]).filter(Boolean);
	if (keys.length && keys.filter((k) => skillLabels.has(k)).length / keys.length >= 0.8) continue;	/* checked by O */
	if (isRarity(name)) continue;	/* by rank: test_rarity_order.js */
	const groups = [[]];
	opts.forEach((o, i) => {
		if (/\bdisabled\b/.test(o.a) || /^─+ .+ ─+$/.test(o.l)) { groups.push([]); return; }
		if (/value=""/.test(o.a) || (i === 0 && /^— .+ —$/.test(o.l))) return;	/* a leading placeholder */
		groups[groups.length - 1].push(o.l);
	});
	if (!groups.flat().length) continue;
	otherSelects++;
	if (INTENDED[name]) {
		seen.add(name);
		const got = groups.flat();
		if (JSON.stringify(got) !== JSON.stringify(INTENDED[name])) fails.push(`select ${name} is not in its intended order: ${got.join(", ")} (want ${INTENDED[name].join(", ")})`);
		continue;
	}
	if (GRADED[name]) seen.add(name);
	groups.forEach((g, n) => {
		if (g.length < 2) return;
		lists++;
		const where = `select ${name}${groups.length > 1 ? ` group ${n + 1}` : ""}`;
		for (let i = 1; i < g.length; i++) {
			const fam = family(g[i]), grades = GRADED[name] && GRADED[name][fam];
			if (grades && family(g[i - 1]) === fam) continue;	/* within a graded family: held below */
			if (lcmp(g[i - 1], g[i]) > 0) { fails.push(`${where}: "${g[i]}" comes after "${g[i - 1]}" (${g.join(", ")})`); break; }
		}
		Object.entries((GRADED[name]) || {}).forEach(([fam, want]) => {
			const got = g.filter((l) => family(l) === fam);
			if (got.length && JSON.stringify(got) !== JSON.stringify(want)) fails.push(`${where}: the ${fam} grades are ${got.join(", ")}, not ${want.join(", ")}`);
		});
	});
}
[...Object.keys(INTENDED), ...Object.keys(GRADED)].filter((n) => !seen.has(n)).forEach((n) => fails.push(`select ${n}, named as an intended order, was not found`));
/* P: Perk and Flaw rows within each group */
let rowGroups = 0;
for (const cls of ["sheet-flaw-group", "sheet-perk-group"]) {
	markup.split(`<div class="${cls}">`).slice(1).forEach((g, i) => {
		const body = g.split(/<div class="sheet-(?:flaw|perk)-group">/)[0];
		const head = TR[(body.match(/<h5 class="section-subhead" data-i18n="([^"]+)"/) || [])[1]] || `group ${i + 1}`;
		const ks = [...body.matchAll(/<label class="sheet-talent-label" data-i18n="([^"]+)"/g)].map((m) => m[1]);
		rowGroups++;
		const shown = ks.map((k) => textKey(TR[k] || k));
		lists++;
		if (shown.join("|") !== [...shown].sort().join("|")) fails.push(`${head} rows are not in label order: ${ks.map((k) => TR[k] || k).join(", ")}`);
	});
}
/* F: Ancestry Feature rows of each ancestry */
let featureLists = 0;
markup.split('<div class="sheet-racial-trait-list">').slice(1).forEach((g, i) => {
	const ks = [...g.split("<h4")[0].matchAll(/class="sheet-racial-trait-name" data-i18n="([^"]+)"/g)].map((m) => m[1]);
	featureLists++;
	const shown = ks.map((k) => textKey(TR[k] || k));
	lists++;
	if (shown.join("|") !== [...shown].sort().join("|")) fails.push(`Ancestry Feature list ${i + 1} is not in label order: ${ks.map((k) => TR[k] || k).join(", ")}`);
});
if (otherSelects < 250 || rowGroups < 4 || featureLists < 8) fails.push(`scan found ${otherSelects} other selects, ${rowGroups} Perk and Flaw groups and ${featureLists} Ancestry Feature lists; expected at least 250, 4 and 8`);
if (rows.length < 900 || talentRuns < 200) fails.push(`scan found ${rows.length} talent rows in ${talentRuns} runs; expected at least 900 and 200`);
if (grids.length < 8 || selects < 100) fails.push(`scan found ${grids.length} skill sections and ${selects} skill selects; expected at least 8 and 100`);

if (fails.length) {
	console.log(`FAIL test_list_order: ${fails.length} list(s) out of label order`);
	fails.slice(0, 20).forEach((f) => console.log("  " + f));
	process.exit(1);
}
console.log(`PASS test_list_order: ${lists} lists (${grids.length} Skills tab sections, the career and background skill columns, ${selects} skill selects, ${talentRuns} runs of talent rows, ${otherSelects} other selects, ${rowGroups} Perk and Flaw groups, ${featureLists} Ancestry Feature lists) are in label order, and ${Object.keys(INTENDED).length + Object.keys(GRADED).length} selects in their intended order`);
