#!/usr/bin/env python3
"""Commit 2 mutants: each breaks one thing in build_t2 and the named check must fire (not merely exit non-zero).
usage: python3 -I tools/mut_tags2.py <build dir>"""
import os, re, shutil, subprocess, sys, tempfile
B = sys.argv[1]; W = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
H0 = open(f"{B}/ghost_of_arcadia.html", encoding="utf8", newline="").read()
T0 = open(f"{B}/translation.json", encoding="utf8", newline="").read()
def sub(txt, pat, rep, n=1):
    out, c = re.subn(pat, rep, txt, count=n); assert c == n, (pat, c); return out
def vp(d): return subprocess.run([sys.executable, "-I", f"{W}/CS/validate_presets.py", "ghost_of_arcadia.html"], cwd=d, capture_output=True, text=True)
def ct(d): return subprocess.run([sys.executable, "-I", f"{W}/tools/test_career_trees.py", f"{d}/ghost_of_arcadia.html", f"{d}/translation.json", f"{W}/trees.json", f"{W}/tools/gen_career_trees.py", f"{W}/tools/dump_cdm.js"], capture_output=True, text=True)
MUT = [
 ("drop a tag from a migrated talent", "H", r'(\tveil_thread_tap: \{[\s\S]{0,400}?)tags: \["spell", "subtle"\]', r'\1tags: ["spell"]', "ct", "veil_thread_tap: type.tags"),
 ("reorder a migrated talent's tags", "H", r'(\tveil_thread_tap: \{[\s\S]{0,400}?)tags: \["spell", "subtle"\]', r'\1tags: ["subtle", "spell"]', "ct", "veil_thread_tap: type.tags"),
 ("unmapped tag on a migrated career", "H", r'(\tveil_thread_tap: \{[\s\S]{0,400}?)tags: \["spell", "subtle"\]', r'\1tags: ["spell", "bogus_tag"]', "vp", "T10"),
 ("remove inherited_spell_tags from the map", "H", r'\n\tinherited_spell_tags:[^\n]*', '', "vp", "T10"),
 ("header tag part edited by hand", "T", r'("career_codeweaver_veil_thread_tap_rules-u":\s*"Type: Maneuver \()Spell, Subtle', r'\1Spell', "ct", "rules header is generated"),
 ("header cost edited by hand", "T", r'("career_codeweaver_veil_thread_tap_rules-u":\s*"Type: Maneuver \(Spell, Subtle\) • Cost: )—', r'\1None', "ct", "rules header is generated"),
 ("header usage edited by hand", "T", r'("career_codeweaver_veil_thread_tap_rules-u":\s*"Type: Maneuver \(Spell, Subtle\) • Cost: — • Usage: )1/Scene', r'\g<1>1/Session', "ct", "rules header is generated"),
]
bad = 0
for name, tgt, pat, rep, chk, want in MUT:
    d = tempfile.mkdtemp()
    for f in os.listdir(B): shutil.copy(f"{B}/{f}", d)
    if tgt == "H":
        h = sub(H0, pat, rep); assert h != H0; open(f"{d}/ghost_of_arcadia.html", "w", encoding="utf8", newline="").write(h)
    else:
        t = sub(T0, pat, rep); assert t != T0; open(f"{d}/translation.json", "w", encoding="utf8", newline="").write(t)
    r = vp(d) if chk == "vp" else ct(d)
    out = r.stdout + r.stderr
    ok = r.returncode != 0 and want in out
    print(("caught " if ok else "MISSED "), name, "" if ok else f"(rc={r.returncode}, wanted '{want}')")
    bad += not ok
print("ALL CAUGHT" if not bad else f"{bad} MISSED"); sys.exit(1 if bad else 0)
