#!/usr/bin/env python3
"""Negative tests for test_sheet_version.js (Todo 169): each one-edit mutant of the sheet must be caught.
V3 (a delivery that does not bump) depends on the day the test runs, so it has no mutant here; it was checked by hand on
2026-12-29 with the build left at the committed one.
Usage (repository root): python3 -I "Apply Scripts/mut_sheet_version.py" """
import os, re, shutil, subprocess, sys, tempfile

H = "ghost_of_arcadia.html"
T = os.path.abspath("Check Scripts/test_sheet_version.js")
src = open(H, encoding="utf-8", newline="").read().replace("\r\n", "\n")
version = re.search(r'^const SHEET_VERSION = "([^"]+)";', src, re.M).group(1)
build = re.search(r'^const SHEET_BUILD   = "([^"]+)";', src, re.M).group(1)
MUTANTS = [
	("the version does not match the build", f'const SHEET_VERSION = "{version}";', 'const SHEET_VERSION = "3.26.01.01";'),
	("the build is older than the newest sheet commit", f'const SHEET_BUILD   = "{build}";\n', 'const SHEET_BUILD   = "2026-12-01";\n'),
	("the version and build are no longer plain constants", f'const SHEET_BUILD   = "{build}";\n', f'const SHEET_BUILD   = ["{build}"][0];\n'),
]
bad = 0
for name, old, new in MUTANTS:
	d = tempfile.mkdtemp()
	for x in (H, "ghost_of_arcadia.css", "translation.json"): shutil.copy(x, d)
	p = os.path.join(d, H)
	s = src
	if name.startswith("the build is older"):
		new_s = s.replace(old, new, 1).replace(f'const SHEET_VERSION = "{version}";', 'const SHEET_VERSION = "3.26.12.01";', 1)
	else:
		new_s = s.replace(old, new, 1)
	if s.count(old) != 1:
		print("MUTANT DID NOT APPLY:", name); bad += 1; shutil.rmtree(d); continue
	open(p, "w", encoding="utf-8", newline="").write(new_s)
	r = subprocess.run(["node", T, p], capture_output=True, text=True)
	caught = r.returncode != 0
	first = (r.stdout.split("\n")[1].strip() if len(r.stdout.split("\n")) > 1 else r.stdout.strip())[:110]
	print("caught " if caught else "MISSED ", name, ("— " + first) if caught else "")
	bad += 0 if caught else 1
	shutil.rmtree(d)
print("%d mutants, %d not caught" % (len(MUTANTS), bad))
sys.exit(1 if bad else 0)
