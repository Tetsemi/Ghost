#!/usr/bin/env python3
"""Negative tests for test_ui_standards.js (Todos 195 and 194 and after: UI elements at the sheet's standard sizes and placements): each one-edit
mutant to the CSS must be caught by the check named beside it.
Usage (repository root): python3 -I "Apply Scripts/mut_ui_standards.py" """
import os, shutil, subprocess, sys, tempfile

H, J, C = "ghost_of_arcadia.html", "translation.json", "ghost_of_arcadia.css"
T = os.path.abspath("Check Scripts/test_ui_standards.js")
MUTANTS = [
	# (name, file, old, new, check that must fail)
	("the E boxes back at their column size", C, '.ui-dialog .tab-content .charsheet .sheet-cybertech input.cw-mod-toggle,\n.ui-dialog .tab-content .charsheet .sheet-cybertech input.ct-mod-checkbox {', '.ui-dialog .tab-content .charsheet .sheet-cybertech input.ct-mod-checkbox {', "C1"),
	("a 14px box", C, '\tflex: 0 0 13px;\n\theight: 13px;', '\tflex: 0 0 13px;\n\theight: 14px;', "C2"),
	("no margins, so the column shrinks", C, '\tmargin: 0 5.5px;\n\twidth: 13px;', '\twidth: 13px;', "C2"),
	("the vehicle weapon bubble opens left again", C, '.ui-dialog .tab-content .charsheet .vweapon-traits .sheet-tooltip-bubble { left: auto; right: 0; }', '.ui-dialog .tab-content .charsheet .vweapon-traits .sheet-tooltip-bubble { left: 0; }', "B1"),
	("the E column rule dropped", C, '.ui-dialog .tab-content .charsheet .sheet-cybertech .cw-mod-toggle       { flex: 0 0 24px; text-align: center; }\n', '', "C3"),
]
bad = 0
for name, f, old, new, want in MUTANTS:
	d = tempfile.mkdtemp()
	for x in (H, J, C): shutil.copy(x, d)
	p = os.path.join(d, f)
	s = open(p, encoding="utf-8", newline="").read().replace("\r\n", "\n")
	if s.count(old) < 1 or s.count(old) > 1:
		print("MUTANT DID NOT APPLY:", name, s.count(old)); bad += 1; shutil.rmtree(d); continue
	open(p, "w", encoding="utf-8", newline="").write(s.replace(old, new, 1))
	r = subprocess.run(["node", T, os.path.join(d, H)], capture_output=True, text=True)
	caught = r.returncode != 0 and want in r.stdout
	print("caught " if caught else "MISSED ", name, ("— " + want) if caught else ("— wanted " + want + "; got: " + r.stdout.strip()[:200]))
	bad += 0 if caught else 1
	shutil.rmtree(d)
print("%d mutants, %d not caught" % (len(MUTANTS), bad))
sys.exit(1 if bad else 0)
