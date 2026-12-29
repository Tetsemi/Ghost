# Volume I Revision 1.2 — what changed from the P09 export

**Source:** *Ghost of Arcadia Core Rules, Volume I: Characters & City*, First Edition — Revision 1.2, Word file received from the author 2026-12-26, committed as `Source/Ghost-of-Arcadia-Volume-I-Characters-and-City-v1.2.docx`. **Revision 1.2 is the base for all Volume I work from 2026-12-26.** It replaces the P09 Word-compatible export of 2026-12-21, which the chapter documents in this folder were written against.
**Sheet checked:** `Tetsemi/Ghost`, branch `Claude`, commit `1dec0bf` (2026-12-26).
**Source stamp:** a DataMap entry changed to follow Revision 1.2 cites `characters_and_city-u`, version `3.261226`, date `2026-12-26` (the date received; the file carries no revision date of its own). Entries stamped `3.261221` stay as they are until their data changes.

Nothing in this document had been changed on the sheet when it was written. The Chapter 6 (Backgrounds) rows were built on 2026-12-29 (Todo 145), as their Status cells say.

## How the comparison was made

Both Word files were converted to Markdown with pandoc and compared paragraph by paragraph, then word by word within each changed paragraph; the Background chapter, which P09 printed as images with alt text and Revision 1.2 prints as tables, was compared from the document XML in reading order. Background Features, kits and Contacts, and Career and Ancestry talent text were then compared with `translation.json`. 189 passages differ. Most are new sidebars, worked examples and summary tables that restate rules P09 already had (Chapter 9 alone gains more than a dozen such tables); those are not listed below unless a sentence in them adds a rule.

Editorial changes, listed once here and not again:

- **"GM" becomes "Guide"** everywhere but one line (Soul Forger's reclaimed frame). P09 said GM in that line and in the Backgrounds chapter.
- **A new "Start Here" page** before the opening fiction, and new introductory sidebars in Chapters 1 to 3 (what a Ghost, Fixer, Contract and Crew are, when to roll, Session Zero, transport, Omni flags, thin places). Chapter 2 now points to the *New Arcadia District Quick Reference* and ghostofarcadia.com for district detail, which agrees with the author's Q19 ruling.
- **The Chapter 4 worked example is renamed** Davan Rek to Darian Vossler; the build is unchanged.
- **Page numbers moved.** Chapter starts by the contents page:

| Chapter | P09 | Revision 1.2 |
|---|---|---|
| Start Here | — | 7 |
| The Aldren Job | 7 | 8 |
| 1 Welcome to New Arcadia | 16 | 17 |
| 2 New Arcadia at a Glance | 32 | 34 |
| 3 Living in New Arcadia | 42 | 44 |
| 4 Character Creation | 55 | 58 |
| 5 Ancestries | 82 | 87 |
| 6 Backgrounds | 188 | 193 |
| 7 Skills | 210 | 216 |
| 8 Careers | 227 | 233 |
| 9 Core Rules | 441 | 449 |

## What Revision 1.2 settles

| Item | What changed | Sheet | Todo / question |
|---|---|---|---|
| Pathfinder **The Hunt Ends Here**, Slicer **Black Trace Nullifier** | Now printed with Type, cost, usage and rules text. | Already carries both word for word (from the author's CS02 addendum). | Item 87 (closed 2026-12-21); the Chapter 8 "book defect" note is resolved. |
| **Soulmender secondary skills** | Back to Arcana, Insight, Veil Lore, Science (Biology), **Occult Lore, Spirit Lore**: P09's Dodge and Firearms (choose one) are gone. | Already the sheet's list. | Item 61 and Q39, Soulmender half: answered, nothing to change. |
| Codeweaver **Overcode Detonation** | A shut-down target reboots on **matching or exceeding** the original Success Tier (P09: a higher tier). | Already says "matches or exceeds". | None. |
| **Build and Damage Bonus** above 444 | Each further 80 points adds Build +1 and Damage Bonus +1d6 ("445–524 corresponds to Build +6 and +5d6"). P09's sentence counted from 364, against its own table. | Stops after 445–524. | Item 95: now a stated rule with no upper limit. |
| **Ancestry path names** for Feran, Khadra, Kitsu and Veyra | Not new: both P09 and Revision 1.2 name the five paths in each ancestry's talent introduction, in the same order as the Tier 1 list, and say each Tier 2–4 Talent requires the preceding Talent in its branch. The 2026-12-21 review missed them. | Not built (item 101). | Q32 answered by the book except its casing question. |
| Chapter 9 worked example, *Raw and effective ratings* | Raw 65%; ordinary −30% capped to −20%; Bloodied and Tired bring it to −40%; final floor −30%, so 35%; Fumble only on 100 because the raw rating is 65. | The sheet's `finalDiceModifier` and Fumble rating (items 44 and 45, built 2026-12-21) give the same numbers. | None. |
| Chapter 9, Full Night's Rest | Order: the daily HP assessment (Field 1, Shelter 2, Clinic 4), then Healing Saturation clears, then full Strain and the strain-compound dose limit resets. | Full Rest resets doses; HP assessment and Saturation are item 69. | Item 69 gets the order. |

## What changed that the sheet does not carry yet

### Chapter 4 — Character Creation

No change needs code. New sentences, all matching the sheet or GM-side: Blood Debt cannot be combined with optional Debt (enforced); a free Tier 1 Ancestry Talent that depends on a training choice is recorded provisionally and confirmed in Step 7; changes during play follow §9.7 and creation pools are never recalculated; meeting an NPC does not add a Contact; a new summary table of what Mundane and Awakened grant and of the Step 7 pool eligibility (both as built, items 40 and 76).

### Chapter 5 — Ancestries

No name, tier, prerequisite, Type, cost or usage line changed; the two renames (item 58) and the At-will usages (item 81) stand as in P09. Rules text:

| Where | Revision 1.2 adds | Sheet |
|---|---|---|
| Khadra talent introduction | A Khadra direct damage reduction cannot combine with another **Talent- or Perk-granted** direct reduction (P09: Talent-granted). | `talent_khadra_resilient_structure_rules-u` still ends "another Talent-granted direct damage reduction" (the book's own Resilient Structure text has said "Perk or Talent" since P09). Item 59. |
| Veyra **Resonant Survey** | "Recognizing a physical irregularity does not establish its purpose; use an appropriate Skill to interpret an unfamiliar opening, object or installation." | Not in the sheet text. Item 59. |
| Khadra **Dense Physiology** | Drops buoyancy: equipment, transport and activities "involving support of body weight" must accommodate the mass; the line that Khadra can learn to swim is gone. | Still says "buoyancy or supporting body weight". Item 59. |
| Kitsu, Nari | Ear and tail movement can carry ordinary meaning; speaking Nari does not grant Layered Address's coded communication. | No sheet text. GM-side. |
| Draevi, Khadra *At a Glance* | Hooved feet; Khadra typical weight 120–180 kg. | No sheet text. |

Checked again on 2026-12-26 Feature by Feature against the sheet (the table above came from a comparison with P09, which is no longer to hand): five of the 32 Features and Inherent Traits differ from Revision 1.2, among them Draevi **Economical Motion**, which the book costs 1 Strain with at least 2 current Strain where the sheet has 2 and 3. Item 152 lists them. Only Alteri has a section that is neither Feature nor Talent, "Ancestral Memory in Play": item 153, Q40.

### Chapter 6 — Backgrounds

| Background | Revision 1.2 | Sheet | Status |
|---|---|---|---|
| Enforcer | Trained Skills: **Intimidate** replaces Investigation. | `trained_skills` has `investigation`. | **Built 2026-12-29 (item 145):** Intimidate in the list and on the Enforcer block; `reconcileRetiredBackgroundSkills` clears an Enforcer's Investigation tick on open and logs it (Academic keeps Investigation). |
| Devotee | Perform (Ritual or **Oration**) (P09: Oratory). | Ritual or Vocal. | Ruled by Kameron 2026-12-23 (item 65) against "Oratory": keep the sheet's Perform set, Devotee keeping Ritual or Vocal. Unchanged by item 145 (2026-12-29): the sheet has no Perform (Oration); Kameron confirmed the ruling stands the same day. |
| Nomad | Kit **Wayfarer's Kit** (portable commlink, emergency power, personal lighting, shelter kit; a keepsake may be kept as a personal possession) replaces Keepsake Relic. | `keepsake_relic`. | **Built 2026-12-29 (item 145):** a label change, the key kept, the row moved to its place by name. |
| Privileged | Kit **Legacy Portfolio** (retained assets, family records, inherited credentials and valuables, set at creation; an heirloom may be kept) replaces Family Relic. | `family_relic`. | **Built 2026-12-29 (item 145):** a label change, the key kept, the row moved to its place by name. |
| Underworld | Kit **Black-Market Reserve** (a limited reserve of Credits, tradeable goods and supplies; a debt marker grants no Debt, Credits or Ally) replaces Debt Marker. | `debt_marker`. | **Built 2026-12-29 (item 145):** a label change, the key kept, the row moved to its place by name. |
| Corporate, Devotee, Fringer, Media, Nomad, Privileged, Survivor, Underworld | Feature text tightened: Corporate Framing (remove the Penalty Die before cancellation; grants no credentials, clearance or access), Doctrine Before Fear ("freely embraced" belief; "not divine favor or magical power"), Edge Sense (based on what you can observe; any unfamiliar environment, not only the Fringe), Shape the Story (feeds and rumours only; no change to evidence, Heat or Wanted), Always an Exit (the Guide confirms plausibility; an opportunity, not an escape), Social Gravity ("1 Bonus Die"), Against All Hardship (Chapter 9 reroll limits; the cost cannot reverse the success), Known Quantity (does not override hostility, betrayal, pursuit or faction conflict). Every Feature now reads "Session" and "Guide". | P09 wording ("session", "GM", "+1 bonus die"). | **Built 2026-12-29 (item 145)**, the book's text. The comparison above missed four more: Laborer's Work Through It adds "Luck expenditure" to what it cannot combine with, and Contextual Analysis, Environmental Discipline and Streetwise Instinct differ only by "Session"; all four take the book's text too. |
| Devotee, Fringer, Survivor | Kit and Contact text: Hidden Doctrine Cache (no Forbidden Lore or spells), Mark of the Faithful (a cosmetic implant gives no cyberware benefit; a functional one needs its profile and Load), Watcher or Handler (a mentor or community representative "according to the tradition"), Hidden Cache Marker (set the contents with the Guide; finite, does not replenish), Evidence of Before (set its value with the Guide). | P09 text. | **Built 2026-12-29 (item 145):** the book's text. |
| Survivor | Go-Bag text. | Differs from both P09 and Revision 1.2 (an older wording). | **Built 2026-12-29 (item 145):** the book's text; the kit column, which had Go-Bag above Evidence of Before, now sorts by name. |

### Chapter 7 — Skills

No skill, base, specialisation or rule changed. New tables restate the improvement procedure (5 / 10 XP or a Train a Skill action, d100 against the permanent rating, +1d10 rerolling 1s and 2s or +2, cap 99%) and new paragraphs define base, permanent and effective ratings and separate skill substitution from an alternative attempt and a reroll. "Archanotech" is still printed 22 times (Q34).

### Chapter 8 — Careers

No talent name, tier, prerequisite, Type, cost or usage line changed except the two Tier 4 talents now printed (above); items 58, 59, 60 and 81 stand as written against P09. The Specialist entry requirements are unchanged (Q38). Pathfinder still lists Firearms (Rifle) where the sheet has Listen, and Hollow Watch still names Listen (Q39).

Talent rules text the sheet does not yet carry (item 59):

| Career | Talent | Revision 1.2 |
|---|---|---|
| Combat Engineer | Improvised Expertise | **Rule changed:** ignore Penalty Dice caused by plausible improvised tools, or gain one Bonus Die with proper tools; provides no missing components, access or equipment with no practical substitute. (P09: ignore penalties for lacking tools.) |
| Faceman | Speak Their Language | Needs a viable means of communication; grants no fluency in an unknown language. |
| Pathfinder | Veil-Sign | Grants no Veilsight and reveals nothing you cannot perceive or support from evidence. |
| Gravesinger | Practiced Movements | Skill names Melee Weapons and Firearms (Specialization) (sheet: Melee, Firearms (Specify)). |
| Gravesinger | Deep Siphon | HP actually lost **excludes damage absorbed by Temporary HP**. |
| Gravesinger | Deathmark | Deathmarks from several Gravesingers on one target do not stack. |
| Sigilbound | Aegis Absolute | The 20 is applied after Soak **as the chosen direct damage reduction** (P09: after Soak and other reductions). |
| Sigilbound | Punishing Ground | Forced movement into or through the ward can trigger its resistance and damage (once per Round) but is not interrupted (P09: forced movement resolves normally). |
| Stormweaver | Elemental Aegis | Compared with other *passive* magical reduction; cannot combine with another activated direct reduction on the same hit. |
| Soul Forger | Brace the Frame | The universal direct damage reduction rules apply; Soak is separate. |

Career rules text the sheet does not hold as text (GM-side; listed for completeness): Pathfinder's Quarry (ordinary tracking needs no Quarry; a pursuit across Scenes needs a new designation); Mindbender's illusion rules (an environmental illusion affects sensors only through the senses it affects; a mind-directed effect cannot deceive a machine); Arcane Gunslinger and Bladeweaver may each keep one Bound Focus at once; Bioforged cultivated weapons use Unarmed and do not qualify for Bladeweaver Talents, and its damage-reduction rule now counts Perks and Ancestry Talents; arcane casting allowances are shared across schools and Careers; a Career Talent does not teach a spell of a similar name. The later-Career rule "You cannot leave eligible Skills below 50% in order to convert points voluntarily" matches the sheet, which converts only what does not fit (item 98). The Combat Engineer kit *Siege Systems Kit* is renamed *Breach and Security Kit*, and the Marksman, Operator and Pathfinder kits now include "the ammunition listed in its equipment package" instead of one full load or magazine; the sheet has no career kits.

New reference tables: Find your Career (roles), Reading a Talent (Charged Temper), Nominal Advancement Investments, and Talent XP progression (Core and Arcane 5, 10, 15, 20, 30; Ancestry and Specialist 10, 20, 30, 40), all as the sheet charges.

### Chapter 9 — Core Rules

| Rule | Revision 1.2 | Sheet | Status |
|---|---|---|---|
| Negative effective rating | "Display and resolve that rating as 00%", keeping the raw rating for Critical, Fumble and permission. | 173 of the 175 roll buttons send `{1, rating + modifier}kh1`, so the card shows 1%. | **Built 2026-12-29 (item 147):** every target floors at 00%, the Luck roll and the initiative scripts included. (This row said item 148 until then; the item is 147.) |
| Bonus and Penalty Dice | A units 0 with tens 0 reads 100; a Bonus Die keeps the lower candidate, a Penalty Die the higher; only the selected result can be Critical or Fumble. | The Bonus/Penalty ability rolls one extra tens die for the player to read. | GM-side (reading rule). |
| Assist, Push, changing results | An ordinary Assist does not trigger effects that need the assistant to succeed; Luck and outcome conversion never combine unless stated; changing a result refreshes nothing; a new Scene cannot be made only to refresh uses. | Not modelled. | GM-side. |
| Strain | An explicit minimum-current-Strain requirement cannot be met by paying HP; recovering Strain does not wake a character unconscious from 0 HP. | Not modelled. | GM-side. |
| Resource thresholds | Bloodied below half HP, Tired below half Strain (−10% each), Exhausted at 0 Strain. | Bloodied and Tired as built (item 45). | Matches. |
| Rests | Brief Catch 1d6, Short Rest 1d6+3, Extended Rest 2d6+4, Full Night's Rest full; continuous rest recovers once at the highest tier. | As built. | Matches. |

## Still open after Revision 1.2

The author answered Q34, Q37, Q38 and Q39 later on 2026-12-26 (`Documentation/GoA_Author_Questions_Discord.md`, *Answered by the author (2026-12-26)*); each line below says how.

- **Q34** "Archanotech": Volume I still prints it 22 times (Skills 8; Careers 14: Codeweaver 3, Combat Engineer 1, Slicer 1, Soul Forger 9). The page list in Q34 is P09's. Answered: Arcanotech is canonical, and the books are to be corrected; nothing changes on the sheet.
- **Q36 / Q37** Speed Rating: the author said on 2026-12-22 that the book would say Speed Rating takes the condition penalties. Revision 1.2's Speed Rating text is word for word P09's, with no condition penalty, so the promised update is not in this revision. Answered (Q37): −10 per condition, at most −30, off DEX + Athletics%, held to 0–14; item 150.
- **Q38** Specialist entry requirements: unchanged. Answered: keep Revision 1.2's; item 60.
- **Q39** Pathfinder: unchanged (Firearms (Rifle) for Listen; Hollow Watch names Listen). Answered: the book is right; item 61.
- Item 58 renames, item 59 prerequisites and Types, item 60, item 81 At-will usages: unchanged.
- No "long rest" in the book (as in P09); the top rest is still Full Night's Rest.
