# Volume II, Chapter 19: Downtime — sheet validation

**Source:** *Ghost of Arcadia Core Rules, Volume II: Field Reference*, First Edition (title page dated March 2026), Word-compatible export received 2026-12-21. Chapter 19, printed pages 399–428 by the book's contents page.  
**Compared against:** `Tetsemi/Ghost`, branch `Claude`, commit `dc8b78c` (2026-12-19).  
**Sheet areas:** the Lifestyle DT total (`recalcLifestyleTotals`), `districtDataMap.dt_mod`, the XP Ledger reasons.

Statuses: **Matches** — book and sheet agree. **Differs** — both have it and disagree. **Missing** — the book has it and the sheet has nothing. **Conflicts** — the book disagrees with an earlier ruling recorded in the Todo list. **Confirm** — not settled by reading the code; check in the sandbox or ask. **GM-side** — table procedure the sheet does not need to model.

Nothing in this document has been changed on the sheet. It records what the book says against what the code does today, so each item can be ruled on and fixed in its own delivery.

## Summary

Downtime is mostly procedure and event tables for the Guide: 100 event results across five categories, and the Downtime Action list. The parts that touch the sheet are the Event roll modifier (which the Lifestyle tab computes), skill and attribute advancement (which the XP Ledger records), and the prices for recovery, installation and study. Two of those disagree with the sheet, and one disagrees with a recent ruling.

## Rules that bear on sheet code

| # | Rule (book) | Sheet today | Status |
|---|---|---|---|
| D1 | Downtime Event roll modifier = **one** Lifestyle modifier + **one** district category + **only the best** paid security package at the exposed residence + independent situational flags. Lifestyle: Streets −20, Squatter −10, Low −5, Middle 0, High +5, Luxury +10, Protected Enclave +20. Security: Basic +5, Enhanced +10, Private +20. | Tier and security values match. The security block **adds** every ticked package (`dtSec += …` for each), so Basic + Enhanced + Private gives +35. | **Differs.** Take the highest ticked package only. |
| D2 | District is one of five **categories**: Lawless −10, Rough −5, Common 0, Patrolled +5, Corporate/Magi Ward +10; Common if none is supplied. A district designated Lawless or Forgotten adds a further −10 instability modifier **on the first Event roll only**. | `districtDataMap.dt_mod` per district, values in {−10, −5, 0, +5, +10}. | Values fit the category scale. The one-time −10 is not modelled. **Confirm** each district's category against the *Ghost Guide to New Arcadia* (not in this volume). |
| D3 | Event categories by modified d100: 10 or lower Crisis, 11–30 Complication, 31–70 Everyday Life, 71–90 Favorable, 91+ Opportunity; then an unmodified d100 picks the event. | No event roller. | Not modelled. A roll button using `lifestyle_dt_total` would be cheap. |
| D4 | Two Downtime Actions per period; unused Actions are lost. Free activities: buy Common gear, learn a Common spell, treat a minor injury (1d6 × 100 Cr). | Downtime entries exist only as Summary types. | Not modelled. |
| D5 | **Train a Skill**: roll d100 against the permanent rating. Above it: +1d10, rerolling 1s and 2s. At or below: +2. **Stop at 99%.** | Todo 42 (ruled 2026-12-19, awaiting sandbox): no skill total above 90, citing the Improving Skills rule. | **Conflicts.** Volume II says 99; the 2026-12-19 ruling says 90. Needs the author. |
| D6 | **Focused Training**: one Downtime Action and XP equal to the attribute's **natural** value; +5 with no roll, within Ancestry limits; recalculate maxima, MOV, Build, Damage Bonus, Vitality and Arcane Capacity. | XP Ledger options: `xp_gained`, `xp_skill`, `xp_skill_roll`, `xp_spells`, `xp_credits`, `xp_allies` (plus the retired `xp_reputation`, `xp_faction`). No attribute option. | **Missing** ledger option. The attribute ceilings already exist (`attributeCeilings`). |
| D7 | Learn a New Career: one Downtime Action, at most one new Career per Downtime. | Careers tab charges the tiered XP buy-in. | GM-side limit. |
| D8 | Treat a Major Wound: clinic 3,500 Cr per wound (no Action); street doc 1,750 Cr per wound (one Action each); field treatment or rest for Minor and Moderate. | None (see Chapter 18, H9). | Missing; depends on per-wound records. |
| D9 | Install cyberware: Street Doc 80%, Licensed Clinic 100%, Specialist +25%. Repair: Severe 25% (12.5% self), Catastrophic 50% (25% self). | None. | GM-side. |
| D10 | Arcane Study for Rare spells: 250 Cr per XP, Arcana roll, cost scaled by result. | None (see Chapter 16, M2). | Missing. |
| D11 | XP awards: 10 per ordinary Session, 15 for the final Session of a storyline. | Player enters `xp_gained` rows. | GM-side. |

## Questions for the author or Kameron

1. Train a Skill stops at 99% in Volume II; the 2026-12-19 ruling (Todo 42) caps at 90. Which stands?
2. Add an attribute (Focused Training) reason to the XP Ledger?

## Validation checklist

Use these as the pass conditions when the matching changes are built.

- [ ] The Event modifier uses the best security package only.
- [ ] Skill improvement cap matches the ruling on D5.
- [ ] The XP Ledger can record Focused Training.
