#!/usr/bin/env python3
"""Negative tests for test_cyber_prereqs.js (Todo 189, the cyberware prerequisite warning): each one-edit mutant, to the sheet, translation.json
or the CSS, must be caught by the check named beside it.
Usage (repository root): python3 -I "Apply Scripts/mut_cyber_prereqs.py" """
import os, shutil, subprocess, sys, tempfile

H, J, C = "ghost_of_arcadia.html", "translation.json", "ghost_of_arcadia.css"
T = os.path.abspath("Check Scripts/test_cyber_prereqs.js")
MUTANTS = [
	# (name, file, old, new, check that must fail)
	("a Skill Rig without its Chip Socket", H, 'prerequisites_key: "cw_neu_prereq_neural_link_chip_socket-u",\n\t\tprerequisites:    [ "neural_link", "chip_socket" ],\n\t\tstat_bonus_key:   null,\n\t\teffect_short_key: "cw_neu_skill_rig_level_2_short-u",', 'prerequisites_key: "cw_neu_prereq_neural_link_chip_socket-u",\n\t\tprerequisites:    [ "neural_link" ],\n\t\tstat_bonus_key:   null,\n\t\teffect_short_key: "cw_neu_skill_rig_level_2_short-u",', "D1"),
	("the Blood Infuser loses its list", H, '\t\tprerequisites:    [ "neural_link", "bio_monitor", "auto_injector_rig" ],\n', '', "D1"),
	("the Chip Socket names a preset that does not exist", H, 'keys:    [ "chip_socket_level_1", "chip_socket_level_2", "chip_socket_level_3" ]', 'keys:    [ "chip_socket_level_1", "chip_socket_level_2", "chip_socket_level_4" ]', "W3"),
	("the Bio-Monitor in the wrong section", H, 'bio_monitor: {\n\t\tsection: "internal",', 'bio_monitor: {\n\t\tsection: "neuralware",', "D3"),
	("no Chip Socket label", J, '"cw_prereq_chip_socket-u": "Chip Socket",', '"cw_prereq_chip_socket-x": "Chip Socket",', "D4"),
	("a present prerequisite still flags", H, 'return !!r && r.keys.some((k) => installed[r.section].has(k));', 'return false;', "W3"),
	("the Missing text names nothing", H, '.replace("{list}", missing.map((req) => tr(cyberPrereqDataMap[req].label)).join(", "))', '.replace("{list}", "")', "W1"),
	("Internal rows not checked", H, '\t{ section: "internal",   prefix: "int_", map: () => internalCyberDataMap },\n', '', "W6"),
	("the watcher misses the removals", H, 'on("change:repeating_neuralware:neu_preset remove:repeating_neuralware change:repeating_internal:int_preset remove:repeating_internal", recalcCyberPrereqs);', 'on("change:repeating_neuralware:neu_preset change:repeating_internal:int_preset", recalcCyberPrereqs);', "E1"),
	("no on-open refresh", H, '\t\t\trecalcCyberPrereqs();\t\t\t\t/* on-open refresh (Todo 189)', '\t\t\t/* on-open refresh (Todo 189)', "E3"),
	("the Internal cell has no flag", H, '<input type="hidden" class="sheet-overflow-mirror" name="attr_int_prereq_missing" value="0"/>', '<input type="hidden" class="sheet-overflow-mirror" name="attr_int_prereq_missing_x" value="0"/>', "M1"),
	("the full text is not hidden", C, '.ui-dialog .tab-content .charsheet .sheet-cybertech input.sheet-overflow-mirror[value="1"] ~ .cw-prerequisites .sheet-prereq-full { display: none; }\n', '', "M3"),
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
