---
name: "goa-house-designs"
description: "Use before building any UI element or worker pattern on the Ghost of Arcadia Roll20 sheet, to find the house design to reuse: skill pick, help bubble, collapsible, Zone and District, value-roll cell, lock flag, gear section and others."
---

# goa-house-designs

Claude.md rules that the sheet's existing design is reused for anything it already does (ruled 2026-12-22, after a 90-skill dropdown and a browser tooltip were built beside existing designs and had to be rebuilt).

1. Find the job in `references/catalogue.md`. Each entry names the markup and classes, the worker functions, a place in `ghost_of_arcadia.html` to copy from, and the shortcut not to build.
2. Copy from that place with only the attr names changed. Extend the design (a new category, a new selector in the existing rule) rather than writing a parallel one.
3. Search the sheet as well: the catalogue lists the designs found so far, not every one.
4. If nothing fits, or reusing seems wrong, ask Kameron before building.
5. Name the design reused in the commit body.

## Adding to or changing an existing screen

Reusing a design means extending a good one, not copying its faults. Ruled 2026-12-30, after the vehicle stat panel grew from two items to nine over items 68, 172 and 74 by copying its first layout: the preset and manual panels held different items in one wrapping line, the values were loose text, and the row stopped 20px short of its width. Each delivery passed every test; Kameron's screenshot showed the result.

1. **Look first.** Before adding to a screen, see it as the player does: a screenshot, or a headless render with real values in every field. Judge whether the design can take what you are adding.
2. **Fix or ask before extending a weak design.** If it shows loose text where its neighbours use boxes, items in one wrapping line, sizes that do not line up, or space it does not fill, say so and ask Kameron whether to fix it first. Do not add more of it.
3. **One feature, one layout.** A block that appears on more than one kind of row or tab (preset and manual rows, a tab and its Tracker copy) holds the same items in the same order and place on each. A row kind that lacks a value gets the cell anyway: a readout, or a field to type in.
4. **Match the neighbours.** A group of values under a row is built from the row's own header and cell markup: a header row of centred labels in bordered cells over a row of value cells, never labels beside loose values. Labels match the labels around them in size and colour, controls share one height, and the cells have fixed widths, not a line of items that wraps where it runs out of room. A row's values use the sheet's text size unless the row beside it is smaller, and show labels (a translation key or the section's label map, such as `traitLabelMap`), never a data key with its underscores replaced; a help bubble adds what the cell cannot show, never repeats the row's name (Todo 194, 2027-01-01: the vehicle weapon row was `x-small`, read "side mount" and "ap 2", and its bubble showed the weapon's name).
5. **Fill the space.** A row fills its container: let one column grow rather than adding up fixed widths to a guess of the width, which falls short or runs past the border. Nothing wraps into a stray line, and the longest real value fits.
6. **Check by looking.** Render the changed area beside its sibling rows, every row kind, with real and longest values, and look at the image before delivery. Hold the layout in a test where it can be held (the same cells in the same order on each row kind), and name a sandbox step that looks at it.
7. **Record it.** The catalogue entry says how the screen is laid out, not only how it works.

Locations are given by attr, class or function name, never line number: search for them. When a delivery adds a design, or changes one listed here, update the entry in the same delivery.
