#!/usr/bin/env node
/* The static weapon1 row refreshes its trait flags on open, as the repeating rows do (Todo 86, 2026-12-26).
 * A weaponDataMap trait list that changes (the Coreline 'Hush' Tranq Rifle lost Scoped) reaches a stored weapon on open:
 * initWeaponComputedAttrs rewrites each repeating row's flags, and initWeapon1ModButtons now rewrites weapon1's.
 *   T1  executed, every weaponDataMap entry: weapon1 stored with the opposite of every flag gets each flag, the drum flag and the
 *       traits display from the entry, and the same values a repeating row gets from initWeaponComputedAttrs
 *   T2  executed: the summary that reads Scoped is recomputed after that write (weapon1's optics read "magnification" only while
 *       the weapon is scoped)
 *   T3  executed: the hidden stored name, written only from the preset, follows a renamed label on open on weapon1 and on a
 *       repeating row (the VexMod 'Hush' Tranq Pistol was labelled Handgun), and so does each card title
 *   T4  executed: a weapon picked before Precision Burst and Unbalanced changed the roll gets its penalty dice and Active line from
 *       them on open, on both kinds of row (Todo 199)
 * Usage: node test_weapon1_traits_on_open.js ghost_of_arcadia.html */
const fs = require("fs");
const html = fs.readFileSync(process.argv[2] || "ghost_of_arcadia.html", "utf8").replace(/\r/g, "");
const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const say = console.log.bind(console); console.log = () => {};
const fails = [];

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
	m = new Function(worker + "\nreturn { initWeapon1ModButtons, initWeaponComputedAttrs, weaponDataMap, weaponPresetSlotBySkill };")();
} catch (e) { say("FAIL — worker threw at load:\n  " + e.message); process.exit(1); }

const FLAGS = ["trait_smartlink", "trait_scoped", "trait_cq", "trait_precision_burst", "trait_unbalanced", "trait_veil_linked", "trait_concealable", "trait_silent", "trait_drum_fed", "traits_display"];
const R = "repeating_weaponsmdr_-r_";
let checked = 0;
for (const [key, entry] of Object.entries(m.weaponDataMap)) {
	const slot = m.weaponPresetSlotBySkill[entry.skill];
	if (!slot) { fails.push(`T1 ${key}: no preset slot for skill ${entry.skill}`); continue; }
	/* weapon1: every flag stored as the opposite of what the entry gives, the display as a stale string */
	S = { [`weapon1_mdr_weapon_preset_${slot}`]: key, weapon1_mdr_traits_display: "stale" };
	const has = (t) => (entry.traits || []).includes(t);
	["smartlink", "scoped", "cq", "precision_burst", "unbalanced", "veil_linked", "concealable", "silent", "drum_fed"].forEach((t) => { S[`weapon1_mdr_trait_${t}`] = has(t) ? "" : "1"; });
	m.initWeapon1ModButtons();
	const w1 = Object.fromEntries(FLAGS.map((f) => [f, S[`weapon1_mdr_${f}`] || ""]));
	["smartlink", "scoped", "cq", "precision_burst", "unbalanced", "veil_linked", "concealable", "silent", "drum_fed"].forEach((t) => {
		if (w1[`trait_${t}`] !== (has(t) ? "1" : "")) fails.push(`T1 ${key}: weapon1 ${t} is "${w1[`trait_${t}`]}" after open, the entry says ${has(t)}`);
	});
	if (w1.traits_display === "stale") fails.push(`T1 ${key}: weapon1 traits display not refreshed on open`);
	/* the same entry on a repeating row */
	ROWS = { repeating_weaponsmdr: ["-r"] };
	S = { [`${R}weapon_preset_${slot}_mdr`]: key };
	m.initWeaponComputedAttrs();
	const rep = Object.fromEntries(FLAGS.map((f) => [f, S[`${R}weapon_${f}_mdr`] || ""]));
	ROWS = {};
	for (const f of FLAGS) if (rep[f] !== w1[f]) fails.push(`T1 ${key}: ${f} is "${w1[f]}" on weapon1 and "${rep[f]}" on a repeating row`);
	checked++;
}

/* T2: the summary follows the refreshed Scoped flag */
const scopedKey = Object.keys(m.weaponDataMap).find((k) => (m.weaponDataMap[k].traits || []).includes("scoped"));
const plainKey  = Object.keys(m.weaponDataMap).find((k) => !(m.weaponDataMap[k].traits || []).includes("scoped") && m.weaponDataMap[k].category === "rifle");
const summary = (key, storedScoped) => {
	const slot = m.weaponPresetSlotBySkill[m.weaponDataMap[key].skill];
	S = { [`weapon1_mdr_weapon_preset_${slot}`]: key, weapon1_mdr_trait_scoped: storedScoped };
	m.initWeapon1ModButtons();
	return S;
};
const reads = Object.keys(summary(scopedKey, "")).filter((k) => /^weapon1_mdr_/.test(k));
const a = summary(plainKey, "1"), b = summary(scopedKey, "");
const differs = reads.some((k) => a[k] !== b[k] && !/preset|trait|traits_display|drum|category|tranq|damage|mod_|cap|strain|modes/.test(k));
if (!differs) fails.push("T2: no summary attr changed between a stored Scoped flag that was cleared and one that was set: the summary was not recomputed after the on-open write");

/* T3: a stale stored name and title are rewritten from the entry's label */
const hushKey = "vexmod_hush_tranq_pistol";
if (m.weaponDataMap[hushKey]) {
	const slot = m.weaponPresetSlotBySkill[m.weaponDataMap[hushKey].skill];
	const label = m.weaponDataMap[hushKey].name_key;			/* the harness translates a key to itself */
	S = { [`weapon1_mdr_weapon_preset_${slot}`]: hushKey, weapon1_mdr_name: "VexMod 'Hush' Tranq Handgun", weapon1_mdr_roll_title: "VexMod 'Hush' Tranq Handgun" };
	m.initWeapon1ModButtons();
	if (S.weapon1_mdr_name !== label) fails.push(`T3: weapon1 stored name is "${S.weapon1_mdr_name}" after open, want the label`);
	if (!String(S.weapon1_mdr_roll_title || "").includes(label)) fails.push(`T3: weapon1 card title is "${S.weapon1_mdr_roll_title}" after open, want the label`);
	ROWS = { repeating_weaponsmdr: ["-r"] };
	S = { [`${R}weapon_preset_${slot}_mdr`]: hushKey, [`${R}weaponname_mdr`]: "VexMod 'Hush' Tranq Handgun", [`${R}weapon_roll_title_mdr`]: "VexMod 'Hush' Tranq Handgun" };
	m.initWeaponComputedAttrs();
	if (S[`${R}weaponname_mdr`] !== label) fails.push(`T3: repeating row stored name is "${S[`${R}weaponname_mdr`]}" after open, want the label`);
	if (!String(S[`${R}weapon_roll_title_mdr`] || "").includes(label)) fails.push(`T3: repeating row card title is "${S[`${R}weapon_roll_title_mdr`]}" after open, want the label`);
	ROWS = {};
} else fails.push(`T3: ${hushKey} is not in weaponDataMap`);

/* T4: the dice follow the two traits at the first open */
[["krontek_peacekeeper", "bf", "0", "Precision Burst"], ["improvised_club", "ss", "−1", "Unbalanced"]].forEach(([key, mode, want, tag]) => {
	const entry = m.weaponDataMap[key], slot = m.weaponPresetSlotBySkill[entry.skill];
	const check = (kind, dice, tags) => {
		if (dice !== want) fails.push(`T4 ${kind} ${key}: penalty dice "${dice}" after open, want "${want}"`);
		if (!String(tags).includes(tag)) fails.push(`T4 ${kind} ${key}: Active line "${tags}" does not name ${tag}`);
	};
	ROWS = {};
	S = { [`weapon1_mdr_weapon_preset_${slot}`]: key, weapon1_mdr_mode: mode, weapon1_mdr_category: entry.category, weapon1_mdr_range_band: entry.category === "melee" ? "engaged" : "medium", weapon1_mdr_penalty_dice_display: "stale" };
	m.initWeapon1ModButtons();
	check("weapon1", S.weapon1_mdr_penalty_dice_display, Object.values(S).join(" | "));
	ROWS = { repeating_weaponsmdr: ["-r"] };
	S = { [`${R}weapon_preset_${slot}_mdr`]: key, [`${R}weapon_mode_mdr`]: mode, [`${R}weapon_category_mdr`]: entry.category, [`${R}weapon_range_band_mdr`]: entry.category === "melee" ? "engaged" : "medium", [`${R}weapon_penalty_dice_display_mdr`]: "stale" };
	m.initWeaponComputedAttrs();
	check("repeating", S[`${R}weapon_penalty_dice_display_mdr`], Object.values(S).join(" | "));
	ROWS = {};
});

if (fails.length) { say(`FAIL — ${fails.length} problem(s):\n  ` + fails.slice(0, 40).join("\n  ")); process.exit(1); }
say(`PASS — weapon1 refreshes its trait flags on open for all ${checked} weapons, matching the repeating rows, and recomputes its summary; both refresh the stored name and card title`);
