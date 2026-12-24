# Archive

Finished work kept for reference. Nothing here is maintained or loaded by Roll20, the gate or the check scripts; read it for history and for the reasoning behind decisions. Open work is in `Documentation/Todo list.md`.

Everything was moved here on 2026-12-21 with `git mv`, so `git log --follow <path>` still shows each file's history from its old location.

| Path | What it is | Moved from |
|---|---|---|
| `Todo Done.md` | Finished and closed Todo items, word for word, under their permanent numbers; the Core Rules review of 2026-08 to 2026-12 (superseded by `Documentation/Rules Validation/`); the finished clean-up entries; and the Todo digest once kept in `Claude/Claude.md` | `Documentation/Todo list.md` |
| `Career Migration/` | The per-career change notes written by the career talent migration (`<career>_changes.md`, `brawler_tactician_removal.md`, `career_trees_dry_run.md`, `composite_strain_changes.md`, `doc_updates.md`, `tracker_counter_fix.md`, `xp_order_changes.md`), `affected_skill_changes.md` and `career_strain_clarifications.md` (the strain questions the author answered 2026-12-09) | `Documentation/Career Changes/`, `Documentation/`, `Claude/` |
| `Spell Migration/` | The spell comparison reports of 2026-12-08 and 2026-12-13 and the spell-update questions the author answered 2026-12-13. The remaining spell work is Todo 92 | `Documentation/` |
| `Saved Code/` | Retired code: two API scripts (`ExtremeDamageParser.js`, `refreshRace.js`), `Removed Features.html`, `new backgrounds.html`, `removed backgrounds.html`, `sanity.html`, `skillMapTable.js`, and the nine dead roll templates with their CSS (removed 2026-12-18) | `Documentation/Saved Code/` |
| `Dead_Code_Removal_Plan.md` | The Todo 10 procedure, test plan and commit messages (2026-10-15) | `Claude/` |
| `GoA_UI_Framework.md` | The 2026-08-17 UI snapshot with the consolidation analysis the restructure rulings (Todo 24) came from. Read the sheet for the current layout | `Documentation/` |
| `lifestyle_tab_spec.md` | The April 2026 build spec for the Lifestyle tab, built from the Lifestyles chapter (now `Source/Lifestyles - Ghost of Arcadia.pdf`) and `District_Lifestyle_Matrix.html` | `Documentation/Templates/` |
| `main color theme.css` | The palette notes from before the CSS variables (2025-08) | `Documentation/` |
| `Apply Scripts/` | The applied one-shot migrations, each pinned to the build it changed so it stops on today's sheet: the 26 `apply_career_<name>.py` with `apply_career_affected_skills.py` and the two tag scripts, `apply_spell_catalog.py` (the staged Guide import, 2026-12-13), `apply_dead_code_removal.py` (Todo 10), and the single-delivery `apply_*.py` scripts; plus the mutant sets written for those deliveries (one per career, and the numbered-commit sets `mut_tags`, `mut_tags2`, `mut_skills`, `mut_summary`, `mut_net`, `mut_counter_pool`). Some import each other or `careerlib.py`; to rerun one, put it back beside `careerlib.py` and run it on the files of the commit before it was applied | `Apply Scripts/` (2026-12-21) |
| `Check Scripts/` | `difftest_talent_tags.js` and `difftest_spell_apply.js`, one-off comparisons of a build with its predecessor (both fail when given today's sheet twice: the first because tracker rolls now spend Strain from HP, the second because `reflexive` is gone), and the five `cdm_pre_*.json` snapshots of `careerDataMap` taken before those career migrations | `Check Scripts/` (2026-12-21) |
| `Design Reuse Review Fixed.md` | The fixed and closed findings of the 2026-12-22 Design Reuse Review (D1 to D3, D5 to D10), word for word under their IDs, moved 2026-12-23. The open ones, D4 and D11, are still in the review | `Documentation/Design Reuse Review.md` (2026-12-23) |
| `Retired Frameworks/` | Fill-in templates for `raceDataMap` and `talentDataMap`, maps the sheet no longer has (ancestries and their talents live in `ancestryDataMap`) | `Documentation/frameworks/` |
