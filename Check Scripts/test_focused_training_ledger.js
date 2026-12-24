#!/usr/bin/env node
/*
 * Ghost of Arcadia — the XP Ledger records Focused Training (Todo 79; Volume II, Downtime, Focused Training).
 *
 * Focused Training costs XP equal to an attribute's natural value for +5 to it. The sheet records the XP; the player raises the
 * attribute's natural value. Executes the real Ledger and XP-remaining watchers with Roll20 stubs:
 *   F1  the Ledger offers an "XP -> Attribute" reason (xp_attribute) with a translation key
 *   F2  Ledger rows set to xp_attribute sum into xpledger_attribute_cost, and only those rows
 *   F3  XP Pool Remaining subtracts xpledger_attribute_cost, and changing it fires the recalc
 *   F4  the XP Point Tracker shows the total (attr_xpledger_attribute_cost) with a translated label
 *
 * Usage: node test_focused_training_ledger.js ghost_of_arcadia.html
 */
const fs = require("fs"), nodePath = require("path");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const html = fs.readFileSync(htmlPath, "utf8").replace(/\r/g, "");
const TR = JSON.parse(fs.readFileSync(nodePath.join(nodePath.dirname(htmlPath), "translation.json"), "utf8"));
const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const say = console.log.bind(console); console.log = () => {};
const H = {};
let S = {};
let rows = [];
const dispatch = (attr, val, src) => {
	const m = attr.match(/^(repeating_[a-z0-9]+)_[^_]+_(.+)$/);
	const evs = m ? [`change:${m[1]}:${m[2]}`, `change:${m[1]}`] : [`change:${attr}`];
	evs.forEach((e) => (H[e] || []).forEach((h) => h({ sourceAttribute: attr, newValue: val, sourceType: src })));
};
Object.assign(globalThis, {
	on: (evs, fn) => String(evs).split(/\s+/).filter(Boolean).forEach((e) => { (H[e] = H[e] || []).push(fn); }),
	getAttrs: (ks, cb) => cb(Object.fromEntries(ks.map((k) => [k, S[k] !== undefined ? S[k] : ""]))),
	setAttrs: (o, a, b) => {
		const silent = a && typeof a === "object" && a.silent;
		const changed = Object.keys(o).filter((k) => S[k] !== String(o[k]));
		for (const k in o) S[k] = String(o[k]);
		if (!silent) changed.forEach((k) => dispatch(k, String(o[k]), "sheetworker"));
		const d = typeof a === "function" ? a : b; if (d) d();
	},
	getSectionIDs: (s, cb) => cb(s === "repeating_ledger" ? rows.slice() : []), getSectionIDsOrdered: (s, cb) => cb(s === "repeating_ledger" ? rows.slice() : []),
	removeRepeatingRow() {}, generateRowID: () => "-x", getTranslationByKey: (k) => TR[k] !== undefined ? TR[k] : k,
	getTranslationLanguage: () => "en", setTranslation() {}, startRoll() {}, finishRoll() {},
});
try { new Function(worker)(); }
catch (e) { say("FAIL — worker threw at load:\n  " + e.message); process.exit(1); }
const fails = [];
const eq = (got, want, what) => { if (String(got) !== String(want)) fails.push(`${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`); };

/* F1, F4 — markup */
const opt = html.match(/<option value="xp_attribute" data-i18n="([^"]+)">/);
if (!opt) fails.push("F1: the Ledger has no xp_attribute option with a data-i18n key");
else if (TR[opt[1]] === undefined) fails.push(`F1: ${opt[1]} is not in translation.json`);
const tot = html.match(/data-i18n="([^"]+)">[^<]*<\/div>\s*<input[^>]*name="attr_xpledger_attribute_cost"/);
if (!tot) fails.push("F4: the XP Point Tracker has no labelled attr_xpledger_attribute_cost row");
else if (TR[tot[1]] === undefined) fails.push(`F4: ${tot[1]} is not in translation.json`);

/* F2, F3 — a character with 100 XP gained, a 60 XP Focused Training row, a 20 XP Spells row and a 15 XP Skill row */
rows = ["-a", "-b", "-c"];
S = {
	char_creation_lock: "1", background_xp: "0",
	"repeating_ledger_-a_ledger_choice": "xp_gained",   "repeating_ledger_-a_ledger_choice_value": "100",
	"repeating_ledger_-b_ledger_choice": "xp_attribute", "repeating_ledger_-b_ledger_choice_value": "60",
	"repeating_ledger_-c_ledger_choice": "xp_spells",    "repeating_ledger_-c_ledger_choice_value": "20",
};
dispatch("repeating_ledger_-b_ledger_choice_value", "60", "player");
eq(S.xpledger_attribute_cost, 60, "F2 the Focused Training row sums into xpledger_attribute_cost");
eq(S.xpledger_spells_cost, 20, "F2 the Spells row stays in its own total");
eq(S.xp_remaining, 20, "F3 XP Pool Remaining (100 gained - 60 attribute - 20 spells)");

S["repeating_ledger_-b_ledger_choice"] = "0";
dispatch("repeating_ledger_-b_ledger_choice", "0", "player");
eq(S.xpledger_attribute_cost, 0, "F2 clearing the reason clears the total");
eq(S.xp_remaining, 80, "F3 XP Pool Remaining after clearing it");

if (fails.length) { say("FAIL (" + fails.length + ")\n  - " + fails.join("\n  - ")); process.exit(1); }
say("PASS — the XP Ledger records Focused Training as XP -> Attribute, totals it and takes it from XP Pool Remaining");
