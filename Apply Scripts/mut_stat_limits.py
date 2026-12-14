#!/usr/bin/env python3
"""Negative test for the attribute limits. Usage: python3 "Apply Scripts/mut_stat_limits.py" [dir] (default: repository root).
Each mutant changes one thing in a temporary copy of the sheet; one of the two stat tests must fail on it."""
import os, shutil, subprocess, sys, tempfile

W = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), ".."))
raw = open(f"{W}/ghost_of_arcadia.html", encoding="utf-8", newline="").read()
MUTS = {
    "creation_cap_wrong":     ("creation: 80, advancement: 90", "creation: 90, advancement: 90"),
    "advancement_cap_wrong":  ("creation: 80, advancement: 90", "creation: 80, advancement: 80"),
    "lock_ignored":           ("? attributeCeilings.creation : attributeCeilings.advancement", "? attributeCeilings.creation : attributeCeilings.creation"),
    "augment_counted":        ('parsed - augment > ceiling', 'parsed > ceiling'),
    "augment_on_every_stat":  ('stat === "str" ? (parseInt(values.ct_str_bonus_total', 'true ? (parseInt(values.ct_str_bonus_total'),
    "open_refresh_removed":   ("\t\trefreshStatLimits();\t", "\t\t\t"),
    "open_writes_scores":     ('.filter(k => k.endsWith("_css"))', '.filter(k => true)'),
    "per_ancestry_max_back":  ("str: { base: 15 }, dex", "str: { base: 15, max: 75 }, dex"),
    "handler_drops_flags":    ("Object.assign(update, statLimitUpdates(values));", ""),
}
ok = True
for name, (a, b) in MUTS.items():
    assert raw.count(a) >= 1, (name, "anchor not found")
    with tempfile.TemporaryDirectory() as d:
        mutated = raw.replace(a, b, 1)
        assert mutated != raw, (name, "mutation took no effect")
        open(f"{d}/ghost_of_arcadia.html", "w", encoding="utf-8", newline="").write(mutated)
        for f in ("ghost_of_arcadia.css", "translation.json"):
            shutil.copy(f"{W}/{f}", d)
        caught = False
        for test, extra in (("test_ancestry_minimums.js", []), ("test_stat_minimums.js", [f"{d}/ghost_of_arcadia.css"])):
            r = subprocess.run(["node", f"{W}/Check Scripts/{test}", f"{d}/ghost_of_arcadia.html", *extra], capture_output=True, text=True)
            caught |= r.returncode == 1 and "FAIL" in r.stdout
        print(("caught  " if caught else "MISSED  ") + name)
        ok &= caught
sys.exit(0 if ok else 1)
