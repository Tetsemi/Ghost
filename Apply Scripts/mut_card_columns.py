#!/usr/bin/env python3
"""Negative tests for test_roll_template_columns.js K5 (Todo 171): each one-edit mutant of the stylesheet must be caught.
Usage (repository root): python3 -I "Apply Scripts/mut_card_columns.py" """
import os, shutil, subprocess, sys, tempfile

H, C = "ghost_of_arcadia.html", "ghost_of_arcadia.css"
T = os.path.abspath("Check Scripts/test_roll_template_columns.js")
MUTANTS = [
	("coc-1 values lose their weight", ".sheet-rolltemplate-coc-1 td.sheet-template_label,\n.sheet-rolltemplate-coc-1 td.sheet-template_value,\n", ".sheet-rolltemplate-coc-1 td.sheet-template_label,\n"),
	("vehicle attack values lose their weight", ".sheet-rolltemplate-coc-vehicleattack td.sheet-template_label,\n.sheet-rolltemplate-coc-vehicleattack td.sheet-template_value,\n", ".sheet-rolltemplate-coc-vehicleattack td.sheet-template_label,\n"),
	("the Strain and Bonus/Penalty values go back to normal", ".sheet-rolltemplate-coc-bp-dice-roll td.sheet-template_value,\n.sheet-rolltemplate-coc-dice-roll td.sheet-template_value {\n\tfont-weight: bold;", ".sheet-rolltemplate-coc-bp-dice-roll td.sheet-template_value,\n.sheet-rolltemplate-coc-dice-roll td.sheet-template_value {\n\tfont-weight: normal;"),
	("minion defence values lose their weight", "\ttext-align: center;\n\tfont-weight: bold;\n\tbackground-color: var(--rt_cell_bg);", "\ttext-align: center;\n\tbackground-color: var(--rt_cell_bg);"),
	("a later rule sets the attack card's values back to normal", ".sheet-rolltemplate-coc-dice-roll td.sheet-template_value {\n\tfont-weight: bold;\n}\n", ".sheet-rolltemplate-coc-dice-roll td.sheet-template_value {\n\tfont-weight: bold;\n}\n.sheet-rolltemplate-coc-attack-1-noimpale td.sheet-template_value {\n\tfont-weight: normal;\n}\n"),
]
bad = 0
for name, old, new in MUTANTS:
	d = tempfile.mkdtemp()
	for x in (H, C): shutil.copy(x, d)
	p = os.path.join(d, C)
	s = open(p, encoding="utf-8", newline="").read().replace("\r\n", "\n")
	if s.count(old) != 1:
		print("MUTANT DID NOT APPLY:", name, s.count(old)); bad += 1; shutil.rmtree(d); continue
	open(p, "w", encoding="utf-8", newline="").write(s.replace(old, new, 1))
	r = subprocess.run(["node", T, os.path.join(d, H), p], capture_output=True, text=True)
	caught = r.returncode != 0 and "K5" in r.stdout
	first = (r.stdout.split("\n")[1].strip() if len(r.stdout.split("\n")) > 1 else r.stdout.strip())[:110]
	print("caught " if caught else "MISSED ", name, ("— " + first) if caught else r.stdout[:200])
	bad += 0 if caught else 1
	shutil.rmtree(d)
print("%d mutants, %d not caught" % (len(MUTANTS), bad))
sys.exit(1 if bad else 0)
