#!/usr/bin/env python3
"""Commit 1 of the spell-tag work: career talents store type.tags (a list) and resolve it through careerTagMap.

usage: python3 -I apply_career_tags_schema.py <in_dir> <out_dir>

Pin-checked and CRLF-safe: it aborts without writing if the input is not the Soul Forger build it was written
against, or if any count differs. It changes
  - careerDataMap: every `type: { economy: "x", tag: "y" }` becomes `type: { economy: "x", tags: ["y"] }`
    (`tags: []` for a blank tag). Lossless; the 3 oddly spaced literals are normalised on the way.
  - adds careerTagMap (the file's tag vocabulary, snake_case, 18 entries) after talentTagMap
  - workerPrettyTag resolves careerTagMap first; workerTagLabels(talent) joins a talent's tags; the Summary Type
    builder and the tracker roll both call it instead of reading type.tag themselves
  - translation.json gains the 16 tag labels that were not there (tag_spell-u and tag_concentration-u already exist)
Ancestry and background entries are untouched: they keep a single type.tag and talentTagMap.
"""
import hashlib, json, os, re, sys

PIN = "ec3d41c41a83f694"
SRC = {"doc": "tags-u", "version": "3.261101", "date": "2026-11-01", "section": "tags-u"}
# (key, label as the file writes it). Alphabetical by key. "Inherited spell tags" is not a tag: it points at the spell's own tags.
TAGS = [("active_element", "Active element"), ("adaptation", "Adaptation"), ("air", "Air"), ("aoe", "AoE"), ("brand", "Brand"),
        ("close_cast", "Close-Cast"), ("concentration", "Concentration"), ("earth", "Earth"), ("fire", "Fire"), ("form", "Form"),
        ("geometry", "Geometry"), ("hardened", "Hardened"), ("infuse", "Infuse"), ("loud", "Loud"), ("spell", "Spell"),
        ("subtle", "Subtle"), ("v", "V"), ("water", "Water")]
EXISTING_LABELS = {"concentration": "Concentration", "spell": "Spell"}

def die(msg):
    print("ABORT:", msg); sys.exit(1)

def once(s, old, new, what):
    n = s.count(old)
    if n != 1: die(f"{what}: expected 1 match, found {n}")
    return s.replace(old, new)

def main():
    inp, out = sys.argv[1], sys.argv[2]
    raw = open(os.path.join(inp, "ghost_of_arcadia.html"), "rb").read()
    if hashlib.sha256(raw).hexdigest()[:16] != PIN: die("input is not the pinned Soul Forger build")
    s = raw.decode("utf-8")
    if s.count("\n") != s.count("\r\n"): die("input has bare LF")

    # 1. careerDataMap: tag -> tags
    c = s.index("const careerDataMap = {"); e = s.index("const weaponDataMap = {")
    body = s[c:e]
    pat = re.compile(r'type: \{\s*economy: "([^"]*)",\s*tag: "([^"]*)"\s*\}')
    n = len(pat.findall(body))
    if n != 630: die(f"type literals: expected 630, found {n}")
    body2 = pat.sub(lambda m: 'type: { economy: "%s", tags: %s }' % (m.group(1), '["%s"]' % m.group(2) if m.group(2) else "[]"), body)
    if re.search(r"\btag:", body2): die("a tag: literal survived in careerDataMap")
    s = s[:c] + body2 + s[e:]

    # 2. careerTagMap after talentTagMap
    t0 = s.index("const talentTagMap = {"); t1 = s.index("\r\n};\r\n", t0) + len("\r\n};\r\n")
    src = "{ doc: %s, version: %s, date: %s, section: %s }" % tuple(json.dumps(SRC[k]) for k in ("doc", "version", "date", "section"))
    lines = ["", "/* Tag vocabulary for career talents, from Source/GoA_Talent_Trees.json (2026-11-01). Career entries store",
             "   type.tags as a list in the file's order; ancestry and background entries still store one type.tag and resolve",
             "   through talentTagMap until their own source documents arrive. workerPrettyTag reads this map first.",
             '   "Inherited spell tags" is not a tag (it points at the spell\'s own tags) and has no entry. */',
             "const careerTagMap = {"]
    for i, (k, _) in enumerate(TAGS):
        lines.append('\t%s{ label_key: "tag_%s-u", source: %s }%s' % ((k + ":").ljust(16), k, src, "," if i < len(TAGS) - 1 else ""))
    lines.append("};")
    s = s[:t1] + "\r\n".join(lines) + "\r\n" + s[t1:]

    # 3. readers
    s = once(s, '\tconst prettyTag = (tag) => {\r\n\t\tif (!tag) return "";\r\n\t\treturn tag\r\n\t\t\t.replace(/_/g, " ")\r\n\t\t\t.replace(/\\b\\w/g, (c) => c.toUpperCase());\r\n\t};\r\n\r\n', "", "summary prettyTag")
    s = once(s, '\t\t\t\t\t\tconst tag = t?.type?.tag;\r\n\t\t\t\t\t\tconst tagLabel = tag ? ` (${prettyTag(tag)})` : "";\r\n',
             '\t\t\t\t\t\tconst tagText = workerTagLabels(t);\r\n\t\t\t\t\t\tconst tagLabel = tagText ? ` (${tagText})` : "";\r\n', "summary tag label")
    s = once(s, '    const tag         = talentData?.talent?.type?.tag ?? "";\r\n', "", "tracker tag read")
    s = once(s, "    const tagDisp     = workerPrettyTag(tag);\r\n", "    const tagDisp     = workerTagLabels(talentData?.talent);\r\n", "tracker tag display")
    s = once(s, "// Economy and tag display — resolved via talentTypeMap, talentTagMap, and translation keys\r\n// prettyTag() is defined in buildTalentTypeSummary scope; replicate here for worker scope\r\n",
             "// Economy and tag display — resolved via talentTypeMap, careerTagMap, talentTagMap, and translation keys\r\n// workerPrettyTag labels one tag; workerTagLabels labels a talent's whole tag list (Summary Type and the tracker roll both call it)\r\n", "tag comment")
    s = once(s, "  // Try translation key first via talentTagMap\r\n  const labelKey = talentTagMap?.[tag]?.label_key;\r\n",
             "  // Try translation key first: career vocabulary, then the older ancestry and background one\r\n  const labelKey = careerTagMap?.[tag]?.label_key || talentTagMap?.[tag]?.label_key;\r\n", "label lookup")
    anchor = "  return tag.replace(/_/g, \" \").replace(/\\b\\w/g, c => c.toUpperCase());\r\n}\r\n\r\nfunction workerEconomyLabel(economy) {"
    new_fn = ("  return tag.replace(/_/g, \" \").replace(/\\b\\w/g, c => c.toUpperCase());\r\n}\r\n\r\n"
              "// Careers store type.tags (a list); ancestries and backgrounds still store one type.tag. Returns \"Spell, Subtle\" or \"\".\r\n"
              "function workerTagLabels(talent) {\r\n"
              "\tconst type = talent?.type;\r\n"
              "\tconst tags = Array.isArray(type?.tags) ? type.tags : (type?.tag ? [type.tag] : []);\r\n"
              "\treturn tags.filter(Boolean).map(workerPrettyTag).join(\", \");\r\n"
              "}\r\n\r\nfunction workerEconomyLabel(economy) {")
    s = once(s, anchor, new_fn, "workerTagLabels")

    # 4. translation.json
    tr = open(os.path.join(inp, "translation.json"), "rb").read().decode("utf-8")
    keys = re.findall(r'^\t"([^"]+)":', tr, re.M)
    if keys != sorted(keys): die("translation.json is not sorted")
    for k, label in TAGS:
        key = f"tag_{k}-u"
        if k in EXISTING_LABELS:
            if f'\t"{key}": {json.dumps(EXISTING_LABELS[k])},' not in tr: die(f"{key} is missing or differs")
            continue
        if f'\t"{key}":' in tr: die(f"{key} already exists")
        line = f'\t{json.dumps(key)}: {json.dumps(label, ensure_ascii=False)},\r\n'
        nxt = next(m for m in re.finditer(r'^\t"([^"]+)":', tr, re.M) if m.group(1) > key)
        tr = tr[:nxt.start()] + line + tr[nxt.start():]
    json.loads(tr)
    if tr.count("\n") != tr.count("\r\n"): die("translation.json gained a bare LF")

    os.makedirs(out, exist_ok=True)
    open(os.path.join(out, "ghost_of_arcadia.html"), "wb").write(s.encode("utf-8"))
    open(os.path.join(out, "translation.json"), "wb").write(tr.encode("utf-8"))
    open(os.path.join(out, "ghost_of_arcadia.css"), "wb").write(open(os.path.join(inp, "ghost_of_arcadia.css"), "rb").read())
    print("OK", hashlib.sha256(s.encode("utf-8")).hexdigest()[:16], "career type literals:", n, "new labels:", len(TAGS) - len(EXISTING_LABELS))

main()
