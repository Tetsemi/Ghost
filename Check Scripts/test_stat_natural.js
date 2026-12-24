#!/usr/bin/env node
/* Every Characteristic has a natural score and a total, as STR does (Todo 31, 2026-12-18).
 *   <stat>_base  the natural score the player edits (steps of 5)
 *   <stat>       the total that rolls and derived values read = natural + modifier
 *   ct_<stat>_bonus_total  the modifier, written only by recalcCyberwareBonuses (STR from cyberware today; the other seven are 0)
 * Executes the worker with a setAttrs that dispatches change events. The other seven stats have no modifier source yet, so a second run injects one
 * DEX source at the single line that sums modifiers (`mods.str = strTotal;`) and proves that a new source needs nothing else.
 * Usage: node test_stat_natural.js ghost_of_arcadia.html [css] */
const fs = require("fs");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const cssPath = process.argv[3] || htmlPath.replace(/\.html$/, ".css");
const html = fs.readFileSync(htmlPath, "utf8");
const css = fs.readFileSync(cssPath, "utf8");
const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const say = console.log.bind(console); console.log = () => {}; console.warn = () => {};
const STATS = ["str", "dex", "pow", "con", "app", "edu", "siz", "int"];
const fails = [];
const bad = (m) => fails.push(m);

/* ── markup and CSS: every stat has the same cell ─────────────────────────────── */
const anchor = "mods.str = strTotal;";
if (worker.split(anchor).length !== 2) bad("the single modifier line `" + anchor + "` is missing or duplicated");
STATS.forEach((s) => {
	const need = [
		[`<div class="sheet-${s}-cell">`, "cell"],
		[`name="attr_${s}_augmented_css"`, "augmented flag"],
		[`<span class="sheet-stat-total" name="attr_${s}"></span>`, "read-only total"],
		[`name="attr_${s}_base" type="text"`, "Natural box"],
		[`name="attr_${s}_natural_below_min_css"`, "natural below-minimum flag"],
		[`name="attr_${s}_natural_over_max_css"`, "natural over-maximum flag"],
		[`name="attr_ct_${s}_bonus_total"`, "hidden modifier total"],
	];
	need.forEach(([t, what]) => { if (!html.includes(t)) bad(`${s}: ${what} is missing from the markup`); });
	[`input[name="attr_${s}_augmented_css"][value="1"] ~ .sheet-${s}-wrapper span.sheet-stat-total`,
	 `input[name="attr_${s}_augmented_css"][value="1"] ~ .sheet-stat-natural`,
	 `input[name="attr_${s}_natural_below_min_css"][value="1"] ~ input.sheet-edit-toggle-field[name="attr_${s}_base"]`,
	].forEach((t) => { if (!css.includes(t)) bad(`${s}: the stylesheet has no rule for ${t}`); });
});
if (/sheet-str-(total|natural)/.test(html) || /sheet-str-(total|natural)/.test(css)) bad("a STR-only class name is left behind");

/* ── worker harness ───────────────────────────────────────────────────────────── */
const run = (inject) => {
	const js = inject ? worker.replace(anchor, anchor + " " + inject) : worker;
	let S = {}; const H = {}; const rows = { cyberlimbs: [], internal: [] };
	const fire = (e, i) => (H[e] || []).slice().forEach((h) => h(i));
	Object.assign(globalThis, {
		on: (e, f) => String(e).trim().split(/\s+/).forEach((k) => (H[k] = H[k] || []).push(f)),
		getAttrs: (ks, cb) => cb(Object.fromEntries(ks.map((k) => [k, S[k] !== undefined ? S[k] : ""]))),
		setAttrs: (o, a, b) => {
			const done = typeof a === "function" ? a : b, changed = [];
			for (const k in o) { const v = String(o[k]); if (S[k] !== v) { S[k] = v; changed.push(k); } }
			if (!(a && a.silent)) changed.forEach((k) => fire("change:" + k, { sourceAttribute: k, sourceType: "sheetworker" }));
			if (done) done();
		},
		getSectionIDs: (s, cb) => cb(rows[s.replace("repeating_", "")] || []),
		removeRepeatingRow() {}, generateRowID: () => "-x", getTranslationByKey: (k) => k, getTranslationLanguage: () => "en",
		setTranslation() {}, startRoll() {}, finishRoll() {},
	});
	const m = new Function(js + "\nregisterStatHandler();\nreturn { recalcCyberwareBonuses };")();
	const type = (attr, value) => { S[attr] = value; fire("change:" + attr, { sourceAttribute: attr, sourceType: "player" }); };
	return { m, type, get S() { return S; }, set S(v) { S = v; } };
};
const is = (w, name, stat, total, base, bonus, aug) => {
	const got = [w.S[stat], w.S[stat + "_base"], w.S["ct_" + stat + "_bonus_total"], w.S[stat + "_augmented_css"]].join(" / ");
	const want = [total, base, bonus, aug].join(" / ");
	if (got !== want) bad(`${name}: ${stat} total / natural / modifier / augmented is ${got}, expected ${want}`);
};

/* 1. No modifier: total equals natural, nothing is augmented, typing rounds to 5, the other stats are untouched. */
{
	const w = run();
	w.S = { showracials: "human" };
	STATS.forEach((s) => { w.S[s] = "50"; w.S[s + "_base"] = "50"; });
	w.m.recalcCyberwareBonuses();
	STATS.forEach((s) => is(w, "no modifier", s, "50", "50", "0", "0"));
	STATS.filter((s) => s !== "str").forEach((s) => {
		w.type(s, "63");
		is(w, `type ${s} 63`, s, "65", "65", "0", "0");
		STATS.filter((o) => o !== s).forEach((o) => { if (w.S[o] !== "50") bad(`typing ${s} changed ${o} to ${w.S[o]}`); });
		w.type(s, "50");
	});
}

/* 2. On open: a character saved before the natural scores existed keeps every figure, and a blank sheet stays blank. */
{
	const w = run();
	w.S = { showracials: "human" };
	STATS.forEach((s, i) => { w.S[s] = String(40 + 5 * i); });
	w.m.recalcCyberwareBonuses();
	STATS.forEach((s, i) => is(w, "seeded on open", s, String(40 + 5 * i), String(40 + 5 * i), "0", "0"));
	const blank = run();
	blank.S = { showracials: "human" };
	blank.m.recalcCyberwareBonuses();
	/* the limits handler then restores an empty score to the ancestry base; what must not happen is a 0 written over it */
	STATS.forEach((s) => { if (blank.S[s] === "0" || blank.S[s + "_base"] === "0") bad(`blank sheet: ${s} was written as 0, which hides it from the ancestry base fill`); });
}

/* 3. A modifier on another stat (injected at the one summing line): total, flag, back-calculation, limits. */
{
	const w = run("mods.dex = 10;");
	w.S = { showracials: "human", dex: "55", dex_base: "55", str: "50", str_base: "50" };
	w.m.recalcCyberwareBonuses();
	is(w, "DEX +10", "dex", "65", "55", "10", "1");
	is(w, "STR unaffected", "str", "50", "50", "0", "0");
	w.type("dex_base", "45");
	is(w, "natural DEX 45", "dex", "55", "45", "10", "1");
	w.type("dex_base", "48");
	is(w, "natural DEX 48 rounds to 50", "dex", "60", "50", "10", "1");
	w.type("dex_base", "");
	is(w, "natural DEX emptied is restored", "dex", "60", "50", "10", "1");
	w.S.dex = "85"; w.S.dex_base = "75";
	w.type("dex", "70");
	is(w, "total edited while augmented", "dex", "70", "60", "10", "1");
	/* the ceiling and floor are compared with the natural score */
	Object.assign(w.S, { dex: "90", dex_base: "80", ct_dex_bonus_total: "10", char_creation_lock: "0" });
	w.type("pow", "50");
	if (w.S.dex_over_max_css !== "0" || w.S.dex_natural_over_max_css !== "0") bad("natural DEX 80 with +10 was flagged over the creation ceiling of 80");
	Object.assign(w.S, { dex: "95", dex_base: "85", ct_dex_bonus_total: "10" });
	w.type("pow", "50");
	if (w.S.dex_over_max_css !== "1" || w.S.dex_natural_over_max_css !== "1") bad("natural DEX 85 was not flagged over the ceiling");
	Object.assign(w.S, { dex: "40", dex_base: "10", ct_dex_bonus_total: "30" });
	w.type("pow", "50");
	if (w.S.dex_below_min_css !== "1" || w.S.dex_natural_below_min_css !== "1") bad("natural DEX 10 under cyberware was not flagged below the minimum");
}

if (fails.length) { say(`FAIL — ${fails.length}:`); fails.forEach((f) => say("   " + f)); process.exit(1); }
say("PASS — all eight Characteristics have a natural score and a total: markup, CSS, seeding on open, rounding, modifiers and limits");
