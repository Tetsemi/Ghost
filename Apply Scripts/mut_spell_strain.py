#!/usr/bin/env python3
"""mut_spell_strain.py <html> <translation.json> — negative-tests Check Scripts/test_spell_strain.js.

Each mutant is ONE edit to a copy of the sheet. The edit must take effect (pattern found the expected number of times,
copy differs); the test runs against the copy with its translation.json beside it and must exit non-zero AND print a
failure line that names the expected check.
"""
import os, subprocess, sys, tempfile, shutil
html_path, tr_path = sys.argv[1], sys.argv[2]
test = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "Check Scripts", "test_spell_strain.js")
H = open(html_path, "rb").read().decode("utf-8")
T = open(tr_path, "rb").read().decode("utf-8")
M = lambda name, expect, old, new, count=1, tr=False: (name, expect, old, new, count, tr)
MUTANTS = [
    M("the cost is never deducted", "C manual targeted: a fixed cost of 2 takes 2 from 10", "if (spent < full) useStrainDiscount(discount);\n\t\t\tsetAttrs(spend.updates);\n", "if (spent < full) useStrainDiscount(discount);\n", 1),
    M("the cost is deducted without flooring", "C manual a cost above what is left floors at 0", "const updates = { strain: Math.max(cur - cost, 0) };", "const updates = { strain: cur - cost };"),
    M("the card is not told the new total", "C manual uncontested: the card is given the new total as a computed value", "const computed = { spellstrain_left: left };", "const computed = {};"),
    M("Exhausted is never applied", "and applies Exhausted in the first empty status slot", "updates[statusKeys[idx]] = exhaustedLabel;", ""),
    M("a cost with no Strain left is refused again", "C manual a cast at 0 Strain is paid from HP", "const note = discount ?", "if (cost.hasCost && cur <= 0) return;\n\t\tconst note = discount ?"),
    M("the off-school penalty is left out of the roll", "K3 the off-school penalty is added", "(pen > 0 ? ` + ${pen}` : \"\")", "\"\""),
    M("a free spell is refused at 0 Strain", "C manual a free spell still casts at 0 Strain", "hasCost = pen > 0 || /[1-9]/.test(text);", "hasCost = true;"),
    M("unreadable text is treated as a cost", "K4 \"see notes\" is unreadable, not a cost", "if (!valid) return { valid: false, hasCost: false, rollExpr: \"0\" };", "if (!valid) return { valid: false, hasCost: true, rollExpr: \"0\" };"),
    M("the unreadable note is dropped", "C manual unreadable text: nothing is deducted and the card says so", " : ` {{strainnote=${tr(\"spell_strain_unreadable-u\")}}}`);", " : \"\");"),
    M("the Strain card cost is read from the wrong field", "C manual uncontested: a fixed cost of 2 takes 2 from 10", "const costKey = kind === \"uncontested\" ? \"diceroll\" : \"strain\";", "const costKey = \"strain\";"),
    M("the preset scope reads the manual Strain attr", "A1 preset.strain (spell_strain_mdr) is declared in the row", "strain: \"spellpreset_strain_mdr\"", "strain: \"spell_strain_mdr\""),
    M("row text is not sanitised", "and a name with braces cannot break a warning card", "String(s == null ? \"\" : s).replace(/[{}\\[\\]|]/g, \" \").trim()", "String(s == null ? \"\" : s).trim()"),
    M("a cast button keeps the roll type", "B1 act_spell-cast-targeted is an action button with no value string", "<button type=\"action\" name=\"act_spell-cast-targeted\"", "<button type=\"roll\" name=\"act_spell-cast-targeted\" value=\"x\"", 1),
    M("a cast button name gets an underscore", "B2 act_spell_cast-targeted has no underscore after act_", "button: \"spell-cast-\"", "button: \"spell_cast-\""),
    M("a handler is registered twice", "B2 one handler on", "registerSpellCastWatchers();\n\n", "registerSpellCastWatchers();\nregisterSpellCastWatchers();\n\n"),
    M("the Strain card loses its Remaining row", "T1 the Strain card prints Remaining Strain", "{{computed::spellstrain_left}} / {{spellstrain_max}}", "{{spellstrain_left}} / {{spellstrain_max}}", 2),
    M("the talents' Remaining Strain row is damaged", "T3 the talents' own Remaining Strain row shows their figure, or the recovered one", "{{remaining_strain}}{{/strain_recovered}} / {{remaining_strain_max}}", "{{remaining_strain}}"),
    M("a translation key is removed", "S1 remaining_strain-u exists", "\t\"remaining_strain-u\": \"Remaining Strain:\",\n", "", 1, True),
    M("keys out of order", "S2 translation.json is strictly alphabetical", "\t\"remaining_strain-u\": \"Remaining Strain:\",\n", "\t\"zz_remaining_strain-u\": \"Remaining Strain:\",\n", 1, True),
]
def css_mutant(name, expect, old, new):
    css = open(os.path.join(os.path.dirname(os.path.abspath(html_path)), "ghost_of_arcadia.css"), "rb").read().decode()
    assert css.count(old) == 1, f"{name}: css pattern found {css.count(old)}"
    mut = css.replace(old, new)
    assert mut != css
    d = tempfile.mkdtemp()
    try:
        open(os.path.join(d, "ghost_of_arcadia.html"), "wb").write(H.encode("utf-8"))
        open(os.path.join(d, "translation.json"), "wb").write(T.encode("utf-8"))
        open(os.path.join(d, "ghost_of_arcadia.css"), "wb").write(mut.encode("utf-8"))
        r = subprocess.run(["node", test, os.path.join(d, "ghost_of_arcadia.html")], capture_output=True, text=True)
        out = r.stdout + r.stderr
        caught = r.returncode != 0 and expect in out
        print(("CAUGHT " if caught else "MISSED ") + name + ("" if caught else f"\n    wanted {expect!r}\n    got: {out.strip()[:300]}"))
        return caught
    finally:
        shutil.rmtree(d, ignore_errors=True)

ok = True
ok = css_mutant("the Val wrapper is positioned again", "P1 and sets no position", "\tflex-basis: 30px;\n\tdisplay: flex;", "\tposition: relative;\n\tflex-basis: 30px;\n\tdisplay: flex;") and ok
ok = css_mutant("the shown cast button is absolutely positioned", "P2 the shown cast button overlays", "\tdisplay: block;\n\twidth: 100%;\n\theight: var(--cs_row_height);", "\tdisplay: block;\n\tposition: absolute;\n\twidth: 100%;\n\theight: var(--cs_row_height);") and ok
for name, expect, old, new, count, is_tr in MUTANTS:
    src = T if is_tr else H
    nl = "\r\n" if "\r\n" in src else "\n"	# the files may be LF (the repository) or CRLF (a working copy)
    o, n_ = old.replace("\n", nl), new.replace("\n", nl)
    n = src.count(o)
    assert n >= 1 and (n == count or name.startswith("the Strain card loses") or name.startswith("a cast button")), f"{name}: pattern found {n}, expected {count}"
    mutated = src.replace(o, n_, 1) if not name.startswith("the Strain card loses") else src.replace(o, n_, 1)
    assert mutated != src, f"{name}: mutation did not change the file"
    d = tempfile.mkdtemp()
    try:
        open(os.path.join(d, "ghost_of_arcadia.html"), "wb").write((H if is_tr else mutated).encode("utf-8"))
        open(os.path.join(d, "translation.json"), "wb").write((mutated if is_tr else T).encode("utf-8"))
        r = subprocess.run(["node", test, os.path.join(d, "ghost_of_arcadia.html")], capture_output=True, text=True)
        out = r.stdout + r.stderr
        caught = r.returncode != 0 and expect in out
        print(("CAUGHT " if caught else "MISSED ") + name + ("" if caught else f"\n    wanted {expect!r}\n    got rc={r.returncode}: {out.strip()[:400]}"))
        ok = ok and caught
    finally:
        shutil.rmtree(d, ignore_errors=True)
sys.exit(0 if ok else 1)
