# Volume II, Chapter 12: Cyberware — sheet validation

**Source:** *Ghost of Arcadia Core Rules, Volume II: Field Reference*, First Edition (title page dated March 2026), Word-compatible export received 2026-12-21. Chapter 12, printed pages 164–213 by the book's contents page.  
**Compared against:** `Tetsemi/Ghost`, branch `Claude`, commit `dc8b78c` (2026-12-19).  
**Sheet areas:** `cosmeticwareDataMap`, `neuralwareDataMap`, `cyberOpticsDataMap`, `cyberOpticsModDataMap`, `cyberAudioDataMap`, `cyberAudioModDataMap`, `internalCyberDataMap`, `cyberlimbDataMap`, `cyberlimbModDataMap`; `recalcCtVitalityTotal`.

Statuses: **Matches** — book and sheet agree. **Differs** — both have it and disagree. **Missing** — the book has it and the sheet has nothing. **Conflicts** — the book disagrees with an earlier ruling recorded in the Todo list. **Confirm** — not settled by reading the code; check in the sandbox or ask. **GM-side** — table procedure the sheet does not need to model.

Nothing in this document has been changed on the sheet. It records what the book says against what the code does today, so each item can be ruled on and fixed in its own delivery.

## Summary

- **Prices moved in both directions.** Cosmeticware roughly doubled; most neuralware rose; CortexNode implants dropped to under a third (Mk1 50,000 Cr against 200,000 Cr); CyberEyes Levels 2 to 4 fell.
- **Vitality changed on six implants:** Neural Link (1, sheet 2), Kinetic Reflex Suite Level 1 (10, sheet 12) and Level 2 (20, sheet 28), and the three Cyber Audio levels (1 / 2 / 4, sheet 2 / 3 / 5). Vitality drives Arcane Capacity, so these change spell loadouts.
- **Cyber Audio and its enhancements were rebuilt.** The book sells generic Cyber Audio Levels 1 to 3 (matched here to the sheet's EchoTech, Clarity Systems and VoxCore suites) and eight enhancements, of which only Enhanced Balance Module, Selective Filter, Voice Stress Analyzer and the two Enhanced Hearing levels have sheet entries. Bug Detector, Level Dampener, Targeted Eavesdropper and Ultrasonic Detection are not in the book.
- **Optics enhancements were rebuilt.** Book: Low-Light Vision, Thermal Vision, Variable Focus Optics, Multispectrum Suite, SATA Interface, Identity Recognition Suite, Chameleon Mode, Flash Compensation. Sheet-only: Adaptive Aesthetics, Motion Tracker Overlay, Night Vision, Retinal Zoom, Tactical Feed, Target Recognition System, Veil Sight. Veil Sight is now built into the Etheric Vision eyes rather than sold separately.
- **Cyberlimb enhancements were rebuilt.** Book adds Grip Clamp, Precision Actuator Suite, Concealed Storage and Concealed Weapon Compartments, Jump Servos, Shock Dampeners, Silent Step System and Traction System. Sheet-only: Grapple Clamp, Climbing Clamps, Jump Boosters, Skate Rig.
- **New:** Neural Firewall (neuralware), the four Basic Cybernetic Organ Replacements (heart, liver, single lung, other organ). **Gone from the book:** Blood Infuser, Subdermal Holster.

## Rules that bear on sheet code

| # | Rule (book) | Sheet today | Status |
|---|---|---|---|
| C1 | Vitality = **natural** POW − installed Cyberware Load, minimum 0; disabled implants still count; Arcane Capacity equals that Vitality for an Awakened character. | `recalcCtVitalityTotal`: `Math.max(0, pow − total)` using the `pow` attr. | Matches in shape. **Confirm** `pow` is the natural score (no temporary modifier folded in). |
| C2 | Load cannot be raised above natural POW at installation; later POW loss causes no shutdown; repair and equal-or-lower replacement are allowed above the limit. | No installation guard. | **Gap.** The sheet could flag Load > POW on a new install. |
| C3 | Neuralware limit: **5 implants**, Neural Link excluded, CortexNode Mk3 takes 2; the limit cannot normally be raised. | `neuralware_slots` stored per implant and summed from `repeating_ct` and `repeating_neuralware`. | **Confirm** the sheet shows or enforces the cap of 5. |
| C4 | **Kinetic Reflex Suite is Neuralware** (1 slot each level). | Lives in `internalCyberDataMap`, so it does not count against the Neuralware limit. | **Differs.** Moving it changes which repeating section it lives in; needs a migration if rows exist. |
| C5 | **Voice Modulator is Internal Body Cyberware.** | Lives in `neuralwareDataMap` with `neuralware_slots: 1`, so it takes a Neuralware slot. | **Differs**, same migration note. |
| C6 | Etheric Vision Archanotech Eyes: Vitality 6, **Capacity 6 plus integrated Veil Sight**, 55,000 Cr. | `hyperion_etheric_vision`: capacity 8, 50,000 Cr; Veil Sight sold separately (`veil_sight`, 30,000 Cr, Illegal). | **Differs.** |
| C6a | CortexNode implanted decks: Mk1 Stability 4 / Programs 3 / Mods 1; **Mk2 Stability 6 / Programs 5 / Mods 1**; **Mk3 Stability 7 / Programs 6 / Mods 2**; each gives a Bonus Die on the initial Network Access roll only. | Effect text: Mk2 "Slots 4 / Mods 2", Mk3 "Slots 5". | **Differs** on Mk2 and Mk3. The ratings live only in translation text, so no worker reads them. |
| C7 | Installation price: Street Doc 80%, Licensed Clinic 100%, Specialist +25%; no installation roll. | Not modelled (price is the catalog price). | GM-side unless Kameron wants an installer choice on the row. |
| C8 | Optional playtest rule *Cyber Rejection*: +1 Load per implant with a positive Vitality cost, for 5 Foundational XP. | None. | Not modelled; optional. |
| C9 | Repair cost by Severity: Severe 25% (12.5% self-repair), Catastrophic 50% (25%), 100+ destroyed. | None. | GM-side (Chapter 18 and 19 procedure). |
| C10 | Replacing an organ or limb that carries an Ancestry feature removes that feature unless the replacement replicates it. | None. | GM-side; worth a note in the ancestry trait text. |

## Catalog comparison (generated)

Book items were read from the chapter's catalog tables, "Catalog details" tables and item entries with a **Cost:** line, matched to sheet entries by translated label (with a short list of confirmed renames), and compared on cost and rarity plus each family's statistics. A "possible counterpart" is a name-similarity guess for a human to confirm, never a match.

Book items found: 101. Matched to a sheet entry: 81 (26 agree on every compared field, 55 differ). In the book but not on the sheet: 20. On the sheet but not in the book: 17.

#### Matched items that differ

| Book item | Sheet entry | Field | Book | Sheet |
|---|---|---|---|---|
| Chromastrand™ | `cosmeticwareDataMap.chromastrand` | Cost | 750 Cr | 300 Cr |
| Chromatic Iris Mesh | `cosmeticwareDataMap.chromatic_iris_mesh` | Cost | 250 Cr | 200 Cr |
| NeoLocks™ | `cosmeticwareDataMap.neolocks` | Cost | 900 Cr | 400 Cr |
| PulseLine Nails | `cosmeticwareDataMap.pulseline_nails` | Cost | 150 Cr | 100 Cr |
| Reactive Ink Lattice | `cosmeticwareDataMap.reactive_ink_lattice` | Cost | 400 Cr | 250 Cr |
| Realskinn™ Signature Weave | `cosmeticwareDataMap.realskinn_signature_weave` | Cost | 1,000 Cr | 500 Cr |
| StaticWeave™ Hair Grid | `cosmeticwareDataMap.staticweave_hair_grid` | Cost | 500 Cr | 250 Cr |
| Subdermal Veinlights | `cosmeticwareDataMap.subdermal_veinlights` | Cost | 500 Cr | 300 Cr |
| Neural Link | `neuralwareDataMap.neural_link` | Cost | 500 Cr | 1,000 Cr |
|  |  | Vitality | 1 | 2 |
| Chip Socket Level 3 | `neuralwareDataMap.chip_socket_level_3` | Cost | 3,500 Cr | 3,000 Cr |
| Cortex Buffer | `neuralwareDataMap.cortex_buffer` | Cost | 25,000 Cr | 18,000 Cr |
| CortexNode Mk1: GhostWire Neural Node | `neuralwareDataMap.cortexnode_mk1` | Cost | 50,000 Cr | 200,000 Cr |
| CortexNode Mk2: Phantom Cortex Array | `neuralwareDataMap.cortexnode_mk2` | Cost | 110,000 Cr | 380,000 Cr |
| CortexNode Mk3: Void Weave Neural Array | `neuralwareDataMap.cortexnode_mk3` | Cost | 180,000 Cr | 550,000 Cr |
| DreamFeed Recorder | `neuralwareDataMap.dreamfeed_recorder` | Cost | 3,000 Cr | 2,500 Cr |
| Integrated Commlink Suite | `neuralwareDataMap.integrated_commlink_suite` | Cost | 1,500 Cr | 2,000 Cr |
| Kinetic Reflex Suite Level 1 | `internalCyberDataMap.kinetic_reflex_suite_level_1` | Vitality | 10 | 12 |
| Kinetic Reflex Suite Level 2 | `internalCyberDataMap.kinetic_reflex_suite_level_2` | Cost | 75,000 Cr | 100,000 Cr |
|  |  | Vitality | 20 | 28 |
| PainCut | `neuralwareDataMap.paincut` | Cost | 15,000 Cr | 10,000 Cr |
| Reactive Threat System Level 1 | `neuralwareDataMap.reactive_threat_system_level_1` | Cost | 20,000 Cr | 12,000 Cr |
| Reactive Threat System Level 2 | `neuralwareDataMap.reactive_threat_system_level_2` | Cost | 50,000 Cr | 30,000 Cr |
| SATA Combat System | `neuralwareDataMap.sata_combat_system` | Cost | 15,000 Cr | 10,000 Cr |
| Skill Rig Level 1 | `neuralwareDataMap.skill_rig_level_1` | Cost | 7,500 Cr | 6,000 Cr |
| Skill Rig Level 2 | `neuralwareDataMap.skill_rig_level_2` | Cost | 20,000 Cr | 15,000 Cr |
| Vehicle Neural Interface | `neuralwareDataMap.vehicle_neural_interface` | Cost | 20,000 Cr | 18,000 Cr |
| CyberEyes Level 2 | `cyberOpticsDataMap.cybereyes_level_2` | Cost | 6,000 Cr | 7,500 Cr |
| CyberEyes Level 3 | `cyberOpticsDataMap.cybereyes_level_3` | Cost | 12,000 Cr | 15,000 Cr |
| CyberEyes Level 4 | `cyberOpticsDataMap.cybereyes_level_4` | Cost | 25,000 Cr | 30,000 Cr |
| Etheric Vision Archanotech Eyes | `cyberOpticsDataMap.hyperion_etheric_vision` | Cost | 55,000 Cr | 50,000 Cr |
|  |  | Capacity | 6 + Integrated Veil Sight | 8 |
| Chameleon Mode | `cyberOpticsModDataMap.chameleon_mode` | Cost | 10,000 Cr | 14,000 Cr |
| Flash Compensation | `cyberOpticsModDataMap.flash_compensation` | Cost | 1,500 Cr | 2,000 Cr |
|  |  | Rarity | Common | Restricted |
| Multispectrum Suite | `cyberOpticsModDataMap.multi_spectrum_optics` | Cost | 9,000 Cr | 15,000 Cr |
| SATA Interface | `cyberOpticsModDataMap.sata_interface` | Cost | 3,000 Cr | 5,000 Cr |
| Thermal Vision | `cyberOpticsModDataMap.thermal_vision` | Cost | 4,000 Cr | 7,500 Cr |
|  |  | Rarity | Common | Restricted |
| Cyber Audio Level 1 | `cyberAudioDataMap.echotech_basic_suite` | Vitality | 1 | 2 |
| Cyber Audio Level 2 | `cyberAudioDataMap.clarity_systems_enhanced_suite` | Cost | 5,000 Cr | 6,500 Cr |
|  |  | Vitality | 2 | 3 |
| Cyber Audio Level 3 | `cyberAudioDataMap.voxcore_tactical_suite` | Cost | 10,000 Cr | 12,000 Cr |
|  |  | Vitality | 4 | 5 |
| Enhanced Balance Module | `cyberAudioModDataMap.enhanced_balance_module` | Cost | 3,000 Cr | 2,500 Cr |
|  |  | Rarity | Common | Permit Required |
| Enhanced Hearing Level 1 | `cyberAudioModDataMap.enhanced_hearing_1` | Cost | 1,500 Cr | 1,000 Cr |
| Enhanced Hearing Level 2 | `cyberAudioModDataMap.enhanced_hearing_2` | Cost | 4,500 Cr | 4,000 Cr |
| Auto-Injector Rig | `internalCyberDataMap.auto_injector_rig` | Cost | 8,000 Cr | 6,000 Cr |
| Bone Lacing: Duracore | `internalCyberDataMap.bone_lacing_duracore` | Cost | 18,000 Cr | 15,000 Cr |
| Bone Lacing: Titanium | `internalCyberDataMap.bone_lacing_titanium` | Cost | 40,000 Cr | 35,000 Cr |
| Dermal Plating Level 1 | `internalCyberDataMap.dermal_plating_level_1` | Cost | 20,000 Cr | 15,000 Cr |
| Dermal Plating Level 2 | `internalCyberDataMap.dermal_plating_level_2` | Cost | 45,000 Cr | 40,000 Cr |
| Filtration Lung | `internalCyberDataMap.filtration_lung` | Cost | 10,000 Cr | 12,000 Cr |
|  |  | Rarity | Common | Permit Required |
| Myostim Accelerators | `internalCyberDataMap.myostim_accelerators` | Cost | 15,000 Cr | 14,000 Cr |
| Nanosurgeons | `internalCyberDataMap.nanosurgeons` | Rarity | Restricted | Illegal |
| Neural Recovery Dampener | `internalCyberDataMap.neural_recovery_dampener` | Cost | 5,000 Cr | 4,000 Cr |
| Olfactory Suite | `internalCyberDataMap.olfactory_suite` | Rarity | Common | Permit Required |
| Tailored Pheromones | `internalCyberDataMap.tailored_pheromones` | Cost | 12,000 Cr | 14,000 Cr |
| Toxin Extractor | `internalCyberDataMap.toxin_extractor` | Cost | 18,000 Cr | 15,000 Cr |
| Voice Modulator Level 1 | `neuralwareDataMap.voice_modulator_level_1` | Cost | 3,000 Cr | 2,000 Cr |
| Voice Modulator Level 2 | `neuralwareDataMap.voice_modulator_level_2` | Cost | 8,000 Cr | 6,000 Cr |
| Veil Renders | `cyberlimbModDataMap.veil_renders` | Cost | 25,000 Cr | 20,000 Cr |

#### Matched items that agree

Chip Socket Level 1 (`chip_socket_level_1`), Chip Socket Level 2 (`chip_socket_level_2`), DreamFeed Neural Interface (`dreamfeed_interface_port`), Mnemonic Enhancer (`mnemonic_enhancer`), CyberEyes Level 1 (`cybereyes_level_1`), Selective Filter (`selective_filter`), Voice Stress Analyzer (`voice_stress_analyzer`), Anti-Scan Shielding (`anti_scan_shielding`), Bio-Monitor (`bio_monitor`), Bone Lacing: Arc-Metal (`bone_lacing_arcanotech`), Muscle Enhancement Level 1 (`muscle_enhancement_level_1`), Muscle Enhancement Level 2 (`muscle_enhancement_level_2`), Platelet Factories (`platelet_factories`), Sleep Regulator (`sleep_regulator`), Trauma Damper (`trauma_damper`), Full Cyberarm (`full_cyberarm`), Full Cyberleg (`full_cyberleg`), Partial Cyberarm (`partial_cyberarm`), Partial Cyberleg (`partial_cyberleg`), Recoil Stabilizer Mount (`recoil_stabilizer_mount`), Strength Enhancer Level 1 (`strength_enhancer_1`), Strength Enhancer Level 2 (`strength_enhancer_2`), Strength Enhancer Level 3 (`strength_enhancer_3`), Strength Enhancer Level 4 (`strength_enhancer_4`), Wraith Claws (`wraith_claws`), Servo-Boosters (`servo_boosters`).

#### In the book, not on the sheet

| Book item | Book section | Cost | Rarity | Possible sheet counterpart (unconfirmed) |
|---|---|---|---|---|
| Neural Firewall | Neuralware Catalog | 18,000 Cr | Permit Required |  |
| Identity Recognition Suite | Cyber Optics Enhancement Catalog | 3,500 Cr | Permit Required | Target Recognition System |
| Low-Light Vision | Cyber Optics Enhancement Catalog | 1,500 Cr | Common | Night Vision |
| Variable Focus Optics | Cyber Optics Enhancement Catalog | 1,500 Cr | Common |  |
| Acoustic Dampener | Cyber Audio Enhancement Catalog | 1,500 Cr | Common | Level Dampener |
| Directional Audio Pickup | Cyber Audio Enhancement Catalog | 2,500 Cr | Permit Required |  |
| Extended Frequency Hearing | Cyber Audio Enhancement Catalog | 2,000 Cr | Common |  |
| Ultrasonic Echolocation | Cyber Audio Enhancement Catalog | 5,000 Cr | Permit Required | Ultrasonic Detection |
| Cybernetic Heart | Basic Cybernetic Organ Replacements | 20,000 Cr | Common |  |
| Cybernetic Liver | Basic Cybernetic Organ Replacements | 6,000 Cr | Common |  |
| Cybernetic Lung, Single | Basic Cybernetic Organ Replacements | 8,000 Cr | Common |  |
| Other Internal Organ | Basic Cybernetic Organ Replacements | 5,000 Cr | Common |  |
| Grip Clamp | Cyberarm Enhancement Catalog | 4,000 Cr | Common | Grapple Clamp |
| Precision Actuator Suite | Cyberarm Enhancement Catalog | 5,000 Cr | Common |  |
| Concealed Storage Compartment | General Enhancement Catalog | 2,500 Cr | Common |  |
| Concealed Weapon Compartment | General Enhancement Catalog | 5,000 Cr | Restricted |  |
| Jump Servos | Cyberleg Enhancement Catalog | 6,000 Cr | Permit Required | Jump Boosters |
| Shock Dampeners | Cyberleg Enhancement Catalog | 5,000 Cr | Common |  |
| Silent Step System | Cyberleg Enhancement Catalog | 3,000 Cr | Common |  |
| Traction System | Cyberleg Enhancement Catalog | 4,000 Cr | Common |  |

#### On the sheet, not in the book

| Sheet entry | Label | Cost | Rarity | Possible book counterpart (unconfirmed) |
|---|---|---|---|---|
| `cyberOpticsModDataMap.adaptive_aesthetics` | Adaptive Aesthetics | 500 Cr | Common |  |
| `cyberOpticsModDataMap.motion_tracker_overlay` | Motion Tracker Overlay | 6,500 Cr | Restricted |  |
| `cyberOpticsModDataMap.night_vision` | Night Vision | 1,500 Cr | Common | Low-Light Vision |
| `cyberOpticsModDataMap.retinal_zoom` | Retinal Zoom (2× to 10×) | 1,000 Cr | Common |  |
| `cyberOpticsModDataMap.tactical_feed` | Tactical Feed | 3,000 Cr | Restricted |  |
| `cyberOpticsModDataMap.target_recognition_system` | Target Recognition System | 4,500 Cr | Restricted | Identity Recognition Suite |
| `cyberOpticsModDataMap.veil_sight` | Veil Sight (Arcanotech) | 30,000 Cr | Illegal |  |
| `cyberAudioModDataMap.bug_detector` | Bug Detector | 1,500 Cr | Common |  |
| `cyberAudioModDataMap.level_dampener` | Level Dampener | 2,000 Cr | Common | Acoustic Dampener |
| `cyberAudioModDataMap.targeted_eavesdropper` | Targeted Eavesdropper | 3,500 Cr | Restricted |  |
| `cyberAudioModDataMap.ultrasonic_detection` | Ultrasonic Detection | 4,000 Cr | Restricted | Ultrasonic Echolocation |
| `internalCyberDataMap.blood_infuser` | Blood Infuser | 18,000 Cr | Permit Required |  |
| `internalCyberDataMap.subdermal_holster` | Subdermal Holster | 12,000 Cr | Restricted |  |
| `cyberlimbModDataMap.grapple_clamp` | Grapple Clamp | 6,000 Cr | Permit Required | Grip Clamp |
| `cyberlimbModDataMap.climbing_clamps` | Climbing Clamps | 4,000 Cr | Common |  |
| `cyberlimbModDataMap.jump_boosters` | Jump Boosters | 12,000 Cr | Permit Required | Jump Servos |
| `cyberlimbModDataMap.skate_rig` | Skate Rig | 6,000 Cr | Common |  |

## Questions for the author or Kameron

1. Move Kinetic Reflex Suite to Neuralware and Voice Modulator to Internal, as the book has them? Both need a reconciler for existing rows.
2. Veil Sight is integrated into the Etheric Vision eyes and no longer sold separately. Retire `veil_sight` and Hyperion's capacity of 8?
3. Retire Blood Infuser and Subdermal Holster, or keep them?
4. Should the sheet block or warn when installing would raise Load above natural POW, and when Neuralware passes 5 slots?

## Validation checklist

Use these as the pass conditions when the matching changes are built.

- [ ] Every cyberware entry's cost, rarity, Vitality and Capacity match the catalog tables.
- [ ] Kinetic Reflex Suite counts against the Neuralware limit; Voice Modulator does not.
- [ ] Vitality = natural POW − Load, minimum 0, including disabled implants.
- [ ] CortexNode ratings match (Mk2 6/5/1, Mk3 7/6/2).
