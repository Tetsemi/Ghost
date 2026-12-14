#!/usr/bin/env python3
"""Mutants of the Shadowblade migration. usage: python3 -I mut_sdb.py <build_dir> <out_root>. Each mutant is one edit to the HTML/CSS/translation; the caller runs the checks against each."""
import sys, re, os
src, outroot = sys.argv[1:3]
rd = lambda f: open(os.path.join(src, f), newline="", encoding="utf8").read()
raw, css, trj = rd("ghost_of_arcadia.html"), rd("ghost_of_arcadia.css"), rd("translation.json")
def region(h):
    a = h.index("\r\n\tshadowblade: {\r\n"); b = h.index("\r\n\t},\r\n", a); return a, b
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
mut("final_knife_old_gate", h=edit("final_knife", 'prerequisite: "phantom_reversal"', 'prerequisite: "draw_and_cut"'))
mut("final_knife_wrong_gate", h=edit("final_knife", 'prerequisite: "phantom_reversal"', 'prerequisite: "blurred_step"'))
mut("phantom_reversal_old_gate", h=edit("phantom_reversal", 'prerequisite: ["draw_and_cut", "momentum_slice"]', 'prerequisite: "draw_and_cut"'))
mut("phantom_reversal_pair_wrong", h=edit("phantom_reversal", '"momentum_slice"]', '"phantom_execution"]'))
mut("blurred_step_old_gate", h=edit("blurred_step", 'prerequisite: ["draw_and_cut", "phantom_execution"]', 'prerequisite: "draw_and_cut"'))
mut("blurred_step_pair_wrong", h=edit("blurred_step", '"phantom_execution"]', '"momentum_slice"]'))
mut("phantom_reversal_strain_blank", h=edit("phantom_reversal", 'strain: "1"', 'strain: ""'))
mut("phantom_reversal_economy_reaction", h=edit("phantom_reversal", 'economy: "free_action"', 'economy: "reaction"'))
mut("draw_and_cut_economy_special", h=edit("draw_and_cut", 'economy: "passive"', 'economy: "special_immediate"'))
mut("draw_and_cut_limit_none", h=edit("draw_and_cut", 'usage_limit: "scene"', 'usage_limit: ""'))
mut("phantom_execution_limit_scene", h=edit("phantom_execution", 'usage_limit: "session"', 'usage_limit: "scene"'))
mut("momentum_slice_pair_dropped", h=edit("momentum_slice", 'prerequisite: ["cloak_in_motion", "throw_move_strike"]', 'prerequisite: "cloak_in_motion"'))
mut("unerring_step_strain_changed", h=edit("unerring_step", 'strain: "1d4"', 'strain: "1d6"'))
mut("final_knife_not_capstone", h=edit("final_knife", "capstone: true", "capstone: false"))
mut("quiet_terror_cost_15", h=edit("quiet_terror", "cost: 20", "cost: 15"))
mut("tag_back_on_ghost_opener", h=edit("ghost_opener", "tags: []", 'tags: ["setup"]'))
mut("throw_back_on_ghost_opener", h=edit("ghost_opener", "affected_skill: []", 'affected_skill: [ "throw" ]'))
mut("athletics_missing_on_pressure_point", h=edit("pressure_point", 'affected_skill: [ "athletics", "coordination" ]', "affected_skill: []"))
mut("coordination_missing_on_unerring_step", h=edit("unerring_step", '"athletics", "coordination", "stealth"', '"athletics", "stealth"'))
mut("group_back_on_spinal_cut", h=edit("spinal_cut", "usage_limit: \"scene\",", 'usage_limit: "scene",\r\n\t\t\t\taffected_skill_group: "combat_melee",'))
mut("old_source_version", h=raw[:a0] + seg.replace('version: "3.261101"', 'version: "2.260315"') + raw[b0:])
mut("stray_retired_block", h=raw[:a0] + seg.replace("\r\n\t\tsource:", "\r\n\t\tretired_talents: {\r\n\t\t\tghost_opener: { name_key: \"career_shadowblade_ghost_opener-u\", tier: 1, cost: 5, usage_limit: \"scene\" }\r\n\t\t},\r\n\t\tsource:", 1) + raw[b0:])
sel = '[name="attr_show_shadowblade_draw_and_cut"][value="1"] ~ .sheet-shadowblade-draw-and-cut'
i = css.index("/* Career Talent Tracker - Shadowblade - Scene"); j = css.index("/* Career Talent Tracker - Shadowblade - Session")
p0 = css.index(sel, i); assert p0 < j, "draw and cut reveal must sit in the Scene block"
mut("css_scene_reveal_draw_and_cut_misspelled", c=css[:p0] + sel.replace("draw-and-cut", "draw-and-cu") + css[p0 + len(sel):])
mut("css_scene_reveal_spinal_cut_dropped", c=css.replace('.ui-dialog .tab-content .charsheet input[name="attr_show_shadowblade_spinal_cut"][value="1"] ~ .sheet-shadowblade-spinal-cut,\r\n', "", 1))
mut("tracker_row_class_wrong", h=raw.replace("sheet-tracker-scene sheet-shadowblade-draw-and-cut", "sheet-tracker-scene sheet-shadowblade-draw_and_cut", 1))
row = re.search(r"\t+<!-- Career Talent: Phantom Reversal[\s\S]*?</div>\r\n\r\n", raw); assert row
mut("careers_row_phantom_reversal_dropped", h=raw.replace(row.group(0), "", 1))
k = re.search(r'"career_shadowblade_final_knife_rules-u": "Type: [A-Za-z ]+', trj); assert k
mut("rules_header_type_wrong", t=trj.replace(k.group(0), '"career_shadowblade_final_knife_rules-u": "Type: Action', 1))
print("mutants written")
