#!/usr/bin/env python3
"""Negative tests for test_weapon_damage.js (Todo 56: damage by firing mode, critical damage, the Impale box and weapon revisions): each
one-edit mutant must be caught by the check named beside it.
Usage (repository root): python3 -I "Apply Scripts/mut_weapon_damage.py" """
import os, shutil, subprocess, sys, tempfile

H, J = "ghost_of_arcadia.html", "translation.json"
T = os.path.abspath("Check Scripts/test_weapon_damage.js")
REP = "[[ [[floor(@{weapon_mode_num_mdr}/10) * @{weapon_effective_numdice}]]d@{weapon_effective_dicesize} + floor(@{weapon_mode_num_mdr}/10) * (@{weapon_effective_bonus})@{weapondb_mdr}]]"
W1 = "[[ [[floor(@{weapon1_mdr_mode_num}/10) * @{weapon1_mdr_effective_numdice}]]d@{weapon1_mdr_effective_dicesize} + floor(@{weapon1_mdr_mode_num}/10) * (@{weapon1_mdr_effective_bonus})@{weapon1_mdr_db}]]"
MUTANTS = [
	# (name, file, old, new, check that must fail; the first match only is replaced when `old` repeats)
	("one die multiplied again", H, REP, "[[floor(@{weapon_mode_num_mdr}/10) * (@{weapon_effective_numdice}d@{weapon_effective_dicesize}+@{weapon_effective_bonus})@{weapondb_mdr}]]", "D4"),
	("weapon1 forgets the mode", H, W1, W1.replace("floor(@{weapon1_mdr_mode_num}/10) * @{weapon1_mdr_effective_numdice}", "@{weapon1_mdr_effective_numdice}"), "D1"),
	("the fixed bonus rolled once in Burst", H, REP, REP.replace("floor(@{weapon_mode_num_mdr}/10) * (@{weapon_effective_bonus})", "(@{weapon_effective_bonus})"), "D1"),
	("the Impaling critical multiplies by the mode", H, "{{extremedamage=[[(@{weapon_effective_numdice}*@{weapon_effective_dicesize})+@{weapon_effective_bonus}]]}}", "{{extremedamage=[[floor(@{weapon_mode_num_mdr}/10) * ((@{weapon_effective_numdice}*@{weapon_effective_dicesize})+@{weapon_effective_bonus})]]}}", "D2"),
	("the Non-Impaling critical maximizes one copy", H, "{{extremedamage=[[floor(@{weapon_mode_num_mdr}/10) * ((@{weapon_effective_numdice}*@{weapon_effective_dicesize})+@{weapon_effective_bonus})@{weapondb_mdr}]]}}", "{{extremedamage=[[((@{weapon_effective_numdice}*@{weapon_effective_dicesize})+@{weapon_effective_bonus})@{weapondb_mdr}]]}}", "D3"),
	("the MG-7 holds its final Burst total", H, 'damage: "1d10",\n\t\tnum_dice: 1,\n\t\tdice_size: 10,\n\t\tdamage_bonus: 0,\n\t\tdamage_type: "physical",\n\t\timpaling: true,\n\t\ttraits: ["bipod_required", "barrel_overheat", "suppression"]', 'damage: "2d10",\n\t\tnum_dice: 2,\n\t\tdice_size: 10,\n\t\tdamage_bonus: 0,\n\t\tdamage_type: "physical",\n\t\timpaling: true,\n\t\ttraits: ["bipod_required", "barrel_overheat", "suppression"]', "I4"),
	("a shotgun impales", H, 'damage_type: "physical",\n\t\timpaling: false,\n\t\ttraits: ["loud", "reliable", "cq"]', 'damage_type: "physical",\n\t\timpaling: true,\n\t\ttraits: ["loud", "reliable", "cq"]', "I2"),
	("a pick leaves the box alone", H, '\t\t\t\t[p + "attack_impale_checkbox"]:          entry.impaling ? "1" : "0",\n', '', "P1"),
	("a weapon1 pick shows the wrong button", H, 'attack_mode_toggle:             entry.impaling ? "impale" : "noimpale",', 'attack_mode_toggle:             "noimpale",', "P1"),
	("a pick is not stamped", H, '\t\t\t\t[p + "weapon_rev_mdr"]:                  weaponRevStamp(entry),\n', '', "P1"),
	("clearing leaves the box", H, '\timpale:                 { def: "0",        both: true  },\n', '', "P3"),
	("an owned row keeps its old damage", H, '\tdamage: (entry) => ({ damage: entry.damage }),\n', '', "O1"),
	("the damage is read before the change", H, '\t\t\t\t\tObject.assign(rows, owned.updates);\n', '', "O1"),
	("weapon1 reads the damage before the change", H, '\t\t\tObject.assign(v, owned.updates);\n', '', "O1"),
	("the lost mode stays selected", H, 'mode: modes.includes(mode) ? mode : modes[0] }', 'mode }', "O1"),
	("the box is set on every open", H, '\tif (!rev) {\n\t\tObject.assign(cores, weaponImpaleCores(entry));', '\tif (true) {\n\t\tObject.assign(cores, weaponImpaleCores(entry));', "O4"),
	("the change is logged on every open", H, 'gearRevisionLogRows("weapon", entry, rev, "weapon")', 'gearRevisionLogRows("weapon", entry, "", "weapon")', "O4"),
	("the repeating rows log nothing", H, ' logChange(logRows, { always: true }); };\n\t\t\tif (Object.keys(updates).length) setAttrs(updates, { silent: true }, done);', ' };\n\t\t\tif (Object.keys(updates).length) setAttrs(updates, { silent: true }, done);', "O3"),
	("a revised field has no writer", H, 'revisions: [ { date: "2027-01-01", from: { damage: "2d10" } },', 'revisions: [ { date: "2027-01-01", from: { damage: "2d10", mod_slots: [] } },', "R3"),
	("a revision that changes nothing", H, 'revisions: [ { date: "2027-01-01", from: { damage: "2d10" } },', 'revisions: [ { date: "2027-01-01", from: { damage: "1d10" } },', "R2"),
	("Unarmed has an Impale box", H, '<div class="flex-cell weapon-impale"></div>', '<div class="flex-cell weapon-impale"><input type="checkbox" name="attr_attack_impale_checkbox" value="1"/></div>', "M2"),
	("an empty weapon rolls a d0", H, '[`${out}_dicesize`]: effDicesize || 1,', '[`${out}_dicesize`]: effDicesize,\n\t\t[`${out}_numdice`]:  effDicesize ? numdice : 1,', "M5"),
	("a typed row keeps its stored d0", H, 'if (String(v[p + "weapon_effective_dicesize"]) === "0") updates[p + "weapon_effective_dicesize"] = 1;', '', "O10"),
	("the log line loses its text", J, '"changelog_area_weapon-u": "Weapon"', '"changelog_area_weapon-u": "Gear"', "O9"),
]
bad = 0
for name, f, old, new, want in MUTANTS:
	d = tempfile.mkdtemp()
	for x in (H, J): shutil.copy(x, d)
	p = os.path.join(d, f)
	s = open(p, encoding="utf-8", newline="").read().replace("\r\n", "\n")
	if s.count(old) < 1 or (s.count(old) > 1 and "@{" not in old):
		print("MUTANT DID NOT APPLY:", name, s.count(old)); bad += 1; shutil.rmtree(d); continue
	open(p, "w", encoding="utf-8", newline="").write(s.replace(old, new, 1))
	r = subprocess.run(["node", T, os.path.join(d, H)], capture_output=True, text=True)
	caught = r.returncode != 0 and ("   " + want) in r.stdout
	print("caught " if caught else "MISSED ", name, ("— " + want) if caught else ("— wanted " + want + "; got: " + r.stdout.strip()[:300]))
	bad += 0 if caught else 1
	shutil.rmtree(d)
print("%d mutants, %d not caught" % (len(MUTANTS), bad))
sys.exit(1 if bad else 0)
