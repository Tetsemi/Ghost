#!/usr/bin/env python3
"""Negative tests for test_fixed_gear_rows.js (Todo 190: the Gear tab and Armor have added rows only, and migrateFixedGearRows moves each
fixed row that held an item): each one-edit mutant must be caught by the check named beside it.
Usage (repository root): python3 -I "Apply Scripts/mut_fixed_gear_rows.py" """
import os, shutil, subprocess, sys, tempfile

H, J, C = "ghost_of_arcadia.html", "translation.json", "ghost_of_arcadia.css"
T = os.path.abspath("Check Scripts/test_fixed_gear_rows.js")
MUTANTS = [
	# (name, file, old, new, check that must fail)
	("the migration is not called on open", H, '			migrateFixedGearRows();				/* one-time attr migration', '			/* one-time attr migration', "W7"),
	("the fixed row is not emptied", H, '					setAttrs(clear, { silent: true });\n', '', "X5"),
	("no shared Qty fallback", H, '						if (f === "qty" && isUnset(val) && !isUnset(v[shared]) && v[shared] !== "1") val = v[shared];\n', '', "X10"),
	("the moved rows go last", H, 'const order   = moved.filter((m) => !(sec.map[m.preset] && sec.map[m.preset].moved_to)).map((m) => m.id).concat(ordered, ids.filter((id) => !lower.includes(id.toLowerCase())));', 'const order   = ordered.concat(ids.filter((id) => !lower.includes(id.toLowerCase())), moved.map((m) => m.id));', "X8"),
	("the ids are not lowercased", H, 'order.map((id) => id.toLowerCase()));', 'order);', "X6"),
	("an Armor row with typed Soak only is left", H, 'const FIXED_GEAR_TYPED = { armor: ["physical_mdr", "arcane_mdr", "layer_mdr", "traits_mdr"] };', 'const FIXED_GEAR_TYPED = {};', "X13"),
	("a chip's Active state is dropped", H, 'entertainment: ["preset", "rev", "qty", "equipped_checkbox", "used_mdr", "chip_on", "chip_cat",', 'entertainment: ["preset", "rev", "qty", "equipped_checkbox", "used_mdr", "chip_cat",', "X18"),
	("a pending revision is not logged", H, '					if (logRows.length) logChange(logRows, { always: true });\n					if (section === "armor") recalcArmorTotals();', '					if (section === "armor") recalcArmorTotals();', "X16"),
	("no guard for a missing setSectionOrder", H, 'if (typeof setSectionOrder === "function") setSectionOrder(', 'setSectionOrder(', "X21"),
	("a static row count back in the table", H, '	bots:          { map: botsDataMap, ', '	bots:          { staticRows: 2, map: botsDataMap, ', "W1"),
	("the armor totals read a fixed row again", H, '	getAttrs(["showracials", "ct_soak_physical_total", "ct_soak_physical_from"], (vals) => {', '	getAttrs(["showracials", "ct_soak_physical_total", "ct_soak_physical_from", "armor1_physical_mdr"], (vals) => {', "W4"),
	("a fixed row back in the markup", H, '<fieldset class="repeating_clothinggear">', '<select name="attr_clothing1_preset"></select>\n\t\t\t\t\t\t<fieldset class="repeating_clothinggear">', "M1"),
	("the Armor fixed-row CSS back", C, '.ui-dialog .tab-content .charsheet .sheet-armor-header .flex-row,\n', '.ui-dialog .tab-content .charsheet .sheet-armor-header .flex-row,\n.ui-dialog .tab-content .charsheet .sheet-armor-default .flex-row,\n', "M4"),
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
