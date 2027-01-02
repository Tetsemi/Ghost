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
| `legacy_presets_to_json.py <export.xlsx> <out.json>` | converts the legacy equipment preset Sheet (Todo 83), downloaded as .xlsx, to `Documentation/GoA_Legacy_Presets.json`. Run it again after the author fills in his dispositions, so the repository copy holds them. Added 2026-12-26 |
| `gen_spell_preview_data.py <GoA_Spells.json> <spellPreview.js> [--check]` | regenerates the data block of `API Scripts/spellPreview.js`; `--check` exits 1 on drift (none on 2026-12-21) |
| `gen_ancestries_source.py <GoA_Ancestries.docx> <out.json>` | builds `Source/GoA_Ancestries.json` from the rules author's standalone ancestry chapter. It does not yet read Volume I: on `Source/Ghost-of-Arcadia-Volume-I-…docx` it aborts with "alteri does not have five talents in each of four tiers" (checked 2026-12-21) |
| `apply_ancestry.py <ancestry> [root]` | the generic ancestry updater (Ancestry 3.0). On today's sheet it stops with "already migrated" for all eight ancestries; it stays here because the First Edition ancestry migration (Todo 58, 59) is expected to reuse it. Before reuse it must also write the Group by Path markup it predates (Todo 101): each talent row's `sheet-path-<N>` class and tier pill, and each talent block's path collapse boxes and headings; `test_ancestry_paths.js` fails on a block written without them |

## Mutant sets

Each `mut_*.py` breaks a copy of the sheet one way at a time and requires the named test to fail. Run from the repository root.

| Script | Guards | Run as | State on 2026-12-22 |
|---|---|---|---|
| `mut_alteri_masks.py` | `test_alteri_masks.js` | no arguments | 7 of 7 caught |
| `mut_ancestry_alteri.py` | `test_ancestry_trees.py` and the ancestry checks | no arguments | 14 of 14 caught |
| `mut_ancestry_draevi.py` | the same | no arguments | 19 of 19 caught |
| `mut_ancestry_feran.py` | the same | no arguments | 11 of 11 caught |
| `mut_ancestry_human.py` | the same | no arguments | 21 of 21 caught |
| `mut_ancestry_khadra.py` | the same | no arguments | 16 of 16 caught |
| `mut_ancestry_kitsu.py` | the same | no arguments | 13 of 13 caught |
| `mut_ancestry_lyranni.py` | the same | no arguments | 13 of 13 caught |
| `mut_ancestry_paths.py` | `test_ancestry_paths.js` | no arguments | 11 of 11 caught (added 2026-12-26, Todo 101) |
| `mut_ancestry_veyra.py` | the same | no arguments | 14 of 14 caught |
| `mut_card_columns.py` | `test_roll_template_columns.js` K5 and K6 | no arguments | 7 of 7 caught (added 2026-12-29, Todo 171; K6 2027-01-01, Todo 184) |
| `mut_cyberware_update.py` | `test_cyberware_update.js` | no arguments | 24 of 24 caught, each by the check it names (added 2026-12-31, Todo 62) |
| `mut_debug_output.py` | `test_debug_output.js` | no arguments | 12 of 12 caught (added 2026-12-28, Todo 163) |
| `mut_gear_revisions.py` | `test_gear_revisions.js` | no arguments | 19 of 19 caught, each by the check it names (added 2026-12-30, Todo 57) |
| `mut_gear_use.py` | `test_gear_use.js` | no arguments | 43 of 43 caught, each by the check it names (added 2026-12-31, Todo 69) |
| `mut_list_order.py` | `test_list_order.js` (the Todo 158 checks) | no arguments | 7 of 7 caught (added 2026-12-29, Todo 158) |
| `mut_major_wound_records.py` | `test_major_wound_records.js` | no arguments | 16 of 16 caught, each by the check it names (added 2026-12-30, Todo 70) |
| `mut_ammunition.py` | `test_ammunition.js` | no arguments | 22 of 22 caught, each by the check it names (added 2027-01-02, Todo 56) |
| `mut_weapon_catalog.py` | `test_weapon_catalog.js` | no arguments | 19 of 19 caught, each by the check it names (added 2027-01-02, Todo 56) |
| `mut_weapon_mods.py` | `test_weapon_mods.js` | no arguments | 31 of 31 caught, each by the check it names (added 2027-01-02, Todo 56; the help bubbles the same day, Todo 200) |
| `mut_weapon_traits.py` | `test_weapon_dice.js`, `test_weapon1_traits_on_open.js` | no arguments | 10 of 10 caught, each by the check it names (added 2027-01-02, Todo 199) |
| `mut_weapon_rows_kept.py` | `test_weapon_rows_kept.js` | no arguments | 10 of 10 caught, each by the check it names (added 2027-01-01, Todo 198) |
| `mut_weapon_damage.py` | `test_weapon_damage.js` | no arguments | 24 of 24 caught, each by the check it names (added 2027-01-01, Todo 56) |
| `mut_field_gear.py` | `test_field_gear.js` | no arguments | 31 of 31 caught, each by the check it names (added 2027-01-01, Todo 57) |
| `mut_medical_gear.py` | `test_medical_gear.js` | no arguments | 22 of 22 caught, each by the check it names (added 2026-12-31, Todo 57) |
| `mut_protective_cyberware.py` | `test_protective_cyberware.js` | no arguments | 23 of 23 caught, each by the check it names (added 2027-01-01, Todo 188; Todo 197's the same day) |
| `mut_fixed_gear_rows.py` | `test_fixed_gear_rows.js` | no arguments | 13 of 13 caught, each by the check it names (added 2027-01-01, Todo 190) |
| `mut_crippled_rolls.py` | `test_crippled_rolls.js` | no arguments | 26 of 26 caught, each by the check it names (added 2027-01-01, Todo 184) |
| `mut_ui_standards.py` | `test_ui_standards.js` | no arguments | 22 of 22 caught, each by the check it names (added 2027-01-01, Todo 195; Todo 194's, the vehicle weapon row's and Todo 193's added the same day) |
| `mut_cybertech_effect.py` | `test_cybertech_effect.js` | no arguments | 14 of 14 caught, each by the check it names (added 2027-01-01, Todo 191; Todo 192's two added the same day) |
| `mut_cyber_prereqs.py` | `test_cyber_prereqs.js` | no arguments | 12 of 12 caught, each by the check it names (added 2027-01-01, Todo 189) |
| `mut_neural_chips.py` | `test_neural_chips.js` | no arguments | 27 of 27 caught, each by the check it names (added 2026-12-31, Todo 67; the two static-row mutants went with the fixed rows, Todo 190, 2027-01-01) |
| `mut_migration_report.py` | `test_migration_report.js` | no arguments | 11 of 11 caught (added 2026-12-29, Todo 140; three cyberware mutants 2026-12-31, Todo 62) |
| `mut_repcontainer_css.py` | `test_repcontainer_css.js` | no arguments | 14 of 14 caught, each by the check it names (added 2026-12-30, Todo 177) |
| `mut_sheet_version.py` | `test_sheet_version.js` | no arguments | 3 of 3 caught (added 2026-12-29, Todo 169) |
| `mut_input_validity.py` | `test_input_validity.js` | `<repo>` | 8 of 8 caught |
| `mut_session_luck.py` | `test_session_luck.js` | no arguments | 16 of 16 caught, each by the check it names (added 2026-12-30, Todo 77) |
| `mut_second_damage.py` | `test_second_damage.js` | `<html> <translation.json>` | 12 of 12 caught |
| `mut_spell_catalog.py` | `test_spell_catalog.js`, `test_spell_migration.js` | no arguments | 29 of 29 caught (three D11 mutants added 2026-12-29, Todo 91) |
| `mut_spell_pick_refund.py` | `test_spell_migration.js` | `<repo>` | 14 of 14 caught |
| `mut_spell_preview.py` | `test_spell_preview.js` | no arguments | 28 of 28 caught (three yielding mutants added 2026-12-29, Todo 168) |
| `mut_spell_range_cell.py` | `test_spell_range_cell.js` | `<repo>` | 23 of 23 caught (three for the Guide's wording and the new cells added 2026-12-29, Todo 25 and 91) |
| `mut_spell_resisted_by.py` | `test_spell_resisted_by.js` | no arguments | 8 of 8 caught (added 2026-12-29, Todo 170) |
| `mut_spell_roll_note.py` | `test_spell_roll_note.js` | `<repo>` | 21 of 21 caught (the note's label and layout, 2026-12-29, Todo 170) |
| `mut_spell_strain.py` | `test_spell_strain.js` | `<html> <translation.json>` | 21 of 21 caught |
| `mut_stat_limits.py` | the attribute limits | no arguments | 9 of 9 caught |
| `mut_strain_overflow.py` | `test_ancestry_mechanics.js`, `test_spell_strain.js`, `test_usage_tracking.js`, `test_counter_pool.js` | no arguments | 15 of 15 caught |
| `mut_tracker_cards.py` | the ancestry tracker cards | no arguments | 8 of 8 caught |
| `mut_vehicle_impact.py` | `test_vehicle_impact.js` | no arguments | 63 of 63 caught (added 2026-12-29, Todo 68; Kind mutants 2026-12-30, Todo 172; Condition, System Damage, Upkeep and panel layout mutants 2026-12-30, Todo 74; header mutants 2026-12-30, Todo 176) |

All 20 sets, 305 mutants, were caught on 2026-12-22 (Todo 97); with `mut_ancestry_paths.py` all 21 were caught on 2026-12-26, and with `mut_debug_output.py` all 22 on 2026-12-28, and with `mut_list_order.py` all 23 on 2026-12-29, and with `mut_migration_report.py` all 24 the same day, and with `mut_sheet_version.py` all 25, and with `mut_spell_resisted_by.py` all 26, and with `mut_card_columns.py` all 27, and with `mut_vehicle_impact.py` all 28, and with `mut_repcontainer_css.py` all 29 on 2026-12-30, and with `mut_session_luck.py` all 30 the same day, and with `mut_major_wound_records.py` all 31, and with `mut_gear_revisions.py` all 32, and with `mut_medical_gear.py` all 33 on 2026-12-31, and with `mut_gear_use.py` all 34, and with `mut_cyberware_update.py` all 35, and with `mut_neural_chips.py` all 36, and with `mut_cyber_prereqs.py` all 37, and with `mut_cybertech_effect.py` all 38, and with `mut_ui_standards.py` all 39, and with `mut_fixed_gear_rows.py` all 40, and with `mut_protective_cyberware.py` all 41, and with `mut_crippled_rolls.py` all 42, and with `mut_field_gear.py` all 43, and with `mut_weapon_damage.py` all 44, and with `mut_weapon_rows_kept.py` all 45, and with `mut_weapon_catalog.py` all 46, with `mut_ammunition.py` all 47, with `mut_weapon_mods.py` all 48, and with `mut_weapon_traits.py` all 49, on 2027-01-02. Twelve had gone stale: their anchors predated the 2026-12-18 tab indentation pass and later Strain and spell changes, and `mut_second_damage.py` and `mut_spell_strain.py` assumed CRLF files. Their anchors now match the tab-indented code, and those two read the line ending from the file, so they run on the LF repository or a CRLF working copy.

A mutant that "did not apply" is not a test failure: the gate test it guards still passes. It means that mutant no longer proves the test would catch its defect. When a sheet change moves a mutant's anchor, fix the anchor in the same delivery; rerun the sets for the area you changed before delivering.
