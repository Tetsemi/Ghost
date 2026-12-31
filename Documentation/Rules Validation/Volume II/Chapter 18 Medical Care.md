# Volume II, Chapter 18: Medical Care — sheet validation

**Source:** *Ghost of Arcadia Core Rules, Volume II: Field Reference*, First Edition (title page dated March 2026), Word-compatible export received 2026-12-21. Chapter 18, printed pages 353–398 by the book's contents page.  
**Compared against:** `Tetsemi/Ghost`, branch `Claude`, commit `dc8b78c` (2026-12-19).  
**Sheet areas:** `medtechDataMap`, `strainCompoundsDataMap`, the Major Wound threshold and count, the Full Rest button.

Statuses: **Matches** — book and sheet agree. **Differs** — both have it and disagree. **Missing** — the book has it and the sheet has nothing. **Conflicts** — the book disagrees with an earlier ruling recorded in the Todo list. **Confirm** — not settled by reading the code; check in the sandbox or ask. **GM-side** — table procedure the sheet does not need to model.

Nothing in this document has been changed on the sheet. It records what the book says against what the code does today, so each item can be ruled on and fixed in its own delivery.

## Summary

Chapter 18 introduces two pieces of state the sheet does not hold: **Healing Saturation** (three boxes, cleared by a Full Night's Rest) and **per-wound Major Wound records** (Severity, location, recovery track). Several item effects also changed from what the sheet prints: StimPax healing, Trauma Patch scope, NanoClot scope and the strain-compound dose limit.

Coverage tiers (Lifeline Priority Bronze to Platinum Plus), clinic and street-doc price lists, limb and organ replacement, addiction and Veil Corruption treatment are service prices and procedures for the Guide; they need no code unless Kameron wants a medical cost row in the Money Ledger.

## Rules that bear on sheet code

| # | Rule (book) | Sheet today | Status |
|---|---|---|---|
| H1 | **Healing Saturation**: three boxes. Medicine Field Treatment, a StimPax that restores HP and Restoration magic each fill one. A fully saturated patient regains no HP from them (other effects still apply). First Aid, Recovery Care, natural recovery, Trauma Patches, NanoClot, Temporary HP and strain compounds never fill a box. All three clear after a qualifying **Full Night's Rest**. | No saturation tracker. `medtechDataMap` carries `ticks_saturation` on the two StimPax rows only. | **Missing.** Three checkboxes beside HP, cleared by the Full Rest button, would cover it. **Built 2026-12-31 (Todo 69):** the Tracker's three Healing Saturation pips; a StimPax or a Field Treatment kit's Medicine roll used on yourself fills one when it restores HP, a full track blocks the HP, Full Rest clears them. Restoration spells are Todo 187. |
| H2 | First Aid: Action, Engaged range, one hand free; one HP-restoring treatment per patient per Scene; heals only HP lost **this Scene**. Results: Regular 1d6, Hard 1d6+1, Extreme 1d6+2, Critical 1d6+4 (all stop Bleeding); Fumble 1 HP damage. QuickPatch +20%; self-treatment 1 penalty die; Engaged patient 1 penalty die; at most 2. | First Aid is a plain skill roll. | Not modelled. A result-to-healing readout on the First Aid roll would help. |
| H3 | Medicine Field Treatment: needs a kit or facility; one per patient per Scene; fills one Saturation box. Results: Regular 1d8, Hard 1d8+2, Extreme 1d8+4, Critical 1d8+6; Fumble 1 HP damage. Combat Medkit +20%. | Plain skill roll; `combat_medkit` stores `skill_bonus_pct: 20`. | Bonus matches; healing not modelled. **Built 2026-12-31 (Todo 69):** a Combat Medkit or Field Surgery Kit Medicine roll used on yourself heals by result and fills a box, once per Scene; a Fumble costs 1 HP. |
| H4 | **Basic StimPax 1d4+2, Advanced 1d4+4**; both stop Bleeding; Advanced also removes Stunned **or** restores 1 Strain at 0 Strain. One per patient per Scene; a repeat dose on a Dying patient only stabilizes. Skilled administration by another (First Aid roll) gives maximum HP (6 or 8); Extreme or Critical also skips the Saturation box. | `heal_roll` `1d6` and `1d8`; Advanced text says "Remove Stunned or Exhausted". | **Differs** on the dice and the Advanced benefit. **Built 2026-12-31 (Todo 57):** `heal_roll` 1d4+2 and 1d4+4 and the effect text follow the book; Skilled administration is still not on the sheet. |
| H5 | **Trauma Patch** stabilizes a Dying patient without a roll; after the encounter a Hard CON roll removes one **Minor or Moderate** Major Wound; one attempt per wound between Full Night's Rests; does not stop Bleeding. | Effect text: "Hard CON roll to remove Major Wound. One attempt per 24 hours." | **Differs**: missing the Minor/Moderate limit and the per-wound, per-rest timing. **Built 2026-12-31 (Todo 57):** the effect text follows the book. |
| H6 | **NanoClot Injector** ends **Bleeding** only (not Poisoned, Burning or other ongoing damage), no roll. | Effect text: "Stops all ongoing HP loss effects", `roll_required: "first_aid"`. | **Differs.** **Built 2026-12-31 (Todo 57):** the effect text follows the book and `roll_required` is null. |
| H7 | Natural recovery is 1 HP (field), 2 HP (shelter) or 4 HP (clinic) per day, plus Recovery Care (Medicine, +1 to +4 HP once a day). A Sterile Field Emitter adds +1 HP to natural recovery in non-clinical conditions, one Charge per rest period, 5 Charges. | `sterile_field_emitter` effect matches (+1 HP, 5 charges); price 250 Cr against the book's 1,500 Cr. Natural recovery itself is not computed. | Item matches except price. Daily recovery is not modelled. |
| H8 | **Strain compound doses** count across all compounds: at most **three since the last Full Night's Rest**, and a second administration in the same Scene triggers an overdose check. CryoChill counts as two. Limits are safety thresholds, not prohibitions. | Per-compound `daily_limit` (Ghostline 3, PsyTranz 3, CryoChill 1, none on AdrenaPatch); Full Rest resets each row's counter. | **Differs.** The limit is one shared count, not one per compound. **Built 2026-12-31 (Todo 57):** `daily_limit` is gone and the column shows Doses (`dose_count`, CryoChill 2), ruled by Kameron 2026-12-31; counting the shared limit is Todo 69. **Built 2026-12-31 (Todo 69):** the shared count, the per-Scene flag and the Overdose CON check, applied by the Use button. |
| H9 | Major Wound Severity bands: 01–50 Minor, 51–65 Moderate, 66–75 Serious, 76–95 Severe, 96–99 Catastrophic, 100+ Total Destruction (Crippled). Recovery tracks by Severity: clinic 3,500 Cr per wound; street doc 1,750 Cr; field recovery or untreated (Minor and Moderate only, one week, CON). | `major_wounds` count only. | **Missing** per-wound record (shared with Chapter 15, C9). **Built 2026-12-30 (Todo 70):** `majorWoundDataMap` and one row per wound on the Tracker tab; the Crippled effects are Todo 184. |
| H10 | Only a Medicine check or a Talent clears a Major Wound (ruled 2026-12-19). | Recorded in the Todo list. | The book also lets clinics, street docs, rest tracks and the Trauma Patch clear wounds. **Confirm** the 2026-12-19 ruling still stands against this chapter. |

## Questions for the author or Kameron

1. Add the three Healing Saturation boxes, cleared by Full Rest?
2. Strain compounds: replace per-compound daily limits with one shared count of three since the last Full Night's Rest?
3. Per-wound Major Wound records (Severity, location, track): new repeating section, or keep the count?
4. The 2026-12-19 ruling says only a Medicine check or a Talent clears a Major Wound; this chapter adds clinics, street docs, rest tracks and the Trauma Patch. Does the ruling stand?
5. Volume II says Full Night's Rest; the sheet says Full Rest. Same rest?

## Validation checklist

Use these as the pass conditions when the matching changes are built.

- [x] StimPax, Trauma Patch and NanoClot effects match 18.4 and Chapter 11 (2026-12-31, Todo 57; `test_medical_gear.js` A).
- [ ] Saturation boxes, if added, clear on Full Rest.
- [ ] The strain compound dose count, if changed, is shared across compounds and reset by Full Rest.
