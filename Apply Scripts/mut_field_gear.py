#!/usr/bin/env python3
"""Negative tests for test_field_gear.js (Todo 57, clothing, Omnis, OmniDecks and arcane supplies): each one-edit mutant, to the sheet or
translation.json, must be caught by the check named beside it.
Usage (repository root): python3 -I "Apply Scripts/mut_field_gear.py" """
import os, shutil, subprocess, sys, tempfile

H, J, C = "ghost_of_arcadia.html", "translation.json", "ghost_of_arcadia.css"
T = os.path.abspath("Check Scripts/test_field_gear.js")
MUTANTS = [
	# (name, file, old, new, check that must fail)
	('Workwear has the wrong price', H, '\t\tcost:             150,\n\t\trarity:           "common",\n\t\teffect_key:       "clothing_workwear_effect-u",', '\t\tcost:             160,\n\t\trarity:           "common",\n\t\teffect_key:       "clothing_workwear_effect-u",', 'A1'),
	('the Ghost Omni holds one profile', H, '\t\tprofiles:         3,', '\t\tprofiles:         1,', 'A1'),
	('the Void Mirror keeps its old price', H, '\t\tcost:          150000,', '\t\tcost:          500000,', 'A1'),
	('OmniLite is retired before the author answers', H, '\t\teffect_short_key: "gear_omni_lite_short-u",\n\t\tlegacy: true,', '\t\teffect_short_key: "gear_omni_lite_short-u",\n\t\tretired: true,', 'A4'),
	('the Assay Strip is dropped', H, '\tcorruption_assay_strip: {', '\tcorruption_assay_strip_gone: {', 'A5'),
	('the goggles move nowhere', H, '\t\tmoved_to: { section: "arcanesupply", key: "veil_sight_goggles" },\n', '', 'A6'),
	('Formal Attire still promises a bonus', J, '"clothing_dreamline_formal_attire_short-u": "Fits ceremonies and formal functions."', '"clothing_dreamline_formal_attire_short-u": "+10% at formal functions."', 'A7'),
	('a new item is missing from its picker', H, '\t\t\t\t\t\t\t\t\t\t<option value="workwear" data-i18n="clothing_workwear-u">Workwear</option>\n', '', 'P2'),
	('a legacy item cannot be picked', H, '<option value="basic_streetwear" data-i18n', '<option value="basic_streetwear" disabled data-i18n', 'P3'),
	('the clothing picker falls out of order', H, '<option value="upscale_attire" data-i18n="clothing_upscale_attire-u">Upscale Attire</option>\n\t\t\t\t\t\t\t\t\t\t<option value="workwear" data-i18n="clothing_workwear-u">Workwear</option>', '<option value="workwear" data-i18n="clothing_workwear-u">Workwear</option>\n\t\t\t\t\t\t\t\t\t\t<option value="upscale_attire" data-i18n="clothing_upscale_attire-u">Upscale Attire</option>', 'P5'),
	('the legacy flag and the picker disagree', H, '\t\teffect_short_key: "clothing_wildsproof_cloak_short-u",\n\t\tlegacy: true,', '\t\teffect_short_key: "clothing_wildsproof_cloak_short-u",', 'P4'),
	('an option keeps the old name', H, 'data-i18n="clothing_house_courtier_attire-u">House Attire<', 'data-i18n="clothing_house_courtier_attire-u">House Courtier Attire<', 'P7'),
	('Qty is not carried', H, 'carry: { qty: "utility_qty", equipped: "utility_equipped_checkbox" }', 'carry: { equipped: "utility_equipped_checkbox" }', 'X2'),
	('the changed effect is not named', H, '\t\teffect_short_key: ["gear_effect-u", (v) => tr(v)],\n', '', 'L1'),
	("House Attire's change is not recorded", H, '\t\trevisions: [ { date: "2027-01-01", from: { effect_short_key: "clothing_house_courtier_attire_short_before-u" } } ],\n', '', 'L1'),
	('the old summary is lost', J, '"clothing_house_courtier_attire_short_before-u": "Bonus die on Deception and Persuade in House circles."', '"clothing_house_courtier_attire_short_before-u": "Fits functions of one Magi House."', 'L2'),
	('the OmniDeck row has no revision date', H, '<input type="hidden" name="attr_omnideck_rev" value=""/>', '', 'M1'),
	('the Signal Jammer is Permit', H, '\t\tcost:             3500,\n\t\trarity:           "restricted",', '\t\tcost:             3500,\n\t\trarity:           "permit",', 'A1'),
	('the gel keeps its bonus unlogged', H, '\t\trevisions: [ { date: "2027-01-01", from: { effect_short_key: "gear_facial_sculptor_gel_short_before-u" } } ],\n', '', 'G9'),
	('a comms item moves nowhere', H, 'moved_to: { section: "surveillance", key: "signaltac_whispercom" }', 'moved_to: { section: "surveillance", key: "whispercom" }', 'G2'),
	('typed prices are not carried', H, '"qty", "price_mdr", "effect_mdr"];', '"qty", "effect_mdr"];', 'G6'),
	('a blank typed row is copied', H, 'if (!held.some((f) => v[old(id, f)] !== blank[f])) return;', '', 'G6'),
	('the old typed rows stay', H, 'ids.forEach((id) => removeRepeatingRow(`repeating_${from}manual_${id}`));', '', 'G8'),
	('a fixed row strands in a merged section', H, 'if (sec.map[m.preset] && sec.map[m.preset].moved_to) logRows.push(...moveGearRow(section, m.id, m.preset, attrs));\n\t\t\t\t\t\telse applyGearPreset', 'applyGearPreset', 'G12'),
	('the typed rows are never moved', H, '\t\t\tmigrateMergedManualRows();', '\t\t\t', 'G11'),
	('the merged sections lose a field', H, '<input type="hidden" name="attr_comms_price_mdr" value=""/>', '', 'M3'),
	('the merged block shows', C, '.sheet-merged-gear-sections { display: none; }', '.sheet-merged-gear-sections { display: block; }', 'M5'),
	('the Standard P-CELL keeps its old rarity', H, '\t\trarity:     "permit",\n\t\teffect_key: "gear_standard_pcell_effect-u",', '\t\trarity:     "common",\n\t\teffect_key: "gear_standard_pcell_effect-u",', 'A1'),
	('the Expedition Shelter gives +20%', H, '\t\tskill_bonus_pct:  10,\n\t\teffect_key:       "gear_expedition_shelter_effect-u",', '\t\tskill_bonus_pct:  20,\n\t\teffect_key:       "gear_expedition_shelter_effect-u",', 'A1'),
	("the install kit's change is not recorded", H, 'from: { cost: 1000, effect_short_key: "gear_cybernetic_install_kit_short_before-u" }', 'from: { cost: 1000 }', 'L5'),
	('the optics visor stays behind', H, '\t\tmoved_to: { section: "surveillance", key: "tactical_optics_visor" },\n', '', 'L5'),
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
