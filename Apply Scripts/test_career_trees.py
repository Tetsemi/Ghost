#!/usr/bin/env python3
"""A migrated career must equal GoA_Talent_Trees.json under the generator's mapping.
usage: python3 -I test_career_trees.py <html> <translation.json> <trees.json> <gen_career_trees.py> <dump_cdm.js>
MIGRATED lists the careers already moved to the 2026-11-01 trees; add a career here in the commit that migrates it."""
import json, re, subprocess, sys, tempfile, os
html, trj, trees, gen, dump = sys.argv[1:6]
MIGRATED = ["combat_medic", "codeweaver", "dreamshaper", "gravesinger", "mindbender", "sigilbound", "soulmender", "stormweaver", "veil_dancer", "arcane_gunslinger", "bioforged", "hexbreaker", "soul_forger", "icon", "investigator", "slicer", "spirit_warden", "combat_engineer", "faceman", "marksman", "operator", "pathfinder", "pilot", "shadowblade", "street_ronin", "vanguard"]
fails = []
def check(name, ok, detail=""):
    print(("ok   " if ok else "FAIL ") + name + ("" if ok else f"  {detail}"))
    if not ok: fails.append(name)
tmp = tempfile.mkdtemp()
cdm = os.path.join(tmp, "cdm.json"); mp = os.path.join(tmp, "mapped.json")
subprocess.run(["node", dump, html, cdm], check=True, capture_output=True)
subprocess.run([sys.executable, "-I", gen, trees, cdm, mp], check=True, capture_output=True)
sheet = json.load(open(cdm, encoding="utf8")); mapped = json.load(open(mp, encoding="utf8"))
tr = json.load(open(trj, encoding="utf8"))
raw = {}
for c in json.load(open(trees, encoding="utf8"))["careers"]:
    raw[c["name"]] = {x["id"].split(".")[-1]: x for t in c["tiers"] for x in t["talents"]}
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import careerlib
_H = open(html, encoding="utf8", newline="").read()
_m = re.search(r"const careerTagMap\s*=\s*\{(.*?)\n\};", _H, re.S)
sheet_tagmap = dict(re.findall(r'(\w+):\s*\{\s*label_key:\s*"([^"]+)"', _m.group(1)))
LABELS = careerlib.skill_labels(_H, tr); PATS = careerlib.skill_patterns(LABELS)
def named(g, text):
    """Independent of the matcher: does the text carry this skill's label, its spaced-out form, a spelled variant or its school name?"""
    n = LABELS[g]; m = re.search(r"\((.*)\)", n); alts = [n, n.replace(" (", "("), {"security": "Security Systems", "throw": "Thrown Weapon", "unarmed": "Unarmed Combat", "arcanotech": "Arcanotech"}.get(g, n)]
    if m: alts.append(m.group(1))
    return any(a in text for a in alts)
def canon(p): return tuple(sorted([p] if isinstance(p, str) and p else ([] if not p else p)))
for ck in MIGRATED:
    st, mt = sheet[ck]["talents"], mapped[ck]["talents"]
    check(f"{ck}: same talent keys", set(st) == set(mt), f"sheet-only {sorted(set(st)-set(mt))} file-only {sorted(set(mt)-set(st))}")
    check(f"{ck}: source is 3.x", sheet[ck]["source"]["version"].startswith("3."), sheet[ck]["source"])
    rawc = raw[sheet[ck]["name"]]
    rawc = dict(rawc)
    if "be_havioral_read" in mt and "behavioral_read" in rawc: rawc["be_havioral_read"] = rawc["behavioral_read"]   # sheet key kept on purpose: Roll20 restricts the word behavior (gen_career_trees.KEEP_SHEET_KEY)
    for k, m in mt.items():
        s = st.get(k)
        if not s: continue
        for f, a, b in [("tier", m["tier"], s["tier"]), ("cost", m["cost"], s["cost"]), ("capstone", m["capstone"], s["capstone"]),
                        ("economy", m["economy"], s["type"]["economy"]), ("strain", m["strain"] or "", s["strain"]), ("usage_limit", m["usage_limit"], s["usage_limit"]),
                        ("usage_tracker", m.get("usage_tracker"), s.get("usage_tracker")), ("usage_group", m.get("usage_group"), s.get("usage_group")),
                        ("usage_max", m.get("usage_max"), s.get("usage_max")), ("usage_pool", m.get("usage_pool"), s.get("usage_pool")), ("usage_first_free", m.get("usage_first_free"), s.get("usage_first_free")),
                        ("prerequisite", canon(m.get("prerequisite")), canon(s.get("prerequisite"))),
                        ("prerequisiteAll", canon(m.get("prerequisiteAll")), canon(s.get("prerequisiteAll"))),
                        ("prerequisiteAny", m.get("prerequisiteAny"), s.get("prerequisiteAny"))]:
            check(f"{ck}.{k}: {f}", a == b, f"file {a!r} sheet {b!r}")
        check(f"{ck}.{k}: name_key and rule_text_key follow the career_<career>_<key> convention", s["name_key"] == f"career_{ck}_{k}-u" and s["rule_text_key"] == f"career_{ck}_{k}_rules-u", f"{s['name_key']} {s['rule_text_key']}")
        txt = tr[s["rule_text_key"]]; x = rawc[k]
        check(f"{ck}.{k}: rules text carries the file's description (Arcanotech spelling)", txt.endswith(" — " + careerlib.normalise(x["description"])))
        body_txt = txt.split(" \u2014 ", 1)[1]
        got_sk = sorted(s.get("affected_skill") or [])
        check(f"{ck}.{k}: affected_skill equals the skills the description names", got_sk == careerlib.talent_skills(ck, k, body_txt, PATS), f"sheet {got_sk} text {careerlib.talent_skills(ck, k, body_txt, PATS)}")
        check(f"{ck}.{k}: every listed skill is a skillDataMap key named in the description", all(g in LABELS and named(g, body_txt) for g in got_sk), got_sk)
        got_gr = s.get("affected_skill_group") or []; got_gr = sorted([got_gr] if isinstance(got_gr, str) else got_gr)
        check(f"{ck}.{k}: affected_skill_group equals the groups the description names", got_gr == careerlib.talent_groups(body_txt), f"sheet {got_gr} text {careerlib.talent_groups(body_txt)}")
        want_tags = [careerlib.tag_key(t) for t in x["tags"]]
        check(f"{ck}.{k}: type.tags equals the file's tags, in order", s["type"].get("tags") == want_tags, f"file {want_tags} sheet {s['type'].get('tags')}")
        tag_lbl = lambda t: tr[sheet_tagmap[t]]
        check(f"{ck}.{k}: rules header is generated from the entry", txt == careerlib.normalise(careerlib.rules_text({"activation": x["activation"], "tags": x["tags"], "cost": x["cost"], "usage": x["usage"], "description": x["description"]}, tag_lbl)), txt[:120])
        check(f"{ck}.{k}: rules text carries the file's activation, cost and usage",
              txt.startswith("Type: " + x["activation"]) and f" • Cost: {'—' if x['cost']=='None' else x['cost']} • Usage: {x['usage']} — " in txt)

# every declared affected_skill exclusion must still be doing work: the excluded skill matches the talent's text, and the talent exists
for (ck_, tk_), (skills_, why_) in careerlib.SKILL_EXCLUDE.items():
    t_ = sheet[ck_]["talents"].get(tk_)
    check(f"exclusion {ck_}.{tk_} still applies to a live talent", t_ is not None)
    if t_:
        names = set(careerlib.skills_in(tr[t_["rule_text_key"]].split(" \u2014 ", 1)[1], PATS))
        check(f"exclusion {ck_}.{tk_} names a skill the text still matches ({why_[:40]})", skills_ <= names, f"{sorted(skills_)} vs {sorted(names)}")

# ---------------------------------------------------------------- four-layer lockstep for each migrated career
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import careerlib
from careerlib import tracker_block, find_tracker_block, dash
_dash0 = careerlib.dash
H = open(html, encoding="utf8", newline="").read().replace("\r\n", "\n")
C = open(os.path.splitext(html)[0] + ".css", encoding="utf8", newline="").read().replace("\r\n", "\n")
UNDERSCORE_KEY_CLASS = {"bioforged", "hexbreaker", "soul_forger"}   # its live tracker classes and CSS reveal selectors keep the underscored talent key (sheet-bioforged-adaptive_stance); every other career dashes it
HYPHEN_CLASS = {"veil_dancer", "spirit_warden", "street_ronin"}   # the live Veil Dancer, Spirit Warden and Street Ronin tracker classes and CSS reveal selectors use a hyphen in the career part (sheet-veil-dancer-); every other career keeps the underscore
# Roll20 throws the whole stylesheet out when a rule holds the word "this" (hyphens are word boundaries to its filter), so Icon's tracker class for This Moment Will Be Remembered is
# spelled th-is, in the tracker row and in its reveal selector. validate_presets.py R3 guards the CSS side; here the emitter's expectation is respelled the same way.
ROLL20_CLASS = {"sheet-icon-this-moment-will-be-remembered": "sheet-icon-th-is-moment-will-be-remembered"}
def r20(text):
    for g, w in ROLL20_CLASS.items(): text = text.replace(g, w)
    return text
NO_VALUE_ATTR = {"hexbreaker", "soul_forger"}   # its live session checkboxes carry no value attribute, but its counter talents' INDEX lines end ", counter"
KEEPS_VALUE_ATTR = {"arcane_gunslinger", "bioforged"}   # its live session checkboxes carry value="1" and its counter talents' INDEX lines end ", counter"; the migration keeps both
def counter_index(ck, cad_, text):
    for k, t in sheet[ck]["talents"].items():
        if t["usage_limit"] == cad_ and t.get("usage_tracker") == "counter":
            text = text.replace(f"career_{ck}_{k} ({t['cost']} XP, {cad_}) -->", f"career_{ck}_{k} ({t['cost']} XP, {cad_}, counter) -->")
    return text
def live_adjust(ck, cad_, text):
    if cad_ == "session" and ck not in NO_VALUE_ATTR: text = re.sub(r'(name="attr_used_session_' + ck + r'_\w+")( class="sheet-tracker-checkbox")', r'\1 value="1"\2', text)
    return counter_index(ck, cad_, text)
def lockstep(ck):
    global dash
    dash = careerlib.dash = (lambda k: k) if ck in UNDERSCORE_KEY_CLASS else _dash0
    cls_ck = ck.replace("_", "-") if ck in HYPHEN_CLASS else ck
    talents = sheet[ck]["talents"]; retired = sheet[ck].get("retired_talents", {})
    cad = lambda t: t["usage_limit"] or "none"
    check(f"{ck}: no key is both live and retired", not (set(talents) & set(retired)))
    for k, r in retired.items():
        check(f"{ck}.{k}: retired entry carries name_key/tier/cost/usage_limit", all(f in r for f in ("name_key", "tier", "cost", "usage_limit")), r)
        check(f"{ck}.{k}: retired name key kept for the change log", r["name_key"] in tr)
        check(f"{ck}.{k}: retired rules text removed", f"career_{ck}_{k}_rules-u" not in tr)
        check(f"{ck}.{k}: no markup survives (row, tracker, css, attr)", not re.search(rf"(attr_(?:show_|used_\w+?_)?{ck}_{k}\b|career_{ck}_{k}_rules-u|sheet-{ck}-{dash(k)}\b|sheet-{ck.replace('_', '-')}-{dash(k)}\b|key: career_{ck}_{k} )", H + C))
    for k, t in talents.items():
        rows = re.findall(rf"<!-- Career Talent: [^\n]*? \| key: career_{ck}_{k} \| cost: (\d+) XP \| cadence: (\w+) \|", H)
        check(f"{ck}.{k}: exactly one Careers-tab row", len(rows) == 1, rows)
        if len(rows) == 1: check(f"{ck}.{k}: row comment states cost and cadence", rows[0] == (str(t["cost"]), cad(t)), rows)
        m = re.search(rf'key: career_{ck}_{k} \|[^\n]*-->\n[^\n]*\n(.*?)\n\t+</div>', H, re.S)
        body = m.group(1) if m else ""
        want = t.get("prerequisite"); want = [want] if isinstance(want, str) and want else (want or [])
        want_all = t.get("prerequisiteAll") or []; want = want + want_all
        got = re.findall(rf'data-i18n="career_{ck}_(\w+?)-u"', body.split("sheet-career-talent-description")[1] if "sheet-career-talent-description" in body else "")
        got = [g for g in got if g != k and not g.endswith("_rules")]
        check(f"{ck}.{k}: prerequisite spans name the same talents as the data", sorted(got) == sorted(want), f"markup {got} data {want}")
        pb = body.split("sheet-career-talent-description")[1] if "sheet-career-talent-description" in body else ""
        check(f"{ck}.{k}: an AND list is joined by the 'and' separator and an OR pair by 'or'", ("career_talent_and-u" in pb) == bool(want_all) and ("career_talent_or-u" in pb) == (len(want) - len(want_all) >= 2), f"and={'career_talent_and-u' in pb} or={'career_talent_or-u' in pb}")
        a = t.get("prerequisiteAny"); has_any = f"career_talent_any_one_tier{a['tier']}_talent-u" in body if a else "career_talent_any_one_tier" in body
        check(f"{ck}.{k}: Any-Tier-N span present iff prerequisiteAny", has_any == bool(a))
        check(f"{ck}.{k}: enable flag present iff the talent has a prerequisite", (f'name="attr_{ck}_{k}_enabled"' in body) == bool(want or a))
        for key in (t["name_key"], t["rule_text_key"]): check(f"{ck}.{k}: translation key {key}", key in tr)
    for tier in sorted({t["tier"] for t in talents.values()}):
        ih = f"CAREER {ck.upper().replace(chr(95), chr(32))} TALENTS: INDEX (Tier {tier})"; i = H.index(ih); blk = H[i:H.index("<!-- ====", i + 120)]
        listed = re.findall(rf"career_{ck}_(\w+?) \((\d+) XP, (\w+)\)", blk)
        exp = sorted((k, str(t["cost"]), cad(t)) for k, t in talents.items() if t["tier"] == tier)
        check(f"{ck}: tier {tier} INDEX lists exactly the tier's talents with cost and cadence", listed == exp, f"{listed} vs {exp}")
    for c_ in ("scene", "session"):
        loc = find_tracker_block(H, c_, ck)
        if loc:   # the locator runs on through un-migrated careers that have no INDEX header yet (Soul Forger); keep only this career's rows
            seg = H[loc[0]:loc[1]]; cbs = [m.start() for m in re.finditer(r'name="attr_used_' + c_ + "_" + ck + r'_\w+"', seg)]
            if cbs: loc = (loc[0], loc[0] + seg.index("</div>\n\n", cbs[-1]) + len("</div>\n\n"))
        want_keys = sorted(k for k, t in talents.items() if t["usage_limit"] == c_)
        check(f"{ck}: {c_} tracker block exists iff a talent has that cadence", bool(loc) == bool(want_keys))
        if loc:
            names_ = {k: tr.get(t["name_key"], k) for k, t in talents.items()}
            check(f"{ck}: {c_} tracker block holds exactly the emitter's lines (row order is not asserted)", sorted(H[loc[0]:loc[1]].split("\n")) == sorted(r20((counter_index if re.search(rf"career_{ck}_\w+ \(\d+ XP, {c_}, counter\) -->", H) else (lambda a_, b_, t_: t_))(ck, c_, tracker_block(ck, talents, names_, c_, "\t" * 7).replace(f"sheet-{ck}-", f"sheet-{cls_ck}-"))).split("\n") if ck not in KEEPS_VALUE_ATTR | NO_VALUE_ATTR else live_adjust(ck, c_, tracker_block(ck, talents, names_, c_, "\t" * 7).replace(f"sheet-{ck}-", f"sheet-{cls_ck}-")).split("\n")))
        title = c_.capitalize(); hh = next((h_ for h_ in (f"/* Career Talent Tracker - {sheet[ck]['name']} - {title} */\n", f"/* Career Talent Tracker \u2014 {sheet[ck]['name']} \u2014 {title} */\n") if h_ in C), "") or (lambda m_: m_.group(0) if m_ else "")(re.search(r"/\* Career Talent Tracker - " + re.escape(sheet[ck]["name"]) + " - " + title + r"[^\n]*\*/\n", C))   # a header may carry a suffix, as Slicer Scene does ("(alphabetized)")
        if hh:
            s0 = C.index(hh) + len(hh); sel = C[s0:C.index(" {\n\tdisplay: flex;\n}\n", s0)].split(",\n")
            got = sorted(re.search(r'attr_show_' + ck + r'_(\w+)"', x).group(1) for x in sel)
            check(f"{ck}: {c_} CSS reveal rules match the cadence list", got == want_keys, f"{got} vs {want_keys}")
            bad = []
            for x in sel:
                m_ = re.search(r'attr_show_' + ck + r'_(\w+)"\]\[value="1"\] ~ \.(sheet-[\w-]+)', x)
                want_cls = r20(f"sheet-{cls_ck}-{m_.group(1) if ck in UNDERSCORE_KEY_CLASS else dash(m_.group(1))}")
                if not m_ or m_.group(2) != want_cls or not re.search(re.escape(want_cls) + r"\s*(?:\{.*)?$", x.strip()): bad.append(x.strip()[-60:])
            check(f"{ck}: {c_} CSS reveal selectors end in the class the tracker row carries", not bad, str(bad))
        else: check(f"{ck}: {c_} CSS block absent only when no talent has that cadence", not want_keys)
    for k, t in talents.items():
        if t.get("usage_tracker") == "counter":
            check(f"{ck}.{k}: counter talent has its _uses input", f'name="attr_used_{t["usage_limit"]}_{ck}_{k}_uses"' in H)
    bad_pool = [k for k, t in talents.items() if (f'name="attr_used_{t["usage_limit"]}_{ck}_{k}_pool"' in H) != bool(t.get("usage_pool"))]
    check(f"{ck}: a pool input exists exactly when the talent declares usage_pool", not bad_pool, str(bad_pool))
for ck in MIGRATED: lockstep(ck)
print(f"\nFAIL — {len(fails)} failure(s)" if fails else f"\nPASS — {len(MIGRATED)} migrated career(s) match the trees file")
sys.exit(1 if fails else 0)
