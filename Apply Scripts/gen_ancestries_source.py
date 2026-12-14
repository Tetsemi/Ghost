#!/usr/bin/env python3
"""Generate Source/GoA_Ancestries.json from the rules author's ancestry chapter (.docx).

Usage: python3 -I "Apply Scripts/gen_ancestries_source.py" <GoA_Ancestries.docx> <out.json>

Needs python-docx. Aborts without writing if the document's shape is not the expected one:
eight ancestries, each with three Features, one Inherent Trait and five talents in each of
four tiers, every Tier 2-4 talent naming one talent of the tier before it.
Stored text is the document's, with whitespace collapsed; nothing is reworded.
"""
import hashlib, json, os, re, sys
import docx
from docx.table import Table
from docx.text.paragraph import Paragraph

VERSION, DATE = "3.261213", "2026-12-13"
NAMES = {"Alteri": "alteri", "Draevi": "draevi", "Feran": "feran", "Humans": "human",
         "Khadra": "khadra", "Kitsu": "kitsu", "Lyranni": "lyranni", "Veyra": "veyra"}
# Ruled by the author 2026-12-13: 80 at creation, 90 by advancement, no per-ancestry maxima.
CREATION_MAX, ADVANCEMENT_MAX = 80, 90
SIZ_MIN = {"khadra": 45, "veyra": 25}
HEADER = re.compile(r"^Type:\s*(.*?)\s*•\s*Cost:\s*(.*?)\s*•\s*Usage:\s*(.*?)\.(?:\s+(.*))?$", re.S)


def squash(s):
    return " ".join(s.split())


def key_of(name):
    return re.sub(r"\s+", "_", re.sub(r"[^a-z0-9 ]", "", name.lower().replace("-", " ")).strip())


def split_entry(where, text):
    m = HEADER.match(squash(text))
    if not m:
        sys.exit(f"ABORT: no Type/Cost/Usage header in {where}: {text[:80]!r}")
    return {"type": m[1], "cost": m[2], "usage": m[3], "description": m[4] or ""}


def read(path):
    out = {v: {"features": [], "talents": []} for v in NAMES.values()}
    anc = tier = section = None
    doc = docx.Document(path)
    for el in doc.element.body.iterchildren():
        tag = el.tag.split("}")[1]
        if tag == "p":
            p = Paragraph(el, doc)
            text, heading = p.text.strip(), p.style.name.startswith("Heading")
            if not text:
                continue
            if heading and text in NAMES:
                anc, tier, section = NAMES[text], None, None
                continue
            if heading:
                m = re.search(r"Tier (\d) (?:Talents|Capstones)", text)
                if m:
                    tier, section = int(m[1]), "talents"
                    continue
                if text.startswith("Ancestry Features"):
                    section = "features"
                    continue
                if section == "features":
                    if re.match(r"(Ancestral Memory|Playing|.*Shifting Rules|Ancestry Talents)", text):
                        section = None
                    else:
                        out[anc]["features"].append({"name": text, "text": []})
                    continue
            if section == "features" and out[anc]["features"]:
                out[anc]["features"][-1]["text"].append(text)
        elif tag == "tbl" and anc:
            table = Table(el, doc)
            if [c.text.strip() for c in table.rows[0].cells][:1] != ["Talent"]:
                continue
            for row in table.rows[1:]:
                cells = [c.text.strip() for c in row.cells]
                if cells[0] == "Talent":
                    continue
                out[anc]["talents"].append({"tier": tier, "name": squash(cells[0]), "text": cells[1],
                                            "prereq": squash(cells[2]) if len(cells) > 2 else ""})
    return out


def build(path):
    raw = read(path)
    ancestries = []
    for anc, data in raw.items():
        traits, inherent = [], []
        for f in data["features"]:
            name, is_inherent = re.subn(r"\s*[—–-]+\s*Inherent Trait$", "", f["name"])
            entry = {"key": key_of(name), "name": name, "inherent": bool(is_inherent)}
            entry.update(split_entry(f"{anc}: {name}", " ".join(f["text"])))
            (inherent if is_inherent else traits).append(entry)
        if len(traits) != 3 or len(inherent) != 1:
            sys.exit(f"ABORT: {anc} has {len(traits)} Features and {len(inherent)} Inherent Traits")
        by_key = {key_of(t["name"]): t for t in data["talents"]}
        if len(by_key) != 20 or any(sum(t["tier"] == n for t in data["talents"]) != 5 for n in (1, 2, 3, 4)):
            sys.exit(f"ABORT: {anc} does not have five talents in each of four tiers")
        talents = []
        for key, t in by_key.items():
            prereq = None
            if t["tier"] > 1:
                # One name per cell; names may themselves contain commas, so the cell is never split.
                prereq = key_of(t["prereq"])
                if prereq not in by_key or by_key[prereq]["tier"] != t["tier"] - 1:
                    sys.exit(f"ABORT: {anc} {t['name']}: bad prerequisite {t['prereq']!r}")
            entry = {"key": key, "name": t["name"], "tier": t["tier"], "xp": t["tier"] * 10,
                     "capstone": t["tier"] == 4, "prerequisite": prereq}
            entry.update(split_entry(f"{anc}: {t['name']}", t["text"]))
            talents.append(entry)
        ancestries.append({
            "id": anc,
            "attribute_limits": {
                "minimum": {"siz": SIZ_MIN.get(anc, 35), "int": 40, "edu": 40},
                "maximum_at_creation": CREATION_MAX, "maximum_by_advancement": ADVANCEMENT_MAX},
            "features": traits, "inherent_trait": inherent[0], "talents": talents})
    with open(path, "rb") as fh:
        digest = hashlib.sha256(fh.read()).hexdigest()
    return {"format_version": "1.0.0", "system": "Ghost of Arcadia", "content_type": "ancestries",
            "version": VERSION, "date": DATE,
            "sources": [{"source_filename": "GoA_Ancestries.docx", "sha256": digest}],
            "ancestries": ancestries}


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    result = build(sys.argv[1])
    with open(sys.argv[2], "w", encoding="utf-8", newline="\n") as fh:
        json.dump(result, fh, ensure_ascii=False, indent=2)
        fh.write("\n")
    print(f"wrote {sys.argv[2]}: {len(result['ancestries'])} ancestries, "
          f"{sum(len(a['talents']) for a in result['ancestries'])} talents")
