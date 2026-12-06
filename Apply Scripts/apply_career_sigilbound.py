#!/usr/bin/env python3
"""Sigilbound -> GoA_Talent_Trees.json (2026-11-01). Pin-checked, CRLF-safe.
usage: python3 -I apply_career_sigilbound.py <in_dir> <out_dir> <trees.json> <mapped.json> <cdm.json>
Every layer is regenerated from one target dict and each regenerated UNCHANGED piece must equal the live
text first, so a format the emitters do not know aborts instead of being rewritten."""
import hashlib, json, re, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from careerlib import tracker_block, find_tracker_block, dm_entry, detect_spaced, dash

IN, OUT, TREES, MAPPED, CDM = sys.argv[1:6]
PIN = "641a340e108932cf"
CK = "sigilbound"
NEW_SOURCE = 'source: { doc: "careers-u", version: "3.261101", date: "2026-11-01", section: "careers-u" }'
OLD_SOURCE = 'source: { doc: "careers-u", version: "2.260315", date: "2026-03-15", section: "careers-u" }'
NEW_TAG = "spell"                      # talentTagMap key; the file lists Spell (+ Subtle for Distracting Echo)
NEW_SKILL = ["magic_warding"]      # judgment, flagged for the rules author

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
cw = next(c for c in trees["careers"] if c["name"] == "Sigilbound")
tree = {x["id"].split(".")[-1]: x for tier in cw["tiers"] for x in tier["talents"]}
assert set(tree) == set(mp), "mapped.json and trees file disagree"

RET_EXPECT = ["arcane_lock", "arcane_reversal", "counterglyph", "line_unbroken", "mirror_sigil", "reflective_ward", "runesovereign", "sigil_hardened", "sigil_pulse", "sigil_reservoir", "sigilburst_protocol", "veil_seal", "wardmasters_command"]
ADD_EXPECT = ["binding_sanctum", "counterseal", "deflecting_ward", "fortress_sigil", "guardians_mark", "guardians_recall", "guardians_step", "punishing_ground", "repelling_sigil", "shelter_the_vulnerable", "spirit_boundary", "threshold_seal", "unbroken_will"]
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
             "type": {"economy": m["economy"], "tag": NEW_TAG if "Spell" in m["source_tags"] else ""}, "affected_skill": list(NEW_SKILL) if "Spell" in m["source_tags"] else []}
    for f in ("tier", "cost", "capstone", "usage_limit"): t[f] = m[f]
    t["strain"] = m.get("strain") or ""   # composite Strain is held for the rules author: absent in mapped.json means blank
    if m.get("usage_tracker"): t["usage_tracker"] = m["usage_tracker"]
    else: t.pop("usage_tracker", None)
    for f in PRE:
        if f in m: t[f] = m[f]
        else: t.pop(f, None)
    t.setdefault("prerequisite", "")
    return t
target = {k: target_of(k) for k in mp}
assert not any("prerequisiteAll" in t for t in target.values()), "AND lists are not used by this career"
order = sorted(target, key=lambda k: (target[k]["tier"], k))

# every field-level change, printed so a surprise is visible
changes = {}
for k in sorted(live):
    if k not in target: continue
    d = {f: (live[k].get(f), target[k].get(f)) for f in set(live[k]) | set(target[k]) if live[k].get(f) != target[k].get(f)}
    if d: changes[k] = d
EXPECT = {
    "aegis_absolute": {"prerequisite", "strain"}, "barrier_projection": {"prerequisite"},
    "glyph_warder": {"usage_limit", "strain", "prerequisite", "type"}, "glyphstep": {"usage_limit", "prerequisite", "type"},
    "null_field": {"strain", "prerequisite"}, "runesight": {"usage_limit", "type"},
    "sanctum_sigil": {"prerequisite", "prerequisiteAny"}, "sigil_of_anchoring": {"strain"},
    "stabilization_glyph": {"strain", "prerequisite", "type"}, "strain_buffer": {"prerequisite"},
    "warded_advance": {"strain", "prerequisite"}, "warding_matrix": {"strain"},
}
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
assert "\n".join(old_entries) == body, "DataMap round-trip failed for the live Sigilbound talents"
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
    if old == "PLACEHOLDER": tag = "Spell" if "Spell" in mp[k]["source_tags"] else None
    else:
        tm = re.match(r"Type: .*?\((.*?)\)(?= •| —)", old); tag = tm.group(1) if tm else None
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
    elif len(names_) == 2:
        out.append(f'{I}<span class="sheet-career-talent-prereq">\n{I}\t<span data-i18n="career_{CK}_{names_[0]}-u"></span>\n{I}\t<span data-i18n="career_talent_or-u">or</span><!-- or/and/any/all -->\n{I}\t<span data-i18n="career_{CK}_{names_[1]}-u"></span>\n{I}</span>')
    else: assert not names_, "more than two prerequisites"
    if t.get("prerequisiteAny"):
        out.append(f'{I}<span class="sheet-career-talent-prereq" data-i18n="career_talent_any_one_tier{t["prerequisiteAny"]["tier"]}_talent-u"></span>')
    return out
def career_row(k, t, name, ind):
    I = "\t" * (ind + 1)
    L = [f'{"\t" * ind}<!-- Career Talent: {name} | key: career_{CK}_{k} | cost: {t["cost"]} XP | cadence: {cad_of(t)} | attrs: attr_{CK}_{k}, attr_{CK}_{k}_lockflag | i18n: career_{CK}_{k}-u | — | career_{CK}_{k}_rules-u -->',
         f'{"\t" * ind}<div class="sheet-career-talent-row">'
        ] + ([f'{I}<input type="hidden" name="attr_{CK}_{k}_enabled" value="0"/>'] if (t.get("prerequisite") or t.get("prerequisiteAny")) else []) + [
         f'{I}<input type="hidden" name="attr_{CK}_{k}_lockflag" value="0"/>',
         f'{I}<input type="checkbox" name="attr_{CK}_{k}" value="1" class="sheet-career-talent-checkbox{" sheet-capstone-checkbox" if t["capstone"] else ""}"/>',
         f'{I}<label class="sheet-career-talent-label"><span data-i18n="career_{CK}_{k}-u"></span></label>',
         f'{I}<span class="sheet-career-talent-description" data-i18n="career_{CK}_{k}_rules-u"></span>']
    L += prereq_spans(t, I)
    L.append(f'{"\t" * ind}</div>')
    return "\n".join(L)

old_names = {k: json.loads(re.search(r'^\t"' + re.escape(live[k]["name_key"]) + r'": (".*"),?$', trj, re.M).group(1)) for k in live}
rowre = lambda k: re.compile(r"(?P<ind>\t+)<!-- Career Talent: [^\n]*? \| key: career_" + CK + "_" + k + r" \|[^\n]*-->\n(?P=ind)<div class=\"sheet-career-talent-row\">\n.*?\n(?P=ind)</div>", re.S)
PREREQ_DRIFT = []
DRIFT_EXPECT = ["null_field"]
tiers = sorted({t["tier"] for t in live.values()} | {t["tier"] for t in target.values()})
for tier in tiers:
    old_keys = sorted(k for k in live if live[k]["tier"] == tier)
    new_keys = [k for k in order if target[k]["tier"] == tier]
    spans = []; ind = None
    for k in old_keys:
        ms = list(rowre(k).finditer(html)); assert len(ms) == 1, f"row {k}: {len(ms)}"
        m = ms[0]; ind = len(m["ind"]) if ind is None else ind; assert len(m["ind"]) == ind, f"row indent differs in tier {tier}"
        if k not in retired:   # a retired row is deleted, so only its position matters; a kept row must equal its emitted form
            emit = career_row(k, live[k], old_names[k], ind)
            if m.group(0) != emit:
                # Known pre-existing drift: the live prerequisite SPANS of a few rows list an OR pair in a different order than the data.
                head = lambda s: s.split("\n" + "\t" * (ind + 1) + '<span class="sheet-career-talent-prereq"')[0]
                assert head(m.group(0)) == head(emit), f"career row round-trip failed above the prerequisite spans: {k}"
                PREREQ_DRIFT.append(k)
        spans.append((m.start(), m.end(), k))
    spans.sort()
    sep = "\n\n"
    for (s1, e1, _), (s2, e2, _) in zip(spans, spans[1:]): assert html[e1:s2] == sep, f"rows not contiguous in tier {tier}"
    start = spans[0][0]; end = spans[-1][1]
    html = html[:start] + sep.join(career_row(k, target[k], names[k], ind) for k in new_keys) + html[end:]
    # the tier's INDEX comment, rewritten from the same list
    ih = f"<!-- ================== CAREER {CK.upper()} TALENTS: INDEX (Tier {tier}) (key | cost, cadence) ================== -->\n"
    ia = html.index(ih) + len(ih); ib = html.index("<!-- ====", ia)
    indent = "\t" * ind
    old_idx = "".join(f"{indent}<!-- - career_{CK}_{k} ({live[k]['cost']} XP, {cad_of(live[k])}) -->\n" for k in old_keys)
    assert html[ia:ib] == old_idx + indent, f"INDEX round-trip failed: tier {tier}"
    html = html[:ia] + "".join(f"{indent}<!-- - career_{CK}_{k} ({target[k]['cost']} XP, {cad_of(target[k])}) -->\n" for k in new_keys) + indent + html[ib:]

print("  kept rows whose live prerequisite spans differed from the data (regenerated):", sorted(PREREQ_DRIFT))
assert sorted(PREREQ_DRIFT) == DRIFT_EXPECT, sorted(PREREQ_DRIFT)

# ------------------------------------------------------------------ tracker
T7 = "\t" * 7
for cad in ("scene", "session"):
    loc = find_tracker_block(html, cad, CK); assert loc, cad
    old_exp = tracker_block(CK, {k: live[k] for k in live}, old_names, cad, T7)
    got = html[loc[0]:loc[1]]
    gl, el = sorted(got.split("\n")), sorted(old_exp.split("\n"))
    if gl != el:
        # Known pre-existing drift: XP figures inside HTML COMMENTS of the live session block are wrong (comment-only, no attr, class or key differs).
        fx = lambda l: re.sub(r"\(\d+ XP, ", "(N XP, ", re.sub(r"cost: \d+ XP", "cost: N XP", l))
        assert sorted(map(fx, gl)) == sorted(map(fx, el)), f"tracker {cad}: live block holds different lines than the emitter would write"
        drift = len(set(gl) ^ set(el)) // 2
        print(f"  tracker {cad}: {drift} comment lines carry stale XP figures in the live file; regenerated")
        assert False, (cad, drift)
    new = tracker_block(CK, target, names, cad, T7); assert new, cad
    html = html[:loc[0]] + new + html[loc[1]:]

# ------------------------------------------------------------------ CSS reveal blocks
def reveal(k): return f'.ui-dialog .tab-content .charsheet input[name="attr_show_{CK}_{k}"][value="1"] ~ .sheet-{CK}-{dash(k)}'
for cad, title in (("scene", "Scene"), ("session", "Session")):
    h = f"/* Career Talent Tracker - {CK.title()} - {title} */\n"
    s = css.index(h) + len(h); e = css.index(" {\n\tdisplay: flex;\n}\n", s)
    old_sel = css[s:e].split(",\n"); assert sorted(old_sel) == sorted(reveal(k) for k in live if live[k]["usage_limit"] == cad), f"css {cad} round-trip"
    sel = [reveal(k) for k in sorted(target) if target[k]["usage_limit"] == cad]
    css = css[:s] + ",\n".join(sel) + css[e:]

# ------------------------------------------------------------------ write
for name, t in (("ghost_of_arcadia.html", html), ("ghost_of_arcadia.css", css), ("translation.json", trj)):
    t = t.replace("\n", "\r\n"); assert t.count("\r\n") == t.count("\n")
    open(os.path.join(OUT, name), "w", encoding="utf8", newline="").write(t)
json.loads(trj)
print("ok")
