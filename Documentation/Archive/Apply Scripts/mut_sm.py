import os, shutil, subprocess, sys
SRC = "build_sm"; env = dict(os.environ, NODE_PATH="/home/claude/work/nm/node_modules")
F = {f: open(f"{SRC}/{f}", encoding="utf8", newline="").read() for f in ("ghost_of_arcadia.html", "ghost_of_arcadia.css", "translation.json")}
NL = "\r\n"
def mut(label, f, old, new, runner, expect):
    n = F[f].count(old); assert n == 1, f"{label}: anchor matched {n}"
    d = f"/tmp/mut_sm/{label}"; shutil.rmtree(d, ignore_errors=True); os.makedirs(d)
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
import re
TR_RE = re.search(r"(\t+)<!-- - career_soulmender_adaptive_recovery \(20 XP, scene\) -->", src[src.index("<!-- Career Talents (scene) -->"):])
ind = TR_RE.group(1); TR_OLD = "<!-- - career_soulmender_adaptive_recovery (20 XP, scene) -->"
RS = 'prerequisite: "clean_closure"\r\n'
mut("surge_prereq_reverted", H, 'usage_limit: "scene",' + DM + 'affected_skill: ["magic_restoration"],' + DM + 'prerequisite: "clean_closure"', 'usage_limit: "scene",' + DM + 'affected_skill: ["magic_restoration"],' + DM + 'prerequisite: "resonant_channel"', "rec", "SM0c ")
mut("surge_prereq_reverted_trees", H, 'usage_limit: "scene",' + DM + 'affected_skill: ["magic_restoration"],' + DM + 'prerequisite: "clean_closure"', 'usage_limit: "scene",' + DM + 'affected_skill: ["magic_restoration"],' + DM + 'prerequisite: "resonant_channel"', "trees", "prerequisite")
mut("surge_cadence_reverted", H, 'strain: "2",' + DM + 'usage_limit: "scene",' + DM + 'affected_skill: ["magic_restoration"],' + DM + 'prerequisite: "clean_closure"', 'strain: "2",' + DM + 'usage_limit: "session",' + DM + 'affected_skill: ["magic_restoration"],' + DM + 'prerequisite: "clean_closure"', "rec", "SM0c ")
mut("surge_cadence_reverted_trees", H, 'strain: "2",' + DM + 'usage_limit: "scene",' + DM + 'affected_skill: ["magic_restoration"],' + DM + 'prerequisite: "clean_closure"', 'strain: "2",' + DM + 'usage_limit: "session",' + DM + 'affected_skill: ["magic_restoration"],' + DM + 'prerequisite: "clean_closure"', "trees", "usage")
mut("body_tier_reverted", H, 'the_body_remembers: {\r\n\t\t\t\ttier: 5,\r\n\t\t\t\tcost: 30,\r\n\t\t\t\tcapstone: true,', 'the_body_remembers: {\r\n\t\t\t\ttier: 4,\r\n\t\t\t\tcost: 20,\r\n\t\t\t\tcapstone: false,', "rec", "SM0d ")
mut("body_tier_reverted_trees", H, 'the_body_remembers: {\r\n\t\t\t\ttier: 5,\r\n\t\t\t\tcost: 30,\r\n\t\t\t\tcapstone: true,', 'the_body_remembers: {\r\n\t\t\t\ttier: 4,\r\n\t\t\t\tcost: 20,\r\n\t\t\t\tcapstone: false,', "trees", "tier")
mut("or_gate_narrowed", H, 'prerequisite: ["steady_hands", "read_the_wound"]\r\n\t\t\t},\r\n\t\t\tmotor_disruption', 'prerequisite: "steady_hands"\r\n\t\t\t},\r\n\t\t\tmotor_disruption', "rec", "SM17b ")
mut("retired_key_misspelt", H, 'corruption_wall: { name_key: "career_soulmender_corruption_wall-u"', 'corruption_wlal: { name_key: "career_soulmender_corruption_wall-u"', "rec", "SM0 ")
mut("retired_in_live", H, "retired_talents: {\r\n\t\t\tcorruption_wall:", "retired_talents: {\r\n\t\t\tcorruption_sense:", "rec", "SM0 ")
HDR = "<!-- Tracker Career Talent INDEX (scene) -->\r\n" + ind
mut("tracker_row_for_retired", H, HDR + TR_OLD, HDR + "<!-- - career_soulmender_corruption_wall (20 XP, scene) -->\r\n" + ind + TR_OLD, "trees", "tracker block")
mut("css_rule_missing", "ghost_of_arcadia.css", '.ui-dialog .tab-content .charsheet input[name="attr_show_soulmender_clean_closure"][value="1"] ~ .sheet-soulmender-clean-closure,\r\n', "", "trees", "CSS reveal rules")
mut("retired_rules_key_back", "translation.json", '\t"career_soulmender_corruption_wall-u"', '\t"career_soulmender_corruption_wall_rules-u": "x",\r\n\t"career_soulmender_corruption_wall-u"', "trees", "retired rules text removed")
mut("retired_name_key_gone", "translation.json", '\t"career_soulmender_corruption_wall-u": "Corruption Wall",\r\n', "", "trees", "retired name key kept")
