#!/usr/bin/env node
/* Range bands a weapon can attack (Todo 51, ruled 2026-12-21; Volume II, Weapons and Combat): a weapon may fire one band beyond its listed maximum
 * (one penalty die) but cannot attack two or more bands beyond it. A Slug Barrel's range extension counts; a weapon with no maximum is not
 * limited. Executes the worker and fires the real range-button handlers for the fixed first weapon and a repeating weapon row.
 * Usage: node test_weapon_reach.js ghost_of_arcadia.html */
const fs = require("fs");
const html = fs.readFileSync(process.argv[2] || "ghost_of_arcadia.html", "utf8");
const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const say = console.log.bind(console); console.log = () => {};
const H = {};
let S = {};
Object.assign(globalThis, {
	on: (evs, fn) => String(evs).split(/\s+/).filter(Boolean).forEach((e) => { (H[e] = H[e] || []).push(fn); }),
	getAttrs: (ks, cb) => cb(Object.fromEntries(ks.map((k) => [k, S[k] !== undefined ? S[k] : ""]))),
	setAttrs: (o, a, b) => { for (const k in o) S[k] = String(o[k]); const done = typeof a === "function" ? a : b; if (done) done(); },
	getSectionIDs: (s, cb) => cb([]), getSectionIDsOrdered: (s, cb) => cb([]), removeRepeatingRow() {}, generateRowID: () => "-x",
	getTranslationByKey: (k) => k, getTranslationLanguage: () => "en", setTranslation() {}, startRoll() {}, finishRoll() {},
});
let m;
try { m = new Function(worker + "\nreturn { reachableBand, weaponToggleFamilies, weaponModBarrelLabel, computeWeaponDice, deriveWeaponTags };")(); }
catch (e) { say("FAIL — worker threw at load:\n  " + e.message); process.exit(1); }
const fails = [];
const eq = (g, w, what) => { if (JSON.stringify(g) !== JSON.stringify(w)) fails.push(`${what}: got ${JSON.stringify(g)} want ${JSON.stringify(w)}`); };
const slug = m.weaponModBarrelLabel.slug_barrel;

eq(m.weaponToggleFamilies.range.kind, "reach_set", "the range buttons check the weapon's reach");
eq([["short", "S"], ["medium", "S"], ["long", "S"], ["extreme", "S"], ["extreme", "M"], ["extreme", "L"], ["extreme", "X"]].map(([b, mx]) => m.reachableBand(b, mx, "")),
	["short", "medium", "medium", "medium", "long", "extreme", "extreme"], "one band past the maximum is the farthest a weapon reaches");
eq([m.reachableBand("long", "S", slug), m.reachableBand("extreme", "S", slug), m.reachableBand("long", "S", "Silencer")], ["long", "long", "medium"], "a Slug Barrel adds its extension; another barrel does not");
eq([m.reachableBand("extreme", "", ""), m.reachableBand("", "S", ""), m.reachableBand("extreme", "short", "")], ["extreme", "short", "medium"], "no maximum means no limit; a blank band is Short; a written-out maximum is read too");

const scopes = [
	{ name: "weapon1", band: "weapon1_mdr_range_band", max: "weapon1_mdr_max_range", barrel: "weapon1_mdr_barrel", ev: (b) => `clicked:weapon1-range-${b}`, src: "" },
	{ name: "repeating", band: "repeating_weaponsmdr_-r_weapon_range_band_mdr", max: "repeating_weaponsmdr_-r_weapon_max_range_mdr", barrel: "repeating_weaponsmdr_-r_weapon_barrel_mdr",
		ev: (b) => `clicked:repeating_weaponsmdr:weapon-range-${b}`, src: "repeating_weaponsmdr_-r_weapon-x" },
];
scopes.forEach((sc) => {
	const click = (b) => { const hs = H[sc.ev(b)] || []; if (!hs.length) fails.push(`no handler for ${sc.ev(b)}`); hs.forEach((h) => h({ sourceAttribute: sc.src })); return S[sc.band]; };
	S = { [sc.band]: "short", [sc.max]: "S", [sc.barrel]: "" };
	eq(click("md"), "medium", `${sc.name}: one band past a Short maximum is allowed`);
	eq(click("ln"), "medium", `${sc.name}: two bands past is refused`);
	eq(click("ex"), "medium", `${sc.name}: three bands past is refused`);
	eq(click("en"), "engaged", `${sc.name}: a closer band is always allowed`);
	S[sc.barrel] = slug; eq(click("ln"), "long", `${sc.name}: a Slug Barrel reaches one band further`);
	S = { [sc.band]: "short", [sc.max]: "", [sc.barrel]: "" }; eq(click("ex"), "extreme", `${sc.name}: no maximum, no limit`);
});
/* the dice follow the reachable band: a stored band out of reach costs the one allowed penalty die, never more */
const tags = m.deriveWeaponTags({ weapon1_mdr_range_band: "extreme", weapon1_mdr_max_range: "S", weapon1_mdr_category: "rifle" }, "weapon1", "", {});
eq([tags.range, m.computeWeaponDice(tags).penaltyDice], ["medium", 1], "a stored band out of reach is read as the farthest reachable one");

if (fails.length) { say("FAIL (" + fails.length + ")\n  - " + fails.join("\n  - ")); process.exit(1); }
say("PASS — a weapon reaches one band past its maximum and no further (Slug Barrel counts; no maximum, no limit), in both scopes");
