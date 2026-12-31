#!/usr/bin/env python3
"""Negative tests for test_session_luck.js (Todo 77): each one-edit mutant, to the sheet, its CSS or translation.json, must be
caught by the check named beside it.
Usage (repository root): python3 -I "Apply Scripts/mut_session_luck.py" """
import os, shutil, subprocess, sys, tempfile

H, J, C = "ghost_of_arcadia.html", "translation.json", "ghost_of_arcadia.css"
T = os.path.abspath("Check Scripts/test_session_luck.js")
P = ".ui-dialog .tab-content .charsheet "
MUTANTS = [
	# (name, file, old, new, check that must fail)
	("the button name takes an underscore", H, 'name="act_session-luck"', 'name="act_session_luck"', "B1"),
	("the lock flag starts unlocked", H, 'name="attr_session_luck_lock" value="1"/>', 'name="attr_session_luck_lock" value="0"/>', "B3"),
	("a locked button still takes clicks", C, "\topacity: var(--cs_opacity_locked);\n\tpointer-events: none;\n}", "\topacity: var(--cs_opacity_locked);\n}", "B4"),
	("Clear Session does not unlock it", H, "\t\tupdates.session_luck_lock = \"0\";\n", "", "W3"),
	("a locked click still rolls", H, 'if (v.session_luck_lock !== "0") { dbgTrace', 'if (v.session_luck_lock === "x") { dbgTrace', "W1"),
	("the roll does not relock", H, 'setAttrs({ session_luck_lock: "1" }, { silent: true }, () => {', 'setAttrs({ session_luck_lock: "0" }, { silent: true }, () => {', "W6"),
	("a roll equal to Luck gains", H, "const now = rolled > luck ?", "const now = rolled >= luck ?", "W8"),
	("gains stop at 99", H, "Math.max(luck, Math.min(95, luck + d10))", "Math.max(luck, Math.min(99, luck + d10))", "W10"),
	("a Luck above 95 is lowered", H, "Math.max(luck, Math.min(95, luck + d10))", "Math.min(95, luck + d10)", "W11"),
	("the Luck row is sent as plain text, unboxed", H, "{{luckwas=[[${luck}]]}}", "{{luckwas=${luck}}}", "W13"),
	("the dice modifier reaches the roll", H, "{{diceroll=[[1d100]]}} {{luckwas=", "{{diceroll=[[1d100 + @{dice_modifier_checkbox}]]}} {{luckwas=", "W14"),
	('coc-1 loses the Fortune line', H, '\t\t<!-- Results Section -->\n\n\t\t{{#rollTotal() roll1 1}}\n\t\t\t<tr class="template_row_background">\n\t\t\t\t<td class="template_label" data-i18n="result">Result:</td>\n\t\t\t\t<td class="template_value_critical" data-i18n="critical">Critical</td>\n\t\t\t</tr>\n\t\t\t<!-- Fortune Favors the Bold (Todo 77, Volume I §9.7): a Skill check\'s natural 01; Attribute, Luck and minion rolls send nofortune -->\n\t\t\t{{^nofortune}}\n\t\t\t\t<tr>\n\t\t\t\t\t<td class="template_label" data-i18n="card_fortune_label-u">Fortune:</td>\n\t\t\t\t\t<td class="template_value" data-i18n="card_fortune_note-u">+5 Luck if your campaign uses it</td>\n\t\t\t\t</tr>\n\t\t\t{{/nofortune}}\n', '\t\t<!-- Results Section -->\n\n\t\t{{#rollTotal() roll1 1}}\n\t\t\t<tr class="template_row_background">\n\t\t\t\t<td class="template_label" data-i18n="result">Result:</td>\n\t\t\t\t<td class="template_value_critical" data-i18n="critical">Critical</td>\n\t\t\t</tr>\n', 'T2 coc-1'),
	("the STR check forgets nofortune", H, 'name="roll_str_check" value="&{template:coc-1} {{nofortune=1}} ', 'name="roll_str_check" value="&{template:coc-1} ', "T3 roll_str_check"),
	("a Skill roll sends nofortune", H, 'name="roll_archery_mdr_check" value="&{template:coc-1} ', 'name="roll_archery_mdr_check" value="&{template:coc-1} {{nofortune=1}} ', "T5"),
	("the Gain row shows the roll, not the computed gain", H, "<td class=\"template_value\">{{computed::luckgain}}</td>", "<td class=\"template_value\">{{luckgain}}</td>", "T1"),
	("a card key is missing", J, '\t"card_fortune_note-u": "+5 Luck if your campaign uses it",\n', "", "T7 card_fortune_note-u"),
]
bad = 0
for name, f, old, new, want in MUTANTS:
	d = tempfile.mkdtemp()
	for x in (H, J, C): shutil.copy(x, d)
	p = os.path.join(d, f)
	s = open(p, encoding="utf-8", newline="").read().replace("\r\n", "\n")
	if s.count(old) != 1:
		print("MUTANT DID NOT APPLY:", name, s.count(old)); bad += 1; shutil.rmtree(d); continue
	open(p, "w", encoding="utf-8", newline="").write(s.replace(old, new, 1))
	r = subprocess.run(["node", T, os.path.join(d, H)], capture_output=True, text=True)
	caught = r.returncode != 0 and want in r.stdout
	print("caught " if caught else "MISSED ", name, ("— " + want) if caught else ("— wanted " + want + "; got: " + r.stdout.strip()[:200]))
	bad += 0 if caught else 1
	shutil.rmtree(d)
print("%d mutants, %d not caught" % (len(MUTANTS), bad))
sys.exit(1 if bad else 0)
