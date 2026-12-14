import os, shutil, subprocess, sys
SRC = "build_cw2"; env = dict(os.environ, NODE_PATH="/home/claude/work/nm/node_modules")
F = {f: open(f"{SRC}/{f}", encoding="utf8", newline="").read() for f in ("ghost_of_arcadia.html", "ghost_of_arcadia.css", "translation.json")}
NL = "\r\n"
def mut(label, f, old, new, runner, expect):
    n = F[f].count(old); assert n == 1, f"{label}: anchor matched {n}"
    d = f"/tmp/mut_cw/{label}"; shutil.rmtree(d, ignore_errors=True); os.makedirs(d)
    for g, t in F.items(): open(f"{d}/{g}", "w", encoding="utf8", newline="").write(t)
    mutated = F[f].replace(old, new); assert mutated != F[f], "mutation did not change the file"
    open(f"{d}/{f}", "w", encoding="utf8", newline="").write(mutated)
    cmd = {"rec": ["node", "CS/test_career_reconcile.js", f"{d}/ghost_of_arcadia.html"],
           "trees": [sys.executable, "-I", "tools/test_career_trees.py", f"{d}/ghost_of_arcadia.html", f"{d}/translation.json", "trees.json", "tools/gen_career_trees.py", "tools/dump_cdm.js"]}[runner]
    r = subprocess.run(cmd, capture_output=True, text=True, env=env); out = r.stdout + r.stderr
    hit = [l for l in out.splitlines() if expect in l]
    print(("CAUGHT " if r.returncode != 0 and hit else ("EXIT-ONLY(no match for %r) " % expect if r.returncode != 0 else "SURVIVED ")) + label + ("" if hit else "   | " + out.strip().splitlines()[-1][:120]))
H = "ghost_of_arcadia.html"
mut("fetch_retired_dropped", H, "\t\t...retiredKeys.map(k => `${career}_${k}`)\r\n", "\r\n".join([""]) + "", "rec", "R1 ")
mut("show_clear_dropped", H, 'if (retiredTalents[key] && !careerTalents[key]) clears[`show_${career}_${key}`] = "0";', "", "rec", "R2 ")
mut("reason_always_unmet", H, 'reason === "retired" ? tr("changelog_detail_retired-u") : tr("changelog_detail_unmet-u")', 'tr("changelog_detail_unmet-u")', "rec", "R6 ")
mut("retired_not_removed", H, "const removed = [...unticked, ...retiredHeld];", "const removed = [...unticked];", "rec", "R1 ")
mut("retired_usage_not_zeroed", H, "const lim = meta(key).usage_limit ?? \"\";", "const lim = careerTalents[key]?.usage_limit ?? \"\";", "rec", "R3 ")
mut("reason_groups_merged", H, '[["unmet", unticked], ["retired", retiredHeld]]', '[["unmet", [...unticked, ...retiredHeld]]]', "rec", "R16b ")
# data / four-layer mutants
mut("stale_prereq_span", H, '<span class="sheet-career-talent-prereq" data-i18n="career_codeweaver_accelerated_execution-u"></span>', '<span class="sheet-career-talent-prereq" data-i18n="career_codeweaver_arc_thread_override-u"></span>', "trees", "prerequisite spans name")
mut("tracker_row_for_retired", H, "<!-- Tracker Career Talent INDEX (scene) -->" + NL + "\t\t\t\t\t\t\t<!-- - career_codeweaver_accelerated_execution (20 XP, scene) -->", "<!-- Tracker Career Talent INDEX (scene) -->" + NL + "\t\t\t\t\t\t\t<!-- - career_codeweaver_backdoor_ritual (20 XP, scene) -->" + NL + "\t\t\t\t\t\t\t<!-- - career_codeweaver_accelerated_execution (20 XP, scene) -->", "trees", "tracker block")
mut("index_stale", H, NL + "\t" * 12 + "<!-- - career_codeweaver_emergency_safeguard (20 XP, scene) -->", NL + "\t" * 12 + "<!-- - career_codeweaver_emergency_safeguard (20 XP, session) -->", "trees", "INDEX lists exactly")
mut("css_rule_missing", "ghost_of_arcadia.css", '.ui-dialog .tab-content .charsheet input[name="attr_show_codeweaver_scramble_protocol"][value="1"] ~ .sheet-codeweaver-scramble-protocol,\r\n', "", "trees", "CSS reveal rules")
mut("retired_rules_key_back", "translation.json", '\t"career_codeweaver_clean_loop_feedback-u"', '\t"career_codeweaver_backdoor_ritual_rules-u": "x",\r\n\t"career_codeweaver_clean_loop_feedback-u"', "trees", "retired rules text removed")
mut("retired_name_key_gone", "translation.json", '\t"career_codeweaver_backdoor_ritual-u": "Backdoor Ritual",\r\n', "", "trees", "retired name key kept")
mut("retired_in_live", H, "retired_talents: {\r\n\t\t\tbackdoor_ritual:", "retired_talents: {\r\n\t\t\tcommand_injection:", "trees", "no key is both")
mut("enable_flag_missing", H, '<input type="hidden" name="attr_codeweaver_accelerated_execution_enabled" value="0"/>', "", "trees", "enable flag present iff")
mut("source_not_bumped", H, 'source: { doc: "careers-u", version: "3.261101", date: "2026-11-01", section: "careers-u" }\r\n\t},\r\n\tdreamshaper', 'source: { doc: "careers-u", version: "2.260315", date: "2026-03-15", section: "careers-u" }\r\n\t},\r\n\tdreamshaper', "trees", "source is 3.x")
