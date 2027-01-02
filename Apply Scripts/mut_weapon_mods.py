#!/usr/bin/env python3
"""Negative tests for test_weapon_mods.js (Todo 56: Volume II weapon modifications and feed options): each one-edit mutant must be caught by the
check named beside it.
Usage (repository root): python3 -I "Apply Scripts/mut_weapon_mods.py" """
import os, shutil, subprocess, sys, tempfile

H, J, C = "ghost_of_arcadia.html", "translation.json", "ghost_of_arcadia.css"
T = os.path.abspath("Check Scripts/test_weapon_mods.js")
MUTANTS = [
	# (name, file, old, new, check that must fail)
	("a price the book does not print", H, '\t\tcost: 1800,\n\t\trarity: "permit",\n\t\tcompatible_categories: ["smg", "rifle"],', '\t\tcost: 1000,\n\t\trarity: "permit",\n\t\tcompatible_categories: ["smg", "rifle"],', "B1"),
	("a choke on a Short shotgun", H, '\t\trequires_max_range: "M",\n', '', "F1"),
	("a Compensator on a Loud weapon", H, 'incompatible_traits: ["loud", "veil_linked"]', 'incompatible_traits: ["veil_linked"]', "F3"),
	("a Recoil System on an SA weapon", H, '\t\trequires_mode: ["BF", "FA"],\n', '', "F5"),
	("Quick-Select on one mode", H, '\t\trequires_mode_count: 2,\n', '', "F6"),
	("Quick-Load on a revolver", H, 'requires_feed: ["mag", "drum"]', 'requires_feed: ["mag", "drum", "rounds"]', "F7"),
	("an Extended Magazine in a belt", H, 'requires_feed: ["mag"]', 'requires_feed: ["mag", "drum"]', "F9"),
	("a scope also helps at Short", H, 'return base - (t.scoped &&', 'return base + (t.optics === "magnification" && t.range === "short" ? 10 : 0) - (t.scoped &&', "H2"),
	("Scoped costs nothing close up", H, '(t.scoped && ["engaged","short"].includes(t.range) ? 10 : 0)', '0', "H3"),
	("a fitted optic hides Scoped", H, 'derive: g => g("trait_scoped") === "1" }', 'derive: g => g("trait_scoped") === "1" && !g("optics") }', "H5"),
	("a choke helps slugs", H, '!t.barrelIdle && !t.slugs &&', '!t.barrelIdle &&', "H6"),
	("a choke helps in BF", H, '&& !t.barrelIdle && !t.slugs', '&& !t.slugs', "H6"),
	("a Suppressor works in BF", H, 't.barrelIdle ? `${barrel} (no effect)` : barrel', 'barrel', "T3"),
	("Subsonic Rounds do not help it", H, 'return !(barrel === weaponModBarrelLabel.suppressor &&', 'return !(false &&', "T3"),
	("a Slug Barrel fires shot", H, '(weaponFittedParts.barrel[barrel] || {}).damage_profile || ammo.profile', 'ammo.profile', "C2"),
	("a click on a manual row does not reroll the dice", H, ' change:${S}:weapon_barrel_mdr`, (eventInfo) => {\n\t\tdbgWatch(`change:${S}:weapon_ammo_type', '`, (eventInfo) => {\n\t\tdbgWatch(`change:${S}:weapon_ammo_type', "C2 manual"),
	("replacing a Slug Barrel keeps its cap", H, '...(barrelModeRestrict[cur] && v[A("modes_base")]', '...(false && v[A("modes_base")]', "C15"),
	("a Slug Barrel fires Full Auto", H, '\t\tmode_restriction: ["SA"],\n', '', "C6"),
	("Ext. Mag goes in anything", H, '\t\tif (next && v.weapon1_btn_feed_extmag_mdr !== "1") return;\n', '', "C13 weapon1"),
	("Ext. Mag adds two", H, 'capacity_bonus: 1,', 'capacity_bonus: 2,', "B5"),
	("an unfit part stays on a row", H, '\t\t\t\t\tObject.assign(updates, removed.updates);\n', '', "O1 preset"),
	("it goes without a word", H, '\t\t\t\towned.logRows.push(...removed.logRows);\n', '', "O2 weapon1"),
	("the Drum stays", H, '(!part && stored !== "drum")', '!part', "O4"),
	("the capacity stays raised", H, '\t\tif (core === "loadout") Object.assign(updates,', '\t\tif (false) Object.assign(updates,', "O4"),
	("weapon1 opens without its barrel", H, '...["rev", "impale", ...Object.keys(weaponFittedParts)]', '...["rev", "impale"]', "O1 weapon1"),
	("a manual row keeps the Drum", H, 'if (v[p + "weapon_loadout_mdr"] === "drum") {', 'if (false) {', "O8"),
	("the M-32 button never lights", C, 'input[name="attr_weapon_btn_barrel_m32_mdr"]', 'input[name="attr_weapon_btn_barrel_mm_mdr"]', "U2 weapon barrel_m32"),
	("the bubble shows an old price", J, '"mod_suppressor_price-u": "1,800 Cr', '"mod_suppressor_price-u": "1,000 Cr', "U7 barrel-suppressor"),
	("the bubble shows another mod's effect", J, '"mod_silencer_effect-u": "In SS and SA', '"mod_silencer_effect-u": "In SS', "U7 barrel-silencer"),
	("the wrapper is positioned", C, '.sheet-weapon-mod-tip {\n\tmin-width: 0;', '.sheet-weapon-mod-tip {\n\tposition: relative;\n\tmin-width: 0;', "U8 the wrapper"),
	("the bubble never opens", C, '.sheet-weapon-mod-tip:hover .sheet-tooltip-bubble', '.sheet-weapon-mod-tip:focus .sheet-tooltip-bubble', "U9 a hover"),
]
bad = 0
for name, f, old, new, want in MUTANTS:
	d = tempfile.mkdtemp()
	for x in (H, J, C): shutil.copy(x, d)
	p = os.path.join(d, f)
	s = open(p, encoding="utf-8", newline="").read().replace("\r\n", "\n")
	if s.count(old) < 1 or (s.count(old) > 1 and f == H and not False):
		print("MUTANT DID NOT APPLY:", name, s.count(old)); bad += 1; shutil.rmtree(d); continue
	open(p, "w", encoding="utf-8", newline="").write(s.replace(old, new) if f == C else s.replace(old, new, 1))
	r = subprocess.run(["node", T, os.path.join(d, H)], capture_output=True, text=True)
	caught = r.returncode != 0 and ("   " + want) in r.stdout
	print("caught " if caught else "MISSED ", name, ("— " + want) if caught else ("— wanted " + want + "; got: " + r.stdout.strip()[:300]))
	bad += 0 if caught else 1
	shutil.rmtree(d)
print("%d mutants, %d not caught" % (len(MUTANTS), bad))
sys.exit(1 if bad else 0)
