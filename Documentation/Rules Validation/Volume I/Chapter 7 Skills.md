# Volume I, Chapter 7: Skills — sheet validation

**Source:** *Ghost of Arcadia Core Rules, Volume I: Characters and City*, First Edition, P09 Word-compatible export received 2026-12-21 (superseded by Revision 1.2). Chapter 7, printed pages 210–226 by the book's contents page.  
**Compared against:** `Tetsemi/Ghost`, branch `Claude`, commit `dc8b78c` (2026-12-19).  
**Revision 1.2 (2026-12-26):** the base from now on (`Source/Ghost-of-Arcadia-Volume-I-Characters-and-City-v1.2.docx`); this chapter starts on printed page 216. What it changed in this chapter is in [Revision 1.2 Changes](Revision%201.2%20Changes.md#chapter-7--skills). The rows below compare the P09 export with the sheet at `dc8b78c` and were not re-checked against today's sheet; many have been built since, so read the Todo list for their state.  
**Sheet areas:** `skillDataMap`, the skill total worker, the XP Ledger.

Statuses: **Matches** — book and sheet agree. **Differs** — both have it and disagree. **Missing** — the book has it and the sheet has nothing. **Conflicts** — the book disagrees with an earlier ruling or deliberate sheet behaviour. **Confirm** — not settled by reading the code; check in the sandbox or ask. **GM-side** — table procedure the sheet does not need to model.

Nothing in this document has been changed on the sheet.

## Summary

Base values agree with `skillDataMap` for every Skill except **Pilot (Mech/Walker)** (book 01%, sheet 5%). The differences are in names, specialisations and categories, plus three rules the sheet does not model: the Mundane bonus trained Skill, the XP price of an improvement attempt, and the 99% advancement ceiling.

## Rules that bear on sheet code

| # | Rule (book) | Sheet today | Status |
|---|---|---|---|
| S1 | Pilot (Mech/Walker) base **01%**. | `pilot_mech_walker.base: 5`. | **Differs.** |
| S2 | Dodge begins at half DEX, rounded down; Language (Own) begins at natural EDU; both bases are recorded once at creation and do not follow later Attribute changes. | Dodge base = `floor(DEX / 2)` recomputed from current DEX; Language (Own) = EDU when stamped `language_own_rules = "1"`. | **Confirm**: the book freezes both bases at creation, the sheet recomputes them. |
| S3 | Improvement attempt: pay **5 XP (trained) or 10 XP (untrained)** before rolling; roll above the permanent rating for +1d10 (rerolling 1s and 2s), otherwise +2; **stop at 99%**. | `xp_skill_roll` ledger rows take whatever XP the player enters; skill totals capped at 90 after the lock (Todo 42). | **Differs / Conflicts**: the cost is not enforced, and the 99% ceiling conflicts with the 90% ruling (also Volume II Chapter 19, D5). |
| S4 | Forbidden Lore and Magic begin at 00% and need permission; a natural 01 never grants access. | Bases 0. | Matches. |
| S5 | Science specialisations: **Alchemy**, Biology, Chemistry, Engineering, Physics. Anthropology and Archaeology are separate Skills. | Biology, Chemistry, Engineering, Physics; Anthropology and Archaeology are labelled "Science (Anthropology)" and "Science (Archaeology)". | **Differs**: no Science (Alchemy); two labels read as Science specialisations. |
| S6 | Perform examples: Dance, Instrument, **Oration**, **Singing**, Impersonation. | Acting, Dance, Impersonation, Instrument, Ritual, Vocal. | **Differs** in names. Perform is "Specify", so the sheet's set is a choice; confirm Oration/Singing against Vocal and whether Acting and Ritual stay. |
| S7 | Etiquette examples: Corporate, Magi Houses, Street Crews, Draevi Clans, Kitsu Den-lines. | Fourteen fixed Etiquette skills (nine ancestries, Corporate, High Society, Magi, Military, Underworld, Other). | Compatible ("Specify"); labels differ (Street Crews vs Underworld). |
| S8 | Tradecraft is free-form (Culinary Arts, Inkwork, Holo Design …), category Technical or Social. | Three fixed: Creative, Labor, Media; group `knowledge`. | Compatible; group differs. |
| S9 | Categories: Insight is **Social**; Sleight of Hand and Listen are Survival; Tradecraft is Technical or Social. | Insight in group `survival`; Tradecraft in `knowledge`. | **Differs** in grouping (affects the skill-group headings only). |
| S10 | Skill names: **Drive (Ground Vehicles)**, **Pilot (Aircraft)**, **Pilot (Water Vehicles)**, **Archanotech**, **Throw**, **Unarmed**. | Labels "Drive Auto", "Pilot Aircraft", "Pilot Watercraft", "Arcanotech", "Thrown Weapon", "Unarmed Combat". | **Labels differ.** Change translation values only; keys stay. |
| S11 | Mundane characters get one additional trained non-magical Skill (see Chapter 4, C3). | Not found. | **Missing.** |
| S12 | Pushing a Skill roll costs 2 Strain and follows 9.5. | No Push button. | GM-side. |

## Questions for the author or Kameron

1. Pilot (Mech/Walker) base: 1% as the book says?
2. Science (Alchemy): add it? Relabel Anthropology and Archaeology without the Science prefix?
3. Perform specialisations: Oration and Singing, or keep Acting, Ritual and Vocal?
4. Should Dodge and Language (Own) bases freeze at creation as the book says?
5. Skill ceiling: 99% (both volumes) or 90% (Todo 42)?
6. Enforce 5 / 10 XP per improvement attempt on the Ledger?

## Validation checklist

- [ ] Every skill base matches the book (Pilot (Mech/Walker) 1%).
- [ ] Labels match the book's skill names; keys unchanged.
- [ ] Improvement cost and ceiling follow the ruling.
