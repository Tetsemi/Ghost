# Volume I Characters and City — sheet validation

One document per chapter of *Ghost of Arcadia Core Rules, Volume I: Characters and City* (chapters 1 to 9), each comparing what the book says against the sheet on branch `Claude` at commit `dc8b78c` (2026-12-19). The source was the P09 Word-compatible export received 2026-12-21 (byte-identical to the file compared; now in `Documentation/Archive/Source/`).

**Revision 1.2 is the base from 2026-12-26.** The author's First Edition Revision 1.2 (`Source/Ghost-of-Arcadia-Volume-I-Characters-and-City-v1_2.docx`) replaces P09. [Revision 1.2 Changes](Revision%201.2%20Changes.md) lists everything it changed, with the sheet's state at commit `1dec0bf` and the Todo item for each; each chapter document links to its section there. The chapter documents themselves still record the P09 comparison against `dc8b78c`, and many of their rows have been built since: read the Todo list for the current state. Revision 1.2 changes no talent name, tier, prerequisite, Type, cost or usage line, no Chapter 7 Skill and no Perk or Flaw; it changes Background skills, kits and Feature text, some Career and Ancestry talent text, and adds summary tables throughout. The Foreword and the opening fiction (*The Aldren Job*) hold no rules and have no document. The companion set for chapters 10 to 20 is in `../Volume II/`.

These documents change nothing on the sheet. Each finding is meant to be ruled on and fixed in its own delivery, using the chapter's checklist as the pass conditions.

## Chapters

| Chapter | Headline |
|---|---|
| [1 Welcome to New Arcadia](Chapter%201%20Welcome%20to%20New%20Arcadia.md) | Introduction; agrees with the sheet. Draevi and the flat off-school cost are now in the book. |
| [2 New Arcadia at a Glance](Chapter%202%20New%20Arcadia%20at%20a%20Glance.md) | Three city bands against the sheet's eight zones; almost none of the sheet's 36 districts are named; district data deferred to the *Ghost Guide to New Arcadia*. |
| [3 Living in New Arcadia](Chapter%203%20Living%20in%20New%20Arcadia.md) | World-building; Omni flags and permits are Guide-side. |
| [4 Character Creation](Chapter%204%20Character%20Creation.md) | Pools, limits, derived stats, Perks, Flaws, Allies and Debt all match. The free Career Talent credit, Speed Rating's condition penalty and the Mundane bonus Skill differ; ten Perk/Flaw descriptions were tightened. |
| [5 Ancestries](Chapter%205%20Ancestries.md) | 158 of 160 talents match by name; two renamed with new rules; 13 At-will talents carry trackers on the sheet. Features, minimums and languages match. |
| [6 Backgrounds](Chapter%206%20Backgrounds.md) | All 13 match on skills, kits and Contacts; three Feature names changed; Laborer's Feature tightened. Revision 1.2: Enforcer trains Intimidate, not Investigation; three kits renamed; eight Features tightened. |
| [7 Skills](Chapter%207%20Skills.md) | Bases match except Pilot (Mech/Walker); Science (Alchemy) is new; Perform and several skill labels differ; 5/10 XP improvement cost and the 99% ceiling. |
| [8 Careers](Chapter%208%20Careers.md) | 623 of 630 talents match by name; seven renames (answering Todo 41); 32 prerequisite differences; four specialist entry requirements carry extra conditions; two talents printed without rules text (printed in Revision 1.2). Revision 1.2: Soulmender's skills match the sheet again; ten talents' text tightened. |
| [9 Core Rules](Chapter%209%20Core%20Rules.md) | Fumble range uses the modified skill on the sheet (book: raw); the −30 penalty procedure; rests match; Volume II cites §10.x for what is §9.x. |

## Decisions needed before building

1. **Free Career Tier 1 Talent** (Chapter 4, C10): the book gives none; the sheet has credited 5 XP since 2025.
2. **Spell XP at creation** (Chapter 4, C11; Volume II Chapter 16, M1): both volumes say Foundational XP only. The Todo list holds two 2026-12-09 answers, one removing the separate 30 Spell XP and one keeping it.
3. **Skill ceiling** (Chapter 7, S3): 99% in both volumes against 90% in Todo 42.
4. **Renames that need migrations**: seven Career talents and two Ancestry talents (Chapters 5 and 8).
5. **Specialist entry requirements** (Chapter 8): the sheet requires things the book does not print.
6. **At will against a usage tracker**: 13 ancestry and 15 career talents.
7. **District data** (Chapter 2): needs the *Ghost Guide to New Arcadia*.

## Defects that need no ruling

- The Fumble range is chosen from the modified skill in eight roll templates and in `!initdex`; the book uses the raw rating (Chapter 9, R2).
- The condition penalty procedure (ordinary ±20, exceptional penalties, final −30) is not what the worker does (Chapter 9, R3; same as Volume II Chapter 15, C2).
- `recalcMov` lowers DEX by condition penalties; the book's Speed Rating does not (Chapter 4, C6).
- Pilot (Mech/Walker) base is 5 on the sheet and 1 in the book (Chapter 7, S1).

## For the author

- Pathfinder **The Hunt Ends Here** and Slicer **Black Trace Nullifier** are printed with a name and prerequisite only. (Answered by the author's addendum, 2026-12-21; printed in Revision 1.2.)
- Volume II refers to "Volume I, Core Rules, §10.4, §10.5, §10.7, §10.8"; the Core Rules are Chapter 9.
- *Archanotech* (book) against *Arcanotech* (sheet labels), and *Full Night's Rest* against *Full Rest*. (Q34; Revision 1.2 still prints Archanotech 22 times.)

## How the comparison was made

The docx was converted to Markdown with pandoc and split at its chapter headings. (Revision 1.2 was compared with P09 the same way, paragraph by paragraph; see its document.) Perks, Flaws, Backgrounds, Skills and Career Profiles were parsed from their tables and entries; Ancestry and Career talents were parsed from their tier lists (name, prerequisite, Type / Cost / Usage line, rules text) and matched to the DataMaps by translated name. Rules text was compared by word-level similarity, and anything below 0.75 is listed to re-read rather than reported as a defect. Chapters 1 to 4 and 9 were read and checked by hand against the worker code named in each row. The matching scripts are working tools and are not in the repository.
