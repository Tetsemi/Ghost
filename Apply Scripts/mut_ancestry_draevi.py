#!/usr/bin/env python3
"""Negative tests for the Draevi migration and its mechanics: each one-edit mutant must be caught.
Usage (repository root): python3 -I "Apply Scripts/mut_ancestry_draevi.py" """
import os, shutil, subprocess, sys, tempfile

H, C, T = "ghost_of_arcadia.html", "ghost_of_arcadia.css", "translation.json"
J = os.path.abspath("Source/GoA_Ancestries.json")
MT = os.path.abspath("Check Scripts/test_ancestry_mechanics.js")
PT = os.path.abspath("Check Scripts/test_skill_picks.js")
TT = os.path.abspath("Apply Scripts/test_ancestry_trees.py")
MUTANTS = [
	("discount not readied", H, 'if (tickedTalent?.strain_discount || tickedTalent?.raises_usage_max || tickedTalent?.arms_free_use) setAttrs', 'if (false) setAttrs'),
	("discount never used up", H, 'const useStrainDiscount = (discount) => setAttrs({ [`${discount.base}_armed`]: "0" });', 'const useStrainDiscount = (discount) => {};'),
	("discount ignores the minimum of 1", H, "Math.max(cost - discount.amount, 1)", "Math.max(cost - discount.amount, 0)"),
	("discount applies to traits", H, "const discount = isTalentCost(talentData) ?", "const discount = talentData ?"),
	("discount survives an untick", H, 'v[d.base] === "1" && v[d.box] && v[d.box] !== "0" &&', 'v[d.base] === "1" &&'),
	("spells not discounted", H, "const spent = applyStrainDiscount(discount, full);", "const spent = full;"),
	("spell card keeps the full figure", H, "if (discount) computed.strain_paid = spent;", ""),
	("Second Wind recovers nothing", H, "setAttrs({ strain: next });\n\t\t\t\tfinishRoll", "finishRoll"),
	("Second Wind passes the maximum", H, "Math.max(info.cur, Math.min(info.cur + got, info.max))", "info.cur + got"),
	("The Road Goes On ignored", H, 'const dice = u[upgrade] === "1" ? rec.upgraded_dice : rec.dice;', "const dice = rec.dice;"),
	("Economical Motion has no minimum", H, ("economical_motion: {", "min_strain: 2,"), "min_strain: 0,"),
	("untrained pick accepted", H, "exclude_skills: [ \"anthropology\", \"bureaucracy\", \"history\", \"investigation\" ], trained: true }", "exclude_skills: [ \"anthropology\", \"bureaucracy\", \"history\", \"investigation\" ] }"),
	("refusal silent", H, 'if (untrained.length) skillPickRefused(untrained, "skill_pick_untrained-u");', ""),
	("covered skill offered", H, ('name="attr_draevi_knowledge_made_practice_pick1_knowledge"', '<option value="medicine" data-i18n="medicine-u">'), '<option value="history" data-i18n="history-u">History</option><option value="medicine" data-i18n="medicine-u">'),
	("spell card shows the roll, not the price", H, "{{#strain_paid}}{{computed::strain_paid}}{{/strain_paid}}{{^strain_paid}}{{strain}}{{/strain_paid}}", "{{strain}}"),
	("Strain-only card shows the roll", H, "{{#strain_paid}}{{computed::strain_paid}}{{/strain_paid}}{{^strain_paid}}{{diceroll}}{{/strain_paid}}", "{{diceroll}}"),
	("recovery card shows the roll", H, "{{#strain_recovered}}{{computed::strain_recovered}}{{/strain_recovered}}{{^strain_recovered}}{{remaining_strain}}{{/strain_recovered}}", "{{remaining_strain}}"),
	("saved skill lock left in place", H, "if (!raceTalents[key].skills) {", "if (false) {"),
	("wrong prerequisite", H, 'prerequisite: [ "weathered_constitution" ]', 'prerequisite: [ "deep_reserves" ]'),
]
bad = 0
for name, f, old, new in MUTANTS:
	d = tempfile.mkdtemp()
	for x in (H, C, T):
		shutil.copy(x, d)
	p = os.path.join(d, f)
	s = open(p, encoding="utf-8", newline="").read().replace("\r\n", "\n")
	at = 0
	if isinstance(old, tuple):	# (text to search after, text to replace)
		at, old = s.find(old[0]), old[1]
	if at < 0 or s.find(old, at) < 0:
		print("MUTANT DID NOT APPLY:", name); bad += 1; continue
	open(p, "w", encoding="utf-8", newline="").write(s[:at] + s[at:].replace(old, new, 1))
	h, c = os.path.join(d, H), os.path.join(d, C)
	runs = (["node", MT, h], ["node", PT, h, c], [sys.executable, "-I", TT, h, c, os.path.join(d, T), J])
	caught = any(subprocess.run(r, capture_output=True, text=True).returncode for r in runs)
	print("caught " if caught else "MISSED ", name)
	bad += 0 if caught else 1
	shutil.rmtree(d)
print("%d mutants, %d not caught" % (len(MUTANTS), bad))
sys.exit(1 if bad else 0)
