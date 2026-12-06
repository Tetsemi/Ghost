import os, shutil, subprocess, sys
SRC = "build_ds"; env = dict(os.environ, NODE_PATH="/home/claude/work/nm/node_modules")
F = {f: open(f"{SRC}/{f}", encoding="utf8", newline="").read() for f in ("ghost_of_arcadia.html", "ghost_of_arcadia.css", "translation.json")}
NL = "\r\n"
def mut(label, f, old, new, runner, expect):
    n = F[f].count(old); assert n == 1, f"{label}: anchor matched {n}"
    d = f"/tmp/mut_ds/{label}"; shutil.rmtree(d, ignore_errors=True); os.makedirs(d)
    for g, t in F.items(): open(f"{d}/{g}", "w", encoding="utf8", newline="").write(t)
    mutated = F[f].replace(old, new); assert mutated != F[f], "mutation did not change the file"
    open(f"{d}/{f}", "w", encoding="utf8", newline="").write(mutated)
    cmd = {"rec": ["node", "CS/test_career_reconcile.js", f"{d}/ghost_of_arcadia.html"],
           "trees": [sys.executable, "-I", "tools/test_career_trees.py", f"{d}/ghost_of_arcadia.html", f"{d}/translation.json", "trees.json", "tools/gen_career_trees.py", "tools/dump_cdm.js"]}[runner]
    r = subprocess.run(cmd, capture_output=True, text=True, env=env); out = r.stdout + r.stderr
    hit = [l for l in out.splitlines() if expect in l]
    print(("CAUGHT " if r.returncode != 0 and hit else ("EXIT-ONLY(no match for %r) " % expect if r.returncode != 0 else "SURVIVED ")) + label + ("" if hit else "   | " + out.strip().splitlines()[-1][:120]))
H = "ghost_of_arcadia.html"
ds_html = F[H]
def row_span(k):
    a = ds_html.index(f"<!-- Career Talent: ") ; return a
fterr = ds_html.index("key: career_dreamshaper_false_terrain |")
fspan = ds_html.index('<span class="sheet-career-talent-prereq" data-i18n="career_dreamshaper_threatening_apparition-u"></span>', fterr)
span_old = '<span class="sheet-career-talent-prereq" data-i18n="career_dreamshaper_threatening_apparition-u"></span>'
# the same span text also appears on other rows? anchor with the row's own description line so it is unique
desc = '<span class="sheet-career-talent-description" data-i18n="career_dreamshaper_false_terrain_rules-u"></span>'
mut("stale_prereq_span", H, desc + NL + "\t" * 13 + span_old, desc + NL + "\t" * 13 + span_old.replace("threatening_apparition", "phantom_threat"), "trees", "prerequisite spans name")
mut("datamap_prereq_reverted", H, 'prerequisite: "threatening_apparition"\r\n\t\t\t},\r\n\t\t\tmirror_shroud', 'prerequisite: "phantom_threat"\r\n\t\t\t},\r\n\t\t\tmirror_shroud', "rec", "D6 ")
mut("datamap_prereq_reverted_trees", H, 'prerequisite: "threatening_apparition"\r\n\t\t\t},\r\n\t\t\tmirror_shroud', 'prerequisite: "phantom_threat"\r\n\t\t\t},\r\n\t\t\tmirror_shroud', "trees", "prerequisite")
mut("usage_limit_regressed", H, 'tag: "disrupt" },\r\n\t\t\t\tstrain: "3",\r\n\t\t\t\tusage_limit: "scene"', 'tag: "disrupt" },\r\n\t\t\t\tstrain: "3",\r\n\t\t\t\tusage_limit: "session"', "trees", "usage")
mut("tracker_row_for_retired", H, "<!-- Tracker Career Talent INDEX (scene) -->" + NL + "\t\t\t\t\t\t\t<!-- - career_dreamshaper_distracting_echo (5 XP, scene) -->", "<!-- Tracker Career Talent INDEX (scene) -->" + NL + "\t\t\t\t\t\t\t<!-- - career_dreamshaper_phantom_sound (5 XP, scene) -->" + NL + "\t\t\t\t\t\t\t<!-- - career_dreamshaper_distracting_echo (5 XP, scene) -->", "trees", "tracker block")
mut("index_stale", H, NL + "\t" * 12 + "<!-- - career_dreamshaper_phantom_formation (20 XP, scene) -->", NL + "\t" * 12 + "<!-- - career_dreamshaper_phantom_formation (20 XP, session) -->", "trees", "INDEX lists exactly")
mut("css_rule_missing", "ghost_of_arcadia.css", '.ui-dialog .tab-content .charsheet input[name="attr_show_dreamshaper_layered_deception"][value="1"] ~ .sheet-dreamshaper-layered-deception,\r\n', "", "trees", "CSS reveal rules")
mut("retired_rules_key_back", "translation.json", '\t"career_dreamshaper_phantom_sound-u"', '\t"career_dreamshaper_phantom_sound_rules-u": "x",\r\n\t"career_dreamshaper_phantom_sound-u"', "trees", "retired rules text removed")
mut("retired_name_key_gone", "translation.json", '\t"career_dreamshaper_phantom_sound-u": "Phantom Sound",\r\n', "", "trees", "retired name key kept")
mut("retired_in_live", H, "retired_talents: {\r\n\t\t\tphantom_sound:", "retired_talents: {\r\n\t\t\tfalse_terrain:", "trees", "no key is both")
mut("retired_block_dropped_key", H, 'phantom_threat: { name_key: "career_dreamshaper_phantom_threat-u"', 'phantom_thrat: { name_key: "career_dreamshaper_phantom_threat-u"', "rec", "D0 ")
