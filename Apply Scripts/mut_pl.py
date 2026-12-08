#!/usr/bin/env python3
"""Mutants of the Pilot migration. usage: python3 -I mut_pl.py <build_dir> <out_root>. Each mutant is one edit to the HTML/CSS/translation; the caller runs the checks against each."""
import sys, re, os
src, outroot = sys.argv[1:3]
rd = lambda f: open(os.path.join(src, f), newline="", encoding="utf8").read()
raw, css, trj = rd("ghost_of_arcadia.html"), rd("ghost_of_arcadia.css"), rd("translation.json")
def region(h):
    a = h.index("\r\n\tpilot: {\r\n"); b = h.index("\r\n\t},\r\n", a); return a, b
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
a0, b0 = region(raw); seg = raw[a0:b0]
mut("mesh_old_gate_priority_channel", h=edit("combat_integration_mesh", 'prerequisite: "overclock_sync_node"', 'prerequisite: "priority_channel"'))
mut("mesh_limit_session", h=edit("combat_integration_mesh", 'usage_limit: "scene"', 'usage_limit: "session"'))
mut("mesh_strain_blank", h=edit("combat_integration_mesh", 'strain: "1"', 'strain: ""'))
mut("tethered_strain_blank", h=edit("tethered_assault_ai", 'strain: "2"', 'strain: ""'))
mut("overdrive_limit_session", h=edit("overdrive_calibration", 'usage_limit: "scene"', 'usage_limit: "session"'))
mut("throttle_economy_free", h=edit("throttle_reflex", 'economy: "passive"', 'economy: "free_action"'))
mut("emergency_bypass_wrong_gate", h=edit("emergency_bypass", 'prerequisite: "combat_rigging"', 'prerequisite: "remote_override"'))
mut("system_isolation_wrong_gate", h=edit("system_isolation", 'prerequisite: "emergency_bypass"', 'prerequisite: "combat_rigging"'))
mut("crash_discipline_cost_15", h=edit("crash_discipline", "cost: 20", "cost: 15"))
mut("last_flight_not_capstone", h=edit("last_flight_protocol", "capstone: true", "capstone: false"))
mut("last_flight_limit_scene", h=edit("last_flight_protocol", 'usage_limit: "session"', 'usage_limit: "scene"'))
mut("rigsight_live_again", h=edit("emergency_bypass", 'name_key: "career_pilot_emergency_bypass-u"', 'name_key: "career_pilot_rigsight_linkage-u"'))
mut("retired_block_one_missing", h=raw[:a0] + seg.replace('\t\t\trigsight_linkage: {', '\t\t\txrigsight_linkage: {', 1) + raw[b0:])
mut("tag_back_on_remote_override", h=edit("remote_override", "tags: []", 'tags: ["command"]'))
mut("slicing_missing_on_remote_override", h=edit("remote_override", 'affected_skill: [ "slicing" ]', "affected_skill: []"))
mut("drone_operation_back_on_swarm", h=edit("swarm_logic_override", "affected_skill: []", 'affected_skill: [ "drone_operation" ]'))
mut("pilot_group_back_on_jet_wash", h=edit("jet_wash_drift", "strain: ", 'affected_skill_group: "pilot",\r\n\t\t\t\tstrain: ') if False else edit("jet_wash_drift", "usage_limit: \"scene\",", 'usage_limit: "scene",\r\n\t\t\t\taffected_skill_group: "pilot",'))
mut("old_source_version", h=raw[:a0] + seg.replace('version: "3.261101"', 'version: "2.260315"') + raw[b0:])
sel = '[name="attr_show_pilot_overdrive_calibration"][value="1"] ~ .sheet-pilot-overdrive-calibration'
i = css.index("/* Career Talent Tracker - Pilot - Scene"); j = css.index("/* Career Talent Tracker - Pilot - Session")
p0 = css.index(sel, i); assert p0 < j, "overdrive reveal must sit in the Scene block"
mut("css_scene_reveal_overdrive_misspelled", c=css[:p0] + sel.replace("overdrive-calibration", "overdrive-calibraton") + css[p0 + len(sel):])
sel2 = '[name="attr_show_pilot_system_isolation"][value="1"] ~ .sheet-pilot-system-isolation'
p1 = css.index(sel2, i); assert p1 < j
mut("css_scene_reveal_system_isolation_dropped", c=css[:p1 - len('.ui-dialog .tab-content .charsheet input')] + css[p1 + len(sel2) + 2:] if False else css.replace('.ui-dialog .tab-content .charsheet input' + sel2 + ",\r\n", "", 1))
mut("tracker_row_class_wrong", h=raw.replace("sheet-tracker-scene sheet-pilot-system-isolation", "sheet-tracker-scene sheet-pilot-system_isolation", 1))
row = re.search(r"\t+<!-- Career Talent: Crash Discipline[\s\S]*?</div>\r\n\r\n", raw); assert row
mut("careers_row_crash_discipline_dropped", h=raw.replace(row.group(0), "", 1))
k = re.search(r'"career_pilot_last_flight_protocol_rules-u": "Type: [A-Za-z ]+', trj); assert k
mut("rules_header_type_wrong", t=trj.replace(k.group(0), '"career_pilot_last_flight_protocol_rules-u": "Type: Action', 1))
print("mutants written")
