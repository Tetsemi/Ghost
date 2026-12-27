#!/usr/bin/env python3
"""Negative tests for the Human migration and its mechanics: each one-edit mutant must be caught.
Usage (repository root): python3 -I "Apply Scripts/mut_ancestry_human.py" """
import os, shutil, subprocess, sys, tempfile

H, C, T = "ghost_of_arcadia.html", "ghost_of_arcadia.css", "translation.json"
J = os.path.abspath("Source/GoA_Ancestries.json")
MT = os.path.abspath("Check Scripts/test_ancestry_mechanics.js")
PT = os.path.abspath("Check Scripts/test_skill_picks.js")
TT = os.path.abspath("Apply Scripts/test_ancestry_trees.py")
ST = os.path.abspath("Check Scripts/test_skill_pool_rules.js")
MUTANTS = [
	("grant does not tick the T box", H, "const settle = () => { if (granted.size) mirrorSkills([...granted]); done(); };", "const settle = () => { done(); };"),
	("mirror ignores picks", H, '(granted.has(skill) || sourcesOf(skill)', '(sourcesOf(skill)'),
	("trained Skill accepted", H, "talent.skill_picks.grant && isTrained ? trained : null", "talent.skill_picks.grant && false ? trained : null"),
	("trait pick ignores the ancestry", H, 'const ticked = ancestry ? v.showracials === ancestry : v[base] === "1";', 'const ticked = ancestry ? true : v[base] === "1";'),
	("Broad Aptitude not a grant", H, "skill_picks: { count: 1, exclude: [ \"combat\", \"magic\" ], grant: true, clear_when_trained: true },", "skill_picks: { count: 1, exclude: [ \"combat\", \"magic\" ], clear_when_trained: true },"),
	("Ingenuity takes untrained", H, 'skill_picks: { count: 3, exclude: [ "combat", "magic" ], trained: true },', 'skill_picks: { count: 3, exclude: [ "combat", "magic" ] },'),
	("second box charges the first cost", H, "{ strain: talent.extra_use.strain, ", "{ "),
	("Clear Scene misses the second box", H, "if (extra) names.push(`used_${limitType}_${race}_${key}_${extra.key}`);", ""),
	("reconcile misses the second box", H, 'if (meta(key).extra_use) clears[`used_${c}_${race}_${key}_${meta(key).extra_use.key}`] = "0";', ""),
	("Nick of Time takes the roll anyway", H, "if (keep > 0 && rawNew < keep) {", "if (false) {"),
	("failed roll leaves the box ticked", H, "(r) => { finishRoll(r.rollId); }\n\t\t\t\t\t);\n\t\t\t\t\tsetAttrs({ [restoreAttr]: restore });", "(r) => { finishRoll(r.rollId); }\n\t\t\t\t\t);"),
	("Nick of Time may leave nothing", H, "keep_strain: 1,", "keep_strain: 0,"),
	("Worse Odds charges only its own 2", H, 'strain: "4",\n\t\t\t\tusage_limit: "session",', 'strain: "2",\n\t\t\t\tusage_limit: "session",'),
	("refund at the new tier", H, "Object.assign({}, raceTalents[key], raceTalents[key].was)", "raceTalents[key]"),
	("new characters keep the +20", H, "values.skill_pool_rules !== SKILL_POOL_RULES_CURRENT && ancestrySkillPointBonus[race]", "ancestrySkillPointBonus[race]"),
	("old characters lose the pool formula", H, 'const skillPoolFormulaStamps = ["2", "3"];', 'const skillPoolFormulaStamps = ["3"];'),
	("trait picker hidden", C, ".sheet-racial-trait-row .sheet-skill-picker { grid-column: 2; display: flex;", ".sheet-racial-trait-row .sheet-skill-picker { grid-column: 2; display: none;"),
	("card names built from the key", H, 'const translated = key ? getTranslationByKey(key) : "";', 'const translated = "";'),
	("second box card named as the talent", H, "strain: talent.extra_use.strain, name_key: `talent_${withoutCadence}-u`", "strain: talent.extra_use.strain"),
	("failed roll headed as a use", H, '`&{template:coc-dice-roll} {{name=${tr("perk_roll_cannot_activate-u")}\\n${charName}\\n${tr("perk_roll_needs_strain-u")}: (${rolled + keep})}}', '`&{template:coc-dice-roll} {{name=${charName} ${tr("perk_roll_uses-u")} ${displayName}\\n${tr("perk_roll_needs_strain-u")}: (${rolled + keep})}}'),
	("wrong prerequisite", H, 'prerequisite: [ "quick_study" ]', 'prerequisite: [ "know_the_system" ]'),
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
