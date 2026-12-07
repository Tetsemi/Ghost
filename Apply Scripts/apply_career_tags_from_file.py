#!/usr/bin/env python3
"""Commit 2 of the spell-tag work: the 13 migrated careers take their tags and rules-text headers from the trees file.

usage: python3 -I apply_career_tags_from_file.py <in_dir> <out_dir> trees.json

Pin-checked on the commit 1 build. For every talent the file lists in a career whose source version is 3.261101:
  - type.tags becomes the file's tags in the file's order, snake_case ("Close-Cast" -> close_cast); the old
    hand-written tag is replaced, and a talent the file does not tag ends with []
  - its career_<career>_<talent>_rules-u string is regenerated: Type / Cost / Usage header from the entry, then the
    file's description. Cost, usage, activation and body already match the file for all 305 talents, so only the
    tag part of the header moves; the script asserts that before it writes
careerTagMap gains inherited_spell_tags (the file tags seven Stormweaver talents with it; holding it out would drop
that from every display) and translation.json gains tag_inherited_spell_tags-u.
"""
import hashlib, json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import careerlib as L

PIN = "8b2b96e24084a56c"
CAREER_KEY = {"bladeweaver": "hexbreaker"}
NEW_TAG = ("inherited_spell_tags", "Inherited spell tags")
SRC = '{ doc: "tags-u", version: "3.261101", date: "2026-11-01", section: "tags-u" }'

def die(m): print("ABORT:", m); sys.exit(1)

def main():
    inp, out, trees_path = sys.argv[1:4]
    raw = open(os.path.join(inp, "ghost_of_arcadia.html"), "rb").read()
    if hashlib.sha256(raw).hexdigest()[:16] != PIN: die("input is not the pinned commit 1 build")
    s = raw.decode("utf-8")
    tr = open(os.path.join(inp, "translation.json"), "rb").read().decode("utf-8")
    trees = json.load(open(trees_path, encoding="utf-8"))

    # 1. careerTagMap + label for inherited_spell_tags
    k, label = NEW_TAG
    anchor = "\tloud:"
    i = s.index("const careerTagMap = {"); j = s.index(anchor, i)
    if s.count("\tinherited_spell_tags:") != 0: die("inherited_spell_tags already present")
    entry = '\t%s{ label_key: "tag_%s-u", source: %s },\r\n' % ((k + ": ").ljust(16), k, SRC)
    s = s[:j] + entry + s[j:]
    key = f"tag_{k}-u"
    if f'\t"{key}":' in tr: die(f"{key} already exists")
    nxt = next(m for m in re.finditer(r'^\t"([^"]+)":', tr, re.M) if m.group(1) > key)
    tr = tr[:nxt.start()] + f'\t{json.dumps(key)}: {json.dumps(label)},\r\n' + tr[nxt.start():]
    labels = {m.group(1)[4:-2]: json.loads(m.group(2)) for m in re.finditer(r'^\t"(tag_[a-z0-9_]+-u)": (".*"),\r$', tr, re.M)}
    label_of = lambda t: labels[t]

    # 2. the migrated careers
    c0 = s.index("const careerDataMap = {"); c1 = s.index("const weaponDataMap = {")
    region = s[c0:c1]
    migrated = []
    for m in re.finditer(r"\r\n\t(\w+): \{\r\n", region):
        end = region.find("\r\n\t}", m.end())
        head = region[m.end():end]
        if re.search(r'^\t\tsource: \{[^}]*version: "3\.261101"', head, re.M): migrated.append(m.group(1))
    if len(migrated) != 13: die(f"expected 13 migrated careers, found {len(migrated)}: {migrated}")

    file_careers = {}
    for c in trees["careers"]:
        ck = CAREER_KEY.get(L_slug(c["name"]), L_slug(c["name"]))
        if ck in migrated: file_careers[ck] = c
    if set(file_careers) != set(migrated): die(f"file careers {sorted(file_careers)} != sheet careers {sorted(migrated)}")

    changed_tags = changed_text = unchanged = 0
    for ck in migrated:
        for tier in file_careers[ck]["tiers"]:
            for x in tier["talents"]:
                tk = x["id"].split(".")[-1]
                tags = [L.tag_key(t) for t in x["tags"]]
                if len(tags) != len(set(tags)): die(f"{ck}.{tk} repeats a tag: {tags}")
                for t in tags:
                    if t not in labels: die(f"{ck}.{tk}: tag '{t}' has no careerTagMap label")
                # DataMap
                cs = s.index(f"\r\n\t{ck}: {{\r\n", s.index("const careerDataMap = {"))
                a = s.index(f"\r\n\t\t\t{tk}: {{\r\n", cs)
                b = s.index("\r\n\t\t\t}", a)
                blk = s[a:b]
                mm = re.findall(r'type: \{ economy: "([^"]*)", tags: \[([^\]]*)\] \}', blk)
                if len(mm) != 1: die(f"{ck}.{tk}: expected one type literal, found {len(mm)}")
                old_tags = re.findall(r'"([^"]*)"', mm[0][1])
                new_lit = 'type: { economy: "%s", tags: [%s] }' % (mm[0][0], ", ".join(json.dumps(t) for t in tags))
                blk2 = re.sub(r'type: \{ economy: "[^"]*", tags: \[[^\]]*\] \}', lambda _: new_lit, blk, count=1)
                if blk2 != blk: changed_tags += 1
                s = s[:a] + blk2 + s[b:]
                # rules text
                rk = f"career_{ck}_{tk}_rules-u"
                m = re.search(r'^\t"' + re.escape(rk) + r'": (".*"),\r$', tr, re.M)
                if not m: die(f"{rk} missing")
                cur = json.loads(m.group(1))
                pm = re.match(r"^Type: (.*?) • Cost: (.*?) • Usage: (.*?) — (.*)$", cur, re.S)
                new = L.rules_text(x, label_of)
                nm = re.match(r"^Type: (.*?) • Cost: (.*?) • Usage: (.*?) — (.*)$", new, re.S)
                if pm.group(2, 3, 4) != nm.group(2, 3, 4): die(f"{rk}: cost, usage or body differ from the file, not just the tag part")
                if re.sub(r" \(.*\)$", "", pm.group(1)) != x["activation"]: die(f"{rk}: activation differs")
                if new != cur:
                    changed_text += 1
                    tr = tr[:m.start(1)] + json.dumps(new, ensure_ascii=False) + tr[m.end(1):]
                else: unchanged += 1

    json.loads(tr)
    if s.count("\n") != s.count("\r\n") or tr.count("\n") != tr.count("\r\n"): die("bare LF introduced")
    os.makedirs(out, exist_ok=True)
    open(os.path.join(out, "ghost_of_arcadia.html"), "wb").write(s.encode("utf-8"))
    open(os.path.join(out, "translation.json"), "wb").write(tr.encode("utf-8"))
    open(os.path.join(out, "ghost_of_arcadia.css"), "wb").write(open(os.path.join(inp, "ghost_of_arcadia.css"), "rb").read())
    print("OK", hashlib.sha256(s.encode("utf-8")).hexdigest()[:16], "careers:", len(migrated), "tag lists changed:", changed_tags, "rules strings changed:", changed_text, "unchanged:", unchanged)

def L_slug(s): return re.sub(r"[^a-z0-9]+", "_", s.lower().replace("’", "").replace("'", "")).strip("_")

main()
