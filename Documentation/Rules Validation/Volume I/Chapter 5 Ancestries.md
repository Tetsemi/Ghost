# Volume I, Chapter 5: Ancestries — sheet validation

**Source:** *Ghost of Arcadia Core Rules, Volume I: Characters and City*, First Edition, P09 Word-compatible export received 2026-12-21 (superseded by Revision 1.2). Chapter 5, printed pages 82–187 by the book's contents page.  
**Compared against:** `Tetsemi/Ghost`, branch `Claude`, commit `dc8b78c` (2026-12-19).  
**Revision 1.2 (2026-12-26):** the base from now on (`Source/Ghost-of-Arcadia-Volume-I-Characters-and-City-v1_2.docx`); this chapter starts on printed page 87. What it changed in this chapter is in [Revision 1.2 Changes](Revision%201.2%20Changes.md#chapter-5--ancestries). The rows below compare the P09 export with the sheet at `dc8b78c` and were not re-checked against today's sheet; many have been built since, so read the Todo list for their state.  
**Sheet areas:** `ancestryDataMap` (stats, traits, talents), the Ancestry Talent XP total.

Statuses: **Matches** — book and sheet agree. **Differs** — both have it and disagree. **Missing** — the book has it and the sheet has nothing. **Conflicts** — the book disagrees with an earlier ruling or deliberate sheet behaviour. **Confirm** — not settled by reading the code; check in the sandbox or ask. **GM-side** — table procedure the sheet does not need to model.

Nothing in this document has been changed on the sheet.

## Summary

The Ancestry 3.0 migration (December 2026) left the sheet close to this chapter. All eight ancestries match on attribute minimums, ancestral language, and the names of their three Ancestry Features and one Inherent Trait (Feature rules text agrees at 0.76 similarity or better; most above 0.9). That measure missed real differences: against Revision 1.2, five Features differ, one in its Strain cost (item 152). Of 160 Ancestry Talents, 158 match by name. Two are renamed with changed rules (Alteri **We Carry One Another**, sheet *Shared Resolve*; Lyranni **The Untroubled Mind**, sheet *Eye of the Storm*). The remaining differences are mostly usage: talents the book marks **At will** that the sheet tracks once per Scene.

## Rules that bear on sheet code

| # | Rule (book) | Sheet today | Status |
|---|---|---|---|
| A1 | Ancestry gives no Attribute bonus or penalty; it may set different minimums or maximums. | Floors per ancestry; ceilings 80/90 for all. | Matches. |
| A2 | Three Ancestry Features, one Inherent Trait and **one free Tier 1 Talent**; further Talents cost 10 / 20 / 30 / 40 XP by tier; each Tier 2–4 Talent needs its listed prerequisite; **only one Tier 4 Capstone**. | −10 free-pick credit; tier costs 10/20/30/40; one-capstone lock. | Matches. |
| A3 | One ability-granted reroll per roll and one Success Tier improvement, under the Chapter 9 rules. | Not modelled. | GM-side. |
| A4 | Cyberware replacing anatomy behind an Ancestry Feature removes the Feature unless the replacement replicates it. | None. | GM-side. |
| A5 | Talents marked **At will** in the book (for example Veyra Echo Signature, Through the Gaps, A Third Anchor, Acoustic Horizon, Function Before Form; Draevi Body Like the Road; Feran Scent Memory, Beyond Sight; Kitsu Soundweaver, Choose Your Moment; Khadra Back in Service; Lyranni Veilsight) carry `usage_limit: "scene"` on the sheet, so a tracker box limits them. | See the per-ancestry tables. | **Differs** on every one listed; confirm with the author that At will is intended before removing the trackers. |
| A6 | Several Downtime talents are "Once per Downtime" (Human It's Who You Know, Better Terms; Khadra Salvage the Pieces; Kitsu An Introduction; Lyranni Rigorous Study, Masterclass; Feran Self-Directed Practice). | `usage_limit` empty. | Minor: the sheet has no per-Downtime tracker. |

## Talent comparison (generated)

Talents were read from the book's tier lists and matched to `ancestryDataMap[ancestry].talents` by translated name. Compared: tier, XP, Type, Strain cost, usage and prerequisite. Rules text was compared by word-level similarity; "Rules text to re-read" lists talents below 0.75, where the wording changed enough that a person should read both versions.

### Alteri (`alteri`)

20 talents in the book; 19 matched by name. 1 differ in tier, XP, type, cost, usage or prerequisite; 7 have rules text that reads materially differently (similarity below 0.75).

**Name differences:** book **We Carry One Another** (Tier 4) has no sheet entry; sheet **Shared Resolve** (`shared_resolve`, Tier 4) is not in the book.

| Talent | Sheet key | Differences |
|---|---|---|
| Read Ahead | `read_ahead` | usage book Once per Round during structured action / sheet scene |

Rules text to re-read: Attentive Senses (0.56), Deliberate Motion (0.57), Unshaken Presence (0.62), Living Memory (0.64), Nothing Overlooked (0.64), Read Ahead (0.70), Familiar Refrain (0.71).

### Draevi (`draevi`)

20 talents in the book; 20 matched by name. 1 differ in tier, XP, type, cost, usage or prerequisite; 7 have rules text that reads materially differently (similarity below 0.75).

| Talent | Sheet key | Differences |
|---|---|---|
| Body Like the Road | `body_like_the_road` | usage book At will / sheet scene |

Rules text to re-read: Keeper of the Last Fire (0.31), Deep Reserves (0.59), The Road Goes On (0.61), Lessons Carved in Flesh (0.69), Many Hands (0.70), Unbroken Path (0.72), In Step (0.72).

### Feran (`feran`)

20 talents in the book; 20 matched by name. 4 differ in tier, XP, type, cost, usage or prerequisite; 12 have rules text that reads materially differently (similarity below 0.75).

| Talent | Sheet key | Differences |
|---|---|---|
| Scent Memory | `scent_memory` | usage book At will / sheet scene |
| Reflexive Recovery | `reflexive_recovery` | cost book None or 2 Strain / sheet strain — |
| Self-Directed Practice | `self_directed_practice` | usage book Once per Downtime / sheet — |
| Beyond Sight | `beyond_sight` | usage book At will / sheet scene |

Rules text to re-read: Controlled Descent (0.41), I've Got You (0.43), Sensory Discrimination (0.46), Self-Directed Practice (0.49), Reflexive Recovery (0.50), Untouchable (0.60), Scent Memory (0.60), Evasive Instinct (0.64), In Your Footsteps (0.65), Unbroken Grace (0.70), Never Leave Them Behind (0.74), World of Echoes (0.75).

### Humans (`human`)

20 talents in the book; 20 matched by name. 4 differ in tier, XP, type, cost, usage or prerequisite; 7 have rules text that reads materially differently (similarity below 0.75).

| Talent | Sheet key | Differences |
|---|---|---|
| Make Every Second Count | `make_every_second_count` | cost book 1 Strain / sheet strain 2 |
| It’s Who You Know | `its_who_you_know` | usage book Once per Downtime / sheet — |
| I’ve Run Worse Odds | `ive_run_worse_odds` | cost book 2 additional Strain (4 Strain total including Push) / sheet strain 4 |
| Better Terms | `better_terms` | usage book Once per Downtime / sheet — |

Rules text to re-read: In the Nick of Time (0.37), Renaissance Mind (0.50), Quick Study (0.55), Make Every Second Count (0.64), Opportunity Knocks (0.68), Know the System (0.71), Never Tell Me the Odds (0.71).

### Khadra (`khadra`)

20 talents in the book; 20 matched by name. 2 differ in tier, XP, type, cost, usage or prerequisite; 10 have rules text that reads materially differently (similarity below 0.75).

| Talent | Sheet key | Differences |
|---|---|---|
| Salvage the Pieces | `salvage_the_pieces` | usage book Once per Downtime / sheet — |
| Back in Service | `back_in_service` | usage book At will / sheet scene |

Rules text to re-read: The Weight of My Words (0.44), Terms of Understanding (0.57), Interpose (0.62), Sheltering Presence (0.63), The Line Is Here (0.64), Temper of the Soul (0.66), Nothing Beyond Saving (0.67), Structural Eye (0.72), Resilient Structure (0.73), Hold Fast (0.74).

### Kitsu (`kitsu`)

20 talents in the book; 20 matched by name. 3 differ in tier, XP, type, cost, usage or prerequisite; 5 have rules text that reads materially differently (similarity below 0.75).

| Talent | Sheet key | Differences |
|---|---|---|
| Soundweaver | `soundweaver` | usage book At will / sheet scene |
| Choose Your Moment | `choose_your_moment` | usage book At will / sheet scene |
| An Introduction | `an_introduction` | usage book Once per Downtime / sheet — |

Rules text to re-read: Layered Address (0.66), Cultivated Bonds (0.68), Three Moves Ahead (0.69), Nothing Out of Place (0.73), The Artisan’s Touch (0.74).

### Lyranni (`lyranni`)

20 talents in the book; 19 matched by name. 4 differ in tier, XP, type, cost, usage or prerequisite; 3 have rules text that reads materially differently (similarity below 0.75).

**Name differences:** book **The Untroubled Mind** (Tier 4) has no sheet entry; sheet **Eye of the Storm** (`eye_of_the_storm`, Tier 4) is not in the book.

| Talent | Sheet key | Differences |
|---|---|---|
| Veilsight | `veilsight` | usage book At will / sheet scene |
| Rigorous Study | `rigorous_study` | usage book Once per Downtime / sheet — |
| Beyond the Veil | `beyond_the_veil` | cost book 2 Strain to activate Veilsight / sheet strain —; usage book At will / sheet session; prerequisite book "True Veilsight" / sheet True Veilsight |
| Masterclass | `masterclass` | usage book Once per Downtime / sheet — |

Rules text to re-read: Masterclass (0.60), The Decisive Word (0.65), Mastery of the Moment (0.74).

### Veyra (`veyra`)

20 talents in the book; 20 matched by name. 5 differ in tier, XP, type, cost, usage or prerequisite; 13 have rules text that reads materially differently (similarity below 0.75).

| Talent | Sheet key | Differences |
|---|---|---|
| Echo Signature | `echo_signature` | usage book At will / sheet scene |
| Through the Gaps | `through_the_gaps` | usage book At will / sheet scene |
| A Third Anchor | `a_third_anchor` | usage book At will / sheet scene |
| Acoustic Horizon | `acoustic_horizon` | usage book At will / sheet scene |
| Function Before Form | `function_before_form` | usage book At will / sheet scene |

Rules text to re-read: Critical Dependency (0.45), Many Voices, One Purpose (0.56), Distributed Expertise (0.56), A Third Anchor (0.64), Purpose Rewritten (0.65), The Shape of Silence (0.66), Function Before Form (0.66), Nothing Works Alone (0.69), Echo Signature (0.70), Resonant Survey (0.70), Second Purpose (0.71), The Missing Perspective (0.72), Through the Gaps (0.73).

## Questions for the author or Kameron

1. Talents the book marks At will (13 ancestry talents) carry a Scene or Session tracker on the sheet. Remove their trackers?
2. Rename Alteri Shared Resolve to We Carry One Another and Lyranni Eye of the Storm to The Untroubled Mind, with their new rules (both need key migrations)? (Kameron, 2026-12-27: as label changes only, with the new rules; item 58.)

## Validation checklist

- [ ] Every ancestry talent's tier, XP, type, cost, usage and prerequisite match the book.
- [ ] Feature and Inherent Trait text matches.
