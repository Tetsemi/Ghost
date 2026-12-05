#!/usr/bin/env python3
"""A migrated career must equal GoA_Talent_Trees.json under the generator's mapping.
usage: python3 -I test_career_trees.py <html> <translation.json> <trees.json> <gen_career_trees.py> <dump_cdm.js>
MIGRATED lists the careers already moved to the 2026-11-01 trees; add a career here in the commit that migrates it."""
import json, re, subprocess, sys, tempfile, os
html, trj, trees, gen, dump = sys.argv[1:6]
MIGRATED = ["combat_medic"]
fails = []
def check(name, ok, detail=""):
    print(("ok   " if ok else "FAIL ") + name + ("" if ok else f"  {detail}"))
    if not ok: fails.append(name)
tmp = tempfile.mkdtemp()
cdm = os.path.join(tmp, "cdm.json"); mp = os.path.join(tmp, "mapped.json")
subprocess.run(["node", dump, html, cdm], check=True, capture_output=True)
subprocess.run([sys.executable, "-I", gen, trees, cdm, mp], check=True, capture_output=True)
sheet = json.load(open(cdm, encoding="utf8")); mapped = json.load(open(mp, encoding="utf8"))
tr = json.load(open(trj, encoding="utf8"))
raw = {}
for c in json.load(open(trees, encoding="utf8"))["careers"]:
    raw[c["name"]] = {x["id"].split(".")[-1]: x for t in c["tiers"] for x in t["talents"]}
def canon(p): return tuple(sorted([p] if isinstance(p, str) and p else ([] if not p else p)))
for ck in MIGRATED:
    st, mt = sheet[ck]["talents"], mapped[ck]["talents"]
    check(f"{ck}: same talent keys", set(st) == set(mt), f"sheet-only {sorted(set(st)-set(mt))} file-only {sorted(set(mt)-set(st))}")
    check(f"{ck}: source is 3.x", sheet[ck]["source"]["version"].startswith("3."), sheet[ck]["source"])
    rawc = raw[sheet[ck]["name"]]
    for k, m in mt.items():
        s = st.get(k)
        if not s: continue
        for f, a, b in [("tier", m["tier"], s["tier"]), ("cost", m["cost"], s["cost"]), ("capstone", m["capstone"], s["capstone"]),
                        ("economy", m["economy"], s["type"]["economy"]), ("strain", m["strain"], s["strain"]), ("usage_limit", m["usage_limit"], s["usage_limit"]),
                        ("usage_tracker", m.get("usage_tracker"), s.get("usage_tracker")), ("usage_group", m.get("usage_group"), s.get("usage_group")),
                        ("prerequisite", canon(m.get("prerequisite")), canon(s.get("prerequisite"))),
                        ("prerequisiteAll", canon(m.get("prerequisiteAll")), canon(s.get("prerequisiteAll")))]:
            check(f"{ck}.{k}: {f}", a == b, f"file {a!r} sheet {b!r}")
        txt = tr[s["rule_text_key"]]; x = rawc[k]
        check(f"{ck}.{k}: rules text carries the file's description", txt.endswith(" — " + x["description"]))
        check(f"{ck}.{k}: rules text carries the file's activation, cost and usage",
              txt.startswith("Type: " + x["activation"]) and f" • Cost: {'—' if x['cost']=='None' else x['cost']} • Usage: {x['usage']} — " in txt)
print(f"\nFAIL — {len(fails)} failure(s)" if fails else f"\nPASS — {len(MIGRATED)} migrated career(s) match the trees file")
sys.exit(1 if fails else 0)
