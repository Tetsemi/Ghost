#!/usr/bin/env python3
"""Commit 3: affected_skill on the 13 migrated careers is re-derived from each talent's description, and the rules text
takes the Arcanotech spelling.

usage: python3 -I apply_career_affected_skills.py <in_dir> <out_dir>

Pin-checked on the commit 2 build. The trees file has no skill field, so the migrations kept the old sheet's lists or set one
fixed list per career; 103 of 305 disagreed with the new descriptions (88 listed a skill the text never names, 15 omitted one
it does). For every talent of a career at source version 3.261101 the list becomes the skills the description names (see
careerlib.talent_skills and SKILL_EXCLUDE), sorted; a talent that names none ends with []. Eight rules strings that still
spell the skill 'Archanotech' are normalised to 'Arcanotech' (career_patch_instructions.md, Normalization).
"""
import hashlib, json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import careerlib as L
PIN = "db2f64c13bbc72ec"
def die(m): print("ABORT:", m); sys.exit(1)
def main():
    inp, out = sys.argv[1:3]
    raw = open(os.path.join(inp, "ghost_of_arcadia.html"), "rb").read()
    if hashlib.sha256(raw).hexdigest()[:16] != PIN: die("input is not the pinned commit 2 build")
    s = raw.decode("utf-8"); tr = open(os.path.join(inp, "translation.json"), "rb").read().decode("utf-8")
    trj = json.loads(tr)
    pats = L.skill_patterns(L.skill_labels(s, trj))
    # translation: normalise the spelling in the career rules strings only (raw splice, values untouched otherwise)
    changed_tr = 0
    def fix(m):
        nonlocal changed_tr
        if m.group(1).startswith("career_") and "Archanotech" in m.group(2):
            changed_tr += 1; return m.group(0).replace("Archanotech", "Arcanotech")
        return m.group(0)
    tr2 = re.sub(r'^\t"([^"]+_rules-u)": (".*"),?\r?$', lambda m: fix(m), tr, flags=re.M)
    trj2 = json.loads(tr2)
    # careerDataMap
    cs = s.index("const careerDataMap"); ce = s.index("\nconst weaponDataMap", cs)
    seg = s[cs:ce]; n_changed = n_total = 0
    blocks = list(re.finditer(r"\n\t(\w+): \{\r\n\t\tname:", seg))
    new = []; last = 0
    for bi, b in enumerate(blocks):
        end = blocks[bi + 1].start() if bi + 1 < len(blocks) else len(seg)
        ck = b.group(1); blk = seg[b.start():end]
        if 'version: "3.261101"' not in blk: new.append(seg[last:end]); last = end; continue
        def talent(m):
            nonlocal n_changed, n_total
            tk = m.group(1); body = m.group(0)
            rk = re.search(r'rule_text_key: "([^"]+)"', body).group(1)
            txt = trj2[rk].split(" — ", 1)[1]
            want = L.talent_skills(ck, tk, txt, pats)
            lit = "[ " + ", ".join('"%s"' % x for x in want) + " ]" if want else "[]"
            n_total += 1
            cur = sorted(re.findall(r'"(\w+)"', re.search(r"affected_skill: \[([^\]]*)\]", body).group(1)))
            body2 = body if cur == want else re.sub(r"affected_skill: \[[^\]]*\]", "affected_skill: " + lit, body, count=1)   # an unchanged list keeps its literal spacing
            if body2 != body: n_changed += 1
            return body2
        blk2 = re.sub(r"\r\n\t\t\t(\w+): \{\r\n(?:\t\t\t\t[^\r\n]*\r\n)*?\t\t\t\taffected_skill: \[[^\]]*\],?\r\n(?:\t\t\t\t[^\r\n]*\r\n)*?\t\t\t\}", lambda m: "\r\n\t\t\t" + talent(m).lstrip("\r\n\t"), blk)
        new.append(seg[last:b.start()] + blk2); last = end
    seg2 = "".join(new)
    s2 = s[:cs] + seg2 + s[ce:]
    os.makedirs(out, exist_ok=True)
    for f in os.listdir(inp):
        if f not in ("ghost_of_arcadia.html", "translation.json"): open(os.path.join(out, f), "wb").write(open(os.path.join(inp, f), "rb").read())
    open(os.path.join(out, "ghost_of_arcadia.html"), "wb").write(s2.encode("utf-8")); open(os.path.join(out, "translation.json"), "wb").write(tr2.encode("utf-8"))
    print("OK", hashlib.sha256(s2.encode()).hexdigest()[:16], "talents:", n_total, "lists changed:", n_changed, "rules strings normalised:", changed_tr)
main()
