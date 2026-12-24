#!/usr/bin/env python3
"""Mutants of the Pathfinder migration. usage: python3 -I mut_pf.py <build_dir> <out_root>. Each mutant is one edit to the HTML/CSS/translation; the caller runs the checks against each."""
import sys, re, os
src, outroot = sys.argv[1:3]
rd = lambda f: open(os.path.join(src, f), newline="", encoding="utf8").read()
raw, css, trj = rd("ghost_of_arcadia.html"), rd("ghost_of_arcadia.css"), rd("translation.json")
def region(h):
    a = h.index("\r\n\tpathfinder: {\r\n"); b = h.index("\r\n\t},\r\n", a); return a, b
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
mut("silent_country_old_gate", h=edit("silent_country", 'prerequisite: "sure_footing"', 'prerequisite: "dead_ground"'))
mut("trail_hardened_old_single", h=edit("trail_hardened", 'prerequisite: "",\r\n\t\t\t\tprerequisiteAll: ["strain_buffer", "sure_footing"]', 'prerequisite: "strain_buffer"'))
mut("trail_hardened_or_not_and", h=edit("trail_hardened", 'prerequisite: "",\r\n\t\t\t\tprerequisiteAll: ["strain_buffer", "sure_footing"]', 'prerequisite: ["strain_buffer", "sure_footing"]'))
mut("trail_hardened_sure_footing_only", h=edit("trail_hardened", 'prerequisiteAll: ["strain_buffer", "sure_footing"]', 'prerequisiteAll: ["sure_footing"]'))
mut("hollow_watch_old_economy", h=edit("hollow_watch", 'economy: "passive"', 'economy: "free_action"'))
mut("read_the_wind_old_economy", h=edit("read_the_wind", 'economy: "passive"', 'economy: "reaction"'))
mut("read_the_wind_limit_none", h=edit("read_the_wind", 'usage_limit: "scene"', 'usage_limit: ""'))
mut("retired_block_dropped", h=raw[:a0] + seg.replace('\t\tretired_talents: {\r\n\t\t\tdead_ground: { name_key: "career_pathfinder_dead_ground-u", tier: 1, cost: 5, usage_limit: "" }\r\n\t\t},\r\n', "", 1) + raw[b0:])
mut("dead_ground_live_again", h=edit("sure_footing", 'name_key: "career_pathfinder_sure_footing-u"', 'name_key: "career_pathfinder_dead_ground-u"'))
mut("sure_footing_cost_10", h=edit("sure_footing", "cost: 5", "cost: 10"))
mut("sure_footing_strain_1", h=edit("sure_footing", 'strain: ""', 'strain: "1"'))
mut("tag_back_on_blood_and_dust", h=edit("blood_and_dust", "tags: []", 'tags: ["tracking_enhancement"]'))
mut("listen_back_on_corner_of_the_eye", h=edit("corner_of_the_eye", 'affected_skill: ["perception", "stealth"]', 'affected_skill: ["listen", "perception", "stealth"]'))
mut("pinned_ground_skills_back", h=edit("pinned_ground", "affected_skill: []", 'affected_skill: ["athletics", "perception", "track"]'))
mut("shadow_perception_back", h=edit("shadow_of_the_fringe", 'affected_skill: ["stealth"]', 'affected_skill: ["perception", "stealth"]'))
mut("old_source_version", h=raw[:a0] + seg.replace('version: "3.261101"', 'version: "2.260315"') + raw[b0:])
sel = '[name="attr_show_pathfinder_read_the_wind"][value="1"] ~ .sheet-pathfinder-read-the-wind'
i = css.index("/* Career Talent Tracker - Pathfinder - Scene"); j = css.index("/* Career Talent Tracker - Pathfinder - Session")
p0 = css.index(sel, i); assert p0 < j, "read_the_wind reveal must sit in the Scene block"
mut("css_scene_reveal_read_the_wind_misspelled", c=css[:p0] + sel.replace("read-the-wind", "read-the-wnd") + css[p0 + len(sel):])
mut("tracker_row_class_wrong", h=raw.replace("sheet-tracker-scene sheet-pathfinder-read-the-wind", "sheet-tracker-scene sheet-pathfinder-read_the_wind", 1))
row = re.search(r"\t+<!-- Career Talent: Sure Footing[\s\S]*?</div>\r\n\r\n", raw); assert row
mut("careers_row_sure_footing_dropped", h=raw.replace(row.group(0), "", 1))
k = re.search(r'"career_pathfinder_read_the_wind_rules-u": "Type: [A-Za-z ]+', trj); assert k
mut("rules_header_type_wrong", t=trj.replace(k.group(0), '"career_pathfinder_read_the_wind_rules-u": "Type: Reaction', 1))
print("mutants written")
