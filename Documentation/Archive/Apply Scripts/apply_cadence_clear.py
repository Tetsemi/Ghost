#!/usr/bin/env python3
"""A talent the reconciler removes may carry a usage box under a cadence it no longer has (Mindbender's Puppet String
moved session -> scene). Clear both cadence boxes for a removed LIVE talent; a retired talent keeps its recorded limit.
usage: python3 -I apply_cadence_clear.py <in_dir> <out_dir>   Pin-checked, CRLF-safe."""
import hashlib, os, sys
IN, OUT = sys.argv[1:3]; PIN = "412ee34844cd6cb8"
os.makedirs(OUT, exist_ok=True)
rd = lambda f: open(os.path.join(IN, f), "r", encoding="utf8", newline="").read()
files = {f: rd(f) for f in ("ghost_of_arcadia.html", "ghost_of_arcadia.css", "translation.json")}
assert hashlib.sha256(files["ghost_of_arcadia.html"].encode()).hexdigest().startswith(PIN), "pin"
h = files["ghost_of_arcadia.html"]
old = ('\t\t\t\t["session", "scene"].forEach(c => {\r\n\t\t\t\t\tif (!hasLimit(lim, c)) return;\r\n'
       '\t\t\t\t\tclears[`used_${c}_${career}_${key}`] = "0";')
new = ('\t\t\t\t// A live talent may have changed cadence since it was ticked (Puppet String: session -> scene), and the old\r\n'
       '\t\t\t\t// box is not recorded anywhere, so clear both. A retired talent keeps its recorded limit.\r\n'
       '\t\t\t\t["session", "scene"].forEach(c => {\r\n\t\t\t\t\tif (!careerTalents[key] && !hasLimit(lim, c)) return;\r\n'
       '\t\t\t\t\tclears[`used_${c}_${career}_${key}`] = "0";')
assert h.count(old) == 1, h.count(old)
h = h.replace(old, new); assert h.count("\r\n") == h.count("\n")
files["ghost_of_arcadia.html"] = h
for f, t in files.items(): open(os.path.join(OUT, f), "w", encoding="utf8", newline="").write(t)
print("ok")
