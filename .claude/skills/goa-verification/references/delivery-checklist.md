# Delivery checklist

The full procedure for one GoA delivery, in order. Claude.md holds the rulings behind each step; this is the order to do them in.

## 1. Start from the branch
```bash
cd <repo> && git fetch -q && git checkout -- . && git clean -fdq "Check Scripts" && git merge -q --ff-only origin/Claude && git log --oneline -1
```
Note the commit hash. If Kameron has not committed an earlier delivery yet, build on that delivery instead, or the new files will undo it; ask if it is unclear which is newer. Never re-fetch over working files in the middle of a delivery.

## 2. Load the skills
The table in Claude.md, every row that matches the work: the Roll20 skills as well as the GoA ones (CSS, buttons, roll templates, i18n, testing). Load each with the Skill tool; reading its mirror file under `.claude/skills/` is not loading it. Every delivery is testing and delivery work, so `roll20-sheet-testing` and `goa-verification` are loaded every time. Before building any UI element or worker pattern, look it up in `goa-house-designs`. Note the rows and the skills loaded: they go in the reply's `Skills loaded:` line (step 10).

## 3. Baseline
- Run the gate on the unmodified checkout. If anything fails before you start, say so rather than carrying it.
- Keep the old sheet files for negative tests: `mkdir -p /tmp/oldd && git show HEAD:ghost_of_arcadia.html > /tmp/oldd/ghost_of_arcadia.html` (and the CSS and translations as needed).

## 4. Build and test
- Targeted edits only. CRLF files: Python byte-level replacement with an `assert count == 1` per replacement.
- Every sheet change gets a new or updated gate test, run against `/tmp/oldd` to confirm it fails there and names the expected check.
- Adding, removing or renaming a named top-level function or an `on()` call site: update `Documentation/Sheet Workers.md` (section 5 rows, W### rows numbered 1..N, the summary counts, and the Called by cells of the functions a new or changed watcher uses: `on <first event>` for a top-level watcher, the registrar's name otherwise, never a W number) and run `node "Check Scripts/test_sheet_workers_doc.js" ghost_of_arcadia.html`.
- A new or changed check script gets its row in `scripts-and-practices.md`.
- A change to anything the player sees (markup, CSS, a written display value): follow *Adding to or changing an existing screen* in the `goa-house-designs` skill. Render the changed area headless beside its sibling rows, every row kind, with real and longest values, look at the image, and name a sandbox step that looks at the layout (Kameron, 2026-12-30).
- Any change to `ghost_of_arcadia.html`, `ghost_of_arcadia.css` or `translation.json`: set `SHEET_BUILD` to the delivery's date and `SHEET_VERSION` to "3." and the same date as YY.MM.DD (Kameron, 2026-12-29, Todo 169). DataMap `source` stamps are not touched by it. `test_sheet_version.js` fails when the sheet files changed and the build did not.

## 5. Gate
```bash
NODE_PATH=<node_modules with acorn and acorn-walk> bash gate.sh
```
It must print `GATE_FAIL=0`. In the Claude sandbox: `npm install --prefix /tmp/nm acorn acorn-walk` once, then `NODE_PATH=/tmp/nm/node_modules`.

## 6. Mutant sets
After any change to worker or markup, run all 29 from the repository root:
```bash
for m in "Apply Scripts"/mut_*.py; do
	case "$(basename "$m")" in
		mut_second_damage.py|mut_spell_strain.py) args="ghost_of_arcadia.html translation.json" ;;
		mut_spell_range_cell.py|mut_spell_roll_note.py|mut_spell_pick_refund.py|mut_input_validity.py) args="." ;;
		*) args="" ;;
	esac
	python3 "$m" $args > /tmp/mut.txt 2>&1; rc=$?
	echo "$(basename "$m"): exit $rc, $(grep -ciE "^ *caught" /tmp/mut.txt) caught, $(grep -c "MISSED" /tmp/mut.txt) missed"
	grep -A3 "MISSED" /tmp/mut.txt || true
done
```
Every set must show exit 0 and 0 missed. Some sets print a total line and some print only one line per mutant, so read the counts, not the last line.
A set that stops catching because the sheet legitimately changed gets its mutant updated in the same delivery, and the commit says so. `Apply Scripts/README.md` lists each set's arguments and count.

## 7. Docs and skills check
Search `Claude/`, `Documentation/`, `README.md` and the skills for every attr, function, DataMap field, check script and rule the change touched (Claude.md, *Documentation and Skills Check*). Confirm against the code before rewriting a doc.
- **The `roll20-*` skills too, not only the `goa-*` ones.** Anything the work found or relied on about Roll20 itself (an event, a default, a render quirk, an i18n or harness rule) goes into the matching Roll20 skill as a general rule, with the GoA case as its example. The `Docs and skills:` line names the skills searched.

## 7a. Todo list (every delivery)
- **Archive** each item whose work Kameron has reported as passing in the sandbox: move it word for word, with a closing note (date, commit, test), to `Documentation/Archive/Todo Done.md` under its number, in number order. Never on a build alone. If the pass came after the last delivery of a session, send the move on its own.
- **Add** each defect, follow-up or open question found during this work as a numbered item (the next free number, under its chapter or Sheet-wide), even if it is also in a review or the reply.
- **Update** any item whose state changed, and the "next free number" note.

## 8. Skills
- Check that the live skill and its mirror agree first: `diff -r <live skills folder>/<skill> .claude/skills/<skill>`. A difference is a defect in the mirror; raise it.
- Make the change in the mirror, `.claude/skills/<skill>/`.
- **SKILL.md changed alone:** propose it through the skill review card (up to three skills per proposal).
- **Any other file of the skill new, changed or removed:** copy the live skill folder to a scratch folder, copy the changed mirror files in, and zip the folder as `<skill>.skill`. Send it on its own, never inside the delivery zip.
- The mirror files go in the delivery zip either way.

## 9. Package
- `git status --porcelain` and `git diff --stat` against the starting commit. Attribute every changed line; a four-line change diffs as four lines.
- The zip holds only changed files, at their repository paths: sheet files, tests, docs, mirror files. No commit message file, no sandbox test file, no `.skill` file.
- **More than one commit message means more than one zip** (ruled by Kameron 2026-12-25, after one zip came with two messages and nothing said which file went where): one zip per commit, numbered in the order to apply (`goa-commit-1-<what>.zip`, `goa-commit-2-<what>.zip`), each holding that commit's files as they stand after it. A file two commits change goes in both zips, at its state after each. Build each stage on its own from the starting commit and run the gate on it, then check that the starting commit plus every zip in order equals the final tree. The reply puts each commit message under the name of its zip.
- **Send it.** The zip and every `.skill` file go to Kameron as files in the chat. Mentioning them is not sending them.

## 10. The reply
- What changed and why, briefly.
- Commit messages in code blocks: one per logical change group, behaviour separate from cleanup. Imperative subject under about 72 characters, a prose body (no bullets) that explains why and discloses any `source: {}` bump, any migration shipped or omitted with the reason, and which validators ran with their results.
- The sandbox test: specific labels and items, the expected result, and the reverse (`sandbox-tests.md`). A card change names the console probe. A CSS change that fails only in Roll20 gets a reload, and a check of the loaded rules, before debugging.
- `Skills loaded:` the rows of the Claude.md skills table that the work matched, and the skills loaded for them (step 2). A matching row whose skill was not loaded is named, with the reason. Ruled 2026-12-23.
- `Docs and skills:` naming what was updated, or that the search found nothing, and the skills searched.
- `Todo:` naming the items archived, added or updated, or "no change".
- Where Kameron asked for one change at a time, stop and wait for his result before the next.

## 11. Before the reply goes out (ruled by Kameron 2026-12-27)
Check the handover both ways, after the reply is written and before it is sent:
- **Every file the reply names has been sent in this turn.** Each zip and `.skill` file named in the reply appears in a send-files result of this turn, not only in the packaging step. A file built and named but never sent counts as not delivered.
- **Every zip sent has its commit message in the reply.** Pair each zip with the message under its name; a zip with no message, or a message with no zip, is not finished.
- **The three closing lines are there:** `Skills loaded:`, `Docs and skills:` and `Todo:`.

Why: on 2026-12-27 commit 39's zip went out without its message, and commits 44 and 45 were described in full with their messages while neither zip was sent. Both slips came at the last step of a long session of small deliveries, after every check of the work itself had passed.
