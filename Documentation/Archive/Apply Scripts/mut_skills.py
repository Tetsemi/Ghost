#!/usr/bin/env python3
"""Commit 3 mutants: each breaks one thing in build_t3 and the named check must fire.
usage: python3 -I tools/mut_skills.py <build dir>"""
import os, re, shutil, subprocess, sys, tempfile
B = sys.argv[1]; W = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
H0 = open(f"{B}/ghost_of_arcadia.html", encoding="utf8", newline="").read(); T0 = open(f"{B}/translation.json", encoding="utf8", newline="").read()
def sub(txt, pat, rep):
    out, c = re.subn(pat, rep, txt, count=1); assert c == 1, pat; assert out != txt; return out
def vp(d): return subprocess.run([sys.executable, "-I", f"{W}/CS/validate_presets.py", "ghost_of_arcadia.html"], cwd=d, capture_output=True, text=True)
def ct(d): return subprocess.run([sys.executable, "-I", f"{W}/tools/test_career_trees.py", f"{d}/ghost_of_arcadia.html", f"{d}/translation.json", f"{W}/trees.json", f"{W}/tools/gen_career_trees.py", f"{W}/tools/dump_cdm.js"], capture_output=True, text=True)
VTT = r'(\tveil_thread_tap: \{[\s\S]{0,500}?)affected_skill: \[\]'
RP = r'(\tresonant_patch: \{[\s\S]{0,500}?)affected_skill: \[[^\]]*\]'
MUT = [
 ("list names a skill the text never mentions", "H", VTT, r'\1affected_skill: [ "perception", "slicing" ]', "ct", "veil_thread_tap: affected_skill equals"),
 ("list omits a skill the text names", "H", RP, r'\1affected_skill: [ "mechanics" ]', "ct", "resonant_patch: affected_skill equals"),
 ("list restored to the old fixed career list", "H", VTT, r'\1affected_skill: [ "magic_technomancy" ]', "ct", "veil_thread_tap: affected_skill equals"),
 ("unknown skill key", "H", VTT, r'\1affected_skill: [ "magic_technomancy_x" ]', "vp", "T11"),
 ("unknown skill key also fails the file test", "H", VTT, r'\1affected_skill: [ "bogus_skill" ]', "ct", "veil_thread_tap: every listed skill"),
 ("Archanotech spelling back in a rules string", "T", r'("career_soul_forger_resonant_patch_rules-u": [^\r\n]*?)Arcanotech', r'\1Archanotech', "ct", "resonant_patch: rules text carries the file"),
 ("exclusion no longer applies", "T", r'("career_gravesinger_dead_hands_rules-u": [^\r\n]*?)perform Slicing', r'\1perform tasks', "ct", "exclusion gravesinger.dead_hands"),
 ("excluded skill listed anyway", "H", r'(\tdead_hands: \{[\s\S]{0,500}?)affected_skill: \[\]', r'\1affected_skill: [ "slicing" ]', "ct", "dead_hands: affected_skill equals"),
]
bad = 0
for name, tgt, pat, rep, chk, want in MUT:
    d = tempfile.mkdtemp()
    for f in os.listdir(B): shutil.copy(f"{B}/{f}", d)
    if tgt == "H": open(f"{d}/ghost_of_arcadia.html", "w", encoding="utf8", newline="").write(sub(H0, pat, rep))
    else: open(f"{d}/translation.json", "w", encoding="utf8", newline="").write(sub(T0, pat, rep))
    r = vp(d) if chk == "vp" else ct(d); out = r.stdout + r.stderr
    ok = r.returncode != 0 and want in out
    print(("caught " if ok else "MISSED "), name, "" if ok else f"(rc={r.returncode}, wanted '{want}')"); bad += not ok
print("ALL CAUGHT" if not bad else f"{bad} MISSED"); sys.exit(1 if bad else 0)
