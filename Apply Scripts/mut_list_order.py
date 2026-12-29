#!/usr/bin/env python3
"""Negative tests for the Todo 158 checks of test_list_order.js (every other select, the Perk and Flaw rows, the Ancestry Feature
rows, the intended orders): each one-edit mutant, to the sheet or to translation.json, must be caught.
Usage (repository root): python3 -I "Apply Scripts/mut_list_order.py" """
import os, shutil, subprocess, sys, tempfile

H, J = "ghost_of_arcadia.html", "translation.json"
T = os.path.abspath("Check Scripts/test_list_order.js")
CW = '\t\t\t\t\t\t\t<option value="codeweaver" data-i18n="career_codeweaver-u">Codeweaver</option>\n'
DS = '\t\t\t\t\t\t\t<option value="dreamshaper" data-i18n="career_dreamshaper-u">Dreamshaper</option>\n'
TB = '\t\t\t\t\t\t\t\t\t<option value="training_facility_basic"    data-i18n="lifestyle_feature_training_facility_basic-u">Training Facility (Basic)</option>\n'
TS = '\t\t\t\t\t\t\t\t\t<option value="training_facility_standard" data-i18n="lifestyle_feature_training_facility_standard-u">Training Facility (Standard)</option>\n'
MUTANTS = [
	("a career out of place within its header group", H, CW + DS, DS + CW),
	("a Perk renamed out of its place", J, '"perk_combat_veteran-u": "Combat Veteran"', '"perk_combat_veteran-u": "Zealous Veteran"'),
	("an Ancestry Feature renamed out of its place", J, '"racial_alteri_adaptive_rapport-u": "Adaptive Rapport"', '"racial_alteri_adaptive_rapport-u": "Zen Rapport"'),
	("a gear preset renamed out of its place", J, '"explosive_emp_grenade-u": "EMP Grenade"', '"explosive_emp_grenade-u": "Zap Grenade"'),
	("Training Facility grades out of order", H, TB + TS, TS + TB),
	("an intended-order option renamed", J, '"cw_limb_side_left-u": "Left"', '"cw_limb_side_left-u": "Port"'),
	("an intended-order select renamed away", H, 'name="attr_limb_side"', 'name="attr_limb_sides"'),
]
bad = 0
for name, f, old, new in MUTANTS:
	d = tempfile.mkdtemp()
	for x in (H, J): shutil.copy(x, d)
	p = os.path.join(d, f)
	s = open(p, encoding="utf-8", newline="").read().replace("\r\n", "\n")
	if s.count(old) != 1:
		print("MUTANT DID NOT APPLY:", name); bad += 1; shutil.rmtree(d); continue
	open(p, "w", encoding="utf-8", newline="").write(s.replace(old, new, 1))
	r = subprocess.run(["node", T, os.path.join(d, H)], capture_output=True, text=True)
	caught = r.returncode != 0
	print("caught " if caught else "MISSED ", name, ("— " + r.stdout.split("\n")[1].strip()[:110]) if caught else "")
	bad += 0 if caught else 1
	shutil.rmtree(d)
print("%d mutants, %d not caught" % (len(MUTANTS), bad))
sys.exit(1 if bad else 0)
