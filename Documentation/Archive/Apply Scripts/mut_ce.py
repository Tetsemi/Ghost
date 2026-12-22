#!/usr/bin/env python3
"""Mutants of the Combat Engineer migration. usage: python3 -I mut_ce.py <build_dir> <out_root>. Each mutant is one edit to the HTML/CSS/translation; the caller runs the checks against each."""
import sys, re, os
src, outroot = sys.argv[1:3]
rd = lambda f: open(os.path.join(src, f), newline="", encoding="utf8").read()
raw, css, trj = rd("ghost_of_arcadia.html"), rd("ghost_of_arcadia.css"), rd("translation.json")
def region(h):
    a = h.index("\r\n\tcombat_engineer: {\r\n"); b = h.index("\r\n\t},\r\n", a); return a, b
def block(h, key):
    a0, b0 = region(h); a = h.index(f"\r\n\t\t\t{key}: {{\r\n", a0); b = h.index("\r\n\t\t\t}", a); assert a < b0; return a, b
def mut(name, h=None, c=None, t=None):
    h2, c2, t2 = h or raw, c or css, t or trj
    assert (h2, c2, t2) != (raw, css, trj), f"{name}: nothing changed"
    d = os.path.join(outroot, name); os.makedirs(d, exist_ok=True)
    for f, v in (("ghost_of_arcadia.html", h2), ("ghost_of_arcadia.css", c2), ("translation.json", t2)): open(os.path.join(d, f), "w", newline="", encoding="utf8").write(v)
def edit(key, old, new):
    a, b = block(raw, key); blk = raw[a:b]; assert blk.count(old) == 1, (key, old); return raw[:a] + blk.replace(old, new) + raw[b:]
mut("breach_and_advance_wrong_gate", h=edit("breach_and_advance", 'prerequisite: "breachfinders_eye"', 'prerequisite: "quick_bypass"'))
mut("breach_and_advance_old_economy", h=edit("breach_and_advance", 'economy: "passive"', 'economy: "maneuver"'))
mut("breach_and_advance_cost_5", h=edit("breach_and_advance", "cost: 10", "cost: 5"))
mut("breach_and_advance_session", h=edit("breach_and_advance", 'usage_limit: "scene"', 'usage_limit: "session"'))
mut("breach_and_advance_counter", h=edit("breach_and_advance", 'usage_limit: "scene"', 'usage_limit: "scene",\r\n\t\t\t\tusage_tracker: "counter"'))
mut("auto_repair_still_session", h=edit("auto_repair_subroutines", 'usage_limit: "scene"', 'usage_limit: "session"'))
mut("auto_repair_single_gate", h=edit("auto_repair_subroutines", 'prerequisite: ["power_splice", "reactive_primer"]', 'prerequisite: "power_splice"'))
mut("auto_repair_and_not_or", h=edit("auto_repair_subroutines", 'prerequisite: ["power_splice", "reactive_primer"]', 'prerequisiteAll: ["power_splice", "reactive_primer"]'))
mut("precision_override_old_economy", h=edit("precision_override", 'economy: "free_action"', 'economy: "passive"'))
mut("saboteurs_signature_old_economy", h=edit("saboteurs_signature", 'economy: "free_action"', 'economy: "passive"'))
mut("hijack_protocol_strain_guessed", h=edit("hijack_protocol", 'strain: ""', 'strain: "1"'))
mut("failsafe_architect_strain_dropped", h=edit("failsafe_architect", 'strain: "2"', 'strain: ""'))
mut("field_constructor_list_gate", h=edit("field_constructor", 'prerequisite: "auto_repair_subroutines"', 'prerequisite: ["auto_repair_subroutines"]'))
mut("field_constructor_not_capstone", h=edit("field_constructor", "capstone: true", "capstone: false"))
mut("field_constructor_wrong_gate", h=edit("field_constructor", 'prerequisite: "auto_repair_subroutines"', 'prerequisite: "collapse_engineer"'))
mut("tag_back_on_breachfinders_eye", h=edit("breachfinders_eye", "tags: []", 'tags: ["scan"]'))
mut("quick_bypass_skill_cleared", h=edit("quick_bypass", 'affected_skill: [ "security" ]', "affected_skill: []"))
def drop_retired(h):
    a = h.index("\r\n\t\tretired_talents: {\r\n", region(h)[0]); m = re.compile(r"\r\n\t\t\tdeadzone_entry: \{[^\r]*\},?").search(h, a); assert m
    return h[:m.start()] + h[m.end():]
mut("retired_missing_deadzone_entry", h=drop_retired(raw))
a0, b0 = region(raw); seg = raw[a0:b0]; assert seg.count('version: "3.261101"') == 1
mut("old_source_version", h=raw[:a0] + seg.replace('version: "3.261101"', 'version: "2.260315"') + raw[b0:])
sel = '[name="attr_show_combat_engineer_breach_and_advance"][value="1"] ~ .sheet-combat_engineer-breach-and-advance'
assert css.count(sel) == 1, css.count(sel)
mut("css_reveal_breach_and_advance_dropped", c=css.replace(sel, sel + "-x", 1))
sel2 = '[name="attr_show_combat_engineer_auto_repair_subroutines"][value="1"] ~ .sheet-combat_engineer-auto-repair-subroutines'
assert css.count(sel2) == 1
mut("css_reveal_auto_repair_not_in_scene", c=css.replace(sel2, sel2 + "-x", 1))
t = re.search(r"\t+<!-- Tracker Career Talent: Breach and Advance[\s\S]*?</div>\r\n\r\n", raw); assert t
mut("tracker_row_breach_and_advance_dropped", h=raw.replace(t.group(0), "", 1))
k = '"career_combat_engineer_breach_and_advance_rules-u": "Type: Passive'
assert trj.count(k) == 1
mut("rules_header_type_wrong", t=trj.replace(k, '"career_combat_engineer_breach_and_advance_rules-u": "Type: Action', 1))
row = re.search(r"\t+<!-- Career Talent: Breach and Advance[\s\S]*?</div>\r\n\r\n", raw); assert row
mut("careers_row_breach_and_advance_dropped", h=raw.replace(row.group(0), "", 1))
mut("deadzone_entry_rules_key_left", t=trj.replace('\t"career_combat_engineer_deadzone_entry-u"', '\t"career_combat_engineer_deadzone_entry_rules-u": "x",\r\n\t"career_combat_engineer_deadzone_entry-u"', 1) if '\t"career_combat_engineer_deadzone_entry-u"' in trj else trj + "x")
fc = re.search(r'"career_combat_engineer_field_constructor_rules-u": "(?:[^"\\]|\\.)*"', trj); assert fc and "\\n" in fc.group(0)
mut("field_constructor_rules_flattened", t=trj.replace(fc.group(0), fc.group(0).replace("\\n", " "), 1))
print("mutants written")
