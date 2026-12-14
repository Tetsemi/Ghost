#!/usr/bin/env python3
"""Mutants of the Spirit Warden migration. usage: python3 -I mut_spw.py <build_dir> <out_root>. Each mutant is one edit to the HTML/CSS/translation; the caller runs the checks against each."""
import sys, re, os
src, outroot = sys.argv[1:3]
rd = lambda f: open(os.path.join(src, f), newline="", encoding="utf8").read()
raw, css, trj = rd("ghost_of_arcadia.html"), rd("ghost_of_arcadia.css"), rd("translation.json")
def region(h):
    a = h.index("\r\n\tspirit_warden: {\r\n"); b = h.index("\r\n\t},\r\n", a); return a, b
def block(h, key):
    a0, b0 = region(h); a = h.index(f"\r\n\t\t\t{key}: {{\r\n", a0); b = h.index("\r\n\t\t\t}", a); assert a < b0; return a, b
def mut(name, h=None, c=None, t=None):
    h2, c2, t2 = h or raw, c or css, t or trj
    assert (h2, c2, t2) != (raw, css, trj), f"{name}: nothing changed"
    d = os.path.join(outroot, name); os.makedirs(d, exist_ok=True)
    for f, v in (("ghost_of_arcadia.html", h2), ("ghost_of_arcadia.css", c2), ("translation.json", t2)): open(os.path.join(d, f), "w", newline="", encoding="utf8").write(v)
def edit(key, old, new):
    a, b = block(raw, key); blk = raw[a:b]; assert blk.count(old) == 1, (key, old); return raw[:a] + blk.replace(old, new) + raw[b:]
mut("companions_senses_wrong_gate", h=edit("companions_senses", 'prerequisite: "spirit_companion"', 'prerequisite: "spirit_courtesy"'))
mut("true_partnership_wrong_gate", h=edit("true_partnership", 'prerequisite: "practiced_partnership"', 'prerequisite: "shared_blessing"'))
mut("tier1_gate_added", h=edit("hold_your_ground", 'prerequisite: ""', 'prerequisite: "mend_spirit"'))
mut("shared_resolve_strain_filled", h=edit("shared_resolve", 'strain: ""', 'strain: "1d4"'))
mut("spirit_companion_strain_wrong", h=edit("spirit_companion", 'strain: "2"', 'strain: "1"'))
mut("mend_spirit_dice_wrong", h=edit("mend_spirit", 'strain: "1d4"', 'strain: "1d6"'))
mut("sever_the_working_strain_wrong", h=edit("sever_the_working", 'strain: "3"', 'strain: "2"'))
mut("preserve_the_spirit_scene", h=edit("preserve_the_spirit", 'usage_limit: "session"', 'usage_limit: "scene"'))
mut("spirit_companion_counter_dropped", h=edit("spirit_companion", '\r\n\t\t\t\tusage_tracker: "counter",', ''))
mut("deepened_bond_gains_limit", h=edit("deepened_bond", 'usage_limit: ""', 'usage_limit: "scene"'))
mut("shelter_economy_action", h=edit("shelter_the_displaced", 'economy: "one_minute"', 'economy: "action"'))
mut("restore_the_spirit_economy_action", h=edit("restore_the_spirit", 'economy: "full_scene"', 'economy: "action"'))
mut("break_the_influence_tag_dropped", h=edit("break_the_influence", 'tags: ["spell", "close_cast"]', 'tags: ["spell"]'))
mut("spirit_strike_tag_v_dropped", h=edit("spirit_strike", 'tags: ["spell", "v"]', 'tags: ["spell"]'))
mut("hold_your_ground_tag_added", h=edit("hold_your_ground", "tags: []", 'tags: ["spell"]'))
mut("true_partnership_not_capstone", h=edit("true_partnership", "capstone: true", "capstone: false"))
a0, b0 = region(raw); seg = raw[a0:b0]
m = re.search(r"\t\t\tavatars_mandate: \{ name_key[^\r]*\r\n", seg); assert m
mut("retired_entry_dropped", h=raw[:a0] + seg.replace(m.group(0), "", 1) + raw[b0:])
assert seg.count('version: "3.261101"') == 1
mut("old_source_version", h=raw[:a0] + seg.replace('version: "3.261101"', 'version: "2.260315"') + raw[b0:])
sel = '[name="attr_show_spirit_warden_spirit_courtesy"][value="1"] ~ .sheet-spirit-warden-spirit-courtesy'
assert css.count(sel) == 1, css.count(sel)
mut("css_reveal_spirit_courtesy_dropped", c=css.replace(sel, '[name="attr_show_spirit_warden_spirit_courtesy"][value="1"] ~ .sheet-spirit-warden-spirit-courtesy-x', 1))
hdr = "/* Career Talent Tracker - Spirit Warden - Session */\r\n"; assert css.count(hdr) == 1
mut("css_reveal_deepened_bond_still_listed", c=css.replace(hdr, hdr + '.ui-dialog .tab-content .charsheet input[name="attr_show_spirit_warden_deepened_bond"][value="1"] ~ .sheet-spirit-warden-deepened-bond,\r\n', 1))
t = re.search(r"\t+<!-- Tracker Career Talent: Companion[^\r\n]*Senses[\s\S]*?</div>\r\n\r\n", raw)
assert t, "no companions senses tracker row"
mut("tracker_row_companions_senses_dropped", h=raw.replace(t.group(0), "", 1))
k = re.search(r'"career_spirit_warden_mend_spirit_rules-u": "Type: Action', trj); assert k
mut("rules_header_type_wrong", t=trj.replace(k.group(0), '"career_spirit_warden_mend_spirit_rules-u": "Type: Passive', 1))
old = '\t"career_spirit_warden_basic_ritual_circle-u"'
assert trj.count(old) == 1
mut("retired_name_key_dropped", t=re.sub(r'\t"career_spirit_warden_basic_ritual_circle-u": [^\r\n]*\r\n', "", trj, count=1))
print("mutants written")
