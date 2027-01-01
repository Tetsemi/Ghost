#!/usr/bin/env python3
"""Negative tests for test_major_wound_records.js (Todo 70): each one-edit mutant, to the sheet, its CSS or translation.json,
must be caught by the check named beside it.
Usage (repository root): python3 -I "Apply Scripts/mut_major_wound_records.py" """
import os, shutil, subprocess, sys, tempfile

H, J, C = "ghost_of_arcadia.html", "translation.json", "ghost_of_arcadia.css"
T = os.path.abspath("Check Scripts/test_major_wound_records.js")
P = ".ui-dialog .tab-content .charsheet "
MUTANTS = [
	# (name, file, old, new, check that must fail)
	("Moderate ends at 66", H, '{ key: "moderate",     max: 65,', '{ key: "moderate",     max: 66,', "R1"),
	("a blank roll is Total Destruction", H, "if (!Number.isFinite(r) || r < 1) return bands[0];", "if (!Number.isFinite(r) || r < 1) return bands[bands.length - 1];", "R2"),
	("Catastrophic ignores the Location", H, "const crippled = sev.crippled ? (loc ? tr(loc.crippled) : tr(\"mw_crip_choose-u\"))", "const crippled = sev.crippled ? (tr(\"mw_crip_choose-u\"))", "R5"),
	("the button does not recount", H, '[`${p}mw_protected_set`]: "1" }, { silent: true }, () => recalcMajorWounds());', '[`${p}mw_protected_set`]: "1" }, { silent: true }, () => {});', "C1"),
	("Majorly Wounded never turns on", H, 'const want = ids.length > 0 ? "1" : "0";', 'const want = "0";', "C1"),
	("Healed does not remove the row", H, "\tremoveRepeatingRow(src.slice(0, -tail.length));\n", "", "C7"),
	("the row writes are heard", H, "\t\t\tsetAttrs(out, { silent: true }, () => {\n\t\t\t\tif (changed)", "\t\t\tsetAttrs(out, {}, () => {\n\t\t\t\tif (changed)", "C10"),
	("removing a row does not recount", H, 'on("change:repeating_majorwounds remove:repeating_majorwounds", (eventInfo) => {', 'on("change:repeating_majorwounds", (eventInfo) => {', "C11"),
	("the migration ignores the count", H, "if (!count || ids.length) { if (typeof done", "if (true) { if (typeof done", "M1"),
	("the migration adds rows to a character that has them", H, "if (!count || ids.length) { if (typeof done", "if (!count) { if (typeof done", "M3"),
	("the recount runs before the migration", H, "\t\t\tmigrateMajorWoundRecords(() => migrateMajorWoundProtection(() => recalcMajorWounds()));", "\t\t\trecalcMajorWounds(); migrateMajorWoundRecords(() => migrateMajorWoundProtection());", "M5"),
	("the Healed button name takes an underscore", H, 'name="act_mw-heal"', 'name="act_mw_heal"', "U2"),
	("the location select falls out of order", H, '<option value="abdomen" data-i18n="mw_loc_abdomen-u">Abdomen</option>\n\t\t\t\t\t\t\t\t\t<option value="chest" data-i18n="mw_loc_chest-u">Chest</option>', '<option value="chest" data-i18n="mw_loc_chest-u">Chest</option>\n\t\t\t\t\t\t\t\t\t<option value="abdomen" data-i18n="mw_loc_abdomen-u">Abdomen</option>', "U3"),
	("the Usage box becomes a house collapse box", H, '<input type="checkbox" class="sheet-tracker-collapse" id="usage_tracker_collapse"', '<input type="checkbox" class="sheet-top-collapse" id="usage_tracker_collapse"', "U7"),
	("the Usage box hides nothing", C, ",\n" + P + 'input[name="attr_usage_tracker_collapse"]:checked ~ .sheet-tracker-section.sheet-tracker-talent {', " {", "U6"),
	("a recovery key is missing", J, '\t"mw_rec_total-u": "Reconstruction or replacement",\n', "", "D4"),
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
