# Volume I, Chapter 2: New Arcadia at a Glance — sheet validation

**Source:** *Ghost of Arcadia Core Rules, Volume I: Characters and City*, First Edition, P09 Word-compatible export received 2026-12-21 (superseded by Revision 1.2). Chapter 2, printed pages 32–41 by the book's contents page.  
**Compared against:** `Tetsemi/Ghost`, branch `Claude`, commit `dc8b78c` (2026-12-19).  
**Revision 1.2 (2026-12-26):** the base from now on (`Source/Ghost-of-Arcadia-Volume-I-Characters-and-City-v1.2.docx`); this chapter starts on printed page 34. It changes no rule in this chapter; its new sidebars are listed under the editorial changes in [Revision 1.2 Changes](Revision%201.2%20Changes.md). The rows below compare the P09 export with the sheet at `dc8b78c` and were not re-checked against today's sheet; many have been built since, so read the Todo list for their state.  
**Sheet areas:** `districtDataMap`.

Statuses: **Matches** — book and sheet agree. **Differs** — both have it and disagree. **Missing** — the book has it and the sheet has nothing. **Conflicts** — the book disagrees with an earlier ruling or deliberate sheet behaviour. **Confirm** — not settled by reading the code; check in the sandbox or ask. **GM-side** — table procedure the sheet does not need to model.

Nothing in this document has been changed on the sheet.

## Summary

Chapter 2 describes the city by three broad bands — **the Core, the Midline, and the Periphery and Fringe** — and says outright that these "are not strict administrative divisions". It names almost none of the sheet's 36 districts: only Crossline Ward appears in this chapter, and across both volumes only Crossline Ward, Pinnacle Ward, Midlight, Kilnreach and Merchant's Row appear (each in passing). Several places the books name are not on the sheet: **Spindle Cross**, **Lowtown**, **Helion Spire**, **Weld District** and **Stratos Ward**. District statistics are deferred to the *Ghost Guide to New Arcadia*, which has not been supplied, so `districtDataMap` cannot be validated from these volumes.

## Rules that bear on sheet code

| # | Rule (book) | Sheet today | Status |
|---|---|---|---|
| G1 | Three urban bands: Core, Midline, Periphery and Fringe. | Eight zones: `arcology`, `ashfall`, `bay`, `core`, `fringe`, `midline`, `periphery`, `prestige`. | **Differs in model**, as the earlier review found ("deferred to the Lifestyle chapter"). Volume II Lifestyles also leaves district detail to the *Ghost Guide to New Arcadia*. Needs that book or a ruling. |
| G2 | Downtime events use five district **categories** (Lawless, Rough, Common, Patrolled, Corporate/Magi Ward), plus "Forgotten" districts (Volume II Chapter 19). | `dt_mod` per district. | See Volume II Chapter 19, D2. |
| G3 | Named places not on the sheet: Spindle Cross, Lowtown, Helion Spire, Weld District, Stratos Ward. | — | **Confirm** whether these are districts to add or neighbourhoods inside existing ones. |
| G4 | Blackshield, Lifeline, Heliodyne and the Council appear as institutions. | Referenced in translation text. | No sheet data needed. |

## Questions for the author or Kameron

1. Is the *Ghost Guide to New Arcadia* (district list and statistics) available? Without it `districtDataMap` cannot be checked.
2. Are Spindle Cross, Lowtown, Helion Spire, Weld District and Stratos Ward districts the sheet should have?

## Validation checklist

- [ ] Every district in the *Ghost Guide to New Arcadia* exists in `districtDataMap` with its zone and modifiers.
