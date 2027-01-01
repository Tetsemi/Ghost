#!/usr/bin/env python3
"""Negative tests for test_gear_revisions.js (Todo 57): each one-edit mutant, to the sheet or translation.json, must be caught by the
check named beside it.
Usage (repository root): python3 -I "Apply Scripts/mut_gear_revisions.py" """
import os, shutil, subprocess, sys, tempfile

H, J, C = "ghost_of_arcadia.html", "translation.json", "ghost_of_arcadia.css"
T = os.path.abspath("Check Scripts/test_gear_revisions.js")
MUTANTS = [
	# (name, file, old, new, check that must fail)
	("Wardweave keeps the old Veil Soak", H, '\t\tveil:          2,\n\t\tlayer:         "outerlayer",\n\t\tlayer_key:     "armor_layer_outerlayer-u",\n\t\tcost:          4500,\n\t\trarity:        "permit",', '\t\tveil:          1,\n\t\tlayer:         "outerlayer",\n\t\tlayer_key:     "armor_layer_outerlayer-u",\n\t\tcost:          4500,\n\t\trarity:        "permit",', "A2"),
	("SableCorp loses its Unpowered Soak", H, "\t\tunpowered:     { physical: 5, veil: 0 },\n", "", "A2"),
	("traits in another order", H, 'traits:        ["modular_2", "stealth_penalty_10"],\n\t\tpcell_required: false,\n\t\trevisions:     [ { date: "2026-12-30", from: { cost: 10000', 'traits:        ["stealth_penalty_10", "modular_2"],\n\t\tpcell_required: false,\n\t\trevisions:     [ { date: "2026-12-30", from: { cost: 10000', "A2"),
	("Duskweave is deleted", H, "\tduskweave_jacket: {\n", "\tduskweave_jacket_gone: {\n", "A1"),
	("Duskweave is no longer retired", H, "\t\tretired:       true,\n", "", "A6"),
	("a trait label is missing", J, '\t"armor_trait_encumbering-u": "Encumbering",\n', "", "A7"),
	("a revision names a value that did not change", H, "from: { cost: 1400,", "from: { cost: 2200,", "V4"),
	("the retired option can be picked (first select)", H, '<option value="duskweave_jacket" disabled data-i18n="armor_duskweave_jacket-u">', '<option value="duskweave_jacket" data-i18n="armor_duskweave_jacket-u">', "P4"),
	("the outerlayer group falls out of order (the one select since Todo 190)", H, '<option value="arcplate_warden_harness" data-i18n="armor_arcplate_warden_harness-u">Arcplate Warden Harness</option>\n\t\t\t\t\t\t\t\t\t\t<option value="corsec_tactical_vest" data-i18n="armor_corsec_tactical_vest-u">CorSec Tactical Vest</option>', '<option value="corsec_tactical_vest" data-i18n="armor_corsec_tactical_vest-u">CorSec Tactical Vest</option>\n\t\t\t\t\t\t\t\t\t\t<option value="arcplate_warden_harness" data-i18n="armor_arcplate_warden_harness-u">Arcplate Warden Harness</option>', "P7"),
	("a pick stores no revision date", H, "\tif (rev) attrs[name(section + \"_rev\")] = rev;\n", "", "L2"),
	("an existing row is never logged", H, "\t\t\t\t\t\tlogRows.push(...gearRevisionLogRows(section, sec.map[preset], v[p + section + \"_rev\"]));\n", "", "L1"),
	("a row is logged on every open", H, "filter(([r]) => r.date > (rowRev || \"\"))", "filter(([r]) => r.date >= (rowRev || \"\"))", "L4"),
	("a later revision is told from the current value", H, "fmt(next ? next.from[f] : entry[f])", "fmt(entry[f])", "L7"),
	("the log waits for the creation lock", H, "if (Object.keys(updates).length) setAttrs(updates);\n\t\t\t\tif (logRows.length) logChange(logRows, { always: true });", "if (Object.keys(updates).length) setAttrs(updates);\n\t\t\t\tif (logRows.length) logChange(logRows);", "L10"),
	("Powered drops its Unpowered Soak", H, "(t === \"powered\" && entry.unpowered)", "(false)", "T3"),
	("Veil-Shielded loses its hyphen", J, '"armor_trait_veil_shielded-u": "Veil-Shielded"', '"armor_trait_veil_shielded-u": "Veil Shielded"', "T2"),
	("the Category column stays in the header", H, '<div class="flex-cell armor-price"><span data-i18n="gear_price-u">Price</span></div>', '<div class="flex-cell armor-category"><span data-i18n="gear_price-u">Price</span></div>', "M1"),
	("the added row loses its revision date", H, '<input type="hidden" name="attr_armor_rev" value=""/>', '', "M6"),
	("the second Soak column reads Arcane", J, '"armor_arcane-u": "Veil"', '"armor_arcane-u": "Arc."', "M8"),
]
bad = 0
for name, f, old, new, want in MUTANTS:
	d = tempfile.mkdtemp()
	for x in (H, J, C): shutil.copy(x, d)
	p = os.path.join(d, f)
	s = open(p, encoding="utf-8", newline="").read().replace("\r\n", "\n")
	# the three armor preset selects repeat their text: those mutants edit the first copy
	if s.count(old) < 1 or (s.count(old) > 1 and want not in ("P2", "P4")):
		print("MUTANT DID NOT APPLY:", name, s.count(old)); bad += 1; shutil.rmtree(d); continue
	open(p, "w", encoding="utf-8", newline="").write(s.replace(old, new, 1))
	r = subprocess.run(["node", T, os.path.join(d, H)], capture_output=True, text=True)
	caught = r.returncode != 0 and want in r.stdout
	print("caught " if caught else "MISSED ", name, ("— " + want) if caught else ("— wanted " + want + "; got: " + r.stdout.strip()[:200]))
	bad += 0 if caught else 1
	shutil.rmtree(d)
print("%d mutants, %d not caught" % (len(MUTANTS), bad))
sys.exit(1 if bad else 0)
