#!/usr/bin/env python3
"""mut_second_damage.py <html> <translation.json> — negative-tests Check Scripts/test_second_damage.js.

Each mutant is ONE edit to a copy of the sheet. The script asserts the edit took effect (the pattern was found exactly
the expected number of times and the copy differs), runs the test against the copy with its translation.json beside it,
and requires a non-zero exit AND a failure line that names the expected check. A non-zero exit alone proves nothing
(a missing file also exits non-zero).
"""
import os, shutil, subprocess, sys, tempfile

html_path, tr_path = sys.argv[1], sys.argv[2]
here = os.path.dirname(os.path.abspath(__file__))
test = os.path.join(here, "..", "Check Scripts", "test_second_damage.js")
H = open(html_path, "rb").read().decode("utf-8")
T = open(tr_path, "rb").read().decode("utf-8")

def mut(name, expect, old, new, count=1, tr=False):
    return (name, expect, old, new, count, tr)

MUTANTS = [
    mut("preset targeted button loses its label field", "M2 roll_spellpreset_targeted carries {{damage2label=…}}",
        "{{damage2label=@{spellpreset_damage2_label_mdr}}} {{strain=[[0 + @{spellpreset_strain_mdr} + @{spellpreset_strain_penalty_mdr}]]}}\"></button>\n\t\t\t\t\t\t\t\t\t<!--",
        "{{strain=[[0 + @{spellpreset_strain_mdr} + @{spellpreset_strain_penalty_mdr}]]}}\"></button>\n\t\t\t\t\t\t\t\t\t<!--", count=0),
    mut("manual button reads the wrong attr", "M2 roll_spell_mdr_attack_targeted rolls 0 plus the attr",
        "{{damage2=[[0 + @{spell_damage2_mdr}]]}}", "{{damage2=[[0 + @{spell_damage3_mdr}]]}}", count=3),
    mut("staleness comparison includes the derived dice attrs", "R1 an old row with no damage2 attrs is not stale",
        "\t\t&& !/^spellpreset_damage2_(numdice|dicesize|bonus)_mdr$/.test(k));", "\t\t);"),
    mut("manual watcher writes the first damage's attrs", "W2 2d6+2 parses to the damage2 attrs",
        'updates[k.replace(/_damage_/, "_damage2_")] = parsed[k];', "updates[k] = parsed[k];"),
    mut("template wrapper is never closed", "M3 one 'not 0' wrapper, opened and closed",
        "{{/rollBetween() roll1 2 extreme}}\n\t\t{{/^rollTotal() damage2 0}}\n", "{{/rollBetween() roll1 2 extreme}}\n", count=1),
    mut("template prints the first damage inside the wrapper", "M3 the plain damage row uses",
        "{{#rollGreater() roll1 extreme}}\n\t\t<tr>\n\t\t\t<td class=\"template_label\"><span data-i18n=\"dam-u\">Dam:</span> {{damage2label}}</td>\n\t\t\t<td class=\"template_value\">{{damage2}}</td>",
        "{{#rollGreater() roll1 extreme}}\n\t\t<tr>\n\t\t\t<td class=\"template_label\"><span data-i18n=\"dam-u\">Dam:</span> {{damage2label}}</td>\n\t\t\t<td class=\"template_value\">{{damage}}</td>"),
    mut("preset dice are not parsed", "B4 a positive bonus parses",
        'spellpreset_damage2_numdice_mdr:  dmg2Match ? dmg2Match[1] : "0",', 'spellpreset_damage2_numdice_mdr:  "0",'),
    mut("a second declaration of the preset text attr", "M1 spellpreset_damage2_mdr declared once in the preset row",
        '\t\t\t\t\t\t\t\t<input type="hidden" name="attr_spellpreset_damage2_label_mdr" value=""/>\n',
        '\t\t\t\t\t\t\t\t<input type="hidden" name="attr_spellpreset_damage2_label_mdr" value=""/>\n\t\t\t\t\t\t\t\t<input type="hidden" name="attr_spellpreset_damage2_mdr" value=""/>\n'),
    mut("the default label key is removed", "T1 spell_damage2-u exists",
        '\t"spell_damage2-u": "Second damage",\n', "", tr=True),
    mut("a key out of alphabetical order", "T2 translation.json is strictly alphabetical",
        '\t"spell_damage2_short-u": "Dam. 2",\n\t"spell_damage2_type-u": "Dam. 2 Type",\n', '\t"spell_damage2_type-u": "Dam. 2 Type",\n\t"spell_damage2_short-u": "Dam. 2",\n', tr=True),
    mut("the label ignores the spell's own key", "B4 a spell's own label key replaces the default",
        'tr(data.damage2_label_key || "spell_damage2-u")', 'tr("spell_damage2-u")'),
    mut("a second handler on the manual second damage", "W1 exactly one handler on the manual second damage",
        'on("change:repeating_omnidecksmdr:omnideck_skill_mdr", function(eventInfo) {\n',
        'on("change:repeating_spellsmdr:spell_damage2_mdr", function() {});\non("change:repeating_omnidecksmdr:omnideck_skill_mdr", function(eventInfo) {\n'),
]

ok = True
for name, expect, old, new, count, is_tr in MUTANTS:
    src = T if is_tr else H
    old_n, new_n = old.replace("\n", "\r\n"), new.replace("\n", "\r\n")
    n = src.count(old_n)
    if count == 0:
        # the unique-context pattern for the first mutant is not stable across files; fall back to the first match of the field
        old_n = "{{damage2label=@{spellpreset_damage2_label_mdr}}} "
        new_n = ""
        n = src.count(old_n)
        want = 2
    else:
        want = count
    assert n == want, f"{name}: pattern found {n}, expected {want}"
    if count == 0:
        mutated = src.replace(old_n, new_n, 1)          # only the first of the two preset buttons
    else:
        mutated = src.replace(old_n, new_n)
    assert mutated != src, f"{name}: mutation did not change the file"
    d = tempfile.mkdtemp()
    try:
        with open(os.path.join(d, "ghost_of_arcadia.html"), "wb") as f:
            f.write((mutated if not is_tr else H).encode("utf-8"))
        with open(os.path.join(d, "translation.json"), "wb") as f:
            f.write((mutated if is_tr else T).encode("utf-8"))
        for side in ("ghost_of_arcadia.css",):
            shutil.copy(os.path.join(os.path.dirname(os.path.abspath(html_path)), side), d)
        for fn in ("ghost_of_arcadia.html", "translation.json"):
            assert os.path.exists(os.path.join(d, fn)), f"{name}: {fn} missing from the mutant directory"
        r = subprocess.run(["node", test, os.path.join(d, "ghost_of_arcadia.html")], capture_output=True, text=True)
        out = r.stdout + r.stderr
        caught = r.returncode != 0 and expect in out
        print(("CAUGHT " if caught else "MISSED ") + name + ("" if caught else f"\n    wanted {expect!r}\n    got rc={r.returncode}: {out.strip()[:300]}"))
        ok = ok and caught
    finally:
        shutil.rmtree(d, ignore_errors=True)
sys.exit(0 if ok else 1)
