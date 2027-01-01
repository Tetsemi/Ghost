#!/usr/bin/env python3
"""Negative tests for test_cybertech_effect.js (Todo 191, one Effect cell per Cybertech row): each one-edit mutant, to the sheet,
translation.json or the CSS, must be caught by the check named beside it.
Usage (repository root): python3 -I "Apply Scripts/mut_cybertech_effect.py" """
import os, shutil, subprocess, sys, tempfile

H, J, C = "ghost_of_arcadia.html", "translation.json", "ghost_of_arcadia.css"
T = os.path.abspath("Check Scripts/test_cybertech_effect.js")
MUTANTS = [
	# (name, file, old, new, check that must fail)
	("a Cosmeticware item without a summary", H, '\t\teffect_short_key: "cw_cos_neolocks_short-u",\n', '', "D1"),
	("the summary wins over the Stat Bonus", H, 'tr(data.stat_bonus_key || data.effect_short_key || "")', 'tr(data.effect_short_key || data.stat_bonus_key || "")', "W1"),
	("Cosmeticware shows its name again", H, '[prefix + "cos_effect_preview_mdr"]: cwEffectPreview(data),', '[prefix + "cos_effect_preview_mdr"]: tr(data.name_key),', "W1"),
	("a cyberlimb shows only its summary", H, '[prefix + "limb_effect_preview_mdr"]: cwEffectPreview(data),', '[prefix + "limb_effect_preview_mdr"]: tr(data.effect_short_key),', "W1"),
	("a Stat Bonus attr written again", H, '[prefix + "neu_effect_preview_mdr"]:  cwEffectPreview(data),', '[prefix + "neu_stat_bonus_mdr"]:      " ",\n\t\t[prefix + "neu_effect_preview_mdr"]:  cwEffectPreview(data),', "W3"),
	("the Neuralware Effect cell loses its bubble", H, '<div class="sheet-tooltip-bubble"><span name="attr_neu_effect_mdr"></span></div>', '', "M1"),
	("an Effect row left on the limbs", H, '<!-- Effect: the Stat Bonus or summary, with the rules in the help bubble (Todo 191) -->', '<div class="cw-effect-row"></div>', "M2"),
	("a Stat Bonus label left", H, '<div class="flex-cell cw-effect-label"><span data-i18n="cw_effect-u">Effect</span></div>\n\t\t\t\t\t\t\t\t\t<div class="flex-cell cw-effect-cell">\n\t\t\t\t\t\t\t\t\t\t<div class="sheet-skill-tooltip has-notes">\n\t\t\t\t\t\t\t\t\t\t\t<div class="sheet-skill-tooltip-preview"><span name="attr_int_effect_preview_mdr">', '<div class="flex-cell cw-stat-bonus-label"><span data-i18n="cw_effect-u">Effect</span></div>\n\t\t\t\t\t\t\t\t\t<div class="flex-cell cw-effect-cell">\n\t\t\t\t\t\t\t\t\t\t<div class="sheet-skill-tooltip has-notes">\n\t\t\t\t\t\t\t\t\t\t\t<div class="sheet-skill-tooltip-preview"><span name="attr_int_effect_preview_mdr">', "M1"),
	("a limb mod keeps an empty detail", H, '<!-- Mods 2-8 follow the same pattern -->', '<div class="cw-mod-detail-row cw-limb-mod1-detail"><div class="flex-row"></div></div>\n\t\t\t\t\t\t\t<!-- Mods 2-8 follow the same pattern -->', "M4"),
	("the removed rule kept", C, '.ui-dialog .tab-content .charsheet .sheet-cybertech .cw-effect-label {', '.ui-dialog .tab-content .charsheet .sheet-cybertech .cw-stat-bonus-label {', "M7"),
	("the bubble text cut to one line again", C, '.ui-dialog .tab-content .charsheet .sheet-cybertech .cw-detail-row .sheet-tooltip-bubble span[name] {\n\tdisplay: inline;\n\toverflow: visible;\n\tpadding: 0;\n\ttext-overflow: clip;\n\twhite-space: normal;', '.ui-dialog .tab-content .charsheet .sheet-cybertech .cw-detail-row .sheet-tooltip-bubble span[name] {\n\tdisplay: inline;\n\toverflow: visible;\n\tpadding: 0;\n\ttext-overflow: clip;\n\twhite-space: nowrap;', "M10"),
	("Requirements without their label", H, 'tr("cw_mod_requirements_line-u").replace("{text}", tr(data.requirements_key))', 'tr(data.requirements_key)', "R1"),
	("a mod bubble without its Requirements", H, '<span class="sheet-cw-mod-req" name="attr_cyberoptics_mod4_requirements_mdr"></span>', '', "M5"),
	("the Stat Bonus key kept", J, '"cw_effect-u":', '"cw_mod_stat_bonus-u": "Stat Bonus",\n\t"cw_effect-u":', "M9"),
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
