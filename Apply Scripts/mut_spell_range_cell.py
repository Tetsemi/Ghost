#!/usr/bin/env python3
"""Negative test for Check Scripts/test_spell_range_cell.js: each mutant is ONE edit to the sheet, and the test must fail
on the check named for it (a non-zero exit alone proves nothing: a missing file exits non-zero too).

    python3 mut_spell_range_cell.py <sheet_dir>

<sheet_dir> holds ghost_of_arcadia.html, ghost_of_arcadia.css and translation.json (LF or CRLF). The mutants are built in a
temporary directory with every sidecar copied beside them, and each mutation is asserted to have taken effect (one match,
bytes changed) before the verdict is read.
"""
import os, re, shutil, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
TEST = os.path.join(HERE, "..", "Check Scripts", "test_spell_range_cell.js")
T = "\t"

def read(p):
    with open(p, encoding="utf-8", newline="") as f:
        return f.read()

def write(p, s):
    with open(p, "w", encoding="utf-8", newline="") as f:
        f.write(s)

def sub1(s, old, new):
    n = s.count(old)
    assert n == 1, "pattern matched %d times: %r" % (n, old[:70])
    return s.replace(old, new)

def sub1_re(s, pat, new):
    ms = list(re.finditer(pat, s, re.S))
    assert len(ms) == 1, "regex matched %d times: %r" % (len(ms), pat[:70])
    m = ms[0]
    return s[:m.start()] + new + s[m.end():]

CELL_START = T * 8 + '<div class="sheet-spellblock-row spell-range">'
PREV = '<div class="sheet-skill-tooltip-preview"><span name="attr_spellpreset_range_mdr"></span></div>'
BUB = '<div class="sheet-tooltip-bubble"><span name="attr_spellpreset_range_mdr"></span></div>'
P = ".ui-dialog .tab-content .charsheet .sheet-spellblock-row.spell-range"

def css_rule(sel):
    # the Range rules list the Type, Contested and Duration selectors after it (Todo 91), so the selector may lead a list
    return re.compile(re.escape(sel) + r"(?:,\n[^{]*?)? \{\n(.*?)\n\}\n", re.S)

def css_edit(rule_sel, old, new):
    def f(css):
        m = css_rule(rule_sel).search(css)
        assert m, "no rule " + rule_sel
        body = m.group(1)
        assert body.count(old) == 1, "%r in %s: %d" % (old, rule_sel, body.count(old))
        return css[:m.start(1)] + body.replace(old, new) + css[m.end(1):]
    return f

def html_edit(fn):
    return ("html", fn)

def css_fn(fn):
    return ("css", fn)

MUTANTS = [
    ("M1/M8 the cell goes back to a readonly input", "M8",
     html_edit(lambda h: sub1(h, T * 8 + '<div class="sheet-skill-tooltip has-notes">\n' + T * 9 + PREV + "\n" + T * 9 + BUB + "\n" + T * 8 + "</div>\n",
                              T * 8 + '<input type="text" name="attr_spellpreset_range_mdr" class="sheet-readonly" readonly/>\n'))),
    ("M3 has-notes is dropped, so nothing hovers", "M3",
     html_edit(lambda h: sub1(h, T * 8 + '<div class="sheet-skill-tooltip has-notes">\n' + T * 9 + PREV, T * 8 + '<div class="sheet-skill-tooltip">\n' + T * 9 + PREV))),
    ("M4 the bubble span names another attr", "M4",
     html_edit(lambda h: sub1(h, BUB, '<div class="sheet-tooltip-bubble"><span name="attr_spellpreset_range_mdr_x"></span></div>'))),
    ("M4 the preview span is dropped", "M4",
     html_edit(lambda h: sub1(h, PREV, '<div class="sheet-skill-tooltip-preview"></div>'))),
    ("M6 the bubble gets the skill- prefixed class", "M6",
     html_edit(lambda h: sub1(h, BUB, BUB.replace("sheet-tooltip-bubble", "sheet-skill-tooltip-bubble")))),
    ("M7 an action button is put inside the positioned wrapper", "M7",
     html_edit(lambda h: sub1(h, T * 9 + BUB + "\n", T * 9 + BUB + "\n" + T * 9 + '<button type="action" name="act_x"></button>\n'))),
    ("M9 the manual Range input becomes readonly", "M9",
     html_edit(lambda h: sub1(h, '<input type="text" name="attr_spell_range_mdr" placeholder="Short"', '<input type="text" name="attr_spell_range_mdr" readonly placeholder="Short"'))),
    ("C1 the wrapper clips (overflow: hidden)", "C1",
     css_fn(css_edit(P + " .sheet-skill-tooltip", "min-width: 0;", "min-width: 0;\n\toverflow: hidden;"))),
    ("C1 the wrapper is no longer a flex row", "C1",
     css_fn(css_edit(P + " .sheet-skill-tooltip", "display: flex;", "display: inline-flex;"))),
    ("C2 the preview may not shrink", "C2",
     css_fn(css_edit(P + " .sheet-skill-tooltip-preview", "min-width: 0;", "min-width: 100px;"))),
    ("C3 the ellipsis is dropped", "C3",
     css_fn(css_edit(P + " .sheet-skill-tooltip-preview span", "text-overflow: ellipsis;", "text-overflow: clip;"))),
    ("C3 the preview span wraps", "C3",
     css_fn(css_edit(P + " .sheet-skill-tooltip-preview span", "white-space: nowrap;", "white-space: normal;"))),
    ("C4 the bubble is left-anchored again", "C4",
     css_fn(css_edit(P + " .sheet-tooltip-bubble", "right: 0;", "right: auto;"))),
    ("C4 the bubble keeps the generic 180px minimum", "C4",
     css_fn(css_edit(P + " .sheet-tooltip-bubble", "min-width: 0;", "min-width: 180px;"))),
    ("C4 the arrow-before override is removed", "C4",
     css_fn(lambda c: sub1(c, P + " .sheet-skill-tooltip .sheet-tooltip-bubble::before,\n", ""))),
    ("C5 the bubble rule loses its cell class and so its rank", "C4",
     css_fn(lambda c: sub1(c, P + " .sheet-tooltip-bubble,\n", ".ui-dialog .tab-content .charsheet .sheet-spellblock-row .sheet-tooltip-bubble,\n"))),
    ("C6 the Range rules are moved out of the spell block section", "C6",
     css_fn(lambda c: (lambda m: c[:m.start()] + c[m.end():] + "\n" + m.group(0))(
         re.search(r"/\* === Range, Type, Contested and Duration \(preset rows\).*?\n\}\n(?=\n/\* === Skill Val)", c, re.S)))),
    ("E4 a blank range is written as an empty string", "E4",
     html_edit(lambda h: sub1(h, 'tr(rangeKey) || data.range    || guideText("range") || " ",', 'tr(rangeKey) || data.range    || guideText("range") || "",'))),
    ("E1 a blank range is written as a dash", "E1",
     html_edit(lambda h: sub1(h, 'tr(rangeKey) || data.range    || guideText("range") || " ",', 'tr(rangeKey) || data.range    || "-",'))),
    ("E1 the raw key shows when there is no translation", "E1",
     html_edit(lambda h: sub1(h, 'tr(rangeKey) || data.range    || guideText("range") || " ",', 'data.range    || guideText("range") || " ",'))),
    ("E1 the Guide's wording is not shown for a blank range (Todo 25)", "E1",
     html_edit(lambda h: sub1(h, 'tr(rangeKey) || data.range    || guideText("range") || " ",', 'tr(rangeKey) || data.range    || " ",'))),
    ("M8 the Type cell goes back to a readonly input (Todo 91)", "M8",
     html_edit(lambda h: sub1(h, T * 8 + '<div class="sheet-skill-tooltip has-notes">\n' + T * 9 + PREV.replace("range", "type") + "\n" + T * 9 + BUB.replace("range", "type") + "\n" + T * 8 + "</div>\n",
                              T * 8 + '<input type="text" name="attr_spellpreset_type_mdr" class="sheet-readonly" readonly/>\n'))),
    ("C4 the Duration bubble is anchored right, off the left of the panel (Todo 91)", "C4",
     css_fn(lambda c: sub1(c, ".sheet-spellblock-row.spell-duration .sheet-tooltip-bubble {\n\tleft: 0;\n\tright: auto;\n}", ".sheet-spellblock-row.spell-duration .sheet-tooltip-bubble {\n\tleft: auto;\n\tright: 0;\n}"))),
]


def main():
    if len(sys.argv) < 2:
        print(__doc__)
        return 2
    src = sys.argv[1]
    base = {n: read(os.path.join(src, n)) for n in ("ghost_of_arcadia.html", "ghost_of_arcadia.css", "translation.json")}
    crlf = "\r\n" in base["ghost_of_arcadia.html"]
    norm = {k: v.replace("\r\n", "\n") for k, v in base.items()}

    tmp = tempfile.mkdtemp(prefix="mut_range_")
    try:
        # the unmutated sheet must pass first, or every mutant would "fail" for the wrong reason
        for n, s in norm.items():
            write(os.path.join(tmp, n), s)
        r0 = subprocess.run(["node", TEST, os.path.join(tmp, "ghost_of_arcadia.html"), os.path.join(tmp, "ghost_of_arcadia.css")], capture_output=True, text=True)
        if r0.returncode != 0:
            print("BASELINE FAILS, mutants not run:\n" + r0.stdout + r0.stderr)
            return 1
        caught = 0
        for name, want, (kind, fn) in MUTANTS:
            files = dict(norm)
            key = "ghost_of_arcadia.html" if kind == "html" else "ghost_of_arcadia.css"
            try:
                files[key] = fn(norm[key])
            except AssertionError as e:
                print("MUTANT DID NOT APPLY  %-62s %s" % (name, e))
                return 1
            if files[key] == norm[key]:
                print("MUTANT CHANGED NOTHING  " + name)
                return 1
            d = tempfile.mkdtemp(prefix="m_", dir=tmp)
            for n, s in files.items():
                write(os.path.join(d, n), s)
            r = subprocess.run(["node", TEST, os.path.join(d, "ghost_of_arcadia.html"), os.path.join(d, "ghost_of_arcadia.css")], capture_output=True, text=True)
            out = r.stdout + r.stderr
            ok = r.returncode == 1 and re.search(r"^\s+%s\b" % re.escape(want), out, re.M) is not None
            print("%s  %-62s %s" % ("CAUGHT" if ok else "MISSED", name, "" if ok else "exit %d, wanted %s\n%s" % (r.returncode, want, out[:400])))
            caught += ok
        print("%d of %d mutants caught" % (caught, len(MUTANTS)))
        return 0 if caught == len(MUTANTS) else 1
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    sys.exit(main())
