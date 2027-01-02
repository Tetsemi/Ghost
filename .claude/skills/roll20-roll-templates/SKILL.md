---
name: "roll20-roll-templates"
description: "Use when writing or debugging a Roll20 roll template (chat card): its markup, {{#}} logic and helper functions, rows to hide, computed values from startRoll, or card CSS that breaks only in chat."
---

# Roll20 roll templates (chat cards)

Read https://wiki.roll20.net/Building_Character_Sheets/Roll_Templates before the first build. If the page will not fetch, ask the user for it (it can be attached as a PDF) rather than building from forum posts. The roll string that feeds a card is covered by roll20-buttons; card CSS details are in `references/chat-css.md`.

## Markup
- `<rolltemplate class="sheet-rolltemplate-NAME">`, called with `&{template:NAME}`. Card classes keep the `sheet-` prefix, even in CSE sheets.
- Every attribute in a `<rolltemplate>` uses double quotes. One single-quoted attribute makes Roll20 ignore the template's code.
- Properties are sensitive to a leading space: `{{name=X}}` works, `{{ name=X}}` does not.
- Translated text in a card follows the wiki's Character Sheet Translation page.

## Showing and hiding rows
- `{{#prop}}...{{/prop}}` shows its contents when the property has a value; `{{^prop}}...{{/prop}}` shows them when it does not.
- **To hide a row, leave the property out.** Do not send it empty: the wiki says a section shows when the property contains a value, but a forum test reports that `{{prop=}}` still prints. When a row depends on an attr, have the worker write the whole `{{prop=...}}` into the attr, or nothing, and put `@{attr}` in the roll string.
- **A card that rolls nothing sends a flag the template hides its roll row on** (`{{norolled=1}}` with `{{^norolled}}` around the row), never a constant `[[0]]`, which the card always prints as "Rolled: 0". Make sure the card still carries some text.

## Helper functions
Used like the logic tags, and closed with the same arguments: `{{#rollWasCrit() attack}}...{{/rollWasCrit() attack}}`.

| Helper | Shows its section when |
|---|---|
| `rollWasCrit() prop` | the property's roll contains a crit |
| `rollWasFumble() prop` | the property's roll contains a fumble (a 1) |
| `rollTotal() prop N` | the roll's total equals N |
| `rollGreater() prop N` | the total is greater than N |
| `rollLess() prop N` | the total is less than N |
| `rollBetween() prop N M` | the total is between N and M, inclusive |

- Each helper checks only the first inline roll in the property.
- `{{#^helper() ...}}` and `{{/^helper() ...}}` invert it.
- The number can be another property of the same card: `{{#rollGreater() save poison}}` compares two rolls.
- `{{#allprops() title desc}}` lists every property except those named. It must be written in lowercase, and properties the card formats itself go in its exclusion list.

## Computed values
An action button with `startRoll` sends the roll, reads `results.results.prop.result`, and passes a value to `finishRoll(rollId, { prop: value })`. The card shows it with `{{computed::prop}}`, while `{{prop}}` still shows the roll. The wiki's Custom Roll Parsing page has the full contract; roll20-buttons has why a plain roll button cannot do this.
- A computed value may be text or a whole number (Custom Roll Parsing page). Only a property sent as an inline roll is in `results` and can take a computed value, so a row whose value the worker picks after the roll is sent as a placeholder (`{{tier=[[0]]}}`) and printed with `{{computed::tier}}`.
- Send a placeholder only when the worker will fill it: a computed value that is blank (`""` or `" "`) is not applied, and the card prints the placeholder's bare boxed 0. Text known before the roll goes in a plain property. GoA case (Todo 69, 2026-12-31): the gear Use cards sent a note row on every Use and left it blank when there was no note.
- The helper functions cannot compare a computed value (the page: they expect an integer). To pick between rows by a rolled result, either compare the inline roll itself with a helper, or roll every candidate's dice in the string and pass the chosen one as a computed value. GoA case (Todo 68, 2026-12-29): the vehicle Crash card rolls every tier's dice and the worker gives the card the tier the modified roll reached, so the tier table stays in a DataMap rather than in the template.
- If `finishRoll` is not called within 5 seconds, the roll posts by itself, without the computed values.

## Card CSS: the short version
Chat is outside the sheet, and Roll20 processes the stylesheet before it reaches a card. A card that passes every offline check can still lose its styling in chat. `references/chat-css.md` has the full list with the evidence; the rules that bite most:
- Two asterisks in a row, a character above U+00FF (even as a CSS entity), `@charset` or `overscroll-behavior` anywhere in the sheet's CSS removes card styling. `.webp` images are not supported.
- An asterisk inside a CSS comment makes Roll20 drop the selector after the comment. Write no `*` in CSS comments.
- Variables declared on `:root` do not reach a card: declare them on each card's root.
- Give cards with a label column a fixed table layout and one label width, or the values sit at a different place on every card.
- A card's text inherits the chat's: a roll message is 13.65px with line height 17.0667px in Roll20's Proxima Nova stack (read in the sandbox, 2026-12-24). Size a card's columns for that, not for a browser's 16px.

## Testing
Offline checks (headless Chrome, a render of every Handlebars branch) cannot see what Roll20 does to a card. After every card change, have the player roll one card of each kind affected and run a console snippet that reports each live card's computed styles, before calling the change done. Name that test in the delivery.
- A row added to more than one card must look the same on each. Compare it across the cards in the render for weight, alignment and wrapping, not only the columns: each card can carry its own value style, so the same text can come out bold on one and plain on another. GoA case (2026-12-29): the spell Resisted by row was bold on the attack card and plain on the Strain card; the column measurement passed, the screenshot showed the difference, and nothing compared them. A shared class name does not make rows match either: a class styled for one card has no rule on another until one is written, and prints as plain text there. GoA case (Todo 184, 2027-01-01): the Crippled row used `template_value_bold`, styled on `coc-1` only, and was plain on the attack cards; a static check that every class a card uses has a rule for that card now catches it.