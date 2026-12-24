# Volume II, Chapter 13: Entertainment and Neural Media — sheet validation

**Source:** *Ghost of Arcadia Core Rules, Volume II: Field Reference*, First Edition (title page dated March 2026), Word-compatible export received 2026-12-21. Chapter 13, printed pages 214–225 by the book's contents page.  
**Compared against:** `Tetsemi/Ghost`, branch `Claude`, commit `dc8b78c` (2026-12-19).  
**Sheet areas:** `entertainmentDataMap`.

Statuses: **Matches** — book and sheet agree. **Differs** — both have it and disagree. **Missing** — the book has it and the sheet has nothing. **Conflicts** — the book disagrees with an earlier ruling recorded in the Todo list. **Confirm** — not settled by reading the code; check in the sandbox or ask. **GM-side** — table procedure the sheet does not need to model.

Nothing in this document has been changed on the sheet. It records what the book says against what the code does today, so each item can be ruled on and fixed in its own delivery.

## Summary

This chapter agrees with the sheet more closely than any other catalog chapter. 13 of 17 book items match on cost and rarity. The differences: Black Echo Chip (2,000 Cr, sheet 1,200), Combat Sim Chip (6,000 Cr, sheet 4,500) and Luxury DreamFeed (Common, sheet Permit Required).

The book's **Lang-Chip: Basic** (800 Cr, Common, sets a Language to 25%) is the sheet's **Lang-Chip (Comprehension)** under a new name; every value matches. BlackSoft bundles are described in the text (street-dealer collections of cracked feeds and corrupted chips) but have no price row; the sheet's BlackSoft Bundle (800 Cr, Illegal) has nothing in the book to check against. DataSlate is not in this chapter.

## Rules that bear on sheet code

| # | Rule (book) | Sheet today | Status |
|---|---|---|---|
| N1 | Every Neural Imprint needs a **Skill Rig**, and some need **Level 2** (Combat Sim Chip, Lang-Chip: Fluency, SkillChip Tier II); Level 1+ suffices for Lang-Chip: Basic and SkillChip Tier I. | `requires_skill_rig: true` with no level. | **Gap.** Add the required rig level so the sheet can warn. |
| N2 | A chip has **three uses** unless stated; each activation spends one and lasts one Scene. | `uses: 3` on SkillChips and the Combat Sim Chip; `uses: null` on both Lang-Chips. | **Differs** on the Lang-Chips. |
| N3 | SkillChips and Combat Sim Chips cannot raise an effective Skill above **60%**. | Not enforced; the bonus is applied as a flat percentage. | **Confirm** whether the sheet applies chip bonuses to the roll at all; if it does, cap at 60. |
| N4 | Lang-Chips **set** a Language to 25% or 50% *if lower* (not a bonus). | `lang_rating` 25 and 50. | Matches. |

## Catalog comparison (generated)

Book items were read from the chapter's catalog tables, "Catalog details" tables and item entries with a **Cost:** line, matched to sheet entries by translated label (with a short list of confirmed renames), and compared on cost and rarity plus each family's statistics. A "possible counterpart" is a name-similarity guess for a human to confirm, never a match.

Book items found: 17. Matched to a sheet entry: 16 (13 agree on every compared field, 3 differ). In the book but not on the sheet: 1. On the sheet but not in the book: 3.

#### Matched items that differ

| Book item | Sheet entry | Field | Book | Sheet |
|---|---|---|---|---|
| Black Echo Chip | `entertainmentDataMap.black_echo_chip` | Cost | 2,000 Cr | 1,200 Cr |
| Luxury DreamFeed | `entertainmentDataMap.luxury_dreamfeed` | Rarity | Common | Permit Required |
| Combat Sim Chip | `entertainmentDataMap.combat_sim_chip` | Cost | 6,000 Cr | 4,500 Cr |

#### Matched items that agree

DreamFeed Chip (`dreamfeed_chip`), FeelTrack (`feeltrack`), Memory Stim (`memory_stim`), PulseSim Chip (`pulsesim_chip`), WarFeed (`warfeed`), Lang-Chip: Fluency (`lang_chip_fluency`), SkillChip Tier I (`skillchip_tier1`), SkillChip Tier II (`skillchip_tier2`), DeepDrift Sleeve (`deepdrift_sleeve`), DriftLink Module (`driftlink_module`), HALO Rig (`halo_rig`), NeuroCast Player (`neurocast_player`), SOFTMUSE AI COMPANIONS (`softmuse_ai_companion`).

#### In the book, not on the sheet

| Book item | Book section | Cost | Rarity | Possible sheet counterpart (unconfirmed) |
|---|---|---|---|---|
| Lang-Chip: Basic | NEURAL IMPRINT CATALOG | 800 Cr | Common | Lang-Chip (Comprehension) |

#### On the sheet, not in the book

| Sheet entry | Label | Cost | Rarity | Possible book counterpart (unconfirmed) |
|---|---|---|---|---|
| `entertainmentDataMap.blacksoft_bundle` | BlackSoft Bundle | 800 Cr | Illegal |  |
| `entertainmentDataMap.dateslate` | DataSlate | 900 Cr | Common |  |
| `entertainmentDataMap.lang_chip_comprehension` | Lang-Chip (Comprehension) | 800 Cr | Common | Lang-Chip: Basic |

## Questions for the author or Kameron

1. Lang-Chip (Comprehension) is now Lang-Chip: Basic. Rename the label only?
2. BlackSoft Bundle and DataSlate have no price in the book. Keep the sheet values?

## Validation checklist

Use these as the pass conditions when the matching changes are built.

- [ ] Costs and rarities match the three catalog tables.
- [ ] Both Lang-Chips have 3 uses; required Skill Rig level is recorded.
