# Volume II, Chapter 20: Lifestyles — sheet validation

**Source:** *Ghost of Arcadia Core Rules, Volume II: Field Reference*, First Edition (title page dated March 2026), Word-compatible export received 2026-12-21. Chapter 20, printed pages 429–end by the book's contents page.  
**Compared against:** `Tetsemi/Ghost`, branch `Claude`, commit `dc8b78c` (2026-12-19).  
**Sheet areas:** `lifestyleTierDataMap`, `lifestyleFeatureDataMap`, `districtDataMap`, the security add-ons.

Statuses: **Matches** — book and sheet agree. **Differs** — both have it and disagree. **Missing** — the book has it and the sheet has nothing. **Conflicts** — the book disagrees with an earlier ruling recorded in the Todo list. **Confirm** — not settled by reading the code; check in the sandbox or ask. **GM-side** — table procedure the sheet does not need to model.

Nothing in this document has been changed on the sheet. It records what the book says against what the code does today, so each item can be ruled on and fixed in its own delivery.

## Summary

The Lifestyle tab already matches this chapter closely. Every floor-plan price, every slot count and every tier's Downtime Event modifier agrees with `lifestyleTierDataMap`, and all 28 `lifestyleFeatureDataMap` entries (25 named Features and Amenities plus the three Training Facility sizes) agree with `lifestyleFeatureDataMap` on purchase price, upkeep and slots. The gaps are the security-package stacking (shared with Chapter 19), the new **Home District** rule, the Gallery and Home Bar collection values, and an internal inconsistency in the book's tier price ranges.

## Tier and floor-plan check

| Tier | Book monthly range (tier heading) | Book floor plans | `lifestyleTierDataMap` | DT modifier (book / sheet) |
|---|---|---|---|---|
| Streets | nothing | — | studio 0 | −20 / −20 |
| Squatter | 300–500 Cr | — | studio 400 | −10 / −10 |
| Low | 1,500–6,000 Cr | 1,500 / 2,500 / 4,000 / 6,000 | same | −5 / −5 |
| Middle | 3,500–10,000 Cr | 3,500 / 5,000 / 7,500 / 10,000 | same | 0 / 0 |
| High | **16,000–36,000 Cr** | — / 20,000 / 35,000 / 50,000 | matches the floor plans | +5 / +5 |
| Luxury | **50,000–115,000 Cr** | — / 65,000 / 85,000 / 120,000 | matches the floor plans | +10 / +10 |
| Protected Enclave | **130,000–290,000 Cr** | — / 165,000 / 220,000 / 300,000 | matches the floor plans | +20 / +20 |

Slots by size agree for every tier (Low 0/1/2/3 up to Protected Enclave —/5/6/7).

The ranges printed under the High, Luxury and Protected Enclave headings do not match the same chapter's floor-plan table. The sheet follows the floor plans. Raise this with the author.

## Rules that bear on sheet code

| # | Rule (book) | Sheet today | Status |
|---|---|---|---|
| L1 | Security add-ons are monthly contracts that take no feature slot: Basic 1,000 Cr (+5), Enhanced 4,000 Cr (+10), Private 12,000 Cr (+20). Only the **best** package at the exposed residence counts toward the Event roll. | Costs and modifiers match; the DT total **adds** every ticked package. | **Differs** (Chapter 19, D1). Whether the costs should also stack is a question: several contracts can be paid, but only one counts. |
| L2 | Private Security at Low or Middle may draw unwanted attention (Guide's call). | None. | GM-side. |
| L3 | Gallery (3,500 Cr, 1 slot) and Home Bar (3,000 Cr, 300 Cr upkeep, 1 slot) carry a separate **Collection** or **Stock Value** that grows with purchases and can be damaged, seized or stolen. | Feature rows carry cost and upkeep only. | **Missing** value field. Optional. |
| L4 | A Ghost who cannot pay the lifestyle cost drops one tier at the start of the next month; sustaining an upgrade for two consecutive months allows a rise. | None. | GM-side. |
| L5 | Safehouses use the same tier, size, district and slot framework; a Streets character cannot lease one. | `repeating_safehouses` with split cost. | Matches. **Confirm** Streets cannot be chosen for a safehouse. |
| L6 | District modifiers are listed in the *Ghost Guide to New Arcadia* and the District Quick Reference, not in this volume. | `districtDataMap` (36 districts). | Cannot be checked here. **2026-12-21:** the *Wards and Districts* chapter (printed pp. 788–879) matches the sheet's 36 districts by name and zone but prints no modifiers either; asked as Q19 and Q29. |
| L7 | Feature effects (Workshop −25% materials, Arcane Workspace +10% study and −30% credits, Medical Bay, Research Archive reroll and so on). | Description text only. | GM-side; spot-check the `_desc-u` text against the chapter when the features are next touched. |
| L8 | **Home District**: one district, declared at creation if the history supports it or after two consecutive Downtime periods with a residence there; lapses after two periods without one. While operating there: a Bonus Die on **Navigate** and **Streetwise**, and on other rolls where local familiarity matters (Guide's call). | None. | **Missing.** A Home District select (from `districtDataMap`) and a note on the two roll buttons would cover it. |

## Questions for the author or Kameron

1. High, Luxury and Protected Enclave monthly ranges under the tier headings disagree with the floor-plan table. Which is right? (The sheet uses the floor plans.)
2. Several security packages at one residence: charge all of them and count only the best, or allow only one?
3. Add a Home District to the Lifestyle tab?

## Validation checklist

Use these as the pass conditions when the matching changes are built.

- [ ] Tier costs, slots and DT modifiers match the floor-plan tables.
- [ ] Feature and amenity costs, upkeep and slots match.
- [ ] Security DT counts the best package only.
- [ ] A Home District, if added, gives the Bonus Die note on Navigate and Streetwise.
