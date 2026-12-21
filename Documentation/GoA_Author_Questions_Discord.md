# Sheet questions for the author (Discord)

Compiled 2026-12-19, updated the same day with Kameron's answers, and on 2026-12-21 with the answers the First Edition (Volumes I and II) gives and four new questions (Q25 to Q28). Question numbers are fixed and do not change when a question is answered. The Discord messages below hold only the questions still with the author; each block is one message (under 2,000 characters), one subject per question.

## Answered by Kameron (2026-12-19)

- **Q1.** Deadzone Entry: December 8 text supplied (Passive, no cost, 1/Scene). Todo item 37.
- **Q3.** 69 Strain changes: intentional. Nothing to change.
- **Q4.** Step 7 pool: (EDU x 3) + 80 and INT x 2, two separate pools, with restrictions. Todo item 40.
- **Q5.** Major Wounds: only a Medicine check or a Talent, by a player or NPC, clears one. Todo item 39.
- **Q6.** Skill cap: 75% from skill points and Foundational XP combined; Language (Own) exempt; enforced until the character lock. Todo item 38.
- **Q7.** Starting Credits: the 20,000 limit is enforced until the character lock. Todo item 38.
- **Q8.** Perk and Flaw picks: lock the two-total limit, with a way to remove a Perk or Flaw for game reasons (settling a debt). Todo item 38.
- **Q20.** XP to Reputation: retired. Under the new rules Ally tiers rise by story, not XP. Todo item 16.
- **Q21.** XP to Faction: retired the same way. Todo item 16.
- **Q22.** Allies and Contacts: different. Two Contacts at the start (Background, Career); Allies are always bought with XP (Minor 5, Moderate 10, Major 20). Todo items 16 and 40.

Ruled the same day (no longer a question): Specialist careers are not exempt from the tiered XP buy-in, and the sheet already charges it correctly.

## Answered by the First Edition (2026-12-21)

Found in the Volume I and Volume II Word exports received 2026-12-21; see `Documentation/Rules Validation/Todo Correlation.md`, section 1. Recorded on the Todo items named; each still needs Kameron's acceptance before code changes. These are no longer asked on Discord.

- **Q2.** "Long rest": neither volume says it. The top rest is Full Night's Rest (6 hours). Todo items 26 and 85.
- **Q10.** Torchwall die step: gone. The Torchwall is base 1d10, Full Auto 3d10, Belt 15, Long range. Todo item 5.
- **Q11.** Torchwall AP 2: Physical Soak or equivalent Physical DR of 4 or higher, checked before AP applies; no extra damage against vehicles, drones or Sentinels. Todo item 5.
- **Q12.** Set-up penalty: each heavy weapon has its own rule (Torchwall +2 Penalty Dice on a partial setup; MG-7 and ArcLance 1 Penalty Die without the bipod; Arc Disruptor 1 unbraced; Crownbreaker −10% unbraced; Veilcore cannot fire until deployed; Jackal none). Todo item 7.
- **Q13.** Vehicle impact: ramming damage is fixed by relative size (2d10 each at equal size; 1d6 and 3d10+10; 3d10 and 1d6), plus occupant damage and a Crash table by Speed. The sheet's HP formula is not a book rule. Todo items 27 and 68.
- **Q14.** Knockout Gas: Unconscious is a Condition (Volume II 15.10); the grenade is CON or Unconscious 1d4 rounds. Todo items 9 and 71.
- **Q15.** Nullburst: not a Condition; the field suppresses ongoing magic in a Short burst without stopping casting. `magic_suppressed` is dead data. Todo item 9.
- **Q18.** Cyber Rejection: an optional playtest Flaw; each implant with a positive printed Vitality cost adds 1 extra Load; no extra surgery roll. Todo item 30.
- **Q23.** Deadzone Entry: Combat Engineer's talent is renamed Debris Runner; Operator keeps Deadzone Entry. Todo items 41 and 58.
- **Q24.** Endurance Conditioning: a Shared Talent like Strain Buffer, with identical text on every career. Todo items 41 and 59.

## Withdrawn (2026-12-21)

- **Q16. Voice of the Domain** and **Q17. Network Scan.** Asked in error: the Guide prints both Ranges ("Your present domain", "Connected network") and defines a domain. The blank Range cells are a sheet gap, not a rules gap: the sheet's range field has no key for either text. Todo items 25 and 91.

**Partly answered:** Q19. The zone part is settled (2026-12-21): *Wards and Districts* ("Chapter X: New Arcadia", printed pp. 788–879) describes the same 36 districts in the same eight groups the sheet uses (Midline, Bay and Industrial, Prestige, Core, Periphery, Ashfall Expanse, Fringe, Arcologies), and all 36 match `districtDataMap` by name and zone. What is still open is the per-district numbers: neither that chapter nor the earlier *Lifestyles* chapter (printed pp. 679–704) prints a cost or Downtime Event modifier for any district. Both books defer them, Volume II to the *Ghost Guide to New Arcadia* and a District Quick Reference, the earlier Lifestyles chapter to the *New Arcadia Sourcebook*. The sheet's values came from `District_Lifestyle_Matrix.html` (April 2026), which is not in the repository. Q19 is reworded below, and Q29 and Q30 are new.

## With the author

Q9, the reworded Q19, Q25 to Q28 (new 2026-12-21, Todo items 87 to 90), and Q29 and Q30 (new 2026-12-21). Q9 keeps Todo items 22 and 24 blocked.

````
**Sheet questions for the author (1/3)**
**Q9. Perks and Flaws by type.** They have no Type (Action, Maneuver, Reaction, Passive and so on), so they cannot appear in the Summary grouped by type. The First Edition entries give a Cost but no Type. Should each get a type from you, or sit in one Perks and Flaws group?
**Q19. District modifiers.** The sheet gives each of the 36 districts a rent modifier (−35% to +50%) and a Downtime Event modifier (−10 to +10) from the April 2026 District Lifestyle Matrix. Volume II says the modifiers are in the Ghost Guide to New Arcadia and a District Quick Reference, but neither the Wards and Districts chapter nor the Lifestyles chapter prints them. Are the matrix values still current, and will the Quick Reference be published?
````

---

````
**Sheet questions for the author (2/3): First Edition**
**Q25. Two talents without rules text.** Pathfinder "The Hunt Ends Here" and Slicer "Black Trace Nullifier" are printed with no Type and no rules text. What are they?
**Q26. Cross-references.** Volume II cites "Volume I, Core Rules, §10.x", but the Core Rules are Chapter 9 (§9.x). Should those references read §9?
**Q27. Lifestyle costs.** The monthly ranges for High, Luxury and Protected Enclave do not match the floor-plan prices in the same chapter. Which numbers are right?
**Q28. Weapons wording.** The weapons chapter says "Pistol" about 39 times outside "Machine Pistol"; the sheet uses Handgun throughout. Can the book use Handgun? Also, what damage type is the Veilcore: Physical, as its profile reads, or Veil?
````

---

````
**Sheet questions for the author (3/3): New Arcadia and Lifestyles**
**Q29. Where the district chapter goes.** The Wards and Districts chapter ("Chapter X: New Arcadia", printed pp. 788–879) and the earlier Lifestyles chapter (pp. 679–704) carry the old single-book page numbers. Volume II now holds Lifestyles as Chapter 20 and points to the Ghost Guide to New Arcadia for districts; the earlier Lifestyles text said New Arcadia Sourcebook. Will Wards and Districts be published as a Volume III, as the Ghost Guide to New Arcadia, or somewhere else? Which title should the sheet cite for district data?
**Q30. "Forgotten" districts.** Volume II's Instability Risk line applies an extra −10 for "Lawless or Forgotten", but the district categories are Lawless, Rough, Common, Patrolled and Corporate/Magi Ward. Is Forgotten a sixth category, or should the line read Lawless only?
````
