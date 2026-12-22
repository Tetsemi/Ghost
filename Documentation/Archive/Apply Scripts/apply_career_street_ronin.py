#!/usr/bin/env python3
"""Street Ronin (sheet key street_ronin) -> GoA_Talent_Trees.json (2026-11-01). Pin-checked, CRLF-safe.
usage: python3 -I apply_career_street_ronin.py <in_dir> <out_dir> <trees.json> <mapped.json> <cdm.json>
Every layer is regenerated from one target dict and each regenerated UNCHANGED piece must equal the live
text first, so a format the emitters do not know aborts instead of being rewritten."""
import hashlib, json, re, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import careerlib
from careerlib import tracker_block, find_tracker_block, dm_entry, detect_spaced
dash = careerlib.dash

IN, OUT, TREES, MAPPED, CDM = sys.argv[1:6]
PIN = "03c0fa751eada21b"
CK = "street_ronin"
NEW_SOURCE = 'source: { doc: "careers-u", version: "3.261101", date: "2026-11-01", section: "careers-u" }'
OLD_SOURCE = 'source: { doc: "careers-u", version: "2.260315", date: "2026-03-15", section: "careers-u" }'
# The file lists no tag on any Street Ronin talent, so every talent ends with tags: [] (commit 2 ruling: the file's tags replace the stored ones).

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
cw = next(c for c in trees["careers"] if c["name"] == "Street Ronin")
tree = {x["id"].split(".")[-1]: x for tier in cw["tiers"] for x in tier["talents"]}
assert set(tree) == set(mp), "mapped.json and trees file disagree"

RET_EXPECT = []
ADD_EXPECT = []
retired = sorted(k for k in live if k not in mp)
added = sorted(k for k in mp if k not in live)
assert retired == sorted(RET_EXPECT), retired
assert added == sorted(ADD_EXPECT), added

PRE = ("prerequisite", "prerequisiteAll", "prerequisiteAny")
PATS = careerlib.skill_patterns(careerlib.skill_labels(html, json.loads(trj)))
def derived(k):
    """affected_skill and affected_skill_group from the file's description (careerlib.talent_skills / talent_groups)."""
    text = careerlib.normalise(tree[k]["description"])
    return careerlib.talent_skills(CK, k, text, PATS), careerlib.talent_groups(text)
def target_of(k):
    m = mp[k]
    if k in live:
        t = {f: v for f, v in live[k].items()}
    else:
        t = {"name_key": f"career_{CK}_{k}-u", "rule_text_key": f"career_{CK}_{k}_rules-u"}
    t["type"] = {"economy": m["economy"], "tags": [careerlib.tag_key(x) for x in tree[k]["tags"]]}
    sk, gr = derived(k)
    t["affected_skill"] = sk
    if gr: t["affected_skill_group"] = gr[0]
    else: t.pop("affected_skill_group", None)
    for f in ("tier", "cost", "capstone", "usage_limit"): t[f] = m[f]
    t["strain"] = m.get("strain") or ""   # composite Strain is held for the rules author: absent in mapped.json means blank
    if m.get("usage_tracker"): t["usage_tracker"] = m["usage_tracker"]
    else: t.pop("usage_tracker", None)
    if m.get("usage_group"): t["usage_group"] = m["usage_group"]   # not used by Veil Dancer
    else: t.pop("usage_group", None)
    as_list = lambda p: [p] if isinstance(p, str) and p else ([] if not p else list(p))
    for f in PRE:
        if f in m:
            # an OR pair whose members are unchanged keeps the live order (the file lists Auto-Repair's pair the other way round); the order shows only in the row's prerequisite span
            if k in live and f == "prerequisite" and len(as_list(m[f])) > 1 and sorted(as_list(live[k].get(f))) == sorted(as_list(m[f])): t[f] = live[k][f]
            else: t[f] = m[f]
        else: t.pop(f, None)
    t.setdefault("prerequisite", "")
    return t
target = {k: target_of(k) for k in mp}
assert not any("prerequisiteAny" in t for t in target.values()), "tier counts are not used by this career (the two live tier-1-any gates are dropped)"
assert not any("prerequisiteAll" in t for t in target.values()), "AND lists are not used by this career"
assert all(len(t["prerequisite"]) == 2 for t in target.values() if isinstance(t["prerequisite"], list)), ("OR lists here are pairs", {k: t["prerequisite"] for k, t in target.items() if isinstance(t["prerequisite"], list)})
assert all(not tree[k]["tags"] for k in tree), "the file lists no tags for this career"
assert all(len(derived(k)[1]) <= 1 for k in tree)
order = sorted(target, key=lambda k: (target[k]["tier"], k))

# every field-level change, printed so a surprise is visible
changes = {}
for k in sorted(live):
    if k not in target: continue
    d = {f: (live[k].get(f), target[k].get(f)) for f in set(live[k]) | set(target[k]) if live[k].get(f) != target[k].get(f)}
    if d: changes[k] = d
DERIVED = {"type", "affected_skill", "affected_skill_group"}
EXPECT = {"interception_cut": {"strain"}, "slip_the_gap": {"prerequisite", "prerequisiteAny", "usage_limit"}, "steel_reflex": {"prerequisite", "prerequisiteAny", "usage_limit"},
	"breath_before_the_cut": {"strain", "usage_limit"}, "draw_cut": {"strain", "usage_limit"}, "hold_the_line": {"prerequisite", "usage_limit"}, "stillness_in_motion": {"prerequisite"},
	"ghost_step": {"strain"}, "no_second_strike": {"usage_limit"}, "steel_calm": {"strain", "usage_limit"}, "duelmasters_claim": {"prerequisite"}}
ECON = {"combat_rhythm", "counterguard_precision", "draw_cut", "final_cut_doctrine", "flow_reversal", "ghost_step", "ghost_walk", "last_breath", "measured_finality", "moment_severed", "no_second_strike", "posture_breaker"}
for k, d in sorted(changes.items()):
    if d: print("  change", k, {f: v for f, v in d.items() if f not in DERIVED})
# the economy change shows in `type`; the tag change (every kept talent held a hand-written tag, the file has none) is expected on all of them
got = {k: set(d) - DERIVED for k, d in changes.items() if set(d) - DERIVED}
assert got == {k: v - {"type"} for k, v in EXPECT.items() if v - {"type"}}, ("structural change set differs", got)
assert {k for k in live if k in target and live[k]["type"]["economy"] != target[k]["type"]["economy"]} == ECON, "economy change set differs"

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
# Known pre-existing drift: Field Constructor's live prerequisite is a one-element list written [ "a" ]; it is rewritten here as the string every other single prerequisite uses.
body_norm = re.sub(r'prerequisite: \[ ("[^"]+") \]', r'prerequisite: [\1]', body_norm)
# Known pre-existing drift: two live capstone entries (burn_vector_gambit, swarm_logic_override) write affected_skill as ["drone_operation"] with no inner spaces,
# where every other Pilot entry writes [ "drone_operation" ]. Both lose that skill here and are regenerated; only this exact shape is normalised.
body_norm = re.sub(r'affected_skill: \[("[^"]+")\],', r'affected_skill: [ \1 ],', body_norm)
# Known pre-existing drift: four live capstone entries (final_knife, shatterpoint_strike, silent_collapse, unerring_step) write affected_skill as [<TAB>"x" ] with a tab after the bracket
# where every other entry writes [ "x" ]. All four are regenerated here; only that exact shape is normalised.
body_norm = re.sub(r'affected_skill: \[\t("[^"]+")', r'affected_skill: [ \1', body_norm)
# (the OR-list normaliser below is a no-op for Bioforged: no live list is written that way)
print("  DataMap lines normalised before the round-trip check:", len(body.split("\n")) - len(body_norm.split("\n")) + body.count("// OR"))
import difflib
if "\n".join(old_entries) != body_norm: print("\n".join(list(difflib.unified_diff(body_norm.split("\n"), "\n".join(old_entries).split("\n"), "live", "emit", lineterm=""))[:40]))
assert "\n".join(old_entries) == body_norm, "DataMap round-trip failed for the live Shadowblade talents"
new_entries = [dm_entry(k, target[k], i == len(order) - 1, spaced) for i, k in enumerate(order)]
ret = []
for i, k in enumerate(retired):
    t = live[k]
    ret.append(f'\t\t\t{k}: {{ name_key: "{t["name_key"]}", tier: {t["tier"]}, cost: {t["cost"]}, usage_limit: "{t["usage_limit"]}" }}' + ("," if i < len(retired) - 1 else ""))
ret_block = "\n\t\t},\n\t\tretired_talents: {\n" + "\n".join(ret)
new_reg = reg[:ts] + "\n".join(new_entries) + (ret_block if retired else "") + reg[te:]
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
assert '"career_talent_and-u"' in trj, "AND separator key shipped with the Soul Forger build"
assert '"changelog_detail_retired-u"' in trj, "retired-detail key shipped with the Codeweaver build"
for k in retired:
    key = f"career_{CK}_{k}_rules-u"
    m = re.search(r'^\t"' + re.escape(key) + r'": ".*",?\n', trj, re.M); assert m, key
    assert m.group(0).endswith(",\n"), "retired rules line is the last key"
    trj = trj.replace(m.group(0), "", 1)
names = {k: json.loads(re.search(r'^\t"' + re.escape(target[k]["name_key"]) + r'": (".*"),?$', trj, re.M).group(1)) for k in target}
n_rules = 0
label_of = lambda t: json.loads(re.search(r'^\t"tag_' + re.escape(t) + r'-u": (".*"),?$', trj, re.M).group(1))
for k in order:
    x = dict(tree[k]); key = f"career_{CK}_{k}_rules-u"
    m = re.search(r'^\t"' + re.escape(key) + r'": (".*"),?$', trj, re.M); assert m, key
    new = careerlib.normalise(careerlib.rules_text(x, label_of))
    assert "\n" not in new, f"unexpected paragraph breaks in {k}"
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
# Icon's live capstone rows use the plain row class and the checkbox class sheet-capstone-checkbox, which is the class the capstone-lock CSS (ghost_of_arcadia.css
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
tiers = [1, 2, 3, 4, 5]   # no talent changes tier, so ascending order cannot find a row twice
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
            # Known pre-existing drift: a live row comment may differ from the emitter.
            # Comment-only. Both are checked to name the same key and cost, and the row below the comment must equal the emitter exactly.
            assert re.search(r"\| key: career_" + CK + "_" + k + r" \| cost: " + str(live[k]["cost"]) + r" XP \|", c_live), f"row comment names another talent: {k}"
            if rest_live != rest_emit:
                # Known pre-existing drift: the live prerequisite SPANS of a few rows list an OR pair in a different order than the data.
                # Stormweaver's live row COMMENTS say "cadence: none" for every talent, whatever the data holds; comment-only, regenerated.
                # Known pre-existing drift: Dead Man Walking's live checkbox writes class before name; the attribute order is cosmetic and the row is regenerated.
                head = lambda s: re.sub(r'<input type="checkbox" class="([^"]+)" name="([^"]+)" value="1"/>', r'<input type="checkbox" name="\2" value="1" class="\1"/>', re.sub(r"\| cadence: \w+ \|", "| cadence: N |", s.split("\n" + "\t" * (ind + 1) + '<span class="sheet-career-talent-prereq"')[0]))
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
        strip = lambda t: re.sub(r"\(\d+ XP, \w*\)", "(N)", t)
        assert strip(html[ia:ib]) == strip(old_idx + indent), f"INDEX lists different keys or layout: tier {tier}"
        INDEX_DRIFT.append((tier, [l.strip() for l in set(html[ia:ib].split("\n")) ^ set((old_idx + indent).split("\n")) if l.strip()]))
    html = html[:ia] + "".join(f"{indent}<!-- - career_{CK}_{k} ({target[k]['cost']} XP, {cad_of(target[k])}) -->\n" for k in new_keys) + indent + html[ib:]

print("  kept rows whose live prerequisite spans differed from the data (regenerated):", sorted(PREREQ_DRIFT))
print('  PREREQ_DRIFT', sorted(PREREQ_DRIFT))
for t_, lines_ in INDEX_DRIFT: print(f"  tier {t_} INDEX comment held stale cadences (regenerated):", lines_)

# ------------------------------------------------------------------ tracker
# Known pre-existing drift: Street Ronin's two tracker blocks open with "<!-- Tracker INDEX: Street Ronin (cad) -->" where every other career writes
# "<!-- Tracker Career Talent INDEX (cad) -->", so the shared locator cannot find them (same shape as Marksman). Comment-only; normalised to the standard header here (the block is regenerated below).
for cad_ in ("scene", "session"):
    html = sub(html, f"<!-- Tracker INDEX: Street Ronin ({cad_}) -->", f"<!-- Tracker Career Talent INDEX ({cad_}) -->", f"street ronin {cad_} INDEX header")
T7 = "\t" * 7
CLS = lambda t: t.replace(f"sheet-{CK}-", f"sheet-{CK.replace('_', '-')}-")   # live tracker classes use hyphens in the career part here (as Veil Dancer and Spirit Warden)
for cad in ("scene", "session"):
    loc = find_tracker_block(html, cad, CK); assert loc, cad
    # The shared locator can run on past this career's last row when the rows that follow have no INDEX header.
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
        # Known pre-existing drift: the live scene block ends its INDEX with a shorter divider comment than the emitter writes (comment-only); regenerated.
        fx = lambda l: re.sub(r"<!-- =+ -->", "<!-- = -->", l) if re.fullmatch(r"\s*<!-- =+ -->", l) else re.sub(r"attrs: .*? \| i18n", "attrs: N | i18n", re.sub(r"Tracker Career Talent: .*? \| key", "Tracker Career Talent: N | key", re.sub(r"\(\d+ XP, ", "(N XP, ", re.sub(r"cost: \d+ XP", "cost: N XP", l))))   # the live comment names are hand-cased; the live attrs list omits the attr_ prefix
        if sorted(map(fx, gl)) != sorted(map(fx, el)):
            from collections import Counter
            cg, ce = Counter(map(fx, gl)), Counter(map(fx, el))
            print("  ONLY LIVE:", [l.strip()[:150] for l in (cg - ce).elements()][:8]); print("  ONLY EMIT:", [l.strip()[:150] for l in (ce - cg).elements()][:8])
        assert sorted(map(fx, gl)) == sorted(map(fx, el)), f"tracker {cad}: live block holds different lines than the emitter would write"
        drift = len(set(gl) ^ set(el)) // 2
        print(f"  tracker {cad}: {drift} comment lines carry stale XP figures in the live file; regenerated")
    new = CLS(tracker_block(CK, target, names, cad, T7)); assert new, cad
    for k_ in (k for k in target if target[k]["usage_limit"] == cad and target[k].get("usage_tracker") == "counter"):
        new = sub(new, f"<!-- - career_{CK}_{k_} ({target[k_]['cost']} XP, {cad}) -->", f"<!-- - career_{CK}_{k_} ({target[k_]['cost']} XP, {cad}, counter) -->", f"counter index {k_}")
    html = html[:loc[0]] + new + html[loc[1]:]

# ------------------------------------------------------------------ CSS reveal blocks
def reveal(k): return f'.ui-dialog .tab-content .charsheet input[name="attr_show_{CK}_{k}"][value="1"] ~ .sheet-{CK.replace("_", "-")}-{dash(k)}'
NM = "Street Ronin"
for cad, title in (("scene", "Scene"), ("session", "Session")):
    hm = re.findall(r"/\* Career Talent Tracker - " + NM + " - " + title + r"( \(alphabetized\))? \*/\n", css); assert len(hm) == 1, (title, hm)
    h = f"/* Career Talent Tracker - {NM} - {title}{hm[0]} */\n"; assert css.count(h) == 1, h
    s_ = css.index(h) + len(h); e = css.index(" {\n\tdisplay: flex;\n}\n", s_)
    old_sel = [re.sub(r"\s+~ ", " ~ ", x).rstrip() for x in css[s_:e].replace(", \n", ",\n").split(",\n")]
    assert sorted(old_sel) == sorted(reveal(k) for k in live if live[k]["usage_limit"] == cad), f"css {cad} round-trip"
    sel = [reveal(k) for k in sorted(target) if target[k]["usage_limit"] == cad]
    css = css[:s_] + ",\n".join(sel) + css[e:]

# ------------------------------------------------------------------ Roll20 CSS filter
# Roll20 throws the whole stylesheet out when the bare word "this" appears in a rule (hyphens are word boundaries to its filter; see the Icon build).
assert not careerlib.roll20_unsafe(css), ("the CSS would hold a word Roll20 rejects", careerlib.roll20_unsafe(css))
assert not careerlib.roll20_unsafe("".join(".%s{}" % c for c in re.findall(r'sheet-' + CK + r'-[\w-]+', html))), "a tracker class holds a word Roll20 rejects"

# ------------------------------------------------------------------ write
for name, t in (("ghost_of_arcadia.html", html), ("ghost_of_arcadia.css", css), ("translation.json", trj)):
    t = t.replace("\n", "\r\n"); assert t.count("\r\n") == t.count("\n")
    open(os.path.join(OUT, name), "w", encoding="utf8", newline="").write(t)
json.loads(trj)
print("ok")
