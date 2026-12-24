# Roll template CSS in Roll20 chat

Chat is outside the sheet and Roll20 processes the stylesheet before it reaches a card, so a card that passes a headless-browser comparison can still break in chat. Wiki: https://wiki.roll20.net/Building_Character_Sheets/Roll_Templates (Restrictions).

## Documented on the wiki
- Two asterisks in a row, a character above U+00FF (even as a CSS entity), `@charset` or `overscroll-behavior` anywhere in the sheet CSS removes roll template styling. The Pictos fonts replace high-codepoint symbols.
- `.webp` images are not supported in cards; use `.png`. GIFs do not load correctly (issue #6166).
- Single-quoted attributes in a `<rolltemplate>` make Roll20 ignore it.
- Card CSS keeps the `sheet-` prefix, even in CSE sheets.
- Importing Google fonts works differently from the rest of the sheet.
- The general sheet restrictions (security filter words and the rest) apply too: see roll20-sheet-css.

## Found by experiment (2026-12-18, a sandbox test on the GoA sheet)
- **A variable declared on `:root` does not reach a card.** Declare variables on each card's own root.
- **An asterisk inside a CSS comment makes Roll20 drop the selector that follows the comment.** A card lost its variables because the comment in front of the first selector of its rule held `--rt_pal_*`. Sandbox test with the same rule behind four comments: the original comment lost the selector; the same text without asterisks kept it; the same text without `:root` still lost it; a one-line comment kept it. Comment length and line count were not the cause. Write no `*` in CSS comments: spell out a wildcard (`NAME`, `_lock`).
- Layout classes in the rendered card get a `userscript-` prefix, so inspect the card in chat rather than assuming the markup.
- A card root also carries `sheet-rolltemplate-darkmode` when the player uses Roll20 dark chat.

## Layout
- With an automatic table layout each card's label and value columns are as wide as that card's longest cell, so the values sit at a different place on every card. Give every card with a label column `table-layout: fixed` and one label width. A fixed layout clips a cell wider than its column, so measure clipping in chat and let long labels wrap.
- A selector line missing its comma joins the next line into one descendant selector that matches nothing, and the card silently keeps its default. A test over the card rules can catch it.

## Checking in chat
Offline checks cannot see any of this. After every card change, roll one card of each kind and paste a console snippet that prints, per live card, the computed surface, text and column positions, then compare with what the CSS intends.
