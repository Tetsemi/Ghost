#!/usr/bin/env python3
"""Negative test for Check Scripts/test_input_validity.js, and for the counter markup it was written for: each mutant is ONE
edit to the sheet and the named check must report it (a non-zero exit alone proves nothing: a missing file exits non-zero too).

    python3 mut_input_validity.py <sheet_dir>

<sheet_dir> holds ghost_of_arcadia.html (LF or CRLF); the other sidecars the checkers read are copied beside it. Each mutation
is asserted to have taken effect (exactly one match, bytes changed) before the verdict is read.
"""
import os, re, shutil, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
CHECKS = os.path.join(HERE, "..", "Check Scripts")
VALID = os.path.join(CHECKS, "test_input_validity.js")
USAGE = os.path.join(CHECKS, "test_usage_tracking.js")

def read(p):
    with open(p, encoding="utf-8", newline="") as f:
        return f.read()

def write(p, s):
    with open(p, "w", encoding="utf-8", newline="") as f:
        f.write(s)

def sub1(s, old, new):
    n = s.count(old)
    assert n == 1, "pattern matched %d times: %r" % (n, old[:80])
    return s.replace(old, new)

CNT = 'name="attr_used_scene_gravesinger_animate_corpse_uses" class="sheet-tracker-counter" value="0" min="0" step="1"/>'
POOL = 'class="sheet-tracker-counter sheet-tracker-pool" value="0" min="0" step="1"/>'

# (label, expected check id, runner, edit)
MUTANTS = [
    ("a counter goes back to value 0 min 1", "V1", "valid", lambda h: sub1(h, CNT, CNT.replace('min="0"', 'min="1"'))),
    ("a default above its max", "V1", "valid", lambda h: sub1(h, POOL, POOL.replace('min="0"', 'min="0" max="-1"'))),
    ("a default off its step grid", "V2", "valid", lambda h: sub1(h, CNT, CNT.replace('value="0" min="0" step="1"', 'value="1" min="0" step="2"'))),
    ("a non-numeric default", "V3", "valid", lambda h: sub1(h, CNT, CNT.replace('value="0"', 'value="abc"'))),
    ("a required input", "V4", "valid", lambda h: sub1(h, '<input type="text" name="attr_spell_range_mdr"', '<input type="text" required name="attr_spell_range_mdr"')),
    ("a pattern on an input", "V4", "valid", lambda h: sub1(h, '<input type="text" name="attr_spell_range_mdr"', '<input type="text" pattern="[a-z]+" name="attr_spell_range_mdr"')),
    ("a counter goes back to min 1 (counter test)", "L7c", "usage", lambda h: sub1(h, CNT, CNT.replace('min="0"', 'min="1"'))),
    ("a counter loses its default value (counter test)", "L7c", "usage", lambda h: sub1(h, CNT, CNT.replace(' value="0"', ""))),
]


def run(kind, d):
    html = os.path.join(d, "ghost_of_arcadia.html")
    if kind == "valid":
        return subprocess.run(["node", VALID, html], capture_output=True, text=True)
    return subprocess.run(["node", USAGE, html, os.path.join(d, "ghost_of_arcadia.css")], capture_output=True, text=True)


def main():
    if len(sys.argv) < 2:
        print(__doc__)
        return 2
    src = sys.argv[1]
    files = {n: read(os.path.join(src, n)).replace("\r\n", "\n") for n in ("ghost_of_arcadia.html", "ghost_of_arcadia.css", "translation.json")}
    tmp = tempfile.mkdtemp(prefix="mut_input_")
    try:
        base = os.path.join(tmp, "base")
        os.mkdir(base)
        for n, s in files.items():
            write(os.path.join(base, n), s)
        for kind in ("valid", "usage"):
            r0 = run(kind, base)
            if r0.returncode != 0:
                print("BASELINE FAILS for %s, mutants not run:\n%s%s" % (kind, r0.stdout, r0.stderr))
                return 1
        caught = 0
        for i, (name, want, kind, fn) in enumerate(MUTANTS):
            try:
                mutated = fn(files["ghost_of_arcadia.html"])
            except AssertionError as e:
                print("MUTANT DID NOT APPLY  %s: %s" % (name, e))
                return 1
            if mutated == files["ghost_of_arcadia.html"]:
                print("MUTANT CHANGED NOTHING  " + name)
                return 1
            d = os.path.join(tmp, "m%d" % i)
            os.mkdir(d)
            for n, s in files.items():
                write(os.path.join(d, n), mutated if n == "ghost_of_arcadia.html" else s)
            r = run(kind, d)
            out = r.stdout + r.stderr
            ok = r.returncode == 1 and re.search(r"^\s+%s\b" % re.escape(want), out, re.M) is not None
            print("%s  %-52s %s" % ("CAUGHT" if ok else "MISSED", name, "" if ok else "exit %d, wanted %s\n%s" % (r.returncode, want, out[:400])))
            caught += ok
        print("%d of %d mutants caught" % (caught, len(MUTANTS)))
        return 0 if caught == len(MUTANTS) else 1
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    sys.exit(main())
