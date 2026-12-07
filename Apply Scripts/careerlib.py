"""Shared emitters and locators for career talent markup. All text is LF here; callers convert."""
import re, json

def dash(k): return k.replace("_", "-")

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
        out.append(f'{T}\t<input type="number" name="attr_used_{cad}_{ck}_{key}_uses" class="sheet-tracker-counter" value="0" min="1" step="1"/>')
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

FIELD_ORDER = ["tier", "cost", "capstone", "name_key", "rule_text_key", "type", "strain", "usage_limit", "usage_tracker", "usage_group",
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
