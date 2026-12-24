#!/usr/bin/env python3
"""Mutants of the Faceman migration. usage: python3 -I mut_fm.py <build_dir> <out_root>. Each mutant is one edit to the HTML/CSS/translation; the caller runs the checks against each."""
import sys, re, os
src, outroot = sys.argv[1:3]
rd = lambda f: open(os.path.join(src, f), newline="", encoding="utf8").read()
raw, css, trj = rd("ghost_of_arcadia.html"), rd("ghost_of_arcadia.css"), rd("translation.json")
def region(h):
    a = h.index("\r\n\tfaceman: {\r\n"); b = h.index("\r\n\t},\r\n", a); return a, b
def block(h, key):
    a0, b0 = region(h); a = h.index(f"\r\n\t\t\t{key}: {{\r\n", a0); b = h.index("\r\n\t\t\t}", a); assert a < b0; return a, b
def mut(name, h=None, c=None, t=None):
    h2, c2, t2 = h or raw, c or css, t or trj
    assert (h2, c2, t2) != (raw, css, trj), f"{name}: nothing changed"
    d = os.path.join(outroot, name); os.makedirs(d, exist_ok=True)
    for f, v in (("ghost_of_arcadia.html", h2), ("ghost_of_arcadia.css", c2), ("translation.json", t2)): open(os.path.join(d, f), "w", newline="", encoding="utf8").write(v)
def edit(key, old, new):
    a, b = block(raw, key); blk = raw[a:b]; assert blk.count(old) == 1, (key, old); return raw[:a] + blk.replace(old, new) + raw[b:]
mut("take_the_heat_wrong_gate", h=edit("take_the_heat", 'prerequisite: "follow_my_lead"', 'prerequisite: "draw_the_eye"'))
mut("take_the_heat_cost_10", h=edit("take_the_heat", "cost: 15", "cost: 10"))
mut("take_the_heat_old_economy", h=edit("take_the_heat", 'economy: "reaction"', 'economy: "passive"'))
mut("take_the_heat_session", h=edit("take_the_heat", 'usage_limit: "scene"', 'usage_limit: "session"'))
mut("break_their_confidence_wrong_gate", h=edit("break_their_confidence", 'prerequisite: "take_the_heat"', 'prerequisite: "follow_my_lead"'))
mut("break_their_confidence_strain_dropped", h=edit("break_their_confidence", 'strain: "2"', 'strain: ""'))
mut("break_their_confidence_counter", h=edit("break_their_confidence", 'usage_limit: "scene"', 'usage_limit: "scene",\r\n\t\t\t\tusage_tracker: "counter"'))
mut("dead_man_walking_old_gate", h=edit("dead_man_walking", 'prerequisite: "break_their_confidence"', 'prerequisite: "take_the_heat"'))
mut("dead_man_walking_not_capstone", h=edit("dead_man_walking", "capstone: true", "capstone: false"))
mut("force_the_tell_single_gate", h=edit("force_the_tell", 'prerequisite: ["slip_the_moment", "control_the_narrative"]', 'prerequisite: "slip_the_moment"'))
mut("force_the_tell_and_not_or", h=edit("force_the_tell", 'prerequisite: ["slip_the_moment", "control_the_narrative"]', 'prerequisiteAll: ["slip_the_moment", "control_the_narrative"]'))
mut("force_the_tell_old_economy", h=edit("force_the_tell", 'economy: "maneuver"', 'economy: "reaction"'))
mut("speak_their_language_old_economy", h=edit("speak_their_language", 'economy: "free_action"', 'economy: "maneuver"'))
mut("familiar_signals_old_economy", h=edit("familiar_signals", 'economy: "action"', 'economy: "passive"'))
mut("follow_my_lead_old_economy", h=edit("follow_my_lead", 'economy: "free_action"', 'economy: "reaction"'))
mut("keep_it_messy_old_economy", h=edit("keep_it_messy", 'economy: "reaction"', 'economy: "action"'))
mut("false_opening_old_strain", h=edit("false_opening", 'strain: "1"', 'strain: "1d4"'))
mut("slip_the_moment_old_strain", h=edit("slip_the_moment", 'strain: "1"', 'strain: "1d4"'))
mut("burn_the_opening_old_strain", h=edit("burn_the_opening", 'strain: "1"', 'strain: "1d4"'))
mut("tag_back_on_cover_the_team", h=edit("cover_the_team", "tags: []", 'tags: ["leverage"]'))
mut("take_the_heat_skill_cleared", h=edit("take_the_heat", 'affected_skill: [ "deception", "persuade" ]', "affected_skill: []"))
def drop_retired(h, key):
    a = h.index("\r\n\t\tretired_talents: {\r\n", region(h)[0]); m = re.compile(r"\r\n\t\t\t" + key + r": \{[^\r]*\},?").search(h, a); assert m, key
    return h[:m.start()] + h[m.end():]
mut("retired_missing_everyone_watches_you_bleed", h=drop_retired(raw, "everyone_watches_you_bleed"))
mut("retired_missing_all_eyes_no_cover", h=drop_retired(raw, "all_eyes_no_cover"))
a0, b0 = region(raw); seg = raw[a0:b0]; assert seg.count('version: "3.261101"') == 1
mut("old_source_version", h=raw[:a0] + seg.replace('version: "3.261101"', 'version: "2.260315"') + raw[b0:])
for k in ("take_the_heat", "break_their_confidence"):
    sel = f'[name="attr_show_faceman_{k}"][value="1"] ~ .sheet-faceman-{k.replace("_", "-")}'
    assert css.count(sel) == 1, (k, css.count(sel))
    mut(f"css_reveal_{k}_dropped", c=css.replace(sel, sel + "-x", 1))
    t = re.search(r"\t+<!-- Tracker Career Talent: " + {"take_the_heat": "Take the Heat", "break_their_confidence": "Break Their Confidence"}[k] + r"[\s\S]*?</div>\r\n\r\n", raw); assert t, k
    mut(f"tracker_row_{k}_dropped", h=raw.replace(t.group(0), "", 1))
    row = re.search(r"\t+<!-- Career Talent: " + {"take_the_heat": "Take the Heat", "break_their_confidence": "Break Their Confidence"}[k] + r"[\s\S]*?</div>\r\n\r\n", raw); assert row, k
    mut(f"careers_row_{k}_dropped", h=raw.replace(row.group(0), "", 1))
k = '"career_faceman_take_the_heat_rules-u": "Type: Reaction'
assert trj.count(k) == 1
mut("rules_header_type_wrong", t=trj.replace(k, '"career_faceman_take_the_heat_rules-u": "Type: Action', 1))
mut("everyone_watches_you_bleed_rules_key_left", t=trj.replace('\t"career_faceman_everyone_watches_you_bleed-u"', '\t"career_faceman_everyone_watches_you_bleed_rules-u": "x",\r\n\t"career_faceman_everyone_watches_you_bleed-u"', 1))
print("mutants written")
mut("speak_their_language_group_dropped", h=edit("speak_their_language", '\t\t\t\taffected_skill_group: "etiquette",\r\n', ''))
mut("familiar_signals_group_wrong", h=edit("familiar_signals", 'affected_skill_group: "etiquette"', 'affected_skill_group: "perform"'))
