#!/usr/bin/env python3
"""Negative tests for Strain overflowing into HP: each one-edit mutant must be caught.
Usage (repository root): python3 -I "Apply Scripts/mut_strain_overflow.py" """
import os, shutil, subprocess, sys, tempfile

H, C, T = "ghost_of_arcadia.html", "ghost_of_arcadia.css", "translation.json"
TESTS = [os.path.abspath("Check Scripts/" + n) for n in ("test_ancestry_mechanics.js", "test_spell_strain.js", "test_usage_tracking.js", "test_counter_pool.js")]
MUTANTS = [
	("overflow dropped", "updates.hp = Math.min(hp, Math.max(hp - over, 0));", "updates.hp = hp;"),
	("HP goes below 0", "Math.max(hp - over, 0)", "hp - over"),
	("whole cost taken from HP", "const over = Math.max(cost - Math.max(cur, 0), 0);", "const over = cost;"),
	("talent writes Strain only (fixed)", "const newStrain = spend.left;\n\n\t\t\t\tif (saved > 0) useStrainDiscount(discount);\n\t\t\t\tsetAttrs(spend.updates);", "const newStrain = spend.left;\n\n\t\t\t\tif (saved > 0) useStrainDiscount(discount);\n\t\t\t\tsetAttrs({ strain: newStrain });"),
	("spell writes Strain only", "if (spent < full) useStrainDiscount(discount);\n\t\t\tsetAttrs(spend.updates);", "if (spent < full) useStrainDiscount(discount);\n\t\t\tsetAttrs({ strain: left });"),
	("spell refused at 0 again", "const note = discount ?", "if (cost.hasCost && cur <= 0) return;\n\t\tconst note = discount ?"),
	("talent refused at 0 again", "const discount = isTalentCost(talentData) ? strainDiscountReady(vals) : null;", "if (curStrain <= 0) return;\n      const discount = isTalentCost(talentData) ? strainDiscountReady(vals) : null;"),
	("no From HP line on the talent card", 'const hpLine = (spend) => spend.over > 0 ?', 'const hpLine = (spend) => false ?'),
	("no From HP field on the spell card", "opts && opts.fromHp ? ` {{spellhp=[[0]]}}`", "false ? ` {{spellhp=[[0]]}}`"),
	("a spend writes a status again", "const newStrain = spend.left;\n\n\t\t\t\tif (saved > 0) useStrainDiscount(discount);\n\t\t\t\tsetAttrs(spend.updates);", "const newStrain = spend.left;\n\n\t\t\t\tif (saved > 0) useStrainDiscount(discount);\n\t\t\t\tsetAttrs({ ...spend.updates, status4: \"Exhausted\" });"),
	("Exhausted slot not marked", "slots[idx] = exhaustedLabel;", ""),
	("status warning name not cleaned", 'spellRollText(vals.name || "Character")', 'vals.name || "Character"'),
	("Bloodied gets its own watcher again", 'on("change:strain change:hp change:pulphp_max", (eventInfo) => {', 'on("change:strain", (eventInfo) => {'),
	("a numeric 0 read as no Strain", 'String(vals.strain ?? "") !== ""', '(vals.strain || "") !== ""'),
	("Tired slot not marked", "slots[idx] = tiredLabel;\n", "\n"),
]
bad = 0
for name, old, new in MUTANTS:
	d = tempfile.mkdtemp()
	for x in (H, C, T):
		shutil.copy(x, d)
	p = os.path.join(d, H)
	s = open(p, encoding="utf-8", newline="").read().replace("\r\n", "\n")
	if s.count(old) < 1:
		print("MUTANT DID NOT APPLY:", name); bad += 1; continue
	open(p, "w", encoding="utf-8", newline="").write(s.replace(old, new, 1))
	caught = any(subprocess.run(["node", t, p, os.path.join(d, C)], capture_output=True, text=True).returncode for t in TESTS)
	print("caught " if caught else "MISSED ", name)
	bad += 0 if caught else 1
	shutil.rmtree(d)
print("%d mutants, %d not caught" % (len(MUTANTS), bad))
sys.exit(1 if bad else 0)
