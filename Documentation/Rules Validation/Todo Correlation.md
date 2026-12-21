# Rules Validation — correlation with the Todo list and open questions

Cross-reference of the two validation sets (`Volume I/`, `Volume II/`) against everything still open on branch `Claude` at `d492a2b` (2026-12-21):

- `Documentation/Todo list.md` — Bugs, Pending items 1 to 43, the Core Rules Review, Clean-up and Feature Request.
- `Documentation/GoA_Author_Questions_Discord.md` — questions still with the author (Q2, Q9 to Q19, Q23, Q24).
- `Documentation/GoA Career Talent Rewrite Questions for the Rules Author.md` — Part 2 follow-ups.

References: **V1 4/C10** means Volume I, Chapter 4, row C10; **V2 15/C1** means Volume II, Chapter 15, row C1; **T42** is Todo item 42; **Q13** is an author question.

Nothing here changes the sheet. Each section ends in work that would be ruled on and built in its own delivery.

## 1. Open questions the First Edition answers

These were waiting on the author or on "the final rules document". The book now answers them, so each can be closed or unblocked once Kameron accepts the answer.

| Open item | What was asked | What the book says | Where | Next step |
|---|---|---|---|---|
| Q2, T26, Clean-up "Long rest" | Is "long rest" the sheet's Full Rest? | Neither volume says "long rest". The top rest is **Full Night's Rest** (6 hours; full Strain; clears Healing Saturation and the stim dose count). | V1 9/R9 | Close Q2 and T26. Decide whether the Full Rest label becomes Full Night's Rest (label only). |
| Q10, T5 | Torchwall "one die type higher" | The die step is gone. Torchwall is base **1d10, Full Auto 3d10**, Belt 15, Long range; Armor Defeat "does not increase the weapon's damage against vehicles, drones, or Sentinels". | V2 10, Machine Guns | Close Q10. The sheet stores 3d10 as the damage; confirm FA does not multiply it again (V2 10/W16). |
| Q11, T5 | Torchwall AP 2 condition | **Physical Soak or equivalent Physical DR of 4 or higher** gives AP (2), checked before AP applies. | V2 10, Torchwall Armor Defeat | Close Q11. Rename `ap_2_heavy_targets` as T5 planned (the condition is now confirmed). |
| Q12, T7 | Does the Torchwall setup penalty apply to all six set-up weapons? | **No — each weapon has its own rule.** Torchwall: no fire until mounted; partial setup (Maneuver) +2 Penalty Dice; full setup Action + Maneuver. MG-7 and ArcLance: bipod costs a Maneuver, firing without it 1 Penalty Die. Arc Disruptor: unbraced 1 Penalty Die. Crownbreaker: unbraced −10%. Veilcore: cannot fire until deployed (full Round). Jackal: no setup. | V2 10, Heavy Weapons and Machine Guns | Close Q12. T7 becomes buildable: one per-row "deployed / braced" control, with each weapon's penalty in `weaponDataMap.setup`. |
| Q13, T27 | Vehicle Impact Attack damage formula | Ramming damage is **fixed by relative size**, not by HP: equal size 2d10 each; larger rams smaller 1d6 to the larger and 3d10+10 to the smaller; smaller rams larger 3d10 and 1d6. Occupants take half (enclosed) or full (exposed) of the damage rolled against their vehicle, before DR. Crashes use 1d10 + a Speed modifier on a Crash table. | V2 15, Ramming and Crash Damage | Close Q13. `roll_vehicle_impact_attack` (`@{vehicle_hp_max_mdr}d10/10`) is not a book rule; replace it with the ram damage by size. New item N25. |
| Q14, T9 | Is "unconscious" a Condition? | **Yes.** 15.10 defines Unconscious (no Actions, Maneuvers, Free Actions or Reactions; falls Prone; normally Helpless). The Knockout Gas Grenade: CON or Unconscious 1d4 rounds. | V2 15 Conditions; V2 10 Grenades | Close Q14. Add `unconscious` to `conditionsDataMap` and drop it from `C1_EXCEPTIONS` (the exception self-clears). |
| Q15, T9 | Nullburst "magic suppressed" | **Not a Condition.** The field suppresses ongoing magical effects in its Short burst; it does not stop casting, cancel instant spells or end Concentration; no Physical damage. | V2 10, Nullburst | Close Q15. Delete `condition_on_fail: "magic_suppressed"` (dead data, as T9 suspected); `suppresses_magic` carries the effect. |
| Q18, T30 | Cyber Rejection numbers | Now an **optional playtest** Flaw (+5, only if the Guide agrees): each implant with a positive printed Vitality cost adds **1 extra Load**; zero-cost enhancements are unaffected; **no extra surgery roll**. | V1 4 (Flaws); V2 12/C8 | Close Q18. T30 is buildable: +1 Load per positive-cost implant while the Flaw is held. Update the Flaw text (V1 4, Perks and Flaws table). |
| Q19 | Three bands or eight zones? | Volume I still describes three bands and defers district detail to the *Ghost Guide to New Arcadia*. Volume II's Downtime uses five district **categories** (Lawless, Rough, Common, Patrolled, Corporate/Magi Ward). | V1 2/G1; V2 19/D2 | **Partly answered.** The zone model still needs the *Ghost Guide to New Arcadia*. |
| Q23, T41, T37 | Rename one Deadzone Entry? | **Yes.** Combat Engineer's Tier 2 talent is now **Debris Runner** (the same talent under a new name). Operator keeps Deadzone Entry (Tier 3, Free Action, 1 Strain). | V1 8, Combat Engineer and Operator | Close Q23. Rename `combat_engineer.deadzone_entry` to Debris Runner, with a migration for owners (T41 already noted it). |
| Q24, T41 | Is Endurance Conditioning shared? | **Yes.** Strain Buffer and Endurance Conditioning are the only **Shared Talents**; every copy reads identically ("Increase your maximum HP by 2. Shared Talent. Each Career purchase stacks and satisfies prerequisites only in that Career."). Tiers and prerequisites still differ by career. | V1 8/K5 | Close Q24 and T41. Update the sheet's rules text to the shared wording. |
| T10 carry-over | Does the book define an age or wound modifier? | **No age modifier.** Age appears only as an identity detail (Step 10). Wound penalties are Majorly Wounded (−10%). | V1 4, Step 10; V1 9/R3 | Close the carry-over; `iage` was rightly removed. |
| T32 and the Stim Tracker plan, "Rules to confirm" | Saturation, daily doses, resets | **Healing Saturation is three boxes**; Medicine Field Treatment, a StimPax that restores HP and Restoration magic fill one each; full Saturation blocks that HP; a Full Night's Rest clears all three. **Stim doses are shared**: three since the last Full Night's Rest, and a second dose in a Scene, trigger an overdose check; CryoChill counts two. Which rest resets what: V1 9/R9. | V2 18/H1, H8; V1 9/R9 | The Tracker's **three-box Health Meter** fits Healing Saturation and the **three-box Strain Meter** fits the three-dose limit — confirm that reading with Kameron, then T32 is buildable. StimPax heals 1d4+2 / 1d4+4 (V2 18/H4). |
| T40 | Step 7 restrictions | The book text matches the 2026-12-19 summary in T40 word for word in substance. | V1 4/C4 | T40's audit can run against the final text. |
| Career Rewrite C1 | Is the Step 7 pool the Career/Background pool alone? | **Yes**: two separate pools, Career and Background `(EDU × 3) + 80` and Personal `INT × 2`, which cannot be combined. | V1 4/C4 | Close C1. |
| Career Rewrite B2 | 69-row December 8 Strain table | The First Edition is the manuscript the table needed. Career talent Strain costs now match the sheet except Sigilbound Warded Advance (book 1–5) and per-talent notes in V1 8. | V1 8 tables | Close B2 with the V1 8 tables as the check. |
| Clean-up, Casting Quick Reference correction | +1 Strain line and Universal row | Volume II's Magic chapter prints no Quick Reference; its body states +1 Strain for Secondary spells and Universal on the highest eligible raw skill. | V2 16/M3, M5 | Close. |
| Core Rules Review, Chapter 4 "paused until the final rules document" | Steps 9 and 10, Perks, Flaws, Contacts, Allies, Debt still to read | All read. | V1 4 | Mark the Chapter 4 review complete, pointing at V1 4. |
| Feature Request "Luck Roll" | Session-start Luck roll, +1d10 on a failure | Matches the book's **optional** Session Luck Recovery: d100 above current Luck gains 1d10, up to 95; no modifiers, dice or Push. A second optional rule gives +5 Luck on an accepted natural 01 Skill result. | V1 9/R7 | Build as a campaign option (both rules are optional). |
| Bugs, "Free skill slots … deferred to the 3.0 rules redo" | Wait for the final skill list | The final list is in V1 7. | V1 7/S5–S10 | The redo can proceed (Science (Alchemy), Perform names, labels). |

**Still unanswered:** Q9 (types for Perks and Flaws — the book's entries carry a Cost and no Type), so T22 and T24 stay blocked; and the district data part of Q19. Q16 and Q17 were withdrawn on 2026-12-21: the Guide to the Arcane prints both Ranges, so T25 is a sheet decision (Todo items 25 and 91).

## 2. Conflicts between the book and existing rulings

Each needs Kameron to decide whether the earlier ruling or the First Edition stands.

| Item | Ruling on record | First Edition | Validation rows |
|---|---|---|---|
| T42 (built, awaiting sandbox) | No skill total above 90; downtime improvement stops at 90. | Improvement **stops at 99%**, in both volumes. | V1 7/S3; V2 19/D5 |
| T39 | Only a Medicine check or a Talent clears a Major Wound. | Clinics (3,500 Cr), street docs (1,750 Cr), field or rest tracks for Minor and Moderate wounds, and the Trauma Patch also clear them. | V2 18/H5, H9, H10; V2 19/D8 |
| Career Rewrite row 16 / Clean-up "Spell XP from career choice" | Primary Arcane career grants 30 Spell XP (ruled 2026-12-09, after the author's first answer said to remove it). | Spells at creation come from **Foundational XP only**. | V1 4/C11; V2 16/M1 |
| No Todo item | The primary career total starts at −5 (a free Tier 1 Career Talent), since 2025-06. | "Your first Career does not automatically grant a Career Talent." | V1 4/C10 |
| T43, T40 (Bs column) | Dodge Bs = half **current** DEX; stamped Language (Own) Bs = **current** EDU. | Both bases are recorded **once at creation** and do not follow later Attribute changes. | V1 7/S2 |

## 3. Validation findings that extend existing items

| Todo item | Findings that belong to it | Effect on the item |
|---|---|---|
| T5 Weapon rework | V2 10/W14 Veilcore (book 3d10/5d10 Physical, no P-CELL), W15 ArcLance and Riftpiercer reach Long, W16 machine-gun base vs final damage, W17 automatic-fire Criticals, W18 no Impaling field, W7 Smartlink fixed 1,500 Cr, W8 Compensator compatibility, the 23 rarity and 2 price changes | Q10 and Q11 are answered (section 1); the rework now has a full data source. |
| T6 `weaponTagInputs` rename | — | Still deferred with T5. |
| T7 `setup` field | Q12 answer (section 1) | Unblocked; per-weapon penalties are known. |
| T8 Detonators | V2 10 catalog: all five detonators match the sheet on cost and rarity | The data is current; the UI can be built. |
| T9 Grenade conditions | Q14, Q15 (section 1); V2 15 Conditions (Bleeding, Majorly Wounded, Unconscious missing) | Unblocked. |
| T14, T15 Debt | V1 4/C13 | Matches the book; nothing to do. |
| T16 Ledger XP destinations | V1 4/C9, C12: Allies 5/10/20, tier increases cost no XP, Reputation has no XP cost | Consistent with the 2026-12-19 rulings. V2 19/D6: no ledger reason for Focused Training (attribute +5). |
| T17, T33 Gear prices | V2 10 to 14 catalogs: most gear prices and many rarities changed; whole families were replaced | T33 was held "until the gear and pricing update lands" — it has landed in the book. The DataMap updates come first. |
| T22, T24 Perks/Flaws by type | Q9 unanswered | Still blocked. |
| T25 Spell ranges | — | Not in these volumes. |
| T27 Vehicle Impact Attack | Q13 (section 1); V2 14 (vehicle Condition states, Handling as a percentage) | Unblocked. |
| T29 Attribute limits | V1 4/C2 | Already done (typed scores round to 5). |
| T30 Cyber Rejection | Q18 (section 1) | Unblocked. |
| T32 Stim and Health meters | Section 1 row T32; V2 11/E9; V2 18/H1 to H8 | Unblocked: rules confirmed. |
| T38 Creation limits | V1 4/C14, C8; V1 7/S2 | Matches. |
| T39 Major Wounds | Section 2 | Conflict. Per-wound records (V2 15/C9, V2 18/H9) are a separate feature. |
| T40 Step 7 | V1 4/C4; V1 7/S11 (Mundane bonus Skill not found) | Audit can run; add the Mundane bonus Skill to it. |
| T41 Duplicate names | Q23, Q24 (section 1); V1 8 lists six more renames | Close as a question; the rename work becomes N15. |
| T42, T43 Skill caps and columns | Section 2; V1 7/S1 Pilot (Mech/Walker) base 1% | Conflict on 90/99 and on frozen bases. |
| T11 Off-school Strain | V1 1/W2, V1 8/K7, V2 16/M3 | Matches the book. |
| Core Rules Review, Chapter 2 zones | Q19 | Partly answered. |
| Core Rules Review, Chapter 3 deferred | V1 3 | Nothing in the First Edition changes the deferral. |

## 4. New items with no Todo entry

Numbered N1 onward. They were added to the Todo list on 2026-12-21 as items 44 to 90, in the same order (N*n* is item 43 + *n*); N44 to N47 went to the author as Q25 to Q28.

### Defects — the code does not do what both the book and the sheet's intent say

| # | Item | Rows |
|---|---|---|
| N1 | Fumble range is chosen from the **modified** skill in eight roll templates and `!initdex`; the book uses the raw rating. | V1 9/R2 |
| N2 | Condition penalty: conditions capped at −20, no final −30 floor (book: ordinary ±20, then Bloodied/Tired/Majorly Wounded/Veil Corruption, final −30). | V1 9/R3; V2 15/C2 |
| N3 | Bloodied and Tired trigger at exactly half (`<=`) in four workers; the book says below half. | V2 15/C1 |
| N4 | Quick Aim and Focused Aim stack (+20% and a die); the book says they do not, and Focused Aim cannot be used in BF or FA. | V2 15/C3 |
| N5 | `stepDownDie` takes d4 to d2; the book's chain ends at d3. | V2 10/W1 |
| N6 | Lifestyle DT total adds every security package; only the best counts. | V2 19/D1; V2 20/L1 |
| N7 | Armor totals ignore layers (one Underlayer + one Outerlayer, or one Full Body). | V2 11/E1 |
| N8 | Attacks two or more bands beyond maximum range are allowed with extra dice; the book forbids them. | V2 10/W3; V2 15/C5 |
| N9 | `recalcMov` lowers DEX by condition penalties; the book's Speed Rating takes none. | V1 4/C6 |
| N10 | `!initdex` breaks ties on modified DEX and ignores PC-before-NPC and Initiative dice. | V2 15/C4 |
| N11 | Pilot (Mech/Walker) base 5% (book 1%). | V1 7/S1 |
| N12 | Gunnery rolls never maximize on a Critical; every mounted weapon has a Critical rule. | V2 14/V8 |

### Data updates — import the book's values

| # | Item | Rows |
|---|---|---|
| N13 | Weapons, ammunition (per-class prices), grenades, weapon mod rarity, Extended Magazine, Exotic weapons, Jackal, heavy and platform ammunition. | V2 10 |
| N14 | Equipment: armor prices, Soak and traits; replaced families (clothing, Omnis, comms, surveillance, survival, drones, bots); new families (Armor Mods, Kinetic Shields, Programs, Deck Mods, tools, Platform Mods); medical and drug prices and text. | V2 11; V2 18/H4 to H7 |
| N15 | Talent renames with migrations: seven Career (Debris Runner, Personal Leverage, Dead Ground, Absolute Denial, Through Dead Eyes, Beneath the Expression, Shared Senses) and two Ancestry (We Carry One Another, The Untroubled Mind). | V1 8; V1 5 |
| N16 | Talent prerequisites (32 career, 1 ancestry), types, Strain costs and the "rules text to re-read" lists. | V1 8 and V1 5 tables |
| N17 | Specialist entry requirements (remove conditions the book does not print). | V1 8, Specialist entry requirements |
| N18 | Career skill lists: Pathfinder and Soulmender secondaries. | V1 8 |
| N19 | Cyberware prices, Vitality, category swaps (Kinetic Reflex Suite → Neuralware; Voice Modulator → Internal), CortexNode ratings, rebuilt optics, audio and limb enhancements. | V2 12 |
| N20 | Vehicles rebuilt by type: Handling as a percentage, SR, Monthly Upkeep, Hardpoint Equipment, mounted weapons and modifications. | V2 14 |
| N21 | Perk and Flaw descriptions (ten entries); Background Feature labels (Media, Streetborn, Survivor) and Laborer's text. | V1 4; V1 6 |
| N22 | Skill names and specialisations: Science (Alchemy), Perform (Oration, Singing), labels for Drive, Pilot, Archanotech, Throw, Unarmed; Insight's group. | V1 7 |
| N23 | Conditions text: Exhausted, Hobbled, Jammed, Restrained, Shaken, Slowed, Suppressed; labels Blinded and Restrained. | V2 15 Conditions |
| N24 | Entertainment: Lang-Chip rename and uses, Skill Rig level, 60% chip cap. | V2 13 |

### New features

| # | Item | Rows |
|---|---|---|
| N25 | Ram and Crash damage by vehicle size and Speed (replaces the Impact Attack formula). | Section 1, Q13 |
| N26 | Healing Saturation boxes and the shared stim dose count (the T32 build). | V2 18/H1, H8 |
| N27 | Per-wound Major Wound records (Severity, location, recovery track). | V2 15/C9; V2 18/H9 |
| N28 | Conditions Bleeding, Majorly Wounded, Unconscious. | V2 15 |
| N29 | Kinetic Shield pool; Armor Mods with Modular *N* slots. | V2 11/E2 to E4 |
| N30 | OmniDeck current Stability; Programs and Deck Mods. | V2 17/S2, S3 |
| N31 | Vehicle Condition readout, Monthly Upkeep, Unmaintained. | V2 14/V4, V5 |
| N32 | Home District (Bonus Die on Navigate and Streetwise). | V2 20/L8 |
| N33 | Mundane bonus trained Skill. | V1 4/C3 |
| N34 | Optional Luck rules (Session recovery; +5 on a natural 01). | V1 9/R7 (the Luck Roll feature request) |
| N35 | Drone and bot stat blocks (Command-Linked / Autonomous). | V2 11/E8 |
| N36 | Focused Training ledger reason. | V2 19/D6 |

### Rulings needed

| # | Question | Rows |
|---|---|---|
| N37 | Remove the free Career Talent credit? | V1 4/C10 (section 2) |
| N38 | 22 talents the book marks At will (13 Ancestry, 9 Career) carry a Scene tracker on the sheet. | V1 5/A5; V1 8 tables |
| N39 | Retire Additional Hardpoint (the book says modifications cannot add Hardpoints)? | V2 14/V7 |
| N40 | Retire the roughly 140 sheet presets with no book entry, or keep them as setting extras? | V2 README; V2 11, 12, 14 |
| N41 | Retire the Weakened condition (in neither volume)? | V2 15 Conditions |
| N42 | Labels: Full Night's Rest, Archanotech, Speed Rating. | V1 9/R9; V2 11; V1 4/C6 |
| N43 | Hush tranquilizer weapons have no stat row in the book — keep the sheet values? | V2 10/W12 |

### For the author

| # | Item | Rows |
|---|---|---|
| N44 | Pathfinder The Hunt Ends Here and Slicer Black Trace Nullifier are printed without Type or rules text. | V1 8 |
| N45 | Volume II cites "Volume I, Core Rules, §10.x"; the Core Rules are Chapter 9. | V1 9 |
| N46 | High, Luxury and Protected Enclave monthly ranges disagree with the floor-plan prices. | V2 20 |
| N47 | "Pistol" outside Machine Pistol (39 times in V2 10; the sheet says Handgun); Veilcore damage type. | V2 10 |

## 5. Suggested order

1. Close the answered questions (section 1) in the Todo list and the Discord question file, and send N44 to N47 with Q9 and Q19 still open.
2. Rule on section 2 and N37 to N43; several builds depend on them (T42, T39, the spell pool, N15).
3. Fix the defects N1 to N12; each is small and testable on its own. N1, N2 and N3 touch the same penalty path and can share a sandbox session.
4. Import the data (N13 to N24) chapter by chapter, with `source` stamps naming the First Edition, then T33.
5. Build the features (N25 to N36), starting with N26 and N28, which T32 and T9 already wait on.
