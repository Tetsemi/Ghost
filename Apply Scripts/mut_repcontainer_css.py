#!/usr/bin/env python3
"""Negative tests for test_repcontainer_css.js (Todo 177): each one-edit mutant, to the sheet or its CSS, must be caught by
the check named beside it.
Usage (repository root): python3 -I "Apply Scripts/mut_repcontainer_css.py" """
import os, shutil, subprocess, sys, tempfile

H, J, C = "ghost_of_arcadia.html", "translation.json", "ghost_of_arcadia.css"
T = os.path.abspath("Check Scripts/test_repcontainer_css.js")
P = ".ui-dialog .tab-content .charsheet "
USE = ' .sheet-val-roll-static button[type="roll"].new-roll'
MUTANTS = [
	# (name, file, old, new, check that must fail)
	("the Clothing header leaves the house header rule", C, P + ".sheet-clothing-header,\n", "", "H2 .sheet-clothing-header"),
	("the Drones header cells leave the header cell rule", C, P + ".sheet-drones-header .flex-cell,\n", "", "H3 .sheet-drones-header"),
	("the Inventory header leaves the house header rule", C, P + ".sheet-inventory-item-header,\n", "", "H2 .sheet-inventory-item-header"),
	("the house header rule is no longer bold", C, P + ".sheet-vehicle-stat-head {\n\tbackground-color: var(--cs_btn_inactive_bg);\n\tcolor: var(--cs_btn_inactive_text);\n\tfont-weight: bold;", P + ".sheet-vehicle-stat-head {\n\tbackground-color: var(--cs_btn_inactive_bg);\n\tcolor: var(--cs_btn_inactive_text);", "H1"),
	("the Inventory header loses its Session colours", C, ",\n" + P + ".sheet-inventory-item-appl-header .item-appl-uses-session, " + P + ".sheet-inventory-item-appl-header .item-appl-used-session {", " {", "H4"),
	("the Entertainment Price keeps its 10px in the header", C, P + ".sheet-vweapon-header .flex-cell,\n" + P + ".sheet-entertainment-header .flex-cell {", P + ".sheet-vweapon-header .flex-cell {", "H5"),
	("a new gear section's header is left plain", H, '<div class="sheet-clothing-header">', '<div class="sheet-newgear-header">', "H2 .sheet-newgear-header"),
	("the Med-Tech manual Use button goes back through the fieldset", C, P + '.repcontainer[data-groupname="repeating_medtechmanual"]' + USE, P + ".repeating_medtechmanual" + USE, "U1 the medtechmanual"),
	("the pharmaceutical Use button goes back through the fieldset", C, P + '.repcontainer[data-groupname="repeating_pharmagear"]' + USE, P + ".repeating_pharmagear" + USE, "U1 the pharmagear"),
	("the Safehouse cells go back through the fieldset", C, P + '.repcontainer[data-groupname="repeating_safehouses"] .flex-cell,', P + ".repeating_safehouses .flex-cell,", "L1 the safehouses"),
	("the Feature readouts go back through the fieldset", C, P + '.repcontainer[data-groupname="repeating_lifestylefeatures"] .flex-cell span,', P + ".repeating_lifestylefeatures .flex-cell span,", "L2 the lifestylefeatures"),
	("a Weapons row selector through the fieldset comes back", C, P + ".sheet-weapon-block .flex-row {", P + ".sheet-weapon-block .flex-row,\n" + P + ".repeating_weaponsmdr .flex-row {", "D1"),
	("the Inventory container rule comes back", C, P + ".sheet-gear-flex {", P + ".repeating_inventory-item { background-color: var(--cs_ui_element_bg); }\n" + P + ".sheet-gear-flex {", "D1"),
	("the Cyber Optics header row loses its header colour", C, P + ".sheet-cybertech .sheet-cw-opt-header,\n" + P + ".sheet-cybertech .sheet-cw-aud-header {\n\tbackground-color: var(--cs_section_head_bg_color);", P + ".sheet-cybertech .sheet-cw-aud-header {\n\tbackground-color: var(--cs_section_head_bg_color);", "H6 the Cybertech .sheet-cw-opt-header"),
]
bad = 0
for name, f, old, new, want in MUTANTS:
	d = tempfile.mkdtemp()
	for x in (H, J, C): shutil.copy(x, d)
	p = os.path.join(d, f)
	s = open(p, encoding="utf-8", newline="").read().replace("\r\n", "\n")
	if s.count(old) != 1:
		print("MUTANT DID NOT APPLY:", name); bad += 1; shutil.rmtree(d); continue
	open(p, "w", encoding="utf-8", newline="").write(s.replace(old, new, 1))
	r = subprocess.run(["node", T, os.path.join(d, H)], capture_output=True, text=True)
	caught = r.returncode != 0 and want in r.stdout
	print("caught " if caught else "MISSED ", name, ("— " + want) if caught else ("— wanted " + want + "; got: " + r.stdout.strip()[:160]))
	bad += 0 if caught else 1
	shutil.rmtree(d)
print("%d mutants, %d not caught" % (len(MUTANTS), bad))
sys.exit(1 if bad else 0)
