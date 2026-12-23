---
name: "roll20-sheet-css"
description: "Use when writing or debugging CSS or layout markup for a Roll20 character sheet, including sibling-selector toggles, repeating section styling, tooltips, themes, or a stylesheet Roll20 threw out."
---

# Roll20 sheet CSS

## Security filter: check first
One forbidden word in the CSS or sheet markup makes Roll20 discard the whole stylesheet ("Potential CSS security violation"). Words: `data:`, `eval`, `cookie`, `window`, `parent`, `this`, `behaviour`, `behavior`, `expression`, `moz-binding`.
- A hyphen is a word boundary, an underscore is not: `.sheet-icon-this-moment` fails.
- `eval` fails anywhere in a name, including `retrieval` and `medieval`.
- Never use `.sheet-new-window`.
- Respell the class (`th-is`, `win_dow`) and leave DataMap and translation keys alone. Do not "correct" an odd spelling without finding out why it exists.
- Wiki: https://wiki.roll20.net/Building_Character_Sheets#Security_Filtering

## Selectors
- Custom classes take the `sheet-` prefix.
- `~` only reaches siblings with the same parent. Confirm the controller and target share a parent in the markup.
- Moving or re-nesting markup can silently break existing `~` and `+` rules. Re-check every selector that reaches the moved element.
- `<fieldset class="repeating_x">` renders as `.repcontainer[data-groupname="repeating_x"]`. `.repeating_x` matches nothing, and the fieldset itself is not on the page (a sandbox probe found none). An offline render of the raw markup does match `.repeating_x` and does contain the fieldset, so a before/after comparison there counts rows Roll20 never styles that way; target repeating rows through a wrapper class both share (the section's container) or the `.repcontainer` selector.
- A controller that must reach several repeating sections sits as a sibling of all their wrappers.
- Toggle buttons in repeating rows: one hidden input holding a combined value, buttons as immediate siblings, `[value="X"] + button.class`.

## Specificity
- Replacing several scoped copies with one shared rule lowers its specificity. A rule such as `.tier .body { display: flex }` that the copies used to outrank can now beat it: list every rule that sets the same property on the target and scope the shared rule (to a common container) until it wins.
- When a rule does not render, find the competing rules and compute both specificities before rewriting. Make sure your search does not exclude `[attr]` selectors.
- Recount after every selector change. State colors (a red "below minimum" input) must outrank any per-field edit-mode rule.
- Roll-button hide rules go after the global display rule and include `button[type="roll"]`.
- Guard tests should assert that the rule wins, not that it exists.

## Patterns
- Value that is also a roll: a `position: relative` cell with a transparent absolutely positioned `type="roll"` button over it. This does not work for action buttons (see roll20-buttons).
- Tooltip: a clipped preview element plus a hover bubble. The wrapper and cell must not have `overflow: hidden`; only the preview clips. Give the wrapper a min-height so empty previews stay hoverable.
- Help text is a CSS hover bubble, never a `title` or `data-i18n-title` attribute. The browser draws a title tooltip dark on light whatever the sheet theme, and no CSS reaches it.
- Check the hover target's ancestors for `pointer-events: none` (read-only styling often sets it): the bubble then never opens. Give the bubble's wrapper `pointer-events: auto`. Test hover with `document.elementFromPoint` at the target; a render that forces the bubble visible cannot show this.
- Truncate with `text-overflow: ellipsis`, never in JS. Inputs do not show an ellipsis, so long text needs the preview and bubble.
- Give every flex column in a repeating row an explicit `flex: 0 0 Npx` and check the total against the sheet width.
- Add `min-width: 0` to every fixed flex column. Without it a column cannot shrink below its content, so a header label wider than the column (a translated "Neuralware Slots", a bold "Capacity") makes the header cell wider than the cells under it and shifts every column after it. Fix the label as well, with a shorter key or a smaller font, because `min-width: 0` alone clips it. Check header and row widths in headless Chrome with the real translations.

## Hygiene
- Use CSS variables for colors so themes work.
- Pair a background variable with the text variable defined for it (`--x_bg` with `--x_text`). A text color borrowed from another component can go dark on dark in one theme. Check at least one light and one dark theme.
- Insert rules inside the correct feature section, and move a feature's CSS when the feature moves.
- Count braces before and after each edit.
- After a scripted insertion, confirm the new rules are live: strip `/* */` comments and check the selectors are still present. An anchor match inside a comment swallows the whole block and balanced braces will not show it.
- When renaming a tab, change the translated label only. The stored tab value and its CSS hooks stay.

## Roll template (chat card) CSS
Card CSS breaks in chat in ways no offline check shows (an asterisk in a CSS comment, `:root` variables, `**`, `@charset`). Load roll20-roll-templates for any card change.
