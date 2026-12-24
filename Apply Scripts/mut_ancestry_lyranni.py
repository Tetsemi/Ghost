#!/usr/bin/env python3
"""Negative tests: each one-edit mutant of the migrated sheet must be caught.
Usage (repository root): python3 -I "Apply Scripts/mut_ancestry_lyranni.py" """
import os, shutil, subprocess, sys, tempfile

H, C, T = "ghost_of_arcadia.html", "ghost_of_arcadia.css", "translation.json"
J = os.path.abspath("Source/GoA_Ancestries.json")
RT = os.path.abspath("Check Scripts/test_ancestry_reconcile.js")
TT = os.path.abspath("Apply Scripts/test_ancestry_trees.py")
MUTANTS = [
	("sheet untick logged twice", H, '(d.area === "career" || d.area === "ancestry") && eventInfo.sourceType !== "player") return;', 'd.area === "career" && eventInfo.sourceType !== "player") return;'),
	("retired talents never cleared", H, "const retiredHeld = retiredKeys.filter(k => before[`${race}_${k}`] === \"1\");", "const retiredHeld = [];"),
	("unmet prerequisite left ticked", H, "if (held(key) && !prereqMet(key)) {", "if (false) {"),
	("no re-entry guard", H, "if (ancestryReconcilePending.has(race)) return; // the call", "// the call"),
	("refund not written", H, "xp.xp_spent_talent = after;", ""),
	("refund written for any ancestry", H, "if (values.showracials === race) {", "if (true) {"),
	("carried counter tick left at zero", H, "updates[`used_scene_${race}_${key}_uses`] = \"1\";", ""),
	("free pick not credited", H, "parseInt(t.cost, 10) || 0) : 0), -10);", "parseInt(t.cost, 10) || 0) : 0), 0);"),
	("retired used box kept", H, "clears[`used_${c}_${race}_${key}`] = \"0\";\n", "\n"),
	("wrong prerequisite", H, "prerequisite: [ \"echoes_in_the_veil\" ]", "prerequisite: [ \"veilsight\" ]"),
	("strain dropped", H, "name_key: \"talent_lyranni_clarity_amid_chaos-u\",\n\t\t\t\trule_text_key: \"talent_lyranni_clarity_amid_chaos_rules-u\",\n\t\t\t\ttype: { economy: \"free_action\" },\n\t\t\t\tstrain: \"2\",", "name_key: \"talent_lyranni_clarity_amid_chaos-u\",\n\t\t\t\trule_text_key: \"talent_lyranni_clarity_amid_chaos_rules-u\",\n\t\t\t\ttype: { economy: \"free_action\" },\n\t\t\t\tstrain: \"\","),
	("reveal selector missing", C, "~ .sheet-lyranni-peer-review,", "~ .sheet-lyranni-peer-reviews,\n.x[name=\"y\"],"),
	("stale translation", T, "\"talent_lyranni_masterclass-u\": \"Masterclass\"", "\"talent_lyranni_masterclass-u\": \"Master Class\""),
]
bad = 0
for name, f, old, new in MUTANTS:
	d = tempfile.mkdtemp()
	for x in (H, C, T):
		shutil.copy(x, d)
	p = os.path.join(d, f)
	s = open(p, encoding="utf-8", newline="").read().replace("\r\n", "\n")
	if name == "reveal selector missing":
		new, old = "", '.ui-dialog .tab-content .charsheet input[name="attr_show_lyranni_peer_review"][value="1"] ~ .sheet-lyranni-peer-review,\n'
	if s.count(old) < 1:
		print("MUTANT DID NOT APPLY:", name); bad += 1; continue
	open(p, "w", encoding="utf-8", newline="").write(s.replace(old, new, 1))
	a = subprocess.run(["node", RT, os.path.join(d, H)], capture_output=True, text=True).returncode
	b = subprocess.run([sys.executable, "-I", TT, os.path.join(d, H), os.path.join(d, C), os.path.join(d, T), J], capture_output=True, text=True).returncode
	print("caught " if a or b else "MISSED ", name)
	bad += 0 if a or b else 1
	shutil.rmtree(d)
print("%d mutants, %d not caught" % (len(MUTANTS), bad))
sys.exit(1 if bad else 0)
