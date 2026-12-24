---
name: "goa-verification"
description: Use when testing, validating or preparing a delivery for the Ghost of Arcadia Roll20 sheet (Tetsemi/Ghost), including gate.sh, Check Scripts and sandbox tests.
---
# goa-verification

Run `bash gate.sh` (the file is committed without the execute bit) on the unmodified checkout first, then again on the changed files. State in the commit message what ran and what did not.

- `references/delivery-checklist.md`: the whole delivery in order, from syncing the branch to the reply: gate, mutant loop with each set's arguments, skill packaging, zip contents, commit messages. Follow it for every delivery.
- `references/scripts-and-practices.md`: every check script, when to run it, and the project's verification lessons. Search it for the area being changed.
Before starting, load every skill whose row in the Claude.md skills table matches the work, and name them in the reply's `Skills loaded:` line (a matching row not loaded is named, with the reason; reading a mirror file is not loading). Before packaging, do the Documentation and Skills Check from the project's `Claude/Claude.md`: search the docs and every skill the project loads (`goa-*` and `roll20-*`) for what the change made untrue or taught, and report it in a `Docs and skills:` line that names the skills searched. Keep the Todo list current in every delivery (archive items whose sandbox passed, add what was found, update what moved) and report it in a `Todo:` line. A new or changed check script gets its row in `scripts-and-practices.md`.

- `references/sandbox-tests.md`: GoA rules for writing the manual Roll20 test. Read before writing test steps.
