---
name: "roll20-buttons"
description: "Use before adding or debugging a roll button or action button on a Roll20 character sheet, especially a button that renders but does nothing."
---

# Roll20 buttons

Read https://wiki.roll20.net/Button before the first build, not after a failed test. Do the same for any other Roll20 mechanism (startRoll, repeating sections, worker events) and cite the page when it decides a design choice.

## Action buttons
- **No underscores in the name after `act_`.** Use `act_spell-cast`, handled by `clicked:repeating_spells:spell-cast`. With underscores the click never reaches the worker and nothing is logged.
- **No `position` on any container around an action button in a repeating row.** The button is not recognised. To overlay one, use a negative top margin and leave the wrapper unpositioned.
- Names generated from a table need hyphens in the table. Assert that in a test.
- **Find the clicked row from what the event carries.** A static action button's click has an empty `sourceAttribute`; read its `triggerName` (`clicked:ent1-use`). A repeating row's click carries the row in `sourceAttribute` with the id's case kept, while a `change:` event's `sourceAttribute` lowercases it (both seen in the sandbox console, 2026-12-31); match a row id from an event to `getSectionIDs`' id without regard to case. A test stub must send each event the way Roll20 does, or it passes a handler that does nothing in Roll20. GoA case (Todo 67, 2026-12-31): the chip Use buttons read the static row from `sourceAttribute`, and the fixed rows' Use did nothing in the sandbox while the test passed.

## Roll buttons
- **Name every roll button `roll_` plus plain letters, digits, `_` or `-`, unique in its scope** (the Button page). Never put `@{...}` in the name: Roll20 expands a roll button's name when it binds the sheet's events after each render, and a name that resolves to no attribute throws `can't access property "replace", i is null` in `expandReferencesInRoll`. The error appears beside whatever caused the render, not the bad button. GoA case: the static Unarmed row's `@{weapon-name}` (Todo 115). Scan every roll button's name in a test.
- **The same error when one row's button is clicked points at a select in that row sitting on a disabled option**, which jQuery reads as null. An empty disabled heading (`<option value="" disabled>`) does it: clearing the select to "" lands on the last empty option, the heading, not the placeholder. Give headings a value of their own (`value="sep" disabled`) and keep one empty placeholder. GoA case: Todo 198, 2027-01-01 (the null reproduced with Roll20's jQuery 1.9.1).
- A worker cannot intercept a `type="roll"` button. If something must act on the roll (spend a resource, read the result), use an action button with `startRoll` and `finishRoll`. No API script is needed.
- To ask the player a choice inside a `startRoll`, put the query in an inline roll that returns a number, `{{choice=[[?{Benefit|Remove Stunned,1|Restore 1 Strain,2}]]}}`, and read `results.choice.result`; Roll20 shows its own query dialog, which sheet CSS cannot style. A second `startRoll` may be started from the first one's callback, after its `finishRoll`, to post a follow-up card. Both confirmed in the sandbox (GoA Todo 69, 2026-12-31: the Advanced StimPax's benefit, the Field Treatment card after the Medicine roll).
- `@{attr}` in a roll string inside a repeating row needs an `attr_` input, select or textarea in that row, declared once. A `<span name="attr_x">` display does not count: Roll20 then asks for a character attribute and the card prints "No attribute was found". Add a hidden input of the same name beside the span. Scan every repeating roll button for this in a test.
- Do not fill a roll field with a constant `[[0]]`: the card prints "Rolled: 0". Send a flag the template hides the row on (roll20-roll-templates).
- An inline roll that is not a dice expression (`[[all]]`, a word, an empty attr) makes Roll20 post no card at all, and nothing is logged. A value written into a roll from data must be checked as a dice expression, with a no-roll card for any other value. GoA case: CryoChill IV's `strain_restore: "all"` reached `[[@{strain_restore_mdr}]]`, so its Use button did nothing (2026-12-31).
- **To roll a computed number of dice, put the count in its own inline roll:** `[[ [[floor(@{mode}/10) * @{count}]]d@{size} + 1 ]]`. Roll20 resolves the inner roll first; a function such as `floor()` in plain parentheses before the `d` is rejected (Roll20 forums: 12620330, 3356482). Multiplying a rolled total (`2 * (1d10)`) is a different roll: one die doubled, not two dice. Keep the die size at 1 or more when a row has no dice, so the roll is `0d1`, not `0d0`. GoA case: Burst Fire (Todo 56, 2027-01-01).
- What the card shows (rows, helper functions, `computed::` values) is roll20-roll-templates.
- Roll names should reference a display attr. A select's attr holds the option key, not its label.
- An attr's value may itself be an `@{...}` reference, and Roll20 expands it in the roll, through a second level too. So a row can carry a reference to the right attr for its pick rather than a copy of its value. GoA case (Todo 184, confirmed in the sandbox 2027-01-01): `weapon_crippled_ref` holds "@{firearms_rifle_crippled_roll}", whose value is a whole `{{crippled=...}}` property, and the rifle's card showed the row; `weaponskill_mdr` holding "@{firearms_rifle_mdr}" is the older case.

## Debugging a dead button
1. Check the name for underscores.
2. Check ancestors for `position`.
3. Log on entry to the handler. No log means the click never became an event; a log means the bug is in the worker.