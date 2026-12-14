#!/usr/bin/env python3
"""Soul Forger (sheet key soul_forger) -> GoA_Talent_Trees.json (2026-11-01). Pin-checked, CRLF-safe.
usage: python3 -I apply_career_soul_forger.py <in_dir> <out_dir> <trees.json> <mapped.json> <cdm.json>
Every layer is regenerated from one target dict and each regenerated UNCHANGED piece must equal the live
text first, so a format the emitters do not know aborts instead of being rewritten."""
import hashlib, json, re, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import careerlib
from careerlib import tracker_block, find_tracker_block, dm_entry, detect_spaced
# Soul Forger's live tracker classes and CSS reveal selectors keep the underscored talent key (sheet-soul_forger-spirit_static), where the shared
# emitter writes the dashed one. The live convention is kept, so the identity function replaces dash() in the emitter and here.
careerlib.dash = lambda k: k
dash = careerlib.dash

IN, OUT, TREES, MAPPED, CDM = sys.argv[1:6]
PIN = "f8d9dda1bbce05f5"
CK = "soul_forger"
NEW_SOURCE = 'source: { doc: "careers-u", version: "3.261101", date: "2026-11-01", section: "careers-u" }'
OLD_SOURCE = 'source: { doc: "careers-u", version: "2.260315", date: "2026-03-15", section: "careers-u" }'
# The file lists no tag on any Soul Forger talent. An added talent therefore stores a blank tag and its rules text carries no parenthetical; a kept
# talent keeps the tag it already stores (workshop_wisp: downtime_creation). The old text's "Active (Downtime Creation; Utility Companion)" is descriptive
# prose rather than a tag, so it is not carried into the new text.
TAG_OK = {}

os.makedirs(OUT, exist_ok=True)
rd = lambda f: open(os.path.join(IN, f), "r", encoding="utf8", newline="").read()
raw = {f: rd(f) for f in ("ghost_of_arcadia.html", "ghost_of_arcadia.css", "translation.json")}
assert hashlib.sha256(raw["ghost_of_arcadia.html"].encode()).hexdigest().startswith(PIN), "html pin"
for f, t in raw.items(): assert t.count("\r\n") == t.count("\n"), f"bare LF in {f}"
html, css, trj = (raw[f].replace("\r\n", "\n") for f in ("ghost_of_arcadia.html", "ghost_of_arcadia.css", "translation.json"))

def sub(text, old, new, label, count=1):
    n = text.count(old)
    assert n == count, f"{label}: expected {count} match(es), found {n}"
    return text.replace(old, new)

# ------------------------------------------------------------------ targets
cdm = json.load(open(CDM)); live = cdm[CK]["talents"]
mp = json.load(open(MAPPED))[CK]["talents"]
trees = json.load(open(TREES, encoding="utf8"))
cw = next(c for c in trees["careers"] if c["name"] == "Soul Forger")
tree = {x["id"].split(".")[-1]: x for tier in cw["tiers"] for x in tier["talents"]}
assert set(tree) == set(mp), "mapped.json and trees file disagree"

RET_EXPECT = ["bound_warchassis", "chassis_ride", "circuit_apotheosis", "city_weave_circuit", "counteremp_veil", "hand_of_the_forge", "helmgeist_protocol", "infused_shielding", "lockout_sigil", "nullwave_bloom", "overclock_lattice", "seat_the_spirit", "soulstitch", "spirit_lattice_field", "spirit_patch", "spirit_static", "spitework_rewrite"]
ADD_EXPECT = ["aegis_engine", "bonded_construct", "borrowed_hands", "brace_the_frame", "crew_signals", "emergency_restart", "instinctive_partnership", "linked_restoration", "living_workshop", "masterwork_bond", "resonant_armament", "resonant_patch", "return_to_the_bond", "second_current", "stand_behind_me", "unbroken_creation", "wake_the_mechanism"]
retired = sorted(k for k in live if k not in mp)
added = sorted(k for k in mp if k not in live)
assert retired == sorted(RET_EXPECT), retired
assert added == sorted(ADD_EXPECT), added

PRE = ("prerequisite", "prerequisiteAll", "prerequisiteAny")
def target_of(k):
    m = mp[k]
    if k in live:
        t = {f: v for f, v in live[k].items()}
        t["type"] = {"economy": m["economy"], "tag": live[k]["type"]["tag"]}
    else:
        t = {"name_key": f"career_{CK}_{k}-u", "rule_text_key": f"career_{CK}_{k}_rules-u",
             "type": {"economy": m["economy"], "tag": TAG_OK.get((m["source_tags"] or [""])[0], "")}, "affected_skill": []}
    for f in ("tier", "cost", "capstone", "usage_limit"): t[f] = m[f]
    t["strain"] = m.get("strain") or ""   # composite Strain is held for the rules author: absent in mapped.json means blank
    if m.get("usage_tracker"): t["usage_tracker"] = m["usage_tracker"]
    else: t.pop("usage_tracker", None)
    if m.get("usage_group"): t["usage_group"] = m["usage_group"]   # not used by Veil Dancer
    else: t.pop("usage_group", None)
    for f in PRE:
        if f in m: t[f] = m[f]
        else: t.pop(f, None)
    t.setdefault("prerequisite", "")
    return t
target = {k: target_of(k) for k in mp}
assert not any("prerequisiteAny" in t for t in target.values()), "tier counts are not used by this career"
assert all(len(t["prerequisite"]) == 2 for t in target.values() if isinstance(t["prerequisite"], list)), "OR lists here are pairs"
assert all(len(t["prerequisiteAll"]) == 2 for t in target.values() if "prerequisiteAll" in t), "AND lists here are pairs"
assert not any(t["prerequisite"] and "prerequisiteAll" in t for t in target.values()), "no talent here combines an OR list with an AND list"
assert sorted(k for k, t in target.items() if "prerequisiteAll" in t) == ["borrowed_hands", "crew_signals"], "the AND talents are Borrowed Hands and Crew Signals"
order = sorted(target, key=lambda k: (target[k]["tier"], k))

# every field-level change, printed so a surprise is visible
changes = {}
for k in sorted(live):
    if k not in target: continue
    d = {f: (live[k].get(f), target[k].get(f)) for f in set(live[k]) | set(target[k]) if live[k].get(f) != target[k].get(f)}
    if d: changes[k] = d
EXPECT = {"workshop_wisp": {"type"},                                      # economy action -> downtime_activity
          "battlefield_reclamation": {"strain", "prerequisite"},          # 1d6 -> 3; Soulstitch -> Emergency Restart
          "cathedral_of_scrap": {"strain", "prerequisite"}}               # 1d8+2 -> 5; Battlefield Reclamation -> Instinctive Partnership
for k, d in sorted(changes.items()): print("  change", k, {f: v for f, v in d.items()})
assert {k: set(d) for k, d in changes.items()} == EXPECT, "unexpected field-level change set"

# ------------------------------------------------------------------ DataMap
a = html.index(f"\n\t{CK}: {{\n"); b = html.index("\n\t},\n", a)
reg = html[a:b]
ts = reg.index("\n\t\ttalents: {\n") + len("\n\t\ttalents: {\n"); te = reg.index("\n\t\t},\n\t\tsource:")
body = reg[ts:te]
spaced = detect_spaced(reg)
live_order = sorted(live, key=lambda k: (live[k]["tier"], k))
old_entries = []
for i, k in enumerate(live_order):
    old_entries.append(dm_entry(k, live[k], i == len(live_order) - 1, spaced))
# Known pre-existing drift: two live prerequisite lists (chain_shot, retired overcharged_cartridge) are written ["a","b"], // OR
# with no space and a trailing comma. Both are rewritten or deleted here; the check normalises exactly that shape and nothing else.
body_norm = re.sub(r'prerequisite: \[("[^"]+"),("[^"]+")\], // OR', r'prerequisite: [\1, \2]', body)
# Known pre-existing drift: one live list (retired overclock_lattice) is written with inner spaces, [ "a", "b" ]. It is deleted here; only that shape is normalised.
body_norm = re.sub(r'prerequisite: \[ ("[^"]+"), ("[^"]+") \]', r'prerequisite: [\1, \2]', body_norm)
# (the OR-list normaliser below is a no-op for Bioforged: no live list is written that way)
print("  DataMap lines normalised before the round-trip check:", len(body.split("\n")) - len(body_norm.split("\n")) + body.count("// OR"))
assert "\n".join(old_entries) == body_norm, "DataMap round-trip failed for the live Soul Forger talents"
new_entries = [dm_entry(k, target[k], i == len(order) - 1, spaced) for i, k in enumerate(order)]
ret = []
for i, k in enumerate(retired):
    t = live[k]
    ret.append(f'\t\t\t{k}: {{ name_key: "{t["name_key"]}", tier: {t["tier"]}, cost: {t["cost"]}, usage_limit: "{t["usage_limit"]}" }}' + ("," if i < len(retired) - 1 else ""))
ret_block = "\n\t\t},\n\t\tretired_talents: {\n" + "\n".join(ret)
new_reg = reg[:ts] + "\n".join(new_entries) + ret_block + reg[te:]
new_reg = sub(new_reg, OLD_SOURCE, NEW_SOURCE, "career source")
html = html[:a] + new_reg + html[b:]

# ------------------------------------------------------------------ translation (names first: the tracker comments use them)
def tkey(line):
    m = re.match(r'\t"((?:[^"\\]|\\.)*)": ', line); return m.group(1) if m else None
def insert_key(text, key, value):
    lines = text.split("\n")
    assert not any(tkey(l) == key for l in lines), f"duplicate key {key}"
    for i, l in enumerate(lines):
        k = tkey(l)
        if k is not None and k > key:
            prev = next(tkey(x) for x in reversed(lines[:i]) if tkey(x) is not None)
            assert prev < key, f"{key}: neighbours out of order ({prev} / {k})"
            lines.insert(i, f'\t"{key}": {json.dumps(value, ensure_ascii=False)},'); return "\n".join(lines)
    raise AssertionError(f"no insertion point for {key}")
for k in added:
    trj = insert_key(trj, f"career_{CK}_{k}-u", tree[k]["name"])
    trj = insert_key(trj, f"career_{CK}_{k}_rules-u", "PLACEHOLDER")
trj = insert_key(trj, "career_talent_and-u", "and")   # the AND-list separator; no migrated career had an AND prerequisite before
assert '"changelog_detail_retired-u"' in trj, "retired-detail key shipped with the Codeweaver build"
for k in retired:
    key = f"career_{CK}_{k}_rules-u"
    m = re.search(r'^\t"' + re.escape(key) + r'": ".*",?\n', trj, re.M); assert m, key
    assert m.group(0).endswith(",\n"), "retired rules line is the last key"
    trj = trj.replace(m.group(0), "", 1)
names = {k: json.loads(re.search(r'^\t"' + re.escape(target[k]["name_key"]) + r'": (".*"),?$', trj, re.M).group(1)) for k in target}
n_rules = 0
for k in order:
    x = tree[k]; key = f"career_{CK}_{k}_rules-u"
    m = re.search(r'^\t"' + re.escape(key) + r'": (".*"),?$', trj, re.M); assert m, key
    old = json.loads(m.group(1))
    # The file's tags win where it lists any; otherwise a kept talent keeps the display tag already in its text, an added one has none.
    assert not mp[k]["source_tags"], "the file lists no tags for this career"
    tag = None
    cost = "—" if x["cost"] == "None" else x["cost"]
    new = f"Type: {x['activation']}" + (f" ({tag})" if tag else "") + f" • Cost: {cost} • Usage: {x['usage']} — {x['description']}"
    assert "\n" not in new
    comma = "," if m.group(0).endswith(",") else ""
    line_new = f'\t"{key}": {json.dumps(new, ensure_ascii=False)}{comma}'
    if line_new != m.group(0): n_rules += 1
    trj = sub(trj, m.group(0), line_new, f"rules {key}")
print("rules texts written:", n_rules)

# ------------------------------------------------------------------ Careers tab
def cad_of(t): return t["usage_limit"] or "none"
def prereq_spans(t, I):
    p = t.get("prerequisite"); names_ = [p] if isinstance(p, str) and p else (p if isinstance(p, list) else [])
    out = []
    if len(names_) == 1:
        out.append(f'{I}<span class="sheet-career-talent-prereq" data-i18n="career_{CK}_{names_[0]}-u"></span>')
    elif len(names_) >= 2:
        parts = [f'{I}\t<span data-i18n="career_{CK}_{names_[0]}-u"></span>']
        for n_ in names_[1:]:
            parts.append(f'{I}\t<span data-i18n="career_talent_or-u">or</span>' + ("<!-- or/and/any/all -->" if len(names_) == 2 else ""))
            parts.append(f'{I}\t<span data-i18n="career_{CK}_{n_}-u"></span>')
        out.append(f'{I}<span class="sheet-career-talent-prereq">\n' + "\n".join(parts) + f'\n{I}</span>')
    if t.get("prerequisiteAll"):
        al = t["prerequisiteAll"]
        out.append(f'{I}<span class="sheet-career-talent-prereq">\n' + f'{I}\t<span data-i18n="career_{CK}_{al[0]}-u"></span>\n{I}\t<span data-i18n="career_talent_and-u">and</span>\n{I}\t<span data-i18n="career_{CK}_{al[1]}-u"></span>\n{I}</span>')
    if t.get("prerequisiteAny"):
        out.append(f'{I}<span class="sheet-career-talent-prereq" data-i18n="career_talent_any_one_tier{t["prerequisiteAny"]["tier"]}_talent-u"></span>')
    return out
# Soul Forger's live capstone rows use the plain row class and the checkbox class sheet-capstone-checkbox, which is the class the capstone-lock CSS (ghost_of_arcadia.css
# ~L4802-4809) targets. The sheet-career-capstone-* names the other emitters write have empty rules, so they are not used here.
def career_row(k, t, name, ind, lock_first=False):
    I = "\t" * (ind + 1)
    L = [f'{"\t" * ind}<!-- Career Talent: {name} | key: career_{CK}_{k} | cost: {t["cost"]} XP | cadence: {cad_of(t)} | attrs: attr_{CK}_{k}, attr_{CK}_{k}_lockflag | i18n: career_{CK}_{k}-u | — | career_{CK}_{k}_rules-u -->',
         f'{"\t" * ind}<div class="sheet-career-talent-row">'
        ] + ([f'{I}<input type="hidden" name="attr_{CK}_{k}_lockflag" value="0"/>'] if lock_first else []) + ([f'{I}<input type="hidden" name="attr_{CK}_{k}_enabled" value="0"/>'] if (t.get("prerequisite") or t.get("prerequisiteAll") or t.get("prerequisiteAny")) else []) + ([] if lock_first else [f'{I}<input type="hidden" name="attr_{CK}_{k}_lockflag" value="0"/>']) + [
         f'{I}<input type="checkbox" name="attr_{CK}_{k}" value="1" class="sheet-career-talent-checkbox{" sheet-capstone-checkbox" if t["capstone"] else ""}"/>',
         f'{I}<label class="sheet-career-talent-label"><span data-i18n="career_{CK}_{k}-u"></span></label>',
         f'{I}<span class="sheet-career-talent-description" data-i18n="career_{CK}_{k}_rules-u"></span>']
    L += prereq_spans(t, I)
    L.append(f'{"\t" * ind}</div>')
    return "\n".join(L)

old_names = {k: json.loads(re.search(r'^\t"' + re.escape(live[k]["name_key"]) + r'": (".*"),?$', trj, re.M).group(1)) for k in live}
rowre = lambda k: re.compile(r"(?P<ind>\t+)<!-- Career Talent: [^\n]*? \| key: career_" + CK + "_" + k + r" \|[^\n]*-->\n(?P=ind)<div class=\"sheet-career-talent-row(?: sheet-career-capstone-row)?\">\n.*?\n(?P=ind)</div>", re.S)
PREREQ_DRIFT = []
ROW_ORDER = {}   # per tier: does the live row put the lockflag input before the enabled input (Veil Dancer mixes the two by tier)
INDEX_DRIFT = []
DRIFT_EXPECT = None   # live span lists the OR pair as arc_flare, veilstorm_mantle; the data says the reverse
tiers = [1, 2, 3, 4]   # no talent changes tier, so ascending order cannot find a row twice
assert sorted(tiers) == sorted({t["tier"] for t in live.values()} | {t["tier"] for t in target.values()})
assert all(live[k]["tier"] == target[k]["tier"] for k in live if k in target)
for tier in tiers:
    old_keys = sorted(k for k in live if live[k]["tier"] == tier)
    new_keys = [k for k in order if target[k]["tier"] == tier]
    spans = []; ind = None
    for k in old_keys:
        ms = list(rowre(k).finditer(html)); assert len(ms) == 1, f"row {k}: {len(ms)}"
        m = ms[0]
        if "_enabled\" value" in m.group(0): ROW_ORDER.setdefault(tier, []).append(m.group(0).find("_lockflag\" value") < m.group(0).find("_enabled\" value"))
        ind = len(m["ind"]) if ind is None else ind; assert len(m["ind"]) == ind, f"row indent differs in tier {tier}"
        if k not in retired:   # a retired row is deleted, so only its position matters; a kept row must equal its emitted form
            lf = m.group(0).find("_lockflag\" value") < m.group(0).find("_enabled\" value") if "_enabled\" value" in m.group(0) else False
            emit = career_row(k, live[k], old_names[k], ind, lf)
            cm = lambda s_: s_.split("\n", 1)
            c_live, rest_live = cm(m.group(0)); c_emit, rest_emit = cm(emit)
            # Known pre-existing drift: the live Soul Forger row comment is the old style (hand-cased name, a *_flavor-u key that does not exist in translation.json).
            # Comment-only. Both are checked to name the same key and cost, and the row below the comment must equal the emitter exactly.
            assert re.search(r"\| key: career_" + CK + "_" + k + r" \| cost: " + str(live[k]["cost"]) + r" XP \|", c_live), f"row comment names another talent: {k}"
            if rest_live != rest_emit:
                # Known pre-existing drift: the live prerequisite SPANS of a few rows list an OR pair in a different order than the data.
                # Stormweaver's live row COMMENTS say "cadence: none" for every talent, whatever the data holds; comment-only, regenerated.
                head = lambda s: re.sub(r"\| cadence: \w+ \|", "| cadence: N |", s.split("\n" + "\t" * (ind + 1) + '<span class="sheet-career-talent-prereq"')[0])
                assert head(rest_live) == head(rest_emit), f"career row round-trip failed above the prerequisite spans: {k}"
                PREREQ_DRIFT.append(k)
        spans.append((m.start(), m.end(), k))
    spans.sort()
    sep = "\n\n"
    for (s1, e1, _), (s2, e2, _) in zip(spans, spans[1:]): assert html[e1:s2] == sep, f"rows not contiguous in tier {tier}"
    start = spans[0][0]; end = spans[-1][1]
    html = html[:start] + sep.join(career_row(k, target[k], names[k], ind, max(set(ROW_ORDER.get(tier) or [False]), key=(ROW_ORDER.get(tier) or [False]).count)) for k in new_keys) + html[end:]
    # the tier's INDEX comment, rewritten from the same list
    ih = f"<!-- ================== CAREER {CK.upper().replace("_", " ")} TALENTS: INDEX (Tier {tier}) (key | cost, cadence) ================== -->\n"
    ia = html.index(ih) + len(ih); ib = html.index("<!-- ====", ia)
    indent = "\t" * ind
    old_idx = "".join(f"{indent}<!-- - career_{CK}_{k} ({live[k]['cost']} XP, {cad_of(live[k])}) -->\n" for k in old_keys)
    if html[ia:ib] != old_idx + indent:
        # Known pre-existing drift: the live INDEX comments carry cadences that disagree with the data (comment-only, no attr, class or key).
        # Accept it only when the same keys are listed in the same order and the tail is intact; the block is regenerated from the data.
        strip = lambda t: re.sub(r"\(\d+ XP, \w+\)", "(N)", t)
        assert strip(html[ia:ib]) == strip(old_idx + indent), f"INDEX lists different keys or layout: tier {tier}"
        INDEX_DRIFT.append((tier, [l.strip() for l in set(html[ia:ib].split("\n")) ^ set((old_idx + indent).split("\n")) if l.strip()]))
    html = html[:ia] + "".join(f"{indent}<!-- - career_{CK}_{k} ({target[k]['cost']} XP, {cad_of(target[k])}) -->\n" for k in new_keys) + indent + html[ib:]

print("  kept rows whose live prerequisite spans differed from the data (regenerated):", sorted(PREREQ_DRIFT))
print('  PREREQ_DRIFT', sorted(PREREQ_DRIFT))
for t_, lines_ in INDEX_DRIFT: print(f"  tier {t_} INDEX comment held stale cadences (regenerated):", lines_)

# ------------------------------------------------------------------ tracker
# Soul Forger's live tracker blocks are the old style: the INDEX header reads "Tracker INDEX: Soul Forger (scene)", the row comments carry hand-cased
# names, and the scene show inputs carry value="0". They are replaced whole by the standard block. Each live block must first hold exactly the live
# talents of that cadence, with the hidden show input, class names, checkbox and label the emitter would write, so nothing else rides along unseen.
T7 = "\t" * 7
for cad, end in (("scene", "Scene"), ("session", "Session")):
    hdr = f"{T7}<!-- Tracker INDEX: Soul Forger ({cad}) -->\n"; endm = f"{T7}<!-- Career Talent {end} End -->\n"
    assert html.count(hdr) == 1 and html.count(endm) == 1, f"tracker markers {cad}"
    s0 = html.index(hdr); e0 = html.index(endm); assert s0 < e0
    old = html[s0:e0]
    want_keys = sorted(k for k in live if live[k]["usage_limit"] == cad)
    got_keys = sorted(re.findall(r"<!-- Tracker Career Talent: .*? \| key: (\w+) \|", old)); assert got_keys == want_keys, (cad, got_keys, want_keys)
    for k in want_keys:
        for needle in (f'name="attr_show_{CK}_{k}"', f'<div class="sheet-tracker-item sheet-tracker-{cad} sheet-{CK}-{k}">', f'name="attr_used_{cad}_{CK}_{k}" class="sheet-tracker-checkbox"/>', f'data-i18n="career_{CK}_{k}-u"></span>'):
            assert old.count(needle) == 1, (cad, k, needle)
    assert not re.search(r"_uses\"", old), "no live counter inputs in the old block"
    new = tracker_block(CK, target, names, cad, T7); assert new, cad
    for k_ in (k for k in target if target[k]["usage_limit"] == cad and target[k].get("usage_tracker") == "counter"):
        new = sub(new, f"<!-- - career_{CK}_{k_} ({target[k_]['cost']} XP, {cad}) -->", f"<!-- - career_{CK}_{k_} ({target[k_]['cost']} XP, {cad}, counter) -->", f"counter index {k_}")
    html = html[:s0] + new + html[e0:]

# ------------------------------------------------------------------ CSS reveal blocks
def reveal(k): return f'.ui-dialog .tab-content .charsheet input[name="attr_show_{CK}_{k}"][value="1"] ~ .sheet-{CK}-{dash(k)}'
NM = "Soul Forger"
for cad, title in (("scene", "Scene"), ("session", "Session")):
    std = f"/* Career Talent Tracker - {NM} - {title} */\n"
    h = next(c for c in (std, f"/*Career Talent Tracker - {NM} - {title} */\n") if c in css)   # the live Scene heading lacks the space after /*
    css = sub(css, h, std, f"css heading {cad}"); h = std
    s = css.index(h) + len(h); e = css.index(" {\n\tdisplay: flex;\n}\n", s)
    # Known pre-existing drift: the live Scene selectors carry an extra .sheet-tracker class that no other career's rules have. The attrs and classes are
    # compared; the block is written in the standard form.
    old_keys = sorted(re.search(r'attr_show_' + CK + r'_(\w+)"\]\[value="1"\] ~ \.sheet-' + CK + r'-(\1)$', x.rstrip()).group(1) for x in css[s:e].replace(", \n", ",\n").split(",\n"))
    assert old_keys == sorted(k for k in live if live[k]["usage_limit"] == cad), f"css {cad} round-trip"
    sel = [reveal(k) for k in sorted(target) if target[k]["usage_limit"] == cad]
    css = css[:s] + ",\n".join(sel) + css[e:]

# ------------------------------------------------------------------ write
for name, t in (("ghost_of_arcadia.html", html), ("ghost_of_arcadia.css", css), ("translation.json", trj)):
    t = t.replace("\n", "\r\n"); assert t.count("\r\n") == t.count("\n")
    open(os.path.join(OUT, name), "w", encoding="utf8", newline="").write(t)
json.loads(trj)
print("ok")
