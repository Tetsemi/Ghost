#!/usr/bin/env python3
"""Dry run: compare gen_career_trees output with the live careerDataMap. Usage: dryrun <mapped.json> <careerDataMap.json>"""
import json, sys, collections
mp = json.load(open(sys.argv[1], encoding="utf8")); sh = json.load(open(sys.argv[2], encoding="utf8"))
diff = collections.defaultdict(list); n = collections.Counter()
def norm_pre(t):
    p = t.get("prerequisite", ""); a = t.get("prerequisiteAll"); y = t.get("prerequisiteAny")
    return (json.dumps(p, sort_keys=True), json.dumps(a), json.dumps(y))
for ck, c in mp.items():
    st = sh[ck]["talents"]
    for k, t in c["talents"].items():
        k0 = t.get("renamed_from", k)
        if k0 not in st: continue
        s = st[k0]; n["kept"] += 1; n["renamed"] += 1 if "renamed_from" in t else 0
        pairs = [("tier", t["tier"], s["tier"]), ("cost", t["cost"], s["cost"]), ("capstone", t["capstone"], s["capstone"]),
                 ("economy", t["economy"], s["type"]["economy"]), ("strain", t["strain"], s["strain"]),
                 ("usage_limit", t["usage_limit"], s["usage_limit"])]
        for f, a, b in pairs:
            if a != b: diff[f].append((ck, k, a, b))
        # prerequisites: compare the new one (sans redundant tier count) to the sheet's
        def canon(d):
            p = d.get("prerequisite", ""); p = [p] if isinstance(p, str) and p else ([] if p == "" else list(p))
            return (tuple(sorted(p)), tuple(sorted(d.get("prerequisiteAll") or [])))
        tp, sp = canon(t), canon(s)
        if tp != sp: diff["prerequisite"].append((ck, k, t.get("prerequisite", ""), t.get("prerequisiteAll"), "sheet:", s.get("prerequisite", ""), s.get("prerequisiteAny")))
print(dict(n))
for f, v in diff.items():
    print(f"\n== {f}: {len(v)} differ")
    for r in v[:12]: print("  ", r)
