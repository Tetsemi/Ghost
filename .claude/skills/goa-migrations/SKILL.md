---
name: "goa-migrations"
description: Use when working on the Ghost of Arcadia career talent, spell catalog or Ancestry 3.0 migrations, or the ruled UI restructure.
---

# goa-migrations

Read the matching section of `references/migrations.md` before planning or editing. Status lines are dated; confirm against the current branch before relying on them.

Every migration, retired-value map, legacy branch and new-character stamp is listed in the repository's `Documentation/Migrations.md` with the condition under which it can be deleted. A delivery that adds, removes or changes the role of one updates its row in the same delivery; `Check Scripts/test_migrations_doc.js` in the gate fails when one is missing (ruled 2026-12-26). A rules change that applies only to new characters gets a stamp in `initNewCharacterSkills` and a row there.

The GM checks those conditions with `!migrationreport` (`API Scripts/migrationReport.js`, Todo 140). In the same delivery, regenerate its data block with `node "Apply Scripts/gen_migration_report_data.js" ghost_of_arcadia.html "API Scripts/migrationReport.js"` (stamps and retired maps are read from the sheet), and give a migration that leaves a value the report can read a check in its list; `test_migration_report.js` fails when the block is out of date or a stamp has no label.