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
- `<fieldset class="repeating_x">` renders as `.repcontainer[data-groupname="repeating_x"]`. `.repeating_x` matches no row: Roll20 keeps the fieldset itself in the page as a hidden template (`display: none`) and draws the rows in the `.repcontainer` beside it (sandbox probe of the sheet's iframe, 2026-12-24; an earlier probe that searched only the top page found no fieldset at all). An offline render of the raw markup does match `.repeating_x` and does contain the fieldset, so a before/after comparison there counts rows Roll20 never styles that way; target repeating rows through a wrapper class both share (the section's container) or the `.repcontainer` selector.
- A controller that must reach several repeating sections sits as a sibling of all their wrappers.
- Toggle buttons in repeating rows: one hidden input holding a combined value, buttons as immediate siblings, `[value="X"] + button.class`.

## Driving CSS from an attribute
Source: the CSS Wizardry and Building Character Sheets wiki pages.
- **Roll20 keeps same-named fields in step**, no sheet worker needed: two `<input>`, `<select>` or `<textarea>` elements with one `attr_` name always hold the same value. Radio buttons are the exception: only one of a set is checked. So a field can appear on two tabs, or twice in a row, under one name.
- **A checkbox or radio is read directly** with `:checked ~` or `:checked +`, when its targets are later siblings in the same parent. No copy is needed.
- **A select's choice or a text box's value is read through a hidden input of the same name**: Roll20 mirrors the value into the hidden input, and CSS matches its `[value="x"]`. Place it before its targets in the same parent; for tabs the wiki says immediately before the container. A controller needed in several places is declared once beside each set of targets. These copies are the documented technique (CSS Wizardry, Select Dropdown Text and Dropdown), not leftovers: do not remove them without finding the rule that reads them, which may match by class or by part of the name (`[name^="attr_bg_"][name$="_lock"]`), not the full name.
- **An attribute-backed `<span>` in a repeating row needs a hidden input of the same name** for a roll to reference it (see roll20-buttons).
- **`:has()` works in sheet CSS**: the wiki's Fill Radio Buttons to the Left example uses `.radiobox:has(~ .radiobox:checked)`. It can read a target's earlier or later siblings and descendants, so it can lift the before-the-target placement rule. Unconfirmed: reading a select's chosen option (`:has(option[value="x"]:checked)`); probe it in the sandbox first. Chat cards use Roll20's older CSS parser, so do not assume `:has()` works in roll template CSS.
- A value only a sheet worker writes still needs a hidden input to hold it; `:has()` changes only where that input may sit.

## Specificity
- Replacing several scoped copies with one shared rule lowers its specificity. A rule such as `.tier .body { display: flex }` that the copies used to outrank can now beat it: list every rule that sets the same property on the target and scope the shared rule (to a common container) until it wins.
- When a rule does not render, find the competing rules and compute both specificities before rewriting. Make sure your search does not exclude `[attr]` selectors.
- Recount after every selector change. State colors (a red "below minimum" input) must outrank any per-field edit-mode rule.
- Roll-button hide rules go after the global display rule and include `button[type="roll"]`.
- Guard tests should assert that the rule wins, not that it exists.

## Patterns
- Value that is also a roll: a `position: relative` cell with a transparent absolutely positioned `type="roll"` button over it. This does not work for action buttons (see roll20-buttons). An overlay that covers a wrapper holding the label as well blocks any help bubble on that label: give the bubble's wrapper `position: relative` and a `z-index` above the overlay, which then rolls from the value only. GoA case (Todo 184, 2027-01-01): the Move rate's bubble never opened in the sandbox until its label sat at z-index 3 over the z-index 2 roll button.
- Tooltip: a clipped preview element plus a hover bubble. The wrapper and cell must not have `overflow: hidden`; only the preview clips. Give the wrapper a min-height so empty previews stay hoverable.
- Two-way view switch: a checkbox placed before the blocks it controls, as their sibling, with a `:checked ~` rule hiding one and a `:not(:checked) ~` rule hiding the other. No worker is needed. Its `checked` attribute is the default for any character that never set it, and an unchecked box stores "0" (wiki, Building Character Sheets). Example: the GoA Choice Summary "Group by Type" box, checked by default.
- A select in a row of other controls needs `margin: 0`. Roll20's own form styles give a select a bottom margin, so in a flex row with `align-items: center` it sits a few pixels higher than a box or text field beside it. GoA case (Todo 138, 2026-12-25): the Home District lists sat 5px above the bonus box until `.ls-control-cell select` set `margin: 0`; the sheet's `.flex-cell select` rule already did, which is why the safehouse rows lined up.
- A select in a flex row needs an explicit `width`. Without one Roll20's own form styling decides: a skill choice select styled only with `flex: 1 1 auto` filled its row offline but sat narrow at the far right of the row in the sandbox (GoA Todo 127, 2026-12-24). Size it to its widest entry, one fixed width shared by selects of the same kind, rather than stretching it over the space left; `flex: 0 1 auto` with `min-width: 0` lets it shrink only where the column is narrower.
- **A checkbox's checked colour: `accent-color`.** Roll20 keeps it (confirmed in the sandbox, GoA Todo 130, 2026-12-24), and the browser picks a white or dark tick to suit the fill. Add an `outline` with `outline-offset` for a ring. Drive it from a hidden flag directly before the box, and target the box by a class (`input.flag[value="1"] + .box-class`). GoA case: the T box of a skill only Personal points can pay takes the ancestry's signature colour and a ring that stands out on the theme.
- Help text is a CSS hover bubble, never a `title` or `data-i18n-title` attribute. The browser draws a title tooltip dark on light whatever the sheet theme, and no CSS reaches it.
- To freeze a block of controls, name the controls in the rule (`... ~ .block input[type="checkbox"], ... select, ... label`), not just the block: `pointer-events: none` on a container does not reach a child that sets `pointer-events: auto` for itself. GoA case: the career skill ticks set `auto`, so Lock Career Skills (Todo 144) names them.
- A rule that clips a row's text (`.row span[name] { white-space: nowrap; text-overflow: ellipsis }`) also matches the spans inside a help bubble in that row, so the bubble shows one cut line. Scope the rule to the cells, or add an override for `.row .sheet-tooltip-bubble span[name]` after it (`white-space: normal`, `overflow: visible`, `text-overflow: clip`). Test with the bubble's real, longest text: a short placeholder fits on one line and hides the cut. GoA case (Todo 191, 2027-01-01): the Cybertech detail rows' clipping rule cut every Effect and Prerequisites bubble, and a render filled with "rules…" looked right.
- A rule that clips a row's text (`.row span[name] { white-space: nowrap; text-overflow: ellipsis }`) also matches the spans inside a help bubble in that row, so the bubble shows one cut line. Scope the rule to the cells, or add an override for `.row .sheet-tooltip-bubble span[name]` after it (`white-space: normal`, `overflow: visible`, `text-overflow: clip`). Test with the bubble's real, longest text: a short placeholder fits on one line and hides the cut. GoA case (Todo 191, 2027-01-01): the Cybertech detail rows' clipping rule cut every Effect and Prerequisites bubble, and a render filled with "rules…" looked right.
- Check the hover target's ancestors for `pointer-events: none` (read-only styling often sets it): the bubble then never opens. Give the bubble's wrapper `pointer-events: auto`. Test hover with `document.elementFromPoint` at the target; a render that forces the bubble visible cannot show this.
- Truncate with `text-overflow: ellipsis`, never in JS. Inputs do not show an ellipsis, so long text needs the preview and bubble.
- Give every flex column in a repeating row an explicit `flex: 0 0 Npx` and check the total against the sheet width.
- **A box that must hold its text uses `flex: N 0 auto`, not `flex: N`.** `flex: N` sets the basis to 0, and an explicit `min-height` replaces a flex item's content minimum, so in a flex column whose height is not set by its content the box sizes from the `min-height` and the text runs out into the next element. GoA case (Todo 116): the Skills tab summaries had `flex: 1` / `flex: 3` with `min-height: 100px`, and a long Ancestry Traits list printed under the Perk heading; a headless render with the column held to a fixed height showed a 100px box around 250px of text. `flex: 1 0 auto` keeps the growth ratio and the floor.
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