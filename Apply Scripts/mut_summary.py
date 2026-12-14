#!/usr/bin/env python3
"""Commit 4 mutants. usage: python3 -I tools/mut_summary.py <build dir>
Each removes one piece of the wiring; test_summary_on_open.js must fail and name the expected check."""
import os, shutil, subprocess, sys, tempfile
B = sys.argv[1]; W = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
H0 = open(f"{B}/ghost_of_arcadia.html", encoding="utf8", newline="").read()
def drop(txt, old, new=""):
    assert txt.count(old) == 1, old; return txt.replace(old, new)
MUT = [
 ("career recompute removed from afterAllSets", "\t\tif (careerTalentSummaryRecalc) careerTalentSummaryRecalc();", "\t\t", "S5a"),
 ("racial recompute removed from afterAllSets", "\t\tif (talentSummaryRecalc) talentSummaryRecalc();", "\t\t", "S5b"),
 ("career handler no longer registered for talent changes", '  on(allChangeEvents.join(" "), careerTalentSummaryRecalc);', "", "S6a"),
 ("racial handler no longer registered for talent changes", '  on(allChangeEvents.join(" "), talentSummaryRecalc);', "", "S6b"),
 ("career handler registered twice", '  on(allChangeEvents.join(" "), careerTalentSummaryRecalc);', '  on(allChangeEvents.join(" "), careerTalentSummaryRecalc);\r\n  on(allChangeEvents.join(" "), careerTalentSummaryRecalc);', "S4c"),
]
bad = 0
for name, old, new, want in MUT:
    d = tempfile.mkdtemp()
    for f in os.listdir(B): shutil.copy(f"{B}/{f}", d)
    open(f"{d}/ghost_of_arcadia.html", "w", encoding="utf8", newline="").write(drop(H0, old, new))
    r = subprocess.run(["node", f"{W}/CS/test_summary_on_open.js", f"{d}/ghost_of_arcadia.html"], capture_output=True, text=True)
    out = r.stdout + r.stderr; ok = r.returncode != 0 and want in out
    print(("caught " if ok else "MISSED "), name, "" if ok else f"(rc={r.returncode}, wanted {want})"); bad += not ok
print("ALL CAUGHT" if not bad else f"{bad} MISSED"); sys.exit(1 if bad else 0)
