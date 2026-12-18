#!/usr/bin/env python3
"""apply_spell_catalog.py <sheet_dir> <catalog.json> <out_dir> [--pins]

The staged import of the Guide spell catalog (Source/GoA_Spells.json, 3.261212 / 2026-12-12) into the sheet.
DATA ONLY: nothing that a character already holds changes.

  spellDataMap     every catalog spell is written (carried spells updated, new spells added); every spell the Guide
                   dropped or replaced stays, byte for byte, with `retired: true` added. tags are stored on catalog spells.
  preset selects   each school's select lists the catalog spells, then (if the school has any) a disabled separator and
                   the retired spells, also disabled: nobody can newly pick one, an owner's row still shows its name.
  translation.json name, description and notes keys for new spells; description (and, where the effect changed, notes)
                   for carried ones; the four stat-word keys the catalog needs; the retired separator.
  worker           spellPresetBase leaves a blank field blank, resolveSpellTarget treats a retired spell as gone, and
                   reconcileSpellPresets only touches the schools listed in spellReconcileLive (none yet).

Pin-checked and CRLF-safe: aborts without writing if a block hash, count or key differs from the file it was written
against. `--pins` prints the pins for the current input instead.

APPLIED 2026-12-13 (commit 69a0609). The pins describe the sheet before that commit, so on today's sheet the script stops with
"already in the sheet". Run on the files of `69a0609^` it reproduces that commit's ghost_of_arcadia.html byte for byte; its
translation.json differs from that commit only in the later Full Rest wording of Delay Death (2026-12-15).
"""
import hashlib, json, re, sys, os

PINS = {
    "block_sha": "9fdab4668c7ee22d",
    "translation_spell_sha": "e2f91be5d65ff298",
    "select_sha": {
        "alteration": "d2b50a2ebdcea4da",
        "elemental": "ee4623822bf002cc",
        "enchantment": "3be9027c5c0fa53a",
        "illusion": "ed1e84a54a48ff13",
        "necromancy": "ee7ed8a4120f8a25",
        "restoration": "706866c5233dd333",
        "summoning": "58ef793d879dc813",
        "technomancy": "05bc027a897d1dab",
        "warding": "7b9bcbb403383403",
        "universal": "8ea96d6a9094f98d"
    }
}


SOURCE = ('{ doc: "ghost_guide_to_the_arcane-u", version: "3.261212", date: "2026-12-12", section: "%s" }')
SCHOOL_ORDER = None
CANON = ["ac", "cast", "close_cast", "damage", "damage_type", "desc_key", "duration", "name_key", "notes_key", "range",
         "rarity", "resistance", "retired", "school", "soak_ignore_amount", "soak_ignore_type", "strain", "tags", "type",
         "xp", "source"]
STAT_KEYS = {
    "spell_cast_full_scene-u": "Full Scene",
    "spell_cast_one_minute-u": "1 Minute",
    "spell_range_self_or_engaged-u": "Self/Engaged",
    "spell_type_petition-u": "Petition",
}
SEP_KEY = "select_sep_retired_spells-u"
SEP_TEXT = "── Retired in the Guide update ──"
FLAG_FIELD = {"duration:unmapped": "duration", "range:compound": "range", "range:unmapped": "range",
              "resistance:unmapped": "resistance", "type:compound": "type", "type:unmapped": "type"}
FIELD_LABEL = {"duration": "Duration", "range": "Range", "resistance": "Resistance", "type": "Type"}


def die(msg):
    print("ABORT:", msg)
    sys.exit(1)


def sha(s):
    return hashlib.sha256(s.encode("utf-8")).hexdigest()[:16]


def read(path):
    raw = open(path, "rb").read().decode("utf-8")
    crlf = "\r\n" in raw
    return raw.replace("\r\n", "\n"), crlf


def write(path, text, crlf):
    open(path, "wb").write((text.replace("\n", "\r\n") if crlf else text).encode("utf-8"))


def lit(v):
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, int):
        return str(v)
    return json.dumps(v, ensure_ascii=False)


# ---------------------------------------------------------------- parse the old spellDataMap
def find_block(lines):
    starts = [i for i, l in enumerate(lines) if l == "spellDataMap = {"]
    if len(starts) != 1:
        die(f"spellDataMap start count {len(starts)}")
    s = starts[0]
    e = next(i for i in range(s, len(lines)) if lines[i] == "}")
    return s, e


def parse_block(lines, s, e):
    """-> (header_lines, schools{key: {"head": line, "entries": {key: [lines]}}}, order)"""
    schools, order = {}, []
    cur = None
    i = s + 1
    header = []
    while i < e:
        l = lines[i]
        m = re.match(r"^\t(magic_\w+): \{$", l)
        if m:
            cur = m.group(1)
            schools[cur] = {"entries": {}, "order": []}
            order.append(cur)
            i += 1
            continue
        if cur is None:
            header.append(l)
            i += 1
            continue
        if re.match(r"^\t\},?\s*$", l):
            cur = None
            i += 1
            continue
        m = re.match(r"^\t\t(\w+): \{$", l)
        if not m:
            die(f"unexpected line {i + 1} in spellDataMap: {l!r}")
        key = m.group(1)
        j = i + 1
        while not re.match(r"^\t\t\},?$", lines[j]):
            j += 1
        schools[cur]["entries"][key] = lines[i + 1:j]
        schools[cur]["order"].append(key)
        i = j + 1
    return header, schools, order


def field(entry_lines, name):
    for l in entry_lines:
        m = re.match(r"^\t\t\t%s:\s+(.*?),?$" % name, l)
        if m:
            return m.group(1)
    return None


def unlit(s):
    return json.loads(s) if s and s[0] == '"' else s


# ---------------------------------------------------------------- compose
def desc_text(e):
    text = "\n\n".join(p.strip() for p in e["rules_text"] if p.strip())
    text = text.replace("qualifying long rests", "qualifying Full Rests")   # there is no Long Rest, ruled 2026-12-15: it is Full Rest
    parts, seen = [], set()
    for r in e["review"]:
        f = FLAG_FIELD.get(r.split(" ")[0])
        if f and f not in seen and e["pdf_text"].get(f):
            seen.add(f)
            parts.append("%s: %s" % (FIELD_LABEL[f], e["pdf_text"][f]))
    if parts:
        text += "\n\nGuide wording, kept as written because the card fields cannot hold it: " + "; ".join(parts) + "."
    return text


def notes_text(e):
    p = e["pdf_text"]
    return "; ".join(x for x in (p.get("type"), p.get("range"), p.get("duration")) if x)


def render_entry(key, school, e, keys, section):
    f = {
        "ac": e["ac"], "cast": e["cast"] or "", "close_cast": bool(e["close_cast"]), "damage": e["damage"] or "",
        "damage_type": e["damage_type"] or "", "desc_key": keys["desc"], "duration": e["duration"] or "",
        "name_key": keys["name"], "notes_key": keys["notes"], "range": e["range"] or "", "rarity": e["rarity"],
        "resistance": e["resistance"] or "", "school": school,
        "soak_ignore_amount": e["soak_ignore_amount"] if e["soak_ignore_amount"] != "" else "",
        "soak_ignore_type": e["soak_ignore_type"] or "", "strain": str(e["strain"]),
        "tags": "[ " + ", ".join(json.dumps(t) for t in e["tags"]) + " ]" if e["tags"] else "[]",
        "type": e["type"] or "", "xp": e["xp"],
    }
    out = ["\t\t%s: {" % key]
    for name in CANON:
        if name == "source":
            out.append("\t\t\tsource: " + SOURCE % section)
        elif name in f:
            v = f[name]
            out.append("\t\t\t%s: %s," % (name, v if name == "tags" else lit(v)))
    out.append("\t\t},")
    return out


def main():
    argv = [a for a in sys.argv[1:] if not a.startswith("--")]
    want_pins = "--pins" in sys.argv
    if len(argv) != 3:
        print(__doc__)
        sys.exit(2)
    sheet_dir, catalog_path, out_dir = argv
    html, crlf_h = read(os.path.join(sheet_dir, "ghost_of_arcadia.html"))
    trans, crlf_t = read(os.path.join(sheet_dir, "translation.json"))
    cat = json.load(open(catalog_path, encoding="utf-8"))
    lines = html.split("\n")
    s, e = find_block(lines)
    old_block = "\n".join(lines[s:e + 1])
    header, schools, order = parse_block(lines, s, e)

    # pins
    tl = trans.split("\n")
    spell_lines = [l for l in tl if re.match(r'^\t"spell_', l)]
    sel_re = lambda sc: re.compile(r'(<select name="attr_spellpreset_spell_%s"[^>]*>\n)(.*?)(\n\t*</select>)' % sc, re.S)
    sel_inner = {sc.replace("magic_", ""): sel_re(sc.replace("magic_", "")).search(html) for sc in order}
    cur = {"block_sha": sha(old_block), "translation_spell_sha": sha("\n".join(spell_lines)),
           "select_sha": {k: sha(m.group(2)) for k, m in sel_inner.items() if m}}
    if want_pins:
        print(json.dumps(cur, indent=1))
        return
    if "retired: true" in old_block:
        die("this import is already in the sheet (applied in commit 69a0609, 2026-12-13); the pins below describe the sheet "
            "as it was before that commit. To check the script, run it on the files from `git show 69a0609^:<file>`.")
    for k in ("block_sha", "translation_spell_sha"):
        if PINS[k] != cur[k]:
            die(f"{k} differs: pinned {PINS[k]}, file has {cur[k]}")
    if PINS["select_sha"] != cur["select_sha"]:
        die("a preset select differs from the pinned one")
    if re.search(r"retired: true|damage2", old_block):
        die("spellDataMap already carries retired/damage2 fields")
    if set(cat["schools"]) != set(order):
        die("catalog schools differ from the sheet's")

    # translation helpers
    t_idx = {}
    for i, l in enumerate(tl):
        m = re.match(r'^\t"([^"]+)": (".*")(,?)$', l)
        if m:
            t_idx[m.group(1)] = i
    t_new = {}      # key -> value (inserts)
    t_set = {}      # key -> value (replacements)
    name_changes = []

    def tval(key):
        if key in t_set:
            return t_set[key]
        if key in t_new:
            return t_new[key]
        return json.loads(re.match(r'^\t"[^"]+": (".*?)(,?)$', tl[t_idx[key]]).group(1))

    def put(key, value):
        if key in t_idx:
            cur_v = json.loads(re.match(r'^\t"[^"]+": (".*?)(,?)$', tl[t_idx[key]]).group(1))
            if cur_v != value:
                t_set[key] = value
        else:
            t_new[key] = value

    abbr, section = {}, {}
    for sc in order:
        first = next(iter(schools[sc]["entries"].values()))
        nk = unlit(field(first, "name_key"))
        abbr[sc] = re.match(r"^spell_(\w+?)_", nk).group(1)
        section[sc] = unlit(field(first, "source").replace("{", "").replace("}", "").split("section:")[1].strip().rstrip(","))
        if not section[sc].endswith("-u"):
            die(f"school section key for {sc}: {section[sc]!r}")

    new_lines = [lines[s]] + list(header)
    counts = {"carried": 0, "new": 0, "retired": 0}
    retired_by_school = {}
    for sc in order:
        old = schools[sc]["entries"]
        catsp = cat["schools"][sc]
        new_lines.append("\t%s: {" % sc)
        for key in sorted(set(old) | set(catsp)):
            if key in catsp:
                e_ = catsp[key]
                if key in old:
                    keys = {"name": unlit(field(old[key], "name_key")), "desc": unlit(field(old[key], "desc_key")),
                            "notes": unlit(field(old[key], "notes_key"))}
                    counts["carried"] += 1
                else:
                    base = "spell_%s_%s" % (abbr[sc], key)
                    keys = {"name": base + "-u", "desc": base + "_desc-u", "notes": base + "_notes-u"}
                    counts["new"] += 1
                if keys["name"] in t_idx:
                    was = json.loads(re.match(r'^\t"[^"]+": (".*?)(,?)$', tl[t_idx[keys["name"]]]).group(1))
                    if was != e_["name"]:
                        name_changes.append((sc, key, was, e_["name"]))
                put(keys["name"], e_["name"])
                put(keys["desc"], desc_text(e_))
                if key not in old or e_["update"]["effect_changed"]:
                    put(keys["notes"], notes_text(e_))
                new_lines += render_entry(key, sc, e_, keys, section[sc])
            else:
                counts["retired"] += 1
                retired_by_school.setdefault(sc, []).append(key)
                body = []
                for l in old[key]:
                    body.append(l)
                    if re.match(r"^\t\t\tresistance:", l):
                        body.append("\t\t\tretired: true,")
                if sum(1 for l in body if l == "\t\t\tretired: true,") != 1:
                    die(f"{sc}::{key}: no resistance line to put retired after")
                new_lines.append("\t\t%s: {" % key)
                new_lines += body
                new_lines.append("\t\t},")
        # last entry of a school has no trailing comma in the source; keep the file's convention
        assert new_lines[-1] == "\t\t},"
        new_lines[-1] = "\t\t}"
        new_lines.append("\t},")
    new_lines[-1] = "\t}"
    new_block = "\n".join(new_lines + ["}"])
    lines[s:e + 1] = new_block.split("\n")
    html2 = "\n".join(lines)

    # selects
    for sc in order:
        short = sc.replace("magic_", "")
        m = sel_re(short).search(html2)
        inner = m.group(2).split("\n")
        indent = re.match(r"^(\t*)<option", inner[0]).group(1)
        if not re.search(r'value=""', inner[0]):
            die(f"{short} select does not open with the placeholder")
        names = {}
        for l in inner[1:]:
            mm = re.match(r'^\t*<option value="%s::(\w+)"' % sc, l)
            if mm:
                names[mm.group(1)] = l
        if set(names) != set(schools[sc]["entries"]):
            die(f"{short}: select options differ from the old DataMap")
        opts = [inner[0]]
        _, sch2, _ = parse_block(lines, *find_block(lines))
        ents = sch2[sc]["entries"]
        def opt(key, disabled):
            nk = unlit(field(ents[key], "name_key"))
            return '%s<option value="%s::%s"%s data-i18n="%s">%s</option>' % (indent, sc, key, " disabled" if disabled else "", nk, tval(nk))
        for key in sorted(cat["schools"][sc]):
            opts.append(opt(key, False))
        ret = sorted(retired_by_school.get(sc, []))
        if ret:
            opts.append('%s<option value="" disabled data-i18n="%s">%s</option>' % (indent, SEP_KEY, SEP_TEXT))
            for key in ret:
                opts.append(opt(key, True))
        html2 = html2[:m.start(2)] + "\n".join(opts) + html2[m.end(2):]
    put(SEP_KEY, SEP_TEXT)
    for k, v in STAT_KEYS.items():
        put(k, v)

    # worker edits (each pinned to exactly one match)
    def sub1(old, new):
        nonlocal html2
        if html2.count(old) != 1:
            die(f"worker anchor count {html2.count(old)}: {old[:70]!r}")
        html2 = html2.replace(old, new)

    sub1('''	const castKey    = `spell_cast_${data.cast}-u`;
	const durKey     = `spell_duration_${data.duration}-u`;
	const rangeKey   = `spell_range_${data.range}-u`;
	const typeKey    = `spell_type_${data.type}-u`;
''', '''	/* A field the Guide gives in wording the sheet cannot hold is left blank in the DataMap (never defaulted), and a blank
	   must not resolve through a key built from nothing: tr() would print "spell_duration_-u" on the card. */
	const castKey    = data.cast     ? `spell_cast_${data.cast}-u`         : "";
	const durKey     = data.duration ? `spell_duration_${data.duration}-u` : "";
	const rangeKey   = data.range    ? `spell_range_${data.range}-u`       : "";
	const typeKey    = data.type     ? `spell_type_${data.type}-u`         : "";
''')
    sub1('''const retiredSpellKeyMap = {};
''', '''const retiredSpellKeyMap = {};

/* The schools whose preset rows the reconcile pass may touch. The Guide catalog is loaded for every school, but a spell it
   dropped stays in spellDataMap flagged `retired: true`, and a row holding it keeps its name and its XP until its school is
   listed here. A school is added by its own delivery, so deleting, refunding and re-pricing reaches a character one school
   at a time and only after that school's test. An empty set makes the whole pass a no-op. */
const spellReconcileLive = new Set();
''')
    sub1('''	if (spellDataMap[cur.school]?.[cur.key]) return { ...cur, renamed: cur.school !== ident.school || cur.key !== ident.key };
	if (ident.from === "snapshot") {
		const school = spellSchoolKeys.find(s => spellDataMap[s][cur.key]);''',
         '''	/* A retired spell is gone: it is still in the map so that a row holding it resolves and keeps its name until its school
	   is live, and from then on the reconcile pass refunds and deletes the row like any other spell the Guide dropped. */
	if (spellDataMap[cur.school]?.[cur.key] && !spellDataMap[cur.school][cur.key].retired) return { ...cur, renamed: cur.school !== ident.school || cur.key !== ident.key };
	if (ident.from === "snapshot") {
		const school = spellSchoolKeys.find(s => spellDataMap[s][cur.key] && !spellDataMap[s][cur.key].retired);''')
    sub1('''					if (!ident) { after += storedXp; return; }''',
         '''					if (!ident || !spellReconcileLive.has(ident.school)) { after += storedXp; return; }''')
    sub1('''   a row whose spell cannot be identified   left alone
''', '''   a row whose spell cannot be identified   left alone
   a row in a school not in spellReconcileLive   left alone, whatever its spell
''')

    # translation
    for k, v in t_set.items():
        i = t_idx[k]
        comma = "," if tl[i].endswith(",") else ""
        tl[i] = '\t"%s": %s%s' % (k, json.dumps(v, ensure_ascii=False), comma)
    keyed = [(re.match(r'^\t"([^"]+)"', l).group(1), l) for l in tl if re.match(r'^\t"([^"]+)"', l)]
    first = next(i for i, l in enumerate(tl) if re.match(r'^\t"', l))
    last = max(i for i, l in enumerate(tl) if re.match(r'^\t"', l))
    body = [l if l.endswith(",") else l + "," for l in tl[first:last + 1]]
    items = [(re.match(r'^\t"([^"]+)"', l).group(1), l) for l in body]
    for k, v in t_new.items():
        items.append((k, '\t"%s": %s,' % (k, json.dumps(v, ensure_ascii=False))))
    keys_all = [k for k, _ in items]
    if len(set(keys_all)) != len(keys_all):
        die("duplicate translation keys after the merge")
    items.sort(key=lambda kv: kv[0])
    body = [l for _, l in items]
    body[-1] = body[-1].rstrip(",")
    trans2 = "\n".join(tl[:first] + body + tl[last + 1:])
    json.loads(trans2)

    os.makedirs(out_dir, exist_ok=True)
    write(os.path.join(out_dir, "ghost_of_arcadia.html"), html2, crlf_h)
    write(os.path.join(out_dir, "translation.json"), trans2, crlf_t)
    print("spellDataMap: %(carried)d carried, %(new)d new, %(retired)d retired kept" % counts)
    print("translation: %d keys added, %d values replaced" % (len(t_new), len(t_set)))
    for sc, k, was, now in name_changes:
        print("  name differs %s::%s: %r -> %r" % (sc, k, was, now))
    for sc in order:
        print("  %-20s retired kept %d" % (sc, len(retired_by_school.get(sc, []))))


if __name__ == "__main__":
    main()
