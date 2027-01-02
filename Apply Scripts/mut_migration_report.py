#!/usr/bin/env python3
"""Negative tests for test_migration_report.js (Todo 140): each one-edit mutant, to the report script or to the sheet, must be caught.
Usage (repository root): python3 -I "Apply Scripts/mut_migration_report.py" """
import os, shutil, subprocess, sys, tempfile

H, J, R = "ghost_of_arcadia.html", "translation.json", "API Scripts/migrationReport.js"
T = os.path.abspath("Check Scripts/test_migration_report.js")
MUTANTS = [
	("every character read in one step", R, "const ch = queue.shift();\n\t\t\t\treports.push(analyseCharacter(ch.name, readAttrs(ch.id)));",
		"while (queue.length) { const ch = queue.shift(); reports.push(analyseCharacter(ch.name, readAttrs(ch.id))); }"),
	("the first character read before yielding", R, "\t\tsetTimeout(step, 0);\n\t};", "\t\tstep();\n\t};"),
	("two reports may run at once", R, "if (running) return whisper(", "if (false) return whisper("),
	("a check stops finding its value", R, 'a[n] === "streets"', 'a[n] === "slums"'),
	("attribute names read with their case", R, "a[k.toLowerCase()] = attrs[k];", "a[k] = attrs[k];"),
	("the report writes to a character", R, 'attrs[x.get("name")] = x.get("current");', 'attrs[x.get("name")] = x.get("current"); x.set("current", x.get("current"));'),
	("a player may run the report", R, "if (!playerIsGM(msg.playerid)) return;", ""),
	("a cyberware row's revision date not read", R, 'rev: a[n.replace(/_preset$/, "_rev")] || ""', 'rev: ""'),
	("a weapon row's revision date not read", R, '[{ key: a[n], rev: a[rev] || "" }]', '[{ key: a[n], rev: "" }]'),
	("an explosive's revision date not read", R, '(a[n.replace(/_preset_mdr$/, "_rev_mdr")] || "")', '""'),
	("the cyberware move check reads no row", R, 'return Object.keys(a).filter((n) => re.test(n) && sec.keys.includes(a[n])).map((n) => a[n]);\n\t\t\t}) },\n\t\t{ id: "strain_dose_count"', 'return [];\n\t\t\t}) },\n\t\t{ id: "strain_dose_count"'),
	("the sheet moves an implant the report does not know", H, '\t\tretired:          true,\n\t\tmoved_to:         { section: "internal", key: "voice_modulator_level_1" },', '\t\tretired:          true,\n\t\tmoved_to:         { section: "internal", key: "voice_modulator_level_1" },\n\t\trevisions:        [ { date: "2026-12-31", retired: true } ],'),
	("the sheet gains a stamp the report does not know", H, 'updates.skill_sp_model = "1";', 'updates.skill_sp_model = "1"; updates.new_rules_stamp = "1";'),
]
bad = 0
for name, f, old, new in MUTANTS:
	d = tempfile.mkdtemp()
	for x in (H, J): shutil.copy(x, d)
	os.makedirs(os.path.join(d, "API Scripts"))
	shutil.copy(R, os.path.join(d, R))
	p = os.path.join(d, f)
	s = open(p, encoding="utf-8", newline="").read().replace("\r\n", "\n")
	if s.count(old) != 1:
		print("MUTANT DID NOT APPLY:", name); bad += 1; shutil.rmtree(d); continue
	open(p, "w", encoding="utf-8", newline="").write(s.replace(old, new, 1))
	env = dict(os.environ, MIGRATION_REPORT_JS=os.path.join(d, R))
	r = subprocess.run(["node", T, os.path.join(d, H)], capture_output=True, text=True, env=env)
	caught = r.returncode != 0
	first = (r.stdout.split("\n")[1].strip() if len(r.stdout.split("\n")) > 1 else r.stdout.strip())[:110]
	print("caught " if caught else "MISSED ", name, ("— " + first) if caught else "")
	bad += 0 if caught else 1
	shutil.rmtree(d)
print("%d mutants, %d not caught" % (len(MUTANTS), bad))
sys.exit(1 if bad else 0)
