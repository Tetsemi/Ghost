#!/usr/bin/env python3
"""Negative test for test_spell_roll_note.js: each mutant is ONE edit to the fixed sheet, and the test must fail on it.

Usage: python3 mut_spell_roll_note.py <dir holding ghost_of_arcadia.html, translation.json and Check Scripts/>
Asserts that every mutation took effect (the pattern was found exactly once) and that the failure names an expected check,
because a non-zero exit alone also happens on a missing file."""
import os, re, shutil, subprocess, sys, tempfile

root = sys.argv[1] if len(sys.argv) > 1 else "."
html = open(os.path.join(root, "ghost_of_arcadia.html"), newline="").read()
trans = open(os.path.join(root, "translation.json"), newline="").read()
TEST = os.path.join(root, "Check Scripts", "test_spell_roll_note.js")

H = [  # (name, html pattern, replacement, expected check prefix)
 ("hidden input removed", '\t\t\t\t\t\t\t<input type="hidden" name="attr_spellpreset_roll_note_mdr" value=""/>\n', "", "M1"),
 ("hidden input duplicated", '\t\t\t\t\t\t\t<input type="hidden" name="attr_spellpreset_roll_note_mdr" value=""/>\n', '\t\t\t\t\t\t\t<input type="hidden" name="attr_spellpreset_roll_note_mdr" value=""/>\n\t\t\t\t\t\t\t<input type="hidden" name="attr_spellpreset_roll_note_mdr" value=""/>\n', "M1"),
 ("base no longer writes the note", '\t\tspellpreset_roll_note_mdr:    data.roll_note_key ? (tr(data.roll_note_key) || "") : "",\n', "", "B1"),
 ("base writes a space for no note", '(tr(data.roll_note_key) || "") : "",', '(tr(data.roll_note_key) || "") : " ",', "B2"),
 ("base drops an unresolved key", '(tr(data.roll_note_key) || "") : "",', '(tr(data.roll_note_key) !== data.roll_note_key ? tr(data.roll_note_key) : "") : "",', "B4"),
 ("data key removed from Pressure Vault", '\t\t\troll_note_key: "spell_alt_pressure_vault_roll_note-u",\n', "", "D1"),
 ("preset scope loses its note attr", 'note: "spellpreset_roll_note_mdr", noteLabel:', 'noteLabel:', "C1"),
 ("preset scope loses its note label attr", ', noteLabel: "spellpreset_roll_note_label_mdr",', ',', "C1"),
 ("Pressure Vault loses its note label", '\t\t\troll_note_label_key: "spell_alt_pressure_vault_roll_note_label-u",\n', "", "D2"),
 ("manual scope gains a note attr", '\t\tlabel2: (p, opts) => "^{spell_damage2-u}" + (opts && opts.type2 ? ` (${opts.type2})` : ""),\n', '\t\tlabel2: (p, opts) => "^{spell_damage2-u}" + (opts && opts.type2 ? ` (${opts.type2})` : ""),\n\t\tnote: "spellpreset_roll_note_mdr",\n', "C2"),
 ("uncontested string drops the note", '${dmg} ${dmg2} ${dmg2Label}${note}${extras}`;', '${dmg} ${dmg2} ${dmg2Label}${extras}`;', "C1"),
 ("attack string drops the note", '{{strain=[[${cost.rollExpr}]]}}${note}${extras}`;', '{{strain=[[${cost.rollExpr}]]}}${extras}`;', "C1"),
 ("note moved after the Strain-left fields", '{{strain=[[${cost.rollExpr}]]}}${note}${extras}`;', '{{strain=[[${cost.rollExpr}]]}}${extras}${note}`;', "C3"),
 ("Strain card stops printing the note", None, None, "M2"),
 ("attack card stops printing the note", None, None, "M2"),
 ("block left unbalanced", None, None, "M2"),
 ("the attack card's note goes back to one full-width cell (Todo 170)", '\t\t\t\t<td class="template_label">{{spellnotelabel}}</td>\n\t\t\t\t<td class="template_value">{{spellnote}}</td>\n\t\t\t</tr>\n\t\t{{/spellnote}}\n\t\t{{#resistedby}}\n\t\t\t<tr>\n\t\t\t\t<td class="template_label" data-i18n="spell_resisted_by-u">Resisted by:</td>\n\t\t\t\t<td class="template_value">{{resistedby}}</td>\n\t\t\t</tr>\n\t\t{{/resistedby}}\n\t\t{{#strainnote}}\n\t\t\t<tr>\n\t\t\t\t<td class="template_label" colspan="2">{{strainnote}}</td>\n\t\t\t</tr>\n\t\t{{/strainnote}}\n\n\t\t<!-- Crippled (Todo 184)', '\t\t\t\t<td class="template_label" colspan="2">{{spellnote}}</td>\n\t\t\t</tr>\n\t\t{{/spellnote}}\n\t\t{{#resistedby}}\n\t\t\t<tr>\n\t\t\t\t<td class="template_label" data-i18n="spell_resisted_by-u">Resisted by:</td>\n\t\t\t\t<td class="template_value">{{resistedby}}</td>\n\t\t\t</tr>\n\t\t{{/resistedby}}\n\t\t{{#strainnote}}\n\t\t\t<tr>\n\t\t\t\t<td class="template_label" colspan="2">{{strainnote}}</td>\n\t\t\t</tr>\n\t\t{{/strainnote}}\n\n\t\t<!-- Crippled (Todo 184)', "M2"),
]
T = [  # translation mutants
 ("note text carries a brace", '"Contested if hostile."', '"{Contested} if hostile."', "T1"),
 ("note text emptied", '"Contested if hostile."', '""', "T1"),
]

def run(h, t, label, expect):
    d = tempfile.mkdtemp()
    os.makedirs(os.path.join(d, "Check Scripts"))
    open(os.path.join(d, "ghost_of_arcadia.html"), "w", newline="").write(h)
    open(os.path.join(d, "translation.json"), "w", newline="").write(t)
    shutil.copy(TEST, os.path.join(d, "Check Scripts", "test_spell_roll_note.js"))
    r = subprocess.run(["node", os.path.join(d, "Check Scripts", "test_spell_roll_note.js"), os.path.join(d, "ghost_of_arcadia.html")], capture_output=True, text=True)
    shutil.rmtree(d)
    out = r.stdout + r.stderr
    ok = r.returncode != 0 and re.search(r"^\s+" + re.escape(expect), out, re.M) is not None
    print(("CAUGHT " if ok else "MISSED ") + label + ("" if ok else "\n" + out[:600]))
    return ok

def tmpl(body_marker):
    # remove the spellnote block from the template whose rolltemplate class contains body_marker
    m = re.search(r'<rolltemplate class="sheet-rolltemplate-%s">.*?</rolltemplate>' % re.escape(body_marker), html, re.S)
    return m

results = []
for name, pat, rep, exp in H:
    if pat is None:
        blk = re.compile(r"\t\t\{\{#spellnote\}\}\n.*?\{\{/spellnote\}\}\n", re.S)
        if name.startswith("Strain card"):
            m = tmpl("coc-dice-roll"); seg = m.group(0); assert blk.search(seg); new = html.replace(seg, blk.sub("", seg, 1))
        elif name.startswith("attack card"):
            m = tmpl("coc-attack-1-noimpale"); seg = m.group(0); assert blk.search(seg); new = html.replace(seg, blk.sub("", seg, 1))
        else:
            m = tmpl("coc-dice-roll"); seg = m.group(0); assert "{{/spellnote}}" in seg; new = html.replace(seg, seg.replace("\t\t{{/spellnote}}\n", "", 1))
        assert new != html, name
    else:
        assert html.count(pat) == 1, (name, html.count(pat))
        new = html.replace(pat, rep)
    results.append(run(new, trans, name, exp))
for name, pat, rep, exp in T:
    assert trans.count(pat) == 1, (name, trans.count(pat))
    results.append(run(html, trans.replace(pat, rep), name, exp))

# other spell given a note, and a misordered translation key: two more one-edit mutants
m = re.search(r'(\n\t\tpressure_vault: \{)', html); assert m
other = re.search(r'\n\t\t(adamant_stance|\w+): \{\n\t\t\tac: \d+,\n\t\t\tcast: "[a-z_]+",\n\t\t\tclose_cast: (?:true|false),\n(?:\t\t\t[^\n]*\n)*?\t\t\tresistance: "[^"]*",\n', html)
assert other
seg = other.group(0); new = html.replace(seg, seg + '\t\t\troll_note_key: "spell_alt_pressure_vault_roll_note-u",\n', 1)
assert new != html
results.append(run(new, trans, "a second spell is given a note", "D1"))
line = '\t"spell_alt_pressure_vault_roll_note-u": "Contested if hostile.",\n'
assert trans.count(line) == 1
moved = trans.replace(line, "") + ""
k = moved.rindex('\n\t"') if False else None
end = moved.rindex('\n}')
moved = moved[:end].rstrip("\n") + ",\n" + line.rstrip(",\n") + "\n" + moved[end + 1:]
results.append(run(html, moved, "translation key out of alphabetical order", "T2"))

print("%d of %d mutants caught" % (sum(results), len(results)))
sys.exit(0 if all(results) else 1)
