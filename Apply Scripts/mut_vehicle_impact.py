#!/usr/bin/env python3
"""Negative tests for test_vehicle_impact.js (Todo 68): each one-edit mutant, to the sheet, its CSS or translation.json, must be caught.
Usage (repository root): python3 -I "Apply Scripts/mut_vehicle_impact.py" """
import os, shutil, subprocess, sys, tempfile

H, J, C = "ghost_of_arcadia.html", "translation.json", "ghost_of_arcadia.css"
T = os.path.abspath("Check Scripts/test_vehicle_impact.js")
G = '.ui-dialog .tab-content .charsheet .repcontainer[data-groupname="repeating_vehiclegear"]'
MUTANTS = [
	("a larger rammer deals 3d10 instead of 3d10+10", H, '{ key: "larger",  name_key: "vehicle_ram_larger-u",  self: "1d6",  target: "3d10+10" }', '{ key: "larger",  name_key: "vehicle_ram_larger-u",  self: "1d6",  target: "3d10" }'),
	("Fast adds +3", H, "speed_mod:  { slow: 0, standard: 2, fast: 4, rapid: 6 }", "speed_mod:  { slow: 0, standard: 2, fast: 3, rapid: 6 }"),
	("Severe starts at 8", H, '{ key: "severe",       name_key: "vehicle_crash_severe-u",       min: 7,', '{ key: "severe",       name_key: "vehicle_crash_severe-u",       min: 8,'),
	("Moderate forces 25%", H, 'vehicle: "2d10", occupants: "1d10", hp_ceiling: 50,', 'vehicle: "2d10", occupants: "1d10", hp_ceiling: 25,'),
	("Arcbikes are no longer exposed", H, 'exposed_categories: [ "arcbike" ]', 'exposed_categories: [ ]'),
	("occupants are not rounded down", H, "Math.floor(self / ram.occupant_divisor)", "self / ram.occupant_divisor"),
	("exposed riders also take half", H, "computed[`ram${c.key}occ`] = exposed ? self : Math.floor", "computed[`ram${c.key}occ`] = false ? self : Math.floor"),
	("the fire breaks out above fire_on", H, "fireRolled <= tier.fire_on", "fireRolled >= tier.fire_on"),
	("an unreadable Speed is treated as Slow", H, 'Object.keys(vehicleImpactDataMap.crash.speed_mod).find((k) => k === s || String(tr(`vehicle_speed_${k}-u`) || "").trim().toLowerCase() === s) || ""', 'Object.keys(vehicleImpactDataMap.crash.speed_mod).find((k) => k === s || String(tr(`vehicle_speed_${k}-u`) || "").trim().toLowerCase() === s) || "slow"'),
	("a manual row reads its label case-sensitively", H, 'const s = String(text == null ? "" : text).trim().toLowerCase();', 'const s = String(text == null ? "" : text).trim();'),
	("the ram rolls the modified value as its rating", H, "{{rating=[[${skill}]]}}", "{{rating=[[${skill}+@{dice_modifier_checkbox}]]}}"),
	("the name is not cleaned of roll syntax", H, "`${spellRollText(name) || tr(\"vehicle_unnamed-u\")}", "`${String(name || \"\") || tr(\"vehicle_unnamed-u\")}"),
	("the manual row loses its Crash button", H, 'name="attr_vehicle_vs_manual" value="0"/></div>\n\t\t\t\t\t\t\t\t\t\t\t<div class="flex-cell sheet-vstat-speed"><input type="text" name="attr_vehicle_speed_current_mdr" readonly/></div>\n\t\t\t\t\t\t\t\t\t\t\t<div class="flex-cell sheet-vstat-dice"><input type="text" name="attr_vehicle_penalty_dice_mdr" readonly/></div>\n\t\t\t\t\t\t\t\t\t\t\t<div class="flex-cell sheet-vstat-upkeep"><input type="text" name="attr_vehicle_upkeep" value="0"/></div>\n\t\t\t\t\t\t\t\t\t\t\t<div class="flex-cell sheet-vstat-unmaint"><input type="checkbox" name="attr_vehicle_unmaintained" value="1"/></div>\n\t\t\t\t\t\t\t\t\t\t</div>\n\t\t\t\t\t\t\t\t\t</div>\n\t\t\t\t\t\t\t\t\t<div class="sheet-vehicle-stat-line">\n\t\t\t\t\t\t\t\t\t\t<button type="action" name="act_vehicle-ram" class="sheet-vehicle-impact-btn" data-i18n="vehicle_ram-u">Ram</button>\n\t\t\t\t\t\t\t\t\t\t<button type="action" name="act_vehicle-crash" class="sheet-vehicle-impact-btn" data-i18n="vehicle_crash-u">Crash</button>\n', 'name="attr_vehicle_vs_manual" value="0"/></div>\n\t\t\t\t\t\t\t\t\t\t\t<div class="flex-cell sheet-vstat-speed"><input type="text" name="attr_vehicle_speed_current_mdr" readonly/></div>\n\t\t\t\t\t\t\t\t\t\t\t<div class="flex-cell sheet-vstat-dice"><input type="text" name="attr_vehicle_penalty_dice_mdr" readonly/></div>\n\t\t\t\t\t\t\t\t\t\t\t<div class="flex-cell sheet-vstat-upkeep"><input type="text" name="attr_vehicle_upkeep" value="0"/></div>\n\t\t\t\t\t\t\t\t\t\t\t<div class="flex-cell sheet-vstat-unmaint"><input type="checkbox" name="attr_vehicle_unmaintained" value="1"/></div>\n\t\t\t\t\t\t\t\t\t\t</div>\n\t\t\t\t\t\t\t\t\t</div>\n\t\t\t\t\t\t\t\t\t<div class="sheet-vehicle-stat-line">\n\t\t\t\t\t\t\t\t\t\t<button type="action" name="act_vehicle-ram" class="sheet-vehicle-impact-btn" data-i18n="vehicle_ram-u">Ram</button>\n'),
	("a button name uses an underscore", H, 'name="attr_vehicle_vs_display_mdr" readonly/></div>\n\t\t\t\t\t\t\t\t\t\t\t<div class="flex-cell sheet-vstat-speed"><input type="text" name="attr_vehicle_speed_current_mdr" readonly/></div>\n\t\t\t\t\t\t\t\t\t\t\t<div class="flex-cell sheet-vstat-dice"><input type="text" name="attr_vehicle_penalty_dice_mdr" readonly/></div>\n\t\t\t\t\t\t\t\t\t\t\t<div class="flex-cell sheet-vstat-upkeep"><input type="text" name="attr_vehicle_upkeep" value="0"/></div>\n\t\t\t\t\t\t\t\t\t\t\t<div class="flex-cell sheet-vstat-unmaint"><input type="checkbox" name="attr_vehicle_unmaintained" value="1"/></div>\n\t\t\t\t\t\t\t\t\t\t</div>\n\t\t\t\t\t\t\t\t\t</div>\n\t\t\t\t\t\t\t\t\t<div class="sheet-vehicle-stat-line">\n\t\t\t\t\t\t\t\t\t\t<button type="action" name="act_vehicle-ram"', 'name="attr_vehicle_vs_display_mdr" readonly/></div>\n\t\t\t\t\t\t\t\t\t\t\t<div class="flex-cell sheet-vstat-speed"><input type="text" name="attr_vehicle_speed_current_mdr" readonly/></div>\n\t\t\t\t\t\t\t\t\t\t\t<div class="flex-cell sheet-vstat-dice"><input type="text" name="attr_vehicle_penalty_dice_mdr" readonly/></div>\n\t\t\t\t\t\t\t\t\t\t\t<div class="flex-cell sheet-vstat-upkeep"><input type="text" name="attr_vehicle_upkeep" value="0"/></div>\n\t\t\t\t\t\t\t\t\t\t\t<div class="flex-cell sheet-vstat-unmaint"><input type="checkbox" name="attr_vehicle_unmaintained" value="1"/></div>\n\t\t\t\t\t\t\t\t\t\t</div>\n\t\t\t\t\t\t\t\t\t</div>\n\t\t\t\t\t\t\t\t\t<div class="sheet-vehicle-stat-line">\n\t\t\t\t\t\t\t\t\t\t<button type="action" name="act_vehicle_ram"'),
	("the vehicle row is positioned again", C, G + ' input[type="checkbox"].sheet-vehicle-expand:checked ~ .sheet-vehicle-statpanel,', G + ' .sheet-vehicle-row { position: relative; }\n' + G + ' input[type="checkbox"].sheet-vehicle-expand:checked ~ .sheet-vehicle-statpanel,'),
	("the skill rows show on a Crash card", H, "\t\t{{/roll1}}\n\t\t{{#ram}}", "\t\t{{#ram}}"),
	("the Ram card loses its occupants row for one case", H, '<tr><td class="template_label" data-i18n="vehicle_occupants-u">Occupants:</td><td class="template_value">{{computed::ramlargerocc}}</td></tr>\n', ''),
	("the Crash card prints the placeholder, not the computed tier", H, "{{computed::crashtier}}", "{{crashtier}}"),
	("a Ram Fumble note is dropped", H, '\t\t\t\t\t\t{{#ram}}\n\t\t\t\t\t\t\t<tr><td class="template_label" colspan="2" data-i18n="vehicle_ram_fumble-u">Fumble: the rammer Crashes at its current Speed.</td></tr>\n\t\t\t\t\t\t{{/ram}}\n\t\t\t\t\t{{/rollGreater() roll1 95}}', '\t\t\t\t\t{{/rollGreater() roll1 95}}'),
	("an unset Kind defaults to Arcbike", H, 'const VEHICLE_MANUAL_DEFAULT_KIND = "ground";', 'const VEHICLE_MANUAL_DEFAULT_KIND = "arcbike";'),
	("the Kind ignores its preset category's skill", H, 'return entry && skillDataMap[entry.skill] ? entry.skill : "drive_auto";', 'return "drive_auto";'),
	("the Kind select loses Water", H, '\t\t\t\t\t\t\t\t\t\t\t<option value="water" data-i18n="vehicle_kind_water-u">Water</option>\n', ''),
	("Ground is not the select's default", H, '<option value="ground" selected data-i18n="vehicle_kind_ground-u">', '<option value="ground" data-i18n="vehicle_kind_ground-u">'),
	("the on-open init skips the manual skills", H, '\t\t\trecalcVehicleManualSkills();\t/* the manual rows', '\t\t\t/* the manual rows'),
	("a Kind change does not rewrite the rows", H, 'on(`change:${S}:vehicle_category_manual change:${S}:vehicle_name_mdr`', 'on(`change:${S}:vehicle_name_mdr`'),
	("a skill change leaves the manual rows stale", H, '\t});\n\trecalcVehicleManualSkills();\n});', '\t});\n});'),
	("the manual skill roll reads the row-scoped Drive copy", H, '{{rating=[[@{vehicle_skill_val_manual_mdr}]]}}', '{{rating=[[@{drive_auto_mdr}]]}}'),
	("the manual Ram ignores the row's Kind", H, 'ram.exposed_categories.includes(String(v[p + sc.category] || "").trim() || sc.defaultCategory || "")', 'ram.exposed_categories.includes(String(v[p + sc.name] || "").trim() || sc.defaultCategory || "")'),
	("Critical starts at 20%", H, 'card_key: "vehicle_condition_critical-u", max_pct: 25,', 'card_key: "vehicle_condition_critical-u", max_pct: 20,'),
	("Heavily Damaged keeps its Speed", H, 'max_pct: 50, penalty_dice: 1, speed_drop: 1', 'max_pct: 50, penalty_dice: 1, speed_drop: 0'),
	("Speed can drop below Slow", H, "return order[Math.max(0, i - (tier ? tier.speed_drop : 0))];", "return order[i - (tier ? tier.speed_drop : 0)] || \"\";"),
	("a row with no maximum HP reads as Wrecked", H, "\tif (hpMax <= 0) return null;\n\tconst pct", "\tconst pct"),
	("a preset apply leaves the Condition unrefreshed", H, "\t\t\telse refreshVehicleCondition(\"preset\", prefix);", "\t\t\telse {}"),
	("the on-open init skips the Conditions", H, "\t\t\trecalcVehicleConditions();\t/*", "\t\t\t/*"),
	("the on-open init skips the upkeep total", H, "\t\t\trecalcVehicleUpkeepTotal();\t/*", "\t\t\t/*"),
	("the Ram card leaves out the Condition", H, "const cond = tier && tier.penalty_dice ?", "const cond = false ?"),
	("the Ram card ignores Unmaintained", H, 'const unmaint = v[p + "vehicle_unmaintained"] === "1" ?', 'const unmaint = false ?'),
	("a Crash uses the rated Speed", H, "const speedKey = vehicleCurrentSpeed(ratedKey, tier);", "const speedKey = ratedKey;"),
	("System Damage reads the table one row off", H, "sd.results.find((x) => x.roll === rolled)", "sd.results.find((x) => x.roll === rolled + 1)"),
	("a deleted vehicle row keeps its upkeep", H, ' remove:repeating_vehiclegear remove:repeating_vehiclemanual", (eventInfo) => {', '", (eventInfo) => {'),
	("the Lifestyle Total leaves out vehicle upkeep", H, "splitSecCost + upkeepTotal + vehicleUpkeep;", "splitSecCost + upkeepTotal;"),
	("a manual Speed change leaves the Condition Speed stale", H, "change:${S}:vehicle_hp_max_manual change:${S}:vehicle_speed_manual`, (eventInfo) => {", "change:${S}:vehicle_hp_max_manual`, (eventInfo) => {"),
	("the Speed column stays fixed", C, ".vehicle-speed       { flex: 1 1 80px; min-width: 0;", ".vehicle-speed       { width: 80px;"),
	("the expand box keeps a fixed offset", C, "left: calc(100% - 22px);", "left: 794px;"),
	("the manual panel loses its VS cell", H, '<div class="flex-cell sheet-vstat-vs"><input type="text" name="attr_vehicle_vs_manual" value="0"/></div>', ''),
	("the vehicle row shrinks to its columns", C, '.repcontainer[data-groupname="repeating_vehiclemanual"] .repitem > .sheet-vehicle-row {\n\tflex: 1 1 auto;', '.repcontainer[data-groupname="repeating_vehiclemanual"] .repitem > .sheet-vehicle-row {\n\tflex: 0 1 auto;'),
	("Notes loses its header cell", H, 'name="attr_vehicle_vs_manual" value="0"/></div>\n\t\t\t\t\t\t\t\t\t\t\t<div class="flex-cell sheet-vstat-speed"><input type="text" name="attr_vehicle_speed_current_mdr" readonly/></div>\n\t\t\t\t\t\t\t\t\t\t\t<div class="flex-cell sheet-vstat-dice"><input type="text" name="attr_vehicle_penalty_dice_mdr" readonly/></div>\n\t\t\t\t\t\t\t\t\t\t\t<div class="flex-cell sheet-vstat-upkeep"><input type="text" name="attr_vehicle_upkeep" value="0"/></div>\n\t\t\t\t\t\t\t\t\t\t\t<div class="flex-cell sheet-vstat-unmaint"><input type="checkbox" name="attr_vehicle_unmaintained" value="1"/></div>\n\t\t\t\t\t\t\t\t\t\t</div>\n\t\t\t\t\t\t\t\t\t</div>\n\t\t\t\t\t\t\t\t\t<div class="sheet-vehicle-stat-line">\n\t\t\t\t\t\t\t\t\t\t<button type="action" name="act_vehicle-ram" class="sheet-vehicle-impact-btn" data-i18n="vehicle_ram-u">Ram</button>\n\t\t\t\t\t\t\t\t\t\t<button type="action" name="act_vehicle-crash" class="sheet-vehicle-impact-btn" data-i18n="vehicle_crash-u">Crash</button>\n\t\t\t\t\t\t\t\t\t\t<button type="action" name="act_vehicle-sysdmg" class="sheet-vehicle-impact-btn" data-i18n="vehicle_sysdmg-u">System Damage</button>\n\t\t\t\t\t\t\t\t\t</div>\n\t\t\t\t\t\t\t\t\t<div class="sheet-vehicle-stat-grid">\n\t\t\t\t\t\t\t\t\t\t<div class="flex-row sheet-vehicle-stat-head">\n\t\t\t\t\t\t\t\t\t\t\t<div class="flex-cell sheet-vstat-notes"><span data-i18n="vehicle_notes-u">Notes</span></div>', 'name="attr_vehicle_vs_manual" value="0"/></div>\n\t\t\t\t\t\t\t\t\t\t\t<div class="flex-cell sheet-vstat-speed"><input type="text" name="attr_vehicle_speed_current_mdr" readonly/></div>\n\t\t\t\t\t\t\t\t\t\t\t<div class="flex-cell sheet-vstat-dice"><input type="text" name="attr_vehicle_penalty_dice_mdr" readonly/></div>\n\t\t\t\t\t\t\t\t\t\t\t<div class="flex-cell sheet-vstat-upkeep"><input type="text" name="attr_vehicle_upkeep" value="0"/></div>\n\t\t\t\t\t\t\t\t\t\t\t<div class="flex-cell sheet-vstat-unmaint"><input type="checkbox" name="attr_vehicle_unmaintained" value="1"/></div>\n\t\t\t\t\t\t\t\t\t\t</div>\n\t\t\t\t\t\t\t\t\t</div>\n\t\t\t\t\t\t\t\t\t<div class="sheet-vehicle-stat-line">\n\t\t\t\t\t\t\t\t\t\t<button type="action" name="act_vehicle-ram" class="sheet-vehicle-impact-btn" data-i18n="vehicle_ram-u">Ram</button>\n\t\t\t\t\t\t\t\t\t\t<button type="action" name="act_vehicle-crash" class="sheet-vehicle-impact-btn" data-i18n="vehicle_crash-u">Crash</button>\n\t\t\t\t\t\t\t\t\t\t<button type="action" name="act_vehicle-sysdmg" class="sheet-vehicle-impact-btn" data-i18n="vehicle_sysdmg-u">System Damage</button>\n\t\t\t\t\t\t\t\t\t</div>\n\t\t\t\t\t\t\t\t\t<div class="sheet-vehicle-stat-grid">\n\t\t\t\t\t\t\t\t\t\t<div class="flex-row sheet-vehicle-stat-head">\n\t\t\t\t\t\t\t\t\t\t\t<span data-i18n="vehicle_notes-u">Notes</span>'),
	("a preset row never writes its kind", H, '[prefix + "vehicle_kind_display_mdr"]:       data ? tr(`vehicle_kind_${data.category}-u`)', '[prefix + "vehicle_kind_shown_mdr"]:       data ? tr(`vehicle_kind_${data.category}-u`)'),
	("a readout becomes typeable", H, '<input type="text" name="attr_vehicle_kind_display_mdr" readonly/>', '<input type="text" name="attr_vehicle_kind_display_mdr"/>'),
	("the System Damage card prints the placeholder", H, "<tr><td class=\"template_label\" colspan=\"2\">{{computed::systext}}</td></tr>", "<tr><td class=\"template_label\" colspan=\"2\">{{systext}}</td></tr>"),
	("the HP input loses to the .flex-cell width again", C, '.ui-dialog .tab-content .charsheet .flex-cell input[type="text"].sheet-vehicle-hp-input {', '.ui-dialog .tab-content .charsheet .sheet-vehicle-hp-input {'),
	("a Wreck keeps its rated Speed", H, 'speed_drop: 0, immobile: true }', 'speed_drop: 0, immobile: false }'),
	("a Wreck can Crash", H, 'if ((kind === "ram" || kind === "crash") && tier && tier.immobile) {', 'if (kind === "ram" && tier && tier.immobile) {'),
	("the preset maximum HP is plain text again", H, '<input type="text" class="sheet-vehicle-hp-input" name="attr_vehicle_hp_max_display_mdr" readonly/>', '<span name="attr_vehicle_hp_max_display_mdr"></span>'),
	("a Wreck can Ram", H, 'if ((kind === "ram" || kind === "crash") && tier && tier.immobile) {', 'if (kind === "crash" && tier && tier.immobile) {'),
	("a Wreck shows 0 penalty dice", H, '(immobile ? "\\u2014" : (tier.penalty_dice', '(false ? "\\u2014" : (tier.penalty_dice'),
	("the fallback text drifts from the translation", J, '"vehicle_ram_rammer-u": "Rammer:"', '"vehicle_ram_rammer-u": "Rammer"'),
	('the Vehicles header leaves the house header rule', C, '.ui-dialog .tab-content .charsheet .sheet-program-header,\n.ui-dialog .tab-content .charsheet .sheet-vehicle-header,\n', '.ui-dialog .tab-content .charsheet .sheet-program-header,\n'),
	('the Vehicle-Mounted Weapons header cells leave the header cell rule', C, '.ui-dialog .tab-content .charsheet .sheet-vehicle-header .flex-cell,\n.ui-dialog .tab-content .charsheet .sheet-vweapon-header .flex-cell,\n.ui-dialog .tab-content .charsheet .sheet-vmod-header .flex-cell,\n', '.ui-dialog .tab-content .charsheet .sheet-vehicle-header .flex-cell,\n.ui-dialog .tab-content .charsheet .sheet-vmod-header .flex-cell,\n'),
	('the Vehicle Modifications header leaves the house header rule', C, '.ui-dialog .tab-content .charsheet .sheet-vmod-header,\n', ''),
	('the stat panel header leaves the header cell rule', C, '.ui-dialog .tab-content .charsheet .sheet-utility-header .flex-cell,\n.ui-dialog .tab-content .charsheet .sheet-vehicle-stat-head .flex-cell {', '.ui-dialog .tab-content .charsheet .sheet-utility-header .flex-cell {'),
	("the header cells keep the column classes' x-small", C, '.ui-dialog .tab-content .charsheet .sheet-entertainment-header .flex-cell {\n\tfont-size: inherit;', '.ui-dialog .tab-content .charsheet .sheet-entertainment-header .flex-cell {\n\tfont-size: x-small;'),
	('the Vehicles header goes back to x-small', C, '.ui-dialog .tab-content .charsheet .sheet-entertainment-header .flex-cell {\n\tfont-size: inherit;\n}', '.ui-dialog .tab-content .charsheet .sheet-entertainment-header .flex-cell {\n\tfont-size: inherit;\n}\n.ui-dialog .tab-content .charsheet .sheet-vehicle-header .flex-row { font-size: x-small; }'),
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
