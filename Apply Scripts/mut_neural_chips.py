#!/usr/bin/env python3
"""Negative tests for test_neural_chips.js (Todo 67, the Neural Imprint chips): each one-edit mutant, to the sheet, translation.json or the CSS,
must be caught by the check named beside it.
Usage (repository root): python3 -I "Apply Scripts/mut_neural_chips.py" """
import os, shutil, subprocess, sys, tempfile

H, J, C = "ghost_of_arcadia.html", "translation.json", "ghost_of_arcadia.css"
T = os.path.abspath("Check Scripts/test_neural_chips.js")
MUTANTS = [
	# (name, file, old, new, check that must fail)
	("SkillChip Tier I needs Level 2", H, '\t\tchip:               "skill",\n\t\tskill_rig_level:    1,', '\t\tchip:               "skill",\n\t\tskill_rig_level:    2,', "D1"),
	("the Combat Sim Chip keeps its old cost", H, '\t\tname_key:           "ent_combat_sim_chip-u",\n\t\tcost:               6000,', '\t\tname_key:           "ent_combat_sim_chip-u",\n\t\tcost:               4500,', "D6"),
	("the old Lang-Chip name", J, '"ent_lang_chip_comprehension-u": "Lang-Chip: Basic"', '"ent_lang_chip_comprehension-u": "Lang-Chip: Comprehension"', "D4"),
	("the cap is 75", H, 'const CHIP_SKILL_CAP = 60;', 'const CHIP_SKILL_CAP = 75;', "T1"),
	("the term passes the cap", H, 'Math.max(0, Math.min(total + bonus, CHIP_SKILL_CAP) - total)', 'bonus', "T1"),
	("the Skills tab ignores the chip", H, "update[`${skill}_mdr`] = Math.min(SKILL_MAX, total + chip);", "update[`${skill}_mdr`] = Math.min(SKILL_MAX, total);", "S1"),
	("no marker", H, 'update[`${skill}_chip`] = chipBonus[skill] ? "1" : "0";', 'update[`${skill}_chip`] = "0";', "S2"),
	("chips stack", H, 'if (skill) best[skill] = Math.max(best[skill] || 0, entry.skill_bonus_pct || 0);', 'if (skill) best[skill] = (best[skill] || 0) + (entry.skill_bonus_pct || 0);', "U12"),
	("an active chip is used again", H, '\t\tif (v[chipAttr(row, "chip_on")] === "1") return refuse("ent_chip_already_on-u");\n', '', "U5"),
	("Level 1 runs two", H, 'const rigLimit = rig >= 2 ? 2 : 1;', 'const rigLimit = 2;', "U7"),
	("no Skill picked still runs", H, '\t\tif (entry.chip !== "lang" && !skill) return refuse("ent_chip_pick_skill-u");\n', '', "U8"),
	("none left still runs", H, '\t\tif (toNum(v[p + prefix + "_qty"]) <= 0) return refuse("gear_note_none_left-u");\n', '', "U9"),
	("a Lang-Chip raises a Skill", H, 'const skill = on && entry.chip !== "lang" ? chipRowSkill(row, v, entry.chip) : "";', 'const skill = on ? chipRowSkill(row, v, "skill") : "";', "U11"),
	("the Use spends nothing", H, 'setAttrs(Object.assign({}, spend, { [chipAttr(row, "chip_on")]: "1" })', 'setAttrs(Object.assign({}, { [chipAttr(row, "chip_on")]: "1" })', "U1"),
	("Clear Scene leaves the chips on", H, '\tdbgWatch("clicked:clear_scene_uses", eventInfo);\n', '\tdbgWatch("clicked:clear_scene_uses", eventInfo);\n\tconst endChips = () => {};\n', "E1"),
	("a new item keeps its chip", H, "if (m) { setAttrs({ [`${m[1]}_chip_on`]: \"0\", [`${m[1]}_used_mdr`]: \"0\" }", "if (m) { setAttrs({ [`${m[1]}_used_mdr`]: \"0\" }", "E2"),
	("the on-open re-apply ends the chip", H, 'if (/_preset$/.test(src) && eventInfo.sourceType === "player") {', 'if (/_preset$/.test(src)) {', "E3"),
	("the chip socket level is not written", H, 'chip_socket_level:        String(hasNeuralLink ? chipSocketLevel : 0),', 'chip_socket_level:        "0",', "R2"),
	("a static row loses its Use button", H, 'name="act_ent2-use"', 'name="act_ent2_use"', "M2"),
	("the marker rule is gone", C, '.ui-dialog .tab-content .charsheet input.sheet-chip-flag[value="1"] + input.sheet-skill-input {', '.ui-dialog .tab-content .charsheet input.sheet-chip-flag[value="1"] ~ input.sheet-skill-zz {', "M6"),
	("no on-open refresh", H, '\t\t\trecalcChipBonuses();\t\t\t\t/* on-open refresh (Todo 67)', '\t\t\t/* on-open refresh (Todo 67)', "M7"),
	("the Level 1 rig passes a Level 2 chip", C, ',\n.ui-dialog .tab-content .charsheet input.sheet-rig-level[value="0"] ~ * input.sheet-rig-need[value="2"] ~ .sheet-ent-chip-row .sheet-rig-warn-2', '', "M8"),
	("a static click read from sourceAttribute only", H, "const n = (trigger.match(/^clicked:ent([12])-use$/) || src.match(/^ent([12])-use$/) || [])[1];", "const n = (src.match(/^ent([12])-use$/) || [])[1];", "U1"),
	("the click's lowercased id used as read", H, "const row = clicked.n ? clicked : rows.find((r) => r.id && r.id.toLowerCase() === String(clicked.id).toLowerCase());", "const row = clicked;", "U6"),
	("a low Skill Rig still works", H, '\t\tif (rig < need) return refuse(toNum(v.skill_rig_installed) >= need ? "ent_chip_rig_prereq-u" : "ent_chip_rig_note-u", need);\n', '', "U10"),
	("one refusal for both causes", H, 'toNum(v.skill_rig_installed) >= need ? "ent_chip_rig_prereq-u" : "ent_chip_rig_note-u"', '"ent_chip_rig_note-u"', "U14"),
	("the Chip Socket does not limit", H, 'const limit = Math.min(rigLimit, socket);', 'const limit = rigLimit;', "U15"),
	("the Rig works without a Neural Link", H, 'skill_rig_level:          String(hasNeuralLink && chipSocketLevel > 0 ? skillRigLevel : 0),', 'skill_rig_level:          String(skillRigLevel),', "R2"),
]
bad = 0
for name, f, old, new, want in MUTANTS:
	d = tempfile.mkdtemp()
	for x in (H, J, C): shutil.copy(x, d)
	p = os.path.join(d, f)
	s = open(p, encoding="utf-8", newline="").read().replace("\r\n", "\n")
	if s.count(old) < 1 or s.count(old) > 1:
		print("MUTANT DID NOT APPLY:", name, s.count(old)); bad += 1; shutil.rmtree(d); continue
	open(p, "w", encoding="utf-8", newline="").write(s.replace(old, new, 1))
	r = subprocess.run(["node", T, os.path.join(d, H)], capture_output=True, text=True)
	caught = r.returncode != 0 and want in r.stdout
	print("caught " if caught else "MISSED ", name, ("— " + want) if caught else ("— wanted " + want + "; got: " + r.stdout.strip()[:200]))
	bad += 0 if caught else 1
	shutil.rmtree(d)
print("%d mutants, %d not caught" % (len(MUTANTS), bad))
sys.exit(1 if bad else 0)
