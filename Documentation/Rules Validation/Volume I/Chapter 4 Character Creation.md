# Volume I, Chapter 4: Character Creation — sheet validation

**Source:** *Ghost of Arcadia Core Rules, Volume I: Characters and City*, First Edition, P09 Word-compatible export received 2026-12-21 (superseded by Revision 1.2). Chapter 4, printed pages 55–81 by the book's contents page.  
**Compared against:** `Tetsemi/Ghost`, branch `Claude`, commit `dc8b78c` (2026-12-19).  
**Revision 1.2 (2026-12-26):** the base from now on (`Source/Ghost-of-Arcadia-Volume-I-Characters-and-City-v1.2.docx`); this chapter starts on printed page 58. What it changed in this chapter is in [Revision 1.2 Changes](Revision%201.2%20Changes.md#chapter-4--character-creation). The rows below compare the P09 export with the sheet at `dc8b78c` and were not re-checked against today's sheet; many have been built since, so read the Todo list for their state.  
**Sheet areas:** `registerStatHandler`, `recalcMov`, the skill pool workers (`skillPoolRulesV2`), `perkDataMap`, `flawDataMap`, `registerFlawSummaryWatcher`, `debtTierDataMap`, the XP Ledger, the creation lock.

Statuses: **Matches** — book and sheet agree. **Differs** — both have it and disagree. **Missing** — the book has it and the sheet has nothing. **Conflicts** — the book disagrees with an earlier ruling or deliberate sheet behaviour. **Confirm** — not settled by reading the code; check in the sandbox or ask. **GM-side** — table procedure the sheet does not need to model.

Nothing in this document has been changed on the sheet.

## Summary

Most of this chapter was reviewed against an earlier draft (Todo, Core Rules Review, "Chapter 4 — Becoming a Ghost", paused 2026-12-16 waiting for this edition). The First Edition confirms almost everything the sheet already does: attribute pools and limits, HP and Strain rounding, the Build and Damage Bonus table, the Career and Background pool `(EDU × 3) + 80`, the Personal pool `INT × 2`, the 75% creation cap, 30 Foundational XP plus up to 10 from Flaws, the two-selection Perk/Flaw limit, Ally and Debt tiers, and 20,000 starting credits. All 19 Perks and 15 Flaws match the sheet on name and XP.

Three rules disagree with the sheet: the **free Career Talent** credit, the **Speed Rating** formula, and the **Mundane bonus trained Skill**. Perk and Flaw rules text has been tightened in ten entries.

## Rules that bear on sheet code

| # | Rule (book) | Sheet today | Status |
|---|---|---|---|
| C1 | Origin: Mundane 480 points (260/220, 220/260 or 240/240); Awakened 430 (230/200 or 200/230). | Matches (earlier review). | Matches. |
| C2 | Attribute limits: STR, CON, DEX, POW, APP minimum 15; INT and EDU 40; SIZ 35 (Veyra 25, Khadra 45); creation maximum 80, advancement 90; **increments of 5**. | `stats[x].base` floors match all eight ancestries; `attributeCeilings = { creation: 80, advancement: 90 }`. | Matches. **Confirm** the sheet flags a value that is not a multiple of 5. |
| C3 | **Mundane characters receive one additional trained non-magical Skill**, chosen at Step 3; it is not eligible for the Career and Background pool unless that list also has it. | No Mundane bonus Skill found in the worker or markup. | **Missing** (confirm before building; the free Other skill slots may be how players record it). |
| C4 | Step 7 pools: Career and Background `(EDU × 3) + 80`, Personal `INT × 2`; Personal points may go on a magical Skill only if it is trained; forbidden Skills take no points at creation; 75% cap (Language (Own) exempt); unspent points are lost. | `skillPoolRulesV2` for new characters (stamp `skill_pool_rules = "2"`); creation cap enforced until the lock. | Matches. Todo 40 (Step 7 restrictions audit) is still open. |
| C5 | HP = (CON + SIZ) ÷ 5 up; Strain = (POW + CON) ÷ 5 up; Vitality = natural POW − Load; Luck = 3d6 × 5, range 0–95; Arcane Capacity = Vitality (Awakened only). | All computed as written; Luck entered by the player. | Matches. **Confirm** Luck is clamped or flagged above 95. |
| C6 | **Speed Rating = (DEX + Athletics%) ÷ 10, rounded down, maximum 14.** Used only in the optional pursuit playtest; "It does not change combat movement." Cyberleg bonuses count within the cap. | `recalcMov` writes `mov` from DEX **lowered by the Bloodied, Tired and Major Wound penalties** (capped −20), and labels it MOV. | **Differs.** The book's formula takes no condition penalty. Also confirm whether the field should read "Speed Rating". |
| C7 | Build and Damage Bonus by STR + SIZ, +1 Build and +1d6 per further 80 points past 364. | Table matches, plus one extension band (445–524); writes nothing above 524. | Matches (adversary-only gap noted earlier). Revision 1.2 states the rule from 444 with no upper limit (Todo 95). |
| C8 | 30 Foundational XP; Flaws add at most 10; Perks and Flaws together at most two selections; Perks only at creation. | Enforced (`registerFlawSummaryWatcher`, creation lock). | Matches. Removing a Perk or Flaw in play is still a pending design (ruled 2026-12-19). |
| C9 | Foundational XP buys: +1 Skill point per XP (trained Skills, no roll), spells, Career and Ancestry Talents, Allies (5/10/20), credits (1 XP per 500 Cr), Perks. | Ledger options include `xp_skill`, `xp_spells`, `xp_credits` and `xp_allies`. | Matches in shape; the ledger takes the XP amount the player enters. |
| C10 | **Your first Career does not automatically grant a Career Talent.** Career Talents are bought with Foundational XP in Step 9. (Ancestry still gives one free Tier 1 Talent.) | The primary career total starts at **−5** (`let talentXpSpent = -5;`), crediting a free Tier 1 Career Talent; this dates from 2025-06. The Ancestry −10 credit matches the book. | **Conflicts.** Needs a ruling; removing the credit changes XP remaining on existing characters. |
| C11 | Spells at creation: bought with Foundational XP only, and only when starting in an Arcane Career. | `careerSpellXp` grants 30 Spell XP to a primary Arcane career. | **Conflicts**; the Todo list holds two 2026-12-09 answers on this (one removes the 30, held for the spell migration; one keeps it). See Volume II Chapter 16, M1. |
| C12 | Two starting Contacts (one Background, one Career); Allies are bought with Foundational XP (Minor 5, Moderate 10, Major 20) and tier increases cost no XP. | Allies section pending (overview); XP → Allies on the Ledger. | Matches the 2026-12-19 rulings. |
| C13 | One optional Debt (Minor +5,000, Moderate +15,000, Major +30,000); not allowed with Blood Debt. | `debtTierDataMap` 5,000 / 15,000 / 30,000; Blood Debt blocks Debt. | Matches. |
| C14 | 20,000 starting credits; Background and Career kits are granted, not deducted; begin play at full final HP and Strain after creation purchases. | 20,000 limit enforced until the lock. | Matches. |

## Perks and Flaws: rules text

Name and XP agree for every entry. The descriptions below differ in substance from the sheet text (the others agree word for word or nearly so).

| Entry | What the book adds or changes |
|---|---|
| Combat Veteran | Waives the **3 Strain for a second Reaction** used to Dodge or Fight Back; the sheet text says "without paying its strain cost" and "in a turn" rather than "of the Round". |
| Final Stand | Use only when the reduction would make you Unconscious now; if another effect keeps you conscious, keep Final Stand for later. |
| Last Clear Thought | Declare before consequences; excludes Fumbles and rolls already rerolled by an ability; the Chapter 9 reroll limits apply. |
| Linguist | The language is trained at a **minimum of 75%**; restricted languages need approval; no extra skill points. (`perk_linguist_sp` already writes 75.) The sheet text lacks these lines. |
| Resilient Frame | Applies **after Soak and before It's Only a Scratch or Temporary HP**, minimum 0; one direct reduction choice unless stacking is allowed. |
| Tactical Instinct | Declared before Initiative once per Session; in Round 1 every user acts first **in Initiative order**, then everyone else; no extra turn. The sheet text says "you act first … normal initiative resumes after your action". |
| Addiction, Major | Tracked substance addiction starts at 5 points (Major) or 3 (Minor); escalation grants no XP; behavioral vices are not substance addictions. |
| Addiction, Minor and Compulsive Gambler | The 1d6 Strain loss on resisting is **involuntary** and uses normal overflow. |
| Cyber Rejection | Now an **optional playtest** Flaw (+5, only if the Guide agrees): +1 Load per implant with a positive Vitality cost, no surgery roll. The sheet text describes extra Vitality and harder installation. |

## Questions for the author or Kameron

1. Free Career Tier 1 Talent: the book gives none; the sheet credits 5 XP. Remove the credit (existing characters would see XP remaining drop by 5)?
2. Speed Rating: drop the condition penalty from the formula, and rename MOV to Speed Rating?
3. Mundane bonus trained Skill: add a dedicated pick, or use the free Other skill slots?
4. Spell XP at creation: which 2026-12-09 answer stands (see Volume II Chapter 16, M1)?
5. Update the Perk and Flaw description text to the book wording (ten entries)?

## Validation checklist

- [ ] Attribute floors and ceilings, pools and derived formulas match C1 to C7.
- [ ] A new character's Career Talent XP starts at the ruled credit (0 by the book).
- [ ] Speed Rating ignores condition penalties.
- [ ] A Mundane character can record one bonus trained non-magical Skill.
- [ ] Perk and Flaw names, XP and text match the book.
