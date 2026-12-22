import os, re, shutil, subprocess, sys
SRC = "build_sw"; env = dict(os.environ, NODE_PATH="/home/claude/work/nm/node_modules")
F = {f: open(f"{SRC}/{f}", encoding="utf8", newline="").read() for f in ("ghost_of_arcadia.html", "ghost_of_arcadia.css", "translation.json")}
def mut(label, f, old, new, runner, expect):
    n = F[f].count(old); assert n == 1, f"{label}: anchor matched {n}"
    d = f"/tmp/mut_sw/{label}"; shutil.rmtree(d, ignore_errors=True); os.makedirs(d)
    for g, t in F.items(): open(f"{d}/{g}", "w", encoding="utf8", newline="").write(t)
    mutated = F[f].replace(old, new); assert mutated != F[f], "mutation did not change the file"
    open(f"{d}/{f}", "w", encoding="utf8", newline="").write(mutated)
    cmd = {"rec": ["node", "CS/test_career_reconcile.js", f"{d}/ghost_of_arcadia.html"],
           "trees": [sys.executable, "-I", "tools/test_career_trees.py", f"{d}/ghost_of_arcadia.html", f"{d}/translation.json", "trees.json", "tools/gen_career_trees.py", "tools/dump_cdm.js"]}[runner]
    r = subprocess.run(cmd, capture_output=True, text=True, env=env); out = r.stdout + r.stderr
    hit = [l for l in out.splitlines() if expect in l]
    print(("CAUGHT " if r.returncode != 0 and hit else ("EXIT-ONLY(no match for %r) " % expect if r.returncode != 0 else "SURVIVED ")) + label + ("" if hit else "   | " + out.strip().splitlines()[-1][:120]))
H = "ghost_of_arcadia.html"; src = F[H]
DM = "\r\n\t\t\t\t"
KZ = 'usage_limit: "scene",' + DM + 'affected_skill: [ "dodge" ],' + DM + 'prerequisite: "unyielding_stance"'
mut("killzone_prereq_reverted", H, KZ, 'usage_limit: "scene",' + DM + 'affected_skill: [ "dodge" ],' + DM + 'prerequisite: "",' + DM + 'prerequisiteAny: { tier: 2, count: 1 }', "rec", "SW0c ")
mut("killzone_prereq_reverted_trees", H, KZ, 'usage_limit: "scene",' + DM + 'affected_skill: [ "dodge" ],' + DM + 'prerequisite: "",' + DM + 'prerequisiteAny: { tier: 2, count: 1 }', "trees", "prerequisite")
mut("killzone_cadence_reverted", H, KZ, 'usage_limit: "",' + DM + 'affected_skill: [ "dodge" ],' + DM + 'prerequisite: "unyielding_stance"', "rec", "SW0c ")
mut("killzone_cadence_reverted_trees", H, KZ, 'usage_limit: "",' + DM + 'affected_skill: [ "dodge" ],' + DM + 'prerequisite: "unyielding_stance"', "trees", "usage_limit")
EYE = re.search(r"eye_of_the_storm: \{.*?prerequisite: \"effortless_channel\"", src, re.S).group(0)
mut("eye_prereq_reverted", H, EYE, EYE.replace('prerequisite: "effortless_channel"', 'prerequisite: ["veilstorm_mantle", "arc_flare"]'), "rec", "SW0d ")
mut("eye_prereq_reverted_trees", H, EYE, EYE.replace('prerequisite: "effortless_channel"', 'prerequisite: ["veilstorm_mantle", "arc_flare"]'), "trees", "prerequisite")
AIR = 'usage_limit: "scene",' + DM + 'usage_group: "channels",' + DM + 'affected_skill: [],' + DM + 'prerequisite: ""\r\n\t\t\t},\r\n\t\t\tearth_channel'
mut("channel_group_dropped", H, AIR, 'usage_limit: "scene",' + DM + 'affected_skill: [],' + DM + 'prerequisite: ""\r\n\t\t\t},\r\n\t\t\tearth_channel', "rec", "SW0e ")
mut("channel_group_dropped_trees", H, AIR, 'usage_limit: "scene",' + DM + 'affected_skill: [],' + DM + 'prerequisite: ""\r\n\t\t\t},\r\n\t\t\tearth_channel', "trees", "usage_group")
AA = 'prerequisite: ["air_channel", "earth_channel", "fire_channel", "water_channel"]\r\n\t\t\t},\r\n\t\t\telemental_reprisal'
mut("or_list_narrowed", H, AA, 'prerequisite: ["air_channel", "earth_channel", "fire_channel"]\r\n\t\t\t},\r\n\t\t\telemental_reprisal', "rec", "SW0f ")
mut("retired_key_misspelt", H, 'arc_feedback: { name_key: "career_stormweaver_arc_feedback-u"', 'arc_feedbak: { name_key: "career_stormweaver_arc_feedback-u"', "rec", "SW0 ")
mut("retired_in_live", H, "retired_talents: {\r\n\t\t\tarc_feedback:", "retired_talents: {\r\n\t\t\tkillzone_instinct:", "rec", "SW0 ")
TR_OLD = "<!-- - career_stormweaver_arc_flare"
m = re.search(r"(\t+)<!-- - career_stormweaver_killzone_instinct \(15 XP, scene\) -->\r\n", src[src.index("<!-- Career Talents (scene) -->"):])
ind = m.group(1)
mut("tracker_row_for_retired", H, "\r\n" + ind + "<!-- - career_stormweaver_killzone_instinct (15 XP, scene) -->", "\r\n" + ind + "<!-- - career_stormweaver_arc_flare (20 XP, scene) -->\r\n" + ind + "<!-- - career_stormweaver_killzone_instinct (15 XP, scene) -->", "trees", "tracker block")
mut("css_rule_missing", "ghost_of_arcadia.css", '.ui-dialog .tab-content .charsheet input[name="attr_show_stormweaver_killzone_instinct"][value="1"] ~ .sheet-stormweaver-killzone-instinct,\r\n', "", "trees", "CSS reveal rules")
mut("retired_rules_key_back", "translation.json", '\t"career_stormweaver_arc_feedback-u"', '\t"career_stormweaver_arc_feedback_rules-u": "x",\r\n\t"career_stormweaver_arc_feedback-u"', "trees", "retired rules text removed")
mut("retired_name_key_gone", "translation.json", re.search(r'\t"career_stormweaver_arc_feedback-u": ".*",\r\n', F["translation.json"]).group(0), "", "trees", "retired name key kept")
