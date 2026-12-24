#!/usr/bin/env python3
"""Negative tests for Check Scripts/test_alteri_masks.js. Each mutant breaks one rule in a temporary copy of the sheet
and must fail on the named check.  usage: python3 "Apply Scripts/mut_alteri_masks.py" [repo_root]"""
import os, shutil, subprocess, sys, tempfile
R = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), '..'))
MUTANTS = [
	('wrong base capacity', 'const ALTERI_MASK_BASE_CAPACITY = 2;', 'const ALTERI_MASK_BASE_CAPACITY = 1;', 'open: base capacity'),
	('wear does not clear others', 'i === id ? "1" : "0"', '"1"', 'FAIL wear' ),
	('notes dropped on move', 'v[src(m, "amask_notes")] || ""', '""', 'notes survive a move'),
	('prepare ignores capacity', 'if (prepared.length < cap)', 'if (true)', 'at capacity'),
	('removed rows still counted', '!alteriMaskRows.removed.has(id.toLowerCase()));', 'true);', 'lagging getSectionIDs'),
	('not called on open', '\t\tsyncAlteriMasks();\t\t\t\t\t/* on-open', '\t\t/* on-open', 'on-open call site'),
]
bad = 0
# The stylesheet mutant: the panel's rules swallowed by a comment.
d = tempfile.mkdtemp()
for f in ('ghost_of_arcadia.html', 'ghost_of_arcadia.css', 'translation.json'):
	shutil.copy(os.path.join(R, f), d)
p = os.path.join(d, 'ghost_of_arcadia.css')
c = open(p, encoding='utf-8').read()
head = '/* === Alteri Prepared Masks === */'
assert c.count(head) == 1
open(p, 'w', encoding='utf-8').write(c.replace(head, '/* opened'))
r = subprocess.run(['node', os.path.join(R, 'Check Scripts', 'test_alteri_masks.js'), os.path.join(d, 'ghost_of_arcadia.html'), p], capture_output=True, text=True)
css_ok = r.returncode != 0 and 'Mask CSS' in r.stdout
print(f"{'caught ' if css_ok else 'MISSED '} CSS swallowed by a comment")
bad += not css_ok
shutil.rmtree(d)
for name, old, new, expect in MUTANTS:
	d = tempfile.mkdtemp()
	for f in ('ghost_of_arcadia.css', 'translation.json'):
		shutil.copy(os.path.join(R, f), d)
	s = open(os.path.join(R, 'ghost_of_arcadia.html'), encoding='utf-8', newline='').read()
	assert s.count(old) == 1, f'{name}: anchor matches {s.count(old)} times'
	open(os.path.join(d, 'ghost_of_arcadia.html'), 'w', encoding='utf-8', newline='').write(s.replace(old, new))
	r = subprocess.run(['node', os.path.join(R, 'Check Scripts', 'test_alteri_masks.js'), os.path.join(d, 'ghost_of_arcadia.html')], capture_output=True, text=True)
	ok = r.returncode != 0 and expect in r.stdout
	bad += not ok
	print(f"{'caught ' if ok else 'MISSED '} {name}")
	if not ok:
		print(r.stdout[-800:], r.stderr[-800:])
	shutil.rmtree(d)
print(f'{len(MUTANTS) + 1 - bad}/{len(MUTANTS) + 1} mutants caught')
sys.exit(1 if bad else 0)
