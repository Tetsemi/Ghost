# Volume II, Chapter 11: Equipment — sheet validation

**Source:** *Ghost of Arcadia Core Rules, Volume II: Field Reference*, First Edition (title page dated March 2026), Word-compatible export received 2026-12-21. Chapter 11, printed pages 78–163 by the book's contents page.  
**Compared against:** `Tetsemi/Ghost`, branch `Claude`, commit `dc8b78c` (2026-12-19).  
**Sheet areas:** `armorDataMap`, `clothingDataMap`, `disguiseGearDataMap`, `bypassToolsDataMap`, `commsDataMap`, `omniDevicesDataMap`, `omnidecksDataMap`, `surveillanceDataMap`, `arcaneSuppliesDataMap`, `medtechDataMap`, `strainCompoundsDataMap`, `pharmaceuticalsDataMap`, `utilityGearDataMap`, `survivalGearDataMap`, `dronesDataMap`, `botsDataMap`; `recalcArmorTotals`.

Statuses: **Matches** — book and sheet agree. **Differs** — both have it and disagree. **Missing** — the book has it and the sheet has nothing. **Conflicts** — the book disagrees with an earlier ruling recorded in the Todo list. **Confirm** — not settled by reading the code; check in the sandbox or ask. **GM-side** — table procedure the sheet does not need to model.

Nothing in this document has been changed on the sheet. It records what the book says against what the code does today, so each item can be ruled on and fixed in its own delivery.

## Summary

This chapter changed more than any other catalog chapter. Many sheet presets have no counterpart in the book, and the book adds whole new item families.

- **Armor:** all 14 book armors exist on the sheet. Most prices changed, six Soak values changed, and the trait vocabulary is new (Modular *N*, Stealth −*N*%, Encumbering, Powered, Sealed). Duskweave Jacket is no longer in the book. **Built 2026-12-30 (Todo 57):** `armorDataMap` follows the Armor Catalog (Soak, layer, price, rarity, the book's trait names in its order, the powered suits' Unpowered Soak); Duskweave stays as a retired preset, disabled in the picker, until the author answers Q33; owners get a Change Log line for each changed or retired piece.
- **New families with no DataMap:** Armor Mods (6), Kinetic Shield generators (2), OmniDeck Programs (11), OmniDeck Mods (6) and accessories (4), Professional & Technical Tools (4), Platform Mods (14).
- **Replaced families:** Clothing is now 8 generic styles; Omni devices are Burner / Standard / Rugged / Secure / Ghost; Security & Infiltration, Communications and Surveillance are new generic lists; Survival gear is tiered environmental kit; drones and bots are generic platforms sold as **Command-Linked** or **Autonomous** variants with full machine statistics. The sheet's named presets in these families (OmniLite, BlackGrid Pocket Jammer, SkyEye Recon Drone and so on) do not appear in the book. **Clothing, Omni devices and Arcane Supplies built 2027-01-01 (Todo 57):** the book's items are presets, and the sheet's own stay pickable in a "Not in Volume II" group until the author answers Q33 (Kameron). The Veil-Sight Goggles are an Arcane Supply, as the book lists them. **Security & Infiltration, Communications, Surveillance & Sensors and Professional & Technical Tools built the same day** the same way: the sheet's Disguise and Communications sections merged into the first two (Kameron). **Survival & Environmental Gear and the P-CELLs built the same day**, which leaves drones and bots (Todo 78).
- **OmniDeck statistics agree** (Stability, Programs, Mods match for all eight decks), but every deck price dropped to roughly a quarter or less (StreetPlug Mini 6,000 Cr against 15,000 Cr; Vantix Void Mirror 150,000 Cr against 500,000 Cr). **Built 2027-01-01 (Todo 57):** the eight prices.
- **Medical and drug prices** changed across the board (see the catalog tables). VoxStim and SynthDream are gone. ShockBright is now listed among Operational Pharmaceuticals rather than Strain Compounds. Pulseglass and VeilKiss are now Illegal. **Built 2026-12-31 (Todo 57):** the Medtech, Strain Compound and Pharmaceutical presets follow the book; VoxStim and SynthDream are retired presets; ShockBright and the BioKnit Recovery Patch move with their owners' rows to Pharmaceuticals and Medtech (ruled by Kameron); the Lifeline VitalBand and the Combat Medkit resupply pack are new Medtech presets.

## Rules that bear on sheet code

| # | Rule (book) | Sheet today | Status |
|---|---|---|---|
| E1 | A character wears **one Underlayer and one Outerlayer**, Soak adding together; **Full Body** armor excludes both. Clothing takes no layer. | `recalcArmorTotals` adds every equipped row from `armor1`, `armor2`, `repeating_armorsmdr` and `repeating_armormanual`, with no layer check. | **Differs.** Two outerlayers, or Full Body plus a liner, both stack on the sheet. The data already has `layer`. **Built 2026-12-22 (Todo 50):** `armorLayerTotals` counts only the best legal combination and the totals row says "Layers limited". |
| E2 | Armor Traits apply only while that armor is worn and functional; Modular *N* gives *N* Armor Mod slots. | Trait list is display-only (`traits`, `trait_keys`); Modular has no count. | **Gap** once Armor Mods are added. **2026-12-30 (Todo 57):** the traits now carry the book's names, Modular with its count (`modular_1`, `modular_2`); they are still display only. Applying Stealth, Encumbering, Adaptive Camo and Veil-Shielded is Todo 185, the slots Todo 72. |
| E3 | Armor Mods: Adaptive Camo Weave, Concealed Carry System, Environmental Seal, Integrated Sensor Suite, Thermal Masking Layer, Veil Grounding Mesh, with cost and rarity. | None. | **Missing.** |
| E4 | Kinetic Shield: a Shield Pool absorbs high-velocity projectiles **before** AP and Soak; one generator at a time; suppressed by any active defensive magic; pool does not recover; replacing the P-CELL (an Action) refills it. | None. | **Missing.** Needs a pool tracker; GM-side for the exclusions. |
| E5 | Standard P-CELL 300 Cr, Permit Required; Industrial P-CELL listed; no Heavy P-CELL. | `utilityGearDataMap.standard_pcell` 200 Cr Common; `heavy_pcell` exists. | **Differs.** **Built 2027-01-01 (Todo 57);** the Heavy P-CELL stays as a legacy preset. |
| E6 | OmniDeck: Stability loss persists; at 0 the deck is destroyed; restoring costs 5,000 Cr per point. | Deck rows show Stability from the preset. | **Confirm** whether the sheet should track current Stability separately from maximum (Chapter 17 depends on it). |
| E7 | OmniDeck Programs load into Program Slots before a run; Mods are permanent. Expanded Buffer Matrix adds 1 maximum Stability. | `program_slots` and `mod_slots` stored; nothing to put in them. | **Missing** Programs and Deck Mods catalog. |
| E8 | Drones and bots: chassis price / ready price (with one cell), HP, P/V Soak, SR (H for Hardened), Hardpoints, STR/DEX/CON/SIZ, skills; Command-Linked uses the controller's skill, Autonomous rolls its own Initiative and skills. | `dronesDataMap` / `botsDataMap` hold cost, rarity, `armed`, `disposable`, `security_rating` and an effect key. | **Structural gap.** The sheet cannot hold a platform's stat block. |
| E9 | Medtech items (see also Chapter 18): Basic StimPax heals **1d4+2**, Advanced **1d4+4** and gives a chosen extra benefit. | `heal_roll` `1d6` and `1d8`. | **Differs.** **Built 2026-12-31 (Todo 57).** |
| E10 | Field equipment lists a Combat Medkit **resupply** at 300 Cr and a Cyberware Installation Kit at 2,000 Cr. | `combat_medkit` 750 Cr; `cybernetic_install_kit` 1,000 Cr. | **Confirm** these are the same items. **2026-12-31 (Todo 57):** the same Combat Medkit, now 1,000 Cr; the resupply pack is its own Medtech preset (300 Cr, Permit Required). The Cyberware Installation Kit is Todo 62. **2027-01-01 (Todo 57):** the same kit (Kameron), now a Professional & Technical Tool at 2,000 Cr with no bonus. |

## Terminology

- The book writes **Archanotech** throughout (107 times in Volume II, also in the Volume I skill list). The sheet's skill label and several item names read "Arcanotech". Treat this like Draevi: the label is the question for the author, and the attr and key names must not change without a migration.
- The book writes **P-CELL**; sheet labels read "P-Cell".

## Catalog comparison (generated)

Book items were read from the chapter's catalog tables, "Catalog details" tables and item entries with a **Cost:** line, matched to sheet entries by translated label (with a short list of confirmed renames), and compared on cost and rarity plus each family's statistics. A "possible counterpart" is a name-similarity guess for a human to confirm, never a match.

Book items found: 189. Matched to a sheet entry: 60 (16 agree on every compared field, 44 differ). In the book but not on the sheet: 129. On the sheet but not in the book: 61.

#### Matched items that differ

| Book item | Sheet entry | Field | Book | Sheet |
|---|---|---|---|---|
| Standard P-CELL | `utilityGearDataMap.standard_pcell` | Cost | 300 Cr | 200 Cr |
|  |  | Rarity | Permit Required | Common |
| ReflexWeave Undersuit | `armorDataMap.reflexweave_undersuit` | Cost | 1,000 Cr | 1,200 Cr |
|  |  | Soak | 1/0 | 2/0 |
|  |  | Traits | Concealed | ['flexible'] |
| Subdermal Mesh Liner | `armorDataMap.subdermal_mesh_liner` | Cost | 2,200 Cr | 1,400 Cr |
|  |  | Traits | Concealed | ['flexible'] |
| Skinlace Bodysuit | `armorDataMap.skinlace_bodysuit` | Traits | Concealed, Veil-Shielded | ['concealed', 'flexible'] |
| Urban Reclaimer Coat | `armorDataMap.urban_reclaimer_coat` | Cost | 2,500 Cr | 2,000 Cr |
|  |  | Traits | Concealed, Modular 1 | ['concealed', 'flexible', 'modular'] |
| Wardweave Longcoat | `armorDataMap.wardweave_longcoat` | Cost | 4,500 Cr | 2,500 Cr |
|  |  | Rarity | Permit Required | Common |
|  |  | Soak | 3/2 | 3/1 |
|  |  | Traits | Concealed, Veil-Shielded | ['concealed', 'flexible', 'veil_shielded'] |
| Streetguard Laminate | `armorDataMap.streetguard_laminate` | Cost | 4,500 Cr | 3,000 Cr |
|  |  | Traits | Encumbering, Stealth −20% | ['bulky', 'fire_resistant', 'stealth_penalty_20'] |
| CorSec Tactical Vest | `armorDataMap.corsec_tactical_vest` | Cost | 6,000 Cr | 5,000 Cr |
|  |  | Rarity | Permit Required | Common |
|  |  | Traits | Modular 2, Stealth −10% | ['modular', 'stealth_penalty_10'] |
| Veilguard Operative Coat | `armorDataMap.veilguard_operative_coat` | Cost | 7,500 Cr | 6,500 Cr |
|  |  | Traits | Modular 1, Veil-Shielded | ['flexible', 'veil_shielded'] |
| Arcplate Warden Harness | `armorDataMap.arcplate_warden_harness` | Cost | 12,000 Cr | 10,000 Cr |
|  |  | Traits | Modular 2, Stealth −10% | ['modular', 'stealth_penalty_10', 'veil_shielded'] |
| Wraithguard Armor | `armorDataMap.wraithguard_armor` | Cost | 18,000 Cr | 30,000 Cr |
|  |  | Soak | 7/4 | 7/2 |
|  |  | Traits | Adaptive Camo, Modular 1 | ['adaptive_camo_weave', 'modular'] |
| Ironveil Bulwark Suit | `armorDataMap.ironveil_bulwark_suit` | Cost | 32,000 Cr | 35,000 Cr |
|  |  | Soak | 9/4 | 9/3 |
|  |  | Traits | Powered, Sealed, Modular 2 | ['bulky', 'modular', 'requires_pcell', 'sealed', 'stealth_penalty_die'] |
| SableCorp Aggressor Frame | `armorDataMap.sablecorp_aggressor_frame` | Cost | 36,000 Cr | 40,000 Cr |
|  |  | Soak | 10/2 | 11/1 |
|  |  | Traits | Powered, Sealed, Modular 2 | ['bulky', 'requires_pcell', 'sealed', 'stealth_penalty_die'] |
| Verdant Enclave Sentinel Plate | `armorDataMap.verdant_enclave_sentinel_plate` | Cost | 45,000 Cr | 50,000 Cr |
|  |  | Soak | 8/6 | 8/5 |
|  |  | Traits | Powered, Sealed, Veil-Shielded, Modular 2 | ['bulky', 'requires_pcell', 'sealed', 'stealth_penalty_die', 'veil_shielded'] |
| Formal Attire | `clothingDataMap.dreamline_formal_attire` | Cost | 1,500 Cr | 1,000 Cr |
| StreetPlug Mini | `omnidecksDataMap.streetplug_mini` | Cost | 6,000 Cr | 15,000 Cr |
| OmniLite C1 | `omnidecksDataMap.omni_lite_c1` | Cost | 10,000 Cr | 25,000 Cr |
| OmniCore Pro | `omnidecksDataMap.omni_core_pro` | Cost | 18,000 Cr | 60,000 Cr |
| Stratos V-Trace | `omnidecksDataMap.stratos_v_trace` | Cost | 25,000 Cr | 95,000 Cr |
| OmniPhantom MkIII | `omnidecksDataMap.omniphantom_mkiii` | Cost | 40,000 Cr | 150,000 Cr |
| WRAITH-X GhostDeck | `omnidecksDataMap.wraith_x_ghostdeck` | Cost | 60,000 Cr | 220,000 Cr |
| NeuronEdge X-Drive | `omnidecksDataMap.neuronedge_x_drive` | Cost | 90,000 Cr | 350,000 Cr |
| Vantix Void Mirror | `omnidecksDataMap.vantix_void_mirror` | Cost | 150,000 Cr | 500,000 Cr |
| Veil-Sight Goggles | `utilityGearDataMap.veil_sight_goggles` | Cost | 15,000 Cr | 18,000 Cr |
| NanoClot Injector | `medtechDataMap.nanoclot_injector` | Cost | 150 Cr | 400 Cr |
| QuickPatch | `medtechDataMap.quickpatch` | Cost | 250 Cr | 200 Cr |
| Field Surgery Kit | `medtechDataMap.field_surgery_kit` | Cost | 750 Cr | 500 Cr |
| Combat Medkit | `medtechDataMap.combat_medkit` | Cost | 1,000 Cr | 750 Cr |
| Sterile Field Emitter | `medtechDataMap.sterile_field_emitter` | Cost | 1,500 Cr | 250 Cr |
| AdrenaPatch | `strainCompoundsDataMap.adrenapatch` | Cost | 250 Cr | 350 Cr |
|  |  | Rarity | Common | Permit Required |
| Ghostline | `strainCompoundsDataMap.ghostline` | Cost | 800 Cr | 1,200 Cr |
| PsyTranz | `strainCompoundsDataMap.psytranz` | Cost | 1,500 Cr | 1,000 Cr |
| CryoChill IV | `strainCompoundsDataMap.cryochill_iv` | Cost | 2,000 Cr | 1,500 Cr |
| Calm | `pharmaceuticalsDataMap.calm` | Cost | 200 Cr | 250 Cr |
| NeuroCleen | `pharmaceuticalsDataMap.neurocleen` | Cost | 400 Cr | 350 Cr |
| VeilVive Patch | `pharmaceuticalsDataMap.veillotion_patch` | Cost | 500 Cr | 400 Cr |
| VeilVive Injection | `pharmaceuticalsDataMap.veillotion_injection` | Cost | 2,000 Cr | 800 Cr |
| Clarity | `pharmaceuticalsDataMap.clarity` | Cost | 500 Cr | 300 Cr |
| AdrenaMax | `pharmaceuticalsDataMap.adrenamax` | Cost | 1,200 Cr | 500 Cr |
| Pulseglass | `pharmaceuticalsDataMap.pulseglass` | Rarity | Illegal | Restricted |
| SpiralDust | `pharmaceuticalsDataMap.spiraldust` | Cost | 900 Cr | 450 Cr |
| Snapcharge | `pharmaceuticalsDataMap.snapcharge` | Cost | 900 Cr | 400 Cr |
| Red Reign | `pharmaceuticalsDataMap.red_reign` | Cost | 1,000 Cr | 600 Cr |
| VeilKiss | `pharmaceuticalsDataMap.veilkiss` | Cost | 2,500 Cr | 1,200 Cr |
|  |  | Rarity | Illegal | Restricted |

#### Matched items that agree

Industrial P-CELL (`industrial_pcell`), Ghostweave Jacket (`ghostweave_jacket`), House Attire (`house_courtier_attire`), Facial Sculptor Gel (`facial_sculptor_gel`), Identity Chip Spoofer (`identity_chip_spoofer`), Disguise Kit (`cosmetic_disguise_kit`), Ritual Supply Pack (`ritual_supply_pack`), Null-Seal Flasks ×2 (`null_seal_flask`), Veil Containment Vessel (`veil_containment_vessel`), BioKnit Recovery Patch (`bioknit_recovery_patch`), Basic StimPax (`stimpax_basic`), Trauma Patch (`trauma_patch`), Advanced StimPax (`stimpax_advanced`), ShockBright (`shockbright`), Electrochromatic Fabric (`electrochromatic_threads`), Null-Seal Flasks (`null_seal_flask`).

#### In the book, not on the sheet

| Book item | Book section | Cost | Rarity | Possible sheet counterpart (unconfirmed) |
|---|---|---|---|---|
| Adaptive Camo Weave | Armor Mods | 5,000 Cr | Restricted |  |
| Concealed Carry System | Armor Mods | 800 Cr | Common |  |
| Environmental Seal | Armor Mods | 1,000 Cr / 3,000 Cr | Common / Permit Required |  |
| Integrated Sensor Suite | Armor Mods | 1,500 Cr | Permit Required |  |
| Thermal Masking Layer | Armor Mods | 1,800 Cr | Permit Required |  |
| Veil Grounding Mesh | Armor Mods | 2,500 Cr | Permit Required |  |
| Vantix CorporaShield Mk. II | Kinetic Shield Catalog | 28,000 Cr | Restricted |  |
| Axiom WardenShield HX-7 | Kinetic Shield Catalog | 65,000 Cr | Restricted |  |
| Street Clothing | Clothing Catalog | 75 Cr | — | Syndicate Street Kit |
| Workwear | Clothing Catalog | 150 Cr | — |  |
| Corporate Attire | Clothing Catalog | 500 Cr | — | Corporate Casual Ensemble |
| Upscale Attire | Clothing Catalog | 1,000 Cr | — |  |
| Affiliation Attire | Clothing Catalog | 400 Cr | — |  |
| Haute Couture | Clothing Catalog | 5,000 Cr | — |  |
| Polymer Restraints | Security & Infiltration Gear Catalog | 25 Cr | Common |  |
| Security Cuffs | Security & Infiltration Gear Catalog | 150 Cr | Common |  |
| Precision Lockpick Set | Security & Infiltration Gear Catalog | 200 Cr | Common | Standard Lockpick Set |
| Door Override Spike | Security & Infiltration Gear Catalog | 500 Cr | Permit Required |  |
| Maglock Service Rig | Security & Infiltration Gear Catalog | 1,000 Cr | Permit Required | Field Mechanic Rig |
| Credential Cloner | Security & Infiltration Gear Catalog | 1,500 Cr | Restricted |  |
| Ward Survey Probe | Security & Infiltration Gear Catalog | 2,000 Cr | Permit Required |  |
| Thermal Breaching Cutter | Security & Infiltration Gear Catalog | 2,500 Cr | Permit Required |  |
| Biometric Counterfeit Kit | Security & Infiltration Gear Catalog | 3,000 Cr | Restricted | Biometric Bypass Clamp |
| Arcane Suppression Restraints | Security & Infiltration Gear Catalog | 5,000 Cr | Restricted |  |
| Deep Cover Identity | Security & Infiltration Gear Catalog | 8,000 Cr | Illegal | Deep Cover Document Set |
| Fiber-Optic Inspection Probe | Communications, Surveillance & Sensors Catalog | 150 Cr | Common |  |
| Audio Bug | Communications, Surveillance & Sensors Catalog | 200 Cr | Common | EchoBug Audio Tap |
| Tracking Tag | Communications, Surveillance & Sensors Catalog | 200 Cr | Common |  |
| Adhesive Microcamera | Communications, Surveillance & Sensors Catalog | 250 Cr | Common |  |
| Motion Sensor | Communications, Surveillance & Sensors Catalog | 300 Cr | Common |  |
| Secure Team Transceiver | Communications, Surveillance & Sensors Catalog | 600 Cr | Common |  |
| Signal Sweep Scanner | Communications, Surveillance & Sensors Catalog | 800 Cr | Permit Required | Counter-Surveillance Sweep Unit |
| Directional Microphone | Communications, Surveillance & Sensors Catalog | 900 Cr | Permit Required |  |
| Signal Repeater | Communications, Surveillance & Sensors Catalog | 1,000 Cr | Common |  |
| Long-Range Burst Transmitter | Communications, Surveillance & Sensors Catalog | 1,500 Cr | Permit Required |  |
| Multispectrum Optics | Communications, Surveillance & Sensors Catalog | 1,800 Cr | Permit Required | Sightline Tactical Optics |
| Privacy Field Generator | Communications, Surveillance & Sensors Catalog | 2,500 Cr | Permit Required |  |
| Signal Jammer | Communications, Surveillance & Sensors Catalog | 3,500 Cr | Restricted | BlackGrid Pocket Jammer |
| Burner Omni | Omni Catalog | 100 Cr | Common |  |
| Standard Omni | Omni Catalog | 300 Cr | Common |  |
| Rugged Omni | Omni Catalog | 600 Cr | Common |  |
| Secure Omni | Omni Catalog | 1,200 Cr | Permit Required |  |
| Ghost Omni | Omni Catalog | 2,500 Cr | Restricted |  |
| Ghostwire | OmniDeck purchases | 1,000 Cr | Common |  |
| Null Pulse | OmniDeck purchases | 1,500 Cr | Common |  |
| Surge | OmniDeck purchases | 1,200 Cr | Common |  |
| Damper Coil | OmniDeck purchases | 1,500 Cr | Common |  |
| Trace Fog | OmniDeck purchases | 1,500 Cr | Permit Required |  |
| Counterpulse | OmniDeck purchases | 2,000 Cr | Permit Required |  |
| Hardline Mask | OmniDeck purchases | 2,500 Cr | Permit Required |  |
| Iron Buffer | OmniDeck purchases | 3,000 Cr | Permit Required |  |
| Breach Charge | OmniDeck purchases | 2,500 Cr | Restricted |  |
| Traceburn | OmniDeck purchases | 3,000 Cr | Restricted |  |
| Phantom Authority | OmniDeck purchases | 4,500 Cr | Restricted |  |
| Feedback Sink | OmniDeck purchases | 2,500 Cr | Common |  |
| Arcane Shielding | OmniDeck purchases | 3,500 Cr | Permit Required |  |
| Hardline Splice | OmniDeck purchases | 4,000 Cr | Permit Required |  |
| Crypto-Weave | OmniDeck purchases | 4,500 Cr | Permit Required |  |
| Reinforced Housing | OmniDeck purchases | 4,500 Cr | Permit Required |  |
| Expanded Buffer Matrix | OmniDeck purchases | 6,000 Cr | Permit Required |  |
| Remote DataPort Relay | OmniDeck purchases | 1,200 Cr | Permit Required |  |
| Hardline Tap | OmniDeck purchases | 1,500 Cr | Permit Required |  |
| Splice Relay Projector | OmniDeck purchases | 1,000 Cr | Restricted |  |
| Splice Round | OmniDeck purchases | 250 Cr | Restricted |  |
| Field Repair Kit | Professional & Technical Tools Catalog | 500 Cr | Common |  |
| Forensic Field Kit | Professional & Technical Tools Catalog | 750 Cr | Common |  |
| Archanotech Service Kit | Professional & Technical Tools Catalog | 1,500 Cr | Permit Required |  |
| Portable Workshop | Professional & Technical Tools Catalog | 4,000 Cr | Common |  |
| Veil Exposure Badge | Arcane Supplies Catalog | 150 Cr | Common |  |
| Veil Survey Meter | Arcane Supplies Catalog | 600 Cr | Common |  |
| Veil Echo Dampener | Arcane Supplies Catalog | 2,000 Cr | Permit Required |  |
| Thermal Emergency Wrap | Emergency & General Field Gear | 75 Cr | Common |  |
| Veil-Stable Field Lamp | Emergency & General Field Gear | 200 Cr | Common |  |
| Expedition Shelter | Emergency & General Field Gear | 500 Cr | Common | Field Expedition Pack |
| Heated Field Layer | Emergency & General Field Gear | 600 Cr | Common |  |
| Wet-Weather Field Gear | Environmental Clothing | 250 Cr | Common |  |
| Hot-Weather Field Gear | Environmental Clothing | 300 Cr | Common |  |
| Cold-Weather Field Gear | Environmental Clothing | 350 Cr | Common |  |
| Professional Wet-Weather Gear | Environmental Clothing | 750 Cr | Common |  |
| Professional Hot-Weather Gear | Environmental Clothing | 900 Cr | Common |  |
| Professional Cold-Weather Gear | Environmental Clothing | 1,000 Cr | Common |  |
| Veil-Zone Field Gear | Veil-Zone Protective Gear | 750 Cr | Common | Veil-Zone Operations Pack |
| Cold Veil Operations Gear | Veil-Zone Protective Gear | 1,500 Cr | Permit Required |  |
| Professional Veil-Zone Gear | Veil-Zone Protective Gear | 2,000 Cr | Permit Required | Veil-Zone Operations Pack |
| Professional Cold Veil Operations Gear | Veil-Zone Protective Gear | 3,500 Cr | Permit Required |  |
| Cyberware Installation Kit | Field equipment and supplies | 2,000 Cr | Permit Required |  |
| Field Climbing Kit | Field equipment and supplies | 400 Cr | Common | Climbing Harness Kit |
| Industrial Respirator | Field equipment and supplies | 150 Cr | Common |  |
| Resonance Containment Wrap | Field equipment and supplies | 1,200 Cr | Permit Required |  |
| Combat Medkit resupply | Field equipment and supplies | 300 Cr | Permit Required |  |
| Expedition Survival Kit | Field equipment and supplies | 300 Cr | Common | Field Expedition Pack |
| Aquatic Rebreather | Field equipment and supplies | 1,500 Cr | Common |  |
| Aquatic Operations Suit | Field equipment and supplies | 1,200 Cr | Common |  |
| Field Evacuation Kit | Field equipment and supplies | 400 Cr | Common |  |
| Emergency Fire Suppressant | Field equipment and supplies | 150 Cr | Common |  |
| Auxiliary P-CELL Bay | Platform options | 750 Cr | Common | Heavy P-Cell |
| Reinforced Chassis | Platform options | 1,000 Cr | Common |  |
| Armor Plating | Platform options | 1,500 Cr | Permit Required |  |
| Low-Signature Package | Platform options | 1,500 Cr | Permit Required |  |
| Enhanced Sensor Suite | Platform options | 1,500 Cr | Permit Required |  |
| Resonance Hardening | Platform options | 1,500 Cr | Permit Required |  |
| Cargo Rack | Platform options | 300 Cr | Common |  |
| Manipulator Module | Platform options | 750 Cr | Common |  |
| Heavy-Lift Actuators | Platform options | 1,000 Cr | Common |  |
| Mobility Package | Platform options | 1,250 Cr | Common |  |
| Light Weapon Mount | Platform options | 2,500 Cr | Restricted |  |
| Casualty Recovery Module | Platform options | 2,500 Cr | Permit Required |  |
| Specialist Task Package | Platform options | 3,000 Cr | Permit Required |  |
| Field Power Conversion | Platform options | 1,000 Cr | Common |  |
| Pocket Recon Drone — Command-Linked | catalog table | 1,800 Cr | — | SkyEye Recon Drone |
| Survey Drone — Command-Linked | catalog table | 3,800 Cr | — |  |
| Security Quadcopter — Command-Linked | catalog table | 17,500 Cr | — |  |
| Security Quadcopter — Autonomous | catalog table | 25,500 Cr | — |  |
| Domestic Service Bot — Command-Linked | catalog table | 1,500 Cr | — |  |
| Workhand Utility Bot — Command-Linked | catalog table | 3,000 Cr | — | GhostKit Stealth Utility Bot |
| Utility Crawler — Command-Linked | catalog table | 6,000 Cr | — |  |
| Maintenance Bot — Command-Linked | catalog table | 6,000 Cr | — |  |
| Maintenance Bot — Autonomous | catalog table | 9,000 Cr | — |  |
| Cargo Mule Bot — Command-Linked | catalog table | 9,500 Cr | — |  |
| Recovery Bot — Command-Linked | catalog table | 13,500 Cr | — |  |
| Recovery Bot — Autonomous | catalog table | 19,500 Cr | — |  |
| Facility Operations Bot — Autonomous | catalog table | 15,000 Cr | — |  |
| Security Quadruped — Command-Linked | catalog table | 19,500 Cr | — |  |
| Security Quadruped — Autonomous | catalog table | 26,500 Cr | — |  |
| Security Response Bot — Command-Linked | catalog table | 23,500 Cr | — |  |
| Security Response Bot — Autonomous | catalog table | 31,500 Cr | — |  |
| Perimeter Sensor Node — Command-Linked | catalog table | — | — |  |
| Rapid-Cover Barrier — None | catalog table | 1,500 Cr | — | Deep Cover Document Set |
| Remote Sentry Pod — Command-Linked | catalog table | 13,500 Cr | — | Sentry Drop Unit |

#### On the sheet, not in the book

| Sheet entry | Label | Cost | Rarity | Possible book counterpart (unconfirmed) |
|---|---|---|---|---|
| `armorDataMap.duskweave_jacket` | Duskweave Jacket | 3,500 Cr | Common |  |
| `clothingDataMap.basic_streetwear` | Basic Streetwear | 50 Cr | Common |  |
| `clothingDataMap.corporate_casual_ensemble` | Corporate Casual Ensemble | 750 Cr | Common | Corporate Attire |
| `clothingDataMap.district_transition_outfit` | District-Transition Outfit | 350 Cr | Common |  |
| `clothingDataMap.syndicate_street_kit` | Syndicate Street Kit | 400 Cr | Common | Street Clothing |
| `clothingDataMap.synthleather_jacket` | SynthLeather Jacket | 250 Cr | Common |  |
| `clothingDataMap.veil_treated_duster` | Veil-Treated Duster | 500 Cr | Common |  |
| `clothingDataMap.wildsproof_cloak` | Wildsproof Cloak | 1,000 Cr | Common |  |
| `disguiseGearDataMap.deep_cover_document_set` | Deep Cover Document Set | 4,000 Cr | Restricted | Deep Cover Identity |
| `bypassToolsDataMap.arc_latch_decoder` | Arc-Latch Decoder | 1,800 Cr | Restricted |  |
| `bypassToolsDataMap.biometric_bypass_clamp` | Biometric Bypass Clamp | 2,800 Cr | Restricted | Biometric Counterfeit Kit |
| `bypassToolsDataMap.standard_lockpick_set` | Standard Lockpick Set | 150 Cr | Common | Precision Lockpick Set |
| `bypassToolsDataMap.universal_bypass_rig` | Universal Bypass Rig | 4,500 Cr | Restricted |  |
| `commsDataMap.blackgrid_pocket_jammer` | BlackGrid Pocket Jammer | 1,200 Cr | Permit Required | Signal Jammer |
| `commsDataMap.counter_surveillance_sweep_unit` | Counter-Surveillance Sweep Unit | 1,600 Cr | Permit Required |  |
| `commsDataMap.echolock_comms_encoder` | EchoLock Comms Encoder | 750 Cr | Common |  |
| `commsDataMap.nullread_enclosure_bag` | Nullread Enclosure Bag | 250 Cr | Common |  |
| `commsDataMap.signaltac_whispercom` | SignalTac WhisperCom | 300 Cr | Common |  |
| `omniDevicesDataMap.omni_ascend` | OmniAscend | 2,000 Cr | Permit Required |  |
| `omniDevicesDataMap.omni_core` | OmniCore | 200 Cr | Common |  |
| `omniDevicesDataMap.omni_lite` | OmniLite | 50 Cr | Common |  |
| `omniDevicesDataMap.omni_phantom` | OmniPhantom | 1,000 Cr | Permit Required |  |
| `omniDevicesDataMap.omni_stratus` | OmniStratus | 600 Cr | Common |  |
| `surveillanceDataMap.audiomesh_wall_mic` | AudioMesh Wall Mic | 850 Cr | Common |  |
| `surveillanceDataMap.echobug_audio_tap` | EchoBug Audio Tap | 600 Cr | Common | Audio Bug |
| `surveillanceDataMap.ghostmark_tracker_dart` | GhostMark Tracker Dart | 1,000 Cr | Permit Required |  |
| `surveillanceDataMap.irghost_scope` | IRGhost Scope | 1,500 Cr | Permit Required |  |
| `surveillanceDataMap.sightline_tactical_optics` | Sightline Tactical Optics | 950 Cr | Common | Multispectrum Optics |
| `surveillanceDataMap.threadglass_laser_mic` | ThreadGlass Laser Mic | 1,800 Cr | Permit Required |  |
| `arcaneSuppliesDataMap.corruption_assay_strip` | Corruption Assay Strip (×3) | 150 Cr | Common |  |
| `strainCompoundsDataMap.voxstim` | VoxStim | 250 Cr | Common |  |
| `pharmaceuticalsDataMap.synthdream` | SynthDream | 300 Cr | Illegal |  |
| `utilityGearDataMap.heavy_pcell` | Heavy P-Cell | 500 Cr | Common | Auxiliary P-CELL Bay |
| `utilityGearDataMap.arcano_calibration_lens` | Arcano-Calibration Lens | 850 Cr | Permit Required |  |
| `utilityGearDataMap.cybernetic_install_kit` | Cybernetic Install Kit | 1,000 Cr | Permit Required |  |
| `utilityGearDataMap.field_mechanic_rig` | Field Mechanic Rig | 750 Cr | Permit Required |  |
| `utilityGearDataMap.micro_welder_torch` | Micro-Welder Torch | 300 Cr | Common |  |
| `utilityGearDataMap.smartlink_hud_visor` | Smartlink HUD Visor | 2,800 Cr | Permit Required |  |
| `utilityGearDataMap.standard_restraint_kit` | Standard Restraint Kit | 150 Cr | Common |  |
| `utilityGearDataMap.tactical_optics_visor` | Tactical Optics Visor | 1,200 Cr | Common | Multispectrum Optics |
| `utilityGearDataMap.tech_tool_basic_kit` | Tech Tool Basic Kit | 250 Cr | Common |  |
| `utilityGearDataMap.veil_binders` | Veil Binders | 1,200 Cr | Permit Required |  |
| `survivalGearDataMap.climbing_harness_kit` | Climbing Harness Kit | 350 Cr | Common | Field Climbing Kit |
| `survivalGearDataMap.emergency_breather_mask` | Emergency Breather Mask | 200 Cr | Common |  |
| `survivalGearDataMap.field_expedition_pack` | Field Expedition Pack | 600 Cr | Common | Expedition Survival Kit |
| `survivalGearDataMap.grappling_cartridge` | Grappling Cartridge (×1) | 150 Cr | Common |  |
| `survivalGearDataMap.grappling_launcher` | Grappling Launcher | 850 Cr | Common |  |
| `survivalGearDataMap.urban_emergency_kit` | Urban Emergency Kit | 200 Cr | Common |  |
| `survivalGearDataMap.veil_zone_operations_pack` | Veil-Zone Operations Pack | 1,200 Cr | Permit Required | Veil-Zone Field Gear |
| `dronesDataMap.burstbound_breach_unit` | BurstHound Breach Unit | 1,000 Cr | Restricted |  |
| `dronesDataMap.ghost_spoofer_drone` | Ghost Spoofer Drone | 1,600 Cr | Restricted |  |
| `dronesDataMap.interceptor_drone` | Interceptor Drone | 1,500 Cr | Restricted |  |
| `dronesDataMap.packmule_utility_drone` | PackMule Utility Drone | 800 Cr | Common | Workhand Utility Bot — Command-Linked |
| `dronesDataMap.sentry_drop_unit` | Sentry Drop Unit | 950 Cr | Permit Required | Remote Sentry Pod — Command-Linked |
| `dronesDataMap.shadowmote_microdrone` | ShadowMote Microdrone | 1,400 Cr | Restricted |  |
| `dronesDataMap.skyeye_recon_drone` | SkyEye Recon Drone | 1,200 Cr | Permit Required | Pocket Recon Drone — Command-Linked |
| `botsDataMap.crawlerbot_labor_unit` | CrawlerBot Labor Unit | 3,500 Cr | Common |  |
| `botsDataMap.ghostkit_stealth_utility_bot` | GhostKit Stealth Utility Bot | 15,000 Cr | Restricted | Workhand Utility Bot — Command-Linked |
| `botsDataMap.medbot_field_assistant` | MedBot Field Assistant | 8,000 Cr | Permit Required |  |
| `botsDataMap.packframe_cargo_bot` | PackFrame Cargo Bot | 5,000 Cr | Common |  |
| `botsDataMap.sentryframe_security_bot` | SentryFrame Security Bot | 12,000 Cr | Permit Required |  |

## Questions for the author or Kameron

1. The sheet's named Omni devices, comms, surveillance, bypass tools, drones and bots are not in the book. Retire them (stored rows keep working as tier 2 manual rows only if migrated), or keep them as setting extras?
2. Should armor enforce the one-Underlayer, one-Outerlayer or one-Full-Body rule, or only warn?
3. Do Kinetic Shields, Armor Mods, OmniDeck Programs and Deck Mods each get a DataMap, and in which Gear section?
4. Archanotech or Arcanotech for user-visible labels? (Keys stay as they are.)

## Validation checklist

Use these as the pass conditions when the matching changes are built.

- [x] Every `armorDataMap` entry's Soak, layer, traits, cost and rarity match the Armor Catalog (2026-12-30, Todo 57; `test_gear_revisions.js` A).
- [ ] Equipping two Outerlayers, or Full Body with any other layer, does not stack Soak.
- [ ] OmniDeck prices match; Stability, Programs and Mods still match.
- [ ] StimPax heal rolls are 1d4+2 and 1d4+4.
- [ ] Every gear map entry is either in the book or recorded as a deliberate sheet extra.
