#!/usr/bin/env python3
"""Negative tests for test_cyberware_update.js (Todo 62, the Volume II cyberware and its update log): each one-edit mutant, to the sheet or
translation.json, must be caught by the check named beside it.
Usage (repository root): python3 -I "Apply Scripts/mut_cyberware_update.py" """
import os, shutil, subprocess, sys, tempfile

H, J, C = "ghost_of_arcadia.html", "translation.json", "ghost_of_arcadia.css"
T = os.path.abspath("Check Scripts/test_cyberware_update.js")
MUTANTS = [
	# (name, file, old, new, check that must fail)
	("a price left at the old value", H, '\t\tcost:             "110,000 Cr",', '\t\tcost:             "380,000 Cr",', "A4"),
	("a Vitality left at the old value", H, '\t\tname_key:         "cw_aud_echotech_basic_suite-u",\n\t\tvitality:         1,', '\t\tname_key:         "cw_aud_echotech_basic_suite-u",\n\t\tvitality:         2,', "A4"),
	("a new item missing", H, '\tneural_firewall: {', '\tneural_firewall_x: {', "A1"),
	("a name left as the sheet had it", J, '"cw_neu_dreamfeed_interface_port-u": "DreamFeed Neural Interface"', '"cw_neu_dreamfeed_interface_port-u": "DreamFeed Interface Port"', "A3"),
	("a misspelled Arcanotech", J, '"cw_opt_hyperion_etheric_vision-u": "Etheric Vision Arcanotech Eyes"', '"cw_opt_hyperion_etheric_vision-u": "Etheric Vision Archanotech Eyes"', "A7"),
	("a kept entry restamped", H, '\t\teffect_key:       "cw_int_subdermal_holster_rules-u",\n\t\tsource: { doc: "gear_loadout-u"', '\t\teffect_key:       "cw_int_subdermal_holster_rules-u",\n\t\tsource: { doc: "field_reference-u"', "K1"),
	("a revision naming an unchanged value", H, 'revisions:   [ { date: "2026-12-31", from: { cost: "200 Cr" } } ],', 'revisions:   [ { date: "2026-12-31", from: { cost: "250 Cr" } } ],', "V3"),
	("Veil Sight not retired", H, '\t\tretired:          true,\n\t\trevisions:        [ { date: "2026-12-31", retired: true } ],', '\t\trevisions:        [ { date: "2026-12-31", retired: true } ],', "R1"),
	("a move to a missing entry", H, 'moved_to:         { section: "neuralware", key: "kinetic_reflex_suite_level_1" }', 'moved_to:         { section: "neuralware", key: "kinetic_reflex_suite_level_9" }', "R2"),
	("a retired option left enabled", H, '<option value="veil_sight" disabled data-i18n="cw_opt_mod_veil_sight-u">', '<option value="veil_sight" data-i18n="cw_opt_mod_veil_sight-u">', "P2"),
	("a hidden rev input missing", H, '<input type="hidden" name="attr_cos_rev" value=""/>', '', "P1"),
	("the apply does not store the date", H, '\t\t[prefix + "cos_rev"]:                gearRevisionLatest(data),', '', "L2"),
	("the init does not log", H, '\t\t\t\tlogRows.push(...gearRevisionLogRows("cosmeticware", cosmeticwareDataMap[key], rows[p + "cos_rev"], "cyberware"));\n', '', "L1"),
	("filed under Gear", H, '\t\t\t\tlogRows.push(...gearRevisionLogRows("cosmeticware", cosmeticwareDataMap[key], rows[p + "cos_rev"], "cyberware"));', '\t\t\t\tlogRows.push(...gearRevisionLogRows("cosmeticware", cosmeticwareDataMap[key], rows[p + "cos_rev"]));', "L1"),
	("Capacity unlabelled", H, '\t\tcapacity:         ["ct_capacity-u", String],\n', '', "L4"),
	("limb slots not logged", H, '\t\t\t\t\tif (modKey) logRows.push(...gearRevisionLogRows("cyberlimbmods", cyberlimbModDataMap[modKey], rows[p + `limb_mod${n}_rev`], "cyberware"));\n', '', "L9"),
	("a moved row is applied in place", H, '\t\t\t\tif (entry && entry.moved_to) { logRows.push(...moveCyberRow("internal", id, key)); return; }\n', '', "M1"),
	("a move without the new entry's revisions", H, '\t\t...gearRevisionLogRows(moved.section, to.map[moved.key], "", "cyberware"),\n', '', "M3"),
	("the old row stays", H, '\t\tremoveRepeatingRow(`${from.repeating}_${id}`);\n\t});\n\tconst subject', '\t});\n\tconst subject', "M1"),
	("the Neural Link counted off preset rows again", H, '\t\t\t\tpresetSlots += s;', '\t\t\t\tif (s > 0) { hasNeuralware = true; neuralwareSlots += s; }', "S1"),
	("no slot warning", H, '\t\t\t\tct_neuralware_slots_over: slots > 5 ? "1" : "0",', '\t\t\t\tct_neuralware_slots_over: "0",', "S2"),
	("no Capacity warning", H, '[`${stem}_capacity_over`]: used > capacity ? "1" : "0"', '[`${stem}_capacity_over`]: "0"', "C2"),
	("the overflow cell lost", H, '<div class="flex-cell cw-capacity-used sheet-overflow-sensitive-cell"><span name="attr_limb_capacity_used_mdr">', '<div class="flex-cell cw-capacity-used"><span name="attr_limb_capacity_used_mdr">', "C3"),
	("a CortexNode rating wrong", H, 'omnideck:         { stability: 7, programs: 6, mods: 2 }', 'omnideck:         { stability: 7, programs: 5, mods: 2 }', "O1"),
]
bad = 0
for name, f, old, new, want in MUTANTS:
	d = tempfile.mkdtemp()
	for x in (H, J, C): shutil.copy(x, d)
	p = os.path.join(d, f)
	s = open(p, encoding="utf-8", newline="").read().replace("\r\n", "\n")
	# the eight enhancement slots share their options: that mutant edits the first slot's
	if s.count(old) < 1 or (s.count(old) > 1 and want != "P2"):
		print("MUTANT DID NOT APPLY:", name, s.count(old)); bad += 1; shutil.rmtree(d); continue
	open(p, "w", encoding="utf-8", newline="").write(s.replace(old, new, 1))
	r = subprocess.run(["node", T, os.path.join(d, H)], capture_output=True, text=True)
	caught = r.returncode != 0 and want in r.stdout
	print("caught " if caught else "MISSED ", name, ("— " + want) if caught else ("— wanted " + want + "; got: " + r.stdout.strip()[:300]))
	bad += 0 if caught else 1
	shutil.rmtree(d)
print("%d mutants, %d not caught" % (len(MUTANTS), bad))
sys.exit(1 if bad else 0)
