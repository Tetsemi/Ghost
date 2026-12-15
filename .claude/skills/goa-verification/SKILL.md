---
name: goa-verification
description: Use when testing, validating or preparing a delivery for the Ghost of Arcadia Roll20 sheet (Tetsemi/Ghost), including gate.sh, Check Scripts and sandbox tests.
---
# goa-verification

Run `./gate.sh` on the unmodified checkout first, then again on the changed files. State in the commit message what ran and what did not.

- `references/scripts-and-practices.md`: every check script, when to run it, and the project's verification lessons. Search it for the area being changed.
- `references/sandbox-tests.md`: GoA rules for writing the manual Roll20 test. Read before writing test steps.
