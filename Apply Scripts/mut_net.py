#!/usr/bin/env python3
"""Mutants for the career net-XP Change Log row. usage: NODE_PATH=... mut_net.py <build dir>  (writes to /tmp/mut_net)"""
import shutil, subprocess, os, sys
src = sys.argv[1]
M = {
 "net_dropped": ("if (net) logRows.push(net);", "/*x*/"),
 "no_base_minus5": ("const after = isPrimary ? kept - 5 : kept;", "const after = kept;"),
 "secondary_as_primary": ("const isPrimary = (xv.primary_career || \"\").trim() === career;", "const isPrimary = true;"),
 "equal_not_skipped": ("|| isNaN(before) || before === after) return", "|| isNaN(before)) return"),
 "nan_not_skipped": ("|| isNaN(before) || before === after) return", "|| before === after) return"),
 "wrong_sign": ("${delta > 0 ? \"+\" : \"\"}${delta}", "${-delta}"),
 "uses_total_attr": ("xv.primary_career_xp_spent : (rowId", "xv.primary_career_xp_total : (rowId"),
}
b = open(f"{src}/ghost_of_arcadia.html", "rb").read()
def run(d):
    r = subprocess.run(["node", "CS/test_career_reconcile.js", f"{d}/ghost_of_arcadia.html", f"{d}/ghost_of_arcadia.css"], capture_output=True, text=True)
    return r.returncode, [l.strip()[:80] for l in (r.stdout + r.stderr).splitlines() if l.strip().startswith("- ")][:2]
for n, (o, w) in M.items():
    o = o.encode(); w = w.encode(); assert b.count(o) == 1, (n, b.count(o))
    d = f"/tmp/mut_net/{n}"; os.makedirs(d, exist_ok=True)
    for f in ("ghost_of_arcadia.css", "translation.json"): shutil.copy(f"{src}/{f}", d)
    open(f"{d}/ghost_of_arcadia.html", "wb").write(b.replace(o, w))
    rc, msg = run(d); print(n, "CAUGHT" if rc else "SURVIVED", msg)
d = "/tmp/mut_net/key_missing"; os.makedirs(d, exist_ok=True)
for f in ("ghost_of_arcadia.css", "ghost_of_arcadia.html"): shutil.copy(f"{src}/{f}", d)
t = open(f"{src}/translation.json", "rb").read(); k = b'\t"changelog_detail_net_xp-u": "Career talent XP",\r\n'; assert t.count(k) == 1
open(f"{d}/translation.json", "wb").write(t.replace(k, b""))
rc, msg = run(d); print("key_missing", "CAUGHT" if rc else "SURVIVED", msg)
