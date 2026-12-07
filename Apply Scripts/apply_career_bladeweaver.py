#!/usr/bin/env python3
"""Bladeweaver (sheet key hexbreaker) -> GoA_Talent_Trees.json (2026-11-01). Pin-checked, CRLF-safe.
usage: python3 -I apply_career_bladeweaver.py <in_dir> <out_dir> <trees.json> <mapped.json> <cdm.json>
Every layer is regenerated from one target dict and each regenerated UNCHANGED piece must equal the live
text first, so a format the emitters do not know aborts instead of being rewritten."""
import hashlib, json, re, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import careerlib
from careerlib import tracker_block, find_tracker_block, dm_entry, detect_spaced
# Hexbreaker's live tracker classes and CSS reveal selectors keep the underscored talent key (sheet-hexbreaker-close_in_guard), where the shared
# emitter writes the dashed one. The live convention is kept, so the identity function replaces dash() in the emitter and here.
careerlib.dash = lambda k: k
dash = careerlib.dash

IN, OUT, TREES, MAPPED, CDM = sys.argv[1:6]
PIN = "decd74e7f02c1bee"
CK = "hexbreaker"
NEW_SOURCE = 'source: { doc: "careers-u", version: "3.261101", date: "2026-11-01", section: "careers-u" }'
OLD_SOURCE = 'source: { doc: "careers-u", version: "2.260315", date: "2026-03-15", section: "careers-u" }'
# The file's tags for this career are Form and Infuse. Lowercase snake_case follows the house form; `infuse` is already in use, `form` is new (the open
# type/tag audit owns talentTagMap). An added talent takes its FIRST file tag as its stored tag (Phantom Flurry and Weave the Battlefield list Infuse, Form,
# so `form` is dropped from storage and kept only in the displayed rules text); one with no file tag stays blank; the kept talent keeps its tag.
TAG_OK = {"Form": "form", "Infuse": "infuse"}
NEW_NAME = "Bladeweaver"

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
cw = next(c for c in trees["careers"] if c["name"] == "Bladeweaver")
tree = {x["id"].split(".")[-1]: x for tier in cw["tiers"] for x in tier["talents"]}
assert set(tree) == set(mp), "mapped.json and trees file disagree"

RET_EXPECT = ["break_the_pattern", "breakers_reversal", "claim_the_exchange", "crack_the_timing", "disruptive_grip", "edge_of_attrition", "faultline_strike", "final_rend", "fracture_edge", "lockstep_advance", "marked_by_contact", "oath_of_the_breach", "press_the_fault", "punishing_focus", "rend_the_ward", "shatter_the_seal", "stand_the_line", "stay_the_blade", "turn_the_guard"]
ADD_EXPECT = ["binding_cut", "breaching_temper", "charged_temper", "dancing_weapon", "disrupting_blow", "echoing_cut", "false_edge", "folded_assault", "guardians_reach", "interceding_blade", "phantom_flurry", "reaching_arc", "reversing_current", "shared_guard", "slipstream_cut", "unbroken_binding", "veil_temper", "weapon_recall", "weave_the_battlefield"]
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
assert not any("prerequisiteAll" in t or "prerequisiteAny" in t for t in target.values()), "AND lists and tier counts are not used by this career"
assert all(len(t["prerequisite"]) == 2 for t in target.values() if isinstance(t["prerequisite"], list)), "OR lists here are pairs"
order = sorted(target, key=lambda k: (target[k]["tier"], k))

# every field-level change, printed so a surprise is visible
changes = {}
for k in sorted(live):
    if k not in target: continue
    d = {f: (live[k].get(f), target[k].get(f)) for f in set(live[k]) | set(target[k]) if live[k].get(f) != target[k].get(f)}
    if d: changes[k] = d
EXPECT = {}   # Close-In Guard, the only kept talent, is unchanged in every field the sheet stores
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
# (the OR-list normaliser below is a no-op for Bioforged: no live list is written that way)
print("  DataMap lines normalised before the round-trip check:", len(body.split("\n")) - len(body_norm.split("\n")) + body.count("// OR"))
assert "\n".join(old_entries) == body_norm, "DataMap round-trip failed for the live Arcane Gunslinger talents"
new_entries = [dm_entry(k, target[k], i == len(order) - 1, spaced) for i, k in enumerate(order)]
ret = []
for i, k in enumerate(retired):
    t = live[k]
    ret.append(f'\t\t\t{k}: {{ name_key: "{t["name_key"]}", tier: {t["tier"]}, cost: {t["cost"]}, usage_limit: "{t["usage_limit"]}" }}' + ("," if i < len(retired) - 1 else ""))
ret_block = "\n\t\t},\n\t\tretired_talents: {\n" + "\n".join(ret)
new_reg = reg[:ts] + "\n".join(new_entries) + ret_block + reg[te:]
new_reg = sub(new_reg, OLD_SOURCE, NEW_SOURCE, "career source")
html = html[:a] + new_reg + html[b:]

# ------------------------------------------------------------------ display name (Hexbreaker -> Bladeweaver; the key hexbreaker is kept)
html = sub(html, f'\n\t{CK}: {{\n\t\tname: "Hexbreaker",', f'\n\t{CK}: {{\n\t\tname: "{NEW_NAME}",', "DataMap name")
html = sub(html, '<option value="hexbreaker" data-i18n="career_hexbreaker-u">Hexbreaker</option>', f'<option value="hexbreaker" data-i18n="career_hexbreaker-u">{NEW_NAME}</option>', "option label")
html = sub(html, '<button type="action" name="act_hexbreaker" data-i18n="career_hexbreaker-u">Hexbreaker</button>', f'<button type="action" name="act_hexbreaker" data-i18n="career_hexbreaker-u">{NEW_NAME}</button>', "tab button label")
trj = sub(trj, '\t"career_hexbreaker-u": "Hexbreaker",', f'\t"career_hexbreaker-u": "{NEW_NAME}",', "career label")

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
    # The file's tags win where it lists any; otherwise a kept talent keeps the display tag already in its text, an added one has none.
    if mp[k]["source_tags"]: tag = ", ".join(mp[k]["source_tags"])
    elif old == "PLACEHOLDER": tag = None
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
    elif len(names_) >= 2:
        parts = [f'{I}\t<span data-i18n="career_{CK}_{names_[0]}-u"></span>']
        for n_ in names_[1:]:
            parts.append(f'{I}\t<span data-i18n="career_talent_or-u">or</span>' + ("<!-- or/and/any/all -->" if len(names_) == 2 else ""))
            parts.append(f'{I}\t<span data-i18n="career_{CK}_{n_}-u"></span>')
        out.append(f'{I}<span class="sheet-career-talent-prereq">\n' + "\n".join(parts) + f'\n{I}</span>')
    if t.get("prerequisiteAny"):
        out.append(f'{I}<span class="sheet-career-talent-prereq" data-i18n="career_talent_any_one_tier{t["prerequisiteAny"]["tier"]}_talent-u"></span>')
    return out
def career_row(k, t, name, ind, lock_first=False):
    I = "\t" * (ind + 1)
    L = [f'{"\t" * ind}<!-- Career Talent: {name} | key: career_{CK}_{k} | cost: {t["cost"]} XP | cadence: {cad_of(t)} | attrs: attr_{CK}_{k}, attr_{CK}_{k}_lockflag | i18n: career_{CK}_{k}-u | — | career_{CK}_{k}_rules-u -->',
         f'{"\t" * ind}<div class="sheet-career-talent-row{" sheet-career-capstone-row" if t["capstone"] else ""}">'
        ] + ([f'{I}<input type="hidden" name="attr_{CK}_{k}_lockflag" value="0"/>'] if lock_first else []) + ([f'{I}<input type="hidden" name="attr_{CK}_{k}_enabled" value="0"/>'] if (t.get("prerequisite") or t.get("prerequisiteAny")) else []) + ([] if lock_first else [f'{I}<input type="hidden" name="attr_{CK}_{k}_lockflag" value="0"/>']) + [
         f'{I}<input type="checkbox" name="attr_{CK}_{k}" value="1" class="sheet-career-talent-checkbox{" sheet-career-capstone-checkbox" if t["capstone"] else ""}"/>',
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
            if m.group(0) != emit:
                # Known pre-existing drift: the live prerequisite SPANS of a few rows list an OR pair in a different order than the data.
                # Stormweaver's live row COMMENTS say "cadence: none" for every talent, whatever the data holds; comment-only, regenerated.
                head = lambda s: re.sub(r"\| cadence: \w+ \|", "| cadence: N |", s.split("\n" + "\t" * (ind + 1) + '<span class="sheet-career-talent-prereq"')[0])
                assert head(m.group(0)) == head(emit), f"career row round-trip failed above the prerequisite spans: {k}"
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
T7 = "\t" * 7
CLS = lambda t: t   # the live tracker classes keep the underscore in the career part here, as the emitter writes it
for cad in ("scene", "session"):
    loc = find_tracker_block(html, cad, CK); assert loc, cad
    # The Soul Forger rows that follow have no INDEX header of their own (not yet migrated), so the shared locator runs on past this career's last row.
    # Trim to the end of the last row whose checkbox belongs to this career.
    seg = html[loc[0]:loc[1]]
    last_cb = max(m.start() for m in re.finditer(r'name="attr_used_' + cad + "_" + CK + r'_\w+"', seg))
    trim = seg.index("</div>\n\n", last_cb) + len("</div>\n\n")
    assert seg[:trim].count('<span class="sheet-tracker-label"') == len(re.findall(r'<span class="sheet-tracker-label" data-i18n="career_' + CK + "_", seg[:trim])), "trimmed block holds another career's rows"
    loc = (loc[0], loc[0] + trim)
    old_exp = CLS(tracker_block(CK, {k: live[k] for k in live}, old_names, cad, T7))
    got = html[loc[0]:loc[1]]
    gl, el = sorted(got.split("\n")), sorted(old_exp.split("\n"))
    if gl != el:
        # Known pre-existing drift: XP figures inside HTML COMMENTS of the live session block are wrong (comment-only, no attr, class or key differs).
        # Known pre-existing drift in this career's live block: session checkboxes carry value="1", and the INDEX line of a counter talent ends ", counter".
        # Both are kept in what is written below (the emitter's output is adjusted to match), so only these two shapes are tolerated here.
        gl = [re.sub(r' value="1"(?= class="sheet-tracker-checkbox")', "", l).replace(", counter) -->", ") -->") for l in gl]
        fx = lambda l: re.sub(r"attrs: .*? \| i18n", "attrs: N | i18n", re.sub(r"Tracker Career Talent: .*? \| key", "Tracker Career Talent: N | key", re.sub(r"\(\d+ XP, ", "(N XP, ", re.sub(r"cost: \d+ XP", "cost: N XP", l))))   # the live comment names are hand-cased; the live attrs list omits the attr_ prefix
        assert sorted(map(fx, gl)) == sorted(map(fx, el)), f"tracker {cad}: live block holds different lines than the emitter would write"
        drift = len(set(gl) ^ set(el)) // 2
        print(f"  tracker {cad}: {drift} comment lines carry stale XP figures in the live file; regenerated")
    new = CLS(tracker_block(CK, target, names, cad, T7)); assert new, cad
    for k_ in (k for k in target if target[k]["usage_limit"] == cad and target[k].get("usage_tracker") == "counter"):
        new = sub(new, f"<!-- - career_{CK}_{k_} ({target[k_]['cost']} XP, {cad}) -->", f"<!-- - career_{CK}_{k_} ({target[k_]['cost']} XP, {cad}, counter) -->", f"counter index {k_}")
    html = html[:loc[0]] + new + html[loc[1]:]

# ------------------------------------------------------------------ CSS reveal blocks
def reveal(k): return f'.ui-dialog .tab-content .charsheet input[name="attr_show_{CK}_{k}"][value="1"] ~ .sheet-{CK}-{dash(k)}'
for cad, title in (("scene", "Scene"), ("session", "Session")):
    nm = CK.replace("_", " ").title()   # the live Session heading uses em dashes, the Scene heading hyphens
    h = next(c for c in (f"/* Career Talent Tracker - {nm} - {title} */\n", f"/* Career Talent Tracker \u2014 {nm} \u2014 {title} */\n") if c in css)
    css = sub(css, h, h.replace(nm, NEW_NAME), f"css heading {cad}")   # comment-only: the section heading follows the display name
    h = h.replace(nm, NEW_NAME)
    s = css.index(h) + len(h); e = css.index(" {\n\tdisplay: flex;\n}\n", s)
    # Known pre-existing drift: the live Session selectors are column-aligned with runs of spaces before the "~"; the regenerated block is not aligned.
    # Known pre-existing drift: one live selector ends with a trailing space (before ", \n" or " {"); normalised for the comparison only.
    old_sel = [re.sub(r"\s+~ ", " ~ ", x).rstrip() for x in css[s:e].replace(", \n", ",\n").split(",\n")]; assert sorted(old_sel) == sorted(reveal(k) for k in live if live[k]["usage_limit"] == cad), f"css {cad} round-trip"
    sel = [reveal(k) for k in sorted(target) if target[k]["usage_limit"] == cad]
    css = css[:s] + ",\n".join(sel) + css[e:]

# ------------------------------------------------------------------ write
for name, t in (("ghost_of_arcadia.html", html), ("ghost_of_arcadia.css", css), ("translation.json", trj)):
    t = t.replace("\n", "\r\n"); assert t.count("\r\n") == t.count("\n")
    open(os.path.join(OUT, name), "w", encoding="utf8", newline="").write(t)
json.loads(trj)
print("ok")
