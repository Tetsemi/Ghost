#!/usr/bin/env python3
"""
Ghost of Arcadia — preset select invariant checker.

Run before delivering any change that touches weaponDataMap, spellDataMap, or
the preset <select> lists. A weapon's (or spell's) preset value is stored in an
attr named after the <select> it appears in, so moving a key between selects
moves it between attribute names and silently orphans every stored value in the
field. This catches that at authoring time, before it can ship.

Checks
  Weapons (7 weapon1 selects + 7 repeating selects)
    W1  every option value exists as a key in weaponDataMap
    W2  every key sits in the select matching weaponDataMap[key].skill
    W3  no key appears in two selects within the same block
    W4  the weapon1 and repeating blocks list identical key sets
    W5  every weaponDataMap key appears in exactly one select
  Spells (10 school selects)
    S1  every option value exists under spellDataMap[<school>]
    S2  every key sits in the select matching its parent school
  Shared
    T1  every <option> carries data-i18n
    T2  every data-i18n key exists in translation.json
    T3  separator options use the select_sep_ prefix
  Duplicates
    D1  hidden+visible twin with disagreeing defaults, never written
    D2  same attr on more than one visible input in one scope (self-clearing allow-list)
  Career tags
    T8  careerTagMap entries: snake_case key, label_key exists in translation.json, full source, alphabetical
    T9  careerDataMap has no single `tag:` literal; every type.tags list is snake_case with no repeats
    T10 every tag on a career at source version 3.261101 is defined in careerTagMap
    T11 every affected_skill key on a career talent is a skillDataMap key
  Gear skills
    T12 every gear, vehicle and cyberware `skill` field is null, a skillDataMap key or a list of them
  Roll20 CSS filter
    R3  the CSS and markup hold none of Roll20's ten forbidden words (data:, eval, cookie, window, parent, this, behaviour, behavior, expression, moz-binding) outside a comment

Usage:  python3 validate_presets.py [html] [translation.json]
Exit:   0 = all invariants hold, 1 = at least one violation
"""

import re
import sys

DEFAULT_HTML = "ghost_of_arcadia.html"
DEFAULT_I18N = "translation.json"

# Order is authoritative — must match weaponPresetSlots in the sheet worker.
WEAPON_SLOTS = ["melee", "throw", "handgun", "shotgun", "rifle", "smg", "heavy"]

# Must match weaponPresetSlotBySkill in the sheet worker.
SLOT_BY_SKILL = {
    "firearms_handgun": "handgun",
    "firearms_rifle": "rifle",
    "firearms_shotgun": "shotgun",
    "firearms_smg": "smg",
    "heavy_weapons": "heavy",
    "melee_weapons": "melee",
    "throw": "throw",
}

failures = []


def fail(code, msg):
    failures.append(f"[{code}] {msg}")


def brace_match(seg, start):
    """Return the {...} block beginning at seg[start], honouring nesting."""
    depth = 0
    for i in range(start, len(seg)):
        if seg[i] == "{":
            depth += 1
        elif seg[i] == "}":
            depth -= 1
            if depth == 0:
                return seg[start:i + 1]
    return ""


def top_level_entries(seg):
    """Parse `\\n\\tkey: { ... }` entries with correct brace matching."""
    out = {}
    for m in re.finditer(r"\n\t([a-z0-9_]+):\s*\{", seg):
        out[m.group(1)] = brace_match(seg, m.end() - 1)
    return out


def field(body, name):
    m = re.search(r'%s:\s*"([^"]*)"' % name, body)
    return m.group(1) if m else None


def bare_field(body, name):
    """Field value as written, for numeric / object values that `field()`
    (which only matches quoted strings) cannot read."""
    m = re.search(r'(?:^|[\s{,])%s:\s*([^,\r\n]+)' % name, body)
    return m.group(1).strip() if m else None


def datamap_segment(raw, name, *end_markers):
    i = raw.find(name + " = {")
    if i < 0:
        i = raw.find("const " + name)
    if i < 0:
        return ""
    ends = [raw.find(mk, i + 10) for mk in end_markers]
    ends = [e for e in ends if e > 0]
    return raw[i:min(ends)] if ends else raw[i:]


def selects(raw, pattern):
    """Return { group: [ (value, i18n_key, disabled) ] } for a select name regex."""
    out = {}
    for m in re.finditer(
        r'<select[^>]*name="%s"[^>]*>(.*?)</select>' % pattern, raw, re.S
    ):
        opts = []
        for o in re.finditer(r"<option\b([^>]*)>", m.group(1)):
            attrs = o.group(1)
            val = re.search(r'value="([^"]*)"', attrs)
            i18n = re.search(r'data-i18n="([^"]*)"', attrs)
            opts.append(
                (
                    val.group(1) if val else None,
                    i18n.group(1) if i18n else None,
                    "disabled" in attrs,
                )
            )
        out[m.group(1) if m.lastindex is None else m.group(0)] = opts
        # re-key by the captured group name
        g = re.search(r'name="%s"' % pattern, m.group(0))
        if g:
            out.pop(list(out.keys())[-1])
            out[g.group(0)] = opts
    return out


def grouped_selects(raw, pattern):
    """Return { captured_group: [ (value, i18n, disabled) ] }."""
    out = {}
    for m in re.finditer(
        r'<select[^>]*name="%s"[^>]*>(.*?)</select>' % pattern, raw, re.S
    ):
        group = m.group(1)
        body = m.group(2)
        opts = []
        for o in re.finditer(r"<option\b([^>]*)>", body):
            attrs = o.group(1)
            val = re.search(r'value="([^"]*)"', attrs)
            i18n = re.search(r'data-i18n="([^"]*)"', attrs)
            opts.append(
                (
                    val.group(1) if val else None,
                    i18n.group(1) if i18n else None,
                    "disabled" in attrs,
                )
            )
        out[group] = opts
    return out


def main():
    html_path = sys.argv[1] if len(sys.argv) > 1 else DEFAULT_HTML
    i18n_path = sys.argv[2] if len(sys.argv) > 2 else DEFAULT_I18N

    raw = open(html_path, "rb").read().decode("utf-8", "replace")
    # A separator option is value="sep" (Todo 198); read it as the empty, disabled option the checks below skip.
    raw = raw.replace('<option value="sep" disabled', '<option value="" disabled')
    i18n_raw = open(i18n_path, "rb").read().decode("utf-8", "replace")
    i18n_keys = set(re.findall(r'^\s*"([^"]+)"\s*:', i18n_raw, re.M))

    # ---------------- weapons ----------------
    wseg = datamap_segment(raw, "weaponDataMap", "\nconst ammoDataMap")
    weapons = top_level_entries(wseg)
    wskill = {k: field(b, "skill") for k, b in weapons.items()}

    blocks = {
        "weapon1": grouped_selects(raw, r"attr_weapon1_mdr_weapon_preset_([a-z]+)"),
        "repeating": grouped_selects(raw, r"attr_weapon_preset_([a-z]+)_mdr"),
    }

    keysets = {}
    for block, sels in blocks.items():
        missing_slots = [s for s in WEAPON_SLOTS if s not in sels]
        if missing_slots:
            fail("W0", f"{block}: missing preset select(s) {missing_slots}")
        seen = {}
        for slot, opts in sels.items():
            for val, i18n, disabled in opts:
                if not val:
                    if not i18n:
                        fail("T1", f"{block}/{slot}: separator option has no data-i18n")
                    elif disabled and not i18n.startswith("select_sep_"):
                        fail(
                            "T3",
                            f"{block}/{slot}: separator uses '{i18n}', expected select_sep_*",
                        )
                    if i18n and i18n not in i18n_keys:
                        fail("T2", f"{block}/{slot}: i18n key '{i18n}' not in translation.json")
                    continue
                if not i18n:
                    fail("T1", f"{block}/{slot}: option '{val}' has no data-i18n")
                elif i18n not in i18n_keys:
                    fail("T2", f"{block}/{slot}: i18n key '{i18n}' not in translation.json")
                if val not in weapons:
                    fail("W1", f"{block}/{slot}: '{val}' is not a weaponDataMap key")
                    continue
                skill = wskill.get(val)
                want = SLOT_BY_SKILL.get(skill)
                if want is None:
                    fail("W2", f"{block}/{slot}: '{val}' has unmapped skill '{skill}'")
                elif want != slot:
                    fail(
                        "W2",
                        f"{block}: '{val}' is in the {slot} select but skill "
                        f"'{skill}' places it in {want}",
                    )
                if val in seen:
                    fail("W3", f"{block}: '{val}' appears in both {seen[val]} and {slot}")
                seen[val] = slot
        keysets[block] = set(seen)

    if len(keysets) == 2:
        a, b = keysets["weapon1"], keysets["repeating"]
        for k in sorted(a - b):
            fail("W4", f"'{k}' is in weapon1 but not in the repeating block")
        for k in sorted(b - a):
            fail("W4", f"'{k}' is in the repeating block but not in weapon1")

    for k in sorted(set(weapons) - keysets.get("repeating", set())):
        fail("W5", f"weaponDataMap key '{k}' appears in no preset select")

    # ---------------- spells ----------------
    sseg = datamap_segment(raw, "spellDataMap", "\nconst ", "\nspellSchool")
    schools = top_level_entries(sseg)
    spell_school = {}
    for school, body in schools.items():
        for m in re.finditer(r"\n\t\t([a-z0-9_]+):\s*\{", body):
            spell_school.setdefault(m.group(1), school)

    if not spell_school:
        fail("S0", "spellDataMap parsed 0 spells — check the segment markers")

    for group, opts in grouped_selects(raw, r"attr_spellpreset_spell_([a-z]+)").items():
        want_school = "magic_" + group
        for val, i18n, disabled in opts:
            if not val:
                continue
            if not i18n:
                fail("T1", f"spell/{group}: option '{val}' has no data-i18n")
            elif i18n not in i18n_keys:
                fail("T2", f"spell/{group}: i18n key '{i18n}' not in translation.json")
            # Spell options store a composite "<school>::<key>" value, which is
            # why the spell selects are already immune to the slot-drift failure
            # the weapon selects have: the school travels with the value.
            if "::" not in val:
                fail("S1", f"spell/{group}: '{val}' is not in <school>::<key> form")
                continue
            declared, key = val.split("::", 1)
            got = spell_school.get(key)
            if got is None:
                fail("S1", f"spell/{group}: '{key}' is not a spellDataMap key")
                continue
            if declared != got:
                fail("S2", f"spell/{group}: '{val}' declares {declared} but lives under {got}")
            if got != want_school:
                fail("S2", f"spell: '{key}' is in the {group} select but lives under {got}")

    # ---------------- duplicate declarations ----------------
    # D1: an attr declared by BOTH a hidden and a visible element, with
    # disagreeing value= defaults, that no worker code ever writes.
    #
    # This is the exact shape of the weaponstrain_mdr bug: Roll20 never commits
    # a hidden input's value= default to the attribute store, so the attr does
    # not exist; the visible twin renders blank; and a repeating row's re-render
    # can propagate the hidden default, making the value appear and vanish.
    #
    # Deliberately narrow. Plain duplication is common and usually harmless
    # (197 instances sheet-wide, nearly all kept in sync by a watcher), so a
    # check that flagged all of them would just be noise.
    html_only = raw[:raw.find('<script type="text/worker">')]
    css_raw = ""
    try:
        css_raw = open("ghost_of_arcadia.css", "rb").read().decode("utf-8", "replace")
    except OSError:
        pass
    js_all = re.search(r'<script type="text/worker">(.*?)</script>', raw, re.S)
    js_all = js_all.group(1) if js_all else ""

    # Attrs written through a computed name — e.g. `[attr]: val` where attr comes
    # from weaponPresetAttrRep/W1 — are invisible to a textual search. Collect the
    # CORE names the generated writers cover so they are not reported as unwritten.
    dynamic_cores = set()
    for m in re.finditer(r'\bcore:\s*"([a-z0-9_]+)"', js_all):
        dynamic_cores.add(m.group(1))
    defaults = re.search(r'const weaponPresetAttrDefaults = \{(.*?)\n\};', js_all, re.S)
    if defaults:
        dynamic_cores |= set(re.findall(r'\n\t([a-z0-9_]+):\s*\{', defaults.group(1)))

    def core_of(a):
        c = a[:-4] if a.endswith("_mdr") else a
        for pre in ("weapon1_mdr_", "weapon1_", "weapon_"):
            if c.startswith(pre):
                return c[len(pre):]
        return c

    def attr_is_written(a):
        if core_of(a) in dynamic_cores:
            return True
        return (bool(re.search(r'["\'`\[]\s*(?:\w+\s*\+\s*)?["\'`]?%s["\'`]?\s*\]?\s*:' % re.escape(a), js_all))
                or bool(re.search(r'\b%s\s*:' % re.escape(a), js_all))
                or bool(re.search(r'%s`\]' % re.escape(a), js_all)))

    # Scopes are walked by fieldset depth. D1 once matched class="repeating_\w+",
    # which cannot match a hyphenated section (repeating_inventory-item), so those
    # inputs were filed under the top level and never checked as their own scope.
    def walk_scopes(markup):
        scopes, stack = {"(top-level)": []}, []
        for tok in re.split(r'(<fieldset\b[^>]*>|</fieldset>)', markup):
            if tok.startswith("<fieldset"):
                c = re.search(r'class="([^"]+)"', tok)
                stack.append(c.group(1) if c else "(fieldset)")
                scopes.setdefault(stack[-1], [])
            elif tok == "</fieldset>":
                if stack:
                    stack.pop()
            else:
                scopes[stack[-1] if stack else "(top-level)"].append(tok)
        return {k: "".join(v) for k, v in scopes.items()}

    dup_scopes = walk_scopes(html_only)

    for scope_name, seg in dup_scopes.items():
        els = {}
        for m in re.finditer(r'<(input|select|textarea)\b([^>]*)name="attr_([a-z0-9_]+)"([^>]*)>', seg):
            a = m.group(3)
            tag_attrs = m.group(2) + m.group(4)
            t = re.search(r'type="(\w+)"', tag_attrs)
            val = re.search(r'value="([^"]*)"', tag_attrs)
            default = val.group(1) if val else None
            if m.group(1) == "select":
                # A select marked with a selected option defaults to it: a hidden copy of such a select that drives
                # CSS (the Lifestyle Tier, Todo 137) matches it there, not in a value= on the select tag. A select with
                # no selected option is left as before (a first option such as "cr", Choose Ancestry, means "none").
                body = seg[m.end():seg.find("</select>", m.end())]
                sel = [o for o in re.findall(r'<option\b([^>]*)>', body) if re.search(r'\bselected\b', o)]
                ov = re.search(r'value="([^"]*)"', sel[0]) if sel else None
                default = ov.group(1) if ov else None
            # No value= and value="" are the same default: an empty attr.
            els.setdefault(a, []).append((t.group(1) if t else m.group(1), default or ""))
        for a, lst in els.items():
            if len(lst) < 2:
                continue
            kinds = {k for k, _ in lst}
            if "hidden" not in kinds or kinds == {"hidden"}:
                continue
            if len({v for _, v in lst}) < 2:
                continue
            if attr_is_written(a):
                continue
            fail("D1", f"{scope_name}: '{a}' declared hidden+visible with differing "
                       f"defaults {lst} and never written by a sheet worker")

    # D2: the same attr name on more than one visible text/number/select/textarea
    # inside ONE scope (the top level, or a single repeating fieldset). Both
    # render and both edit the same stored value, so typing in one changes the
    # other. D1 cannot see this (it needs a hidden twin). Found 2026-10-15:
    # `otherskill11` declared in two skill groups.
    #
    # Scopes come from walk_scopes() (shared with D1), by fieldset depth, not by regex on class="repeating_\w+":
    # hyphenated sections (repeating_inventory-item) defeat \w+ and would be
    # misread as top-level. Checkboxes and radios are exempt UNLESS they repeat
    # the same value too: families sharing one name with distinct values are the
    # house pattern for multi-select (bg_*_mdr_checkbox, background_contact_choice).
    #
    # D2_EXCEPTIONS is self-clearing: an entry that no longer duplicates fails,
    # so the list cannot rot. "mirror" = deliberate display mirror of one value
    # on two tabs; "DEFECT" = a real bug awaiting a fix, kept visible and bounded.
    D2_MIRROR = {
        "ac": "display mirror on two tabs",
        "dex": "display mirror on two tabs",
        "dodge_mdr": "display mirror on two tabs",
        "primary_career_skill_points": "readonly on Careers, editable base on Ledger until the 3.0 rules redo (ruled 2026-10-15)",
        "primary_career_spell_xp_total": "display mirror on two tabs",
        "skill_pool_cb_remain": "display mirror on two tabs: the Ledger and the Skills tab (Todo 131)",
        "skill_pool_ledger_remain": "display mirror on two tabs: the Ledger and the Skills tab (Todo 131)",
        "skill_pool_personal_remain": "display mirror on two tabs: the Ledger and the Skills tab (Todo 131)",
        "strain": "editable in both places, same value (deliberate)",
        "strain_max": "display mirror on two tabs",
        "total_skill_points_spent": "display mirror on two tabs",
        "unarmed_mdr": "display mirror on two tabs",
        "vitality_max": "display mirror on two tabs",
        "xpledger_skill_point_gain": "display mirror on two tabs",
        "xpledger_spells_cost": "display mirror on two tabs",
    }
    D2_EXCEPTIONS = {("(top-level)", a): "mirror: " + why for a, why in D2_MIRROR.items()}
    # Tier copies (Todo 137): the residence and each safehouse row hold one copy of the Zone select and of
    # each zone's District select per Lifestyle Tier, listing only what that Tier offers; CSS shows one at a
    # time, and Roll20 keeps same-named selects in step, so editing the shown copy is the only edit.
    LS_TIER_COPY_ZONES = ["arcology", "ashfall", "bay", "core", "fringe", "midline", "periphery", "prestige"]
    for _scope, _prefix, _zone in (("(top-level)", "lifestyle_district_", "lifestyle_zone_select"),
                                   ("repeating_safehouses", "safehouse_district_", "safehouse_zone")):
        for _a in [_zone] + [_prefix + z for z in LS_TIER_COPY_ZONES]:
            D2_EXCEPTIONS[(_scope, _a)] = "Tier copies, one shown at a time (Todo 137)"
    # District copies of the Standing list (Todo 99 (c)): one per District whose rent follows the character, one shown at a time.
    D2_EXCEPTIONS[("(top-level)", "lifestyle_standing")] = "District copies, one shown at a time (Todo 99)"
    D2_EXCEPTIONS[("repeating_safehouses", "safehouse_standing")] = "District copies, one shown at a time (Todo 99)"

    # Same-value checkbox repeats that are deliberate. bg_*_mdr_checkbox: one skill
    # offered by several background panels shares one stored choice (only one panel
    # shows at a time). char_creation_lock: the hidden CSS controller at the top of
    # the sheet and the visible toggle are one attr by design.
    D2_MULTI_PATTERN = re.compile(r"^bg_[a-z0-9_]+_mdr_checkbox$")
    D2_MULTI_EXCEPTIONS = {("(top-level)", "char_creation_lock"):
                           "CSS controller mirror plus the visible toggle"}
    d2_multi_seen = set()

    d2_seen = set()
    for scope_name, seg in dup_scopes.items():
        vis, multi = {}, {}
        for m in re.finditer(r'<(input|select|textarea)\b([^>]*)name="attr_([a-z0-9_]+)"([^>]*)>', seg):
            a, ta = m.group(3), m.group(2) + m.group(4)
            t = re.search(r'type="(\w+)"', ta)
            kind = t.group(1) if t else m.group(1)
            if kind == "hidden":
                continue
            if kind in ("checkbox", "radio"):
                v = re.search(r'value="([^"]*)"', ta)
                multi.setdefault((a, v.group(1) if v else None), []).append(kind)
            else:
                vis.setdefault(a, []).append(kind)
        for a, lst in vis.items():
            if len(lst) < 2:
                continue
            d2_seen.add((scope_name, a))
            if (scope_name, a) not in D2_EXCEPTIONS:
                fail("D2", f"{scope_name}: '{a}' is declared on {len(lst)} visible inputs "
                           f"{lst}; editing one changes the others")
        for (a, v), lst in multi.items():
            if len(lst) > 1:
                if (scope_name, a) in D2_MULTI_EXCEPTIONS:
                    d2_multi_seen.add((scope_name, a))
                    continue
                if scope_name == "(top-level)" and D2_MULTI_PATTERN.match(a):
                    continue
                fail("D2", f"{scope_name}: '{a}' value={v!r} declared on {len(lst)} "
                           f"{lst[0]} inputs; they cannot be told apart")
    for key, why in D2_MULTI_EXCEPTIONS.items():
        if key not in d2_multi_seen:
            fail("D2", f"exception {key} ({why}) no longer repeats; remove it from D2_MULTI_EXCEPTIONS")
    for key, why in D2_EXCEPTIONS.items():
        if key not in d2_seen:
            fail("D2", f"exception {key} ({why}) no longer duplicates; remove it from D2_EXCEPTIONS")

    # ---------------- tag layer ----------------
    # T4/T5: weaponTagInputs must stay in lockstep with what buildTagsStr reads.
    # Handles both the positional signature and the post-refactor object form,
    # so this check survives the conversion rather than needing a rewrite.
    js = re.search(r'<script type="text/worker">(.*?)</script>', raw, re.S)
    js = js.group(1) if js else ""
    tbl = re.search(r'const weaponTagInputs = \{(.*?)\n\};', js, re.S)
    if not tbl:
        fail("T4", "weaponTagInputs table not found")
    else:
        keys = set(re.findall(r'\n\t([A-Za-z]\w*):\s*\{', tbl.group(1)))
        # The table is shared by both consumers, so an entry need only be read
        # by one of them — union the reads before comparing.
        all_reads = set()
        for fname in ("buildTagsStr", "computeWeaponDice"):
            sig = re.search(r'function %s\(([^)]*)\)' % fname, js)
            if not sig:
                fail("T4", f"{fname} not found")
                continue
            params = [x.strip() for x in sig.group(1).split(",")]
            body = js[sig.end():sig.end() + 8000]
            if len(params) == 1:
                destr = re.search(r'const \{([^}]*)\}\s*=\s*%s\s*;' % re.escape(params[0]), body)
                reads = ({x.strip() for x in destr.group(1).split(",")} if destr
                         else set(re.findall(r'\b%s\.([A-Za-z]\w*)' % re.escape(params[0]), body)))
            else:
                reads = set(params)
            for k in sorted(reads - keys):
                fail("T4", f"{fname} reads '{k}' but weaponTagInputs has no such entry")
            all_reads |= reads
        for k in sorted(keys - all_reads):
            fail("T5", f"weaponTagInputs declares '{k}' but neither consumer reads it")
        # T6: every attr a tag input needs must resolve to a real core name
        for m in re.finditer(r'attrs:\s*\[([^\]]*)\]', tbl.group(1)):
            for core in re.findall(r'"([a-z0-9_]+)"', m.group(1)):
                if not re.search(r'name="attr_(?:weapon_%s_mdr|weapon%s_mdr)"' % (core, core), raw) \
                   and not re.search(r'weapon_%s_mdr' % core, js):
                    fail("T6", f"weaponTagInputs references core '{core}' with no matching attr")

    # ---- T7: traitLabelMap must be in lockstep with the traits actually used.
    # It is the only hand-maintained link between a weapon's traits and what the
    # player sees. A renamed trait falls through `traitLabelMap[t] || t` and
    # renders the raw key in the traits list — silent, and exactly the failure a
    # vocabulary rework invites.
    # The vehicle-mounted weapons show their traits through the same map (Todo 194, 2027-01-01), so their traits count as used.
    wseg = datamap_segment(raw, "weaponDataMap", "const ammoDataMap")
    used = set()
    for m in re.finditer(r'traits:\s*\[([^\]]*)\]', wseg + datamap_segment(raw, "vehicleWeaponsDataMap", "const vehicleModsDataMap")):
        used |= set(re.findall(r'"([^"]+)"', m.group(1)))
    lbl_m = re.search(r'const traitLabelMap\s*=\s*\{', js)
    if not lbl_m:
        fail("T7", "traitLabelMap not found")
    else:
        lbl_seg = brace_match(js, lbl_m.end() - 1)
        labelled = set(re.findall(r'(\w+):\s*"', lbl_seg))
        for t in sorted(used - labelled):
            fail("T7", f"trait '{t}' is used by a weapon or vehicle weapon but has no traitLabelMap entry "
                       f"(the traits list would render the raw key)")
        for t in sorted(labelled - used):
            fail("T7", f"traitLabelMap declares '{t}' but no weapon carries it")

    # ---- T8/T9: career talents store type.tags (a list) and resolve it through careerTagMap.
    # T8: the map is the only link between a career tag and the label the player sees, and a key with no
    # translation renders the raw key. Every entry needs a label that exists, a full source, a snake_case
    # key, and the entries stay alphabetical.
    # T9: the list shape. A leftover single `tag:` inside careerDataMap would be read by nothing
    # (workerTagLabels takes type.tags for careers) and the talent would silently lose its tag.
    ctm = re.search(r"const careerTagMap\s*=\s*\{", raw)
    if not ctm:
        fail("T8", "careerTagMap not found")
    else:
        ctm_seg = brace_match(raw, ctm.end() - 1)
        ctm_keys = []
        for m in re.finditer(r"^\s*(\w+):\s*\{\s*label_key:\s*\"([^\"]+)\",\s*source:\s*\{([^}]*)\}", ctm_seg, re.M):
            k, lk, src = m.group(1), m.group(2), m.group(3)
            ctm_keys.append(k)
            if not re.fullmatch(r"[a-z][a-z0-9]*(_[a-z0-9]+)*", k):
                fail("T8", f"careerTagMap key '{k}' is not snake_case")
            if lk not in i18n_keys:
                fail("T8", f"careerTagMap['{k}'].label_key '{lk}' not in translation.json (the tag would render its raw key)")
            if not all(re.search(rf"\b{f}:\s*\"[^\"]+\"", src) for f in ("doc", "version", "date", "section")):
                fail("T8", f"careerTagMap['{k}'] has an incomplete source")
        if not ctm_keys:
            fail("T8", "careerTagMap has no readable entries")
        elif ctm_keys != sorted(ctm_keys):
            fail("T8", "careerTagMap entries are not alphabetical by key")
    cdm_seg = datamap_segment(raw, "careerDataMap", "\nconst weaponDataMap")
    for m in re.finditer(r"\btag:", cdm_seg):
        line = cdm_seg.count("\n", 0, m.start()) + 1
        fail("T9", f"careerDataMap still has a single `tag:` literal (segment line {line}); careers store type.tags")
    for m in re.finditer(r"type:\s*\{[^}]*\btags:\s*\[([^\]]*)\]", cdm_seg):
        vals = re.findall(r'"([^"]*)"', m.group(1))
        if len(vals) != len(set(vals)):
            fail("T9", f"a career talent repeats a tag: {vals}")
        for v in vals:
            if not re.fullmatch(r"[a-z][a-z0-9]*(_[a-z0-9]+)*", v):
                fail("T9", f"career tag '{v}' is not snake_case")

    # ---- T10: a career taken from the 2026-11-01 trees file carries only tags careerTagMap defines.
    # workerPrettyTag falls back to talentTagMap and then to Title Case, so an unmapped tag on a migrated
    # career still renders and nothing fails; the label would just be whatever the key happens to Title Case to
    # (a "V" or "AoE" written by the file would come out as "V" and "Aoe"). Un-migrated careers are exempt.
    if ctm and ctm_keys:
        ctm_set = set(ctm_keys)
        blocks = re.split(r"\n\t(?=\w+: \{\r?\n\t\tname:)", cdm_seg)
        for b in blocks[1:]:
            nm = re.match(r"(\w+):", b).group(1)
            if 'version: "3.261101"' not in b:
                continue
            for m in re.finditer(r"type:\s*\{[^}]*\btags:\s*\[([^\]]*)\]", b):
                for v in re.findall(r'"([^"]*)"', m.group(1)):
                    if v not in ctm_set:
                        fail("T10", f"migrated career '{nm}' uses tag '{v}' which careerTagMap does not define")

    # ---- T11: every affected_skill key on a career talent is a skillDataMap key.
    # The Career Talents Skill Summary files a talent under displayForMachineKey(key); an unknown key renders as a
    # prettified raw key ("Magic Technomancy") and the talent never appears under the real skill.
    sk_seg = datamap_segment(raw, "skillDataMap", "\nconst conditionsDataMap")
    skill_keys = set(re.findall(r"\n\t(\w+): \{\s*\n\s*label:", sk_seg))
    if not skill_keys:
        fail("T11", "skillDataMap keys not readable")
    else:
        for m in re.finditer(r"affected_skill:\s*\[([^\]]*)\]", cdm_seg):
            for v in re.findall(r'"([^"]*)"', m.group(1)):
                if v not in skill_keys:
                    fail("T11", f"a career talent lists affected_skill '{v}' which is not in skillDataMap")

    # ---- T12: every `skill` field from weaponDataMap to the cyberware maps names skillDataMap keys (Claude.md, DataMap `skill` field).
    # Seven gear entries named two skills as one invented key ("deception_disguise") or a family ("survival") until 2026-12-27 (Todo 151).
    # No worker reads these yet, so nothing broke; a gear skill bonus wired later would have matched no skill. Two skills are a list.
    if skill_keys:
        gear_seg = datamap_segment(raw, "weaponDataMap", "\nconst districtDataMap")
        for m in re.finditer(r"\n\t\t+skill:\s+(null|\"[^\"]*\"|\[[^\]]*\])", gear_seg):
            for v in re.findall(r'"([^"]*)"', m.group(1)):
                if v not in skill_keys:
                    fail("T12", f"a gear entry names skill '{v}', which is not a skillDataMap key (two skills go in a list)")

    # ---- R3: Roll20's CSS security filter throws the WHOLE stylesheet out ("Potential CSS security violation; character sheet
    # template styling thrown out") when it finds the word `this` in a rule. A hyphen is a word boundary to it, so a class
    # named .sheet-icon-this-moment-... trips it. The Icon tracker class is therefore spelled th-is, deliberately, in the
    # tracker row and in its reveal selector (found 2026-12-07 when "correcting" the spelling took the styling down).
    # Comments are stripped by the filter's own pre-pass in practice (six "this" in comments ship today), so only code counts.
    if css_raw:
        css_code = re.sub(r"/\*.*?\*/", "", css_raw, flags=re.S)
        # The wiki's known list (Character_Sheet_Development/Restrictions, Building_Character_Sheets#Security_Filtering, supplied 2026-12-08):
        # data:, eval, cookie, window, parent, this, behaviour, behavior, expression, moz-binding. "window" was found the hard way 2026-12-08 (a Marksman
        # reveal selector .sheet-marksman-ghost-window); the live spelling win_dow was deliberate. The filter matches on word boundaries for every word but eval
        # (underscore is a word character: attr_show_marksman_ghost_window and "transparent" ship today), and eval is forbidden anywhere inside a name.
        # Scanned: the CSS and the markup before the worker script, comments stripped. The worker is not scanned: it holds `this` 70 times and `eval` inside other words 43 times and runs.
        markup_code = re.sub(r"<!--.*?-->", "", html_only, flags=re.S)
        for where, code_ in (("CSS", css_code), ("markup", markup_code)):
            for word in ("data:", "eval", "cookie", "window", "parent", "this", "behaviour", "behavior", "expression", "moz-binding"):
                pat = re.escape(word) if word == "eval" else r"(?<![A-Za-z0-9_])" + re.escape(word) + r"(?![A-Za-z0-9_])"
                bad = [m.start() for m in re.finditer(pat, code_, flags=re.I)]
                if bad:
                    fail("R3", f"the {where} holds the forbidden word '{word}' outside a comment ({len(bad)} place(s), first: ...{code_[max(0, bad[0]-60):bad[0]+30]!r}); Roll20 rejects the stylesheet or sheet. Respell the name (e.g. th-is, win_dow)")

    # ---- P1/P2: Perk and Flaw costs against the Core Rules.
    # Three perks had drifted (last_clear_thought 15 vs 10, linguist 10 vs 5,
    # shadow_mark 10 vs 5) and nothing would have caught it: the costs drive the
    # XP ledger and the +10 flaw cap, so a wrong figure is a silent rules error.
    # Transcribed from Chapter 4, printed pp. 37-41 (doc 2026-07-01).
    PERK_COSTS = {
        "blood_born_survivor": 15, "combat_veteran": 10, "corp_groomed": 10,
        "danger_sense": 10, "dirty_fighter": 10, "final_stand": 15,
        "forgettable_presence": 10, "hard_preparation": 10,
        "institutional_weight": 10, "last_clear_thought": 10, "linguist": 5,
        "mind_leash": 15, "photographic_recall": 10, "resilient_frame": 10,
        "scorched_soul": 10, "shadow_mark": 5, "tactical_instinct": 15,
        "veil_anchor": 15, "veil_drenched_intuition": 10,
    }
    FLAW_COSTS = {
        "addiction_major": 10, "addiction_minor": 5, "blood_debt": 10,
        "burned_bridges": 5, "compulsive_gambler": 5, "cyber_rejection": 5,
        "distinctive_look": 5, "hex_stained": 10, "hunted": 10,
        "marked_by_the_black": 10, "mental_scar": 10, "obligation": 10,
        "soul_flare": 10, "veil_touched": 5, "wanted_low_priority": 5,
    }
    for tag, mapname, endmark, expected in (
            ("P1", "perkDataMap", "const flawDataMap", PERK_COSTS),
            ("P2", "flawDataMap", "const ancestryDataMap", FLAW_COSTS)):
        seg = datamap_segment(raw, mapname, endmark)
        entries = top_level_entries(seg)
        for name, body in entries.items():
            got = bare_field(body, "cost")
            want = expected.get(name)
            if want is None:
                fail(tag, f"{mapname}.{name} is not in the Core Rules list")
            elif got is None or int(str(got).strip()) != want:
                fail(tag, f"{mapname}.{name} cost is {got}, the Core Rules say {want}")
        for name in expected:
            if name not in entries:
                fail(tag, f"{mapname} is missing '{name}' from the Core Rules list")
    # Flaws grant 5 or 10 only; the +10 cap and the lockflag maths assume it.
    fseg = datamap_segment(raw, "flawDataMap", "const ancestryDataMap")
    for name, body in top_level_entries(fseg).items():
        c = bare_field(body, "cost")
        if c is not None and str(c).strip() not in ("5", "10"):
            fail("P2", f"flawDataMap.{name} cost {c} is neither 5 nor 10 — "
                       f"the +10 XP cap logic assumes those two bands")

    # ---- C1: every condition an explosive references must be a real
    # conditionsDataMap key. Three were not, and all three rendered raw
    # snake_case to the player before the display fix. The exception list is
    # explicit so an unresolved value is a recorded decision, not a silent gap;
    # do not add to it without a ruling.
    C1_EXCEPTIONS = {
        # entry: (value, why it is not yet a conditionsDataMap key). Empty since 2026-12-22: Unconscious is a Volume II condition and
        # has its entry, and Nullburst's stray "magic_suppressed" was removed (its effect is carried by suppresses_magic).
    }
    cseg = datamap_segment(raw, "conditionsDataMap", "const perkDataMap")
    cond_keys = set(top_level_entries(cseg))
    eseg = datamap_segment(raw, "explosivesDataMap", "const detonatorDataMap")
    for name, ebody in top_level_entries(eseg).items():
        for f in ("condition_on_fail", "condition_on_success"):
            val = field(ebody, f)
            if not val:
                continue
            if val in cond_keys:
                continue
            exc = C1_EXCEPTIONS.get(name)
            if exc and exc[0] == val:
                continue
            fail("C1", f"{name}.{f} = '{val}' is not a conditionsDataMap key "
                       f"(it would render as raw snake_case)")
    for name, (val, _why) in C1_EXCEPTIONS.items():
        if val in cond_keys:
            fail("C1", f"{name}: '{val}' is now a real condition — remove it "
                       f"from C1_EXCEPTIONS and let the check cover it")

    # ---- C2: immunity_notes must be a translation key, not prose.
    for name, ebody in top_level_entries(eseg).items():
        note = field(ebody, "immunity_notes")
        if note and not note.endswith("-u"):
            fail("C2", f"{name}.immunity_notes is prose, not a key: {note!r}")
        elif note and note not in i18n_keys:
            fail("C2", f"{name}.immunity_notes references missing key '{note}'")

    # ---- W6/W7/W8: AP is a DATA field, not a trait-name pattern.
    # Before 2026-08-06 the numeric AP came from matching /^ap_\d+$/ against the
    # trait string, so naming a trait `ap_2` silently made it unconditional and
    # `ap_2_anything` made it invisible. These keep the field and the trait in
    # agreement so a rename cannot change mechanics.
    for name, body in top_level_entries(wseg).items():
        traits = set()
        tm = re.search(r'traits:\s*\[([^\]]*)\]', body)
        if tm:
            traits = set(re.findall(r'"([^"]+)"', tm.group(1)))
        ap_traits = sorted(t for t in traits if t.startswith("ap_"))
        ap_field  = bare_field(body, "ap")
        cond      = bare_field(body, "ap_conditional")
        if len(ap_traits) > 1:
            fail("W6", f"{name}: multiple ap_* traits {ap_traits}")
        if ap_traits and ap_field is None:
            fail("W6", f"{name}: carries trait '{ap_traits[0]}' but declares no `ap` field")
        # A conditional AP may sit under a trait the book names otherwise (Armor Defeat, Todo 56): its condition_key is then the trait.
        cond_key = re.search(r'condition_key:\s*"([^"]+)"', body)
        named_cond = bool(cond_key and cond_key.group(1) in traits and str(ap_field).strip() == "0")
        if cond is not None and not named_cond:
            fail("W8", f"{name}: ap_conditional must name one of the weapon's traits as its condition_key and declare ap: 0")
        if ap_field is not None and not ap_traits and not named_cond:
            fail("W7", f"{name}: declares ap={ap_field} but carries no ap_* trait to display it")
        if ap_traits:
            t = ap_traits[0]
            exact = re.fullmatch(r'ap_(\d+)', t)
            if exact:
                if cond is not None:
                    fail("W8", f"{name}: trait '{t}' is unconditional but ap_conditional is declared")
                if ap_field is not None and str(ap_field).strip() != exact.group(1):
                    fail("W6", f"{name}: trait '{t}' disagrees with ap={ap_field}")
            else:
                if cond is None:
                    fail("W8", f"{name}: trait '{t}' is not of the form ap_<n>, so its AP is "
                               f"conditional and must declare ap_conditional")
                if ap_field is not None and str(ap_field).strip() != "0":
                    fail("W8", f"{name}: conditional AP must declare ap: 0 "
                               f"(the unconditional value), got {ap_field}")

    # ---------------- weapon mod wiring ----------------
    # M1-M3: weaponModBtnAttr is the only hand-maintained link between
    # weaponModDataMap and the sheet. computeModButtons iterates the LINK table,
    # not the map, so a map entry with no link is silently never consulted, and
    # a link whose attr has no HTML element writes to nothing. Both are silent
    # partial failures of exactly the kind the four-layer talent rule describes.
    link = re.search(r'const weaponModBtnAttr = \{(.*?)\n\};', js_all, re.S)
    modmap = re.search(r'const weaponModDataMap = \{(.*?)\n\};', js_all, re.S)
    if not link:
        fail("M1", "weaponModBtnAttr table not found")
    elif not modmap:
        fail("M1", "weaponModDataMap not found")
    else:
        links = dict(re.findall(r'\n\t([a-z0-9_]+):\s*"([a-z0-9_]+)"', link.group(1)))
        mods = set(re.findall(r'\n\t([a-z0-9_]+):\s*\{', modmap.group(1)))
        for k in sorted(set(links) - mods):
            fail("M1", f"weaponModBtnAttr links '{k}' but weaponModDataMap has no such entry")
        for k in sorted(mods - set(links)):
            fail("M2", f"weaponModDataMap declares '{k}' but weaponModBtnAttr has no link — "
                       f"computeModButtons will never consult it")
        # The apply path writes `prefix + attr`, where prefix is "weapon_" for
        # repeating rows and "weapon1_" for the static block — so the element
        # names are attr_weapon_btn_* and attr_weapon1_btn_*, not the bare attr.
        for k, attr in sorted(links.items()):
            for scope_prefix in ("weapon_", "weapon1_"):
                if not re.search(r'name="attr_%s%s"' % (scope_prefix, re.escape(attr)), html_only):
                    fail("M3", f"'{k}' links to '{attr}' but no element declares "
                               f"attr_{scope_prefix}{attr}")
            # CSS drives button visibility off [value="1"]; without a rule the
            # button never appears no matter what the worker writes.
            if not re.search(r'attr_weapon1?_%s"\]\[value=' % re.escape(attr), css_raw):
                fail("M4", f"'{k}' links to '{attr}' but no CSS [value=] rule targets it")

    # ---------------- report ----------------
    print(f"weaponDataMap keys : {len(weapons)}")
    print(f"spellDataMap spells: {len(spell_school)}")
    print(f"translation keys   : {len(i18n_keys)}")
    print()
    if failures:
        print(f"FAIL — {len(failures)} violation(s):\n")
        for f in failures:
            print("  " + f)
        return 1
    print("PASS — all preset invariants hold.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
