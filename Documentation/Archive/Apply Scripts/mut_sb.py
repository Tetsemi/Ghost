import os, shutil, subprocess, sys
SRC = "build_sb"; env = dict(os.environ, NODE_PATH="/home/claude/work/nm/node_modules")
F = {f: open(f"{SRC}/{f}", encoding="utf8", newline="").read() for f in ("ghost_of_arcadia.html", "ghost_of_arcadia.css", "translation.json")}
NL = "\r\n"
def mut(label, f, old, new, runner, expect):
    n = F[f].count(old); assert n == 1, f"{label}: anchor matched {n}"
    d = f"/tmp/mut_sb/{label}"; shutil.rmtree(d, ignore_errors=True); os.makedirs(d)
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
mut("sanctum_prereq_reverted", H, 'affected_stat: [ "con", "pow" ],' + DM + 'prerequisite: ["stabilization_glyph", "sigil_of_anchoring"]', 'affected_stat: [ "con", "pow" ],' + DM + 'prerequisite: ""', "rec", "SB11 ")
mut("sanctum_prereq_reverted_trees", H, 'affected_stat: [ "con", "pow" ],' + DM + 'prerequisite: ["stabilization_glyph", "sigil_of_anchoring"]', 'affected_stat: [ "con", "pow" ],' + DM + 'prerequisite: ""', "trees", "prerequisite")
mut("sanctum_anytier_back", H, 'affected_stat: [ "con", "pow" ],' + DM + 'prerequisite: ["stabilization_glyph", "sigil_of_anchoring"]', 'affected_stat: [ "con", "pow" ],' + DM + 'prerequisite: ["stabilization_glyph", "sigil_of_anchoring"],' + DM + 'prerequisiteAny: { tier: 2, count: 1 }', "rec", "SB0c ")
mut("null_field_prereq_reverted", H, 'type: { economy: "action", tag: "suppress" },' + DM + 'strain: "3",' + DM + 'usage_limit: "scene",' + DM + 'affected_skill: [],' + DM + 'prerequisite: "deflecting_ward"', 'type: { economy: "action", tag: "suppress" },' + DM + 'strain: "3",' + DM + 'usage_limit: "scene",' + DM + 'affected_skill: [],' + DM + 'prerequisite: ["reflective_ward", "barrier_projection"]', "rec", "SB16 ")
mut("glyphstep_cadence_reverted", H, 'type: { economy: "maneuver", tag: "shift" },' + DM + 'strain: "2",' + DM + 'usage_limit: "scene",', 'type: { economy: "maneuver", tag: "shift" },' + DM + 'strain: "2",' + DM + 'usage_limit: "session",', "rec", "SB0d ")
mut("glyphstep_cadence_reverted_trees", H, 'type: { economy: "maneuver", tag: "shift" },' + DM + 'strain: "2",' + DM + 'usage_limit: "scene",', 'type: { economy: "maneuver", tag: "shift" },' + DM + 'strain: "2",' + DM + 'usage_limit: "session",', "trees", "usage")
mut("retired_key_misspelt", H, 'arcane_lock: { name_key: "career_sigilbound_arcane_lock-u"', 'arcane_lcok: { name_key: "career_sigilbound_arcane_lock-u"', "rec", "SB0 ")
mut("retired_in_live", H, "retired_talents: {\r\n\t\t\tarcane_lock:", "retired_talents: {\r\n\t\t\tglyphstep:", "rec", "SB0 ")
mut("tracker_row_for_retired", H, "\r\n\t\t\t\t\t\t\t<!-- - career_sigilbound_threshold_seal (5 XP, scene) -->", "\r\n\t\t\t\t\t\t\t<!-- - career_sigilbound_arcane_lock (5 XP, scene) -->\r\n\t\t\t\t\t\t\t<!-- - career_sigilbound_threshold_seal (5 XP, scene) -->", "trees", "tracker block")
mut("css_rule_missing", "ghost_of_arcadia.css", '.ui-dialog .tab-content .charsheet input[name="attr_show_sigilbound_threshold_seal"][value="1"] ~ .sheet-sigilbound-threshold-seal,\r\n', "", "trees", "CSS reveal rules")
mut("retired_rules_key_back", "translation.json", '\t"career_sigilbound_arcane_lock-u"', '\t"career_sigilbound_arcane_lock_rules-u": "x",\r\n\t"career_sigilbound_arcane_lock-u"', "trees", "retired rules text removed")
mut("retired_name_key_gone", "translation.json", '\t"career_sigilbound_arcane_lock-u": "Arcane Lock",\r\n', "", "trees", "retired name key kept")
