# Volume I, Chapter 1: Welcome to New Arcadia — sheet validation

**Source:** *Ghost of Arcadia Core Rules, Volume I: Characters and City*, First Edition, P09 Word-compatible export received 2026-12-21 (superseded by Revision 1.2). Chapter 1, printed pages 16–31 by the book's contents page.  
**Compared against:** `Tetsemi/Ghost`, branch `Claude`, commit `dc8b78c` (2026-12-19).  
**Revision 1.2 (2026-12-26):** the base from now on (`Source/Ghost-of-Arcadia-Volume-I-Characters-and-City-v1.2.docx`); this chapter starts on printed page 17. It changes no rule in this chapter; its new sidebars are listed under the editorial changes in [Revision 1.2 Changes](Revision%201.2%20Changes.md). The rows below compare the P09 export with the sheet at `dc8b78c` and were not re-checked against today's sheet; many have been built since, so read the Todo list for their state.  
**Sheet areas:** the roll templates, `spellOffSchoolPenalty`, the XP Ledger.

Statuses: **Matches** — book and sheet agree. **Differs** — both have it and disagree. **Missing** — the book has it and the sheet has nothing. **Conflicts** — the book disagrees with an earlier ruling or deliberate sheet behaviour. **Confirm** — not settled by reading the code; check in the sandbox or ask. **GM-side** — table procedure the sheet does not need to model.

Nothing in this document has been changed on the sheet.

## Summary

Chapter 1 is the game's introduction: the d100 core mechanic, the Guide, the setting, the Awakened and the nine schools, Ghosts and crews, a typical job, tone, and table safety. It holds no catalog data. The mechanics it states in summary are covered in full by Chapters 4 and 9 and Volume II, and the sheet already follows them. The earlier review of this chapter (Todo, Core Rules Review, "Chapter 1 — COMPLETE") still holds; the items below are what the First Edition text changes.

## Rules that bear on sheet code

| # | Rule (book) | Sheet today | Status |
|---|---|---|---|
| W1 | Roll d100 at or under the relevant skill; how well you roll matters (Success Tiers). | Roll templates show Regular / Hard / Extreme / Critical / Fumble. | Matches (Fumble range: see Chapter 9, R2). |
| W2 | Nine schools, one Magic Skill each. The **first Arcane Career fixes the Primary School**; an Awakened character who starts in a Core Career gains learned spells only on entering an Arcane Career, and may then spend saved earned XP on spells and trained Magic Skills. | Primary Arcane School select is the player's declaration (ruled 2026-12-19). | Compatible. **Confirm** the sheet stops spell purchases for an Awakened character with no Arcane Career. |
| W3 | Universal spells belong to no school and need only learned-spell access. | `spellOffSchoolPenalty` exempts Universal. | Matches. |
| W4 | Reputation is "one of the few forms of currency the Ghost community controls" — described, with no mechanic. | XP → Reputation retired from the Ledger (ruled 2026-12-19). | Consistent: the book gives Reputation no XP cost. |
| W5 | The 2026-12-09 corrections are in: **Draevi** (no "Dravi" anywhere in Volume I), and Chapter 1 no longer implies a graded off-school cost. | — | Resolved in the book. |
| W6 | Safety tools (Session Zero, Lines and Veils, pause tool). | None. | Documentation only, as ruled earlier. |

## Questions for the author or Kameron

1. Should the sheet block spell purchases for an Awakened character who has no Arcane Career yet?

## Validation checklist

- [ ] Universal spells add no off-school Strain; every non-Primary school adds 1.
