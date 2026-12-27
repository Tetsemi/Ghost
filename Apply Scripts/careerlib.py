"""Shared emitters and locators for career talent markup. All text is LF here; callers convert."""
import re, json

# Roll20's security filter throws the whole stylesheet out when a rule holds one of these words (found with "this" 2026-12-07 and "window" 2026-12-08;
# the full known list is data:, eval, cookie, window, parent, this, behaviour, behavior, expression, moz-binding). A hyphen is a word boundary to it and an
# underscore is not, except for eval, which is forbidden anywhere inside a name. A class built from a talent key is respelled here so no emitter can write one.
# validate_presets.py R3 is the independent check on the finished CSS and markup.
ROLL20_BANNED = {"this": "th-is", "window": "win_dow", "parent": "par_ent", "cookie": "coo_kie", "behavior": "be_havior", "behaviour": "be_haviour", "expression": "ex_pression"}
def dash(k):
    s = k.replace("_", "-").replace("eval", "ev_al")
    for w, safe in ROLL20_BANNED.items(): s = re.sub(r"(?<![A-Za-z0-9_])" + w + r"(?![A-Za-z0-9_])", safe, s)
    return s
def roll20_unsafe(css):
    """The banned words found in the CSS outside comments, as (word, context) pairs."""
    code = re.sub(r"/\*.*?\*/", "", css, flags=re.S)
    out = [(w, code[max(0, m.start() - 40):m.end() + 20]) for w in ROLL20_BANNED for m in re.finditer(r"(?<![A-Za-z0-9_])" + w + r"(?![A-Za-z0-9_])", code)]
    out += [("eval", code[max(0, m.start() - 40):m.end() + 20]) for m in re.finditer("eval", code)] + [(w, "") for w in ("data:", "moz-binding") if w in code]
    return out

def cadence_of(t):
    ul = t.get("usage_limit")
    if isinstance(ul, list): return None  # not used by careers
    return ul or "none"

def tracker_row(ck, key, t, name, T):
    cad = t["usage_limit"]; counter = t.get("usage_tracker") == "counter"
    c = f"career_{ck}_{key}"
    out = [f'{T}<!-- Tracker Career Talent: {name} | key: {key} | cost: {t["cost"]} XP | cadence: {cad}' + (" | tracker: counter" if counter else "") +
           f' | attrs: attr_show_{ck}_{key}, attr_used_{cad}_{ck}_{key} | i18n: {c}-u -->',
           f'{T}<input type="hidden" name="attr_show_{ck}_{key}"/>',
           f'{T}<div class="sheet-tracker-item sheet-tracker-{cad} sheet-{ck}-{dash(key)}">',
           f'{T}\t<input type="checkbox" name="attr_used_{cad}_{ck}_{key}" class="sheet-tracker-checkbox"/>',
           f'{T}\t<span class="sheet-tracker-label" data-i18n="{c}-u"></span>']
    if counter:
        out.append(f'{T}\t<input type="number" name="attr_used_{cad}_{ck}_{key}_uses" class="sheet-tracker-counter" value="0" min="0" step="1"/>')
        if t.get("usage_pool"):
            # the pool the counter buys (Warded Advance): a second number the player lowers by hand, hidden until the box is ticked
            out.append(f'{T}\t<span class="sheet-tracker-pool-label" data-i18n="tracker_pool-u"></span>')
            out.append(f'{T}\t<input type="number" name="attr_used_{cad}_{ck}_{key}_pool" class="sheet-tracker-counter sheet-tracker-pool" value="0" min="0" step="1"/>')
    out.append(f'{T}</div>')
    return "\n".join(out)

def tracker_block(ck, talents, names, cad, T):
    keys = sorted(k for k, t in talents.items() if t.get("usage_limit") == cad)
    if not keys: return ""
    head = [f"{T}<!-- Tracker Career Talent INDEX ({cad}) -->"]
    head += [f"{T}<!-- - career_{ck}_{k} ({talents[k]['cost']} XP, {cad}) -->" for k in keys]
    head += [f"{T}<!-- ======================================================================= -->", ""]
    rows = []
    for k in keys:
        rows.append(tracker_row(ck, k, talents[k], names[k], T)); rows.append("")
    return "\n".join(head + rows) + "\n"

def group_span(html, cad):
    a = html.index(f"<!-- Career Talents ({cad}) -->")
    nxt = [html.find(m, a + 10) for m in ("<!-- Career Talents (", )]
    b = html.index("\n\t\t\t\t\t</div>\n", html.index('sheet-tracker-group-body', a))  # provisional; refined by caller
    return a

def find_tracker_block(html, cad, ck):
    """(start, end) of the career's INDEX+rows block inside the Career Talents (cad) tracker group, or None."""
    g = html.index(f"<!-- Career Talents ({cad}) -->")
    nxtg = html.find("<!-- Career Talents (", g + 10)
    gend = nxtg if nxtg != -1 else len(html)
    idx = f"<!-- Tracker Career Talent INDEX ({cad}) -->"
    starts = []; p = g
    while True:
        p = html.find(idx, p, gend)
        if p == -1: break
        starts.append(p); p += 10
    for n, s in enumerate(starts):
        line_start = html.rfind("\n", 0, s) + 1
        nxt_line = html[html.index("\n", s) + 1: html.index("\n", html.index("\n", s) + 1)]
        if f"career_{ck}_" in nxt_line:
            e = starts[n + 1] if n + 1 < len(starts) else None
            if e is None:
                # last block of the group: ends after its last row
                last = max(m.end() for m in re.finditer(r"(?<=\n)\t+<!-- Tracker Career Talent: .*?\n(?:.*\n)*?\t+</div>\n\n", html[s:gend]))
                e = s + last
                return line_start, e
            return line_start, html.rfind("\n", 0, e) + 1
    return None

# ---------------------------------------------------------------- DataMap entries
def js(v):
    if isinstance(v, bool): return "true" if v else "false"
    if isinstance(v, (int, float)): return str(v)
    if isinstance(v, str): return json.dumps(v, ensure_ascii=False)
    raise TypeError(v)

FIELD_ORDER = ["tier", "cost", "capstone", "name_key", "rule_text_key", "type", "strain", "usage_limit", "usage_tracker", "usage_group", "usage_max", "usage_pool", "usage_first_free",
               "affected_skill", "affected_skill_group", "affected_stat", "prerequisite", "prerequisiteAll", "prerequisiteAny"]

def detect_spaced(region):
    """Career regions differ: Codeweaver writes [ "a" ], Gravesinger ["a"]. Match the region."""
    return region.count('affected_skill: [ "') > region.count('affected_skill: ["')

def field_text(f, v, spaced=False):
    if f == "type":
        # careers store type.tags (a list). A legacy single "tag" (from a pre-2026-12-07 snapshot) becomes a one-element list.
        tags = v["tags"] if "tags" in v else ([v["tag"]] if v.get("tag") else [])
        return "{ " + f'economy: {js(v["economy"])}, tags: [' + ", ".join(js(x) for x in tags) + "] }"
    if f in ("affected_skill", "affected_skill_group", "affected_stat"):
        if isinstance(v, list):
            if not v: return "[]"
            return ("[ " + ", ".join(js(x) for x in v) + " ]") if spaced else ("[" + ", ".join(js(x) for x in v) + "]")
        return js(v)
    if f in ("prerequisite", "prerequisiteAll"):
        if isinstance(v, list): return "[" + ", ".join(js(x) for x in v) + "]"
        return js(v)
    if f == "prerequisiteAny": return "{ " + f'tier: {v["tier"]}, count: {v["count"]}' + " }"
    return js(v)

def dm_entry(key, t, last=False, spaced=False):
    unknown = set(t) - set(FIELD_ORDER)
    assert not unknown, (key, unknown)
    lines = [f"\t\t\t{key}: {{"]
    fs = [f for f in FIELD_ORDER if f in t]
    for i, f in enumerate(fs):
        lines.append(f"\t\t\t\t{f}: {field_text(f, t[f], spaced)}" + ("," if i < len(fs) - 1 else ""))
    lines.append("\t\t\t}" + ("" if last else ","))
    return "\n".join(lines)

# ---------------------------------------------------------------- tags and rules text (2026-12-07)
def tag_key(label):
    """The file's tag as a careerTagMap key: "Close-Cast" -> close_cast, "Active element" -> active_element, "V" -> v."""
    return re.sub(r"[^a-z0-9]+", "_", label.lower()).strip("_")

def rules_text(x, tag_label_of):
    """The _rules-u string for one talent of the trees file: a Type / Cost / Usage header generated from the entry,
    then the file's description. tag_label_of maps a careerTagMap key to its translated label."""
    tags = [tag_key(t) for t in x["tags"]]
    tag_part = " (" + ", ".join(tag_label_of(t) for t in tags) + ")" if tags else ""
    cost = "\u2014" if x["cost"] in ("", "None") else x["cost"]
    usage = "\u2014" if x["usage"] in ("", "None") else x["usage"]
    return f"Type: {x['activation']}{tag_part} \u2022 Cost: {cost} \u2022 Usage: {usage} \u2014 {x['description']}"

# ---------------------------------------------------------------- terminology normalisation and affected_skill
NORMALISE = [("Archanotech", "Arcanotech"), ("archanotech", "arcanotech"), ("qualifying long rest", "qualifying Full Rest")]   # career_patch_instructions.md "Normalization": the skill is Arcanotech; there is no Long Rest, ruled 2026-12-15: it is Full Rest
# Talent renames of Volume I Revision 1.2 (Todo 58, 2026-12-27), made on the sheet as label changes only: the file's descriptions still use
# the old names when they mention another talent. Only those three old names appear in a description, each in one career's text
# (Investigator, Pathfinder, Gravesinger), so a plain replacement is safe. Removed when the file is regenerated from the book (Todo 59).
NORMALISE += [("Find the Leverage", "Personal Leverage"), ("Sure Footing", "Dead Ground"), ("Shared Senses", "Through Dead Eyes")]
def normalise(text):
    for a, b in NORMALISE: text = text.replace(a, b)
    return text

# A talent's affected_skill feeds the Career Talents Skill Summary: "which of my talents might help with this skill check".
# It is derived from the description. A skill counts when the text names it as a roll, an opposed or compared roll, a bonus or
# penalty target, a replacement, or a trigger; it does not count when the name is only a category or a negation, so every
# exclusion below is declared with its reason and the test fails if an exclusion stops mattering.
SKILL_EXCLUDE = {
    ("codeweaver", "arc_sigil_link"): ({"slicing", "arcanotech"}, "'This does not replace Slicing or Archanotech checks' names what the talent does NOT help"),
    ("codeweaver", "veil_thread_tap"): ({"arcanotech"}, "'Archanotech devices' is a device category, not a check"),
    ("combat_medic", "golden_hour_doctrine"): ({"track"}, "'Track this benefit' is the verb, not the Track skill"),
    ("dreamshaper", "perfect_mask"): ({"disguise"}, "'Group Disguise' is a spell name, not a Disguise check"),
    ("gravesinger", "dead_hands"): ({"slicing"}, "'cannot ... perform Slicing' names what the servant may NOT do"),
    ("shadowblade", "draw_and_cut"): ({"throw"}, "'Throw, Move, Strike' is a technique name, not the Throw skill (matched once the label became Throw, 2026-12-23)"),
    ("soulmender", "nerve_jolt"): ({"dodge"}, "'does not affect Dodge or resistance rolls' names what the penalty does NOT touch"),
    ("veil_dancer", "borrowed_mass"): ({"throw"}, "'Redirecting Throw' is a technique name, not the Throw skill (matched once the label became Throw, 2026-12-23)"),
}
def skill_labels(html_text, translations):
    """skillDataMap key -> display name, the way the sheet shows it."""
    i = html_text.index("const skillDataMap"); seg = html_text[i:html_text.index("\nconst conditionsDataMap", i)]
    out = {m.group(1): translations[m.group(2)] for m in re.finditer(r'\n\t(\w+): \{\s*\n\s*label:\s*"([^"]+)"', seg) if m.group(2) in translations}
    out.pop("otherskill3", None); out.pop("language_own", None)   # both display as "Language(Other)" and are never named in a description
    return out
def skill_patterns(labels):
    pats = {}
    for k, n in labels.items():
        inner = (re.search(r"\((.*)\)", n) or [None, None])[1]
        alts = {n, n.replace(" (", "(")}
        if inner and k.startswith(("biology", "chemistry", "engineering", "physics", "anthropology", "archaeology")): alts.add(inner)
        if k == "security": alts.add("Security Systems")   # not bare "Security": "Security Rating" is a stat block value, not the skill
        if k == "throw": alts.add("Thrown Weapon")
        if k == "unarmed": alts.add("Unarmed Combat")
        pats[k] = [re.compile(r"(?<![\w-])" + re.escape(a) + r"(?![\w])") for a in alts]
        if inner and k.startswith("magic_"):   # "Illusion spell" is a spell category; "Technomancy casting" is the casting roll
            pats[k].append(re.compile(r"(?<![\w-])" + re.escape(inner) + r" (?:casting|roll|check|skill)(?![\w])"))
    return pats
def skills_in(text, pats):
    return sorted(k for k, ps in pats.items() if any(p.search(text) for p in ps))
def talent_skills(career, talent, text, pats):
    return sorted(set(skills_in(text, pats)) - SKILL_EXCLUDE.get((career, talent), (set(), ""))[0])

# A description that names the Perform skill GENERICALLY ("Perform roll", "Perform, Charm, or Persuade rolls", "Perform instead of") means the whole
# group, which the Skill Summary lists as "Perform (Any)". The verb ("Perform one Action") does not count, hence the roll-context lookahead.
GROUP_PATTERNS = {"etiquette": re.compile(r"(?<![\w-])Etiquette(?= (?:rolls?|checks?)\b| or |, | instead\b)|(?:\bor|,) Etiquette\b(?! \()"),
                  "perform": re.compile(r"(?<![\w-])Perform(?= (?:rolls?|checks?)\b| or |, | instead\b)|(?:\bor|,) Perform\b(?! \()")}
def talent_groups(text):
    return sorted(g for g, p in GROUP_PATTERNS.items() if p.search(text))
