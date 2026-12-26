# Volume I, Chapter 9: Core Rules — sheet validation

**Source:** *Ghost of Arcadia Core Rules, Volume I: Characters and City*, First Edition, P09 Word-compatible export received 2026-12-21 (superseded by Revision 1.2). Chapter 9, printed pages 441–end by the book's contents page.  
**Compared against:** `Tetsemi/Ghost`, branch `Claude`, commit `dc8b78c` (2026-12-19).  
**Revision 1.2 (2026-12-26):** the base from now on (`Source/Ghost-of-Arcadia-Volume-I-Characters-and-City-v1_2.docx`); this chapter starts on printed page 449. What it changed in this chapter is in [Revision 1.2 Changes](Revision%201.2%20Changes.md#chapter-9--core-rules). The rows below compare the P09 export with the sheet at `dc8b78c` and were not re-checked against today's sheet; many have been built since, so read the Todo list for their state.  
**Sheet areas:** the `coc-` roll templates, `recalcDiceModifier`, the rest buttons, `API Scripts/dexInitiative.js`.

Statuses: **Matches** — book and sheet agree. **Differs** — both have it and disagree. **Missing** — the book has it and the sheet has nothing. **Conflicts** — the book disagrees with an earlier ruling or deliberate sheet behaviour. **Confirm** — not settled by reading the code; check in the sandbox or ask. **GM-side** — table procedure the sheet does not need to model.

Nothing in this document has been changed on the sheet.

## Summary

Chapter 9 is the rules engine. The sheet's dice, rests and derived maxima follow it, but two calculations disagree: **the Fumble range is taken from the modified skill instead of the raw skill**, and **the condition penalty cap is −20 instead of the book's procedure with a final floor of −30**. Chapter numbering is also inconsistent across the volumes: Volume II cites "Volume I, Core Rules, §10.4/§10.5/§10.7/§10.8", but the Core Rules are Chapter 9 (§9.4, 9.5, 9.7, 9.8).

## Rules that bear on sheet code

| # | Rule (book) | Sheet today | Status |
|---|---|---|---|
| R1 | Success Tiers: Critical natural 01; Extreme ≤ effective ÷ 5; Hard ≤ effective ÷ 2; Regular ≤ effective; halves and fifths round down. | Roll templates compute `success`, `hard`, `extreme` from skill + `dice_modifier_checkbox`, floored. | Matches. |
| R2 | **Fumble uses the raw rating**: 96–100 if raw is below 50%, otherwise only 100, "regardless of modifiers". | `coc-1` (and the attack templates) choose the Fumble range with `rollGreater() success 49`, and `success` already includes the modifier. A 55% skill at −10 fumbles on 96–100 on the sheet; in the book only 100 fumbles. `!initdex` uses effective DEX the same way. | **Differs.** Pass the raw rating to the template for the Fumble test. |
| R3 | Flat modifiers: ordinary total capped at **+20% / −20%**; then **Bloodied, Tired, Majorly Wounded and Veil Corruption** are added; the **final** modifier cannot be worse than **−30%**. | Conditions are summed and capped at −20, then added to the manual ±10/±20 toggle with no final floor: all three conditions give −20 (book −30), and manual −20 with conditions gives −40 (book −30). | **Differs.** This confirms Volume II Chapter 15, C2. |
| R4 | Bonus and Penalty Dice cancel one for one; at most two remain. | Bonus/Penalty button and weapon dice tags. | **Confirm** the weapon dice tags cap at two after cancellation. |
| R5 | Opposed ties: higher tier, then higher raw rating, then a dedicated d100 tie-break. Assist: up to two trained assistants, one Bonus Die each. | Not modelled. | GM-side. |
| R6 | One ability reroll, one tier improvement, one outcome conversion (normally exclusive); Push = 2 Strain, once, not on combat, opposed, Luck-modified or Fumbled rolls. | Not modelled. | GM-side. |
| R7 | Luck 0–95, spent 1 for 1 after rolling; cannot create a Critical or cancel a Fumble; combat rolls cannot reach Extreme through Luck. Optional rules: +5 Luck on a natural 01 Skill check; Session-start recovery (d100 over Luck → +1d10). | Luck is a number the player enters. | Not modelled; the optional rules would need a campaign toggle. |
| R8 | Strain overflow: involuntary loss beyond current Strain becomes HP damage; voluntary costs past zero are paid from real HP. | Not modelled. | GM-side. |
| R9 | Strain recovery: Brief Catch 1d6 (5 min), Short Rest 1d6+3 (15 min, secured), Extended Rest 2d6+4 (1 hour, safe), **Full Night's Rest** full (6 hours). One rest grants only its highest tier. | Buttons roll 1d6, 1d6+3, 2d6+4 and full; Full Rest also resets strain-compound doses. | Matches. Label: the book's top rest is **Full Night's Rest**; the sheet's is Full Rest. Short Rest description says "15–20 minutes" (book: at least 15). |
| R10 | Natural HP recovery once a day: Field 1, Shelter 2, Clinic 4; Full Night's Rest clears Healing Saturation. | No daily HP recovery or Saturation. | See Volume II Chapter 18, H1. |
| R11 | Time units: turn, Round, Scene, Session, day, Downtime. | Usage trackers by Scene and Session. | Matches. |

## Questions for the author or Kameron

1. Fix the Fumble range to use the raw rating in all eight templates that use it, and in `!initdex`?
2. Build the modifier procedure (ordinary ±20, then exceptional penalties, final −30) as one worker change with Volume II Chapter 15, C2?
3. Label Full Rest as Full Night's Rest?
4. Ask the author to correct the Volume II cross-references from §10.x to §9.x.

## Validation checklist

- [ ] A 55% skill at −10 fumbles only on 100.
- [ ] Bloodied + Tired + Majorly Wounded gives −30; manual −20 plus all three gives −30.
- [ ] Rest buttons roll 1d6, 1d6+3, 2d6+4 and full.
