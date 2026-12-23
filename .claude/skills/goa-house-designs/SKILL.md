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

Locations are given by attr, class or function name, never line number: search for them. When a delivery adds a design, or changes one listed here, update the entry in the same delivery.
