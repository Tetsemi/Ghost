#!/usr/bin/env python3
"""Mutants of the Operator migration. usage: python3 -I mut_op.py <build_dir> <out_root>. Each mutant is one edit to the HTML/CSS/translation; the caller runs the checks against each."""
import sys, re, os
src, outroot = sys.argv[1:3]
rd = lambda f: open(os.path.join(src, f), newline="", encoding="utf8").read()
raw, css, trj = rd("ghost_of_arcadia.html"), rd("ghost_of_arcadia.css"), rd("translation.json")
def region(h):
    a = h.index("\r\n\toperator: {\r\n"); b = h.index("\r\n\t},\r\n", a); return a, b
def block(h, key):
    a0, b0 = region(h); a = h.index(f"\r\n\t\t\t{key}: {{\r\n", a0); b = h.index("\r\n\t\t\t}", a); assert a < b0; return a, b
def mut(name, h=None, c=None, t=None):
    h2, c2, t2 = h or raw, c or css, t or trj
    assert (h2, c2, t2) != (raw, css, trj), f"{name}: nothing changed"
    d = os.path.join(outroot, name); os.makedirs(d, exist_ok=True)
    for f, v in (("ghost_of_arcadia.html", h2), ("ghost_of_arcadia.css", c2), ("translation.json", t2)): open(os.path.join(d, f), "w", newline="", encoding="utf8").write(v)
def edit(key, old, new):
    a, b = block(raw, key); blk = raw[a:b]; assert blk.count(old) == 1, (key, old); return raw[:a] + blk.replace(old, new) + raw[b:]
for k, old, new in (("fire_and_fade", "free_action", "passive"), ("rapid_clearance", "free_action", "special_immediate"), ("deadzone_entry", "free_action", "special_immediate"),
                    ("sweep_and_reposition", "free_action", "special_immediate"), ("precision_reacquired", "free_action", "special_immediate"), ("tactical_apex", "free_action", "passive"),
                    ("shatterpoint_protocol", "free_action", "special_immediate"), ("zeroed_vector_killbox", "maneuver", "action")):
    mut(f"{k}_old_economy", h=edit(k, f'economy: "{old}"', f'economy: "{new}"'))
for k in ("suppression_discipline", "deadzone_entry", "hard_coded_reflexes", "saturation_fire", "tactical_apex"):
    mut(f"{k}_limit_session", h=edit(k, 'usage_limit: "scene"', 'usage_limit: "session"'))
mut("endurance_tier_count_dropped", h=edit("endurance_conditioning", 'prerequisite: "",\r\n\t\t\t\tprerequisiteAny: { tier: 2, count: 1 }', 'prerequisite: ""'))
mut("endurance_tier_count_3", h=edit("endurance_conditioning", "count: 1", "count: 3"))
mut("hard_exit_single_gate", h=edit("hard_exit_protocol", 'prerequisite: ["grim_resolve", "tactical_apex"]', 'prerequisite: "grim_resolve"'))
mut("shatterpoint_and_not_or", h=edit("shatterpoint_protocol", 'prerequisite: ["precision_reacquired", "combat_presence"]', 'prerequisiteAll: ["precision_reacquired", "combat_presence"]'))
mut("zeroed_not_capstone", h=edit("zeroed_vector_killbox", "capstone: true", "capstone: false"))
mut("zeroed_cost_20", h=edit("zeroed_vector_killbox", "cost: 30", "cost: 20"))
mut("fire_and_fade_strain_dropped", h=edit("fire_and_fade", 'strain: "1d4"', 'strain: ""'))
mut("tag_back_on_quickdraw", h=edit("quickdraw", "tags: []", 'tags: ["attack"]'))
mut("handgun_skill_back_on_quickdraw", h=edit("quickdraw", "affected_skill: []", 'affected_skill: [ "firearms_handgun", "firearms_smg" ]'))
mut("dodge_back_on_rapid_clearance", h=edit("rapid_clearance", "affected_skill: []", 'affected_skill: [ "dodge" ]'))
a0, b0 = region(raw); seg = raw[a0:b0]; assert seg.count('version: "3.261101"') == 1
mut("old_source_version", h=raw[:a0] + seg.replace('version: "3.261101"', 'version: "2.260315"') + raw[b0:])
i = css.index("/* Career Talent Tracker - Operator - Scene"); j = css.index("/* Career Talent Tracker - Operator - Session")
tail = '[name="attr_show_operator_tactical_apex"][value="1"] ~ .sheet-operator-tactical-apex'
p0 = css.index(tail, i); assert p0 < j, "tactical_apex reveal must sit in the Scene block"
mut("css_scene_reveal_tactical_apex_misspelled", c=css[:p0] + tail.replace("tactical-apex", "tactical-apx") + css[p0 + len(tail):])
mut("tracker_row_class_wrong", h=raw.replace("sheet-tracker-scene sheet-operator-saturation-fire", "sheet-tracker-scene sheet-operator-saturation_fire", 1))
row = re.search(r"\t+<!-- Career Talent: Combat Presence[\s\S]*?</div>\r\n\r\n", raw); assert row
mut("careers_row_combat_presence_dropped", h=raw.replace(row.group(0), "", 1))
k = re.search(r'"career_operator_zeroed_vector_killbox_rules-u": "Type: [A-Za-z ]+', trj); assert k
mut("rules_header_type_wrong", t=trj.replace(k.group(0), '"career_operator_zeroed_vector_killbox_rules-u": "Type: Action', 1))
print("mutants written")
