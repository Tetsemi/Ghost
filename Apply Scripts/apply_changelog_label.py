#!/usr/bin/env python3
"""changeLogCareerLabel looked up `<career>-u`; the keys are `career_<career>-u` (labelCareer already uses that form), so 23 of 28
careers logged "Translation Error: the key [<career>-u]" on every Change Log write and fell back to careerDataMap name.
Also removes the bare `<career>-u` entries that only existed to satisfy that lookup. `pilot-u` stays (data-i18n on a skill column).
dreamshaper/gravesinger/soulmender referenced their bare key as source.section; nothing reads it for careers, so they move to careers-u
like every other career. usage: python3 -I apply_changelog_label.py <in_dir> <out_dir>   Pin-checked, CRLF-safe."""
import hashlib, os, re, sys
IN, OUT = sys.argv[1:3]; PIN = "f38519da2aafbf52"
os.makedirs(OUT, exist_ok=True)
rd = lambda f: open(os.path.join(IN, f), "r", encoding="utf8", newline="").read()
F = {f: rd(f) for f in ("ghost_of_arcadia.html", "ghost_of_arcadia.css", "translation.json")}
assert hashlib.sha256(F["ghost_of_arcadia.html"].encode()).hexdigest().startswith(PIN), "pin"
h, t = F["ghost_of_arcadia.html"], F["translation.json"]
def sub(text, old, new, label):
    assert text.count(old) == 1, f"{label}: {text.count(old)}"
    return text.replace(old, new)
h = sub(h, "const changeLogCareerLabel = (career) => changeLogLabel(`${career}-u`,", "const changeLogCareerLabel = (career) => changeLogLabel(`career_${career}-u`,", "label fn")
for c in ("dreamshaper", "gravesinger", "soulmender"):
    h = sub(h, f'section: "{c}-u" }}', 'section: "careers-u" }', f"section {c}")
for c in ("dreamshaper", "gravesinger", "soulmender", "bioforged"):
    m = re.findall(r'^\t"' + c + r'-u": "[^"]*",\r\n', t, re.M); assert len(m) == 1, (c, len(m))
    assert f'data-i18n="{c}-u"' not in h and f'"{c}-u"' not in h, f"{c}-u still referenced"
    t = t.replace(m[0], "", 1)
assert 'data-i18n="pilot-u"' in h and '\t"pilot-u"' in t, "pilot-u must stay"
import json; json.loads(t)
for f, x in (("ghost_of_arcadia.html", h), ("translation.json", t)): assert x.count("\r\n") == x.count("\n"); F[f] = x
for f, x in F.items(): open(os.path.join(OUT, f), "w", encoding="utf8", newline="").write(x)
print("ok")
