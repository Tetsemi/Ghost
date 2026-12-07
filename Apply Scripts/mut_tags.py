"""Mutants for commit 1 of the spell-tag work. usage: python3 -I mut_tags.py <built_dir> <out_root>
Each mutant copies the build, breaks one thing, and must be caught by a named check:
  test_talent_tags.js (TG*), validate_presets.py (T8/T9) or test_sheet_workers_doc.js."""
import sys, re, os, shutil
src, outroot = sys.argv[1], sys.argv[2]
rd = lambda f: open(os.path.join(src, f), newline="").read()
raw, css, tr = rd("ghost_of_arcadia.html"), rd("ghost_of_arcadia.css"), rd("translation.json")
def mut(name, fn=None, tfn=None):
    h = fn(raw) if fn else raw; t = tfn(tr) if tfn else tr
    assert (h != raw) or (t != tr), name
    d = os.path.join(outroot, name); os.makedirs(d, exist_ok=True)
    open(os.path.join(d, "ghost_of_arcadia.html"), "w", newline="").write(h)
    open(os.path.join(d, "ghost_of_arcadia.css"), "w", newline="").write(css)
    open(os.path.join(d, "translation.json"), "w", newline="").write(t)
def sub1(old, new):
    def f(h):
        assert h.count(old) == 1, (old, h.count(old)); return h.replace(old, new)
    return f
mut("summary_reads_old_tag", sub1("const tagText = workerTagLabels(t);", 'const tagText = t?.type?.tag ? workerPrettyTag(t.type.tag) : "";'))
mut("tracker_reads_old_tag", sub1("workerTagLabels(talentData?.talent)", 'workerPrettyTag(talentData?.talent?.type?.tag ?? "")'))
mut("career_map_not_consulted", sub1("careerTagMap?.[tag]?.label_key || talentTagMap?.[tag]?.label_key", "talentTagMap?.[tag]?.label_key"))
mut("talent_map_not_consulted", sub1("careerTagMap?.[tag]?.label_key || talentTagMap?.[tag]?.label_key", "careerTagMap?.[tag]?.label_key"))
mut("join_without_space", sub1('.map(workerPrettyTag).join(", ")', ".map(workerPrettyTag).join(\",\")"))
mut("blanks_not_skipped", sub1("return tags.filter(Boolean).map(workerPrettyTag)", "return tags.map(workerPrettyTag)"))
mut("legacy_single_tag_dropped", sub1("Array.isArray(type?.tags) ? type.tags : (type?.tag ? [type.tag] : [])", "Array.isArray(type?.tags) ? type.tags : []"))
mut("only_first_tag_shown", sub1("return tags.filter(Boolean).map(workerPrettyTag).join", "return tags.filter(Boolean).slice(0, 1).map(workerPrettyTag).join"))
mut("tag_literal_back_in_careers", lambda h: h.replace('type: { economy: "maneuver", tags: ["scan"] }', 'type: { economy: "maneuver", tag: "scan" }', 1) if h.count('type: { economy: "maneuver", tags: ["scan"] }') >= 1 else (_ for _ in ()).throw(AssertionError("scan")))
mut("career_tag_not_snake_case", lambda h: h.replace('type: { economy: "maneuver", tags: ["scan"] }', 'type: { economy: "maneuver", tags: ["Scan"] }', 1))
mut("career_tag_repeated", lambda h: h.replace('type: { economy: "maneuver", tags: ["scan"] }', 'type: { economy: "maneuver", tags: ["scan", "scan"] }', 1))
def swap_order(h):
    a = re.search(r"\t(aoe:\s+\{[^\r\n]*\}),\r\n\t(brand:\s+\{[^\r\n]*\}),\r\n", h); assert a
    return h[:a.start()] + "\t" + a.group(2) + ",\r\n\t" + a.group(1) + ",\r\n" + h[a.end():]
mut("tag_map_out_of_order", swap_order)
mut("tag_map_label_key_missing", sub1('label_key: "tag_aoe-u"', 'label_key: "tag_aoe_missing-u"'))
mut("tag_translation_removed", None, lambda t: re.sub(r'\t"tag_close_cast-u": [^\r\n]*\r\n', "", t, count=1))
mut("tag_label_misspelled", None, lambda t: t.replace('"tag_close_cast-u": "Close-Cast"', '"tag_close_cast-u": "Close Cast"'))
mut("tag_map_entry_dropped", lambda h: re.sub(r"\t(loud:\s+\{[^\r\n]*\}),\r\n", "", h, count=1))
mut("tag_map_key_not_snake_case", lambda h: re.sub(r"\tclose_cast:(\s+)\{ label_key", "\tCloseCast:\\1{ label_key", h, count=1))
mut("summary_prettyTag_back", sub1("const buildTalentTypeSummary = () => {\r\n", 'const buildTalentTypeSummary = () => {\r\n\tconst prettyTag = (tag) => tag;\r\n'))
