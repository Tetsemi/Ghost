# Claude.md — Ghost of Arcadia Roll20 Character Sheet

## Project Overview

**Ghost of Arcadia** is a custom Roll20 character sheet for a cyberpunk/fantasy tabletop RPG. The sheet requires Roll20 **Pro** (API) access. It is built on the Call of Cthulhu sheet architecture (percentile skill system, push rolls, bonus/penalty dice) heavily customized for the GoA ruleset.

### Files

Paths are relative to the repository root (GitHub `Tetsemi/Ghost`, branch `Claude`). They were reorganised on 2026-10-15; `Claude.md` moved from `Documentation/` to `Claude/`.

Project sync is from GitHub only. **Excluded from the Claude Project sync: `ghost_of_arcadia.html` (too large for the knowledge-size limit), `Documentation/Archive/` and the two images (`Ghost_Logo.png`, `GoA_Preview.png`).** Everything else is synced, including `ghost_of_arcadia.css`, `translation.json` and the rulebooks in `Source/` (filter confirmed by Kameron 2026-12-21). None of this affects Claude, which reads every file from the GitHub checkout; `project_search` and `project_read` see only the synced copy.

| Path | Purpose |
|---|---|
| `ghost_of_arcadia.html` | Sheet HTML + all embedded `<script>` sheet workers + all DataMaps + roll templates |
| `ghost_of_arcadia.css` | All styling, themes (Dark / Light / Cyberpunk / Ancestry), CSS variables. Synced to the project |
| `translation.json` | All i18n string keys used by `data-i18n` attributes. Synced to the project |
| `sheet.json` | Roll20 sheet manifest: html/css names, authors, preview image, the `theme_mode` user option |
| `README.md` | Public description of the sheet |
| `Ghost_Logo.png`, `GoA_Preview.png` | Repository imagery (the preview is referenced from `sheet.json`) |
| `API Scripts/bonuspenalty.js` | Roll20 API script — seeds Bonus/Penalty ability on characters |
| `API Scripts/dexInitiative.js` | Roll20 API script — DEX-based initiative for PCs |
| `API Scripts/dexInitiativeNPC.js` | Roll20 API script — DEX-based initiative for NPCs |
| `API Scripts/moveNPC.js` | Roll20 API script — NPC movement helper |
| `API Scripts/migrationReport.js` | Roll20 API script — read-only `!migrationreport` report (GM only, Todo 140): for each character, the new-character stamps it lacks, the values a one-time migration has not converted and the values a retired-value map still translates, with a count per item, and the sheet build it was last opened at, so `Documentation/Migrations.md`'s deletion conditions can be checked. Changes nothing; `--handout` writes one GM-only handout. Reads one character per turn of the sandbox (`setTimeout` 0), so a large campaign does not trip Roll20's infinite-loop watchdog. Its data block is generated from the sheet by `Apply Scripts/gen_migration_report_data.js` (`--check` reports drift; `test_migration_report.js` runs it in the gate) |
| `API Scripts/spellPreview.js` | Roll20 API script — read-only `!spellpreview` report (GM only): what the Guide to the Arcane update would do to each character's spells (retired and replaced rows with XP refunds, re-priced carried spells, prepared Arcane Capacity before and after, XP remaining under both pricing policies). Changes nothing on any character; `--handout` writes one GM-only handout. Reads one character per turn of the sandbox (`setTimeout` 0) and runs one preview at a time, so a large campaign does not trip Roll20's infinite-loop watchdog (Todo 168). Its data block is generated from the catalog by `Apply Scripts/gen_spell_preview_data.py` (`--check` reports drift) |
| `Apply Scripts/` | Generators, the two source-tree tests and the mutant sets; `README.md` there lists each script with its state. In the gate: `test_career_trees.py` (imports `careerlib.py` and `gen_career_trees.py`, so the three stay together) and `test_ancestry_trees.py`. Live tools: `gen_career_trees.py`, `dryrun_career_trees.py`, `gen_spell_preview_data.py` (`--check` reports drift), `gen_migration_report_data.js` (the migration report's data block; `--check` reports drift), `legacy_presets_to_json.py` (the Todo 83 preset Sheet to JSON), `gen_ancestries_source.py` and `apply_ancestry.py` (kept for the First Edition ancestry migration). The `mut_*.py` sets negative-test gate tests; all 49 catch every mutant (repaired 2026-12-22, Todo 97; `mut_ancestry_paths.py` added 2026-12-26, Todo 101; `mut_debug_output.py` added 2026-12-28, Todo 163; `mut_list_order.py` added 2026-12-29, Todo 158; `mut_migration_report.py` added 2026-12-29, Todo 140; `mut_sheet_version.py` added 2026-12-29, Todo 169; `mut_spell_resisted_by.py` added 2026-12-29, Todo 170; `mut_card_columns.py` added 2026-12-29, Todo 171; `mut_vehicle_impact.py` added 2026-12-29, Todo 68; `mut_repcontainer_css.py` added 2026-12-30, Todo 177; `mut_session_luck.py` added 2026-12-30, Todo 77; `mut_major_wound_records.py` added 2026-12-30, Todo 70; `mut_gear_revisions.py` added 2026-12-30 and `mut_medical_gear.py` 2026-12-31, Todo 57; `mut_gear_use.py` added 2026-12-31, Todo 69; `mut_cyberware_update.py` added 2026-12-31, Todo 62; `mut_neural_chips.py` added 2026-12-31, Todo 67; `mut_cyber_prereqs.py` added 2027-01-01, Todo 189; `mut_cybertech_effect.py` added 2027-01-01, Todo 191; `mut_ui_standards.py` added 2027-01-01, Todo 195; `mut_fixed_gear_rows.py` added 2027-01-01, Todo 190; `mut_protective_cyberware.py` added 2027-01-01, Todo 188; `mut_crippled_rolls.py` added 2027-01-01, Todo 184; `mut_field_gear.py` added 2027-01-01, Todo 57; `mut_weapon_damage.py` added 2027-01-01, Todo 56; `mut_weapon_rows_kept.py` added 2027-01-01, Todo 198; `mut_weapon_catalog.py`, `mut_ammunition.py` and `mut_weapon_mods.py` added 2027-01-02, Todo 56; `mut_weapon_traits.py` added 2027-01-02, Todo 199), and `README.md` there says how to run each. The applied one-shots (`apply_career_<name>.py`, `apply_spell_catalog.py` and the other single-delivery `apply_*.py`) and their delivery mutants moved to `Documentation/Archive/Apply Scripts/` on 2026-12-21 |
| `gate.sh` | The pre-delivery gate, at the repository root. `bash gate.sh [dir]` (the file is committed without the execute bit) runs every `Check Scripts/` difftest and test, `validate_presets.py`, `test_career_trees.py` and `test_ancestry_trees.py` against the sheet files in `dir` (default: the repository root) and prints `GATE_FAIL=0` on success. Repository-relative; accepts LF or CRLF sheet files; needs `acorn` on `NODE_PATH`. It runs every `difftest_*.js` and `test_*.js` in the folder; the one-off two-sheet difftests it used to skip were archived 2026-12-21 |
| `.editorconfig` | Indentation by file type for editors: tabs for `ghost_of_arcadia.html`, `ghost_of_arcadia.css`, `sheet.json` and `translation.json`; spaces for YAML, which forbids tabs. Added 2026-12-18 |
| `Check Scripts/` | The verification suite, including `validate_presets.py` and `verify_tag_derivations.py`. See `references/scripts-and-practices.md` in the `goa-verification` skill for each script; `barrel_baseline.json` is the saved baseline for `difftest_barrel.js` (pass it explicitly: `--check "Check Scripts/barrel_baseline.json"`), and `gear_preset_baseline.json` the one for `difftest_gear_presets.js`, every Gear tab preset's writes (Todo 108, 2026-12-28). The folder's `.gitattributes` is only `* text=auto`, so it does not protect CRLF; there is no root `.gitattributes`, and the repository stores the sheet files with **LF** while a working copy may be CRLF (the upload of 2026-12-08 was CRLF and identical to the repo apart from line endings). Compare with `tr -d '\r'`. Also holds the career-migration checks (`test_career_lockstep.js`, `test_career_open.js`, `test_career_prereqs.js`, `test_career_reconcile.js`, `test_career_xp_order.js`, `test_changelog.js`, `test_theme_variables.js`, `test_roll_template_contrast.js`, `test_roll_template_columns.js` (the fixed label/value split of the chat cards), `test_roll20_css_restrictions.js` (the wiki's documented roll template CSS restrictions), `roll_template_probe.js` and `roll_template_columns_probe.js` (console snippets for Roll20 chat, not part of the gate), `css_probe.js` (console snippet for the sandbox: which rules Roll20 has loaded, and computed styles, in the page and its same-origin iframes, where the sandbox draws the sheet; not part of the gate), `roll20_base.js` (Roll20's base text size and font as read in the sandbox, for the measuring scripts) and `test_roll20_base.js`, `measure_card_columns.js` (headless Chrome column measurements, not part of the gate), `compare_roll_templates.js`, `test_indentation.js`, `test_summary_on_open.js`, `test_talent_tags.js`, `test_talent_types.js`, `test_usage_tracking.js`), `measure_open.js` (worker cost per sheet open), `measure_cybertech_columns.js`, `measure_tooltip_bubbles.js` (every help bubble's text shown whole and on the sheet, in headless Chrome; not part of the gate), `measure_effect_summaries.js` (every Gear Effect cell's summary fits its cell, in headless Chrome; not part of the gate), `find_orphans.js` (needs `acorn-walk` as well as `acorn`) and `dump_cdm.js`. The one-off two-sheet difftests (`difftest_talent_tags.js`, `difftest_spell_apply.js`) and the `cdm_pre_*.json` career snapshots moved to `Documentation/Archive/Check Scripts/` on 2026-12-21 |
| `Source/` | The rules documents of record (the rows below the Documentation entries, committed 2026-12-21: the two First Edition volumes, the Guide to the Arcane, the district and lifestyle chapters, and the District Quick Reference) and the three JSON files generated from earlier rules text. The JSON is what the tooling reads: `test_career_trees.py` and `test_ancestry_trees.py` in the gate, the spell catalog import and preview generator, and the ancestry updater. No script reads the Word or PDF files. The JSON stays until a migration regenerates it from the First Edition (Todo 58 and 59), and is archived in that commit |
| `Source/GoA_Talent_Trees.json` | The rules author's rewritten career talent trees (format 1.0.1, 2026-11-01; 26 careers). The input to the career migration; see *Career Talent Tree Migration* |
| `Claude/Claude.md` | This file. LF line endings |
| `Claude/ancestry_patch_instructions.md`, `Claude/career_patch_instructions.md` | Operational reference for the generic Ancestry Talent and Career updaters |
| `Claude/career_migration_logging_spec.md`, `Claude/career_usage_tracking_spec.md` | Change Log design for migrations, and the usage-tracker design |
| `Documentation/Todo list.md` | Open work, grouped by the rules chapter whose mechanics it implements (Volume I and II chapters, then Sheet-wide), with the open author questions at the top. Item numbers are permanent; finished items move to `Documentation/Archive/Todo Done.md`. Reorganised 2026-12-21. LF line endings |
| `Documentation/Sheet Workers.md` | AST and runtime analysis of every sheet worker (note the space in the name). Sections 5 and 6 catalogue functions and watchers by name, without line numbers; sections 1 to 4 and 7 are hand-written analysis. `test_sheet_workers_doc.js` checks names, counts and the watcher entries of **Called by**, which name watchers by their first event, never by W number (2026-12-24, Todo 109) |
| `Documentation/GoA Career Talent Rewrite Questions for the Rules Author.md` | Open questions to the rules author, accumulated across the migration |
| `Documentation/GoA_Author_Questions_Discord.md` | The questions to the author (Q1 to Q24 from 2026-12-19, Q25 to Q32 from 2026-12-21; the author's First Edition rulings and CS02 addendum v1.1 of 2026-12-21 answered Q9, Q19, Q25 and Q26). Open questions first (a table, then one Discord-ready message per group, by book and subject, each under 2,000 characters; the author answered Q27 to Q39 on 2026-12-26, and Q40, on the Alteri Ancestral Memory section, was asked the same day; Q41, on generic Alteri Masks, on 2026-12-27; Q42, on weapon gear and the +20% cap, and Q43, on the shared talent follow-up limit, on 2026-12-29), then the answered and withdrawn ones in the order they were settled, with Kameron's answers and the First Edition's. Regrouped 2026-12-26; Q44, on the Lifeline VitalBand's rarity, on 2026-12-31; Q45, on whether bows are two-handed, and Q46, on which melee and heavy weapons impale, on 2027-01-01; Q47, on whether shotgun slugs impale, on 2027-01-02; the next question is Q48. Answers feed the Todo list |
| `Documentation/GoA_Legacy_Presets.json` | The legacy equipment preset list sent to the author for Q33 (Todo 83): every sheet preset Volume II does not print (146), by tab, with its current stats, effect text, `source`, Volume II counterpart and match basis (on the Vehicles tab also the Volume II type's stats and the sentence naming the line), and the author's disposition and notes (null until he answers). Second edition 2026-12-26. The working copy is the Claude Sheet "GoA legacy equipment presets"; this file is its repository copy, written by `Apply Scripts/legacy_presets_to_json.py` from the Sheet downloaded as .xlsx. Added 2026-12-26 |
| `Documentation/Rules Validation/Volume I/` | One document per chapter (1 to 9) of the Volume I Characters and City core rules (the P09 export), compared with the sheet at `dc8b78c`, and `Revision 1.2 Changes.md` (2026-12-26), what Revision 1.2 changed from P09 with the sheet's state at `1dec0bf`: creation rules, Perks and Flaws, Ancestry and Career talent trees, Backgrounds, Skills and the Core Rules, with questions and a validation checklist per chapter. `README.md` indexes them. Added 2026-12-21; findings only, nothing built |
| `Documentation/Rules Validation/Volume II/` | One document per chapter (10 to 20) of the Volume II Field Reference, comparing the book with the sheet at `dc8b78c`: catalog differences, rules that bear on sheet code, questions for the author, and a validation checklist per chapter. `README.md` indexes them and lists the decisions needed before building. Added 2026-12-21; findings only, nothing built |
| `Documentation/Design Reuse Review.md` | Findings of the 2026-12-22 review for jobs the sheet does more than one way (tooltips, skill choice, gear preset functions, collapsibles, exclusive ticks, placeholders), each with the design to reuse, whether it looks deliberate, risk and size. Findings only; Kameron picks what becomes Todo items. The fixed findings (D1 to D3, D5 to D10) moved word for word to `Documentation/Archive/Design Reuse Review Fixed.md` on 2026-12-23; the review keeps the open ones, D4 and D11 |
| `Documentation/Migrations.md` | Every migration, retired-value map and legacy rule path kept for older characters (the stamps `initNewCharacterSkills` writes), with when each was added and the condition under which it can be deleted. Added 2026-12-26 at Kameron's request; kept current in every delivery (see *Documentation and Skills Check*). `Check Scripts/test_migrations_doc.js` is in the gate and fails when a `migrate*`, `adoptLegacy*`, `retired*KeyMap` or `RETIRED_*` declaration or a new-character stamp is missing from it, or when it names an identifier the sheet no longer has |
| `Documentation/Templates/` | `GoA_Gear_Section_Template.md` (gear-tab patterns) |
| `Documentation/frameworks/` | Fill-in templates for adding a background, career, flaw or perk entry (the race and talent templates described maps the sheet no longer has and were archived 2026-12-21) |
| `Documentation/Archive/` | Finished work kept for reference, moved here 2026-12-21; `README.md` there lists everything and where it used to live. `Todo Done.md` (finished Todo items by number, the Core Rules review, the Todo digest once in this file), `Career Migration/` (the per-career change notes, formerly `Documentation/Career Changes/`, with `affected_skill_changes.md` and `career_strain_clarifications.md`), `Spell Migration/` (the 2026-12 spell comparison reports and their answered author questions), `Saved Code/` (retired code: two API scripts, removed features, backgrounds and the nine dead roll templates; not loaded by anything), `Dead_Code_Removal_Plan.md`, `GoA_UI_Framework.md` (the 2026-08-17 UI snapshot the restructure rulings came from; not maintained), `lifestyle_tab_spec.md` (the April 2026 Lifestyle tab build spec), `main color theme.css` (the pre-variable palette notes) and `Retired Frameworks/` |
| `Source/Ghost-of-Arcadia-Volume-I-Characters-and-City-v1.2.docx` | First Edition core rules, Volume I (chapters 1 to 9), **Revision 1.2**: character creation, Perks and Flaws, ancestries, backgrounds, skills, careers and the core rules. Received 2026-12-26 and the Volume I base from that day (Kameron), replacing the P09 export of 2026-12-21, which was removed from `Source/` on 2026-12-29 (`142ab22`) and stays in git history. A DataMap entry changed to follow it cites `characters_and_city-u` `3.261226`. `Documentation/Rules Validation/Volume I/Revision 1.2 Changes.md` lists what it changed; the chapter documents there compare P09 with the sheet |
| `Source/Ghost-of-Arcadia-Volume-II-Field-Reference-Word-Compatible.docx` | First Edition core rules, Volume II (chapters 10 to 20): weapons, equipment, cyberware, entertainment, vehicles, combat, magic, slicing, medical care, downtime and lifestyles. `Documentation/Rules Validation/Volume II/` compares it with the sheet |
| `Source/Ghosts-Guide-to-the-Arcane.docx` | The spell reference (casting, schools, all 248 spells), the text `Source/GoA_Spells.json` was built from (3.261212) |
| `Source/Wards and Districts.pdf`, `Source/Lifestyles - Ghost of Arcadia.pdf` | The district chapter ("Chapter X: New Arcadia", printed pp. 788–879: the 36 districts in eight groups, transit, aerodromes, arcologies) and the earlier Lifestyles chapter (pp. 679–704) the Lifestyle tab was built from in April 2026. Neither prints per-district modifiers; those came from `District_Lifestyle_Matrix.html`, which is not in the repository (Q19) |
| `Source/GoA-New-Arcadia-District-Quick-Reference-v1.0.pdf`, `.csv` | The author's District Quick Reference (32 districts and four arcology residences: available tiers, rent and Event modifiers, exceptions), from the *Ghost Guide to New Arcadia* (21 November 2026). The controlling district data by the author's ruling of 2026-12-21 (Q19); the CSV is the machine-readable copy, and the source of every `districtDataMap` citation and note since 2026-12-25. Todo 99 |
| `GoA Core Rules 2026-07-01.pdf` | The pre-First-Edition core rulebook, superseded by the two volumes above. **Not in the repository** |

---

## Skills — load before the matching work

| Work | Skill |
|---|---|
| Sheet worker code, attrs, repeating sections, migrations | `roll20-sheet-workers` + `goa-game-data` |
| CSS or layout markup | `roll20-sheet-css` + `goa-game-data` |
| Roll or action buttons | `roll20-buttons` |
| Roll templates (chat cards): markup, rows, helpers, card CSS | `roll20-roll-templates` + `goa-game-data` |
| Any new UI element or worker pattern | `goa-house-designs` (the design to reuse) |
| User-visible text, `translation.json` | `roll20-i18n` |
| Testing and delivery | `roll20-sheet-testing` + `goa-verification` (`references/delivery-checklist.md` is the order) |
| GoA rules, DataMap schemas, Money Ledger, GoA-specific code notes and lessons | `goa-game-data` |
| Career, spell or ancestry migration; UI restructure | `goa-migrations` |

**Name them in the reply (ruled 2026-12-23).** Every delivery's reply has a `Skills loaded:` line: each row above that the work matches, and the skills loaded for it with the Skill tool. A matching row whose skill was not loaded is named, with the reason; reading a mirror file under `.claude/skills/` does not count as loading. Why: on 2026-12-23 six deliveries were testing and delivery work and `roll20-sheet-testing` was loaded for none of them, which nothing in the replies showed.

Open work and history: `Documentation/Todo list.md`.

### Always true, even if no skill loaded
- Reuse the sheet's existing design for anything it already does. See *Reuse Existing Designs* under Workflow Rules.
- One forbidden word in CSS or markup (`data:`, `eval`, `cookie`, `window`, `parent`, `this`, `behaviour`, `behavior`, `expression`, `moz-binding`) throws out the whole stylesheet.
- No underscores in an action button name after `act_`, and no `position` on its containers in a repeating row.
- `node --check` is not a test. Execute the worker.
- Renaming an attr or DataMap key that players may have filled needs a migration in the same change.

---

## Workflow Rules

### File Handling
- **GitHub is the file source.** Repository `Tetsemi/Ghost`, branch `Claude`. Get working files from a fresh clone or pull at the start of the session and note the commit hash. If a needed file cannot be read in this session, say so; never reconstruct it from search snippets.
- **Always read project files from the repository, never from the Project's synced copy (ruled 2026-12-19).** For any question about the Todo list, docs, scripts, CSS or skills mirror, clone or pull `Tetsemi/Ghost` branch `Claude` and read the file there, noting the commit hash. `project_search` and `project_read` return fragments, skip the HTML, and can lag the branch by weeks (the synced Todo list was last reconciled in October while the branch was at December).
- **The flow is one-way: from GitHub only.** Never commit, push or otherwise write to GitHub. Present changed files to Kameron for review; Kameron applies and commits them.
- **If Kameron has not yet applied an earlier delivery**, build on that delivery rather than on the branch, or later files will undo it. Ask when it is unclear which is newer.
- **Never re-fetch over working files mid-session.**
- **Use targeted edits** (`str_replace`), not large block replacements that reproduce whole file sections.
- **Diff against the starting commit before every delivery and attribute every changed line.** A four-line change should diff as four lines; anything else needs explaining first.
- **Keep `Documentation/Sheet Workers.md` in step with the worker.** Any change that adds, removes or renames a named top-level function, or adds or removes an `on()` call site, ships with the doc updated in the same delivery: a section 5 row per function, a W### row per watcher numbered 1..N, the summary counts, and the **Called by** cell of every function a new or changed watcher uses (a top-level watcher as `on <first event>`, a watcher inside a named function under that function's name; no W numbers). Run `node "Check Scripts/test_sheet_workers_doc.js" ghost_of_arcadia.html` before delivery (needs `acorn`; `--rows` prints draft rows for missing functions, `--called-by` the watcher entries a failing cell should hold). The doc carries no line numbers; do not add them. The commit body states whether the doc was updated, or that the gate failed on it and why. If the doc is already stale when the session starts, say so rather than silently carrying the failure.
- **Every delivery names an explicit sandbox test.** Details in the `roll20-sheet-testing` and `goa-verification` skills.
- **Every sheet delivery bumps the sheet's version (ruled 2026-12-29, Todo 169).** A change to `ghost_of_arcadia.html`, `ghost_of_arcadia.css` or `translation.json` sets `SHEET_BUILD` to the delivery's date and `SHEET_VERSION` to "3." and the same date as YY.MM.DD ("3.26.12.29"). Every character writes them on open (`sheet_version`, `sheet_build`) and shows them at the top of the sheet, and the migration report reads `sheet_build` to tell whether a character has been opened since a migration shipped. DataMap `source` stamps are not touched by it; they stay with the rules document each entry follows. `Check Scripts/test_sheet_version.js` is in the gate. Why: the stamp sat at 2026-12-13 through two weeks of deliveries, so a character opened that day and one opened two weeks later looked the same.

### Reuse Existing Designs (ruled 2026-12-22)

- **Before building any UI element or worker pattern, look it up in the `goa-house-designs` skill and search the sheet for one that already does the same job, and reuse it**: its markup, classes, CSS and worker functions. Examples: choosing one skill is the skill pick pattern (a category select and one skill select per category, as the ancestry skill picks do); help text is the themed skill-notes bubble; a skill list with duplicates is the Trained Skills strip; a value fixed at creation uses the skill pick lock. Extend the existing design (a new category, a new CSS selector) rather than writing a parallel one.
- **Never invent a new design or a shortcut version of an existing one** (one long dropdown instead of the category pair, a browser `title` instead of the bubble) because it is quicker to build. If nothing existing fits, or reusing it seems wrong, say so and ask Kameron before building. A design note in the commit body names the pattern reused.
- **Reuse means extending a good design, not copying its faults (ruled 2026-12-30).** Before adding to an existing screen, look at it with real values in every field and judge whether it can take the addition. If it shows loose text where its neighbours use boxes, items in one wrapping line, sizes that do not line up or space it does not fill, raise it and ask before adding more. A block on more than one kind of row or tab keeps the same items in the same order and place on each, and every UI delivery is checked by looking at a render beside its sibling rows. The `goa-house-designs` skill has the steps (*Adding to or changing an existing screen*). Why: the vehicle stat panel grew from two items to nine over items 68, 172 and 74 by copying its April layout, and Kameron's screenshot showed the two row kinds laid out differently, loose text and a row 20px short; every test had passed.
- Why: on 2026-12-22 the Mundane bonus Skill was first built as a single 90-skill dropdown and the Home District help as a browser tooltip, though the sheet already had the skill pick pair and the themed bubble; both were rebuilt.

### Documentation and Skills Check

- **Before packaging every delivery, search the docs and every skill the project loads, `goa-*` and `roll20-*`, for what
  the change made untrue or what it taught.** Search for the attrs, functions, DataMap fields, check scripts and rules
  touched, in `Claude/`, `Documentation/`, `README.md` and the skill files. Where to look first:
  - a rule, formula or ruling changed: `goa-game-data` (`references/data-schemas.md`) and `Documentation/Todo list.md`
  - a DataMap field added or removed: this file and `Documentation/frameworks/`
  - a Roll20 behaviour found or relied on (an event, a default, a render quirk, an i18n or test-harness rule): the
    matching `roll20-*` skill, written as a general rule with the GoA case as its example. Added 2026-12-23, when the
    whole-section event, the +Add defaults and the placeholder keys of items 105, 106, 110 and 111 reached no Roll20
    skill because the check named only the `goa-*` skills. A confirmed fact goes into the skill in the delivery that
    found it, even when a related decision is still open: recording it in a Todo item does not replace the skill
    update, and only the open decision waits (ruled 2026-12-23, when the CSS Wizardry findings on same-named fields
    and `:has()` went into item 121 but not into `roll20-sheet-css`).
  - a check script added, or what it asserts changed: `goa-verification` (`references/scripts-and-practices.md`)
  - a tab, feature or API script added or removed: `README.md`
  - a function or watcher added or removed: `Documentation/Sheet Workers.md`
  - a migration, retired-value map, legacy branch or new-character stamp added, removed or given a new role:
    `Documentation/Migrations.md` (ruled 2026-12-26), and the migration report: regenerate its data block with
    `Apply Scripts/gen_migration_report_data.js`, and give a migration that leaves a readable value a check in its `CHECKS`. A legacy branch is code an unstamped character takes; a
    migration that stays as an on-open refresh keeps its row, with the migration role marked
- **Keep `Documentation/Todo list.md` current in every delivery (ruled 2026-12-22).** Not only when a rule changes:
  - **Archive what passed.** When Kameron reports a sandbox pass for an item's work, that item moves, word for word with
    a closing note (date, commit, test), to `Documentation/Archive/Todo Done.md` under its number, in number order. The
    next delivery carries the move; if no delivery is coming, send the move on its own straight away. An item is not
    archived on a build alone, only on the pass.
  - **Record what was found.** A defect, follow-up or open question found during the work becomes a numbered item in the
    same delivery (the next free number, under its rules chapter or Sheet-wide), even when it is also noted in a review
    or the reply. A finding that lives only in the chat is lost when the session ends.
  - **Update what moved.** An item whose state changed (built and awaiting the sandbox, partly done, blocked, ruled)
    says so in its text, and the "next free number" note stays right.
  - Why: on 2026-12-22 item 76 stayed on the open list marked "awaiting sandbox test" after it passed, and five findings
    were recorded only in the Design Reuse Review or the chat until Kameron asked at the end of the session.
- **Confirm against the code before rewriting a doc.** When a doc and the code disagree, the doc is not automatically
  the stale one; if it may be a sheet bug, raise it instead of editing either.
- **Every delivery reports the result in a `Docs and skills:` line**, either naming what was updated or saying that the
  search found nothing, **and a `Todo:` line** naming the items archived, added or updated, or "no change". Repository docs ship with the delivery. Skills cannot be committed from here, so a skill that
  is now wrong ships as an update for Kameron to save (see *Delivery Format*).
- **The repository mirror of the skills stays in step with the live skills (ruled 2026-12-18).** `.claude/skills/` holds
  a copy of every skill the project loads. Whenever a skill is updated, the same delivery ships the changed files under
  `.claude/skills/<skill>/` for Kameron to commit, beside the skill update. The mirror is a copy: the live skill is
  the source, and a difference between them is a defect in the mirror.

### Confirm Roll20 Behaviour Against the Roll20 Wiki

- **Before building anything on a Roll20 mechanism, read its page on https://wiki.roll20.net and confirm the naming,
  the markup and the documented bugs.** Action buttons, roll buttons, `startRoll` and `finishRoll`, repeating sections,
  `computed::` values, and sheet worker events each have a page. Do this before the first build, not after a failed
  sandbox test: the Delivery 5 action-button naming and positioning faults are both on the Button page and cost four
  builds. Cite the page in the commit body when it decided a design choice. Ruled 2026-12-13. **Roll template CSS needs a live check:** headless Chrome cannot show what Roll20 does to a chat card (the `coc-1` card lost its variables in chat on 2026-12-18 while every offline test passed; cause found by sandbox experiment: an asterisk inside a CSS comment makes Roll20 drop the selector after it, so write no `*` in CSS comments), so every roll template delivery names the `Check Scripts/roll_template_probe.js` console test, and the Restrictions list of https://wiki.roll20.net/Building_Character_Sheets/Roll_Templates is enforced by `test_roll20_css_restrictions.js`.
- **If a wiki page cannot be fetched, ask Kameron for it** (he can attach it as a PDF) rather than building on forum posts. Ruled 2026-12-22, when the Roll Templates page refused the fetch.

### Delivery Format (ruled 2026-12-19)

- **The zip holds only the files that change in the repository**, at their repository paths: sheet files, tests, docs, and the skill mirror files under `.claude/skills/`. Nothing else goes in it: no commit message file, no sandbox test file, no `.skill` file.
- **Commit messages and the sandbox test go in the reply**, in code blocks, one message per logical change group. They are not downloadable files.
- **A changed skill is sent in the chat**: a change to `SKILL.md` alone as a skill proposal card, and any change to another file of the skill (a reference, a new skill with references) as its own `.skill` file of the whole folder (a separate file, so the save card appears). Its mirror files go in the zip. Never put a `.skill` file inside the zip.
- **Leave unchanged files out of the zip.** Compare against the working tree before packaging.
- **One zip per commit (ruled 2026-12-25).** A delivery with more than one commit message ships one zip per commit, numbered in the order to apply, each holding that commit's files as they stand after it (a file two commits change goes in both, at its state after each), and the reply puts each message under its zip's name. Why: a delivery of 2026-12-25 came as one zip with two messages and no way to tell which file belonged to which commit. `references/delivery-checklist.md` in the `goa-verification` skill has the steps.
- **The reply ends with three lines (the first ruled 2026-12-23):** `Skills loaded:` (the matching rows of the skills table and the skills loaded for them; see *Skills — load before the matching work*), `Docs and skills:` and `Todo:` (see *Documentation and Skills Check*).

### Debug Output (ruled 2026-12-28)

- **The worker's debug lines are part of the change.** Five flags at the top of the worker: `debug_on` is the master switch, and under it `debug_on_trace` (a function's `[name] Start` and the steps it reports), `debug_on_values` (what a function read, computed or wrote) and `debug_on_watcher` (the line a watcher prints on entry). `debug_on_perf` (the `[perf]` open timings) is independent of the master switch. All five are left on; Kameron switches them.
- **Every debug line goes through a helper** declared beside the flags (Todo 163, 2026-12-28), and nothing else reads a flag: `dbgWatch(events, eventInfo)` prints `[first event …] sourceAttribute`, `dbgStart(name)` prints `[name] Start`, `dbgTrace(name, note)` prints `[name] note`, `dbgValue(name, label, ...values)` prints `[name] label: values`, `dbgPerf(text)` prints `[perf] text`, and `dbgValuesOn()` guards a dump that costs work to build. No `console.log` outside them.
- **Warnings are not debug output**: a real fault (a missing i18n key, a stored key with no DataMap entry) is a `console.warn`, unguarded, so it prints with every flag off.
- **Where each line goes**: every watcher whose handler is written in place starts with `dbgWatch(<its events>, <its eventInfo parameter>)`, adding the parameter if the handler had none. A watcher that passes a named function, `on(events, recalcX)`, stays as it is, and `recalcX` starts with `dbgStart("recalcX")` (a one-line wrapper's inner function instead). Every function `initializeSheetOnOpen` calls starts with `dbgStart(<its own name>)`, apart from the pure helpers the test lists. Value lines keep the name in brackets the code already used, or the function's name when there was none.
- **A refactor keeps the debug output it replaces**: with the flags on, the same actions print the same lines. If a line is dropped or changed, the commit body says so.
- `Check Scripts/test_debug_output.js` is in the gate and holds all of this; `Apply Scripts/mut_debug_output.py` negative-tests it.
- Why: Todo 108 (2026-12-28) replaced 43 watchers. Their entry lines carried over only because the new watchers happened to copy them, and nothing said they had to; its new init printed nothing on open. Todo 163 then found 312 console lines under four flags used four ways, 83 silent watchers and 23 lines under no flag of their own.

### Commit Messages

- **Every delivery includes a commit message, unprompted.** Any change to
  `ghost_of_arcadia.html`, `ghost_of_arcadia.css`, `translation.json`, or the API
  scripts ships with its message in the same response as the files. Do not wait
  to be asked. If the session produced no file changes, there is no message.
- **One message per logical change group, not per file and not per session.** A
  change spanning DataMap + HTML + translation.json + CSS is one commit when it
  is one feature. Two unrelated fixes in one session are two messages even if
  they touch the same file.
- **Behavioural changes and cleanup stay separate.** Renames, dead-code removal,
  formatting, and orphan deletion go in their own commit from the change that
  alters what the sheet does. This keeps `git log -S '<identifier>'` able to date
  a construct precisely — which is the tool used to attribute defects, so
  polluting it costs real debugging time later.
- **Format:** imperative subject line under ~72 characters, blank line, then a
  body of wrapped prose. No bullet lists in the body. No trailing period on the
  subject.
- **The body explains why, not what.** The diff already shows what changed.
  State the defect or rules change that motivated it, and the reasoning that is
  not recoverable from reading the code.
- **The body must disclose, where applicable:**
  - which `source: {}` version/date was bumped and what document drove it
  - whether an attr migration or reconciler was shipped, and if not, the explicit
    reason it is safe to omit (see Attr Migration Pattern)
  - the evidence used to date a defect, when the commit corrects something older
    than the work that surfaced it
  - any layer deliberately left untouched, and why — silence reads as an
    oversight
- **Never claim a validator ran when it did not.** State which of
  `validate_presets.py` and the difftests were run and what they reported. If a
  script was not available in the session, say the gate is partial and name what
  is unverified. An unqualified message implies a full pre-delivery gate.
- **Claude does not commit or push.** Read-only git (clone, pull, diff, log) is
  fine. Messages are handed over with the files for Kameron to apply; do not
  write as though the commit has been made.

---

## Mandatory Formatting Rules

### Indentation
- **Tab-based only.** Never use spaces for indentation.
- This applies to HTML, CSS, JavaScript, and JSON alike.
- When editing existing code, match the surrounding tab depth exactly.
- **Enforced since 2026-12-18 (Todo 19).** `ghost_of_arcadia.html` and `ghost_of_arcadia.css` hold no space indentation, and every line sits one tab deeper than the bracket, tag, Handlebars block or CSS rule that contains it, the three `<rolltemplate>` bodies and the worker included. `Check Scripts/test_indentation.js` is in the gate and fails on either fault, so the rule no longer rests on care alone. Exempt, because it is text rather than indentation: the body of a block comment, an HTML comment, a template literal or a multi-line string. In CSS the `--custom-property` lines of the theme blocks sit one tab under their section comment, and a line that continues a selector or a value is allowed an extra tab. Comment-only lines are not measured for nesting. When a new line fails the test, fix its indentation; do not loosen the test. `.editorconfig` at the repository root sets tabs for the sheet files so an editor does it for you. The same test also fails on a stray control character or a backslash in the indentation (Todo 34). The five scripts in `API Scripts/` are tab-indented too (the four older ones were converted 2026-12-18, a formatting-only commit; `.editorconfig` covers them, `test_indentation.js` does not). The `Check Scripts/` and `Apply Scripts/` tooling is not loaded by Roll20 and keeps its own spaces.

### Alphabetical Ordering
- All sections within a file must be ordered alphabetically where applicable.
- All entries within each section must be ordered alphabetically by key.
- **`translation.json`** is strictly alphabetical by key — always insert new keys in the correct alphabetical position. Never append to the end.
- DataMap entries within each DataMap object must be alphabetical by key. Ancestry talent entries in `ancestryDataMap` are ordered **by tier, then by key within each tier**, and so are the CSS visibility selector lists, which are data. The talent rows a player sees (Career tab, Ancestry tab, Tracker) are lists on screen and follow the next rule but one, by shown name.
- CSS variables within a block should be alphabetical where feasible.
- **Lists on screen are sorted by their label, not their key (ruled 2026-12-23).** Anything a player reads as a list (a Skills tab section, a career or background skill list, a select's options, a column of rows) is ordered by the text shown, in English: "Science (Biology)" sorts under S, though its key `biology` sorts under B. Sort by the label's family first (the text before " ("), so a family's entries stay together, then by the full label. A family's catch-all goes last in that family: Magic (Universal) and Etiquette (Other). A placeholder (`value=""`) stays first, a disabled separator option (`value="sep"`, never empty) starts a new group, and a select whose default is not its first option marks it `selected`. Data (`DataMap` entries, `translation.json`, attr names) stays sorted by key. **Talent rows are lists on screen too:** the Career tab's rows of one career and tier, the Ancestry tab's rows of one ancestry and tier, and the Tracker's rows of one career or ancestry and cadence are sorted by the talent's shown name, ignoring case and punctuation. **A label change is a reorder.** Changing a translation value that a list shows (a rename done as a label change, a corrected name) moves its row, option or entry to its new place in every list that shows it, in the same change; "change the translation value only" (*Legacy Internal Names*) means keep the key, not keep the position. `Check Scripts/test_list_order.js` is in the gate and holds the rule for the Skills tab sections, the career and background skill columns, every select, the talent rows, the Perk and Flaw rows of each group and the Ancestry Feature rows of each ancestry; a career select's pickable "── Arcane ──" header starts a group like a disabled separator, and a leading "— Level —" placeholder stays first. **Some lists are ordered by meaning, not label (ruled by Kameron 2026-12-29, Todo 158), and the test holds each to its exact order:** by rank or size, every rarity select (Common, Permit Required, Restricted, Illegal; `test_rarity_order.js`), Contact level (Minor, Moderate, Major), Debt tier (None, Minor, Moderate, Major), the Lifestyle and safehouse tiers (Streets, Squatter, Low, Middle, High, Luxury, Protected Enclave) and sizes (Studio, Apartment, Residence, Compound), Damage Bonus (by value) and the grades within a preset select (Training Facility Basic, Standard, Advanced; the Bone Lacing grades), the families around them still sorted; by the tab order, the cyberware category; by meaning, the weapon firing modes (SS, SA, BF, FA), the weapon Setup rule (None first, then Bipod, Brace, Deploy, Tripod), the limb side (Left, Right, Both), the spell type (Uncontested, Targeted, Contested, Area (Uncontested), Area (Contested)) and the XP Ledger and Money Ledger types. A new list ordered by meaning goes in the test's `INTENDED` or `GRADED` table, with Kameron's ruling, in the same change. Why: the career and background lists were written in key order, so the Science skills sat under A, B, C and P (Kameron's Combat Medic screenshot, 2026-12-23); and on 2026-12-27 nine talents renamed as label changes (Todo 58) kept their old places, so We Carry One Another sat above Unshaken Presence, because the tier rule said "alphabetically" without saying by what and the label rule did not name talent rows.

**`afterAllSets` is ordered by dependency, not alphabetically.** New on-open calls go beside the related recalcs, with an inline comment stating why the function cannot self-heal without them. Do not sort it.

### Weapon Terminology — Handgun, not Pistol

- **The canonical term is Handgun.** The skill key is `firearms_handgun`,
  `firearms_handgun-u` resolves to "Handgun", and `weaponDataMap` /
  `weaponModDataMap` use `category: "handgun"`. Any standalone "Pistol" or
  "Pistols" naming the skill or the category, in a user-facing string, DataMap
  value, or `<option>` label, is a defect and must be replaced with "Handgun" /
  "Handguns". A product name is the exception (next point).
- **A product name may say Pistol (author, Q28; Kameron, 2026-12-26).** The
  name of a specific item, as the book prints it ("VexMod 'Hush' Tranq Pistol"),
  may keep Pistol; every reference to the skill or the weapon category says
  Handgun. So the rule above covers skill and category labels, select group
  separators, DataMap `category` values and rules text, not product names.
  Changing a product name back to the book's is a translation value change only:
  the DataMap key (`vexmod_hush_tranq_pistol`) and its name key stay.
- **"Machine Pistol" is a legitimate compound and must be preserved.** A machine
  pistol is a *subcategory* of handgun — a handgun capable of fully automatic
  fire, including stockless handgun-style submachine guns. The subcategory key
  is `machine`, and `machine-u` / `select_sep_machine_pistols-u` are correct as
  written. Never rewrite these to "Machine Handgun".
- **Detect with a negative lookbehind, never a bare substring match.** A plain
  search for "Pistol" flags the compounds and trains you to ignore the output:
  `(?<!machine )(?<!Machine )\b[Pp]istols?\b`
- **This applies when source documents disagree.** GoA rulebook text still uses
  "Pistol" in places (e.g. the Arcane Gunslinger prerequisites and Close Orbit).
  The sheet is authoritative on terminology; transcribe rules text faithfully in
  substance but normalise Pistol → Handgun wherever it names the skill or the
  category. Flag the divergence so the doc can be
  corrected, and do not "fix" the sheet to match the doc.

### Ancestry Terminology — Draevi, not Dravi

- **The canonical ancestry is Draevi.** DataMap key `draevi`, attrs such as
  `attr_ancestry_draevi_traits_open`, the CSS classes, and
  `"draevi-u": "Draevi"`. GoA Core Rules Chapter One (2026-07-01) says "Dravi".
- The sheet is authoritative; flag the divergence rather than changing the
  sheet. **Unlike Pistol → Handgun this is a proper noun**, so the author had to
  confirm it: **confirmed 2026-12-09** — Draevi throughout the manuscript and
  the sheet; the December 8 ancestry chapter already uses it.
- The eight ancestries are: alteri, draevi, feran, human, khadra, kitsu,
  lyranni, veyra.
- **Ancestry, not Racial or Race (Kameron, 2026-12-23, Todo 117).** Text a player
  reads says Ancestry. Keys and attr names keep their legacy names
  (`racial_traits_skill_summary-u`, `showracials`), per *Legacy Internal Names*.
  `Check Scripts/test_terminology.js` fails on Racial or Race in a translation
  value or in the HTML's text.

### Rest Terminology — Full Rest, not Long Rest

- **The sheet has four rests: Brief Catch, Short Rest, Extended Rest and Full Rest.** There is no Long Rest. Ruled 2026-12-15: where the author's rules text says "long rest" (Gravesinger Persistent Servant, Sigilbound Guardian's Mark, the Delay Death spell), the sheet writes **Full Rest**, and the Source JSON is left as written. Flag any new "long rest" met in rules text to the author.

- **Full Rest is the book's Full Night's Rest (ruled 2026-12-21, Todo 85).** The First Edition calls the overnight rest a Full Night's Rest; the sheet keeps the shorter label and says so in the help bubble on the Tracker's Rest heading (`full_rest_title-u`; a button tooltip until 2026-12-22).

### Skill Terminology — Arcanotech, not Archanotech

- **The skill is Arcanotech** (key `arcanotech`, `"arcanotech-u"`). The First Edition volumes and the Guide to the Arcane print "Archanotech" 73 times; that is the misspelling (author question Q34 lists the pages). Write Arcanotech when transcribing rules text, as with Handgun for Pistol. `Check Scripts/test_terminology.js` is in the gate and fails on any "Archanotech" in the sheet files. Ruled 2026-12-21.

### Game Master Terminology — Guide, not GM

- **The game master is the Guide** (Kameron, 2026-12-27, Todo 146), as Volume I Revision 1.2 writes it. Text a player reads says Guide ("at the Guide's discretion", "Guide-determined"); write Guide when transcribing rules text that says GM. The API scripts keep Roll20's own "GM" (its role, as in "GM only"), which is not sheet text. `Check Scripts/test_terminology.js` fails on GM in a translation value or the HTML's text.

### Legacy Internal Names Behind Current Labels

The sheet routinely carries a legacy identifier under a renamed label, and this
is the house pattern rather than an exception: `investigatorinfo-u` renders
"Ghost Info", `investigatorskills-u` renders "Skills", the HP maximum is
`pulphp_max`, and the whole roll-template family is still `coc-`.

**When a tab or section is renamed, change the translation value only.** (A renamed item in a list still moves to its new alphabetical place; see *Alphabetical Ordering*.) The
`act_*` button name, the `attr_selected_tab` stored value, the
`.sheet-<tab>` class and its CSS rules all stay. Renaming them strands every
character whose `selected_tab` holds the old string on a blank bottom section —
no CSS rule matches, no `change:` fires, and nothing writes the attr back (see
*Roll20 Render Behaviour*). Reference: Inventory → **Possessions**, 2026-08-18,
which changed one value in `translation.json` and nothing else.

Where a retired *tab* value must genuinely disappear (a merge, not a rename),
keep the old value working with an **alias CSS rule** pointing at the merged
div rather than shipping a reconciler. It is cheaper, permanent, and cannot
fail silently.

---

## DataMaps — Source of Truth

DataMaps are the **single source of truth** for all game data. Do not hard-code values in HTML or sheet workers that should come from a DataMap. All gear presets, talents, skills, weapons, armor, etc. are driven by DataMaps.

### Complete List of DataMaps (in `ghost_of_arcadia.html`)

Fifty-two `const …DataMap` declarations, listed in the order the sheet declares them. Nine cyberware maps (`cosmeticwareDataMap` through `cyberlimbModDataMap`, between `vehicleModsDataMap` and `districtDataMap`) were missing from this list until the 2026-10-15 completeness check. The maps are not alphabetical — the alphabetical rule applies to the entries *within* each map.

```
skillDataMap
conditionsDataMap
majorWoundDataMap      (Major Wound Severity bands, recovery tracks and Crippled conditions, Volume II §18.7 and §18.8, Todo 70; added 2026-12-30; `crippled_rolls`, the rolls each condition penalises, Todo 184)
perkDataMap
flawDataMap
ancestryDataMap        (contains nested per-ancestry `racials` and `talents` objects — the former ancestryTalentDataMap is merged in)
backgroundDataMap
careerDataMap
weaponSetupDataMap     (setup and bracing rules that weaponDataMap.setup names, Todo 7; added 2026-12-29)
weaponDataMap
ammoDataMap
explosivesDataMap
detonatorDataMap
weaponModDataMap
weaponFeedDataMap      (feed options, which take no mod slot: the Extended Magazine, Volume II Chapter 10, Todo 56; added 2027-01-02)
armorDataMap
clothingDataMap
disguiseGearDataMap    (merged into bypassToolsDataMap and professionalToolsDataMap 2027-01-01, Todo 57; retired entries kept while owners' rows move)
bypassToolsDataMap     (Security & Infiltration since 2027-01-01, Todo 57)
commsDataMap           (merged into surveillanceDataMap 2027-01-01, Todo 57; retired entries kept while owners' rows move)
omniDevicesDataMap
omnidecksDataMap
surveillanceDataMap    (Communications, Surveillance & Sensors since 2027-01-01, Todo 57)
professionalToolsDataMap (Professional & Technical Tools, Volume II Chapter 11, Todo 57; added 2027-01-01)
arcaneSuppliesDataMap
medtechDataMap
strainCompoundsDataMap
pharmaceuticalsDataMap
utilityGearDataMap
survivalGearDataMap
dronesDataMap
botsDataMap
entertainmentDataMap
vehiclesDataMap
vehicleWeaponsDataMap
vehicleModsDataMap
vehicleImpactDataMap   (Ram and Crash damage, Volume II Chapter 15, Todo 68; added 2026-12-29)
vehicleConditionDataMap (Condition tiers, System Damage table and Unmaintained, Volume II Chapters 14 and 15, Todo 74; added 2026-12-30)
cosmeticwareDataMap
neuralwareDataMap
cyberOpticsDataMap
cyberOpticsModDataMap
cyberAudioDataMap
cyberAudioModDataMap
internalCyberDataMap
cyberPrereqDataMap     (what a Neuralware or Internal entry's prerequisites name: section, preset keys, label; Todo 189, added 2027-01-01)
cyberlimbDataMap
cyberlimbModDataMap
districtDataMap
lifestyleFeatureDataMap
lifestyleTierDataMap
debtTierDataMap        (declared beside the Money Ledger worker, after recalcMoneyLedger; Debt tiers, added 2026-12-09)
```

### DataMap Entry Structure

Every DataMap entry must include a `source: {}` object. When adding or editing an entry, **always validate** that the `source` is current and accurate.

```javascript
skill_name: {
	label:  "skill_name-u",
	base:   20,
	skill:  "skill_name_skill_mdr",
	bonus:  "skill_name_mdr",
	group:  [ "group_a", "group_b" ],
	notes:  "skill_name_desc-u",
	source: { doc: "welcome_to_new_arcadia-u", version: "2.260315", date: "2026-03-15", section: "skills-u" }
},
```

A gear entry a rules update changed carries `revisions` (what it held before, oldest first), and one the rules dropped stays as it was with `retired: true`, disabled in its picker; owners get one Change Log line per revision on open; one the rules moved to another section is retired with `moved_to`, and its owners' rows move on open; one the book does not print and the author has not ruled on (Q33) carries `legacy: true` and stays pickable in its own group at the end of the picker (ruled by Kameron 2027-01-01; the rest 2026-12-30 and 2026-12-31, Todo 57; `Documentation/Templates/GoA_Gear_Section_Template.md` Step 1). The nine cyberware maps use the same fields, logged under Cyberware by the Cybertech init functions, and `moveCyberRow` moves a row between Neuralware and Internal (Todo 62, 2026-12-31). A CortexNode carries `omnideck: { stability, programs, mods }`. A Neuralware or Internal entry whose prerequisites must stay installed carries `prerequisites` (names in `cyberPrereqDataMap`) beside its `prerequisites_key` text, and its row's Prerequisites cell turns red and names what is missing (Todo 189, 2027-01-01). An Internal entry that is Protective Cyberware carries `protective: true`, and one that adds Physical Soak carries `soak_physical` (Todo 188, 2027-01-01). One a higher level replaces carries `replaces: { group, tier }`, and only the best installed row of a group counts (Todo 197, 2027-01-01).

A `weaponDataMap` entry carries `impaling` (which Critical Hit rule it uses; a pick sets the Impale box from it), and its `revisions` reach an owned row on open through `weaponRevisionWriters`, one writer per changed field, since a weapon row is never re-applied whole; the book's value replaces a typed one (ruled by Kameron 2027-01-01, Todo 56). A machine gun's `damage` is its one base copy, not the book's final BF or FA total. `damage_versus: { damage, label_key }` is a second damage against one kind of target and `card_note_key` a rule the player needs at the roll, both printed on the chat card by `weaponCardExtra`; `mr: null` means no Malfunction Range (2027-01-02). `full_load` is the price of a complete load for a weapon that takes only its own ammunition or a P-CELL; conventional ammunition is priced per weapon class in `ammoDataMap` (`cost_full_load`), and a class it leaves out cannot load it. What a weapon can be fitted with comes from its own `mod_slots` and the limits on the mod or feed option (`weaponPartFits`), never from CSS; `weaponFittedParts` links each stored value to its entry.

A gear entry with an Effect cell carries `effect_short_key` beside `effect_key`: a one-sentence summary for the cell, the full text staying in the bubble (Kameron, 2027-01-01, Todo 193; the cyberware maps use the same field).

A skill that only one feature trains carries `pickable: false`, and the skill picks and the Mundane bonus leave it out (Language (Linguist), trained by the Linguist Perk; Todo 129).

For ancestry talent entries (nested under `ancestryDataMap[race].talents`):

```javascript
talent_key: {
	tier: 1,
	cost: 10,
	capstone: false,
	name_key: "talent_group_talent_key-u",
	rule_text_key: "talent_group_talent_key_rules-u",
	type: { economy: "action", tag: "snake_case_tag" },
	strain: "1",
	usage_limit: "scene",
	affected_skill: [ "skill_a" ],
	prerequisite: [ "other_talent_key" ]
},
```

Nested talent/racial entries carry no `source: {}` of their own — the parent ancestry entry's top-level `source` covers everything nested inside it.

Each ancestry entry also holds `paths`, its five talent paths in book order (Todo 101): `{ key, name_key, talents: [ tier1, tier2, tier3, tier4 ] }`. The Ancestry tab's Group by Path view and each talent row's `sheet-path-<N>` class follow it (`goa-game-data`, `data-schemas.md`).

### `source: {}` Validation Checklist

When any entry is added or modified, check:
1. Does the `doc` key reference the correct rulebook translation key?
2. Is `version` the current document version (format: `"X.YYMMDD"`)?
3. Is `date` the correct ISO date string (`"YYYY-MM-DD"`)?
4. Is `section` the correct section translation key?
5. If data came from a **new rules update** (e.g., `Weapons_2026-03-27.docx`), update the version and date accordingly.
6. If the edit was to a **nested object** (`talents`, `racials`), the check applies to the **parent entry's** `source` — see the nested-edit rule under DataMap Integrity.

### DataMap `skill` field

When a DataMap entry references a skill (e.g. `vehiclesDataMap`), the `skill` field must hold the **exact key from `skillDataMap`** — e.g. `"drive_auto"`, `"pilot_aircraft"`. The apply function then looks up `skillDataMap[data.skill].bonus` for the sheet attribute name and `skillDataMap[data.skill].label` for the display name. Never store the sheet attribute name (e.g. `"drive_auto_mdr"`) directly in the DataMap `skill` field — that bypasses the skillDataMap and introduces a mapping layer that doesn't need to exist.

## Lessons Learned — Do Not Repeat These Mistakes

### Formatting
- **Never use spaces for indentation.** The project uses tabs exclusively.
- **Never append to the end of `translation.json`.** All keys must be inserted in their correct alphabetical position.
- **Never append DataMap entries at the bottom of a DataMap.** Alphabetical order is required within each DataMap section.

### DataMap Integrity
- **Always check `source: {}` when editing a DataMap entry.** If the rules text changed in a newer document version, the `version` and `date` fields must be updated too.
- **Nested DataMap edits bump the parent entry's `source`.** Entries with nested objects (`ancestryDataMap[race].talents`, `.racials`, `careerDataMap[career].talents`) carry their `source: {}` at the top level of the parent entry, not per nested item. The absence of a `source` field at the layer being edited is not an exemption. When the change comes as a direct ruling from the rules author rather than a document, use the ruling date (`X.YYMMDD` with the major version unchanged).
- **DataMaps are the source of truth.** Do not patch values directly into HTML option lists, roll formulas, or sheet worker logic without updating the DataMap first.
- **Ancestry talent tags** must use snake_case (e.g. `"observation"`, not `"Observation"`). Normalization of legacy entries is part of the tracked type/tag audit; do not add new mis-cased tags.
- **DataMap `skill` field must hold the skillDataMap key**, not the sheet attribute name.

### General
- **Suspect the change you just made, but verify before blaming it.** Three separate defects in the 2026-08-01 session were assumed to originate in recent Combat commits and none did. Recent work draws attention to an area; the inspection then surfaces older issues. Use `git log -S '<identifier>'` to date a construct before attributing it.
- **Check `Documentation/Todo list.md` before starting any new section.**
- **Cross-reference PDFs and .docx updates** before writing any new DataMap data. `source: {}` must reflect the actual document used.
- **The sheet width is fixed at 840px** (`--cs_sheet_width`).
- **CRLF line endings.** `ghost_of_arcadia.html`, `ghost_of_arcadia.css`, and `translation.json` use `\r\n`; `Claude/Claude.md` and `Documentation/Todo list.md` use LF. For multi-line targeted edits, use Python byte-level replacement with an `assert count == 1` uniqueness check per replacement.

