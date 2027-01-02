#!/usr/bin/env node
/* A weapon's bonus dice, penalty dice and ammo-adjusted damage die come out as the rules say. Loads the worker and runs
 * deriveWeaponTags -> computeWeaponDice from stored attributes, in both attribute scopes (the fixed first weapon and a
 * repeating row), then computeEffectiveDamage. The expected numbers are written out here by hand, not read back from
 * the code under test.
 *
 *   D1  fire mode          SS/SA 0, BF -1, FA -2; penalty reduction and IRS take dice off, never below 0
 *   D2  engaged range      long arms -2 (-1 with Close Quarters); handgun and SMG -1 (0 with Close Quarters); melee 0
 *   D3  beyond max range   -1 for the one band over that is allowed; a band two or more past the maximum cannot be attacked and is read as
 *                          the farthest reachable band (Todo 51); a Slug Barrel extends the max by one band
 *   D4  aim                Focused +1, Quick 0, an old stored "both" counts as Focused (+1); Focused gives nothing in BF or FA (Todo 47)
 *   D5  magnification      +1 at Long and Extreme, -1 at Engaged and Short, nothing at Medium; a Scoped trait counts
 *   D6  target             Prone +1 engaged and -1 otherwise; Partial Cover -1; Full Cover flags the attack
 *   D7  stacking           penalties from different sources add up, and bonus and penalty dice are reported separately
 *   D8  damage die         each ammo type shifts the die by its declared step, and only while the ammo is active
 *
 *   D9  traits             Precision Burst drops the BF die and only that one; Unbalanced costs one die in every mode, and penalty
 *                          reduction does not touch it. The Active line names both (Todo 199)
 *
 * Usage: node test_weapon_dice.js ghost_of_arcadia.html */
const html = require("fs").readFileSync(process.argv[2] || "ghost_of_arcadia.html", "utf8");
const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const noop = () => {};
const say = console.log.bind(console);
console.log = noop; console.warn = noop;
const W = new Function("on", "getAttrs", "setAttrs", "getSectionIDs", "getTranslationByKey", worker +
	"\nreturn { buildTagsStr, computeWeaponDice, deriveWeaponTags, computeEffectiveDamage, weaponPresetAttrW1, weaponPresetAttrRep, ammoDataMap };")(noop, noop, noop, noop, (k) => k);
const fails = [];
let n = 0;
const eq = (name, got, want) => { n++; if (JSON.stringify(got) !== JSON.stringify(want)) fails.push(`${name}: got ${JSON.stringify(got)} want ${JSON.stringify(want)}`); };
const P = "repeating_weaponsmdr_-abc_";
const dice = (name, attrs, bonus, penalty, fullCover) => {
	for (const scope of ["weapon1", "repeating"]) {
		const v = {};
		for (const [core, x] of Object.entries(attrs)) v[scope === "weapon1" ? W.weaponPresetAttrW1(core) : P + W.weaponPresetAttrRep(core)] = x;
		eq(`${name} [${scope}]`, W.computeWeaponDice(W.deriveWeaponTags(v, scope, scope === "weapon1" ? "" : P, {})),
			{ bonusDice: bonus, penaltyDice: penalty, fullCover: !!fullCover });
	}
};
const rifle = { category: "rifle", max_range: "X", range_band: "medium" };
const w = (more) => Object.assign({}, rifle, more);

dice("D1 default mode", w({}), 0, 0);
for (const [mode, pen] of [["ss", 0], ["sa", 0], ["bf", 1], ["fa", 2]]) dice(`D1 ${mode}`, w({ mode }), 0, pen);
dice("D1 fa, reduce 1", w({ mode: "fa", mod_penalty_reduce: "1" }), 0, 1);
dice("D1 fa, IRS", w({ mode: "fa", mod_internal: "irs" }), 0, 1);
dice("D1 fa, reduce 1 + IRS", w({ mode: "fa", mod_penalty_reduce: "1", mod_internal: "irs" }), 0, 0);
dice("D1 bf, reduce 5 floors at 0", w({ mode: "bf", mod_penalty_reduce: "5" }), 0, 0);

for (const c of ["rifle", "shotgun", "heavy"]) {
	dice(`D2 ${c}`, w({ category: c, range_band: "engaged" }), 0, 2);
	dice(`D2 ${c} CQ`, w({ category: c, range_band: "engaged", trait_cq: "1" }), 0, 1);
}
for (const c of ["handgun", "smg"]) {
	dice(`D2 ${c}`, w({ category: c, range_band: "engaged" }), 0, 1);
	dice(`D2 ${c} CQ`, w({ category: c, range_band: "engaged", trait_cq: "1" }), 0, 0);
}
dice("D2 melee", w({ category: "melee", range_band: "engaged" }), 0, 0);

for (const [max, band, pen] of [["S", "short", 0], ["S", "medium", 1], ["S", "long", 1], ["S", "extreme", 1], ["M", "extreme", 1], ["L", "extreme", 1], ["X", "extreme", 0]])
	dice(`D3 max ${max} at ${band}`, w({ max_range: max, range_band: band }), 0, pen);
dice("D3 no max range", w({ max_range: "", range_band: "extreme" }), 0, 0);
dice("D3 slug, 1 over", w({ max_range: "S", range_band: "medium", barrel: "Slug Barrel" }), 0, 0);
dice("D3 slug, 2 over", w({ max_range: "S", range_band: "long", barrel: "Slug Barrel" }), 0, 1);
dice("D3 other barrel", w({ max_range: "S", range_band: "medium", barrel: "Silencer" }), 0, 1);

dice("D4 focused", w({ aim: "focused" }), 1, 0);
dice("D4 quick", w({ aim: "quick" }), 0, 0);
dice("D4 both", w({ aim: "both" }), 1, 0);

/* since Volume II (2027-01-02) a scope changes the distance modifier, never the dice: test_weapon_mods.js */
for (const [band, b, p] of [["engaged", 0, 2], ["short", 0, 0], ["medium", 0, 0], ["long", 0, 0], ["extreme", 0, 0]])
	dice(`D5 mag at ${band}`, w({ optics: "magnification", range_band: band }), b, p);
dice("D5 Scoped trait", w({ trait_scoped: "1", range_band: "long" }), 0, 0);
dice("D5 reflex", w({ optics: "reflex", range_band: "long" }), 0, 0);

dice("D6 prone engaged", w({ category: "melee", target_prone: "1", range_band: "engaged" }), 1, 0);
dice("D6 prone at range", w({ target_prone: "1" }), 0, 1);
dice("D6 partial", w({ target_cover: "partial" }), 0, 1);
dice("D6 full", w({ target_cover: "full" }), 0, 0, true);

dice("D7 fa + over range + partial + prone", w({ mode: "fa", max_range: "S", range_band: "medium", target_cover: "partial", target_prone: "1" }), 0, 5);
dice("D7 focused + mag long + fa", w({ aim: "focused", optics: "magnification", range_band: "long", mode: "fa" }), 0, 2);	// Focused Aim cannot be used in FA (Todo 47)
dice("D7 focused + mag long + sa", w({ aim: "focused", optics: "magnification", range_band: "long", mode: "sa" }), 1, 0);
dice("D7 focused in bf", w({ aim: "focused", mode: "bf" }), 0, 1);

/* the three parts the roll buttons build the dice from (Todo 56) */
const parts = (e) => `${e.x_numdice}d${e.x_dicesize}${e.x_bonus ? "+" + e.x_bonus : ""}`;
const dmg = (type, active, size) => parts(W.computeEffectiveDamage(3, size, 2, type, active, "x"));
const down = { 12: 10, 10: 8, 8: 6, 6: 4 };
eq("D8 standard", dmg("standard", "1", 10), "3d10+2");
let shifted = 0;
for (const [type, data] of Object.entries(W.ammoDataMap)) {
	const shift = data.damage_die_shift || 0;
	if (shift) shifted++;
	for (const size of [12, 10, 8, 6]) {
		/* Breacher Slugs replace the dice and keep the modifier (Todo 56) */
		eq(`D8 ${type} d${size} active`, dmg(type, "1", size), data.damage_profile ? `${data.damage_profile}+2` : `3d${shift < 0 ? down[size] : size}+2`);
		eq(`D8 ${type} d${size} inactive`, dmg(type, "0", size), `3d${size}+2`);
	}
}
eq("D8 at least one ammo type shifts the die", shifted > 0, true);
eq("D8 no dice rolls 0d1, never a d0", parts(W.computeEffectiveDamage(0, 0, 0, "standard", "0", "x")), "0d1");

for (const [mode, pen] of [["ss", 0], ["sa", 0], ["bf", 0], ["fa", 2]]) dice(`D9 Precision Burst ${mode}`, w({ mode, trait_precision_burst: "1" }), 0, pen);
dice("D9 Precision Burst at a prone target", w({ mode: "bf", trait_precision_burst: "1", target_prone: "1" }), 0, 1);
for (const [mode, pen] of [["ss", 1], ["sa", 1], ["bf", 2], ["fa", 3]]) dice(`D9 Unbalanced ${mode}`, w({ mode, trait_unbalanced: "1" }), 0, pen);
dice("D9 Unbalanced melee", w({ category: "melee", max_range: "E", range_band: "engaged", trait_unbalanced: "1" }), 0, 1);
dice("D9 Unbalanced is not reduced", w({ mode: "sa", trait_unbalanced: "1", mod_internal: "irs" }), 0, 1);
const active = (o) => W.buildTagsStr(W.deriveWeaponTags(Object.fromEntries(Object.entries(w(o)).map(([k, x]) => [W.weaponPresetAttrW1(k), x])), "weapon1", "", {}));
eq("D9 the Active line", [active({ mode: "bf", trait_precision_burst: "1" }), active({ mode: "sa", trait_precision_burst: "1" }), active({ mode: "fa", trait_precision_burst: "1" }), active({ mode: "sa", trait_unbalanced: "1" })],
	["BF ×2  •  Precision Burst", "SA", "FA ×3 (−2 dice)", "SA  •  Unbalanced (−1 die)"]);

if (fails.length) { say(`FAIL — ${fails.length} of ${n}:`); fails.forEach((f) => say("   " + f)); process.exit(1); }
say(`PASS — weapon dice (${n} checks)`);
