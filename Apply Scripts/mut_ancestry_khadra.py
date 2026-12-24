#!/usr/bin/env python3
"""Negative tests for the Khadra migration and its mechanics: each one-edit mutant must be caught.
Usage (repository root): python3 -I "Apply Scripts/mut_ancestry_khadra.py" """
import os, shutil, subprocess, sys, tempfile

H, C, T = "ghost_of_arcadia.html", "ghost_of_arcadia.css", "translation.json"
J = os.path.abspath("Source/GoA_Ancestries.json")
MT = os.path.abspath("Check Scripts/test_ancestry_mechanics.js")
PT = os.path.abspath("Check Scripts/test_skill_picks.js")
TT = os.path.abspath("Apply Scripts/test_ancestry_trees.py")
ST = os.path.abspath("Check Scripts/test_skill_pool_rules.js")
MUTANTS = [
	("the sheet's own tick pays", H, 'if (ticked && eventInfo?.sourceType === "sheetworker") return;', ""),
	("upgrade leaves the base use", H, "setAttrs(updates, { silent: true }, charge);", "charge();"),
	("upgrade ignores a spent use", H, 'if (v[box] && v[box] !== "0") {', "if (false) {"),
	("upgraded trait box guessed wrong", H, 'base?.scene_when ? "scene" : base?.usage_limit', "base?.usage_limit"),
	("End Condition has its own use", H, "if (!t.shares_use) return;", "return;"),
	("never free", H, "handleTrackerStrainDeduction(source, source.startsWith(\"used_session_\") ? {}\n\t\t\t\t\t: free ?", "handleTrackerStrainDeduction(source, source.startsWith(\"used_session_\") ? {}\n\t\t\t\t\t: false ?"),
	("always free", H, 'const free = v[firstUse.marker] !== "current" && v[firstUse.marker] !== "spent";', "const free = true;"),
	("undo keeps the free use spent", H, 'if (v[firstUse.marker] === "current") setAttrs({ [firstUse.marker]: "0" });', ""),
	("Clear Scene keeps it undoable", H, 'if (m[a] === "current") updates[a] = "spent";', 'if (m[a] === "current") updates[a] = "0";'),
	("Clear Session keeps it spent", H, 'firstUseTraits().forEach((f) => { updates[f.marker] = "0"; });', ""),
	("upgraded tick outlives the talent", H, "...(ancestryDataMap[race].retired_trackers || []), ...dropped]", "...(ancestryDataMap[race].retired_trackers || [])]"),
	("The Line Is Here raises nothing", H, 'raises_usage_max: { talent: "interpose", max: 3 }', 'raises_usage_max: { talent: "interpose", max: 1 }'),
	("End Condition card unnamed", H, "talent?.tracker_name_key || talent?.name_key", "talent?.name_key"),
	("upgraded row never shown", C, '.sheet-khadra-weather-the-storm-upgraded {\n\tdisplay: flex;', '.sheet-khadra-weather-the-storm-upgraded {\n\tdisplay: none;'),
	("old trait ticks kept", H, "if (stale.length) setAttrs", "if (false) setAttrs"),
	("wrong prerequisite", H, 'prerequisite: [ "salvage_the_pieces" ]', 'prerequisite: [ "speak_plainly" ]'),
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
