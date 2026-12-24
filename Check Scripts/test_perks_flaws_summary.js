#!/usr/bin/env node
/*
 * Ghost of Arcadia — the Perks and Flaws group of the Summary Type tab (Todo 22, 2026-12-23).
 *
 * The author ruled (Q9, 2026-12-21) one dedicated Perks and Flaws group in the character summary, independent of Talent
 * Type, showing each pick's XP cost or award and its complete effect, with no activation type invented. Kameron placed it
 * last on Summary Type and ordered it Flaws first, then Perks, each by name (2026-12-23).
 *   M  markup: the section is the By Type group's last, in the type sections' design (collapsible header, body span, "?" drawer)
 *   T  translations: the header and the Flaw, Perk and XP words
 *   W  executing the worker: a Flaw and a Perk list as "Name (Flaw, +N XP)" then "Name (Perk, N XP)", the drawer holds
 *      each pick's full rules text in the same order, the Institutional Weight institution is added, a Flaw the Mundane
 *      rule clears is not listed, the group fills on open, and unticking everything blanks it
 *
 * Usage: node test_perks_flaws_summary.js ghost_of_arcadia.html
 */
const fs = require("fs"), nodePath = require("path");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const html = fs.readFileSync(htmlPath, "utf8").replace(/\r/g, "");
const TR = JSON.parse(fs.readFileSync(nodePath.join(nodePath.dirname(htmlPath), "translation.json"), "utf8"));
const js = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const markup = html.slice(0, html.indexOf('<script type="text/worker">'));
const fails = [];
const check = (n, ok, d) => { if (!ok) fails.push(`${n}${d ? ` — ${d}` : ""}`); };

/* M */
const tab = (markup.match(/<div class="sheet-summary-type">([\s\S]*?)<!-- -------------------------- Cybertech/) || [])[1] || "";
check("M1 the By Type group of the summary was found", tab.length > 1000);
const sections = [...tab.matchAll(/<div class="sheet-section sheet-summary-collapsible">\n\t+<input type="checkbox" class="sheet-summary-toggle" id="([^"]+)"/g)].map((m) => m[1]);
check("M2 the Perks and Flaws section is the tab's last", sections[sections.length - 1] === "sheet-summary-type-perks-flaws", sections.slice(-2).join(", "));
["attr_summary_type_perks_flaws_open", "attr_summary_type_perks_flaws\"", "attr_summary_type_perks_flaws_text_open", "attr_summary_type_perks_flaws_text\""].forEach((n) =>
	check(`M3 the section declares ${n.replace('"', "")}`, tab.includes(`name="${n}`)));
check("M4 the header reads its key", tab.includes('data-i18n="summary_type_perks_flaws-u"'));
check("M5 it has the drawer handle", /<label class="sheet-summary-drawer-handle" for="sheet-summary-type-perks-flaws-text">/.test(tab));

/* T */
check("T1 header", TR["summary_type_perks_flaws-u"] === "Perks & Flaws");
check("T2 words", TR["summary_pf_flaw-u"] === "Flaw" && TR["summary_pf_perk-u"] === "Perk" && TR["summary_pf_xp-u"] === "XP");

/* W */
const quiet = { log: console.log, warn: console.warn };
console.log = () => {}; console.warn = () => {};
const H = {}; let S = {}; const q = [];
const dispatch = (k, v, src = "sheetworker") => (H[`change:${k}`] || []).forEach((h) => h({ sourceAttribute: k, newValue: v, sourceType: src, triggerName: `change:${k}` }));
Object.assign(globalThis, {
	on: (e, f) => String(e).split(/\s+/).filter(Boolean).forEach((x) => (H[x] = H[x] || []).push(f)),
	getAttrs: (k, c) => q.push(() => c(Object.fromEntries(k.map((x) => [x, S[x] !== undefined ? S[x] : ""])))),
	setAttrs: (o, a, b) => {
		const done = typeof a === "function" ? a : b;
		const silent = a && typeof a === "object" && a.silent;
		q.push(() => {
			const changed = Object.keys(o).filter((k) => String(S[k] === undefined ? "" : S[k]) !== String(o[k]));
			Object.assign(S, o);
			if (!silent) changed.forEach((k) => dispatch(k, o[k]));
			if (done) done();
		});
	},
	getSectionIDs: (s, c) => q.push(() => c([])), getSectionIDsOrdered: (s, c) => q.push(() => c([])),
	removeRepeatingRow() {}, generateRowID: () => "-x",
	getTranslationByKey: (k) => TR[k] || false, getTranslationLanguage: () => "en", setTranslation() {},
	startRoll() {}, finishRoll() {},
});
const W = new Function(js + "\n;return { perkDataMap, flawDataMap };")();
const drain = () => { let n = 0; while (q.length && n < 300000) { q.shift()(); n++; } if (q.length) fails.push(`the callback queue did not drain (${q.length} left)`); };
const player = (k, v) => { S[k] = v; dispatch(k, v, "player"); drain(); };
const name = (map, k) => TR[map[k].name];
const rules = (map, k) => TR[map[k].description];
const flawLabel = (k) => `${name(W.flawDataMap, k)} (Flaw, +${W.flawDataMap[k].cost} XP)`;
const perkLabel = (k) => `${name(W.perkDataMap, k)} (Perk, ${W.perkDataMap[k].cost} XP)`;

/* open with a Flaw and a Perk held, and a Mundane character holding an Awakened-only Flaw before the lock */
Object.assign(S, { awakened: "0", char_creation_lock: "0", flaw_cyber_rejection: "1", perk_institutional_weight: "1", perk_institutional_weight_institution: "Halvorsen Group", flaw_soul_flare: "1" });
(H["sheet:opened"] || []).forEach((h) => h({}));
drain();
const list = () => S.summary_type_perks_flaws || "", drawer = () => S.summary_type_perks_flaws_text || "";
check("W1 on open: the Flaw then the Perk, with their XP", list() === `• ${flawLabel("cyber_rejection")}\n• ${perkLabel("institutional_weight")}`, JSON.stringify(list()));
check("W2 the drawer holds each full rules text in the same order", drawer().indexOf(rules(W.flawDataMap, "cyber_rejection")) > -1 && drawer().indexOf(rules(W.perkDataMap, "institutional_weight")) > drawer().indexOf(rules(W.flawDataMap, "cyber_rejection")));
check("W3 the Institutional Weight institution is added to its effect", drawer().includes(`${rules(W.perkDataMap, "institutional_weight")} (Halvorsen Group)`));
check("W4 the Awakened-only Flaw a Mundane character cannot hold is not listed", !list().includes(name(W.flawDataMap, "soul_flare")) && S.flaw_soul_flare === "0");

/* untick both */
player("flaw_cyber_rejection", "0");
check("W5 unticking the Flaw leaves the Perk", list() === `• ${perkLabel("institutional_weight")}`, JSON.stringify(list()));
player("perk_institutional_weight", "0");
check("W6 nothing held blanks the group and the drawer", list() === " " && drawer() === " ", JSON.stringify([list(), drawer()]));

/* two Flaws sort by name, still above a Perk */
player("flaw_distinctive_look", "1");
player("flaw_compulsive_gambler", "1");
const two = [flawLabel("compulsive_gambler"), flawLabel("distinctive_look")].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));
check("W7 Flaws are listed by name", list() === `• ${two.join("\n• ")}`, JSON.stringify(list()));

console.log = quiet.log; console.warn = quiet.warn;
if (fails.length) {
	console.log(`FAIL test_perks_flaws_summary: ${fails.length} problem(s)`);
	fails.forEach((f) => console.log("  " + f));
	process.exit(1);
}
console.log("PASS test_perks_flaws_summary: the Perks and Flaws group lists Flaws then Perks with their XP and full effects, fills on open and empties when nothing is held");
