#!/usr/bin/env python3
"""Mutants of the Marksman migration. usage: python3 -I mut_mk.py <build_dir> <out_root>. Each mutant is one edit to the HTML/CSS/translation; the caller runs the checks against each."""
import sys, re, os
src, outroot = sys.argv[1:3]
rd = lambda f: open(os.path.join(src, f), newline="", encoding="utf8").read()
raw, css, trj = rd("ghost_of_arcadia.html"), rd("ghost_of_arcadia.css"), rd("translation.json")
def region(h):
    a = h.index("\r\n\tmarksman: {\r\n"); b = h.index("\r\n\t},\r\n", a); return a, b
def block(h, key):
    a0, b0 = region(h); a = h.index(f"\r\n\t\t\t{key}: {{\r\n", a0); b = h.index("\r\n\t\t\t}", a); assert a < b0; return a, b
def mut(name, h=None, c=None, t=None):
    h2, c2, t2 = h or raw, c or css, t or trj
    assert (h2, c2, t2) != (raw, css, trj), f"{name}: nothing changed"
    d = os.path.join(outroot, name); os.makedirs(d, exist_ok=True)
    for f, v in (("ghost_of_arcadia.html", h2), ("ghost_of_arcadia.css", c2), ("translation.json", t2)): open(os.path.join(d, f), "w", newline="", encoding="utf8").write(v)
def edit(key, old, new):
    a, b = block(raw, key); blk = raw[a:b]; assert blk.count(old) == 1, (key, old); return raw[:a] + blk.replace(old, new) + raw[b:]
mut("csp_old_single_gate", h=edit("counter_sniper_protocol", 'prerequisite: ["advanced_spotter_doctrine", "glint_trap"]', 'prerequisite: "advanced_spotter_doctrine"'))
mut("csp_gate_glint_only", h=edit("counter_sniper_protocol", 'prerequisite: ["advanced_spotter_doctrine", "glint_trap"]', 'prerequisite: "glint_trap"'))
mut("csp_and_not_or", h=edit("counter_sniper_protocol", 'prerequisite: ["advanced_spotter_doctrine", "glint_trap"]', 'prerequisiteAll: ["advanced_spotter_doctrine", "glint_trap"]'))
for k, old, new in (("kill_chain", "free_action", "special_immediate"), ("windcall", "free_action", "passive"), ("lockdown_shot", "free_action", "action"),
                    ("through_and_through", "free_action", "special_immediate"), ("range_gate", "passive", "free_action"), ("ricochet_geometry", "free_action", "action"),
                    ("dead_line", "action", "special_immediate"), ("kill_confirmed", "free_action", "passive")):
    mut(f"{k}_old_economy", h=edit(k, f'economy: "{old}"', f'economy: "{new}"'))
mut("kill_chain_strain_dropped", h=edit("kill_chain", 'strain: "1"', 'strain: ""'))
mut("dead_line_strain_changed", h=edit("dead_line", 'strain: "1d4"', 'strain: "1d6"'))
mut("dead_line_not_capstone", h=edit("dead_line", "capstone: true", "capstone: false"))
mut("dead_line_cost_20", h=edit("dead_line", "cost: 30", "cost: 20"))
mut("windcall_limit_session", h=edit("windcall", 'usage_limit: "scene"', 'usage_limit: "session"'))
mut("tag_back_on_cold_bore", h=edit("cold_bore", "tags: []", 'tags: ["damage"]'))
mut("rifle_skill_back_on_cold_bore", h=edit("cold_bore", "affected_skill: []", 'affected_skill: [ "firearms_rifle" ]'))
mut("counter_sniper_drill_stealth_dropped", h=edit("counter_sniper_drill", 'affected_skill: [ "perception", "stealth" ]', 'affected_skill: [ "perception" ]'))
mut("advanced_spotter_dodge_dropped", h=edit("advanced_spotter_doctrine", 'affected_skill: [ "dodge" ]', "affected_skill: []"))
a0, b0 = region(raw); seg = raw[a0:b0]; assert seg.count('version: "3.261101"') == 1
mut("old_source_version", h=raw[:a0] + seg.replace('version: "3.261101"', 'version: "2.260315"') + raw[b0:])
sel = '[name="attr_show_marksman_ghost_window"][value="1"] ~ .sheet-marksman-ghost-win_dow'
assert css.count(sel) == 1
# Roll20 rejects the whole stylesheet when a rule holds the word window, so ghost-win_dow is deliberate; each mutant respells one side as ghost-window
mut("css_reveal_ghost_window_respelled", c=css.replace(sel, sel.replace("ghost-win_dow", "ghost-window"), 1))
mut("tracker_row_class_respelled", h=raw.replace("sheet-tracker-session sheet-marksman-ghost-win_dow", "sheet-tracker-session sheet-marksman-ghost-window", 1))
row = re.search(r"\t+<!-- Career Talent: Counter-Sniper Protocol[\s\S]*?</div>\r\n\r\n", raw) or re.search(r"\t+<!-- Career Talent: Counter Sniper Protocol[\s\S]*?</div>\r\n\r\n", raw); assert row
mut("careers_row_csp_dropped", h=raw.replace(row.group(0), "", 1))
k = re.search(r'"career_marksman_dead_line_rules-u": "Type: [A-Za-z ]+', trj); assert k
mut("rules_header_type_wrong", t=trj.replace(k.group(0), '"career_marksman_dead_line_rules-u": "Type: Passive', 1))
print("mutants written")
