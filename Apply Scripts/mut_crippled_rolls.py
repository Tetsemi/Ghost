#!/usr/bin/env python3
"""Negative tests for test_crippled_rolls.js (Todo 184: Crippled conditions add a row to the chat card of every roll they penalise, and
the Move rate's warning): each one-edit mutant must be caught by the check named beside it.
Usage (repository root): python3 -I "Apply Scripts/mut_crippled_rolls.py" """
import os, shutil, subprocess, sys, tempfile

H, J, C = "ghost_of_arcadia.html", "translation.json", "ghost_of_arcadia.css"
T = os.path.abspath("Check Scripts/test_crippled_rolls.js")
MUTANTS = [
	# (name, file, old, new, check that must fail)
	("a group names no skill", H, '"athletics", "con",', '"athletics", "con", "nosuchskill",', "D1"),
	("Swim loses its card attr", H, '<input type="hidden" name="attr_swim_crippled_roll" value=""/>', '', "D2"),
	("the Head penalises nothing", H, 'dice:  { head: [ "all" ],', 'dice:  { head: [ ],', "C2"),
	("the eye adds no die", H, 'if (eye && active.includes("head") && cr.eye.some(inGroup)) sources.push(tr("mw_crip_card_eye-u"));', '', "C3"),
	("the Eye box is never read", H, 'if (loc === "head" && v[`${p}mw_eye`] === "1") eye = true;', 'if (loc === "head") eye = true;', "C2"),
	("the dice list loses the plural", H, 'tr(sources.length === 1 ? "mw_crip_card_die-u" : "mw_crip_card_dice-u")', 'tr("mw_crip_card_die-u")', "C3"),
	("the non-dominant arm gives no note", H, '{ location: [ "dominant_arm", "non_dominant_arm" ], group: "two_handed",', '{ location: [ "dominant_arm" ], group: "two_handed",', "C7"),
	("Severity ignores Protective Cyberware", H, 'if (!mwSeverity(mwEffectiveRoll(v[`${p}mw_roll`], v[`${p}mw_type`], v[`${p}mw_protected`])).crippled) return;', 'if (!mwSeverity(Number(v[`${p}mw_roll`])).crippled) return;', "C11"),
	("the Chest limits no movement", H, 'move:  { leg: "mw_crip_move_leg-u", chest: "mw_crip_move_chest-u",', 'move:  { leg: "mw_crip_move_leg-u",', "V2"),
	("the Move rate never turns red", H, 'out.crippled_move = moves.length ? "1" : "0";', 'out.crippled_move = "0";', "V1"),
	("every weapon rolls the general row", H, 'return CRIPPLED_KEYS.includes(key) ? `@{${key}_crippled_roll}` : "@{crippled_roll_general}";', 'return "@{crippled_roll_general}";', "R1"),
	("the watcher misses the grenade rows", H, '\t{ section: "repeating_grenadesmdr",   skill: "grenade_skill_mdr", ref: "grenade_crippled_ref" },\n', '', "R9"),
	("the open sync skips weapon1", H, 'getAttrs([ f.skill ], (v) => { if (v[f.skill]) setAttrs({ [f.ref]: crippledRefFor(v[f.skill]) }, { silent: true }); });', 'getAttrs([ f.skill ], () => {});', "R6"),
	("the rifle button rolls the general row", H, '{{roll1=[[1d100]]}} @{firearms_rifle_crippled_roll} {{bonusbtn=', '{{roll1=[[1d100]]}} @{crippled_roll_general} {{bonusbtn=', "B4"),
	("the Stealth button loses its row", H, 'name="roll_stealth_mdr_check" value="&{template:coc-1} {{name=@{stealth_txt}}} {{modifier=[[0 + @{dice_modifier_checkbox}]]}} {{success=[[{0, @{stealth_mdr}+@{dice_modifier_checkbox}}kh1]]}} {{rating=[[@{stealth_mdr}]]}} {{hard=[[{0, floor((@{stealth_mdr}+@{dice_modifier_checkbox})/2)}kh1]]}} {{extreme=[[{0, floor((@{stealth_mdr}+@{dice_modifier_checkbox})/5)}kh1]]}} {{roll1=[[1d100]]}} @{crippled_roll_general} ', 'name="roll_stealth_mdr_check" value="&{template:coc-1} {{name=@{stealth_txt}}} {{modifier=[[0 + @{dice_modifier_checkbox}]]}} {{success=[[{0, @{stealth_mdr}+@{dice_modifier_checkbox}}kh1]]}} {{rating=[[@{stealth_mdr}]]}} {{hard=[[{0, floor((@{stealth_mdr}+@{dice_modifier_checkbox})/2)}kh1]]}} {{extreme=[[{0, floor((@{stealth_mdr}+@{dice_modifier_checkbox})/5)}kh1]]}} {{roll1=[[1d100]]}} ', "B2"),
	("the spell card loses its row", H, '+ `{{roll1=[[1d100]]}} @{crippled_roll_general} {{bonusbtn=', '+ `{{roll1=[[1d100]]}} {{bonusbtn=', "B8"),
	("the cards show no Crippled row", H, '<td class="template_label" data-i18n="mw_crip_card-u">Crippled:</td>', '<td class="template_label">Crippled:</td>', "T1"),
	("recalcMajorWounds leaves the cards stale", H, 'recalcCrippledRolls(done);', 'if (typeof done === "function") done();', "O1"),
	("the open path does not sync", H, '\t\t\tsyncCrippledRefs();', '\t\t\t', "O2"),
	("the Move bubble loses the note", H, '<span name="attr_crippled_move_note"></span>', '', "M1"),
	("the Eye box shows on every row", C, '.ui-dialog .tab-content .charsheet .sheet-mw-row input.sheet-mw-loc-flag:not([value="head"]) ~ .mw-location .sheet-mw-eye { display: none; }\n', '', "M5"),
	("bows are one-handed", H, 'two_handed: [ "archery", "firearms_rifle",', 'two_handed: [ "firearms_rifle",', "C6"),
	("the Locations are listed with commas", H, '.replace("{list}", sources.join("; "))', '.replace("{list}", sources.join(", "))', "C3"),
	("the cards' value cell is a class the attack cards do not style", H, '<td class="template_value">{{crippled}}</td>', '<td class="template_value_bold">{{crippled}}</td>', "T2"),
	("the edit-mode colours hide the red", C, '.ui-dialog .tab-content .charsheet .sheet-layout .sheet-edit-controller[value="on"] ~ * input.sheet-overflow-mirror[value="1"] ~ input.sheet-edit-toggle-field[name="attr_mov"] {', '.ui-dialog .tab-content .charsheet input.sheet-overflow-mirror[value="1"] ~ input.sheet-edit-toggle-field[name="attr_mov"] {', "M6"),
	("the roll overlay covers the label", C, '\tposition: relative;\n\tz-index: 3;\n}', '\tposition: relative;\n}', "M7"),
]
bad = 0
for name, f, old, new, want in MUTANTS:
	d = tempfile.mkdtemp()
	for x in (H, J, C): shutil.copy(x, d)
	p = os.path.join(d, f)
	s = open(p, encoding="utf-8", newline="").read().replace("\r\n", "\n")
	if s.count(old) < 1 or (s.count(old) > 1 and want not in ("T1", "T2")):
		print("MUTANT DID NOT APPLY:", name, s.count(old)); bad += 1; shutil.rmtree(d); continue
	open(p, "w", encoding="utf-8", newline="").write(s.replace(old, new, 1 if want not in ("T1", "T2") else -1))
	r = subprocess.run(["node", T, os.path.join(d, H)], capture_output=True, text=True)
	caught = r.returncode != 0 and want in r.stdout
	print("caught " if caught else "MISSED ", name, ("— " + want) if caught else ("— wanted " + want + "; got: " + r.stdout.strip()[:200]))
	bad += 0 if caught else 1
	shutil.rmtree(d)
print("%d mutants, %d not caught" % (len(MUTANTS), bad))
sys.exit(1 if bad else 0)
