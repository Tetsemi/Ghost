#!/usr/bin/env python3
"""Negative tests for the tracker cards migration and its mechanics: each one-edit mutant must be caught.
Usage (repository root): python3 -I "Apply Scripts/mut_ancestry_tracker_cards.py" """
import os, shutil, subprocess, sys, tempfile

H, C, T = "ghost_of_arcadia.html", "ghost_of_arcadia.css", "translation.json"
J = os.path.abspath("Source/GoA_Ancestries.json")
MT = os.path.abspath("Check Scripts/test_ancestry_mechanics.js")
PT = os.path.abspath("Check Scripts/test_skill_picks.js")
TT = os.path.abspath("Apply Scripts/test_ancestry_trees.py")
ST = os.path.abspath("Check Scripts/test_skill_pool_rules.js")
MUTANTS = [
	("a step past the ceiling posts no card", H, 'getAttrs(["name"], (cv) => refuseUse(box, "tracker_use_spent-u", cv));', ""),
	("the ceiling card gives the wrong reason", H, 'refuseUse(box, "tracker_use_spent-u", cv)', 'refuseUse(box, "tracker_scene_cap-u", cv)'),
	("Clear Scene posts no card", H, 'postClearCard("tracker_clear_scene_title-u", "tracker_clear_scene_note-u");', ""),
	("Clear Session posts no card", H, 'postClearCard("tracker_clear_session_title-u", "tracker_clear_session_note-u");', ""),
	("Clear Session posts the Scene card", H, 'postClearCard("tracker_clear_session_title-u", "tracker_clear_session_note-u");', 'postClearCard("tracker_clear_scene_title-u", "tracker_clear_scene_note-u");'),
	("the card does not name the character", H, "{{name=${tr(titleKey)}\\n${v.name || \"Character\"}}}", "{{name=${tr(titleKey)}}}"),
	("a zero-cost use shows a Rolled row", H, "{{modifier=[[0]]}} {{norolled=1}} {{diceroll=[[0]]}} {{remaining_strain=", "{{modifier=[[0]]}} {{diceroll=[[0]]}} {{remaining_strain="),
	("the card shows a rolled row", H, "{{modifier=[[0]]}} {{norolled=1}} {{result=${tr(noteKey)}}}", "{{modifier=[[0]]}} {{result=${tr(noteKey)}}}"),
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
