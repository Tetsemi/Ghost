# Volume I, Chapter 6: Backgrounds — sheet validation

**Source:** *Ghost of Arcadia Core Rules, Volume I: Characters and City*, First Edition, Word-compatible export received 2026-12-21. Chapter 6, printed pages 188–209 by the book's contents page.  
**Compared against:** `Tetsemi/Ghost`, branch `Claude`, commit `dc8b78c` (2026-12-19).  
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
| B2 | Devotee: Perform (**Ritual or Oratory**). | Perform (Ritual) or Perform (Vocal). | Chapter 7 lists *Oration* and *Singing* as Perform examples; the sheet has *Vocal* (see Chapter 7). |
| B3 | Privileged: Etiquette (High Society or **Ancestry**). | Etiquette (High Society) or any of the nine ancestry Etiquettes. | Matches. |
| B4 | Offworlder: Science (Physics or Engineering) or **Pilot (choose one)**. | Physics, Engineering and the three Pilot skills as options. | Matches. |
| B5 | Background trained Skills are eligible for the Career and Background pool. | Pool logic uses background and career lists. | Matches. |

## Questions for the author or Kameron

1. Rename the Media, Streetborn and Survivor Feature labels (labels only)?
2. Devotee: Perform (Oratory) — map to Perform (Vocal), or add Oration?

## Validation checklist

- [ ] Each Background offers its book list and allows exactly five picks.
- [ ] Feature names and text match.
