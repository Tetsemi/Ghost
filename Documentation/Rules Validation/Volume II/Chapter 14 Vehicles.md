# Volume II, Chapter 14: Vehicles — sheet validation

**Source:** *Ghost of Arcadia Core Rules, Volume II: Field Reference*, First Edition (title page dated March 2026), Word-compatible export received 2026-12-21. Chapter 14, printed pages 226–262 by the book's contents page.  
**Compared against:** `Tetsemi/Ghost`, branch `Claude`, commit `dc8b78c` (2026-12-19).  
**Sheet areas:** `vehiclesDataMap`, `vehicleWeaponsDataMap`, `vehicleModsDataMap`; the Vehicles tab and its Gunnery roll buttons.

Statuses: **Matches** — book and sheet agree. **Differs** — both have it and disagree. **Missing** — the book has it and the sheet has nothing. **Conflicts** — the book disagrees with an earlier ruling recorded in the Todo list. **Confirm** — not settled by reading the code; check in the sandbox or ask. **GM-side** — table procedure the sheet does not need to model.

Nothing in this document has been changed on the sheet. It records what the book says against what the code does today, so each item can be ruled on and fixed in its own delivery.

## Summary

- **The catalog changed from named models to vehicle types.** The book says so directly: the statistics describe a class (Street Arcbike, Security Arcrunner, Light VTOL), and manufacturers such as Kintari's Streetjack or Veilcore's DriftSurge are examples within a class. All nine sheet arcbikes, seven sheet arcrunners and nine sheet aerial models are named products with no stat row in the book. The sheet vehicles that already used generic names (Compact Sedan, Cargo Van, Security SUV, Executive Transport, Armored Personnel Carrier, Speedboat, Patrol Skimmer, Industrial and Security Sentinel) match by name, and the sheet's Talon Skiff-7 is the book's Light VTOL.
- **Mounted weapons and vehicle modifications were rebuilt.** Only Light Autocannon, Rocket Pod and Rotary Cannon resemble sheet weapons (each with different damage), and only Handling Upgrade, ArcShield Pulse Modulator and Reinforced Plating resemble sheet modifications. **Hardpoint Equipment** (Breaching Shield, Demolition Hammer, Heavy Manipulator, Heavy Weapon Cradle, Industrial Cutter, Point-Defense Turret, Recovery Rig, Rescue Rig) is a new family.
- **Every vehicle gains a Monthly Upkeep and a repair rate** (Cr per HP restored); neither exists on the sheet.

## Rules that bear on sheet code

| # | Rule (book) | Sheet today | Status |
|---|---|---|---|
| V1 | **Handling** is a percentage modifier from −20 to +20, added to Drive or Pilot rolls. | `handling` stores −1 / 0 / +1 and `handlingDisplay` renders it. | **Differs in kind.** Needs the percentage values and the roll to add them. |
| V2 | **SR** (Security Rating) with (H) for Hardened replaces the old Defense rating; it is used by Slicing and Technomancy (Chapter 17). | `defense` and `defense_hardened`. | **Rename and revalue.** Values partly match (APC 50, but the book marks it Hardened). |
| V3 | **Crew** is minimum operators / additional passengers. | `crew_min` / `crew_max` (header comment: "maximum passengers"). | Matches in meaning; values agree where matched. |
| V4 | **Monthly Upkeep** per vehicle; unpaid upkeep makes the vehicle **Unmaintained** (one penalty die on the first Drive or Pilot roll each Scene). | No upkeep field, no Unmaintained state. | **Missing.** Upkeep belongs beside the Lifestyle monthly total. |
| V5 | Vehicle Condition by HP: above 50% Operational; ≤50% Heavily Damaged (1 penalty die, Speed −1 category); ≤25% Critical (2 penalty dice, Speed −2, System Damage each Round); 0 Wrecked. | Not computed. | **Missing.** A derived readout is cheap: the sheet has HP and maximum HP per vehicle. |
| V6 | Repair materials cost a fixed **Cr per HP** by vehicle type (100 to 1,500 Cr). | None. | Missing; optional. |
| V7 | **Hardpoints are part of the chassis; ordinary modifications cannot add one.** Arcbikes have none. | `vehicleModsDataMap.additional_hardpoint` (5,000 Cr) adds one. | **Conflicts with the book.** Needs a ruling before removal (stored rows would need a reconciler). |
| V8 | Mounted weapons list Hardpoints required (1 or 2), compatible vehicle types, Mode, base damage and AP, Supply, Rearm cost, MR and Critical type (Impaling / Non-Impaling). | `vehicleWeaponsDataMap` stores `mode`, `mount`, `shots`, `mod_slots`, `vehicle_class`; no AP, no Rearm cost, no MR, no Critical type. | **Gap.** Gunnery rolls set `{{extremedamage}}` to the ordinary damage roll, so a critical never maximizes; the book gives every mounted weapon a Critical rule. |
| V9 | Vehicle modifications list Slots, Compatibility and a price **range** for upgradeable ones (Drive Tune, Handling Upgrade). | `cost_min` / `cost_max` exist; Handling Upgrade stores a flat 9,500 Cr. All 32 sheet modifications are marked Common. | **Differs**; the Common rarity across the board looks like a placeholder. |
| V10 | Skills: Arcbikes, Arcrunners and ground vehicles use **Drive (Ground Vehicles)**; aircraft **Pilot (Aircraft)**; watercraft **Pilot (Water Vehicles)**; Sentinels **Pilot (Mech/Walker)**; mounted weapons **Gunnery**. Untrained operation is Hard for anything beyond basic movement. | Skill keys `drive_auto`, `pilot_aircraft`, `pilot_watercraft`, `pilot_mech_walker`, `gunnery`. Labels "Drive Auto", "Pilot Watercraft". | Mapping is right. **Labels differ** from the book (and from Volume I's skill list); change the translation values only, never the keys. |

## Catalog comparison (generated)

Book items were read from the chapter's catalog tables, "Catalog details" tables and item entries with a **Cost:** line, matched to sheet entries by translated label (with a short list of confirmed renames), and compared on cost and rarity plus each family's statistics. A "possible counterpart" is a name-similarity guess for a human to confirm, never a match.

Book items found: 73. Matched to a sheet entry: 16 (2 agree on every compared field, 14 differ). In the book but not on the sheet: 57. On the sheet but not in the book: 62.

#### Matched items that differ

| Book item | Sheet entry | Field | Book | Sheet |
|---|---|---|---|---|
| Cargo Van | `vehiclesDataMap.cargo_van` | Handling | −10 | -1 |
| Executive Transport | `vehiclesDataMap.executive_transport` | Handling | −10 | -1 |
|  |  | P/V | 7 / 1 | 7/0 |
| Armored Personnel Carrier | `vehiclesDataMap.armored_personnel_carrier` | Handling | −20 | -1 |
|  |  | SR | 50 (H) | 50 |
| Light VTOL | `vehiclesDataMap.talon_skiff7_light_vtol` | Cost | 90,000 Cr | 80,000 Cr |
|  |  | Health | 50 | 45 |
|  |  | Handling | +10 | 1 |
| Speedboat | `vehiclesDataMap.speedboat` | Handling | +10 | 1 |
| Patrol Skimmer | `vehiclesDataMap.patrol_skimmer` | Cost | 80,000 Cr | 75,000 Cr |
|  |  | Health | 55 | 50 |
| Industrial Sentinel | `vehiclesDataMap.industrial_sentinel` | Cost | 125,000 Cr | 90,000 Cr |
|  |  | Health | 80 | 70 |
|  |  | Hard. | 2 | 1 |
|  |  | Mod | 4 | 3 |
|  |  | Handling | −10 | -1 |
|  |  | P/V | 7 / 0 | 6/0 |
|  |  | SR | 25 | 20 |
| Security Sentinel | `vehiclesDataMap.security_sentinel` | Health | 105 | 100 |
|  |  | P/V | 10 / 1 | 10/0 |
| Light Autocannon | `vehicleWeaponsDataMap.co_axial_light_autocannon` | Cost | 10,000 Cr | 8,000 Cr |
|  |  | Damage | 2d8+2 | 1d8+1 |
| Rocket Pod | `vehicleWeaponsDataMap.rocket_pod_array` | Cost | 22,000 Cr | 18,000 Cr |
|  |  | Damage | 3d10+5 | 3d10 |
| Rotary Cannon | `vehicleWeaponsDataMap.mounted_rotary_cannon` | Cost | 15,000 Cr | 12,000 Cr |
|  |  | Damage | 3d6+2 | 3d10+2 |
| Handling Upgrade | `vehicleModsDataMap.handling_upgrade` | Rarity | Permit Required | Common |
|  |  | Cost range | 8,000–18,000 Cr | None–None |
| ArcShield Pulse Modulator | `vehicleModsDataMap.arcshield_pulse_modulator` | Cost | 25,000 Cr | 18,000 Cr |
|  |  | Rarity | Restricted | Common |
| Reinforced Plating | `vehicleModsDataMap.reinforced_plating` | Cost | 12,000 Cr | 10,000 Cr |
|  |  | Rarity | Permit Required | Common |

#### Matched items that agree

Compact Sedan (`compact_sedan`), Security SUV (`security_suv`).

#### In the book, not on the sheet

| Book item | Book section | Cost | Rarity | Possible sheet counterpart (unconfirmed) |
|---|---|---|---|---|
| Street Arcbike | Arcbike Catalog | 20,000 Cr | Common |  |
| Touring Arcbike | Arcbike Catalog | 30,000 Cr | Common |  |
| Hazard Arcbike | Arcbike Catalog | 52,000 Cr | Restricted |  |
| Interceptor Arcbike | Arcbike Catalog | 62,000 Cr | Restricted |  |
| Stealth Arcbike | Arcbike Catalog | 75,000 Cr | Restricted |  |
| Cargo Arcrunner | Arcrunner Catalog | 80,000 Cr | Common |  |
| Commuter Arcrunner | Arcrunner Catalog | 85,000 Cr | Common |  |
| Executive Arcrunner | Arcrunner Catalog | 165,000 Cr | Restricted |  |
| Hazard Arcrunner | Arcrunner Catalog | 120,000 Cr | Permit Required |  |
| Pursuit Arcrunner | Arcrunner Catalog | 185,000 Cr | Restricted |  |
| Security Arcrunner | Arcrunner Catalog | 140,000 Cr | Restricted |  |
| Utility Arcrunner | Arcrunner Catalog | 95,000 Cr | Permit Required |  |
| Cargo VTOL | Aerial Vehicle Catalog | 175,000 Cr | Common |  |
| Utility VTOL | Aerial Vehicle Catalog | 500,000 Cr | Permit Required |  |
| Medevac VTOL | Aerial Vehicle Catalog | 650,000 Cr | Restricted |  |
| Hazard VTOL | Aerial Vehicle Catalog | 825,000 Cr | Permit Required |  |
| Gunship VTOL | Aerial Vehicle Catalog | 900,000 Cr | Restricted |  |
| Executive VTOL | Aerial Vehicle Catalog | 1,300,000 Cr | Restricted |  |
| Stealth VTOL | Aerial Vehicle Catalog | 1,250,000 Cr | Restricted |  |
| Utility Skiff | Water Vehicle Catalog | 48,000 Cr | Common |  |
| Compact Submersible | Water Vehicle Catalog | 140,000 Cr | Restricted |  |
| Utility Sentinel | Sentinel Catalog | 75,000 Cr | Common |  |
| Hazard Sentinel | Sentinel Catalog | 240,000 Cr | Permit Required |  |
| Assault Sentinel | Sentinel Catalog | 650,000 Cr | Restricted |  |
| Anti-Air Cannon | Mounted profiles and supply | 18,000 Cr | Permit Required |  |
| Guided Missile Rack | Mounted profiles and supply | 40,000 Cr | Restricted |  |
| Heavy Autocannon | Mounted profiles and supply | 28,000 Cr | Restricted |  |
| Rail Cannon | Mounted profiles and supply | 38,000 Cr | Restricted |  |
| Thermal Suppression Projector | Mounted profiles and supply | 16,000 Cr | Restricted | Thermal Suppressor |
| Veil Cannon | Mounted profiles and supply | 30,000 Cr | Restricted |  |
| Breaching Shield | Hardpoint System Catalog | 18,000 Cr | Permit Required |  |
| Demolition Hammer | Hardpoint System Catalog | 12,000 Cr | Permit Required |  |
| Heavy Manipulator | Hardpoint System Catalog | 8,000 Cr | Common |  |
| Heavy Weapon Cradle | Hardpoint System Catalog | 4,000 Cr | Permit Required |  |
| Industrial Cutter | Hardpoint System Catalog | 10,000 Cr | Common |  |
| Point-Defense Turret | Hardpoint System Catalog | 20,000 Cr | Restricted | Palisade Intercept Turret |
| Recovery Rig | Hardpoint System Catalog | 7,500 Cr | Common |  |
| Rescue Rig | Hardpoint System Catalog | 12,000 Cr | Permit Required |  |
| Adaptive Stabilizers | Performance Modifications | 9,000 Cr | Common |  |
| Drive Tune | Performance Modifications | 8,000 Cr | Permit Required | Engine Tune |
| Crew Protection System | Protection Modifications | 8,000 Cr | Permit Required |  |
| Emergency Mobility System | Protection Modifications | 6,000 Cr | Common |  |
| ECM Suite | Electronics and Control Modifications | 15,000 Cr | Restricted |  |
| Hardened Control Architecture | Electronics and Control Modifications | 30,000 Cr | Restricted |  |
| Security Suite | Electronics and Control Modifications | 10,000 Cr | Permit Required |  |
| Sensor Suite | Electronics and Control Modifications | 8,000 Cr | Permit Required | Tactical Sensor Array |
| Targeting Suite | Electronics and Control Modifications | 12,000 Cr | Restricted |  |
| Arcane Signature Masking | Stealth Modifications | 20,000 Cr | Restricted |  |
| Signature Suppression | Stealth Modifications | 12,000 Cr | Restricted | Emberfield Suppression Lance |
| Amphibious Conversion | Mission Modifications | 18,000 Cr | Permit Required |  |
| Concealed Compartment | Mission Modifications | 6,000 Cr | Restricted |  |
| Drone Bay | Mission Modifications | 12,000 Cr | Permit Required |  |
| Environmental Sealing | Mission Modifications | 8,000 Cr | Permit Required |  |
| Field Medical Bay | Mission Modifications | 20,000 Cr | Permit Required |  |
| Workshop Bay | Mission Modifications | 12,000 Cr | Common |  |
| Resonance Stabilizer | Arcane Modifications | 12,000 Cr | Permit Required |  |
| Veil Shielding | Arcane Modifications | 18,000 Cr | Restricted | Blast Shielding |

#### On the sheet, not in the book

| Sheet entry | Label | Cost | Rarity | Possible book counterpart (unconfirmed) |
|---|---|---|---|---|
| `vehiclesDataMap.asuka_gravleech_330` | Asuka GravLeech™ 330 | 32,000 Cr | Permit Required |  |
| `vehiclesDataMap.asuka_gravleech_440t` | Asuka GravLeech™ 440T | 52,000 Cr | Restricted |  |
| `vehiclesDataMap.heliodyne_sablehorn_m3` | Heliodyne SableHorn™ M3 | 38,000 Cr | Permit Required |  |
| `vehiclesDataMap.kintari_streetjack_205x` | Kintari Streetjack™ 205X | 18,000 Cr | Common |  |
| `vehiclesDataMap.kintari_streetjack_209x` | Kintari Streetjack™ 209X | 28,000 Cr | Permit Required |  |
| `vehiclesDataMap.peregrine_lancer_9x` | Peregrine Lancer™ 9X | 62,000 Cr | Restricted |  |
| `vehiclesDataMap.phantom_viper_mkiv` | Phantom Viper™ MkIV | 45,000 Cr | Restricted |  |
| `vehiclesDataMap.phantom_wraith_gt` | Phantom Wraith™ GT | 75,000 Cr | Restricted |  |
| `vehiclesDataMap.veilcore_driftsurge_s2` | Veilcore DriftSurge™ S2 | 24,000 Cr | Common |  |
| `vehiclesDataMap.asuka_cloudrider_5t` | Asuka Cloudrider™ 5T | 75,000 Cr | Permit Required |  |
| `vehiclesDataMap.blackreach_hellcarriage_v10` | Blackreach Hellcarriage™ V10 | 135,000 Cr | Restricted |  |
| `vehiclesDataMap.brickhaul_tempest_gr7` | Brickhaul Tempest™ GR7 | 72,000 Cr | Permit Required |  |
| `vehiclesDataMap.kintari_drifthauler_6c` | Kintari DriftHauler™ 6C | 58,000 Cr | Common |  |
| `vehiclesDataMap.peregrine_luxsilence_99` | Peregrine LuxSilence™ 99 | 120,000 Cr | Restricted |  |
| `vehiclesDataMap.sablecorp_rampart_mkii` | SableCorp Rampart™ MkII | 95,000 Cr | Restricted |  |
| `vehiclesDataMap.veilcore_voxline_lx` | Veilcore Voxline™ LX | 68,000 Cr | Common |  |
| `vehiclesDataMap.asuka_thunderdrift_t90` | Asuka ThunderDrift™ T90 | 825,000 Cr | Permit Required |  |
| `vehiclesDataMap.blackreach_ghosthook_v22` | Blackreach Ghosthook™ V22 | 1,250,000 Cr | Restricted |  |
| `vehiclesDataMap.brickhaul_skycage_m5` | Brickhaul SkyCage™ M5 | 480,000 Cr | Common |  |
| `vehiclesDataMap.kintari_strider_44g` | Kintari Strider™ 44G | 540,000 Cr | Permit Required |  |
| `vehiclesDataMap.lifeline_harklight_12r` | Lifeline Harklight™ 12R | 650,000 Cr | Restricted |  |
| `vehiclesDataMap.peregrine_nimbus_executive_arclifter` | Peregrine Nimbus™ Executive ArcLifter | 1,320,000 Cr | Restricted |  |
| `vehiclesDataMap.sablecorp_watchwing_vt9` | SableCorp Watchwing™ VT-9 | 1,100,000 Cr | Restricted |  |
| `vehiclesDataMap.vaultum_cloudback_heavy_transport` | Vaultum Cloudback Heavy Transport | 150,000 Cr | Common |  |
| `vehiclesDataMap.volkov_strikewing_gunship` | Volkov Strikewing Gunship | 580,000 Cr | Restricted |  |
| `vehicleWeaponsDataMap.apex_aa_scattercannon` | Apex AA Scattercannon | 9,000 Cr | Permit Required |  |
| `vehicleWeaponsDataMap.emberfield_suppression_lance` | Emberfield Suppression Lance | 14,000 Cr | Restricted | Thermal Suppression Projector |
| `vehicleWeaponsDataMap.ghostrail_precision_cannon` | Ghostrail Precision Cannon | 18,000 Cr | Restricted |  |
| `vehicleWeaponsDataMap.nightstar_arcbeam_array` | Nightstar Arcbeam Array | 22,000 Cr | Restricted |  |
| `vehicleWeaponsDataMap.palisade_intercept_turret` | Palisade Intercept Turret | 10,000 Cr | Permit Required | Point-Defense Turret |
| `vehicleWeaponsDataMap.raptor_talon_minigun` | Raptor Talon Minigun | 6,000 Cr | Permit Required |  |
| `vehicleWeaponsDataMap.sovereign_hellfire_rack` | Sovereign Hellfire Rack | 28,000 Cr | Restricted | Guided Missile Rack |
| `vehicleWeaponsDataMap.veil_disruptor_cannon` | Veil Disruptor Cannon | 25,000 Cr | Restricted |  |
| `vehicleModsDataMap.engine_tune` | Engine Tune | 8,000 Cr | Common | Drive Tune |
| `vehicleModsDataMap.reinforced_suspension` | Reinforced Suspension | 3,500 Cr | Common |  |
| `vehicleModsDataMap.stealth_drive` | Stealth Drive | 6,000 Cr | Common | Drive Tune |
| `vehicleModsDataMap.stormchaser_arc_wings` | Stormchaser Arc-Wings | 55,000 Cr | Common |  |
| `vehicleModsDataMap.blast_shielding` | Blast Shielding | 7,500 Cr | Common | Veil Shielding |
| `vehicleModsDataMap.emergency_ejection_system` | Emergency Ejection System | 5,000 Cr | Common |  |
| `vehicleModsDataMap.run_flat_coils` | Run-Flat Coils / Emergency Skids | 4,500 Cr | Common |  |
| `vehicleModsDataMap.additional_hardpoint` | Additional Hardpoint | 5,000 Cr | Common |  |
| `vehicleModsDataMap.advanced_trauma_medbay` | Advanced Trauma Medbay | 80,000 Cr | Common |  |
| `vehicleModsDataMap.auto_turret_conversion` | Auto-Turret Conversion | 14,000 Cr | Common |  |
| `vehicleModsDataMap.drone_jack_mount` | Drone Jack Mount | 6,500 Cr | Common |  |
| `vehicleModsDataMap.internal_auto_pilot_node` | Internal Auto-Pilot Node | 6,500 Cr | Common |  |
| `vehicleModsDataMap.modular_drone_vault` | Modular Drone Vault | 95,000 Cr | Common |  |
| `vehicleModsDataMap.rapid_deployment_system` | Rapid Deployment System | 30,000 Cr | Common |  |
| `vehicleModsDataMap.smart_linked_hardpoint` | Smart-Linked Hardpoint | 6,000 Cr | Common |  |
| `vehicleModsDataMap.smoke_chaff_dispenser` | Smoke / Chaff Dispenser | 4,500 Cr | Common |  |
| `vehicleModsDataMap.tactical_sensor_array` | Tactical Sensor Array | 11,000 Cr | Common | Sensor Suite |
| `vehicleModsDataMap.arcfield_cloaking_shroud` | Arcfield Cloaking Shroud | 120,000 Cr | Common |  |
| `vehicleModsDataMap.arcjammer_beacon` | Arcjammer Beacon | 16,000 Cr | Common |  |
| `vehicleModsDataMap.arcnet_ghost_plating` | ArcNet Ghost Plating | 10,000 Cr | Common |  |
| `vehicleModsDataMap.hardened_chassis_conversion` | Hardened Chassis Conversion | 35,000 Cr | Common |  |
| `vehicleModsDataMap.radar_absorb_coating` | Radar-Absorb Coating | 6,000 Cr | Common |  |
| `vehicleModsDataMap.signal_dampener` | Signal Dampener | 8,000 Cr | Common |  |
| `vehicleModsDataMap.thermal_suppressor` | Thermal Suppressor | 7,000 Cr | Common | Thermal Suppression Projector |
| `vehicleModsDataMap.arcane_drive` | Arcane Drive | 20,000 Cr | Common | Drive Tune |
| `vehicleModsDataMap.sigil_array` | Sigil Array | 18,000 Cr | Common |  |
| `vehicleModsDataMap.veil_flux_dampening_grid` | Veil-Flux Dampening Grid | 100,000 Cr | Common |  |
| `vehicleModsDataMap.veil_shielded_hull` | Veil-Shielded Hull | 15,000 Cr | Common |  |
| `vehicleModsDataMap.ward_anchor_point` | Ward Anchor Point | 12,000 Cr | Common |  |

## Questions for the author or Kameron

1. Rebuild `vehiclesDataMap` around the book's 34 vehicle types? Existing named-model rows would need a reconciler mapping each model to its type (the book names several manufacturers per type).
2. Handling as a percentage (−20 to +20): change the stored values and the display, and add it to the Drive/Pilot roll?
3. The book says ordinary modifications cannot add Hardpoints; the sheet sells Additional Hardpoint. Retire it?
4. Add Monthly Upkeep to vehicles, and roll it into the Lifestyle monthly total?

## Validation checklist

Use these as the pass conditions when the matching changes are built.

- [ ] Every vehicle type's Health, P/V, SR, Speed, Handling, Crew, Hardpoints, Mod Slots, cost, rarity and Monthly Upkeep match.
- [ ] Handling adds its percentage to Drive or Pilot rolls.
- [ ] Mounted weapons carry AP, Hardpoints, Supply, Rearm cost, MR and Critical type.
- [ ] Skill labels read as the book names them; skill keys unchanged.
