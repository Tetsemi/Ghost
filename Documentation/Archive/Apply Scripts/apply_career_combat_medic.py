#!/usr/bin/env python3
"""Combat Medic -> GoA_Talent_Trees.json (2026-11-01). Pin-checked, CRLF-safe.
usage: python3 -I apply_career_combat_medic.py <in_dir> <out_dir> <trees.json>"""
import hashlib, json, re, shutil, sys, os
IN, OUT, TREES = sys.argv[1:4]
PIN = {"ghost_of_arcadia.html": "6ef43d190dd47f76", "ghost_of_arcadia.css": None, "translation.json": None}
CK = "combat_medic"
os.makedirs(OUT, exist_ok=True)
rd = lambda f: open(os.path.join(IN, f), "r", encoding="utf8", newline="").read()
html, css, trj = rd("ghost_of_arcadia.html"), rd("ghost_of_arcadia.css"), rd("translation.json")
assert hashlib.sha256(html.encode()).hexdigest().startswith(PIN["ghost_of_arcadia.html"]), "html pin"
for t in (html, css, trj): assert t.count("\r\n") == t.count("\n"), "bare LF in input"
NL = "\r\n"

def sub(text, old, new, label, count=1):
    n = text.count(old)
    assert n == count, f"{label}: expected {count} match(es), found {n}"
    return text.replace(old, new)

def block(text, start, end_marker, label):
    i = text.index(start); j = text.index(end_marker, i + len(start))
    return i, j

# ---------------------------------------------------------------- DataMap
a = html.index(NL + "\tcombat_medic: {" + NL); b = html.index(NL + "\tfaceman: {" + NL)
reg = html[a:b]
def tal(reg, key, old, new, label):
    s = reg.index(NL + f"\t\t\t{key}: {{" + NL); e = reg.index(NL + "\t\t\t}", s)
    blk = reg[s:e]; assert blk.count(old) == 1, f"{label}: {blk.count(old)}"
    return reg[:s] + blk.replace(old, new) + reg[e:]
reg = tal(reg, "field_stabilizer", '\t\t\t\tstrain: "",', '\t\t\t\tstrain: "1",', "field_stabilizer strain")
reg = tal(reg, "pressure_seal", '\t\t\t\tusage_limit: "session",', '\t\t\t\tusage_limit: "scene",', "pressure_seal usage")
reg = tal(reg, "quickdraw_injector", '\t\t\t\tprerequisite: ["injector_harness", "painkiller_protocol"]', '\t\t\t\tprerequisite: "painkiller_protocol"', "quickdraw prereq")
reg = tal(reg, "veil_immunologist", '\t\t\t\tprerequisite: ["pressure_seal", "vital_scan_overlay"]', '\t\t\t\tprerequisite: "pressure_seal"', "veil_immunologist prereq")
reg = tal(reg, "golden_hour_doctrine", '\t\t\t\tprerequisite: "combat_revive"', '\t\t\t\tprerequisite: "triage_commander"', "golden_hour prereq")
reg = sub(reg, 'source: { doc: "careers-u", version: "2.260315", date: "2026-03-15", section: "careers-u" }',
          'source: { doc: "careers-u", version: "3.261101", date: "2026-11-01", section: "careers-u" }', "career source")
html = html[:a] + reg + html[b:]

# ---------------------------------------------------------------- HTML: Careers tab
html = sub(html, "<!-- - career_combat_medic_pressure_seal (10 XP, session) -->" + NL + "\t\t\t\t\t\t\t\t\t\t\t\t<!-- - career_combat_medic_stay_with_me (10 XP, scene) -->",
           "<!-- - career_combat_medic_pressure_seal (10 XP, scene) -->" + NL + "\t\t\t\t\t\t\t\t\t\t\t\t<!-- - career_combat_medic_stay_with_me (10 XP, scene) -->", "careers index")
html = sub(html, "key: career_combat_medic_pressure_seal | cost: 10 XP | cadence: session |", "key: career_combat_medic_pressure_seal | cost: 10 XP | cadence: scene |", "careers row comment")

def row(text, key):
    s = text.index(f"<!-- Career Talent: ") if False else None
def career_row_bounds(text, key):
    s = text.index(f"| key: career_{CK}_{key} |"); s = text.rindex("<!--", 0, s)
    e = text.index("<!-- Career Talent:", s + 10); return s, e
def edit_row(text, key, old, new, label):
    s, e = career_row_bounds(text, key); blk = text[s:e]
    assert blk.count(old) == 1, f"{label}: {blk.count(old)}"
    return text[:s] + blk.replace(old, new) + text[e:]
T10 = "\t" * 13
prereq1 = lambda k: f'<span class="sheet-career-talent-prereq" data-i18n="career_{CK}_{k}-u"></span>'
orblock = lambda a_, b_: (f'<span class="sheet-career-talent-prereq">{NL}{T10}\t<span data-i18n="career_{CK}_{a_}-u"></span>{NL}{T10}\t<span data-i18n="career_talent_or-u">or</span><!-- or/and/any/all -->{NL}{T10}\t<span data-i18n="career_{CK}_{b_}-u"></span>{NL}{T10}</span>')
html = edit_row(html, "quickdraw_injector", orblock("injector_harness", "painkiller_protocol"), prereq1("painkiller_protocol"), "quickdraw prereq span")
html = edit_row(html, "veil_immunologist", orblock("pressure_seal", "vital_scan_overlay"), prereq1("pressure_seal"), "veil prereq span")
html = edit_row(html, "golden_hour_doctrine", prereq1("combat_revive"), prereq1("triage_commander"), "golden hour prereq span")

# ---------------------------------------------------------------- HTML: tracker (session -> scene)
T7 = "\t" * 7
pa = f"<!-- - career_{CK}_pain_doesnt_matter (5 XP, scene) -->{NL}{T7}<!-- - career_{CK}_quickdraw_injector (15 XP, scene) -->"
html = sub(html, pa, f"<!-- - career_{CK}_pain_doesnt_matter (5 XP, scene) -->{NL}{T7}<!-- - career_{CK}_pressure_seal (10 XP, scene) -->{NL}{T7}<!-- - career_{CK}_quickdraw_injector (15 XP, scene) -->", "tracker scene index add")
html = sub(html, f"<!-- - career_{CK}_no_one_dies_today (30 XP, session) -->{NL}{T7}<!-- - career_{CK}_pressure_seal (10 XP, session) -->{NL}", f"<!-- - career_{CK}_no_one_dies_today (30 XP, session) -->{NL}", "tracker session index remove")
bs = html.index(f"<!-- Tracker Career Talent: Pressure Seal | key: pressure_seal ")
be = html.index(f"<!-- Tracker Career Talent: Surgical Clarity", bs)
blk = html[bs:be]
assert blk.count("session") == 4 and blk.count("<div") == 1 and blk.endswith(NL + NL + T7), repr(blk[-30:])
html = html[:bs] + html[be:]
newblk = blk.replace("cadence: session", "cadence: scene").replace("attr_used_session_", "attr_used_scene_").replace("sheet-tracker-session", "sheet-tracker-scene")
assert "session" not in newblk
qa = html.index(f"<!-- Tracker Career Talent: Quickdraw Injector | key: quickdraw_injector ")
html = html[:qa] + newblk + html[qa:]

# ---------------------------------------------------------------- CSS reveal rule: Session list -> Scene list
rule = lambda: '.ui-dialog .tab-content .charsheet input[name="attr_show_combat_medic_pressure_seal"][value="1"] ~ .sheet-combat_medic-pressure-seal,' + NL
css = sub(css, rule(), "", "css session rule remove")
anchor = '.ui-dialog .tab-content .charsheet input[name="attr_show_combat_medic_pain_doesnt_matter"][value="1"] ~ .sheet-combat_medic-pain-doesnt-matter,' + NL
css = sub(css, anchor, anchor + rule(), "css scene rule add")

# ---------------------------------------------------------------- translation: rules text
trees = json.load(open(TREES, encoding="utf8"))
cm = next(c for c in trees["careers"] if c["name"] == "Combat Medic")
n_changed = 0
for tier in cm["tiers"]:
    for x in tier["talents"]:
        k = x["id"].split(".")[-1]; key = f"career_{CK}_{k}_rules-u"
        m = re.search(r'^\t"' + re.escape(key) + r'": (".*"),?\r\n', trj, re.M); assert m, key
        old = json.loads(m.group(1))
        tag = re.match(r"Type: .*?\((.*?)\)(?= •| —)", old)
        tag = tag.group(1) if tag else None
        cost = "—" if x["cost"] == "None" else x["cost"]
        new = f"Type: {x['activation']}" + (f" ({tag})" if tag else "") + f" • Cost: {cost} • Usage: {x['usage']} — {x['description']}"
        assert "\n" not in new
        line_old = m.group(0); comma = "," if line_old.rstrip("\r\n").endswith(",") else ""
        line_new = f'\t"{key}": {json.dumps(new, ensure_ascii=False)}{comma}\r\n'
        if line_new != line_old: n_changed += 1
        trj = sub(trj, line_old, line_new, f"translation {key}")
print("rules texts rewritten:", n_changed)

for name, t in (("ghost_of_arcadia.html", html), ("ghost_of_arcadia.css", css), ("translation.json", trj)):
    assert t.count("\r\n") == t.count("\n"), f"bare LF in {name}"
    open(os.path.join(OUT, name), "w", encoding="utf8", newline="").write(t)
json.loads(trj)
print("ok")
