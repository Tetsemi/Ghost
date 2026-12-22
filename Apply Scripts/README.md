# Apply Scripts

Two kinds of script live here. Check which kind before running one.

## One-shot migrations (already applied)

Each `apply_*.py` was written against one build of the sheet, is pinned to it (a hash of the block it edits, or the exact
text it replaces) and aborts without writing if the file differs. The change is now in the sheet, so on today's files every
one of them stops. That is the pin doing its job, not a fault. They are kept as the record of how each change was made and
as the tool to redo it from the earlier build: run one on the files of the commit before it was applied (`git show <commit>^:<file>`).

| Script | Applied | What it does when run on today's sheet |
|---|---|---|
| `apply_spell_catalog.py` | 2026-12-13, commit `69a0609` | stops with "already in the sheet". On the files of `69a0609^` it reproduces that commit's `ghost_of_arcadia.html` byte for byte (its `translation.json` differs only in the Full Rest wording of 2026-12-15) |
| `apply_ancestry.py <ancestry>` | 2026-12-15, one "Migrate <Ancestry> to the 3.0 ancestry talents" commit each | stops with "already migrated" for all eight ancestries |
| `apply_career_<name>.py` (one per migrated career), `apply_career_affected_skills.py`, `apply_career_tags_*.py` | the career talent migration, 2026-11 and 2026-12 | stop on their pin or their input check |
| every other `apply_*.py` | one delivery each (see `Documentation/Archive/Career Migration/` and the commit log) | stop on their pin |

## Live tools (run these)

| Script | Use |
|---|---|
| `gen_career_trees.py <trees.json> <careerDataMap.json> <out.json>` | maps `Source/GoA_Talent_Trees.json` onto the sheet's career fields; dump the sheet's map with `Check Scripts/dump_cdm.js` |
| `dryrun_career_trees.py <mapped.json> <careerDataMap.json>` | compares that mapping with the live `careerDataMap`. On today's sheet it reports 629 kept and two strain differences (Soul Forger `bonded_construct` and `workshop_wisp`), the known cases in `Documentation/Archive/Career Migration/career_strain_clarifications.md` |
| `gen_spell_preview_data.py <GoA_Spells.json> <spellPreview.js> [--check]` | regenerates the data block of `API Scripts/spellPreview.js`; `--check` exits 1 on drift (currently none) |
| `gen_ancestries_source.py <GoA_Ancestries.docx> <out.json>` | builds `Source/GoA_Ancestries.json` from the rules author's document |
| `careerlib.py` | shared helpers for the career scripts |

`bash gate.sh` runs `test_career_trees.py` and `test_ancestry_trees.py`, which check the migrated careers and ancestries against their `Source/` files.
