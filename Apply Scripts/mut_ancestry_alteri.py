#!/usr/bin/env python3
"""Negative tests for the Alteri migration and the skill picks: each one-edit mutant must be caught.
Usage (repository root): python3 -I "Apply Scripts/mut_ancestry_alteri.py" """
import os, shutil, subprocess, sys, tempfile

H, C, T = "ghost_of_arcadia.html", "ghost_of_arcadia.css", "translation.json"
J = os.path.abspath("Source/GoA_Ancestries.json")
RT = os.path.abspath("Check Scripts/test_ancestry_reconcile.js")
PT = os.path.abspath("Check Scripts/test_skill_picks.js")
TT = os.path.abspath("Apply Scripts/test_ancestry_trees.py")
MUTANTS = [
	("category change keeps the old skill", H, 'SKILL_PICK_CATEGORIES.forEach((c) => put(`${p}_${c}`, c === cat ? skill : ""));', 'put(`${p}_${cat}`, skill);'),
	("duplicate pick allowed", H, 'if (skill && chosen.includes(skill)) skill = "";', ""),
	("untick keeps picks", H, 'const ticked = v[base] === "1";\n', 'const ticked = true;\n'),
	("lock not enforced", H, 'if (fixed) { skill = v[p]; cat = skillPickCategory(skill); }', ""),
	("lock applied before creation is locked", H, 'const fixed = ticked && v.char_creation_lock === "1" && picks.every((p) => v[p]);', 'const fixed = ticked && picks.every((p) => v[p]);'),
	("pick not logged", H, "setAttrs(updates, {}, () => { logChange(log); done(); });", "setAttrs(updates, {}, () => { done(); });"),
	("pick missing from the summary", H, "[...normalizeAffectedSkills(data.affected_skill), ...picked]", "[...normalizeAffectedSkills(data.affected_skill)]"),
	("picker never registered", H, "  registerSkillPickWatchers();\n", "\n"),
	("a category select not revealed", C, 'input.sheet-pick-cat[value="pilot"] ~ select.sheet-pick-pilot', 'input.sheet-pick-cat[value="pilot"] ~ select.sheet-pick-pilots'),
	("minor shift costs nothing", H, 'tracker_of: "shifting_form",\n\t\t\t\ttype: { economy: [ "free_action", "maneuver", "action" ] },\n\t\t\t\tstrain: "1",', 'tracker_of: "shifting_form",\n\t\t\t\ttype: { economy: [ "free_action", "maneuver", "action" ] },\n\t\t\t\tstrain: "",'),
	("trait reveal selector missing", C, "~ .sheet-tracker-section .sheet-alteri-living-tradition,", "~ .sheet-tracker-section .sheet-alteri-living-traditions,"),
	("read ahead not a counter", H, 'usage_tracker: "counter",\n\t\t\t\taffected_skill: [ "dodge", "insight" ]', 'affected_skill: [ "dodge", "insight" ]'),
	("wrong prerequisite", H, 'prerequisite: [ "second_skin" ]', 'prerequisite: [ "attentive_senses" ]'),
	("combined type flattened", H, 'type: { economy: [ "reaction", "free_action" ] },', 'type: { economy: "reaction" },'),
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
	runs = (["node", RT, h], ["node", PT, h, c], [sys.executable, "-I", TT, h, c, os.path.join(d, T), J])
	caught = any(subprocess.run(r, capture_output=True, text=True).returncode for r in runs)
	print("caught " if caught else "MISSED ", name)
	bad += 0 if caught else 1
	shutil.rmtree(d)
print("%d mutants, %d not caught" % (len(MUTANTS), bad))
sys.exit(1 if bad else 0)
