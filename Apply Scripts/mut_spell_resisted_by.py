#!/usr/bin/env python3
"""Negative tests for test_spell_resisted_by.js (Todo 170): each one-edit mutant, to the sheet or to translation.json, must be caught.
Usage (repository root): python3 -I "Apply Scripts/mut_spell_resisted_by.py" """
import os, shutil, subprocess, sys, tempfile

H, J, C = "ghost_of_arcadia.html", "translation.json", "ghost_of_arcadia.css"
T = os.path.abspath("Check Scripts/test_spell_resisted_by.js")
MUTANTS = [
	("a Contested cast also prints the row", H, '(kind !== "contested" && opts && opts.resisted ?', '(opts && opts.resisted ?'),
	("the cast does not read the row's resistance", H, "const cardAttrs = [sc.type, sc.type2, sc.soak, sc.contested]", "const cardAttrs = [sc.type, sc.type2, sc.soak]"),
	("the resistance is not passed to the card", H, ", resisted: rowText(sc.contested) });", " });"),
	("the attack card loses its row", H, '\t\t{{#resistedby}}\n\t\t\t<tr>\n\t\t\t\t<td class="template_label" data-i18n="spell_resisted_by-u">Resisted by:</td>\n\t\t\t\t<td class="template_value">{{resistedby}}</td>\n\t\t\t</tr>\n\t\t{{/resistedby}}\n\t\t{{#strainnote}}\n\t\t\t<tr>\n\t\t\t\t<td class="template_label" colspan="2">{{strainnote}}</td>\n\t\t\t</tr>\n\t\t{{/strainnote}}\n\n\t\t<!-- Crippled (Todo 184)', '\t\t{{#strainnote}}\n\t\t\t<tr>\n\t\t\t\t<td class="template_label" colspan="2">{{strainnote}}</td>\n\t\t\t</tr>\n\t\t{{/strainnote}}\n\n\t\t<!-- Crippled (Todo 184)'),
	("the note goes back below Resisted by", H, '\t\t{{#spellnote}}\n\t\t\t<tr>\n\t\t\t\t<td class="template_label">{{spellnotelabel}}</td>\n\t\t\t\t<td class="template_value">{{spellnote}}</td>\n\t\t\t</tr>\n\t\t{{/spellnote}}\n\t\t{{#resistedby}}\n\t\t\t<tr>\n\t\t\t\t<td class="template_label" data-i18n="spell_resisted_by-u">Resisted by:</td>\n\t\t\t\t<td class="template_value">{{resistedby}}</td>\n\t\t\t</tr>\n\t\t{{/resistedby}}\n\t\t{{#strainnote}}\n\t\t\t<tr>\n\t\t\t\t<td class="template_label" colspan="2">{{strainnote}}</td>\n\t\t\t</tr>\n\t\t{{/strainnote}}\n\t\t<!-- Gear Use (Todo 69)', '\t\t{{#resistedby}}\n\t\t\t<tr>\n\t\t\t\t<td class="template_label" data-i18n="spell_resisted_by-u">Resisted by:</td>\n\t\t\t\t<td class="template_value">{{resistedby}}</td>\n\t\t\t</tr>\n\t\t{{/resistedby}}\n\t\t{{#spellnote}}\n\t\t\t<tr>\n\t\t\t\t<td class="template_label">{{spellnotelabel}}</td>\n\t\t\t\t<td class="template_value">{{spellnote}}</td>\n\t\t\t</tr>\n\t\t{{/spellnote}}\n\t\t{{#strainnote}}\n\t\t\t<tr>\n\t\t\t\t<td class="template_label" colspan="2">{{strainnote}}</td>\n\t\t\t</tr>\n\t\t{{/strainnote}}\n\t\t<!-- Gear Use (Todo 69)'),
	("the Strain card's values are no longer bold", C, ".sheet-rolltemplate-coc-dice-roll td.sheet-template_value {\n\tfont-weight: bold;\n}", ".sheet-rolltemplate-coc-dice-roll td.sheet-template_value {\n\tfont-weight: normal;\n}"),
	("the label key is renamed", J, '"spell_resisted_by-u": "Resisted by:"', '"spell_resisted_by-u": "Resists:"'),
	("Pressure Vault's note repeats its resistance again", J, '"spell_alt_pressure_vault_roll_note-u": "Contested if hostile."', '"spell_alt_pressure_vault_roll_note-u": "Contested if hostile. Resistance: STR (offensive use only)."'),
]
bad = 0
for name, f, old, new in MUTANTS:
	d = tempfile.mkdtemp()
	for x in (H, J, C): shutil.copy(x, d)
	p = os.path.join(d, f)
	s = open(p, encoding="utf-8", newline="").read().replace("\r\n", "\n")
	if s.count(old) != 1:
		print("MUTANT DID NOT APPLY:", name); bad += 1; shutil.rmtree(d); continue
	open(p, "w", encoding="utf-8", newline="").write(s.replace(old, new, 1))
	r = subprocess.run(["node", T, os.path.join(d, H), os.path.join(d, C)], capture_output=True, text=True)
	caught = r.returncode != 0
	first = (r.stdout.split("\n")[1].strip() if len(r.stdout.split("\n")) > 1 else r.stdout.strip())[:110]
	print("caught " if caught else "MISSED ", name, ("— " + first) if caught else "")
	bad += 0 if caught else 1
	shutil.rmtree(d)
print("%d mutants, %d not caught" % (len(MUTANTS), bad))
sys.exit(1 if bad else 0)
