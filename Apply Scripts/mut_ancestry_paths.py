#!/usr/bin/env python3
"""Negative tests for Check Scripts/test_ancestry_paths.js (Todo 101, the Ancestry tab's Tier / Path view). Each mutant makes
one edit to a temporary copy of the sheet and must fail on the named check, with the expected text in its failure line.
usage: python3 "Apply Scripts/mut_ancestry_paths.py" [repo_root]"""
import os, shutil, subprocess, sys, tempfile
R = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), '..'))
MUTANTS = [
	('a row in the wrong path', 'ghost_of_arcadia.html', '<div class="sheet-talent-row sheet-path-1">', '<div class="sheet-talent-row sheet-path-2">', 'expected sheet-path-1'),
	('a row with another tier\'s pill', 'ghost_of_arcadia.html', 'data-i18n="ancestry_path_pill_tier2-u">Tier 2 · 20 XP</span><span data-i18n="talent_draevi_measured_pace-u">',
		'data-i18n="ancestry_path_pill_tier3-u">Tier 3 · 30 XP</span><span data-i18n="talent_draevi_measured_pace-u">', 'does not open with the Tier 2 pill'),
	('Group by Path on by default', 'ghost_of_arcadia.html', 'name="attr_ancestry_group_by_path" value="1"/>', 'name="attr_ancestry_group_by_path" value="1" checked/>', 'checked by default'),
	('a path collapse box removed', 'ghost_of_arcadia.html',
		'<input type="checkbox" class="sheet-path-collapse sheet-path-collapse-3" id="ancestry_kitsu_path3_collapse" name="attr_ancestry_kitsu_path3_collapse" value="1"/>', '', "path 3's collapse box is missing"),
	('a heading pointing at another path\'s box', 'ghost_of_arcadia.html', '<label class="sheet-top-collapse-hit" for="ancestry_veyra_path2_collapse"></label>',
		'<label class="sheet-top-collapse-hit" for="ancestry_veyra_path3_collapse"></label>', "path 2's heading is missing"),
	('a path out of tier order in the data', 'ghost_of_arcadia.html', 'talents: [ "deep_reserves", "measured_pace", "second_wind", "the_road_goes_on" ]',
		'talents: [ "deep_reserves", "second_wind", "measured_pace", "the_road_goes_on" ]', 'is tier 3, expected 2'),
	('a talent left out of every path', 'ghost_of_arcadia.html', 'talents: [ "many_hands", "in_step", "a_place_at_the_fire", "keeper_of_the_last_fire" ]',
		'talents: [ "many_hands", "in_step", "a_place_at_the_fire" ]', '3 talents, expected 4'),
	('paths ordered wrongly', 'ghost_of_arcadia.css', '.sheet-path-3 { order: 3; }', '.sheet-path-3 { order: 4; }', '.sheet-path-3 { order: 3 }'),
	('a path box hiding another path', 'ghost_of_arcadia.css', 'input.sheet-path-collapse-5:checked ~ .sheet-talent-tier .sheet-path-5', 'input.sheet-path-collapse-5:checked ~ .sheet-talent-tier .sheet-path-4', 'sheet-path-collapse-5:checked'),
	('one ancestry left out of Path view', 'ghost_of_arcadia.css', 'input.sheet-prereq-toggle.sheet-ancestry-path-toggle:checked ~ .sheet-racials6', 'input.sheet-prereq-toggle.sheet-ancestry-path-toggle:checked ~ .sheet-racials9', 'kitsu: Path view does not show'),
	('a pill text changed', 'translation.json', '"ancestry_path_pill_tier4-u": "Tier 4 · 40 XP · Capstone"', '"ancestry_path_pill_tier4-u": "Tier 4 · 40 XP"', 'ancestry_path_pill_tier4-u is not'),
]
bad = 0
for name, f, old, new, expect in MUTANTS:
	d = tempfile.mkdtemp()
	for x in ('ghost_of_arcadia.html', 'ghost_of_arcadia.css', 'translation.json'):
		shutil.copy(os.path.join(R, x), d)
	p = os.path.join(d, f)
	s = open(p, encoding='utf-8', newline='').read()
	assert s.count(old) >= 1, f'{name}: anchor not found'
	open(p, 'w', encoding='utf-8', newline='').write(s.replace(old, new, 1))
	r = subprocess.run(['node', os.path.join(R, 'Check Scripts', 'test_ancestry_paths.js'), os.path.join(d, 'ghost_of_arcadia.html')], capture_output=True, text=True)
	ok = r.returncode != 0 and expect in r.stdout
	bad += not ok
	print(f"{'caught ' if ok else 'MISSED '} {name}")
	if not ok:
		print(r.stdout[-600:])
	shutil.rmtree(d)
print(f"{len(MUTANTS) - bad} of {len(MUTANTS)} caught")
sys.exit(1 if bad else 0)
