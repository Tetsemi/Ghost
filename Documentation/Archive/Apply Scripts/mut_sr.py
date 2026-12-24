#!/usr/bin/env python3
"""Mutants of the Street Ronin migration. usage: python3 -I mut_sr.py <build_dir> <out_root>. Each mutant is one edit to the HTML/CSS/translation; the caller runs the checks against each."""
import sys, re, os
src, outroot = sys.argv[1:3]
rd = lambda f: open(os.path.join(src, f), newline="", encoding="utf8").read()
raw, css, trj = rd("ghost_of_arcadia.html"), rd("ghost_of_arcadia.css"), rd("translation.json")
def region(h):
    a = h.index("\r\n\tstreet_ronin: {\r\n"); b = h.index("\r\n\t},\r\n", a); return a, b
def block(h, key):
    a0, b0 = region(h); a = h.index(f"\r\n\t\t\t{key}: {{\r\n", a0); b = h.index("\r\n\t\t\t}", a); assert a < b0; return a, b
def mut(name, h=None, c=None, t=None):
    h2, c2, t2 = h or raw, c or css, t or trj
    assert (h2, c2, t2) != (raw, css, trj), f"{name}: nothing changed"
    d = os.path.join(outroot, name); os.makedirs(d, exist_ok=True)
    for f, v in (("ghost_of_arcadia.html", h2), ("ghost_of_arcadia.css", c2), ("translation.json", t2)): open(os.path.join(d, f), "w", newline="", encoding="utf8").write(v)
def edit(key, old, new):
    a, b = block(raw, key); blk = raw[a:b]; assert blk.count(old) == 1, (key, old); return raw[:a] + blk.replace(old, new) + raw[b:]
a0, b0 = region(raw); seg = raw[a0:b0]
mut("slip_the_gap_old_gate", h=edit("slip_the_gap", 'prerequisite: "urban_footwork"', 'prerequisite: ""'))
mut("slip_the_gap_wrong_gate", h=edit("slip_the_gap", 'prerequisite: "urban_footwork"', 'prerequisite: "clean_entry"'))
mut("slip_the_gap_anytier_back", h=edit("slip_the_gap", 'prerequisite: "urban_footwork"', 'prerequisite: "",\r\n\t\t\t\tprerequisiteAny: { tier: 1, count: 1 }'))
mut("steel_reflex_old_gate", h=edit("steel_reflex", 'prerequisite: "disciplined_focus"', 'prerequisite: ""'))
mut("steel_reflex_wrong_gate", h=edit("steel_reflex", 'prerequisite: "disciplined_focus"', 'prerequisite: "strain_buffer"'))
mut("hold_the_line_old_gate", h=edit("hold_the_line", 'prerequisite: "interception_cut"', 'prerequisite: "posture_breaker"'))
mut("stillness_old_gate", h=edit("stillness_in_motion", 'prerequisite: "slip_the_gap"', 'prerequisite: "posture_breaker"'))
mut("duelmasters_old_gate", h=edit("duelmasters_claim", 'prerequisite: "steel_calm"', 'prerequisite: "hold_the_line"'))
mut("steel_calm_gate_dropped", h=edit("steel_calm", 'prerequisite: "hold_the_line"', 'prerequisite: ""'))
mut("slip_the_gap_limit_session", h=edit("slip_the_gap", 'usage_limit: "scene"', 'usage_limit: "session"'))
mut("steel_reflex_limit_session", h=edit("steel_reflex", 'usage_limit: "scene"', 'usage_limit: "session"'))
mut("breath_limit_session", h=edit("breath_before_the_cut", 'usage_limit: "scene"', 'usage_limit: "session"'))
mut("draw_cut_limit_session", h=edit("draw_cut", 'usage_limit: "scene"', 'usage_limit: "session"'))
mut("hold_the_line_limit_session", h=edit("hold_the_line", 'usage_limit: "scene"', 'usage_limit: "session"'))
mut("no_second_strike_limit_session", h=edit("no_second_strike", 'usage_limit: "scene"', 'usage_limit: "session"'))
mut("steel_calm_limit_session", h=edit("steel_calm", 'usage_limit: "scene"', 'usage_limit: "session"'))
mut("steel_calm_strain_blank", h=edit("steel_calm", 'strain: "2"', 'strain: ""'))
mut("interception_cut_strain_1d4", h=edit("interception_cut", 'strain: "1"', 'strain: "1d4"'))
mut("breath_strain_blank", h=edit("breath_before_the_cut", 'strain: "1"', 'strain: ""'))
mut("draw_cut_strain_blank", h=edit("draw_cut", 'strain: "1"', 'strain: ""'))
mut("ghost_step_strain_blank", h=edit("ghost_step", 'strain: "1"', 'strain: ""'))
mut("combat_rhythm_economy_reaction", h=edit("combat_rhythm", 'economy: "free_action"', 'economy: "reaction"'))
mut("ghost_walk_not_capstone", h=edit("ghost_walk", "capstone: true", "capstone: false"))
mut("quiet_cost_wrong", h=edit("steel_calm", "cost: 20", "cost: 15"))
mut("tag_back_on_clean_entry", h=edit("clean_entry", "tags: []", 'tags: ["draw_strike"]'))
mut("group_back_on_posture_breaker", h=edit("posture_breaker", "usage_limit: \"scene\",", 'usage_limit: "scene",\r\n\t\t\t\taffected_skill_group: "combat_melee",'))
mut("athletics_back_on_urban_footwork", h=edit("urban_footwork", "affected_skill: []", 'affected_skill: [ "athletics", "dodge" ]'))
mut("dodge_missing_on_duelmasters_claim", h=edit("duelmasters_claim", 'affected_skill: [ "dodge" ]', "affected_skill: []"))
mut("melee_missing_on_blade_discipline", h=edit("blade_discipline", '"dodge", "melee_weapons"', '"dodge"'))
mut("old_source_version", h=raw[:a0] + seg.replace('version: "3.261101"', 'version: "2.260315"') + raw[b0:])
mut("stray_retired_block", h=raw[:a0] + seg.replace("\r\n\t\tsource:", "\r\n\t\tretired_talents: {\r\n\t\t\tclean_entry: { name_key: \"career_street_ronin_clean_entry-u\", tier: 1, cost: 5, usage_limit: \"\" }\r\n\t\t},\r\n\t\tsource:", 1) + raw[b0:])
sel = '[name="attr_show_street_ronin_slip_the_gap"][value="1"] ~ .sheet-street-ronin-slip-the-gap'
i = css.index("/* Career Talent Tracker - Street Ronin - Scene"); j = css.index("/* Career Talent Tracker - Street Ronin - Session")
p0 = css.index(sel, i); assert p0 < j, "slip the gap reveal must sit in the Scene block"
mut("css_scene_reveal_slip_the_gap_misspelled", c=css[:p0] + sel.replace("slip-the-gap", "slip-the-ga") + css[p0 + len(sel):])
mut("css_scene_reveal_hold_the_line_dropped", c=css.replace('.ui-dialog .tab-content .charsheet input[name="attr_show_street_ronin_hold_the_line"][value="1"] ~ .sheet-street-ronin-hold-the-line,\r\n', "", 1))
mut("css_scene_reveal_steel_calm_duplicated", c=css.replace('.ui-dialog .tab-content .charsheet input[name="attr_show_street_ronin_steel_calm"][value="1"] ~ .sheet-street-ronin-steel-calm', '.ui-dialog .tab-content .charsheet input[name="attr_show_street_ronin_steel_calm"][value="1"] ~ .sheet-street-ronin-steel-calm,\r\n.ui-dialog .tab-content .charsheet input[name="attr_show_street_ronin_steel_calm"][value="1"] ~ .sheet-street-ronin-steel-calm', 1))
mut("tracker_row_class_wrong", h=raw.replace("sheet-tracker-scene sheet-street-ronin-slip-the-gap", "sheet-tracker-scene sheet-street_ronin-slip-the-gap", 1))
mut("tracker_row_in_wrong_cadence", h=raw.replace("sheet-tracker-scene sheet-street-ronin-steel-calm", "sheet-tracker-session sheet-street-ronin-steel-calm", 1))
row = re.search(r"\t+<!-- Career Talent: Slip the Gap[\s\S]*?</div>\r\n\r\n", raw); assert row
mut("careers_row_slip_the_gap_dropped", h=raw.replace(row.group(0), "", 1))
k = re.search(r'"career_street_ronin_slip_the_gap_rules-u": "[^"]{6}', trj); assert k
mut("rules_text_clobbered", t=trj.replace(k.group(0), k.group(0)[:-6] + "XXXXXX", 1))
print("mutants written")
