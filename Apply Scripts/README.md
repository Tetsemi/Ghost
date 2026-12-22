# Apply Scripts

The tools that generate, apply and negative-test the sheet's rules data. Validated and pruned 2026-12-21: every script that is left here either runs in the gate, is a live tool, or is a mutant set for a test in the gate.

The applied one-shot migrations (`apply_career_<name>.py`, `apply_spell_catalog.py`, `apply_dead_code_removal.py` and the other single-delivery `apply_*.py`) and the mutants written for those deliveries moved to `Documentation/Archive/Apply Scripts/`. Each was pinned to the build it changed and stops on today's sheet by design. They are kept there as the record of how each change was made; to redo one, run it from the archive on the files of the commit before it was applied (`git show <commit>^:<file>`).

## In the gate

| Script | Use |
|---|---|
| `test_career_trees.py` | checks every migrated career against `Source/GoA_Talent_Trees.json`; imports `careerlib.py` and `gen_career_trees.py`, so the three stay together in this folder |
| `test_ancestry_trees.py` | checks every migrated ancestry's four layers against `Source/GoA_Ancestries.json` |

## Live tools

| Script | Use |
|---|---|
| `gen_career_trees.py <trees.json> <careerDataMap.json> <out.json>` | maps `Source/GoA_Talent_Trees.json` onto the sheet's career fields; dump the sheet's map with `Check Scripts/dump_cdm.js` |
| `dryrun_career_trees.py <mapped.json> <careerDataMap.json>` | compares that mapping with the live `careerDataMap`. On today's sheet it reports 629 kept and two strain differences (Soul Forger `bonded_construct` and `workshop_wisp`), the known cases in `Documentation/Archive/Career Migration/career_strain_clarifications.md` |
| `careerlib.py` | shared helpers for the career scripts |
| `gen_spell_preview_data.py <GoA_Spells.json> <spellPreview.js> [--check]` | regenerates the data block of `API Scripts/spellPreview.js`; `--check` exits 1 on drift (none on 2026-12-21) |
| `gen_ancestries_source.py <GoA_Ancestries.docx> <out.json>` | builds `Source/GoA_Ancestries.json` from the rules author's standalone ancestry chapter. It does not yet read Volume I: on `Source/Ghost-of-Arcadia-Volume-I-…docx` it aborts with "alteri does not have five talents in each of four tiers" (checked 2026-12-21) |
| `apply_ancestry.py <ancestry> [root]` | the generic ancestry updater (Ancestry 3.0). On today's sheet it stops with "already migrated" for all eight ancestries; it stays here because the First Edition ancestry migration (Todo 58, 59) is expected to reuse it |

## Mutant sets

Each `mut_*.py` breaks a copy of the sheet one way at a time and requires the named test to fail. Run from the repository root.

| Script | Guards | State on 2026-12-21 |
|---|---|---|
| `mut_alteri_masks.py` | `test_alteri_masks.js` | 7 of 7 caught |
| `mut_ancestry_kitsu.py`, `mut_ancestry_lyranni.py` | `test_ancestry_trees.py` and the ancestry checks | all caught |
| `mut_tracker_cards.py` | the ancestry tracker cards | 8 of 8 caught |
| `mut_spell_preview.py` | `test_spell_preview.js` | all caught |
| `mut_spell_pick_refund.py <repo>` | `test_spell_migration.js` | 14 of 14 caught |
| `mut_input_validity.py <repo>` | `test_input_validity.js` | 8 of 8 caught |
| `mut_stat_limits.py` | the attribute limits | all caught |
| `mut_ancestry_alteri.py`, `_draevi`, `_feran`, `_human`, `_khadra`, `_veyra` | `test_ancestry_trees.py` and the ancestry checks | **one mutant each no longer applies** (its anchor text has changed in the sheet); the rest are caught. Todo 97 |
| `mut_spell_catalog.py`, `mut_spell_range_cell.py`, `mut_spell_roll_note.py`, `mut_second_damage.py <html> <translation.json>`, `mut_spell_strain.py <html> <translation.json>`, `mut_strain_overflow.py` | the matching `test_*.js` | **stale**: anchors written before later sheet changes (the 2026-12-18 indentation pass, the Strain overflow and spell Strain work) no longer match, so the sets stop before testing. Todo 97 |

A mutant that "did not apply" is not a test failure: the gate test it guards still passes. It means that mutant no longer proves the test would catch its defect.
