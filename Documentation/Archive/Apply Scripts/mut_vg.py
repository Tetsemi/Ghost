#!/usr/bin/env python3
"""Mutants of the Vanguard migration. usage: python3 -I mut_vg.py <build_dir> <out_root>. Each mutant is one edit to the HTML/CSS/translation; the caller runs the checks against each."""
import sys, re, os
src, outroot = sys.argv[1:3]
rd = lambda f: open(os.path.join(src, f), newline="", encoding="utf8").read()
raw, css, trj = rd("ghost_of_arcadia.html"), rd("ghost_of_arcadia.css"), rd("translation.json")
def region(h):
	a = h.index("\r\n\tvanguard: {\r\n"); b = h.index("\r\n\t},\r\n", a); return a, b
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
# gates
mut("fieldcraft_old_gate", h=edit("fieldcraft", 'prerequisite: "covering_fire"', 'prerequisite: "read_the_field"'))
mut("fieldcraft_gate_dropped", h=edit("fieldcraft", 'prerequisite: "covering_fire"', 'prerequisite: ""'))
mut("last_round_old_gate", h=edit("last_round", 'prerequisite: "endurance_conditioning"', 'prerequisite: "iron_gut"'))
mut("last_round_gate_dropped", h=edit("last_round", 'prerequisite: "endurance_conditioning"', 'prerequisite: ""'))
mut("endurance_gate_dropped", h=edit("endurance_conditioning", 'prerequisite: "weight_of_experience"', 'prerequisite: ""'))
mut("endurance_wrong_gate", h=edit("endurance_conditioning", 'prerequisite: "weight_of_experience"', 'prerequisite: "keep_moving"'))
mut("unbroken_gate_dropped", h=edit("unbroken", 'prerequisite: "last_round"', 'prerequisite: ""'))
# cadence
mut("beaten_zone_limit_session", h=edit("beaten_zone", 'usage_limit: "scene"', 'usage_limit: "session"'))
mut("fire_and_adapt_limit_session", h=edit("fire_and_adapt", 'usage_limit: "scene"', 'usage_limit: "session"'))
mut("weapon_platform_limit_session", h=edit("weapon_platform", 'usage_limit: "scene"', 'usage_limit: "session"'))
mut("old_dog_limit_blank", h=edit("old_dog", 'usage_limit: "session"', 'usage_limit: ""'))
# Strain
mut("covering_fire_strain_blank", h=edit("covering_fire", 'strain: "1"', 'strain: ""'))
mut("grind_them_down_strain_1", h=edit("grind_them_down", 'strain: "2"', 'strain: "1"'))
mut("unit_anchor_strain_1", h=edit("unit_anchor", 'strain: "2"', 'strain: "1"'))
mut("last_round_strain_1d4", h=edit("last_round", 'strain: "2"', 'strain: "1d4"'))
mut("weapon_platform_strain_1d4", h=edit("weapon_platform", 'strain: "2"', 'strain: "1d4"'))
mut("old_dog_strain_blank", h=edit("old_dog", 'strain: "1d4"', 'strain: ""'))
# economy
mut("open_the_lane_economy_special", h=edit("open_the_lane", 'economy: "free_action"', 'economy: "special_immediate"'))
mut("weapon_platform_economy_action", h=edit("weapon_platform", 'economy: "maneuver"', 'economy: "action"'))
mut("dead_ground_economy_maneuver", h=edit("dead_ground", 'economy: "free_action"', 'economy: "maneuver"'))
mut("old_dog_economy_passive", h=edit("old_dog", 'economy: "free_action"', 'economy: "passive"'))
mut("unbroken_economy_special", h=edit("unbroken", 'economy: "free_action"', 'economy: "special_immediate"'))
# capstone, cost, tags, derived skills
mut("dead_ground_not_capstone", h=edit("dead_ground", "capstone: true", "capstone: false"))
mut("keep_moving_cost_wrong", h=edit("keep_moving", "cost: 10", "cost: 5"))
mut("tag_back_on_dig_in", h=edit("dig_in", "tags: []", 'tags: ["brace"]'))
mut("heavy_weapons_back_on_covering_fire", h=edit("covering_fire", "affected_skill: []", 'affected_skill: ["heavy_weapons", "firearms_rifle"]'))
mut("dodge_missing_on_dig_in", h=edit("dig_in", 'affected_skill: ["dodge"]', "affected_skill: []"))
mut("first_aid_back_on_unit_anchor", h=edit("unit_anchor", "affected_skill: []", 'affected_skill: ["first_aid"]'))
mut("dodge_missing_on_tactical_anchor", h=edit("tactical_anchor", 'affected_skill: ["dodge"]', "affected_skill: []"))
# source and retired block
mut("old_source_version", h=raw[:a0] + seg.replace('version: "3.261101"', 'version: "2.260315"') + raw[b0:])
rb = re.search(r"\r\n\t\tretired_talents: \{\r\n.*?\r\n\t\t\},", seg, re.S); assert rb
mut("retired_block_removed", h=raw[:a0] + seg.replace(rb.group(0), "", 1) + raw[b0:])
mut("stray_retired_keep_moving", h=raw[:a0] + seg.replace("iron_gut: {", 'keep_moving: { name_key: "career_vanguard_keep_moving-u", tier: 2, cost: 10, usage_limit: "scene" },\r\n\t\t\tiron_gut: {', 1) + raw[b0:])
# CSS reveal blocks
hs = "/* Career Talent Tracker - Vanguard - Scene */\r\n"; hn = "/* Career Talent Tracker - Vanguard - Session */\r\n"
bz = '.ui-dialog .tab-content .charsheet input[name="attr_show_vanguard_beaten_zone"][value="1"] ~ .sheet-vanguard-beaten-zone'
assert css.count(bz + ",\r\n") == 1 and css.index(hs) < css.index(bz) < css.index(hn)
mut("css_scene_reveal_beaten_zone_dropped", c=css.replace(bz + ",\r\n", "", 1))
mut("css_session_reveal_beaten_zone_back", c=css.replace(hn, hn + bz + ",\r\n", 1))
fa = '.ui-dialog .tab-content .charsheet input[name="attr_show_vanguard_fire_and_adapt"][value="1"] ~ .sheet-vanguard-fire-and-adapt'
assert css.count(fa) == 1
mut("css_scene_reveal_fire_and_adapt_misspelled", c=css.replace(fa, fa.replace("fire-and-adapt", "fire-and-adap"), 1))
od = '.ui-dialog .tab-content .charsheet input[name="attr_show_vanguard_old_dog"][value="1"] ~ .sheet-vanguard-old-dog'
assert css.count(od + ",\r\n") == 1 and css.index(hn) < css.index(od)
mut("css_session_reveal_old_dog_dropped", c=css.replace(od + ",\r\n", "", 1))
wp = '.ui-dialog .tab-content .charsheet input[name="attr_show_vanguard_weapon_platform"][value="1"] ~ .sheet-vanguard-weapon-platform'
assert css.count(wp) == 1
mut("css_scene_reveal_weapon_platform_duplicated", c=css.replace(wp, wp + ",\r\n" + wp, 1))
# tracker rows
mut("tracker_row_class_wrong", h=raw.replace("sheet-tracker-scene sheet-vanguard-beaten-zone", "sheet-tracker-scene sheet-vanguard_beaten-zone", 1))
mut("tracker_row_in_wrong_cadence", h=raw.replace("sheet-tracker-scene sheet-vanguard-beaten-zone", "sheet-tracker-session sheet-vanguard-beaten-zone", 1))
mut("tracker_row_old_dog_in_scene", h=raw.replace("sheet-tracker-session sheet-vanguard-old-dog", "sheet-tracker-scene sheet-vanguard-old-dog", 1))
# Careers rows and rules text
row = re.search(r"\t+<!-- Career Talent: Endurance Conditioning \| key: career_vanguard_endurance_conditioning[\s\S]*?</div>\r\n\r\n", raw); assert row
mut("careers_row_endurance_conditioning_dropped", h=raw.replace(row.group(0), "", 1))
k = re.search(r'"career_vanguard_endurance_conditioning_rules-u": "[^"]{6}', trj); assert k
mut("rules_text_clobbered", t=trj.replace(k.group(0), k.group(0)[:-6] + "XXXXXX", 1))
k2 = '"career_vanguard_endurance_conditioning-u": "Endurance Conditioning",\r\n'; assert trj.count(k2) == 1
mut("added_name_key_missing", t=trj.replace(k2, "", 1))
print("mutants written")
