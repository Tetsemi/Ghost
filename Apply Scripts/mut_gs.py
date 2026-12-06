import os, shutil, subprocess, sys
SRC = "build_gs"; env = dict(os.environ, NODE_PATH="/home/claude/work/nm/node_modules")
F = {f: open(f"{SRC}/{f}", encoding="utf8", newline="").read() for f in ("ghost_of_arcadia.html", "ghost_of_arcadia.css", "translation.json")}
NL = "\r\n"
def mut(label, f, old, new, runner, expect):
    n = F[f].count(old); assert n == 1, f"{label}: anchor matched {n}"
    d = f"/tmp/mut_gs/{label}"; shutil.rmtree(d, ignore_errors=True); os.makedirs(d)
    for g, t in F.items(): open(f"{d}/{g}", "w", encoding="utf8", newline="").write(t)
    mutated = F[f].replace(old, new); assert mutated != F[f], "mutation did not change the file"
    open(f"{d}/{f}", "w", encoding="utf8", newline="").write(mutated)
    cmd = {"rec": ["node", "CS/test_career_reconcile.js", f"{d}/ghost_of_arcadia.html"],
           "trees": [sys.executable, "-I", "tools/test_career_trees.py", f"{d}/ghost_of_arcadia.html", f"{d}/translation.json", "trees.json", "tools/gen_career_trees.py", "tools/dump_cdm.js"]}[runner]
    r = subprocess.run(cmd, capture_output=True, text=True, env=env); out = r.stdout + r.stderr
    hit = [l for l in out.splitlines() if expect in l]
    print(("CAUGHT " if r.returncode != 0 and hit else ("EXIT-ONLY(no match for %r) " % expect if r.returncode != 0 else "SURVIVED ")) + label + ("" if hit else "   | " + out.strip().splitlines()[-1][:120]))
H = "ghost_of_arcadia.html"
src = F[H]
DM = "\r\n\t\t\t\t"
desc = '<span class="sheet-career-talent-description" data-i18n="career_gravesinger_deathmark_rules-u"></span>'
sp = '<span class="sheet-career-talent-prereq" data-i18n="career_gravesinger_deep_siphon-u"></span>'
ind = src[src.index(desc) + len(desc):].split(sp)[0]
mut("stale_prereq_span", H, desc + ind + sp, desc + ind + sp.replace("deep_siphon", "death_curse"), "trees", "prerequisite spans name")
mut("deathmark_prereq_reverted", H, 'affected_skill: ["magic_necromancy"],' + DM + 'prerequisite: "deep_siphon"', 'affected_skill: ["magic_necromancy"],' + DM + 'prerequisite: "death_curse"', "rec", "GS12 ")
mut("deathmark_prereq_reverted_trees", H, 'affected_skill: ["magic_necromancy"],' + DM + 'prerequisite: "deep_siphon"', 'affected_skill: ["magic_necromancy"],' + DM + 'prerequisite: "death_curse"', "trees", "prerequisite")
mut("death_knell_prereq_reverted", H, 'prerequisite: "stolen_recovery"\r\n\t\t\t},\r\n\t\t\tharvest_life', 'prerequisite: "soul_rend"\r\n\t\t\t},\r\n\t\t\tharvest_life', "rec", "GS13 ")
mut("counter_flag_dropped", H, 'usage_limit: "scene",' + DM + 'usage_tracker: "counter",' + DM + 'affected_skill: ["magic_necromancy"],' + DM + 'prerequisite: ""\r\n\t\t\t},\r\n\t\t\tborrowed_strength', 'usage_limit: "scene",' + DM + 'affected_skill: ["magic_necromancy"],' + DM + 'prerequisite: ""\r\n\t\t\t},\r\n\t\t\tborrowed_strength', "rec", "GS0c ")
mut("counter_input_missing", H, '\t\t\t\t\t\t\t\t<input type="number" name="attr_used_scene_gravesinger_animate_corpse_uses" class="sheet-tracker-counter" value="0" min="1" step="1"/>' + NL, "", "trees", "tracker block")
mut("tracker_row_for_retired", H, "<!-- Tracker Career Talent INDEX (scene) -->" + NL + "\t\t\t\t\t\t\t<!-- - career_gravesinger_animate_corpse (5 XP, scene) -->", "<!-- Tracker Career Talent INDEX (scene) -->" + NL + "\t\t\t\t\t\t\t<!-- - career_gravesinger_wither (10 XP, scene) -->" + NL + "\t\t\t\t\t\t\t<!-- - career_gravesinger_animate_corpse (5 XP, scene) -->", "trees", "tracker block")
mut("index_stale", H, NL + "\t" * 12 + "<!-- - career_gravesinger_stolen_recovery (20 XP, scene) -->", NL + "\t" * 12 + "<!-- - career_gravesinger_stolen_recovery (20 XP, session) -->", "trees", "INDEX lists exactly")
mut("css_rule_missing", "ghost_of_arcadia.css", '.ui-dialog .tab-content .charsheet input[name="attr_show_gravesinger_shared_senses"][value="1"] ~ .sheet-gravesinger-shared-senses,\r\n', "", "trees", "CSS reveal rules")
mut("retired_rules_key_back", "translation.json", '\t"career_gravesinger_wither-u"', '\t"career_gravesinger_wither_rules-u": "x",\r\n\t"career_gravesinger_wither-u"', "trees", "retired rules text removed")
mut("retired_name_key_gone", "translation.json", '\t"career_gravesinger_wither-u": "Wither",\r\n', "", "trees", "retired name key kept")
mut("retired_in_live", H, "retired_talents: {\r\n\t\t\tarmy_of_dusk:", "retired_talents: {\r\n\t\t\tdeathmark:", "trees", "no key is both")
mut("retired_key_misspelt", H, 'wither: { name_key: "career_gravesinger_wither-u"', 'withre: { name_key: "career_gravesinger_wither-u"', "rec", "GS0 ")
