# Volume I, Chapter 8: Careers — sheet validation

**Source:** *Ghost of Arcadia Core Rules, Volume I: Characters and City*, First Edition, P09 Word-compatible export received 2026-12-21 (superseded by Revision 1.2). Chapter 8, printed pages 227–440 by the book's contents page.  
**Compared against:** `Tetsemi/Ghost`, branch `Claude`, commit `dc8b78c` (2026-12-19).  
**Revision 1.2 (2026-12-26):** the base from now on (`Source/Ghost-of-Arcadia-Volume-I-Characters-and-City-v1_2.docx`); this chapter starts on printed page 233. What it changed in this chapter is in [Revision 1.2 Changes](Revision%201.2%20Changes.md#chapter-8--careers). The rows below compare the P09 export with the sheet at `dc8b78c` and were not re-checked against today's sheet; many have been built since, so read the Todo list for their state.  
**Sheet areas:** `careerDataMap` (skills, entry requirements, talents), the career XP workers.

Statuses: **Matches** — book and sheet agree. **Differs** — both have it and disagree. **Missing** — the book has it and the sheet has nothing. **Conflicts** — the book disagrees with an earlier ruling or deliberate sheet behaviour. **Confirm** — not settled by reading the code; check in the sandbox or ask. **GM-side** — table procedure the sheet does not need to model.

Nothing in this document has been changed on the sheet.

## Summary

All 26 careers exist on the sheet (Bladeweaver is stored under the legacy key `hexbreaker`). Of 630 Career Talents, 623 match by name, and tier XP costs, Strain costs and types agree for most of them. The differences that matter:

- **Seven talents were renamed**, which resolves the duplicate-name question sent to the author on 2026-12-19 (Todo 41, Q23): Combat Engineer **Debris Runner** (sheet *Deadzone Entry*), Investigator **Personal Leverage** (*Find the Leverage*), Pathfinder **Dead Ground** (*Sure Footing*), Vanguard **Absolute Denial** (*Dead Ground*, with changed rules), Gravesinger **Through Dead Eyes** (*Shared Senses*), Mindbender **Beneath the Expression** (*Read Their Priorities*), Spirit Warden **Shared Senses** (*Companion's Senses*). Every rename changes a talent key, its attrs and its checkbox, so each needs a migration (the career migration's `retired` pattern).
- **Prerequisites differ** on 32 talents (see the per-career tables).
- Two talents are printed with a name and prerequisite but **no Type line or rules text**: Pathfinder **The Hunt Ends Here** and Slicer **Black Trace Nullifier**. That is a book defect to raise with the author. **Revision 1.2 prints both, word for word as the sheet has them** (the author's addendum, Todo 87).
- Specialist talents use a new **No Action** type in the book; the sheet stores them as `free_action`.
- Two career skill lists differ: **Pathfinder** secondary has Firearms (Rifle) in the book where the sheet has Listen; **Soulmender** secondary has Dodge and Firearms (choose one) where the sheet has Occult Lore and Spirit Lore. **Revision 1.2 restores Soulmender's Occult Lore and Spirit Lore**, so only the Pathfinder difference remains (Q39). (Pathfinder brought into line with the book 2026-12-27, Todo 61; Revision 1.2 gives Soulmender the sheet's list.)
- Specialist **entry requirements** on the sheet carry conditions the book does not print (see below).

## Rules that bear on sheet code

| # | Rule (book) | Sheet today | Status |
|---|---|---|---|
| K1 | Career cost: first free, then 20, 30, 40, 50 XP, +10 each, counted on all Careers held. One new Career per Downtime, one Downtime activity. | `xp_spent_career_specialist = 10 × n(n+3)/2` (20, 50, 90 …), which is the same series. | Matches. |
| K2 | A later Core or Arcane Career grants its four Primary Skills, one chosen Secondary Skill, and a 20-point bundle capped at 50% per Skill; leftover points convert to Career Talent XP usable only in that tree. No kit, no Contact. | Secondary career handling exists (`skill_points_secondary: 20`). | **Confirm** the 50% cap and the leftover-to-Talent-XP conversion are implemented. |
| K3 | Specialist Careers give only tree access; never at creation. | `career_type: "specialist"`; not selectable at creation. | Matches. |
| K4 | Capstone: needs at least one Talent from every preceding tier of that Career; only one capstone per Career; Shared Talents bought elsewhere do not count. | Capstone lock per career. | **Confirm** the every-tier requirement is enforced. |
| K5 | **Shared Talents**: only Strain Buffer and Endurance Conditioning; each Career's purchase stacks and satisfies prerequisites only in that Career. | Strain Buffer per career (`<career>_strain_buffer`) adds to Strain; Endurance Conditioning adds HP per copy. | Matches the stacking. Resolves the Endurance Conditioning half of Todo 41. |
| K6 | Arcane Career school table (Codeweaver Technomancy … Veil Dancer Alteration). | `primary_arcane_career` stores the matching `@{magic_X_mdr}`. | Matches. |
| K7 | Secondary-school spells +2 XP (Common) / +5 XP (Rare) and +1 Strain; Career Talents tagged [Spell] are exempt from both surcharges. | Off-school +1 applies to spell rows only. | Matches. |
| K8 | Spells in play cost 100 Cr (Common) or 250 Cr (Rare) per total XP. | Not modelled. | See Volume II Chapter 16, M2. |

## Specialist entry requirements

| Career | Book | Sheet `entry_requirements` | Status |
|---|---|---|---|
| Arcane Gunslinger | Firearms 60% in one or 50% in any two; a capstone from Marksman, Operator or any Arcane Career; complete the Bound Focus Rite with a firearm you own. | Same firearms and capstone conditions **plus Arcana 40%**. | **Differs**: Arcana 40 is not in the book. The Rite is GM-tracked. |
| Bioforged | Alteri; any one Alteri Tier 4 capstone; not at creation. | Alteri capstone **plus** Athletics, Coordination, Melee Weapons or Unarmed 60% (or two at 50%). | **Differs**: the skill condition is not in the book. |
| Bladeweaver | **Melee Weapons 60%**; a capstone from Street Ronin, Shadowblade or any Arcane Career; Bound Focus Rite with a melee weapon. | Melee Weapons **or Unarmed** 60% (or both at 50%) **plus Arcana 40%**; same capstones. | **Differs.** |
| Soul Forger | **Archanotech or Mechanics 60%, or 50% in both**; a capstone from Combat Engineer, Codeweaver or Spirit Warden. | Adds **Engineering** as a third skill and **Arcana 40%**. | **Differs.** |

The author confirmed the book's requirements on 2026-12-26 (Q38), and all four were brought into line with it the same day (Todo 60, `Check Scripts/test_specialist_entry.js`).

## Talent comparison (generated)

Talents were read from each career's tier lists and matched to `careerDataMap[career].talents` by translated name. Compared: tier, XP, Type, Strain cost, usage and prerequisite (any/all). "At will" in the book against a once-per-Scene tracker on the sheet appears often; it is listed per talent so each can be ruled on. Rules text was compared by word-level similarity; "Rules text to re-read" lists talents below 0.75.

### Combat Engineer (`combat_engineer`)

25 talents in the book; 24 matched by name. 1 differ in tier, XP, type, cost, usage or prerequisite; 9 have rules text that reads materially differently (similarity below 0.75).

**Name differences:** book **Debris Runner** (Tier 2) has no sheet entry; sheet **Deadzone Entry** (`deadzone_entry`, Tier 2) is not in the book.

| Talent | Sheet key | Differences |
|---|---|---|
| Precision Override | `precision_override` | usage book 1/Scene / sheet session |

Rules text to re-read: Field Constructor (0.17), Catastrophe Buffer (0.26), Precision Override (0.35), System Subjugation (0.44), Hijack Protocol (0.55), Tactical Recompiler (0.63), Field Fix (0.67), Breachfinder’s Eye (0.73), Quick Bypass (0.75).

### Combat Medic (`combat_medic`)

25 talents in the book; 25 matched by name. 2 differ in tier, XP, type, cost, usage or prerequisite; 9 have rules text that reads materially differently (similarity below 0.75).

| Talent | Sheet key | Differences |
|---|---|---|
| Quickdraw Injector | `quickdraw_injector` | prerequisite book "Injector Harness or Painkiller Protocol" / sheet Painkiller Protocol |
| Veil Immunologist | `veil_immunologist` | prerequisite book "Pressure Seal or Vital Scan Overlay" / sheet Pressure Seal |

Rules text to re-read: Endurance Conditioning (0.19), Last Measure Injection (0.48), No One Dies Today (0.50), Pressure Seal (0.53), Combat Revive (0.64), Emergency Triage Net (0.65), Golden Hour Doctrine (0.65), Stay With Me! (0.66), Miracle Protocol (0.73).

### Faceman (`faceman`)

25 talents in the book; 25 matched by name. 0 differ in tier, XP, type, cost, usage or prerequisite; 2 have rules text that reads materially differently (similarity below 0.75).

Rules text to re-read: Control the Narrative (0.68), Force the Tell (0.74).

### Icon (`icon`)

25 talents in the book; 25 matched by name. 3 differ in tier, XP, type, cost, usage or prerequisite; 2 have rules text that reads materially differently (similarity below 0.75).

| Talent | Sheet key | Differences |
|---|---|---|
| Resonant Persona | `resonant_persona` | prerequisite book "Emotional Contagion" / sheet Emotional Contagion and Stagecraft |
| Cultural Gravity | `cultural_gravity` | usage book At-will; special benefit 1/Session / sheet —; prerequisite book "Resonant Persona and Stagecraft" / sheet Resonant Persona |
| This Moment Will Be Remembered | `this_moment_will_be_remembered` | prerequisite book "Cultural Gravity or Burning Signature" / sheet Cultural Gravity |

Rules text to re-read: Strain Buffer (0.37), This Moment Will Be Remembered (0.50).

### Investigator (`investigator`)

25 talents in the book; 24 matched by name. 4 differ in tier, XP, type, cost, usage or prerequisite; 2 have rules text that reads materially differently (similarity below 0.75).

**Name differences:** book **Personal Leverage** (Tier 1) has no sheet entry; sheet **Find the Leverage** (`find_the_leverage`, Tier 1) is not in the book.

| Talent | Sheet key | Differences |
|---|---|---|
| Exploit Tension | `exploit_tension` | prerequisite book "Personal Leverage" / sheet Find the Leverage |
| Reconstructive Pass | `reconstructive_pass` | prerequisite book "Initial Read or Deliberate Follow-Up" / sheet Deliberate Follow-Up or Resonance Trace |
| Veil Discontinuity Sense | `veil_discontinuity_sense` | prerequisite book "Resonance Trace" / sheet Reconstructive Pass |
| Decisive Leverage | `decisive_leverage` | prerequisite book "Crack the Mask and Casefile Momentum" / sheet Casefile Momentum |

Rules text to re-read: Poised Under Fire (0.55), Cold Case Instinct (0.58).

### Marksman (`marksman`)

25 talents in the book; 25 matched by name. 1 differ in tier, XP, type, cost, usage or prerequisite; 3 have rules text that reads materially differently (similarity below 0.75).

| Talent | Sheet key | Differences |
|---|---|---|
| Counter-Sniper Protocol | `counter_sniper_protocol` | usage book 1/Scene / sheet session; prerequisite book "Counter-Sniper Drill" / sheet Advanced Spotter Doctrine or Glint Trap |

Rules text to re-read: Counter-Sniper Protocol (0.51), Overwatch Architect (0.63), Sidearm Bailout (0.74).

### Operator (`operator`)

25 talents in the book; 25 matched by name. 0 differ in tier, XP, type, cost, usage or prerequisite; 4 have rules text that reads materially differently (similarity below 0.75).

Rules text to re-read: Endurance Conditioning (0.34), Strain Buffer (0.37), Kinetic Retaliation (0.74), Sweep and Reposition (0.75).

### Pathfinder (`pathfinder`)

25 talents in the book; 24 matched by name. 4 differ in tier, XP, type, cost, usage or prerequisite; 2 have rules text that reads materially differently (similarity below 0.75).

**Name differences:** book **Dead Ground** (Tier 1) has no sheet entry; sheet **Sure Footing** (`sure_footing`, Tier 1) is not in the book.

| Talent | Sheet key | Differences |
|---|---|---|
| Silent Country | `silent_country` | prerequisite book "Dead Ground" / sheet Sure Footing |
| Veil-Sign | `veil_sign` | usage book Once per entity per Scene / sheet — |
| Trail Hardened | `trail_hardened` | prerequisite book "Strain Buffer" / sheet Strain Buffer and Sure Footing |
| The Hunt Ends Here | `the_hunt_ends_here` | book prints no Type line or rules text |

Rules text to re-read: The Hunt Ends Here (0.00), Strain Buffer (0.37).

### Pilot (`pilot`)

25 talents in the book; 25 matched by name. 0 differ in tier, XP, type, cost, usage or prerequisite; 4 have rules text that reads materially differently (similarity below 0.75).

Rules text to re-read: Endurance Conditioning (0.34), Strain Buffer (0.37), Airspace Denial Vector (0.58), Combat Integration Mesh (0.65).

### Shadowblade (`shadowblade`)

25 talents in the book; 25 matched by name. 2 differ in tier, XP, type, cost, usage or prerequisite; 3 have rules text that reads materially differently (similarity below 0.75).

| Talent | Sheet key | Differences |
|---|---|---|
| Crimson Cascade | `crimson_cascade` | usage book At-will; secondary effect 1/Scene / sheet — |
| Final Knife | `final_knife` | prerequisite book "Blurred Step" / sheet Phantom Reversal |

Rules text to re-read: Final Knife (0.62), Phantom Reversal (0.73), Phantom Execution (0.73).

### Slicer (`slicer`)

25 talents in the book; 25 matched by name. 4 differ in tier, XP, type, cost, usage or prerequisite; 4 have rules text that reads materially differently (similarity below 0.75).

| Talent | Sheet key | Differences |
|---|---|---|
| Predictive Override | `predictive_override` | prerequisite book "System Sniffer" / sheet Aggressive Handshake or Null Pulse Routine |
| Silent Loop | `silent_loop` | prerequisite book "False Readout" / sheet Trace Evasion Protocol |
| Black Trace Nullifier | `black_trace_nullifier` | book prints no Type line or rules text |
| ICEburn Protocol | `iceburn_protocol` | prerequisite book "Aggressive Handshake" / sheet Predictive Override |

Rules text to re-read: Black Trace Nullifier (0.00), Trace Evasion Protocol (0.45), Predictive Override (0.48), Total Signal Collapse (0.73).

### Street Ronin (`street_ronin`)

25 talents in the book; 25 matched by name. 3 differ in tier, XP, type, cost, usage or prerequisite; 5 have rules text that reads materially differently (similarity below 0.75).

| Talent | Sheet key | Differences |
|---|---|---|
| Counterguard Precision | `counterguard_precision` | type book Reaction / sheet free_action |
| Stillness in Motion | `stillness_in_motion` | prerequisite book "Urban Footwork" / sheet Slip the Gap |
| Duelmaster’s Claim | `duelmasters_claim` | prerequisite book "Hold the Line" / sheet Steel Calm |

Rules text to re-read: Strain Buffer (0.38), No Second Strike (0.61), Counterguard Precision (0.61), Last Breath (0.66), Interception Cut (0.72).

### Vanguard (`vanguard`)

25 talents in the book; 24 matched by name. 2 differ in tier, XP, type, cost, usage or prerequisite; 2 have rules text that reads materially differently (similarity below 0.75).

**Name differences:** book **Absolute Denial** (Tier 5) has no sheet entry; sheet **Dead Ground** (`dead_ground`, Tier 5) is not in the book.

| Talent | Sheet key | Differences |
|---|---|---|
| Fire and Adapt | `fire_and_adapt` | prerequisite book "Weapon Transition" / sheet Covering Fire |
| Fieldcraft | `fieldcraft` | prerequisite book "Weapon Transition" / sheet Covering Fire |

Rules text to re-read: Endurance Conditioning (0.35), Strain Buffer (0.38).

### Codeweaver (`codeweaver`)

25 talents in the book; 25 matched by name. 2 differ in tier, XP, type, cost, usage or prerequisite; 2 have rules text that reads materially differently (similarity below 0.75).

| Talent | Sheet key | Differences |
|---|---|---|
| Scramble Protocol | `scramble_protocol` | usage book At-will / sheet scene |
| Subroutine Leash | `subroutine_leash` | usage book 1/Turn / sheet — |

Rules text to re-read: Strain Buffer (0.38), Overcode Detonation (0.74).

### Dreamshaper (`dreamshaper`)

25 talents in the book; 25 matched by name. 0 differ in tier, XP, type, cost, usage or prerequisite; 2 have rules text that reads materially differently (similarity below 0.75).

Rules text to re-read: Strain Buffer (0.38), False Terrain (0.65).

### Gravesinger (`gravesinger`)

25 talents in the book; 24 matched by name. 3 differ in tier, XP, type, cost, usage or prerequisite; 6 have rules text that reads materially differently (similarity below 0.75).

**Name differences:** book **Through Dead Eyes** (Tier 2) has no sheet entry; sheet **Shared Senses** (`shared_senses`, Tier 2) is not in the book.

| Talent | Sheet key | Differences |
|---|---|---|
| Animate Corpse | `animate_corpse` | usage book At-will / sheet scene |
| Corpse Channel | `corpse_channel` | prerequisite book "Through Dead Eyes" / sheet Shared Senses |
| Deathmark | `deathmark` | prerequisite book "Lingering Weakness" / sheet Deep Siphon |

Rules text to re-read: Strain Buffer (0.38), Pale Champion (0.57), Dead Hands (0.61), Command the Dead (0.66), Stolen Recovery (0.73), Deep Siphon (0.74).

### Mindbender (`mindbender`)

25 talents in the book; 24 matched by name. 3 differ in tier, XP, type, cost, usage or prerequisite; 2 have rules text that reads materially differently (similarity below 0.75).

**Name differences:** book **Beneath the Expression** (Tier 1) has no sheet entry; sheet **Read Their Priorities** (`read_their_priorities`, Tier 1) is not in the book.

| Talent | Sheet key | Differences |
|---|---|---|
| Divert Attention | `divert_attention` | prerequisite book "Beneath the Expression" / sheet Read Their Priorities |
| Borrowed Recognition | `borrowed_recognition` | prerequisite book "Beneath the Expression" / sheet Read Their Priorities |
| Sever Influence | `sever_influence` | prerequisite book "Mental Ward and Interrupt Intention" / sheet Interrupt Intention |

Rules text to re-read: Strain Buffer (0.38), Direct Control (0.69).

### Sigilbound (`sigilbound`)

25 talents in the book; 25 matched by name. 1 differ in tier, XP, type, cost, usage or prerequisite; 3 have rules text that reads materially differently (similarity below 0.75).

| Talent | Sheet key | Differences |
|---|---|---|
| Warded Advance | `warded_advance` | cost book 1–5 Strain / sheet strain 1 |

Rules text to re-read: Strain Buffer (0.38), Spirit Boundary (0.55), Stabilization Glyph (0.66).

### Soulmender (`soulmender`)

25 talents in the book; 25 matched by name. 0 differ in tier, XP, type, cost, usage or prerequisite; 4 have rules text that reads materially differently (similarity below 0.75).

Rules text to re-read: Strain Buffer (0.40), Living Renewal (0.45), The Body Remembers (0.71), Emergency Intervention (0.74).

### Spirit Warden (`spirit_warden`)

25 talents in the book; 24 matched by name. 5 differ in tier, XP, type, cost, usage or prerequisite; 2 have rules text that reads materially differently (similarity below 0.75).

**Name differences:** book **Shared Senses** (Tier 2) has no sheet entry; sheet **Companion’s Senses** (`companions_senses`, Tier 2) is not in the book.

| Talent | Sheet key | Differences |
|---|---|---|
| Spirit Companion | `spirit_companion` | usage book At-will / sheet scene |
| Spirit Courtesy | `spirit_courtesy` | usage book At-will / sheet scene |
| Spirit Strike | `spirit_strike` | usage book At-will / sheet scene |
| Shelter the Displaced | `shelter_the_displaced` | usage book At-will / sheet scene |
| Deepened Bond | `deepened_bond` | prerequisite book "Shared Senses" / sheet Companion’s Senses |

Rules text to re-read: Spirit Guardian (0.63), Take the Blow (0.65).

### Stormweaver (`stormweaver`)

25 talents in the book; 25 matched by name. 1 differ in tier, XP, type, cost, usage or prerequisite; 8 have rules text that reads materially differently (similarity below 0.75).

| Talent | Sheet key | Differences |
|---|---|---|
| Steady Channel | `steady_channel` | usage book While channeling / sheet — |

Rules text to re-read: Strain Buffer (0.42), Steady Channel (0.52), Air Channel (0.66), Fire Channel (0.66), Earth Channel (0.66), Water Channel (0.66), Effortless Channel (0.68), Unstoppable Advance (0.73).

### Veil Dancer (`veil_dancer`)

25 talents in the book; 25 matched by name. 2 differ in tier, XP, type, cost, usage or prerequisite; 3 have rules text that reads materially differently (similarity below 0.75).

| Talent | Sheet key | Differences |
|---|---|---|
| Feather Step | `feather_step` | usage book Once on each of your turns / sheet scene |
| Passing Strike | `passing_strike` | usage book Once on each of your turns / sheet scene |

Rules text to re-read: Strain Buffer (0.42), Falling Star Impact (0.68), Unbound Dance (0.75).

### Arcane Gunslinger (`arcane_gunslinger`)

20 talents in the book; 20 matched by name. 7 differ in tier, XP, type, cost, usage or prerequisite; 1 have rules text that reads materially differently (similarity below 0.75).

| Talent | Sheet key | Differences |
|---|---|---|
| Distance Fold | `distance_fold` | type book No Action / sheet free_action; usage book At Will / sheet scene |
| Sighting Mark | `sighting_mark` | usage book At Will / sheet scene |
| Veil Round | `veil_round` | type book No Action / sheet free_action; usage book At Will / sheet scene |
| Cover Bend | `cover_bend` | type book No Action / sheet free_action; usage book At Will / sheet scene |
| Disruptive Round | `disruptive_round` | type book No Action / sheet free_action; usage book 1/Round / sheet scene |
| Ward-Piercing Round | `ward_piercing_round` | type book No Action / sheet free_action; usage book At Will / sheet scene |
| Chain Shot | `chain_shot` | type book No Action / sheet free_action |

Rules text to re-read: Crossfire Sequence (0.49).

### Bioforged (`bioforged`)

20 talents in the book; 20 matched by name. 5 differ in tier, XP, type, cost, usage or prerequisite; 1 have rules text that reads materially differently (similarity below 0.75).

| Talent | Sheet key | Differences |
|---|---|---|
| Impact Web | `impact_web` | type book No Action / sheet free_action |
| Anchor Response | `anchor_response` | type book No Action / sheet free_action |
| Compression Anatomy | `compression_anatomy` | usage book At-will / sheet scene |
| Tendon Drive | `tendon_drive` | type book Passive / Maneuver / sheet passive_maneuver; usage book Always / 1/Turn / sheet scene |
| Wounding Shapes | `wounding_shapes` | type book No Action / sheet free_action; usage book 1/Turn / sheet scene |

Rules text to re-read: Compression Anatomy (0.63).

### Bladeweaver (`hexbreaker`)

20 talents in the book; 20 matched by name. 9 differ in tier, XP, type, cost, usage or prerequisite; 1 have rules text that reads materially differently (similarity below 0.75).

| Talent | Sheet key | Differences |
|---|---|---|
| False Edge | `false_edge` | type book No Action / sheet free_action |
| Slipstream Cut | `slipstream_cut` | type book No Action / sheet free_action; usage book Once on each of your turns / sheet scene |
| Veil Temper | `veil_temper` | type book No Action / sheet free_action; usage book At Will / sheet scene |
| Weapon Recall | `weapon_recall` | usage book At Will / sheet scene |
| Breaching Temper | `breaching_temper` | type book No Action / sheet free_action; usage book At Will / sheet scene |
| Disrupting Blow | `disrupting_blow` | type book No Action / sheet free_action; usage book 1/Round / sheet scene |
| Reversing Current | `reversing_current` | type book No Action / sheet free_action |
| Echoing Cut | `echoing_cut` | type book No Action / sheet free_action |
| Dancing Weapon | `dancing_weapon` | prerequisite book "Folded Assault and Weapon Recall" / sheet Folded Assault |

Rules text to re-read: Weave the Battlefield (0.55).

### Soul Forger (`soul_forger`)

20 talents in the book; 20 matched by name. 7 differ in tier, XP, type, cost, usage or prerequisite; 4 have rules text that reads materially differently (similarity below 0.75).

| Talent | Sheet key | Differences |
|---|---|---|
| Borrowed Hands | `borrowed_hands` | prerequisite book "Workshop Wisp" / sheet Resonant Patch and Workshop Wisp (Familiar) |
| Crew Signals | `crew_signals` | usage book Once on your turn / sheet scene |
| Instinctive Partnership | `instinctive_partnership` | usage book Once on your turn / sheet — |
| Linked Restoration | `linked_restoration` | type book No Action / sheet free_action; prerequisite book "Borrowed Hands or Emergency Restart" / sheet Borrowed Hands |
| Stand Behind Me | `stand_behind_me` | prerequisite book "Brace the Frame and Bonded Construct" / sheet Resonant Armament |
| Cathedral of Scrap | `cathedral_of_scrap` | prerequisite book "Battlefield Reclamation" / sheet Instinctive Partnership |
| Unbroken Creation | `unbroken_creation` | prerequisite book "Emergency Restart and Linked Restoration" / sheet Instinctive Partnership or Linked Restoration |

Rules text to re-read: Cathedral of Scrap (0.54), Aegis Engine (0.66), Return to the Bond (0.67), Living Workshop (0.68).

## Questions for the author or Kameron

1. Apply the seven talent renames (each needs a key migration)? (Kameron, 2026-12-27: as label changes only, no key migration; item 58.)
2. Specialist entry requirements: drop the conditions the book does not print (Arcana 40%, Bioforged's skill condition, Bladeweaver's Unarmed option, Soul Forger's Engineering)? (Author, 2026-12-26, Q38: yes; item 60.)
3. Pathfinder and Soulmender secondary skills: take the book's lists? (Revision 1.2: Soulmender matches the sheet again; Pathfinder is Q39; author, 2026-12-26: take the book's Firearms (Rifle); item 61.)
4. At will versus a Scene or Session tracker on 15 career talents: confirm each with the author?
5. Store the book's No Action type, or keep free_action?
6. Pathfinder The Hunt Ends Here and Slicer Black Trace Nullifier have no rules text in the book. Send to the author. (Answered: the author's addendum of 2026-12-21, printed in Revision 1.2.)

## Validation checklist

- [ ] Every career's primary and secondary skills match the Career Profile.
- [ ] Specialist entry requirements match the Entry Requirements tables.
- [ ] Every talent's tier, XP, type, cost, usage and prerequisite match.
- [ ] Renamed talents migrate stored attrs without losing a purchase.
