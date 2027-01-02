---
name: "roll20-sheet-workers"
description: "Use when writing or debugging Roll20 character sheet workers, including change events, getAttrs/setAttrs, repeating sections, sheet:opened init, or attribute renames."
---

# Roll20 sheet workers

`references/patterns.md` has each rule below in full: why it holds, the check that finds the fault, and the test that proves the fix. Read the section for the rule in play.

## State and init
- A computed attr written only by a `change:` handler is stale for existing characters. Also recompute it on `sheet:opened`. Test: open a character that has the data and touch nothing.
- Put on-open work in explicit calls from the `sheet:opened` handler. A `sheet:opened` handler registered during that dispatch never fires.
- Init must not overwrite player-owned values (current HP, typed fields). Restore computed and mirror attrs only; seed player-owned attrs only when empty.
- Rows added mid-session never pass through init. Seed on both the init path and the path that populates the row.
- Roll20 does not commit the default `value` of a hidden input. Write initial values explicitly.
- When two scopes hold the same data (static row and repeating row), compare what each init recomputes.

## Events
- Before adding `on("change:x")`, grep for that event. Fold into the existing handler; two handlers cannot see each other's writes.
- Identify the trigger from `eventInfo.sourceAttribute` and `eventInfo.newValue`, never by comparing stored values. Guard every `.match(...)[1]`.
- `change:` watchers may not see committed values. Aggregate or recompute in the `setAttrs` callback. Do not do the same work in both a watcher and a callback.
- A new row does not reliably fire `change:` for its attrs, and `getSectionIDs` may not list it yet. Prefer CSS-driven default display state.
- Text inputs, number inputs and textareas commit their value, and fire `change:`, only when they lose focus (CSS Wizardry wiki page). A test or sandbox step that types and rolls without leaving the field sees the old value.
- An autocalc field (`disabled`, with a formula as its value) returns the formula to `getAttrs`, and a worker cannot set it. Use a `readonly` field for a value the worker writes.
- A watcher on a checkbox the worker also writes must act only when `eventInfo.sourceType === "player"`: the sandbox logged the checkbox's `change:` after a `{ silent: true }` write of it (GoA Todo 69, 2026-12-31, the Strain Doses pips). A guard that only skips `"sheetworker"` let those events through.
- To refuse a checkbox tick until a condition holds, check the condition in the box's own `change:` event and write it back to "0". A CSS lock driven by a worker-written flag can be a step behind: the click that blurs a just-typed input lands before the worker has written the flag.
- **A field whose value is a reference (`@{firearms_rifle_mdr}`) fires `change:` when the referenced attribute changes, not only when the field does.** A watcher that resets a row on a new choice must check that the choice is new: compare it with what the row already holds. GoA case (Todo 198, 2027-01-01, sandbox log): raising a skill on the Skills tab ran the skill select's watcher on every weapon row using it and emptied them all.
- `change:repeating_<section>`, with no attr, fires for every attr of the section, the worker's own writes included. Use it for a refresh that writes outside the section; a recalc that writes into the section goes on a list of fields. +Add fires nothing, so anything computed from a new row's defaults appears at its first edit: hang it on every field the player might touch first, and read an unset select as its default.

## Repeating sections
- `getSectionIDs` is creation order. For running totals use `_reporder_repeating_<section>` and append unlisted IDs.
- To change the order rows show in, call `setSectionOrder("<section>", ids)` (no `repeating_` prefix, ids lowercased, the whole order). It is not on the wiki; confirmed in the sandbox 2027-01-01. Guard it with `typeof setSectionOrder === "function"`.
- Attribute names are lowercase.
- A new section that parallels an old one needs every watcher and aggregate for the old one audited.
- Parameterise parallel functions by section; do not copy them.
- A row value made from a sheet-wide value and the row's own (one cap over both) is written per row, and a row nothing has computed holds only its hidden default. Store the row's difference from the sheet-wide value, so a row with nothing of its own is exactly the default 0, add both in the roll, and refresh every row from the function that writes the sheet-wide value.

## Writes
- Generate the set of attrs a preset owns from one map, and use it for apply, deselect and reset. Each entry needs its own zero value (`"0"` inside dice math, `" "` for a display span).
- Deselecting must clear derived bonuses, including hidden ones, then recalc.
- When one attr encodes several rules, list every writer first and make all of them call one composing function.
- When an attr's rule changes, change every writer, the on-open init included, and assert them all in a test.
- Keep dice expressions and display strings in separate attrs.

## Renames and migrations
- Renaming an attr or DataMap key that players may have filled needs an idempotent migration in the same change, called on open. Omitting one is a decision to state.
- Moving an `<option>` between selects moves its stored value between attrs.
- Roll20 does not write back a select value that matches no option, so an on-open reconciler can repair it until the player touches that select. Example: renaming option `subsonic` to `subsonic_rounds` needs a map from old to new, applied on open.
- To retire a repeating section, keep its `<fieldset>` in the page, hidden, with a hidden input for every field the migration reads, until every character has been opened; then delete both. `getSectionIDs`, `getAttrs` and `removeRepeatingRow` all work on a hidden section. GoA case (Todo 57, confirmed in the sandbox 2027-01-01): the Disguise and Communications rows moved out of hidden fieldsets with every field.
- A migration that writes a row another on-open function should then pick up must handle that row itself: the other function's `getSectionIDs` can be answered before the write, so the row waits until the next open, unseen if its section is hidden. Same case: an old fixed row is sent straight to its final section.
- A retired value of a CSS tab controller leaves a blank tab. Keep an alias CSS rule or ship a reconciler.

## Code shape
- The worker is one top-level scope. A `const` used above its declaration throws and takes down every watcher. `node --check` will not catch it; execute the worker.
- Drive behavior from data fields, not from handler shape or a key matching a regex.
- Replace long positional argument lists with one generated object.
- Never reach `getAttrs`, `setAttrs` or `getSectionIDs` from a `setTimeout`, `setInterval` or Promise callback. The worker loses the active character there ("Trying to do getAttrs when no character is active in sandbox", Roll20 forums; the wiki does not say), and a guard such as `getActiveCharacterId()` turns that error into a silent skip. Start the work from the event or one of its callbacks. To coalesce a burst of changes, run one update at a time with an in-flight flag, and rerun once from its last callback if a change arrived meanwhile. GoA case (Todo 156): the career locks were recomputed from a `setTimeout`, so a requirement met afterwards never unlocked the career.
- When consolidating handlers or functions, carry over the debug output they printed: with the debug flags on, the same actions should print the same lines. A dropped or changed line is stated in the commit. GoA case (Todo 108, 2026-12-28): 43 gear watchers became two, and their entry lines survived only because the new watchers copied them.
- API scripts are a separate server-side runtime (`on('ready')`, `findObjs`). They talk to the sheet only through attributes and chat.