#!/usr/bin/env python3
"""Negative tests for the two weapon traits that always change the dice (Todo 199: Precision Burst and Unbalanced), which
test_weapon_dice.js D9 and test_weapon1_traits_on_open.js check: each one-edit mutant must be caught by the check named beside it.
Usage (repository root): python3 -I "Apply Scripts/mut_weapon_traits.py" """
import os, shutil, subprocess, sys, tempfile

H = "ghost_of_arcadia.html"
DICE, OPEN = "test_weapon_dice.js", "test_weapon1_traits_on_open.js"
MUTANTS = [
	# (name, old, new, test, check that must fail)
	("Precision Burst does nothing", "bf: precisionBurst ? 0 : 1, fa: 2", "bf: 1, fa: 2", DICE, "D9 Precision Burst bf"),
	("Precision Burst also frees FA", "bf: precisionBurst ? 0 : 1, fa: 2", "bf: precisionBurst ? 0 : 1, fa: precisionBurst ? 0 : 2", DICE, "D9 Precision Burst fa"),
	("Unbalanced does nothing", " + (unbalanced ? 1 : 0);", ";", DICE, "D9 Unbalanced ss"),
	("the Recoil System steadies an unbalanced weapon", "+ setupPenDice + (unbalanced ? 1 : 0);", "+ setupPenDice + (unbalanced && !reduceEff ? 1 : 0);", DICE, "D9 Unbalanced is not reduced"),
	("the Active line still shows the BF die", "bf: t.precisionBurst ? 0 : 1", "bf: 1", DICE, "D9 the Active line"),
	("Precision Burst is named in every mode", 't.precisionBurst && mode === "bf"', "t.precisionBurst", DICE, "D9 the Active line"),
	("Unbalanced is not named", '\tif (t.unbalanced) tags.push("Unbalanced (−1 die)");\n', "", DICE, "D9 the Active line"),
	("an owned row waits for a second open", "updates[rowAttr(`trait_${t}`)] = rows[rowAttr(`trait_${t}`)] =", "updates[rowAttr(`trait_${t}`)] =", OPEN, "T4 repeating"),
	("the first weapon never gets the flag", '\t\t\t\t\tweapon1_mdr_trait_unbalanced:  (entry.traits || []).includes("unbalanced")  ? "1" : "",\n', "", OPEN, "T1 improvised_club"),
	("the first weapon's dice do not read it", '"weapon1_mdr_trait_precision_burst", "weapon1_mdr_trait_unbalanced", ', "", OPEN, "T4 weapon1"),
]
bad = 0
for name, old, new, test, want in MUTANTS:
	s = open(H, encoding="utf-8", newline="").read().replace("\r\n", "\n")
	if s.count(old) != 1:
		print("MUTANT DID NOT APPLY:", name, s.count(old)); bad += 1; continue
	d = tempfile.mkdtemp()
	p = os.path.join(d, H)
	open(p, "w", encoding="utf-8", newline="").write(s.replace(old, new))
	r = subprocess.run(["node", os.path.abspath(os.path.join("Check Scripts", test)), p], capture_output=True, text=True)
	caught = r.returncode != 0 and want in r.stdout
	print("caught " if caught else "MISSED ", name, ("— " + want) if caught else ("— wanted " + want + "; got: " + r.stdout.strip()[:300]))
	bad += 0 if caught else 1
	shutil.rmtree(d)
print("%d mutants, %d not caught" % (len(MUTANTS), bad))
sys.exit(1 if bad else 0)
