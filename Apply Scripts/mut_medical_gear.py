#!/usr/bin/env python3
"""Negative tests for test_medical_gear.js (Todo 57, the medical and drug catalogs): each one-edit mutant, to the sheet or translation.json, must be caught by the
check named beside it.
Usage (repository root): python3 -I "Apply Scripts/mut_medical_gear.py" """
import os, shutil, subprocess, sys, tempfile

H, J, C = "ghost_of_arcadia.html", "translation.json", "ghost_of_arcadia.css"
T = os.path.abspath("Check Scripts/test_medical_gear.js")
MUTANTS = [
	# (name, file, old, new, check that must fail)
	("StimPax keeps its old heal roll", H, '\t\theal_roll:         "1d4+2",', '\t\theal_roll:         "1d6",', "A2"),
	("NanoClot still needs First Aid", H, '\t\tuses:              1,\n\t\tskill_bonus_pct:   0,\n\t\troll_required:     null,\n\t\tticks_saturation:  false,\n\t\teffect_key:        "gear_nanoclot_injector_effect-u",', '\t\tuses:              1,\n\t\tskill_bonus_pct:   0,\n\t\troll_required:     "first_aid",\n\t\tticks_saturation:  false,\n\t\teffect_key:        "gear_nanoclot_injector_effect-u",', "A2"),
	("CryoChill counts one dose", H, '\t\tstrain_restore: "all",\n\t\tdose_count:     2,', '\t\tstrain_restore: "all",\n\t\tdose_count:     1,', "A2"),
	("VeilKiss keeps its old rarity", H, '\t\tcost:       2500,\n\t\trarity:     "illegal",', '\t\tcost:       2500,\n\t\trarity:     "restricted",', "A2"),
	("the VitalBand is missing", H, '\tlifeline_vitalband: {', '\tlifeline_vitalband_gone: {', "A1"),
	("the new ShockBright effect has no text", J, '\t"pharma_shockbright_effect-u":', '\t"pharma_shockbright_effect_x-u":', "A4"),
	("SynthDream is not retired", H, '\t\tretired:    true,\n\t\trevisions:  [ { date: "2026-12-30", retired: true } ],', '', "A6"),
	("ShockBright moves nowhere", H, '\t\tmoved_to:       { section: "pharma", key: "shockbright" },\n', '', "A8"),
	("BioKnit moves to a missing entry", H, 'moved_to:   { section: "medtech", key: "bioknit_recovery_patch" }', 'moved_to:   { section: "medtech", key: "bioknit_patch" }', "A7"),
	("a compound keeps a daily limit", H, '\t\tstrain_restore: "4d6",\n', '\t\tstrain_restore: "4d6",\n\t\tdaily_limit:    3,\n', "A10"),
	("a retired option can be picked", H, '<option value="voxstim" disabled data-i18n="gear_voxstim-u">', '<option value="voxstim" data-i18n="gear_voxstim-u">', "P3"),
	("the medtech list falls out of order", H, '<option value="bioknit_recovery_patch" data-i18n="gear_bioknit_recovery_patch-u">BioKnit Recovery Patch</option>\n\t\t\t\t\t\t\t\t\t\t\t<option value="combat_medkit"', '<option value="combat_medkit_x"', "P2"),
	("a moved row is applied, not moved", H, "\t\t\t\t\tif (moved) { logRows.push(...moveGearRow(section, id, preset, v)); return; }\n", "", "X1"),
	("the old row is left behind", H, "\t\tremoveRepeatingRow(`${sec.repeating}_${id}`);\n", "", "X1"),
	("Qty is not carried", H, 'carry: { qty: "pharma_qty", equipped: "pharma_equipped_checkbox" }', 'carry: { equipped: "pharma_equipped_checkbox" }', "X3"),
	("the new row is not filled", H, "\t\tapplyGearPreset(moved.section, newP, moved.key);\n", "", "X3"),
	("the move is not logged", H, "\t\t\t\t\tif (moved) { logRows.push(...moveGearRow(section, id, preset, v)); return; }", "\t\t\t\t\tif (moved) { moveGearRow(section, id, preset, v); return; }", "X5"),
	("the heal roll change is not named", H, '\t\t\theal_roll:     ["medtech_heal_roll-u", (v) => v || tr("medtech_no_roll-u")],\n', '', "X5"),
	("the Doses column shows the old daily limit", H, 'strain_daily_mdr:           entry ? String(entry.dose_count || 1) : " ",', 'strain_daily_mdr:           entry ? "3" : " ",', "D2"),
	("the header still says Daily Limit", J, '"strain_daily_limit-u": "Doses"', '"strain_daily_limit-u": "Daily Limit"', "D1"),
	("CryoChill rolls [[all]] again", H, 'const rollsDice  = restores && entry.strain_restore !== "all";', 'const rollsDice  = restores;', "D4"),
	("CryoChill's card does not say what it restores", H, 'const allNote    = restores && !rollsDice ? tr("strain_restore_all_note-u") + " " : "";', 'const allNote    = "";', "D5"),
]
bad = 0
for name, f, old, new, want in MUTANTS:
	d = tempfile.mkdtemp()
	for x in (H, J, C): shutil.copy(x, d)
	p = os.path.join(d, f)
	s = open(p, encoding="utf-8", newline="").read().replace("\r\n", "\n")
	# the three armor preset selects repeat their text: those mutants edit the first copy
	if s.count(old) < 1 or (s.count(old) > 1 and want not in ()):
		print("MUTANT DID NOT APPLY:", name, s.count(old)); bad += 1; shutil.rmtree(d); continue
	open(p, "w", encoding="utf-8", newline="").write(s.replace(old, new, 1))
	r = subprocess.run(["node", T, os.path.join(d, H)], capture_output=True, text=True)
	caught = r.returncode != 0 and want in r.stdout
	print("caught " if caught else "MISSED ", name, ("— " + want) if caught else ("— wanted " + want + "; got: " + r.stdout.strip()[:200]))
	bad += 0 if caught else 1
	shutil.rmtree(d)
print("%d mutants, %d not caught" % (len(MUTANTS), bad))
sys.exit(1 if bad else 0)
