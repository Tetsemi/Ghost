#!/usr/bin/env node
/*
 * Ghost of Arcadia — gear preset equivalence test (Todo 108).
 *
 * The 17 Gear tab sections each had their own apply, static apply and init functions and their own watchers. Todo 108 drives them
 * from one table (gearPresetSections). This test runs the worker, picks every preset of every section, then an empty preset, on each
 * static row and on a repeating row, through the change events the sheet registers, and runs the sheet-open path for a character
 * holding a preset in every row (and an empty MedTech and Strain row with no roll toggle). It records every setAttrs write in order.
 * Saved before the change and checked after it, identical output proves the table changed nothing; kept in the gate, it fails on any
 * later change to what a gear preset writes until the baseline is saved again on purpose.
 *
 * The sections are listed in this test, not read from gearPresetSections, so the same list ran against the sheet before the change.
 * The test fails if a listed preset select is missing from the markup, or if the markup holds a preset select inside a listed
 * section's repeating fieldset or static rows that the list does not name.
 *
 * Usage: node difftest_gear_presets.js <html> [--print | --save baseline.json | --check baseline.json]
 */
const fs = require("fs");
const path = require("path");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const mode = process.argv[3] || "--print";
const file = process.argv[4];
const html = fs.readFileSync(htmlPath, "utf8").replace(/\r/g, "");
const TR = JSON.parse(fs.readFileSync(path.join(path.dirname(htmlPath), "translation.json"), "utf8"));
const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];

/* The 17 sections: the static preset attr pattern, the repeating section and its preset field, and the DataMap. */
const SECTIONS = [
	["armor", "armorDataMap", 2, "armor{n}_preset_mdr", "repeating_armorsmdr", "armor_preset_mdr"],
	["clothing", "clothingDataMap", 2, "clothing{n}_preset", "repeating_clothinggear", "clothing_preset"],
	["disguise", "disguiseGearDataMap", 2, "disguise{n}_preset", "repeating_disguisegear", "disguise_preset"],
	["bypass", "bypassToolsDataMap", 2, "bypass{n}_preset", "repeating_bypassgear", "bypass_preset"],
	["comms", "commsDataMap", 2, "comms{n}_preset", "repeating_commsgear", "comms_preset"],
	["omnidevice", "omniDevicesDataMap", 2, "omnidevice{n}_preset", "repeating_omnidevicegear", "omnidevice_preset"],
	["surveillance", "surveillanceDataMap", 2, "surveillance{n}_preset", "repeating_surveillancegear", "surveillance_preset"],
	["arcanesupply", "arcaneSuppliesDataMap", 2, "arcanesupply{n}_preset", "repeating_arcanesupplygear", "arcanesupply_preset"],
	["medtech", "medtechDataMap", 0, null, "repeating_medtechgear", "medtech_preset"],
	["strain", "strainCompoundsDataMap", 0, null, "repeating_straingear", "strain_preset"],
	["pharma", "pharmaceuticalsDataMap", 0, null, "repeating_pharmagear", "pharma_preset"],
	["utility", "utilityGearDataMap", 2, "utility{n}_preset", "repeating_utilitygear", "utility_preset"],
	["survival", "survivalGearDataMap", 2, "survival{n}_preset", "repeating_survivalgear", "survival_preset"],
	["entertainment", "entertainmentDataMap", 2, "entertainment{n}_preset", "repeating_entertainmentgear", "entertainment_preset"],
	["bots", "botsDataMap", 2, "bots{n}_preset", "repeating_botsgear", "bots_preset"],
	["drones", "dronesDataMap", 2, "drones{n}_preset", "repeating_dronesgear", "drones_preset"],
	["omnideck", "omnidecksDataMap", 0, null, "repeating_omnidecksmdr", "omnideck_preset"],
];
const ROW = "-gp1";

/* The list against the markup: every listed preset select exists, as a static row and in its repeating fieldset. */
const missing = [];
for (const [key, , statics, staticPat, rep, field] of SECTIONS) {
	for (let n = 1; n <= statics; n++) if (!html.includes(`name="attr_${staticPat.replace("{n}", n)}"`)) missing.push(`${key}: static row ${n}`);
	const fs0 = html.indexOf(`<fieldset class="${rep}"`);
	if (fs0 < 0) { missing.push(`${key}: no fieldset ${rep}`); continue; }
	const body = html.slice(fs0, html.indexOf("</fieldset>", fs0));
	if (!body.includes(`name="attr_${field}"`)) missing.push(`${key}: no ${field} select in ${rep}`);
	const extra = [...body.matchAll(/<select[^>]*name="attr_(\w*preset\w*)"/g)].map((m) => m[1]).filter((n) => n !== field);
	if (extra.length) missing.push(`${key}: unlisted preset select(s) in ${rep}: ${extra.join(", ")}`);
}
if (missing.length) { console.log("FAIL — the section list and the markup disagree:\n   " + missing.join("\n   ")); process.exit(1); }

let S = {};
let log = [];
const H = {};
let queue = [];
const drain = () => { let n = 0; while (queue.length) { if (++n > 100000) throw new Error("callback loop"); queue.shift()(); } };
const fire = (attr, sourceType = "player") => {
	const m = attr.match(/^repeating_([a-z]+)_[^_]+_(.+)$/);
	const evs = m ? [`change:repeating_${m[1]}:${m[2]}`, `change:repeating_${m[1]}`] : [`change:${attr}`];
	for (const e of evs) for (const h of H[e] || []) h({ sourceAttribute: attr, newValue: S[attr], previousValue: undefined, sourceType });
};
const sandbox = {
	on: (evs, fn) => String(evs).split(/\s+/).filter(Boolean).forEach((e) => { (H[e] = H[e] || []).push(fn); }),
	getAttrs: (ks, cb) => { const snap = Object.fromEntries(ks.map((k) => [k, S[k]])); queue.push(() => cb(snap)); },
	setAttrs: (o, a, b) => {
		const silent = a && typeof a === "object" && a.silent;
		const changed = Object.keys(o).filter((k) => S[k] !== String(o[k]));
		/* a Change Log row's time is the clock's (Todo 57: a rules update to an owned gear item is logged on open), so it is recorded as a placeholder */
		for (const k of Object.keys(o)) { S[k] = String(o[k]); log.push([k, /_log_(time|when)$/.test(k) ? "<clock>" : String(o[k])]); }
		const done = typeof a === "function" ? a : b;
		queue.push(() => { if (!silent) changed.forEach((k) => fire(k, "sheetworker")); if (done) done(); });
	},
	getSectionIDs: (sec, cb) => queue.push(() => cb(S.__rows[sec] || [])),
	getSectionIDsOrdered: (sec, cb) => queue.push(() => cb(S.__rows[sec] || [])),
	removeRepeatingRow() {}, generateRowID: () => "-new",
	getTranslationByKey: (k) => (TR[k] !== undefined ? TR[k] : false), getTranslationLanguage: () => "en", setTranslation() {},
	startRoll() {}, finishRoll() {}, getActiveCharacterId: () => "-char",
};
Object.assign(globalThis, sandbox);
const say = console.log.bind(console);
console.log = () => {};
let W;
try {
	W = new Function(worker + "\nreturn { " + [...new Set(SECTIONS.map((s) => s[1]))].join(", ") + ", skillDataMap, initializeSheetOnOpen: typeof initializeSheetOnOpen === 'function' ? initializeSheetOnOpen : null, initGear: typeof initGearPresets === 'function' ? initGearPresets : null, initOld: [" +
		["Armor", "Clothing", "Disguise", "Bypass", "Comms", "Omnidevice", "Surveillance", "Arcanesupply", "Medtech", "Strain", "Pharma", "Utility", "Survival", "Entertainment", "Bots", "Drones", "Omnideck"].map((n) => `typeof init${n}Presets === 'function' ? init${n}Presets : null`).join(", ") + "] };")();
} catch (e) { say("FAIL — worker threw at load: " + e.message); process.exit(1); }
drain(); log = [];

const SKILL_SEED = Object.fromEntries(Object.values(W.skillDataMap).filter((d) => d && d.bonus).map((d, i) => [d.bonus, String(30 + (i % 50))]));
const fresh = (extra) => { S = Object.assign({ __rows: {} }, SKILL_SEED, extra || {}); log = []; };
const out = {};

/* ── Picks: every preset, then the empty preset, on every row of every section ── */
for (const [key, mapName, statics, staticPat, rep, field] of SECTIONS) {
	const keys = [...Object.keys(W[mapName]), ""];
	const rows = [...Array.from({ length: statics }, (_, i) => staticPat.replace("{n}", i + 1)), `${rep}_${ROW}_${field}`];
	for (const attr of rows) {
		fresh({ __rows: { [rep]: [ROW] } });
		for (const k of keys) {
			S[attr] = k; log.push(["__pick", `${attr}=${k}`]);
			fire(attr); drain();
		}
		out[`pick ${key} ${attr}`] = log;
	}
}

/* ── Sheet open: a preset in every row, plus empty MedTech and Strain rows with no roll toggle ── */
{
	const seed = { __rows: {} };
	for (const [, mapName, statics, staticPat, rep, field] of SECTIONS) {
		const first = Object.keys(W[mapName])[0];
		for (let n = 1; n <= statics; n++) seed[staticPat.replace("{n}", n)] = first;
		seed.__rows[rep] = [ROW, ROW + "b"];
		seed[`${rep}_${ROW}_${field}`] = Object.keys(W[mapName]).slice(-1)[0];
	}
	fresh(seed);
	if (W.initGear) W.initGear(); else W.initOld.forEach((f) => f && f());
	drain();
	out["open"] = log.slice().sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
}

const text = JSON.stringify(out, null, 0);
if (mode === "--save") { fs.writeFileSync(file, text + "\n"); say(`saved ${Object.keys(out).length} cases, ${Object.values(out).reduce((n, l) => n + l.length, 0)} writes, to ${file}`); process.exit(0); }
if (mode === "--check") {
	const base = JSON.parse(fs.readFileSync(file, "utf8"));
	const diffs = [];
	for (const k of new Set([...Object.keys(base), ...Object.keys(out)])) {
		const a = JSON.stringify(base[k]), b = JSON.stringify(out[k]);
		if (a !== b) {
			const la = base[k] || [], lb = out[k] || [];
			let i = 0; while (i < la.length && i < lb.length && JSON.stringify(la[i]) === JSON.stringify(lb[i])) i++;
			diffs.push(`${k}: first difference at write ${i}: baseline ${JSON.stringify(la[i])} now ${JSON.stringify(lb[i])}`);
		}
	}
	if (diffs.length) { say(`FAIL — ${diffs.length} gear preset case(s) differ from the baseline:`); diffs.slice(0, 20).forEach((d) => say("  - " + d)); process.exit(1); }
	say(`PASS — gear presets: ${Object.keys(out).length} cases, ${Object.values(out).reduce((n, l) => n + l.length, 0)} writes, identical to the baseline`);
	process.exit(0);
}
say(text);
