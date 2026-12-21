# Volume II, Chapter 17: Slicing the ArcNet — sheet validation

**Source:** *Ghost of Arcadia Core Rules, Volume II: Field Reference*, First Edition (title page dated March 2026), Word-compatible export received 2026-12-21. Chapter 17, printed pages 324–352 by the book's contents page.  
**Compared against:** `Tetsemi/Ghost`, branch `Claude`, commit `dc8b78c` (2026-12-19).  
**Sheet areas:** `omnidecksDataMap`, the CortexNode entries in `neuralwareDataMap`, the `slicing` skill.

Statuses: **Matches** — book and sheet agree. **Differs** — both have it and disagree. **Missing** — the book has it and the sheet has nothing. **Conflicts** — the book disagrees with an earlier ruling recorded in the Todo list. **Confirm** — not settled by reading the code; check in the sandbox or ask. **GM-side** — table procedure the sheet does not need to model.

Nothing in this document has been changed on the sheet. It records what the book says against what the code does today, so each item can be ruled on and fixed in its own delivery.

## Summary

Slicing is a Guide-run procedure (Access Roll, Baseline Scan, Execution Loop with Escalation, Disconnect, System Overrun and the Consequence Ladder), so almost nothing here needs sheet code. What the sheet does carry — the OmniDeck ratings, the CortexNode implants, the Slicing skill and vehicle Security Ratings — is listed below. The OmniDeck Reference table in this chapter repeats the Chapter 11 catalog, and both agree with `omnidecksDataMap` on Stability, Program Slots and Mod Slots.

## Rules that bear on sheet code

| # | Rule (book) | Sheet today | Status |
|---|---|---|---|
| S1 | Every OmniDeck has Stability, Program Slots and Mod Slots; Escalation at or above **current** Stability causes System Overrun. | `stability`, `program_slots`, `mod_slots` on `omnidecksDataMap`. | Ratings match. |
| S2 | **Stability loss persists** between runs; at 0 the deck is destroyed; restoring costs 5,000 Cr a point (field repair: Hard Archanotech, one point per Scene). A CortexNode at 0 Stability also deals 10 Strain once and shuts down the Neural Link. | Only maximum Stability is stored. | **Missing:** a current-Stability field on the deck row. |
| S3 | Programs are loaded into Program Slots before a run and cannot be swapped during it; Deck Mods are permanent. Expanded Buffer Matrix +1 maximum Stability. | No Programs or Deck Mods catalog. | **Missing** (see Chapter 11, E7). |
| S4 | Implanted decks (CortexNode Mk1 to Mk3) carry their own Stability, Programs and Mods and a Bonus Die on the initial Network Access roll. | Ratings held in effect text only; Mk2 and Mk3 differ from the book. | **Differs** (see Chapter 12, C6a). |
| S5 | Network Slicing uses the **Slicing** skill; standalone systems, bots, drones and vehicles use the **Security Contest** (the system resists on a matching or better tier, unlike spells). Technomancy uses the same contest. | `slicing` skill exists. | Matches. |
| S6 | Security Rating bands and typical vehicle SRs; (H) marks Hardened systems. [Hardened] spells and talents may target them with a penalty die. | Vehicles store `defense` / `defense_hardened` (see Chapter 14, V2). | Rename to SR when the vehicle catalog is rebuilt. |
| S7 | Remote DataPort Relay, Hardline Tap, Splice Relay Projector and Splice Rounds are the connection tools. | None (all new in Chapter 11). | **Missing** items. |

## Questions for the author or Kameron

1. Track current OmniDeck Stability on the deck row?
2. CortexNode Mk2 and Mk3 ratings: take the book's values?

## Validation checklist

Use these as the pass conditions when the matching changes are built.

- [ ] OmniDeck ratings match the OmniDeck Reference table.
- [ ] Current Stability, if added, survives sheet reopen and resets only by repair.
