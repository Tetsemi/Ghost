#!/usr/bin/env python3
"""Negative tests for test_protective_cyberware.js (Todo 188: Dermal Plating's Physical Soak in the Armor Totals, and the Major Wound
P box for Protective Cyberware): each one-edit mutant must be caught by the check named beside it.
Usage (repository root): python3 -I "Apply Scripts/mut_protective_cyberware.py" """
import os, shutil, subprocess, sys, tempfile

H, J, C = "ghost_of_arcadia.html", "translation.json", "ghost_of_arcadia.css"
T = os.path.abspath("Check Scripts/test_protective_cyberware.js")
MUTANTS = [
	# (name, file, old, new, check that must fail)
	("Dermal Plating Level 2 not Protective", H, "\t\tprotective:       true,\n\t\tsoak_physical:    2,\n", "\t\tsoak_physical:    2,\n", "D1"),
	("the Soak levels stack", H, "if (entry && entry.soak_physical && (!soakBest || entry.soak_physical > soakBest.soak_physical)) soakBest = entry;", "if (entry && entry.soak_physical) soakBest = Object.assign({}, entry, { soak_physical: entry.soak_physical + (soakBest ? soakBest.soak_physical : 0) });", "S2"),
	("the Armor Totals leave the implant out", H, "armor_total_physical: racialBasePhysical + implantPhysical + t.p,", "armor_total_physical: racialBasePhysical + t.p,", "S1"),
	("the armor totals are not refreshed", H, "\t\t\trecalcArmorTotals();\t/* the Armor Totals add the implant's Physical Soak (Todo 188) */\n", "", "S1"),
	("the parts leave Khadra out", H, "\t\t\tif (racialBasePhysical) parts.push(`${tr(\"khadra-u\")} +${racialBasePhysical}`);\n", "", "S6"),
	("a Veil wound takes the reduction", H, 'return protectedBox === "1" && type !== "veil" ? r - 10 : r;', 'return protectedBox === "1" ? r - 10 : r;', "W3"),
	("the reduction is never taken", H, "Object.assign(out, majorWoundRowAttrs(p, mwEffectiveRoll(v[`${p}mw_roll`], v[`${p}mw_type`], box),", "Object.assign(out, majorWoundRowAttrs(p, v[`${p}mw_roll`],", "W2"),
	("a button wound starts unticked", H, '[`${p}mw_protected`]: v.ct_protective === "1" ? "1" : "0",', '[`${p}mw_protected`]: "0",', "W1"),
	("a +Add row is decided on its roll only", H, 'const touched = event && event.id === id.toLowerCase();', 'const touched = false;', "W8"),
	("a +Add row is never decided", H, 'if (v[`${p}mw_protected_set`] !== "1" && (touched || String(v[`${p}mw_roll`] || "").trim() !== "")) {', 'if (false) {', "W7"),
	("the watcher passes no touched row", H, 'recalcMajorWounds(null, m && eventInfo.sourceType === "player" ?', 'recalcMajorWounds(null, false ?', "W8"),
	("a first touch ticking P is ignored", H, ' || (touched && event.field === "mw_protected" && event.value === "1") ? "1" : "0";', ' ? "1" : "0";', "W8"),
	("both Bone Lacings count", H, '					if (replaced[id]) return;\n', '', "R1"),
	("the lower tier wins", H, 'if (!b || e.replaces.tier > internalCyberDataMap[b.key].replaces.tier) best[e.replaces.group] = r;', 'if (!b || e.replaces.tier < internalCyberDataMap[b.key].replaces.tier) best[e.replaces.group] = r;', "R1"),
	("no warning on a replaced row", H, '						if (by) notes.push(tr("cw_replaced_by-u").replace("{name}", tr(by.name_key)));\n', '', "R4"),
	("the replaced note dropped from the bubble", H, '												<span name="attr_int_replaced_note"></span>\n', '', "R8"),
	("Titanium in no group", H, '\t\treplaces:         { group: "bone_lacing", tier: 2 },\n', '', "R7"),
	("old rows are ticked by the migration", H, 'ids.forEach((id) => { out[`repeating_majorwounds_${id}_mw_protected`] = "0"; out[`repeating_majorwounds_${id}_mw_protected_set`] = "1"; });', 'ids.forEach((id) => { out[`repeating_majorwounds_${id}_mw_protected_set`] = ""; });', "W10"),
	("the migration runs every open", H, 'if (s.mw_protected_migrated === "1") {', 'if (false) {', "W11"),
	("the P column after Severity", H, '\t\t\t\t\t\t\t<div class="flex-cell mw-severity"><span data-i18n="mw_col_severity-u">Severity</span></div>\n', '', "M1"),
	("the row loses its decided flag", H, '<input type="hidden" name="attr_mw_protected_set" value=""/>', '', "M3"),
	("the parts span dropped", H, '\t\t\t\t\t\t\t\t\t\t\t<span name="attr_armor_total_physical_parts"></span>\n', '', "M4"),
	("the P column has no width", C, '.ui-dialog .tab-content .charsheet .mw-protected { flex: 0 0 28px; width: 28px; min-width: 0; justify-content: center; }\n', '', "M5"),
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
