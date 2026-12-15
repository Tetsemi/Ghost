#!/usr/bin/env python3
"""Negative tests for the Feran migration and its mechanics: each one-edit mutant must be caught.
Usage (repository root): python3 -I "Apply Scripts/mut_ancestry_feran.py" """
import os, shutil, subprocess, sys, tempfile

H, C, T = "ghost_of_arcadia.html", "ghost_of_arcadia.css", "translation.json"
J = os.path.abspath("Source/GoA_Ancestries.json")
MT = os.path.abspath("Check Scripts/test_ancestry_mechanics.js")
PT = os.path.abspath("Check Scripts/test_skill_picks.js")
TT = os.path.abspath("Apply Scripts/test_ancestry_trees.py")
ST = os.path.abspath("Check Scripts/test_skill_pool_rules.js")
MUTANTS = [
	("echoed sibling tick pays", H, 'if (siblings.length && ticked && eventInfo?.sourceType === "sheetworker") return;', ""),
	("extra box not paired", H, "if (!t.extra_use?.shared) return;", "return;"),
	("free stand allowed while Exhausted", H, "if (curStrain < needed) {", "if (curStrain < needed && !(parsed.isFixed && parsed.fixedVal === 0)) {"),
	("World of Echoes raises nothing", H, "done(inForce ? raiser.max : own);", "done(own);"),
	("raised ceiling needs no arming", H, ' && v[`${raiser.base}_armed`] === "1";\n    done', ";\n    done"),
	("ticking does not arm it", H, "tickedTalent?.strain_discount || tickedTalent?.raises_usage_max", "tickedTalent?.strain_discount"),
	("Clear Scene leaves it in force", H, 'usageCeilingRaisers().forEach((r) => { updates[`${r.base}_armed`] = "0"; });', ""),
	("counter has no ceiling", H, "usage_max: 1,\n", "usage_max: 0,\n"),
	("old trait ticks kept", H, "if (stale.length) setAttrs", "if (false) setAttrs"),
	("stay standing is free", H, 'extra_use: { key: "stay_standing", strain: "2", shared: true }', 'extra_use: { key: "stay_standing", strain: "", shared: true }'),
	("wrong prerequisite", H, 'prerequisite: [ "sensory_discrimination" ]', 'prerequisite: [ "clean_footing" ]'),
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
