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
	("the manual row loses its Crash button", H, '<span name="attr_vehicle_skill_display_manual_mdr"></span>\n\t\t\t\t\t\t\t\t\t</div>\n\t\t\t\t\t\t\t\t\t<div class="sheet-vehicle-stat-group">\n\t\t\t\t\t\t\t\t\t\t<button type="action" name="act_vehicle-ram" class="sheet-vehicle-impact-btn" data-i18n="vehicle_ram-u">Ram</button>\n\t\t\t\t\t\t\t\t\t\t<button type="action" name="act_vehicle-crash" class="sheet-vehicle-impact-btn" data-i18n="vehicle_crash-u">Crash</button>\n', '<span name="attr_vehicle_skill_display_manual_mdr"></span>\n\t\t\t\t\t\t\t\t\t</div>\n\t\t\t\t\t\t\t\t\t<div class="sheet-vehicle-stat-group">\n\t\t\t\t\t\t\t\t\t\t<button type="action" name="act_vehicle-ram" class="sheet-vehicle-impact-btn" data-i18n="vehicle_ram-u">Ram</button>\n'),
	("a button name uses an underscore", H, '<span name="attr_vehicle_skill_display_mdr"></span>\n\t\t\t\t\t\t\t\t\t</div>\n\t\t\t\t\t\t\t\t\t<div class="sheet-vehicle-stat-group">\n\t\t\t\t\t\t\t\t\t\t<button type="action" name="act_vehicle-ram"', '<span name="attr_vehicle_skill_display_mdr"></span>\n\t\t\t\t\t\t\t\t\t</div>\n\t\t\t\t\t\t\t\t\t<div class="sheet-vehicle-stat-group">\n\t\t\t\t\t\t\t\t\t\t<button type="action" name="act_vehicle_ram"'),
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
	("the Speed column never takes the small type", H, 'updates[p + "vehicle_speed_reduced_mdr"] = reduced ? "1" : "0";', 'updates[p + "vehicle_speed_reduced_mdr"] = "0";'),
	("the System Damage card prints the placeholder", H, "<tr><td class=\"template_label\" colspan=\"2\">{{computed::systext}}</td></tr>", "<tr><td class=\"template_label\" colspan=\"2\">{{systext}}</td></tr>"),
	("the fallback text drifts from the translation", J, '"vehicle_ram_rammer-u": "Rammer:"', '"vehicle_ram_rammer-u": "Rammer"'),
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
