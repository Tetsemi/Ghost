#!/usr/bin/env node
/*
 * Ghost of Arcadia — the Perks and Flaws tabs merged into one Perks & Flaws tab (Todo 24 step d, 2026-12-23).
 *
 * The UI restructure ruled (2026-08-17/18) one tab, Flaws above Perks, with an alias for the retired stored tab value.
 * Kameron confirmed on 2026-12-23 that both sections stay visible after the Character Creation Lock (the 2026-12-19
 * ruling), replacing the plan to hide the Perks section. The tab keeps the perks value and act_perks button; the two
 * sections keep the old tab classes inside it, so their CSS is unchanged.
 *   B  the tab bar: act_perks labelled by perks_flaws_tab-u, no act_flaws; tabList has perks and not flaws
 *   M  one .sheet-perks-flaws tab and no old Perks or Flaws tab; inside it a .sheet-flaws wrapper then a .sheet-perks
 *      wrapper, as its direct children, each holding every row of its DataMap and its slot flags
 *   C  the CSS (comments stripped): perks and flaws both show the merged tab, flaws lights act_perks, no rule shows
 *      an old tab or names act_flaws, and nothing hides either section
 *   W  executing the worker: clicking the merged button recomputes the Flaws as well as the Perks
 *   T  the button's label
 *
 * Usage: node test_perks_flaws_merge.js ghost_of_arcadia.html [ghost_of_arcadia.css]
 */
const fs = require("fs"), nodePath = require("path");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const cssPath = process.argv[3] || nodePath.join(nodePath.dirname(htmlPath), "ghost_of_arcadia.css");
const html = fs.readFileSync(htmlPath, "utf8").replace(/\r/g, "");
const css = fs.readFileSync(cssPath, "utf8").replace(/\r/g, "").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ");
const TR = JSON.parse(fs.readFileSync(nodePath.join(nodePath.dirname(htmlPath), "translation.json"), "utf8"));
const js = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const markup = html.slice(0, html.indexOf('<script type="text/worker">')).replace(/<!--[\s\S]*?-->/g, "");
const fails = [];
const check = (n, ok, d) => { if (!ok) fails.push(`${n}${d ? ` — ${d}` : ""}`); };

/* B */
const btn = (n) => (markup.match(new RegExp(`<button type="action" name="act_${n}" data-i18n="([^"]+)"`)) || [])[1];
check("B1 act_perks is labelled by perks_flaws_tab-u", btn("perks") === "perks_flaws_tab-u", btn("perks"));
check("B2 act_flaws is gone", btn("flaws") === undefined);
const tabList = ((js.match(/const tabList = \[([^\]]*)\]/) || [])[1] || "").match(/"[^"]+"/g) || [];
check("B3 tabList has perks and not flaws", tabList.includes('"perks"') && !tabList.includes('"flaws"'));

/* M */
check("M1 one Perks & Flaws tab", (markup.match(/class="sheet-tab-content sheet-perks-flaws"/g) || []).length === 1);
check("M2 no old Perks or Flaws tab", !/class="sheet-tab-content sheet-(perks|flaws)"/.test(markup));
const start = markup.indexOf('<div class="sheet-tab-content sheet-perks-flaws">');
const tab = markup.slice(start, markup.indexOf('<div class="sheet-tab-content', start + 10));
const lines = tab.split("\n");
const nest = (i) => { const before = lines.slice(0, i).join("\n"); return (before.match(/<div\b/g) || []).length - (before.match(/<\/div>/g) || []).length; };
const iF = lines.findIndex((l) => /<div class="sheet-flaws">/.test(l)), iP = lines.findIndex((l) => /<div class="sheet-perks">/.test(l));
check("M3 Flaws then Perks, both direct children of the tab", iF > 0 && iP > iF && nest(iF) === 1 && nest(iP) === 1, `${iF},${iP} nest ${nest(iF)},${nest(iP)}`);
const flawPart = lines.slice(iF, iP).join("\n"), perkPart = lines.slice(iP).join("\n");
const keys = (map) => { const m = js.match(new RegExp(`const ${map} = \\{([\\s\\S]*?)\\n\\};`)); return m ? [...m[1].matchAll(/^\t([a-z0-9_]+): \{/gm)].map((x) => x[1]) : []; };
const flawKeys = keys("flawDataMap"), perkKeys = keys("perkDataMap");
check("M4 the DataMaps were read", flawKeys.length > 10 && perkKeys.length > 10, `${flawKeys.length} flaws, ${perkKeys.length} perks`);
const missF = flawKeys.filter((k) => !flawPart.includes(`name="attr_flaw_${k}"`)), missP = perkKeys.filter((k) => !perkPart.includes(`name="attr_perk_${k}"`));
check("M5 every Flaw row is in the Flaws section", !missF.length, missF.join(", "));
check("M6 every Perk row is in the Perks section", !missP.length, missP.join(", "));
check("M7 the slot flags stay with their sections", flawPart.includes('name="attr_flaw_slots_full"') && perkPart.includes('name="attr_perk_slots_full"'));

/* C */
const P = ".ui-dialog .tab-content .charsheet ";
check("C1 perks shows the merged tab", css.includes(`${P}.sheet-tab-controller[value="perks"] ~ .sheet-perks-flaws`));
check("C2 flaws shows the merged tab", css.includes(`${P}.sheet-tab-controller[value="flaws"] ~ .sheet-perks-flaws`));
check("C3 flaws lights act_perks", css.includes(`${P}.sheet-tab-controller[value="flaws"] ~ .sheet-tab-buttons button[name="act_perks"]`));
check("C4 no rule shows an old tab or names act_flaws", !/sheet-tab-controller\[value="(perks|flaws)"\] ~ \.sheet-(perks|flaws)\b(?!-)/.test(css) && !css.includes("act_flaws"));
const hidesSection = (css.match(/[^{}]*\{[^}]*display: none[^}]*\}/g) || []).some((r) => /\.sheet-(perks|flaws)(?![-\w])\s*(,|\{)/.test(r.split("{")[0] + "{"));
check("C5 nothing hides the Perks or Flaws section", !hidesSection);

/* W */
const quiet = { log: console.log, warn: console.warn };
console.log = () => {}; console.warn = () => {};
const H = {}; const S = {}; const q = []; let reads = null;
const dispatch = (k, v) => (H[`change:${k}`] || []).forEach((h) => h({ sourceAttribute: k, newValue: v, sourceType: "sheetworker", triggerName: `change:${k}` }));
Object.assign(globalThis, {
	on: (e, f) => String(e).split(/\s+/).filter(Boolean).forEach((x) => (H[x] = H[x] || []).push(f)),
	getAttrs: (k, c) => { if (reads) reads.push(k); q.push(() => c(Object.fromEntries(k.map((x) => [x, S[x] !== undefined ? S[x] : ""])))); },
	setAttrs: (o, a, b) => {
		const done = typeof a === "function" ? a : b, silent = a && typeof a === "object" && a.silent;
		q.push(() => { const ch = Object.keys(o).filter((k) => String(S[k] === undefined ? "" : S[k]) !== String(o[k])); Object.assign(S, o); if (!silent) ch.forEach((k) => dispatch(k, o[k])); if (done) done(); });
	},
	getSectionIDs: (s, c) => q.push(() => c([])), getSectionIDsOrdered: (s, c) => q.push(() => c([])), removeRepeatingRow() {},
	generateRowID: () => "-x", getTranslationByKey: (k) => TR[k] || false, getTranslationLanguage: () => "en", setTranslation() {},
	startRoll() {}, finishRoll() {},
});
const drain = () => { let n = 0; while (q.length && n < 300000) { q.shift()(); n++; } };
new Function(js)();
const finish = () => {
	console.log = quiet.log; console.warn = quiet.warn;
	/* each recalc reads one attr beside its checkboxes that buildPerksFlawsSummary does not: the Perks flaw_selected_count, the Flaws xpledger_flaws_gain */
	const readsAll = (prefix, ks, ledger) => reads.some((r) => r.includes(ledger) && ks.every((k) => r.includes(`${prefix}_${k}`)));
	check("W1 clicking the merged button recomputes the Perks", readsAll("perk", perkKeys, "flaw_selected_count"));
	check("W2 clicking the merged button recomputes the Flaws", readsAll("flaw", flawKeys, "xpledger_flaws_gain"));
	check("W3 nothing listens for the retired clicked:flaws", !H["clicked:flaws"]);
	report();
};
(H["sheet:opened"] || []).forEach((h) => h({}));
drain();
setTimeout(() => {
	drain();
	reads = [];
	(H["clicked:perks"] || []).forEach((h) => h({ triggerName: "clicked:perks", sourceAttribute: "perks" }));
	drain();
	finish();
}, 1500);

/* T */
check("T1 the button reads Perks & Flaws", TR["perks_flaws_tab-u"] === "Perks & Flaws");

function report() {
	if (fails.length) {
		console.log(`FAIL test_perks_flaws_merge: ${fails.length} problem(s)`);
		fails.forEach((f) => console.log("  " + f));
		process.exit(1);
	}
	console.log("PASS test_perks_flaws_merge: one Perks & Flaws tab, Flaws above Perks, opens for a stored perks or flaws, and its button recomputes both");
	process.exit(0);
}
