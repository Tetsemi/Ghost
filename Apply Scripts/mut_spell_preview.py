#!/usr/bin/env python3
"""Negative tests for Check Scripts/test_spell_preview.js: each mutant makes one edit to API Scripts/spellPreview.js
and the test must fail on the check named beside it (not merely exit non-zero).

    mut_spell_preview.py            run from anywhere; paths are relative to the repository root
"""
import os, re, subprocess, sys, tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "API Scripts", "spellPreview.js")
TEST = os.path.join(ROOT, "Check Scripts", "test_spell_preview.js")
text = open(SRC, encoding="utf-8", newline="").read()

MUTANTS = [
    ("attribute names are matched case-sensitively", "low[k.toLowerCase()] = attrs[k];", "low[k] = attrs[k];", ["A29", "A2"]),
    ("refund ignores replaced rows", 'const removed = preset.filter((r) => r.status === "retired" || r.status === "replaced" || r.status === "moved");', 'const removed = preset.filter((r) => r.status === "retired" || r.status === "moved");', ["A16", "A5", "C9"]),
    ("keep-price policy forgets the refund", "remainingKeep: pool.total - (spentRows - refund),", "remainingKeep: pool.total - spentRows,", ["A16"]),
    ("re-price delta has the wrong sign", "remainingReprice: pool.total - (spentRows - refund + repriceDelta)", "remainingReprice: pool.total - (spentRows - refund - repriceDelta)", ["A17"]),
    ("prepared AC after keeps retired spells", 'sum(preset.filter((r) => r.prepared && r.status === "carried"), (r) => r.newAc)', 'sum(preset.filter((r) => r.prepared && r.status !== "unidentified"), (r) => r.newAc || r.storedAc)', ["A19"]),
    ("the GM check is removed", "if (!playerIsGM(msg.playerid)) return;", "", ["C20", "Z4"]),
    ("names are not neutralised", '.replace(/[\\[{]/g, "(").replace(/[\\]}]/g, ")");', ";", ["S1"]),
    ("the handout is always written", "if (wantHandout) {", "if (true) {", ["H1", "Z6"]),
    ("an attribute is written", "attrs[a.get(\"name\")] = a.get(\"current\"); });", "attrs[a.get(\"name\")] = a.get(\"current\"); a.set(\"current\", a.get(\"current\")); });", ["S7", "Z1"]),
    ("the snapshot school fallback is dropped", 'if (ident.from === "snapshot") {\n\t\t\tconst s', 'if (false) {\n\t\t\tconst s', ["A30"]),
    ("the reorder attribute is ignored", "const listed = order.filter((id) => rows[id]);", "const listed = [];", ["A2"]),
    ("a moved spell counts as retired", 'if (other) return { status: "moved", school: other, entry: lookup(other, ident.key) };', "", ["A23", "A26"]),
    ("free rows need a blank, not a zero", "free: preset.filter((r) => r.storedXp === null || r.storedXp === 0),", "free: preset.filter((r) => r.storedXp === null),", ["A21", "C13"]),
    ("chunk size unbounded", "const MAX_CHUNK = 3000;", "const MAX_CHUNK = 3000000;", ["S4"]),
    ("a replaced spell loses its replacement", 'row.newName = c.newName; row.newKey = c.newKey; row.newSchool = c.newSchool;', "", ["A5", "C9"]),
    ("a long list is not wrapped", "if (cur.length + piece.length > MAX_LINE && cur !== label && cur.trim() !== \"\") {", "if (false) {", ["S4"]),
    ("the summary table is not paged", "const TABLE_PAGE = 6;", "const TABLE_PAGE = 600;", ["S4b"]),
    ("manual rows are never matched by name", "matches: hit || null", "matches: null", ["A22", "C15"]),
    ("a conflicting snapshot is trusted", 'return null;\n\t\t}\n\t\treturn picks.length === 1', 'return { school: r.spellpreset_school_key, key: snapKey, from: "snapshot" };\n\t\t}\n\t\treturn picks.length === 1', ["A25"]),
    ("the stored XP-spent mismatch note is dropped", "(rep.xp.spentAttr !== null && rep.xp.spentAttr !== rep.xp.spentRows ?", "(false ?", ["C7"]),
    ("a preset field is misnamed", '"spellpreset_ac_mdr", "spellpreset_strain_mdr", "spellpreset_prepared_mdr",', '"spellpreset_ac", "spellpreset_strain_mdr", "spellpreset_prepared_mdr",', ["F2b", "A10"]),
    ("a pool attr is misnamed", "xpledger_spells_cost)", "xpledger_spell_cost)", ["F2d", "A14"]),
    ("the per-school select is misnamed", "const selectAttr = (school) => `spellpreset_spell_${", "const selectAttr = (school) => `spellpreset_pick_${", ["F2b", "A3"]),
    ("the summary column is headed Re-priced again", '"Replaced", "Changed", "Refund"', '"Replaced", "Re-priced", "Refund"', ["C3b"]),
    ("every character read in one step", "const ch = queue.shift();\n\t\t\t\tconst attrs = readAttrs(ch.id);\n\t\t\t\tif (ownsSpells(attrs)) reports.push(analyseCharacter(ch.name, attrs));", "while (queue.length) { const ch = queue.shift(); const attrs = readAttrs(ch.id); if (ownsSpells(attrs)) reports.push(analyseCharacter(ch.name, attrs)); }", ["Y2"]),
    ("the first character read before yielding", "\t\tsetTimeout(step, 0);\n\t};", "\t\tstep();\n\t};", ["Y1"]),
    ("two previews may run at once", "if (running) return whisper(", "if (false) return whisper(", ["Y3"]),
    ("data: the replacement table is emptied", None, None, ["L4"]),
]

bad = 0
for name, old, new, expect in MUTANTS:
    if old is None:
        m = re.search(r"const REPLACED = \{[\s\S]*?\n\t\};", text)
        n = 1 if m else 0
        mutated = text[:m.start()] + "const REPLACED = {};" + text[m.end():] if m else text
    else:
        n = text.count(old)
        mutated = text.replace(old, new, 1) if n == 1 else text
    if n != 1:
        print(f"NOT APPLIED ({n} matches): {name}"); bad += 1; continue
    if mutated == text:
        print(f"NOT CHANGED: {name}"); bad += 1; continue
    with tempfile.TemporaryDirectory() as d:
        p = os.path.join(d, "spellPreview.js")
        open(p, "w", encoding="utf-8", newline="").write(mutated)
        r = subprocess.run(["node", TEST], env=dict(os.environ, SPELL_PREVIEW_JS=p), capture_output=True, text=True)
    out = r.stdout + r.stderr
    failed = re.findall(r"^FAIL (\S+)", out, re.M)
    if r.returncode == 0:
        print(f"MISSED: {name}"); bad += 1
    elif not any(e in failed for e in expect):
        print(f"WRONG CHECK: {name}: failed {failed[:6]}, expected one of {expect}"); bad += 1
    else:
        print(f"CAUGHT: {name} -> {', '.join(failed[:5])}")
print("ALL CAUGHT" if not bad else f"{bad} PROBLEM(S)")
sys.exit(1 if bad else 0)
