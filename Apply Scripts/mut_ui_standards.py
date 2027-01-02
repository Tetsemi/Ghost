#!/usr/bin/env python3
"""Negative tests for test_ui_standards.js (Todos 195 and 194 and after: UI elements at the sheet's standard sizes and placements): each one-edit
mutant to the CSS must be caught by the check named beside it.
Usage (repository root): python3 -I "Apply Scripts/mut_ui_standards.py" """
import os, shutil, subprocess, sys, tempfile

H, J, C = "ghost_of_arcadia.html", "translation.json", "ghost_of_arcadia.css"
T = os.path.abspath("Check Scripts/test_ui_standards.js")
MUTANTS = [
	# (name, file, old, new, check that must fail)
	("the E boxes back at their column size", C, '.ui-dialog .tab-content .charsheet .sheet-cybertech input.cw-mod-toggle,\n.ui-dialog .tab-content .charsheet .sheet-cybertech input.ct-mod-checkbox {', '.ui-dialog .tab-content .charsheet .sheet-cybertech input.ct-mod-checkbox {', "C1"),
	("a 14px box", C, '\tflex: 0 0 13px;\n\theight: 13px;', '\tflex: 0 0 13px;\n\theight: 14px;', "C2"),
	("no margins, so the column shrinks", C, '\tmargin: 0 5.5px;\n\twidth: 13px;', '\twidth: 13px;', "C2"),
	("the vehicle weapon bubble opens left again", C, '.ui-dialog .tab-content .charsheet .vweapon-traits .sheet-tooltip-bubble { left: auto; right: 0; }', '.ui-dialog .tab-content .charsheet .vweapon-traits .sheet-tooltip-bubble { left: 0; }', "B1"),
	("the Mount cell x-small again", C, '.vweapon-mount   { width: 80px; text-align: center; }', '.vweapon-mount   { width: 80px; text-align: center; font-size: x-small; }', "V1"),
	("the Traits cell x-small again", C, '.vweapon-traits  { width: 199px; position: relative; }', '.vweapon-traits  { width: 199px; position: relative; font-size: x-small; }', "V1"),
	("the bubble shows the weapon's name again", H, '	const effectFull = data ? tr("vweapon_details-u")', '	const effectFull = data ? tr(data.name_key) : " "; const unusedDetails = data ? tr("vweapon_details-u")', "V6"),
	("the mount as a raw key again", H, 'data ? keyLabel("mount", data.mount)  ', 'data ? data.mount.replace(/_/g, " ")', "V5"),
	("the traits as raw keys again", H, 'data ? (traitsDisplayStr(data.traits) || " ")', 'data ? data.traits.join(", ")', "V5"),
	("a trait without a label", H, '	automated: "Automated", barrel_overheat', '	barrel_overheat', "V3"),
	("a mount label missing", J, '	"vweapon_mount_turret-u": "Turret",', '', "V4"),
	("the targets back in the Traits bubble only", H, '[prefix + "vweapon_target_full_mdr"]:     data ? tr("vweapon_targets_full-u")', '[prefix + "vweapon_target_full_mdr"]:     data ? tr("vweapon_mount_any-u")', "V7"),
	("the Target cell a plain span again", H, '											<div class="sheet-tooltip-bubble"><span name="attr_vweapon_target_full_mdr"></span></div>\n', '', "V8"),
	("the Target span rule reaches the bubble", C, '.vweapon-target .sheet-skill-tooltip-preview span[name] { display: block;', '.vweapon-target span[name] { display: block;', "V8"),
	("mod slots back in the bubble", J, '"Traits: {traits}. Fits: {fits}."', '"Traits: {traits}. Fits: {fits}. Mod slots: 1."', "V9"),
	("a Gear cell back to the full text", H, '<div class="clothing-effect-preview"><span name="attr_clothing_effect_preview"></span></div>', '<div class="clothing-effect-preview"><span name="attr_clothing_effect"></span></div>', "E3"),
	("a Gear bubble shows the summary", H, '<div class="sheet-tooltip-bubble"><span name="attr_medtech_effect_mdr"></span></div>', '<div class="sheet-tooltip-bubble"><span name="attr_medtech_effect_preview_mdr"></span></div>', "E4"),
	("the shared fields write the full text to the cell", H, '	[key + "_effect_preview"]: gearEffectPreview(entry),', '	[key + "_effect_preview"]: entry && entry.effect_key ? tr(entry.effect_key) : " ",', "E2"),
	("MedTech's cell back to the full text", H, '				medtech_effect_preview_mdr: gearEffectPreview(entry),', '				medtech_effect_preview_mdr: effectFull,', "E2"),
	("an entry without a summary", H, '		effect_short_key:  "gear_quickpatch_short-u",\n', '', "E1"),
	("a summary equal to its full text", J, '"gear_nanoclot_injector_short-u": "Ends Bleeding at once."', '"gear_nanoclot_injector_short-u": "Ends Bleeding at once, no roll. No HP, no Healing Saturation; does not end Poisoned, Burning or other ongoing damage. Single use."', "E1"),
	("the E column rule dropped", C, '.ui-dialog .tab-content .charsheet .sheet-cybertech .cw-mod-toggle       { flex: 0 0 24px; text-align: center; }\n', '', "C3"),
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
