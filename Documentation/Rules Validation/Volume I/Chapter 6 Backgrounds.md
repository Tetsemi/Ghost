# Volume I, Chapter 6: Backgrounds — sheet validation

**Source:** *Ghost of Arcadia Core Rules, Volume I: Characters and City*, First Edition, P09 Word-compatible export received 2026-12-21 (superseded by Revision 1.2). Chapter 6, printed pages 188–209 by the book's contents page.  
**Compared against:** `Tetsemi/Ghost`, branch `Claude`, commit `dc8b78c` (2026-12-19).  
**Revision 1.2 (2026-12-26):** the base from now on (`Source/Ghost-of-Arcadia-Volume-I-Characters-and-City-v1_2.docx`); this chapter starts on printed page 193. What it changed in this chapter is in [Revision 1.2 Changes](Revision%201.2%20Changes.md#chapter-6--backgrounds). The rows below compare the P09 export with the sheet at `dc8b78c` and were not re-checked against today's sheet; many have been built since, so read the Todo list for their state.  
**Sheet areas:** `backgroundDataMap`.

Statuses: **Matches** — book and sheet agree. **Differs** — both have it and disagree. **Missing** — the book has it and the sheet has nothing. **Conflicts** — the book disagrees with an earlier ruling or deliberate sheet behaviour. **Confirm** — not settled by reading the code; check in the sandbox or ask. **GM-side** — table procedure the sheet does not need to model.

Nothing in this document has been changed on the sheet.

## Summary

All 13 Backgrounds match the sheet on trained-skill lists, starting kit options and Contact options. Feature rules text matches for ten of them. Three Features carry a **different name** in the book, and one Feature's rules were tightened.

| Background | Book Feature | Sheet Feature | Status |
|---|---|---|---|
| Media | **Shape the Story** | Control the Narrative | Rename; rules text identical. Label change only (keep the keys). Note that *Control the Narrative* is also a Faceman talent name. |
| Streetborn | **Streetwise Instinct** | Read the Room | Rename; rules text identical. Label change only. |
| Survivor | **Against All Hardship** | Keep Moving | Rename; rules text identical. Label change only. |
| Laborer | Work Through It | Work Through It | **Rules changed**: the book calls it outcome conversion under Chapter 9, the Guide decides, and it cannot undo a Fumble or combine with a Push, ability reroll or Success Tier improvement. |

## Rules that bear on sheet code

| # | Rule (book) | Sheet today | Status |
|---|---|---|---|
| B1 | A Background grants **five** trained Skills chosen from its list, a Feature usable once per Session, one starting kit and one Contact. | `trained_skills` lists with `exclusive_skill_sets` for "choose one" families. | Matches. **Confirm** the sheet stops at five. |
| B2 | Devotee: Perform (**Ritual or Oratory**). | Perform (Ritual) or Perform (Vocal). | Chapter 7 lists *Oration* and *Singing* as Perform examples; the sheet has *Vocal* (see Chapter 7). Revision 1.2 prints Perform (Ritual or **Oration**); Kameron ruled on 2026-12-23 to keep Ritual or Vocal (Todo 145). |
| B3 | Privileged: Etiquette (High Society or **Ancestry**). | Etiquette (High Society) or any of the nine ancestry Etiquettes. | Matches. |
| B4 | Offworlder: Science (Physics or Engineering) or **Pilot (choose one)**. | Physics, Engineering and the three Pilot skills as options. | Matches. |
| B5 | Background trained Skills are eligible for the Career and Background pool. | Pool logic uses background and career lists. | Matches. |

## Questions for the author or Kameron

1. Rename the Media, Streetborn and Survivor Feature labels (labels only)?
2. Devotee: Perform (Oratory) — map to Perform (Vocal), or add Oration?

## Validation checklist

- [ ] Each Background offers its book list and allows exactly five picks.
- [ ] Feature names and text match.
