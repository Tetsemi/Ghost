---
name: "roll20-sheet-testing"
description: "Use before delivering any change to a Roll20 character sheet, or when writing its tests, harnesses, validators, or the manual sandbox test steps."
---

# Testing a Roll20 sheet

## Execute, don't parse
- `node --check` does not resolve identifiers or catch temporal-dead-zone errors. Load the whole worker in node with stubbed `on`, `getAttrs`, `setAttrs`, `getSectionIDs`, `getTranslationByKey`, `generateRowID`, then run the changed paths.
- A stub `setAttrs` must dispatch `change:` events, and the stub `on` must keep every handler per event, or watcher bugs and duplicate registrations are invisible.
- For a repeating attr the stub fires both events Roll20 fires: `change:repeating_<section>:<field>` and the whole-section `change:repeating_<section>`. A stub that fires only the field event misses every section-wide watcher.
- A stub that runs every callback at once hides the order of writes. To see which of two writes of one attr lands last (an init against a recalc on open), queue the `getAttrs`, `setAttrs` and `getSectionIDs` callbacks and drain the queue.
- Calling a function in a test does not prove the sheet calls it. Assert the call site too.
- A stub that keeps the character active everywhere hides code run from a `setTimeout` or Promise, where Roll20 has none. Queue timers separately and make `getAttrs`, `setAttrs` and `getSectionIDs` refuse inside them, and `getActiveCharacterId()` return nothing (GoA `test_career_ready_on_skill.js`, Todo 156).

## Trustworthy checks
- Run the suite on the unmodified files first. Save differential baselines before editing.
- Negative-test each new check against the bug it exists for. Confirm the mutant was written and that the failure names the expected check; a non-zero exit alone proves nothing.
- Extract fixture data from the file under test. Copied fixtures go stale.
- Strip comments before any "this pattern must not appear" or "this is called" scan.
- Before claiming something is absent, make sure the search covers every syntax it could take.
- Confirm static scope analysis against the actual line.

## CSS show/hide is behavior
- A string check that a selector exists does not prove it matches. After adding or moving anything shown or hidden by CSS, load the real markup and stylesheet in headless Chrome and assert `getComputedStyle(el).display` for each controller value.
- A worker test suite and gate can pass with the feature invisible: markup moved out of a `~` selector's reach, or new rules inserted inside an existing comment.
- Turn transitions off (`* { transition: none !important }`) before reading computed colours or sizes in a headless render. Read straight after a value changes, `getComputedStyle` returns the value mid-transition: the GoA tab bar's background transition made a lit tab button read as unlit.
- Test hover by asking the browser what is under the pointer (`document.elementFromPoint`), not by forcing the bubble visible: a target that never receives the hover looks right in a forced render.
- Fill every text a change can show with its real, longest value before judging layout. A field that was empty on every character so far has never been laid out: GoA's safehouse note row took no width until a fix filled it, and then printed across its row, while a render that left it empty looked right (Todo 136, 2026-12-25).
- Look at a UI change beside what sits next to it before delivery: render the changed area with its sibling rows, every kind of row it appears on, with real values in every field, and compare. Checks that a control works (the toggle opens, the button fires) say nothing about whether it lines up, fills its row or matches its neighbours. GoA case (Todo 74, 2026-12-30): three deliveries added to the vehicle stat panel, each tested for what it did, and the sandbox screenshot showed the preset and manual panels laid out differently, loose text where the row used boxes, and a row 20px short of its width.
- An offline render of the raw markup is not Roll20's page: repeating rows sit in a fieldset there and in a `.repcontainer` in Roll20 (see roll20-sheet-css).
- Nor does it have Roll20's text colour. Text, or a `::before` glyph, that the sheet does not colour itself inherits whatever the offline page gives it, which can be light where Roll20's is dark, so a contrast measured offline can pass while the sandbox shows dark on dark. Before measuring contrast offline, check that every element on a coloured background sets its own text colour (the background's paired text variable), or force a dark base colour on the page and measure again. Example (GoA item 149, 2026-12-26): the Group by Path tick measured 8.75:1 offline on Alteri and was dark on dark in the sandbox, because its toolbar set a background and no colour; the tier toolbars beside it were fine only because the tier body sets one.
- Nor does it have Roll20's styles, so text the sheet does not size itself inherits the browser default of 16px, larger than in Roll20. Before measuring wrapping or clipping offline, set the page's base font size to Roll20's, or measure in the sandbox. Example (GoA, 2026-12-23): four skill names looked two lines high in a bare 16px render and sit on one line in Roll20. Read in the sandbox on 2026-12-24: the sheet's `.charsheet` is 13px with line height 18.5667px ("Helvetica Neue", Helvetica, Arial); the chat is 13px with 18px, and a roll message with its card 13.65px with 17.0667px in Roll20's Proxima Nova stack. Roll20 changes these at times, so read them again when a measurement disagrees.

## Sandbox test with every delivery
Only Roll20 shows what the player sees, so each delivery names one or two manual actions with an expected result.
- Specific: "Pick X and confirm the damage die reads 2d8", not "check the weapons tab".
- Aim at what automation cannot see: on-open state, clipping and visibility, roll template output (roll20-roll-templates has the chat check), values the sheet rewrites.
- Include the reverse: switch away and confirm the total returns.
- Check the steps are possible in the UI (prerequisite locks, hidden tabs).
- Get the result before stacking the next change.
- For layout or ordering questions, ask for a screenshot before theorising.
- When a CSS change fails in Roll20 but passes offline, ask for a reload of the sheet and the browser tab first, then check which rules Roll20 actually loaded (a console snippet over `document.styleSheets`) before debugging the code. Roll20 can keep serving the previous stylesheet after a paste.
- A console snippet that reads the sheet must search same-origin iframes as well as the page (or be run with DevTools switched to the sheet's frame): on 2026-12-24 the sandbox drew the character sheet inside an iframe, and a snippet that searched only the page found no sheet element while the chat, which is in the page, measured fine.
- Load the Roll20 skills that match the work before starting it (CSS, buttons, roll templates, i18n, testing), not only the worker skill: the rule that would have prevented a failed sandbox round is often already in one of them.