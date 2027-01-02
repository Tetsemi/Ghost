#!/usr/bin/env python3
"""mut_spell_catalog.py [sheet_dir] — one-edit mutants that negative-test the staged Guide catalog.

Each mutant breaks the sheet in exactly one way, asserts that the edit took effect, runs test_spell_catalog.js (or the
held-state section of test_spell_migration.js) against it, and requires a non-zero exit whose output names the expected
check. A missing file or a crash is not a catch: the named check must appear in the report.
"""
import os, re, shutil, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
CHECK = os.path.join(HERE, "..", "Check Scripts")
SHEET = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "..")
html0 = open(os.path.join(SHEET, "ghost_of_arcadia.html"), "rb").read().decode("utf-8")
trans0 = open(os.path.join(SHEET, "translation.json"), "rb").read().decode("utf-8")
NL = "\r\n" if "\r\n" in html0 else "\n"


def once(text, old, new, label):
    n = text.count(old)
    if n != 1:
        raise SystemExit(f"mutant '{label}': anchor matched {n} times")
    return text.replace(old, new)


def in_entry(text, school, key, old, new, label):
    i = text.index(f"{NL}\t\t{key}: {{", text.index(f"{NL}\t{school}: {{"))
    j = text.index(f"{NL}\t\t}}", i)
    seg = text[i:j]
    if seg.count(old) != 1:
        raise SystemExit(f"mutant '{label}': {seg.count(old)} matches inside {key}")
    return text[:i] + seg.replace(old, new) + text[j:]


MUTANTS = []
def mutant(label, expect, test="catalog"):
    def deco(fn):
        MUTANTS.append((label, expect, test, fn))
        return fn
    return deco


@mutant("a retired spell loses its flag", "D7", )
def _(h, t): return in_entry(h, "magic_elemental", "arc_spark", "retired: true,", "", "x"), t

@mutant("a live spell is flagged retired", "D4")
def _(h, t): return in_entry(h, "magic_alteration", "flow_state", "resistance: \"\",", "resistance: \"\"," + NL + "\t\t\tretired: true,", "x"), t

@mutant("a catalog cost is off by one", "D2")
def _(h, t): return in_entry(h, "magic_alteration", "flow_state", "xp: 10,", "xp: 11,", "x"), t

@mutant("a live spell keeps its old stamp", "D5")
def _(h, t): return in_entry(h, "magic_alteration", "flow_state", 'version: "3.261212"', 'version: "1.260327"', "x"), t

@mutant("a retired spell is re-stamped as the catalog", "D8")
def _(h, t): return in_entry(h, "magic_elemental", "arc_spark", 'version: "1.260327"', 'version: "3.261212"', "x"), t

@mutant("a retired spell is deleted from the map", "D9")
def _(h, t):
    i = h.index(f"{NL}\t\tarc_spark: {{", h.index(f"{NL}\tmagic_elemental: {{"))
    j = h.index(f"{NL}\t\t}},", i) + len(f"{NL}\t\t}},")
    return h[:i] + h[j:], t

@mutant("a spell carries a tag the sheet does not know", "D10")
def _(h, t): return in_entry(h, "magic_alteration", "flow_state", 'tags: [ "close_cast", "concentration" ]', 'tags: [ "close_cast", "zz_unknown" ]', "x"), t

@mutant("the old reflexive field comes back", "D3")
def _(h, t): return in_entry(h, "magic_alteration", "flow_state", "close_cast: true,", "close_cast: true," + NL + "\t\t\treflexive: true,", "x"), t

@mutant("a retired option is selectable", "S4")
def _(h, t): return once(h, '<option value="magic_elemental::arc_spark" disabled', '<option value="magic_elemental::arc_spark"', "x"), t

@mutant("a catalog option is disabled", "S5")
def _(h, t): return once(h, '<option value="magic_alteration::flow_state" data-i18n', '<option value="magic_alteration::flow_state" disabled data-i18n', "x"), t

@mutant("the retired separator is missing", "S1")
def _(h, t): return once(h, '<option value="sep" disabled data-i18n="select_sep_retired_spells-u">── Retired in the Guide update ──</option>' + NL + '\t\t\t\t\t\t\t\t\t\t<option value="magic_elemental::arc_spark"', '<option value="magic_elemental::arc_spark"', "x"), t

@mutant("a catalog spell is missing from its select", "S1")
def _(h, t):
    m = re.search(r'\t*<option value="magic_alteration::flow_state"[^\n]*\n', h)
    if not m or h.count(m.group(0)) != 1: raise SystemExit("select line")
    return h.replace(m.group(0), "", 1), t

@mutant("an option shows the wrong text", "S6")
def _(h, t): return once(h, 'data-i18n="spell_alt_flow_state-u">Flow State</option>', 'data-i18n="spell_alt_flow_state-u">Flow Stat</option>', "x"), t

@mutant("a description key is missing", "T1")
def _(h, t):
    m = re.search(r'\t"spell_alt_flow_state_desc-u": ".*",?\r?\n', t)
    return h, t.replace(m.group(0), "", 1)

@mutant("a stat word the catalog needs is missing", "T2")
def _(h, t):
    m = re.search(r'\t"spell_type_petition-u": ".*",?\r?\n', t)
    return h, t.replace(m.group(0), "", 1)

@mutant("a flagged Guide wording is dropped from a description", "T4")
def _(h, t):
    m = re.search(r'(\t"spell_alt_pressure_vault_desc-u": ")(.*?)(",?\r?\n)', t)
    body = m.group(2)
    cut = body.index("\\n\\nGuide wording")
    return h, t.replace(m.group(0), m.group(1) + body[:cut] + m.group(3), 1)

@mutant("an unmapped resistance defaults to None", "D2")
def _(h, t): return in_entry(h, "magic_alteration", "pressure_vault", 'resistance: "",', 'resistance: "None",', "x"), t

@mutant("translation.json is out of order", "T8")
def _(h, t):
    a = re.search(r'\t"spell_alt_flow_state-u": ".*",\r?\n', t).group(0)
    b = re.search(r'\t"spell_alt_flow_state_desc-u": ".*",\r?\n', t).group(0)
    return h, t.replace(a + b, b + a, 1)

@mutant("a second damage is entered before its school's delivery", "Z1")
def _(h, t): return in_entry(h, "magic_alteration", "flow_state", "damage_type: \"\",", "damage_type: \"\"," + NL + "\t\t\tdamage2: \"1d6\",", "x"), t

@mutant("the reconcile hold is removed", "W4")
def _(h, t): return once(h, "if (!ident || !spellReconcileLive.has(ident.school)) { after += storedXp; return; }", "if (!ident) { after += storedXp; return; }", "x"), t

@mutant("the reconcile hold is removed (executed)", "H1", "migration")
def _(h, t): return once(h, "if (!ident || !spellReconcileLive.has(ident.school)) { after += storedXp; return; }", "if (!ident) { after += storedXp; return; }", "x"), t

@mutant("a school is switched on without its delivery", "W2")
def _(h, t): return once(h, "const spellReconcileLive = new Set();", 'const spellReconcileLive = new Set([ "magic_elemental" ]);', "x"), t

@mutant("a retired spell still resolves", "H4", "migration")
def _(h, t): return once(h, "if (spellDataMap[cur.school]?.[cur.key] && !spellDataMap[cur.school][cur.key].retired) return", "if (spellDataMap[cur.school]?.[cur.key]) return", "x"), t

@mutant("a retired spell still resolves (static)", "W5")
def _(h, t): return once(h, "spellDataMap[s][cur.key] && !spellDataMap[s][cur.key].retired", "spellDataMap[s][cur.key]", "x"), t

@mutant("a blank duration builds a key from nothing", "H5", "migration")
def _(h, t): return once(h, 'const durKey     = data.duration ? `spell_duration_${data.duration}-u` : "";', 'const durKey     = `spell_duration_${data.duration}-u`;', "x"), t

@mutant("a blank type builds a key from nothing (static)", "W6")
def _(h, t): return once(h, 'const typeKey    = data.type     ? `spell_type_${data.type}-u`         : "";', 'const typeKey    = `spell_type_${data.type}-u`;', "x"), t


@mutant("a blank field loses the Guide's wording (Todo 91)", "D11")
def _(h, t): return in_entry(h, "magic_warding", "breach_glyph", 'duration_text_key: "spell_war_breach_glyph_duration-u",' + NL, "", "x"), t

@mutant("the Guide's wording is changed in translation (Todo 91)", "D11")
def _(h, t): return h, once(t, '"spell_war_breach_glyph_duration-u": "8 hours or until triggered"', '"spell_war_breach_glyph_duration-u": "8 hours"', "x")

@mutant("a field the sheet holds also carries the Guide's wording (Todo 91)", "D11")
def _(h, t): return in_entry(h, "magic_alteration", "flow_state", "resistance: \"\",", "resistance: \"\"," + NL + "\t\t\tresistance_text_key: \"spell_alt_flow_state_resistance-u\",", "x"), t

def run(label, expect, which, fn):
    h, t = fn(html0, trans0)
    if h == html0 and t == trans0:
        raise SystemExit(f"mutant '{label}' changed nothing")
    d = tempfile.mkdtemp()
    open(os.path.join(d, "ghost_of_arcadia.html"), "wb").write(h.encode("utf-8"))
    open(os.path.join(d, "translation.json"), "wb").write(t.encode("utf-8"))
    script = "test_spell_catalog.js" if which == "catalog" else "test_spell_migration.js"
    env = dict(os.environ)
    p = subprocess.run(["node", os.path.join(CHECK, script), os.path.join(d, "ghost_of_arcadia.html")], capture_output=True, text=True, env=env)
    shutil.rmtree(d)
    out = p.stdout + p.stderr
    named = re.search(r"\b%s\b" % re.escape(expect), out) is not None
    ok = p.returncode != 0 and named
    print(("CAUGHT: " if ok else "MISSED: ") + label + f" -> {expect}" + ("" if ok else f" (exit {p.returncode}; output: {out.strip()[:300]!r})"))
    return ok


res = [run(*m) for m in MUTANTS]
print("ALL CAUGHT" if all(res) else f"{res.count(False)} MISSED")
sys.exit(0 if all(res) else 1)
