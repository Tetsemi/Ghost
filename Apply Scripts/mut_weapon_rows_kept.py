#!/usr/bin/env python3
"""Negative tests for test_weapon_rows_kept.js (Todo 198: a weapon row keeps its weapon when its skill's value changes, and separator options
are not empty): each one-edit mutant must be caught by the check named beside it.
Usage (repository root): python3 -I "Apply Scripts/mut_weapon_rows_kept.py" """
import os, shutil, subprocess, sys, tempfile

H, J = "ghost_of_arcadia.html", "translation.json"
T = os.path.abspath("Check Scripts/test_weapon_rows_kept.js")
MUTANTS = [
	# (name, file, old, new, check that must fail)
	("a repeating row empties on every skill event", H, 'if (weaponSkillKept(cssClass, v[p + "weapon_skill_class_mdr"]', 'if (false && weaponSkillKept(cssClass, v[p + "weapon_skill_class_mdr"]', "K1"),
	("weapon1 empties on every skill event", H, 'if (weaponSkillKept(cssClass, v["weapon1_skill_class"]', 'if (false && weaponSkillKept(cssClass, v["weapon1_skill_class"]', "K1 weapon1"),
	("the weapon in the row is not asked", H, 'return entry ? `skill-${weaponPresetSlotBySkill[entry.skill]}` === cssClass : storedClass === cssClass;', 'return storedClass === cssClass;', "K1"),
	("a missing class is not written back", H, 'setAttrs({ weapon1_skill_class: cssClass }, { silent: true }', 'setAttrs({}, { silent: true }', "K2"),
	("a row is never emptied", H, 'return entry ? `skill-${weaponPresetSlotBySkill[entry.skill]}` === cssClass : storedClass === cssClass;', 'return true;', "C1"),
	("a typed row is emptied", H, ' : storedClass === cssClass;', ' : false;', "K3"),
	("a manual row resets its mods", H, 'if (v[p + "weapon_modes_base_mdr"] && (v[p + "weapon_category_mdr"] || "") === defaults.category) {', 'if (false) {', "K4"),
	("a manual row shows the old value", H, 'if (ref) getAttrs([ref], (sv) => { setAttrs({ [p + "weaponskill_mdr_display"]: sv[ref] || "0" }); });', '', "K4"),
	("a manual row never resets", H, 'if (v[p + "weapon_modes_base_mdr"] && (v[p + "weapon_category_mdr"] || "") === defaults.category) {', 'if (v[p + "weapon_modes_base_mdr"]) {', "C3"),
	("a separator is an empty option again", H, '<option value="sep" disabled data-i18n="select_sep_retired_spells-u">', '<option value="" disabled data-i18n="select_sep_retired_spells-u">', "S1"),
]
bad = 0
for name, f, old, new, want in MUTANTS:
	d = tempfile.mkdtemp()
	for x in (H, J): shutil.copy(x, d)
	p = os.path.join(d, f)
	s = open(p, encoding="utf-8", newline="").read().replace("\r\n", "\n")
	if s.count(old) < 1 or (s.count(old) > 1 and "select_sep" not in old):
		print("MUTANT DID NOT APPLY:", name, s.count(old)); bad += 1; shutil.rmtree(d); continue
	open(p, "w", encoding="utf-8", newline="").write(s.replace(old, new, 1))
	r = subprocess.run(["node", T, os.path.join(d, H)], capture_output=True, text=True)
	caught = r.returncode != 0 and ("   " + want) in r.stdout
	print("caught " if caught else "MISSED ", name, ("— " + want) if caught else ("— wanted " + want + "; got: " + r.stdout.strip()[:300]))
	bad += 0 if caught else 1
	shutil.rmtree(d)
print("%d mutants, %d not caught" % (len(MUTANTS), bad))
sys.exit(1 if bad else 0)
