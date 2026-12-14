#!/usr/bin/env python3
"""Remove the empty Brawler and Tactician career stubs from every layer.
Usage: python3 -I apply_remove_brawler_tactician.py <in_dir> <out_dir>
Pin-checked against the Vanguard build; byte-level, CRLF-safe."""
import sys, os, hashlib
PINS = {"ghost_of_arcadia.html": "b22df29cb9376b3a", "ghost_of_arcadia.css": "cecb6acd283c52c2", "translation.json": "1e30a96dbb36492f"}
CAREERS = ("brawler", "tactician")
NAME = {"brawler": "Brawler", "tactician": "Tactician"}
indir, outdir = sys.argv[1], sys.argv[2]
def load(n):
    b = open(os.path.join(indir, n), "rb").read()
    assert hashlib.sha256(b).hexdigest().startswith(PINS[n]), "pin mismatch: " + n
    assert b.count(b"\n") == b.count(b"\r\n"), "bare LF in " + n
    return b.split(b"\r\n")
def dele(lines, lo, hi):
    del lines[lo:hi + 1]
def find_exact(lines, text, start=0):
    hits = [i for i in range(start, len(lines)) if lines[i].strip() == text.encode()]
    assert len(hits) == 1, (text, len(hits))
    return hits[0]
html = load("ghost_of_arcadia.html")
# 1. DataMap entries (bottom-up not needed: located by content each time)
for c in CAREERS:
    s = find_exact(html, c + ": {")
    e = next(i for i in range(s, s + 40) if html[i] == b"\t},")
    blk = b"\n".join(html[s:e + 1])
    assert b"talents: {}" in blk and b"primary_skills: {}" in blk and e - s == 18, (c, e - s)
    dele(html, s, e)
# 2. Tab panels
nxt = {"brawler": "<!-- Combat Engineer -->", "tactician": "<!-- Vanguard -->"}
for c in CAREERS:
    s = find_exact(html, "<!-- %s -->" % NAME[c])
    e = find_exact(html, nxt[c]) - 1
    assert html[e].strip() == b"", "expected blank line before next panel"
    blk = b"\n".join(html[s:e + 1])
    assert blk.count(b"sheet-tab-" + c.encode()) == 1
    assert blk.count(b"<div") == blk.count(b"</div>"), (c, blk.count(b"<div"), blk.count(b"</div>"))
    assert b"talents-ignore" not in blk
    dele(html, s, e)
# 3. Pickers (2 options each) and tab buttons (1 each): single lines
removed = 0
for c in CAREERS:
    for pat in ('<option value="%s" data-i18n="career_%s-u">%s</option>' % (c, c, NAME[c]),
                '<button type="action" name="act_%s" data-i18n="career_%s-u">%s</button>' % (c, c, NAME[c])):
        idx = [i for i, l in enumerate(html) if l.strip() == pat.encode()]
        assert len(idx) == (2 if pat.startswith("<option") else 1), (pat, len(idx))
        for i in reversed(idx):
            del html[i]; removed += 1
assert removed == 6
left = [l for l in html if b"brawler" in l.lower() or b"tactician" in l.lower()]
assert not left, left[:3]
css = load("ghost_of_arcadia.css")
hit = [i for i, l in enumerate(css) if b"brawler" in l.lower() or b"tactician" in l.lower()]
assert len(hit) == 36, len(hit)
for i in hit:
    assert css[i].rstrip().endswith(b","), css[i]
for i in reversed(hit):
    del css[i]
tr = load("translation.json")
for c in CAREERS:
    k = b'"career_%s-u"' % c.encode()
    idx = [i for i, l in enumerate(tr) if l.lstrip().startswith(k)]
    assert len(idx) == 1 and tr[idx[0]].rstrip().endswith(b","), (c, idx)
    del tr[idx[0]]
os.makedirs(outdir, exist_ok=True)
for n, L in (("ghost_of_arcadia.html", html), ("ghost_of_arcadia.css", css), ("translation.json", tr)):
    out = b"\r\n".join(L)
    assert out.count(b"\n") == out.count(b"\r\n")
    open(os.path.join(outdir, n), "wb").write(out)
print("ok")
