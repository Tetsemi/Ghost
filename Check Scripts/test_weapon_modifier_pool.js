#!/usr/bin/env node
/* Weapon gear modifiers inside the ±20 pool (Todo 102, ruled by Kameron 2026-12-24; Volume I, Chapter 9, 9.3 One Pool, One Total).
 * Aim, range and Smartlink (a weapon's computed hit) are ordinary modifiers: they join the manual value inside the ±20 before the
 * exceptional penalties, and the total is never worse than -30. Each weapon stores its capped hit (its whole modifier less
 * dice_modifier_checkbox), and its roll strings add @{dice_modifier_checkbox} plus the capped hit.
 *   P1  executed: recalcDiceModifier writes the capped hit of weapon1 and of the rows of both weapon sections (the book's examples)
 *   P2  markup: no roll string adds a computed hit; every weapon attack adds the capped hit to its success, hard, extreme and modifier
 *       fields; each weapon scope declares its capped hit input once
 *   P3  executed: every writer of a computed hit (the on-open init, both summary watchers, the Smartlink fan-out, weapon1's summary and
 *       the preset apply) leaves the capped hit recomputed, and afterAllSets refreshes it on open
 *   P4  the preset blank resets the capped hit with the computed hit
 * Usage: node test_weapon_modifier_pool.js ghost_of_arcadia.html */
const fs = require("fs");
const html = fs.readFileSync(process.argv[2] || "ghost_of_arcadia.html", "utf8").replace(/\r/g, "");
const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const say = console.log.bind(console); console.log = () => {};
const fails = [];
const eq = (g, w, what) => { if (JSON.stringify(g) !== JSON.stringify(w)) fails.push(`${what}: got ${JSON.stringify(g)} want ${JSON.stringify(w)}`); };

const H = {};
let S = {};
let ROWS = {};
Object.assign(globalThis, {
	on: (evs, fn) => String(evs).split(/\s+/).filter(Boolean).forEach((e) => { (H[e] = H[e] || []).push(fn); }),
	getAttrs: (ks, cb) => cb(Object.fromEntries(ks.map((k) => [k, S[k] !== undefined ? S[k] : ""]))),
	setAttrs: (o, a, b) => { for (const k in o) S[k] = String(o[k]); const done = typeof a === "function" ? a : b; if (done) done(); },
	getSectionIDs: (s, cb) => cb((ROWS[s] || []).slice()), getSectionIDsOrdered: (s, cb) => cb((ROWS[s] || []).slice()),
	removeRepeatingRow() {}, generateRowID: () => "-x",
	getTranslationByKey: (k) => k, getTranslationLanguage: () => "en", setTranslation() {}, startRoll() {}, finishRoll() {},
});
let m;
try {
	m = new Function(worker + "\nreturn { recalcDiceModifier, initWeaponComputedAttrs, recalcWeaponSmartlink, refreshWeapon1Summary,"
		+ " registerWeaponManualWatchers, buildWeaponPresetBlank, weaponDataMap,"
		+ " WEAPON_HIT_SECTIONS: typeof WEAPON_HIT_SECTIONS === 'undefined' ? null : WEAPON_HIT_SECTIONS };")();
} catch (e) { say("FAIL — worker threw at load:\n  " + e.message); process.exit(1); }

const SM = "repeating_weaponsmdr_-s_", MA = "repeating_weaponmanual_-m_";
eq(m.WEAPON_HIT_SECTIONS, ["repeating_weaponsmdr", "repeating_weaponmanual"], "the capped hit covers both weapon sections");

/* ── P1: the pool ── */
const pool = (st, hit) => {
	ROWS = { repeating_weaponsmdr: ["-s"], repeating_weaponmanual: ["-m"] };
	S = Object.assign({ dice_modifier_manual: "0", major_wounds_checkbox: "0", hp: "20", pulphp_max: "20", strain: "20", strain_max: "20",
		weapon1_mdr_computed_hit: String(hit), [SM + "weapon_computed_hit_mdr"]: String(hit), [MA + "weapon_computed_hit_mdr"]: String(hit) }, st);
	m.recalcDiceModifier();
	const g = Number(S.dice_modifier_checkbox);
	const c = [S.weapon1_mdr_capped_hit, S[SM + "weapon_capped_hit_mdr"], S[MA + "weapon_capped_hit_mdr"]].map(Number);
	if (new Set(c).size !== 1) fails.push(`P1: weapon1 and the two sections disagree: ${JSON.stringify(c)}`);
	return [g, c[0], g + c[0]];
};
const ill = { hp: "9", strain: "9", major_wounds_checkbox: "1" };
eq(pool({ dice_modifier_manual: "20" }, 30), [20, 0, 20], "P1 book: +20 button, Smartlink, Quick Aim, Short totals +20 (skill 60 rolls 80, not 110)");
eq(pool(Object.assign({ dice_modifier_manual: "-20" }, ill), -20), [-30, 0, -30], "P1 book: -20 button, Extreme, all three conditions totals -30 (skill 60 rolls 30, not 10)");
eq(pool({}, 30), [0, 20, 20], "P1: gear alone is held to +20");
eq(pool({}, 0), [0, 0, 0], "P1: no gear, no capped hit");
eq(pool({ dice_modifier_manual: "-20" }, 10), [-20, 10, -10], "P1: gear offsets the button inside the pool");
eq(pool({ hp: "9" }, 30), [-10, 20, 10], "P1: the exceptional penalty comes after the cap");
eq(pool(ill, 20), [-30, 20, -10], "P1: gear lifts a weapon off the -30 floor of the sheet-wide value");
eq(pool({ dice_modifier_manual: "10" }, -20), [10, -20, -10], "P1: a penalty from range counts inside the pool");
eq(pool({}, ""), [0, 0, 0], "P1: an unset computed hit counts as 0");

/* ── P2: markup ── */
const rollBtns = [...html.matchAll(/<button type="roll"[^>]*name="(roll_[^"]+)"[^>]*value="([^"]*)"/g)];
rollBtns.forEach(([, n, v]) => { if (/computed_hit/.test(v)) fails.push(`P2: ${n} still adds a computed hit`); });
const attacks = rollBtns.filter(([, , v]) => /capped_hit/.test(v));
eq(attacks.length, 6, "P2: six weapon attack buttons read a capped hit (weapon1, the preset rows, the manual rows; Impaling and not)");
attacks.forEach(([, n, v]) => {
	const cap = v.match(/@\{(weapon1_mdr_capped_hit|weapon_capped_hit_mdr)\}/)[0];
	const sum = `@{dice_modifier_checkbox}+${cap}+`;
	["success", "hard", "extreme"].forEach((f) => {
		const field = (v.match(new RegExp(`\\{\\{${f}=(.*?)\\}\\}(?= \\{\\{|$)`)) || [])[1] || "";
		if (!field.includes(sum)) fails.push(`P2: ${n} {{${f}}} does not add the button and the capped hit: ${field}`);
	});
	if (!v.includes(`{{modifier=[[0 + @{dice_modifier_checkbox} + ${cap}]]}}`)) fails.push(`P2: ${n} {{modifier}} does not show the weapon's whole pool`);
});
const scopeOf = (cls) => { const i = html.indexOf(`<fieldset class="${cls}">`); return html.slice(i, html.indexOf("</fieldset>", i)); };
[["repeating_weaponsmdr", scopeOf("repeating_weaponsmdr"), "attr_weapon_capped_hit_mdr"],
	["repeating_weaponmanual", scopeOf("repeating_weaponmanual"), "attr_weapon_capped_hit_mdr"],
	["weapon1", html, "attr_weapon1_mdr_capped_hit"]].forEach(([n, seg, a]) => {
	eq((seg.match(new RegExp(`<input type="hidden" name="${a}" value="0"/>`, "g")) || []).length, 1, `P2: ${n} declares ${a} once, default 0`);
});

/* ── P3: every writer of a computed hit leaves the capped hit recomputed ── */
const STALE = "99";
const base = () => ({ dice_modifier_manual: "0", major_wounds_checkbox: "0", hp: "20", pulphp_max: "20", strain: "20", strain_max: "20",
	cw_smartlink_installed: "1" });
const gear = (p, w1) => w1
	? { weapon1_mdr_aim: "quick", weapon1_mdr_range_band: "short", weapon1_mdr_mod_internal: "smartlink", weapon1_mdr_mode: "ss", weapon1_mdr_capped_hit: STALE }
	: { [p + "weapon_aim_mdr"]: "quick", [p + "weapon_range_band_mdr"]: "short", [p + "weapon_mod_internal_mdr"]: "smartlink", [p + "weapon_mode_mdr"]: "ss",
		[p + "weapon_capped_hit_mdr"]: STALE };
const fire = (ev, src, extra) => { const hs = H[ev] || []; if (!hs.length) fails.push(`P3: no handler for ${ev}`); hs.forEach((h) => h(Object.assign({ sourceAttribute: src }, extra || {}))); };
const writer = (name, setup, run, read) => {
	ROWS = { repeating_weaponsmdr: ["-s"], repeating_weaponmanual: ["-m"] };
	S = Object.assign(base(), setup);
	try { run(); } catch (e) { fails.push(`P3: ${name} threw: ${e.message}`); return; }
	const hit = Number(S[read.replace("capped", "computed")]);
	if (!(hit > 0)) fails.push(`P3: ${name} wrote no positive computed hit (${hit}); the test set-up no longer gives the weapon any gear`);
	eq(S[read], String(Math.min(20, hit)), `P3: ${name} writes a computed hit of ${hit} and leaves the capped hit recomputed`);
};
writer("initWeaponComputedAttrs (on open)", gear(SM), () => m.initWeaponComputedAttrs(), SM + "weapon_capped_hit_mdr");
writer("recalcWeaponSmartlink", gear(MA), () => m.recalcWeaponSmartlink("repeating_weaponmanual"), MA + "weapon_capped_hit_mdr");
writer("refreshWeapon1Summary", gear("", true), () => m.refreshWeapon1Summary(), "weapon1_mdr_capped_hit");
writer("the preset row summary watcher", gear(SM), () => fire("change:repeating_weaponsmdr:weapon_aim_mdr", SM + "weapon_aim_mdr"), SM + "weapon_capped_hit_mdr");
m.registerWeaponManualWatchers();
writer("the manual row summary watcher", gear(MA), () => fire("change:repeating_weaponmanual:weapon_aim_mdr", MA + "weapon_aim_mdr"), MA + "weapon_capped_hit_mdr");
{
	const key = Object.keys(m.weaponDataMap).find((k) => m.weaponDataMap[k].category === "handgun");
	const ev = Object.keys(H).find((e) => /^change:repeating_weaponsmdr:weapon_preset_handgun/.test(e));
	if (!key || !ev) fails.push(`P3: no handgun preset (${key}) or preset watcher (${ev}) to fire`);
	else writer(`the preset apply (${key})`, Object.assign(gear(SM), { [ev.split(":")[2].replace(/^/, SM)]: key }),
		() => fire(ev, SM + ev.split(":")[2], { newValue: key }), SM + "weapon_capped_hit_mdr");
}
{
	const code = worker.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
	const aas = (code.match(/const afterAllSets = \(\) => \{([\s\S]*?)\n\t\t\};/) || [])[1] || "";
	if (!/\brecalcDiceModifier\(\)/.test(aas)) fails.push("P3: afterAllSets does not call recalcDiceModifier, so a stored character's capped hits stay 0 on open");
}

/* ── P4: the preset blank ── */
{
	const blank = m.buildWeaponPresetBlank("repeating", SM);
	eq([blank[SM + "weapon_computed_hit_mdr"], blank[SM + "weapon_capped_hit_mdr"]], ["0", "0"], "P4: the preset blank resets the computed and the capped hit");
}

if (fails.length) { say("FAIL (" + fails.length + ")\n  - " + fails.join("\n  - ")); process.exit(1); }
say("PASS — weapon gear modifiers sit inside the ±20 pool: capped hits for weapon1 and both sections, 6 attack buttons, every writer recomputes, refreshed on open");
