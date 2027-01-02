#!/usr/bin/env python3
"""Negative tests for test_ammunition.js (Todo 56: Volume II ammunition, what a weapon can load, the extra damage rows and the Full Load price):
each one-edit mutant must be caught by the check named beside it.
Usage (repository root): python3 -I "Apply Scripts/mut_ammunition.py" """
import os, shutil, subprocess, sys, tempfile

H, J, C = "ghost_of_arcadia.html", "translation.json", "ghost_of_arcadia.css"
T = os.path.abspath("Check Scripts/test_ammunition.js")
MUTANTS = [
	# (name, file, old, new, check that must fail)
	("a price the book does not print", H, 'cost_full_load: { shotgun: 500 }', 'cost_full_load: { shotgun: 120 }', "B2 breacher_slugs"),
	("a belt without its price", H, '\n\t\tfull_load: 1125,', '', "B5"),
	("a machine pistol buys at the handgun price", H, 'entry.subcategory === "machine" ? "smg" : entry.category || ""', 'entry.category || ""', "F2 zetta"),
	("Subsonic Rounds need no Suppressor fit", H, '\n\t\trequires_mod: "suppressor",', '', "F3"),
	("a weapon with its own ammunition buys by class", H, '\tif (typeof entry.full_load === "number") return String(entry.full_load);\n', '', "F1 sablecorp_veilburst_smg"),
	("an unloaded type keeps its price", H, '(ammoActive === "1" && ammoDataMap[ammoType])', '(ammoDataMap[ammoType])', "F4"),
	("Breacher Slugs keep the shot dice", H, '\n\t\tdamage_profile: "2d8",\n\t\textra_damage', '\n\t\textra_damage', "D1"),
	("the extra die is the unreduced text", H, '`${ammo.extra.weapon_dice}d${effDicesize || 1}`', '`${ammo.extra.weapon_dice}d6`', "D2"),
	("Shock Rounds roll the old 2d6", H, 'roll: "1d6", label_key: "ammo_extra_mechanical-u"', 'roll: "2d6", label_key: "ammo_extra_mechanical-u"', "D3"),
	("a row with no damage rolls slugs", H, 'Number(numdice) ? slug.match', 'true ? slug.match', "D6"),
	("the row sits inside a critical section", H, '\t\t{{#ammodamage}}\n', '\t\t{{#rollTotal() roll1 1}}\n\t\t{{#ammodamage}}\n', "C2"),
	("the manual buttons lose the text", H, '{{strain=[[0 + @{weaponstrain_mdr}]]}} @{weapon_effective_ammo_card}"', '{{strain=[[0 + @{weaponstrain_mdr}]]}}"', "C4 roll_weaponmanual"),
	("a click loads what does not fit", H, 'if (!on_ && !(v[fits] || "").split(" ").includes(val)) return;', '', "W5"),
	("a loaded type that does not fit cannot be unloaded", H, 'if (!on_ && !(v[fits] || "")', 'if (!(v[fits] || "")', "W8"),
	("a manual row keeps the Standard price", H, '\n\t\t\t\t[p+"weapon_full_load_mdr"]: fullLoadText(v[p+"weapon_ammo_class_mdr"], type, active),', '', "W2 manual"),
	("weapon1 keeps the Standard price", H, 'weapon1_mdr_full_load: fullLoadText(v.weapon1_mdr_ammo_class, type, active), ', '', "W2 weapon1"),
	("clearing leaves the price", H, '\tfull_load:              { def: " ",        both: true  },\n', '', "W10"),
	("a handgun keeps its Subsonic Rounds", H, '\t\t\t\t\tObject.assign(updates, unloaded.updates, weaponAmmoAttrs(entry, rowAttr, ammoType, ammoAct));', '\t\t\t\t\tObject.assign(updates, weaponAmmoAttrs(entry, rowAttr, ammoType, ammoAct));', "O1 preset"),
	("the unload is silent", H, '\t\t\t\towned.logRows.push(...unloaded.logRows);\n', '', "O3 weapon1"),
	("a manual row waits for a click", H, '\t\t\t\tObject.assign(updates, weaponAmmoAttrs(rowDefaults, ', '\t\t\t\tif (false) Object.assign(updates, weaponAmmoAttrs(rowDefaults, ', "O7"),
	("the shotgun button never lights", C, 'input[name="attr_weapon_ammo_fits_mdr"][value~="breacher_slugs"]', 'input[name="attr_weapon_ammo_fits_mdr"][value~="breacher"]', "U1"),
	("the Range box is lower case", C, '\ttext-transform: capitalize;\n', '', "U5"),
]
bad = 0
for name, f, old, new, want in MUTANTS:
	d = tempfile.mkdtemp()
	for x in (H, J, C): shutil.copy(x, d)
	p = os.path.join(d, f)
	s = open(p, encoding="utf-8", newline="").read().replace("\r\n", "\n")
	if s.count(old) < 1 or (s.count(old) > 1 and f == H and not any(x in old for x in ("ammodamage", "weaponstrain_mdr"))):
		print("MUTANT DID NOT APPLY:", name, s.count(old)); bad += 1; shutil.rmtree(d); continue
	open(p, "w", encoding="utf-8", newline="").write(s.replace(old, new) if f == C else s.replace(old, new, 1))
	r = subprocess.run(["node", T, os.path.join(d, H)], capture_output=True, text=True)
	caught = r.returncode != 0 and ("   " + want) in r.stdout
	print("caught " if caught else "MISSED ", name, ("— " + want) if caught else ("— wanted " + want + "; got: " + r.stdout.strip()[:300]))
	bad += 0 if caught else 1
	shutil.rmtree(d)
print("%d mutants, %d not caught" % (len(MUTANTS), bad))
sys.exit(1 if bad else 0)
