#!/usr/bin/env python3
"""Negative tests for the Kitsu migration and its mechanics: each one-edit mutant must be caught.
Usage (repository root): python3 -I "Apply Scripts/mut_ancestry_kitsu.py" """
import os, shutil, subprocess, sys, tempfile

H, C, T = "ghost_of_arcadia.html", "ghost_of_arcadia.css", "translation.json"
J = os.path.abspath("Source/GoA_Ancestries.json")
MT = os.path.abspath("Check Scripts/test_ancestry_mechanics.js")
PT = os.path.abspath("Check Scripts/test_skill_picks.js")
TT = os.path.abspath("Apply Scripts/test_ancestry_trees.py")
ST = os.path.abspath("Check Scripts/test_skill_pool_rules.js")
MUTANTS = [
	("owning the raiser is not enough", H, "raiser.owned || (v[raiser.box]", "(v[raiser.box]"),
	("raiser raises nothing", H, 'raises_usage_max: { talent: "a_different_approach", max: 2, owned: true }', 'raises_usage_max: { talent: "a_different_approach", max: 1, owned: true }'),
	("raiser stays in force without the talent", H, 'v[raiser.base] === "1" && (raiser.owned', '(raiser.owned'),
	("A Different Approach not a counter", H, "usage_tracker: \"counter\",\n\t\t\t\tusage_max: 1,\n\t\t\t\tstrain: \"2\"", "usage_max: 1,\n\t\t\t\tstrain: \"2\""),
	("ticking Master readies nothing", H, "|| tickedTalent?.arms_free_use) setAttrs", ") setAttrs"),
	("free Make Do leaves the box ticked", H, '{ [armer.armed]: "0", [source]: "0" }', '{ [armer.armed]: "0" }'),
	("free Make Do is not used up", H, '{ [armer.armed]: "0", [source]: "0" }', '{ [source]: "0" }'),
	("free Make Do still charges", H, "handleTrackerStrainDeduction(source, { free: true })", "handleTrackerStrainDeduction(source)"),
	("free Make Do without Master ticked", H, 'v[armer.base] === "1" && v[armer.armed] === "1" && v[armer.box] && v[armer.box] !== "0"', 'v[armer.armed] === "1"'),
	("Clear Scene keeps it readied", H, 'freeUseArmers().forEach((a) => { updates[a.armed] = "0"; });', ""),
	("Slicing offered", H, '<select name="attr_kitsu_hands_of_experience_pick1_techcyber" class="sheet-pick-skill sheet-pick-techcyber">\n', '<select name="attr_kitsu_hands_of_experience_pick1_techcyber" class="sheet-pick-skill sheet-pick-techcyber">\n<option value="slicing">Slicing</option>\n'),
	("old trait ticks kept", H, "if (stale.length) setAttrs", "if (false) setAttrs"),
	("wrong prerequisite", H, 'prerequisite: [ "soundweaver" ]', 'prerequisite: [ "selective_disclosure" ]'),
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
