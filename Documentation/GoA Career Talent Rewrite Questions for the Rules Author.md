# GoA Career Talent Rewrite: Questions for the Rules Author

Compiled 2026-12-08 after the Faceman migration (19 of 26 careers migrated). Sources: the delivery write-ups for Slicer, Investigator, Spirit Warden, Combat Engineer and Faceman, the career strain clarifications note, and the Todo list. Write-ups for the first six migrations (Arcane Gunslinger, Bioforged, Bladeweaver, Soul Forger, Icon, and the Codeweaver group) could not be found, so this list may be missing questions raised there.

## A. Talent tree rewrite

### Open (needs a ruling)

1. **Composite Strain (20 talents).** These are held blank until ruled. Which are the intended amounts?
   - "additional Strain" (13 talents): is it charged on top of the spell's own cost? Is it added to the spell's cost or charged separately when the box is ticked?
   - **Warded Advance** ("1–5 Strain"): does the player choose a number from 1 to 5?
   - **Hijack Protocol** ("None initially; 1 per additional round"): is the first round free?
   - **Tendon Drive** ("None / 2 Strain"): is the passive free and the Maneuver mode 2?
   - **Bonded Construct** and **Workshop Wisp** ("Frame / Wisp construction cost"): what are the amounts?
   - **Arc-Thread Override** ("2 Strain plus the spell's normal cost"): does the spell charge its own cost, with only the 2 belonging to the talent?
   - **Linked Restoration** ("+2 Strain"): is that an extra 2 or a flat 2?
   - Strain written as dice that is also composite: **Shared Resolve** (1d4 additional), **Unbound Power** (1d6 additional).
2. **Strain changes on existing talents (69).** Please confirm each is intended and not a transcription difference.
   - 26 talents gain a cost where they had none.
   - Fixed costs rise by 1 across whole families (Dreamshaper, Sigilbound, Veil Dancer, Vanguard).
   - Many 1d4 and 1d6 costs become 2d6.
   - 1d4 becomes a fixed 1 or 2 on many talents.
   - **Exploit Misjudgment** (Dreamshaper) goes from 1 Strain to none. Is it meant to be free?
3. **Per-use Strain (21 talents).** For At-will and "once on each of your turns" talents that carry Strain, is it charged every use, once per scene, or once on activation? I built these as scene counters, so please confirm. Spirit Warden's five At-will talents (Spirit Companion, Spirit Courtesy, Spirit Strike, Companion's Senses, Shelter the Displaced) are the ones in the sandbox now.
4. **Skill wording.** `affected_skill` lists a skill only where the description names it, so generic wording stays blank.
   - **Slicer:** 17 talents lost `slicing` because their text says "Access Rolls", "Active Actions" or "Overrun rolls". Should they keep `slicing`?
   - **Faceman:** Speak Their Language and Familiar Signals say "Etiquette check". I treated that as the whole Etiquette group. Is that right?
5. **Arcane Gunslinger Anchor Shot** is 1/Scene in the file, while the other capstones are 1/Session. I left it as written. Is that intended?
6. **Combat Engineer Breach and Advance** looks like the successor to **Deadzone Entry** (same gate, same trigger). I built it as retire plus add, which refunds Deadzone Entry's 10 XP. Is a rename intended instead?
7. **Faceman Dead Man Walking** costs 1d6 Strain with a session cadence. I kept it as the file lists it. Please confirm.
8. **Tags.** The file lists no tags for Combat Engineer, Faceman or 11 other unmigrated careers. The old tags are dropped on migration, as they were for Slicer and Investigator. Is that intended, or should tags be authored? The earlier dry run counted 214 new talents with no tag.

## B. Rules-document defects

9. "Dravi" in Chapters 1–2 against "Draevi" in Chapters 4–5. The sheet uses Draevi.
10. Chapter 1's "the further from their natural alignment, the more costly" implies a graded off-school cost. The rule is a flat +1 Strain.
11. The Casting Quick Reference (p.240) omits the +1 Strain. Its Universal row says "use best Magic skill", but p.37 says to use the school you trained in.
12. The Step 9 XP table says Ally cost "varies by tier (see Step 11)". The costs are in the Step 10 table.
13. The table of contents lists Chapter 5 at page 27. It should be about 56.
14. Step 7's skill pool `(EDU × 3) + 80` is outdated. The rule is `180 + (EDU × 2)`, and the worked examples and the "15 additional points" restatement also need fixing.

## C. Rules questions from the Todo list

15. **Major Wound threshold.** Should the sheet display ⌈max HP ÷ 2⌉, or is the checkbox the full extent?
16. **Spell XP.** All nine Arcane careers get 30 spell XP, but Step 9 says spells are bought from Foundational XP with no separate pool. Are Arcane characters meant to get both?
17. **Debt.** Please confirm the tier, holder and leverage fields, and the Blood Debt mutual exclusion. These are deferred.

For a first ruling pass, items 1–4 cover most of the volume. Items 5–8 are quick confirmations.
