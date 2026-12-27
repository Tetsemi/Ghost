#!/usr/bin/env node
/* test_ancestry_paths.js — the Ancestry tab's Tier / Path view (Todo 101, ruled by Kameron 2026-12-26).
 *
 * Every ancestry's tree is five paths of four talents, each Tier 2–4 talent requiring the one before it. Group by Path
 * (attr_ancestry_group_by_path, per character, unticked = By Tier) regroups the same talent rows by path with CSS alone:
 * no row is declared twice. This test holds the four layers together:
 *   P1  ancestryDataMap: each ancestry has five paths, each naming a translation key and four talents whose tiers run
 *       1 to 4 along the prerequisite chain; together they hold every live talent once.
 *   P2  translation.json: the path names, the four tier pills and the toggle label.
 *   P3  markup: the toggle comes after the ancestry controller and before every talent block, followed directly by its
 *       toolbar; each talent block (.sheet-ancestry-talents) opens with its five path collapse boxes and then its five
 *       path headings (in DataMap order, each naming its path and its box), all before the first tier block; every talent
 *       row carries its path's class and a tier pill for its own tier.
 *   P4  CSS: Path view shows the chosen ancestry's block as a column for all eight, lays the tier blocks out as contents,
 *       hides the tier headings, toolbars and prerequisites, orders paths 1 to 5, and each path box hides its rows and
 *       turns its control to +; in tier view the path headings and pills are hidden.
 * render_ancestry_paths.js (not in the gate) checks the same in headless Chrome.
 *
 * Usage: node test_ancestry_paths.js ghost_of_arcadia.html [ghost_of_arcadia.css]
 */
const fs = require("fs"), path = require("path");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const dir = path.dirname(htmlPath);
const raw = fs.readFileSync(htmlPath, "utf8").replace(/\r\n/g, "\n");
const css = fs.readFileSync(process.argv[3] || path.join(dir, "ghost_of_arcadia.css"), "utf8").replace(/\r\n/g, "\n").replace(/\/\*[\s\S]*?\*\//g, "");
const TR = JSON.parse(fs.readFileSync(path.join(dir, "translation.json"), "utf8"));
const js = raw.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const markup = raw.slice(0, raw.indexOf('<script type="text/worker">')).replace(/<!--[\s\S]*?-->/g, "");
Object.assign(globalThis, { on: () => {}, getAttrs: (k, c) => c({}), setAttrs: () => {}, getSectionIDs: (s, c) => c([]),
	generateRowID: () => "-n", removeRepeatingRow: () => {}, getTranslationByKey: (k) => k });
let A;
try { A = new Function(js + "\nreturn ancestryDataMap;")(); } catch (e) { console.log("FAIL — worker threw: " + e.message); process.exit(1); }
const fails = [];
const RACES = ["alteri", "draevi", "feran", "human", "khadra", "kitsu", "lyranni", "veyra"];
const PILL = { 1: "Tier 1 · 10 XP", 2: "Tier 2 · 20 XP", 3: "Tier 3 · 30 XP", 4: "Tier 4 · 40 XP · Capstone" };

/* P1, P2 */
if (TR["ancestry_group_by_path-u"] !== "Group by Path") fails.push("P2 ancestry_group_by_path-u is not \"Group by Path\"");
for (const [t, v] of Object.entries(PILL)) if (TR[`ancestry_path_pill_tier${t}-u`] !== v) fails.push(`P2 ancestry_path_pill_tier${t}-u is not "${v}"`);
for (const race of RACES) {
	const e = A[race], paths = (e && e.paths) || [];
	if (paths.length !== 5) { fails.push(`P1 ${race}: ${paths.length} paths, expected 5`); continue; }
	const seen = [];
	paths.forEach((p, i) => {
		if (!/^[a-z0-9_]+$/.test(p.key || "")) fails.push(`P1 ${race} path ${i + 1}: key "${p.key}" is not snake_case`);
		if (p.name_key !== `ancestry_path_${race}_${p.key}-u`) fails.push(`P1 ${race} ${p.key}: name_key is ${p.name_key}`);
		if (!TR[p.name_key]) fails.push(`P2 ${race} ${p.key}: no translation for ${p.name_key}`);
		const ts = p.talents || [];
		if (ts.length !== 4) fails.push(`P1 ${race} ${p.key}: ${ts.length} talents, expected 4`);
		ts.forEach((k, j) => {
			const t = e.talents[k];
			if (!t) { fails.push(`P1 ${race} ${p.key}: ${k} is not a live talent`); return; }
			if (t.tier !== j + 1) fails.push(`P1 ${race} ${p.key}: ${k} is tier ${t.tier}, expected ${j + 1}`);
			if (j > 0 && !(t.prerequisite || []).includes(ts[j - 1])) fails.push(`P1 ${race} ${p.key}: ${k} does not require ${ts[j - 1]}`);
			seen.push(k);
		});
	});
	const live = Object.keys(e.talents);
	const missing = live.filter((k) => !seen.includes(k)), twice = seen.filter((k, i) => seen.indexOf(k) !== i);
	if (missing.length || twice.length) fails.push(`P1 ${race}: talents in no path ${missing.join(", ") || "none"}; in two ${twice.join(", ") || "none"}`);
}

/* P3 */
const ctl = markup.indexOf('<input type="hidden" name="attr_showracials" class="sheet-tab-controller"/>');
const tog = markup.match(/<input type="checkbox" id="ancestry_group_by_path" class="sheet-prereq-toggle sheet-ancestry-path-toggle" name="attr_ancestry_group_by_path" value="1"\/>\s*<div class="sheet-talent-toolbar sheet-ancestry-path-toolbar">\s*<label class="sheet-prereq-toggle-label" for="ancestry_group_by_path">\s*<span data-i18n="ancestry_group_by_path-u">Group by Path<\/span>/);
if (!tog) fails.push("P3 the Group by Path box is missing, checked by default, or not followed directly by its toolbar and label");
else if (/\bchecked\b/.test(tog[0].split("/>")[0])) fails.push("P3 Group by Path is checked by default; the ruling is By Tier");
RACES.forEach((race, n) => {
	const open = `<div class="sheet-racials${n + 1} sheet-ancestry-talents">`;
	const at = markup.indexOf(open);
	if (at < 0) { fails.push(`P3 ${race}: no talent block ${open}`); return; }
	if (!tog || !(ctl < tog.index && tog.index < at)) fails.push(`P3 ${race}: the toggle does not sit between the ancestry controller and the talent block`);
	const firstTier = markup.indexOf('<div class="sheet-talent-tier', at);
	const head = markup.slice(at, firstTier);
	const paths = (A[race] && A[race].paths) || [];
	for (let i = 1; i <= 5; i++) {
		const box = `<input type="checkbox" class="sheet-path-collapse sheet-path-collapse-${i}" id="ancestry_${race}_path${i}_collapse" name="attr_ancestry_${race}_path${i}_collapse" value="1"/>`;
		const b = head.indexOf(box);
		const h = head.search(new RegExp(`<div class="sheet-talent-path sheet-path-${i}">\\s*<h4 class="sheet-section-head sheet-talent-tier-header sheet-talent-path-header">\\s*<span data-i18n="${(paths[i - 1] || {}).name_key}">[^<]*</span>\\s*<label class="sheet-top-collapse-hit" for="ancestry_${race}_path${i}_collapse"></label>\\s*</h4>\\s*</div>`));
		if (b < 0) fails.push(`P3 ${race}: path ${i}'s collapse box is missing before the first tier block`);
		if (h < 0) fails.push(`P3 ${race}: path ${i}'s heading is missing, names another path or another box`);
		if (b >= 0 && h >= 0 && h < b) fails.push(`P3 ${race}: path ${i}'s heading comes before the collapse boxes`);
	}
	const block = markup.slice(at, n < 7 ? markup.indexOf(`<div class="sheet-racials${n + 2} sheet-ancestry-talents">`) : markup.length);
	paths.forEach((p, i) => (p.talents || []).forEach((k, j) => {
		const row = block.match(new RegExp(`<div class="([^"]*)">\\s*(?:<input type="hidden"[^>]*>\\s*)*<input type="checkbox" name="attr_${race}_${k}" value="1"[^>]*>\\s*<label class="sheet-talent-label">(.*?)</label>`));
		if (!row) { fails.push(`P3 ${race} ${k}: row not found`); return; }
		if (row[1] !== `sheet-talent-row sheet-path-${i + 1}`) fails.push(`P3 ${race} ${k}: row class "${row[1]}", expected sheet-path-${i + 1}`);
		if (row[2].indexOf(`<span class="sheet-talent-tier-pill" data-i18n="ancestry_path_pill_tier${j + 1}-u">${PILL[j + 1]}</span><span data-i18n="talent_${race}_${k}-u"></span>`) !== 0)
			fails.push(`P3 ${race} ${k}: label does not open with the Tier ${j + 1} pill`);
	}));
});

/* P4 */
const rules = [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].map((m) => ({ sels: m[1].split(",").map((x) => x.trim().replace(/\s+/g, " ")), body: m[2].replace(/\s+/g, " ") }));
const has = (sel, decl) => rules.some((r) => r.sels.includes(sel) && r.body.includes(decl));
const B = ".ui-dialog .tab-content .charsheet .sheet-tab-content.sheet-ancestry";
const P = `${B} input.sheet-prereq-toggle.sheet-ancestry-path-toggle:checked ~ .sheet-ancestry-talents`;
RACES.forEach((race, n) => {
	if (!has(`${B} input[name="attr_showracials"][value="${race}"] ~ input.sheet-prereq-toggle.sheet-ancestry-path-toggle:checked ~ .sheet-racials${n + 1}`, "display: flex"))
		fails.push(`P4 ${race}: Path view does not show its talent block as a flex column`);
});
const want = [
	[P, "flex-direction: column"],
	[`${P} .sheet-talent-tier`, "display: contents"], [`${P} .sheet-talent-tier > .sheet-section-body`, "display: contents"], [`${P} .sheet-talent-tier .sheet-ancestry`, "display: contents"],
	[`${P} .sheet-talent-tier > h4`, "display: none"], [`${P} .sheet-talent-tier .sheet-talent-toolbar`, "display: none"], [`${P} .sheet-talent-prereq`, "display: none"],
	[`${P} .sheet-talent-path`, "display: block"],
	[`${B} .sheet-talent-path`, "display: none"], [`${B} .sheet-talent-tier-pill`, "display: none"],
	[".ui-dialog .tab-content .charsheet input.sheet-path-collapse", "display: none"],
	[`${B} .sheet-ancestry-path-toolbar`, "display: none"],
	[`${B} input[name="attr_showracials"][value]:not([value=""]):not([value="cr"]) ~ .sheet-ancestry-path-toolbar`, "display: flex"]
];
for (let i = 1; i <= 5; i++) {
	want.push([`${P} .sheet-path-${i}`, `order: ${i}`]);
	want.push([`${P} input.sheet-path-collapse-${i}:checked ~ .sheet-talent-tier .sheet-path-${i}`, "display: none"]);
	want.push([`${P} input.sheet-path-collapse-${i}:checked ~ .sheet-talent-path.sheet-path-${i} .sheet-top-collapse-hit::after`, 'content: "+"']);
}
for (const [sel, decl] of want) if (!has(sel, decl)) fails.push(`P4 no rule ${sel.replace(B, "…").slice(0, 140)} { ${decl} }`);

if (fails.length) { console.log(`FAIL — ${fails.length}:`); fails.forEach((f) => console.log("   " + f)); process.exit(1); }
console.log(`PASS — eight ancestries, five paths each: DataMap, translations, markup and the Path view CSS agree`);
