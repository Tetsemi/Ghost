# Volume II Field Reference — sheet validation

One document per chapter of *Ghost of Arcadia Core Rules, Volume II: Field Reference* (chapters 10 to 20), each comparing what the book says against what the character sheet does on branch `Claude` at commit `dc8b78c` (2026-12-19). The source is the Word-compatible export received 2026-12-21 (title page: First Edition, March 2026), committed as `Source/Ghost-of-Arcadia-Volume-II-Field-Reference-Word-Compatible.docx` (byte-identical to the file compared).

These documents change nothing on the sheet. Each finding is meant to be ruled on and then fixed in its own delivery, with its own commit and sandbox test, using the chapter's checklist as the pass conditions.

**They describe the sheet at `dc8b78c` and are not kept current.** Findings built since keep their original wording, with a "Built" note added where one was found (for example Chapter 11 E1, the armor layers, built 2026-12-22 as Todo 50; Chapter 18 H9, per-wound Major Wounds, built 2026-12-30 as Todo 70). Before acting on a finding, or quoting one as the sheet's current state, check `Documentation/Archive/Todo Done.md` and the code. Why: on 2026-12-30 the armor layer rule was put to Kameron as still open eight days after it had been built.

## Chapters

| Chapter | Book entries compared | Agree | Differ | Book only | Sheet only | Headline |
|---|---|---|---|---|---|---|
| [10 Weapons](Chapter%2010%20Weapons.md) | 140 | 63 | 44 | 33 | 4 | Firearm and melee profiles agree; rarity changed on 23 weapons; heavy weapons, ammunition pricing and the d3 step differ; Exotic weapons are new. |
| [11 Equipment](Chapter%2011%20Equipment.md) | 189 | 16 | 44 | 129 | 61 | Largest rewrite. Armor prices and some Soak changed; armor layering is not enforced; Omni devices, comms, surveillance, survival gear, drones and bots were replaced; Kinetic Shields, Armor Mods, Programs and Deck Mods are new. |
| [12 Cyberware](Chapter%2012%20Cyberware.md) | 101 | 26 | 55 | 20 | 17 | Most prices moved; six Vitality costs changed; Kinetic Reflex Suite and Voice Modulator swapped categories; optics, audio and limb enhancements rebuilt. |
| [13 Entertainment and Neural Media](Chapter%2013%20Entertainment%20and%20Neural%20Media.md) | 17 | 13 | 3 | 1 | 3 | Closest match; Lang-Chip: Basic is a rename; Skill Rig level and the 60% cap are not recorded. |
| [14 Vehicles](Chapter%2014%20Vehicles.md) | 73 | 2 | 14 | 57 | 62 | Catalog is now by vehicle type, not named model; Handling is a percentage; Monthly Upkeep, Condition states and Hardpoint Equipment are new; Additional Hardpoint conflicts with the book. |
| [15 Combat](Chapter%2015%20Combat.md) | — | — | — | — | — | Bloodied and Tired trigger at exactly half on the sheet but not in the book; the −30 penalty cap; Quick and Focused Aim stack on the sheet; initiative tie-break; conditions list changed. |
| [16 Magic](Chapter%2016%20Magic.md) | — | — | — | — | — | Sheet follows the casting rules; spells at creation from Foundational XP alone conflicts with the 30 Spell XP ruling. |
| [17 Slicing the ArcNet](Chapter%2017%20Slicing%20the%20ArcNet.md) | — | — | — | — | — | Mostly Guide procedure; deck ratings agree; current Stability and Programs are missing. |
| [18 Medical Care](Chapter%2018%20Medical%20Care.md) | — | — | — | — | — | Healing Saturation and per-wound records are missing; StimPax, Trauma Patch, NanoClot and strain-dose limits differ. |
| [19 Downtime](Chapter%2019%20Downtime.md) | — | — | — | — | — | Security packages stack on the sheet; the 99% advancement limit conflicts with the 90% ruling; no attribute XP reason. |
| [20 Lifestyles](Chapter%2020%20Lifestyles.md) | — | — | — | — | — | Tiers, slots and features all agree; Home District is new; the book's own High-and-above price ranges disagree with its floor plans. |

"Book entries compared" counts distinct names read from catalog tables and item entries, so a few are supply or resupply lines rather than items.

## Decisions needed before building

These contradict an earlier ruling or need the author, so no code should change until they are settled.

1. **Spell XP at creation** (Chapter 16, M1): both volumes say spells are bought with Foundational XP alone. The Todo list holds two 2026-12-09 answers: one removes the separate 30 Spell XP (held for the spell migration), the other records that a primary Arcane career grants 30. The sheet still grants it.
2. **Skill advancement ceiling** (Chapter 19, D5): Volume II stops improvement at 99%; Todo 42 (ruled 2026-12-19) caps every skill at 90.
3. **Who can clear a Major Wound** (Chapter 18, H10): Volume II adds clinics, street docs, rest tracks and the Trauma Patch to the 2026-12-19 ruling of Medicine or a Talent only.
4. **Additional Hardpoint** (Chapter 14, V7): the book says modifications cannot add Hardpoints.
5. **Retiring sheet presets with no book entry** (Chapters 11, 12, 14): about 140 sheet presets (named vehicles, Omni devices, comms, surveillance, drones, bots, some cyberware) are not in the book. Retiring any of them needs a reconciler for stored rows.
6. **Rest name**: Volume II writes *Full Night's Rest* 28 times; the sheet's rest is Full Rest.
7. **Spellings the sheet keeps by rule**: Pistol (40 times in Chapter 10) against Handgun, and *Archanotech* (107 times) against the sheet's *Arcanotech* labels. Flag to the author; change labels only, never keys.

## Defects that need no ruling

These are cases where the sheet's own intent and the book already agree on the rule and the code does something else:

- Bloodied and Tired use `<=` half instead of `<` half in four workers (Chapter 15, C1).
- The condition penalty is capped at −20 with no −30 final floor (Chapter 15, C2; confirmed by Volume I §9.3).
- The aim toggle allows Quick and Focused together for +20% (Chapter 15, C3).
- `stepDownDie` takes d4 to d2; the book's chain ends at d3 (Chapter 10, W1).
- The Lifestyle DT total adds every security package instead of the best one (Chapter 19, D1; Chapter 20, L1).
- Armor totals add every equipped piece regardless of layer (Chapter 11, E1).

## Source stamps

When an entry is updated from this volume, its `source` should name the Field Reference with a `3.YYMMDD` version (all source majors are 3 from 2026-12-08). No translation key exists yet for this document; add one (for example `field_reference-u`) in the first delivery that uses it.

## How the comparison was made

The docx was converted to Markdown with pandoc and split at its eleven chapter headings. For chapters 10 to 14, every catalog table, "Catalog details" table and item entry with a **Cost:** line was parsed, matched to sheet DataMap entries by translated label (plus a short list of confirmed renames such as Lang-Chip: Basic and the Cyber Audio levels), and compared on cost, rarity and each family's statistics (weapon profiles, armor Soak and layer, deck ratings, cyberware Vitality and Capacity, vehicle statistics). Every DataMap was read by evaluating its literal from `ghost_of_arcadia.html`. Chapters 15 to 20 were read and checked by hand against the worker code named in each row. The book's 60 images were checked; all are illustrations, none hold tables.

The matching scripts were working tools for this pass and are not in the repository. If these documents are to be regenerated after the sheet changes, the catalog comparison should become a `Check Scripts/` tool first.
