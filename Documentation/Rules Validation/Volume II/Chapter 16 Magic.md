# Volume II, Chapter 16: Magic — sheet validation

**Source:** *Ghost of Arcadia Core Rules, Volume II: Field Reference*, First Edition (title page dated March 2026), Word-compatible export received 2026-12-21. Chapter 16, printed pages 308–323 by the book's contents page.  
**Compared against:** `Tetsemi/Ghost`, branch `Claude`, commit `dc8b78c` (2026-12-19).  
**Sheet areas:** `spellOffSchoolPenalty`, `careerSpellXp`, the Arcane Capacity write in `registerStatHandler`, `magic_universal_mdr`.

Statuses: **Matches** — book and sheet agree. **Differs** — both have it and disagree. **Missing** — the book has it and the sheet has nothing. **Conflicts** — the book disagrees with an earlier ruling recorded in the Todo list. **Confirm** — not settled by reading the code; check in the sandbox or ask. **GM-side** — table procedure the sheet does not need to model.

Nothing in this document has been changed on the sheet. It records what the book says against what the code does today, so each item can be ruled on and fixed in its own delivery.

## Summary

Chapter 16 holds the casting rules only; the spell catalog stays in *The Ghost's Guide to the Arcane*, so `spellDataMap` cannot be checked against this volume. The sheet already follows most of the chapter, including the 2026-12-09 Universal ruling and the 2026-12-19 Primary Arcane School ruling. One rule needs a decision: **spells at creation are bought with Foundational XP alone**, which removes the 30 Spell XP the sheet still grants to a primary Arcane career. The Todo list holds two conflicting 2026-12-09 answers on this (see M1).

## Rules that bear on sheet code

| # | Rule (book) | Sheet today | Status |
|---|---|---|---|
| M1 | **At creation, buy eligible spells with Foundational XP alone.** No separate spell pool is mentioned in either volume (Volume I Step 9 says the same). | `careerSpellXp` grants 30 Spell XP to a primary career of type `arcane`; `spell_xp_remaining` / `spell_xp_spent` track it. | **Conflicts with the sheet.** The Todo list records two 2026-12-09 answers: one (Core Rules Review) says to use the shared 30 Foundational XP and remove the separate 30, held for the spell migration; the other (line 159) says the code already matches a ruling that a primary Arcane career grants 30. The book agrees with the first. Needs Kameron to say which stands; removing the pool needs a ledger migration for characters who spent it. |
| M2 | Spells learned in play: Common 100 Cr per total XP, no Action or check; Rare 250 Cr per total XP, one Downtime Action and an Arcana check (Fumble pays base; Failure 150%; Success 100%; Hard 75%; Extreme or Critical 50%). Arcane Workspace: +10% and −30% credits once. | Spell XP is recorded; credits are not. | Not modelled. The Money Ledger could take a "spell study" row type. |
| M3 | Primary School: the first Arcane Career fixes it. Secondary School (each later Arcane Career): +2 XP Common, +5 XP Rare, **+1 Strain** to cast. Universal: neither surcharge. | `spellOffSchoolPenalty` adds 1 Strain for any school but the declared Primary and Universal (`difftest_offschool.js`). | Matches. The sheet takes the Primary from the player's declaration (ruled 2026-12-19), which is compatible. |
| M4 | **Check permission first**: casting needs access to the school through an Arcane Career; a natural 01 cannot grant access to an untrained school. | Any learned spell row rolls its school's Magic skill. | **Confirm** whether the sheet should stop a spell from a school the character has no Arcane Career for. |
| M5 | Universal spells use the **highest eligible raw** Magic skill, chosen before modifiers. | `magic_universal_mdr = max(nine schools) + base`. | Matches the 2026-12-09 ruling. "Eligible" may exclude untrained schools; low base values make this harmless in practice. |
| M6 | Arcane Capacity = Vitality (natural POW − Cyberware Load, minimum 0). The AC costs of prepared spells cannot exceed it; if Capacity drops, unprepare spells to fit. Change preparation freely in Downtime or after a Full Night's Rest. | `ac` written in `registerStatHandler` from `vitality`; Mundane get 0. | Matches. **Confirm** the sheet warns when prepared AC exceeds Capacity. |
| M7 | Strain: pay Strain, then real HP for the excess; voluntary payment bypasses protection and cannot cause a Major Wound; a variable cost is rolled only after committing. Deep Reserves −2 (minimum 1); add +1 for a Secondary spell; add +1 more for an Elemental spell lacking the chosen tag where elemental commitment applies. | Spell roll shows the cost plus the off-school +1. | Matches for off-school. The elemental-commitment +1 is talent-driven; **confirm** it is applied wherever the Stormweaver commitment exists. |
| M8 | Casting while a threatening enemy is at Engaged range: **1 penalty die** unless the spell is [Close-Cast]. | Not applied. | Not modelled (no range state on spell rows). |
| M9 | One non-Reaction spell per turn and one Reaction spell per Round. One [Concentration] effect at a time. | Not tracked. | GM-side. |
| M10 | Targeted spells use Dodge and the normal Critical Hit rules (Non-Impaling by default: maximize base; Impaling: max base plus normal). Contested and Uncontested spells get no Critical damage. | Spell roll fields (`test_spell_roll_fields.js`). | **Confirm** the spell roll offers extreme damage only for Targeted spells, and uses the Impaling form only where the spell says so. |
| M11 | Spell tags: [V], [Concentration], [Close-Cast], [Ritual], [AoE], [Targeted], [Hardened], [Resonant] (+1d4 against spirits and Veil entities), [Subtle]. Shaping an AoE costs 1 penalty die. | Tags come from the spell catalog. | **Checked 2026-12-21** against the Ghost's Guide to the Arcane: the tags agree on all 248 current spells, as do name, school, AC, XP, Strain and Rarity. The Guide's Range, Duration, Type and Resistance texts that fit none of the sheet's keys were stored blank (Todo items 25 and 91). |

## Questions for the author or Kameron

1. Spells at creation from Foundational XP alone (both volumes). The Todo list has two 2026-12-09 answers, one removing the 30 Spell XP and one keeping it. Which stands?
2. Should the sheet stop a spell row from rolling a school the character has no Arcane Career for?

## Validation checklist

Use these as the pass conditions when the matching changes are built.

- [ ] Off-school +1 Strain applies to every school but the Primary and Universal.
- [ ] Universal rolls the highest raw Magic skill.
- [ ] Prepared spell AC cannot exceed Arcane Capacity without a warning.
- [ ] Spell XP pool matches whichever ruling stands on M1.
