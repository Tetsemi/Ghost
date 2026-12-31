#!/usr/bin/env python3
"""Negative tests for the Veyra migration and its mechanics: each one-edit mutant must be caught.
Usage (repository root): python3 -I "Apply Scripts/mut_ancestry_veyra.py" """
import os, shutil, subprocess, sys, tempfile

H, C, T = "ghost_of_arcadia.html", "ghost_of_arcadia.css", "translation.json"
J = os.path.abspath("Source/GoA_Ancestries.json")
MT = os.path.abspath("Check Scripts/test_ancestry_mechanics.js")
PT = os.path.abspath("Check Scripts/test_skill_picks.js")
TT = os.path.abspath("Apply Scripts/test_ancestry_trees.py")
ST = os.path.abspath("Check Scripts/test_skill_pool_rules.js")
MUTANTS = [
	("no once-a-Scene cap on the counter", H, "\t\t\t\tscene_cap: 1,\n", ""),
	("cap not checked on a first tick", H, "if (sceneUsed >= sceneCap) {", "if (false) {"),
	("cap not checked on a step", H, "if (sceneUsed + (next - prev) > cap) {", "if (false) {"),
	("cap not checked on a spent use", H, 'cap > 0 && sceneUsed >= cap ? "tracker_scene_cap-u" : ""', '""'),
	("Clear Scene keeps the Scene count", H, 'sceneCapCounters().forEach((c) => { updates[`${c.box}_scene_uses`] = "0"; });\n\t\t/* the one-per-Scene limits of a Strain compound administration, a StimPax and a Field Treatment (Todo 69) */\n\t\tObject.assign(updates, { strain_dose_scene: "0", stimpax_scene: "0", field_treatment_scene: "0" });\n\n\t\t// Get all repeating_scene', "// Get all repeating_scene"),
	("Function Before Form raises nothing", H, 'raises_usage_max: { talent: "an_overlooked_possibility", max: 2, owned: true }', 'raises_usage_max: { talent: "an_overlooked_possibility", max: 1, owned: true }'),
	("Overlooked Possibility not a counter", H, '\t\t\t\tusage_tracker: "counter",\n\t\t\t\tusage_max: 1,\n\t\t\t\tscene_cap: 1,', "\t\t\t\tscene_cap: 1,"),
	("Shape of Silence spends nothing", H, 'spends_use: "resonant_survey",', ""),
	("Purpose Rewritten spends nothing", H, 'spends_use: "an_overlooked_possibility",', ""),
	("Many Voices spends nothing", H, 'spends_use: "distributed_expertise",', ""),
	("free Missing Perspective unticks its box", H, 'armer.spends ? { [armer.armed]: "0" } :', ""),
	("Many Voices free use not marked spending", H, "free_use_spends: true,", ""),
	("old trait ticks kept", H, "if (stale.length) setAttrs", "if (false) setAttrs"),
	("wrong prerequisite", H, 'prerequisite: [ "acoustic_horizon" ]', 'prerequisite: [ "echo_signature" ]'),
]
bad = 0
for name, f, old, new in MUTANTS:
	d = tempfile.mkdtemp()
	for x in (H, C, T):
		shutil.copy(x, d)
	p = os.path.join(d, f)
	s = open(p, encoding="utf-8", newline="").read().replace("\r\n", "\n")
	if s.count(old) < 1:
		print("MUTANT DID NOT APPLY:", name); bad += 1; continue
	open(p, "w", encoding="utf-8", newline="").write(s.replace(old, new, 1))
	h, c = os.path.join(d, H), os.path.join(d, C)
	runs = (["node", MT, h], ["node", PT, h, c], ["node", ST, h], [sys.executable, "-I", TT, h, c, os.path.join(d, T), J])
	caught = any(subprocess.run(r, capture_output=True, text=True).returncode for r in runs)
	print("caught " if caught else "MISSED ", name)
	bad += 0 if caught else 1
	shutil.rmtree(d)
print("%d mutants, %d not caught" % (len(MUTANTS), bad))
sys.exit(1 if bad else 0)
