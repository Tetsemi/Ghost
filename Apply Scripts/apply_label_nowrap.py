#!/usr/bin/env python3
"""apply_label_nowrap.py <in.html> <in.css> <out.html> <out.css>

Stops the attack card's label column from wrapping (2026-12-13). With the Value row held on one line, the auto-width table
gave the label column what was left, and short labels (Bonus/Penalty, Ammo Effect) wrapped. Labels now never wrap, except
the three second-damage labels, which can be long (Max Dam: Second damage, or an element name) and are marked
template_label_wrap so they may wrap instead. Pin-checked; HTML must be CRLF, the CSS is edited as the file is (LF).
"""
import sys
if len(sys.argv) != 5:
    sys.exit(__doc__)
h = open(sys.argv[1], "rb").read().decode("utf-8")
c = open(sys.argv[2], "rb").read().decode("utf-8")
assert h.count("\n") == h.count("\r\n") and "\r\n" in h, "html must be CRLF"
assert "\r\n" not in c, "this script edits an LF stylesheet"

def sub(text, old, new, count, label, nl):
    old, new = old.replace("\n", nl), new.replace("\n", nl)
    n = text.count(old)
    assert n == count, f"pin failed ({label}): found {n}, expected {count}"
    return text.replace(old, new)

# the three second-damage rows of the noimpale attack card; the Strain card's copy is left alone (it wraps fine)
a = '<td class="template_label"><span data-i18n="dam-u">Dam:</span> {{damage2label}}</td>'
b = '<td class="template_label"><span data-i18n="extreme-damage">Max Dam:</span> {{damage2label}}</td>'
assert h.count(a) == 2 and h.count(b) == 2, (h.count(a), h.count(b))   # one in the Strain card, one in the attack card (Max: two)
start = h.index('<rolltemplate class="sheet-rolltemplate-coc-attack-1-noimpale">')
end = h.index("</rolltemplate>", start)
seg = h[start:end]
assert seg.count(a) == 1 and seg.count(b) == 2
seg = seg.replace(a, a.replace('"template_label"', '"template_label template_label_wrap"'))
seg = seg.replace(b, b.replace('"template_label"', '"template_label template_label_wrap"'))
h = h[:start] + seg + h[end:]

anchor = (".sheet-rolltemplate-coc-attack-1-noimpale tr:first-child td.sheet-template_value {\n"
          "\twhite-space: nowrap;\n}\n")
c = sub(c, anchor, anchor +
        "\n/* Labels hold their line so the Value row cannot squeeze Bonus/Penalty or Ammo Effect into two; the second-damage\n"
        "   labels, which can be long, are the only ones allowed to wrap. */\n"
        ".sheet-rolltemplate-coc-attack-1-noimpale td.sheet-template_label {\n\twhite-space: nowrap;\n}\n\n"
        ".sheet-rolltemplate-coc-attack-1-noimpale td.sheet-template_label.sheet-template_label_wrap {\n\twhite-space: normal;\n}\n",
        1, "css anchor", "\n")
open(sys.argv[3], "wb").write(h.encode("utf-8"))
open(sys.argv[4], "wb").write(c.encode("utf-8"))
print("ok")
