# Volume II, Chapter 10: Weapons — sheet validation

**Source:** *Ghost of Arcadia Core Rules, Volume II: Field Reference*, First Edition (title page dated March 2026), Word-compatible export received 2026-12-21. Chapter 10, printed pages 6–77 by the book's contents page.  
**Compared against:** `Tetsemi/Ghost`, branch `Claude`, commit `dc8b78c` (2026-12-19).  
**Sheet areas:** `weaponDataMap`, `ammoDataMap`, `explosivesDataMap`, `detonatorDataMap`, `weaponModDataMap`, `traitLabelMap`; `computeWeaponDice`, `computeWeaponHit`, `buildTagsStr`, `stepDownDie`, `ammoEffects`.

Statuses: **Matches** — book and sheet agree. **Differs** — both have it and disagree. **Missing** — the book has it and the sheet has nothing. **Conflicts** — the book disagrees with an earlier ruling recorded in the Todo list. **Confirm** — not settled by reading the code; check in the sandbox or ask. **GM-side** — table procedure the sheet does not need to model.

Nothing in this document has been changed on the sheet. It records what the book says against what the code does today, so each item can be ruled on and fixed in its own delivery.

## Summary

- **Rarity is the largest single change.** 23 weapon presets (4 of them melee), 2 ammunition types and the Flashbang Grenade carry a different rarity in the book. Most move from Restricted to Permit Required; a few move the other way (HavokLine MKZero, Volkov F74 Drumfire, Volkov Reaver-22 and Blackforge Wasp become Restricted). The 13 weapon modifications now have a rarity, and `weaponModDataMap` has no field to hold it.
- **Two weapon prices changed:** VexMod "Whisper" Mk2 (1,400 Cr, marked *trial*) and Vaelion Paladin .50 Exec (7,500 Cr, marked *trial*). Every other weapon price agrees.
- **Catalog weapon profiles agree.** For the 63 firearm and melee rows in the chapter's catalog tables, damage, damage type, traits, firing modes, MR, capacity, maximum range and Mod Slots all match the sheet. The differences are in the heavy weapons, which the book prints in a separate table.
- **New content with no sheet entry:** five Exotic Firearms, the Monofilament Garrote, the Talon M12 "Jackal" machine gun, the Vaultline Lance Charge, all heavy-weapon and machine-gun ammunition, all platform ammunition (Gauss, Gyrojet, Flechette, Sedative Cartridges), eight launcher grenades, the Standard P-CELL as a priced item, and the Extended Magazine.
- **Ammunition pricing changed shape.** The book prices each ammunition type per weapon class (Handgun, SMG/Machine Pistol, Rifle, Shotgun) for one Full Load. `ammoDataMap` holds one `cost_per_clip` per type, and every value differs.

## Rules that bear on sheet code

| # | Rule (book) | Sheet today | Status |
|---|---|---|---|
| W1 | Reducing damage dice runs d12 → d10 → d8 → d6 → d4 → **d3**; a d3 cannot be reduced further. | `DIE_STEPS = [2, 4, 6, 8, 10, 12]`: `stepDownDie` takes a d4 to a d2, and anything below d4 to a flat 2. | **Differs.** A d4 weapon firing AP or Subsonic rounds rolls d2 instead of d3. No current preset is both d4 and ammo-compatible, so the defect is latent (manual weapons can hit it). |
| W2 | Engaged range: Handguns and SMGs 1 penalty die, long arms 2; CQ reduces by one die. | `computeWeaponDice`: same. | Matches. |
| W3 | Firing one band beyond listed maximum adds 1 penalty die; two or more bands beyond is not allowed. | `computeWeaponDice` adds one penalty die per band over, with no upper limit. | **Differs.** The sheet should block, or at least flag, an attack two bands past maximum (Slug Barrel extension still applies). |
| W4 | Range modifiers: Short +10%, Medium 0, Long −10%, Extreme −20%; Engaged gets no Short bonus. | `buildTagsStr` `distMod`: same. | Matches. |
| W5 | Heavy weapons cannot take standard modifications unless the profile lists the slot; Exotic Weapons take none. | Heavy presets carry `mod_slots: []` except the two machine guns. The manual (tier 2) heavy row offers Optics and Internal. | Matches for presets. The manual row is a house allowance, not a rules conflict. |
| W6 | Extended Magazine is a **feed option**, not a modification: +1 Mag, no Concealable, excluded from P-CELL, drum, belt, cylinder, exact-shot, heavy and exotic weapons. | Not on the sheet. | **Missing.** Needs a field on the weapon row (not a Mod Slot) and a capacity adjustment. |
| W7 | Smartlink costs a fixed **1,500 Cr**. | `weaponModDataMap.smartlink.cost_formula: "half_base_weapon_price"`. | **Differs.** |
| W8 | Compensator: conventional SA-capable Handguns, Machine Pistols, SMGs and Rifles **without the Loud trait**. | `compatible_categories` includes shotgun and heavy; no Loud exclusion. | **Differs.** |
| W9 | Coreline M-32 Underbarrel Launcher occupies the **Barrel/Muzzle** slot on Rifles; Firearms (Rifle), SS, MR 00, 1 Launcher Grenade. | Lives in `explosivesDataMap.coreline_m32_launcher` (category `launcher`), not in `weaponModDataMap`. | **Confirm** whether it should become a Barrel/Muzzle mod. Launcher grenades are separate items in the book (see the catalog tables). |
| W10 | Weapon modifications carry a rarity (Accessory availability table). | `weaponModDataMap` has no `rarity` field. | **Missing field.** |
| W11 | Subsonic Rounds: no Handgun price ("—"), SMG price only for suppression-compatible weapons, and they require an effective suppression system. | `subsonic_rounds.compatible_categories` includes handgun; `requires_suppressor: true` is stored but deferred (GM-adjudicated, ruled 2026-08-06). | **Differs** on handguns. The deferral of `requires_suppressor` stands unless re-ruled. |
| W12 | Hush weapons load only Sedative Cartridges, tracked individually; Tranquilizing has no effect at target Physical Soak 5+. | Presets exist (`vexmod_hush_tranq_pistol`, `coreline_hush_tranq_rifle`) with tracked capacity 4 and 9; tranq note shown in the roll. | Matches on capacity. **The book prints no stat row for either Hush weapon** (narrative only), so damage, MR, range, cost and rarity on the sheet cannot be checked against Volume II. |
| W13 | Veil-Linked melee weapons: a Standard P-CELL powers three scenes of use; a Fumble depletes it; inert without a cell. | No P-CELL tracking on melee rows. | Not modelled. GM-tracked unless Kameron wants a scene counter. |
| W14 | Veilcore Breach Cannon deals **3d10 Physical** to creatures and mobile targets and **5d10 Physical** to stationary objects. | `damage: "5d10"`, `damage_type: "veil"`, `traits: ["veil_linked"]`, `cap.pcell: true`. | **Differs** on damage, damage type and P-CELL. |
| W15 | ArcLance Anti-Armor Rifle and Riftpiercer Rocket Launcher reach **Long**. | Both stop at Medium (`range: ["E","S","M"]`). | **Differs.** |
| W16 | Machine guns: the support profile prints a **base** and a **final** BF/FA total (MG-7 base 1d10, BF 2d10, FA 3d10; Torchwall base 1d10, FA 3d10; Jackal base 1d8+1, BF 2d8+2, FA 3d8+3). | MG-7 stores `damage: "2d10"`, Torchwall `"3d10"`. | **Confirm in the sandbox** that a BF or FA roll does not multiply the stored value again (MG-7 BF must total 2d10, not 4d10). |
| W17 | Automatic fire multiplies **listed base damage** only; additions apply once; Impaling Extreme/Critical adds one maximum base; Non-Impaling maximizes every copy. | `{{extremedamage}}` maximizes `numdice × dicesize + bonus` of the stored damage. | **Confirm** BF/FA extreme damage against the book's worked examples (1d10 impaling BF crit = 10 + 2d10; 2d6+1 non-impaling FA crit = 39). |
| W18 | Impaling and Non-Impaling are listed traits. | `weaponDataMap` has no impaling field; the player ticks the impale box per attack. | **Gap.** A preset cannot tell the player whether its weapon impales. |

## Trait glossary versus `traitLabelMap`

The Traits Appendix lists 49 traits. Traits in the book with no sheet label: Armor Shear, Bleed, Cover Defeat, Flechette Spread, Grenade Delivery, Gyrojet, Gyrojet Extended, Impaling, No Mod Slots, Non-Impaling, P-CELL Powered, Setup Required, Supersonic Crack, Zero-Recoil. Most belong to the new Exotic weapons.

Sheet labels with no glossary entry: `bipod_required`, `brace_recommended`, `burst_capable`, `full_auto`, `half_damage_heavy_armor`, `suppression`, `tripod_required`, `unbraced_penalty`, `ap_2_heavy_targets`. The book now writes these as entry text (Bipod, Tripod, Barrel Overheat, Mobile Support, Thermal Limit, Armor Defeat, Burst-Capable in the pistol table), so confirm each label is still wanted.

## Terminology

- **Pistol / Pistols appears 40 times** as a standalone word in this chapter (headings PISTOLS, Hold-Out Pistols, Light Pistols, Heavy Pistols; "Improvised Weapon (Pistol)"; "VexMod Hush Tranq Pistol"). The sheet is authoritative (Handgun); flag the divergence to the author and leave the sheet alone. Machine Pistol is correct in both.
- The Weapon Type table names the thrown skill **Throw**, which matches `throw`; the sheet label reads "Thrown Weapon".

## Catalog comparison (generated)

Book items were read from the chapter's catalog tables, "Catalog details" tables and item entries with a **Cost:** line, matched to sheet entries by translated label (with a short list of confirmed renames), and compared on cost and rarity plus each family's statistics. A "possible counterpart" is a name-similarity guess for a human to confirm, never a match.

Book items found: 140. Matched to a sheet entry: 107 (63 agree on every compared field, 44 differ). In the book but not on the sheet: 33. On the sheet but not in the book: 4.

#### Matched items that differ

| Book item | Sheet entry | Field | Book | Sheet |
|---|---|---|---|---|
| Arc-Blade | `weaponDataMap.arc_blade` | Rarity | Permit Required | Restricted |
| Arc-Katana | `weaponDataMap.arc_katana` | Rarity | Permit Required | Restricted |
| Mono-Blade Katana | `weaponDataMap.mono_blade_katana` | Rarity | Common | Permit Required |
| Stun Baton | `weaponDataMap.stun_baton` | Rarity | Permit Required | Common |
| VexMod "Whisper" Mk2 | `weaponDataMap.vexmod_whisper_mk2` | Cost | 1,400 Cr | 1,800 Cr |
|  |  | Rarity | Permit Required | Common |
| Skyline Firehawk | `weaponDataMap.skyline_firehawk` | Rarity | Permit Required | Restricted |
| SableCorp Emberlash | `weaponDataMap.sablecorp_emberlash_pistol` | Rarity | Permit Required | Restricted |
| Blackforge Twinser | `weaponDataMap.blackforge_twinser` | Rarity | Permit Required | Restricted |
| Vaelion Arcflare | `weaponDataMap.vaelion_arcflare` | Rarity | Permit Required | Restricted |
| Vaelion Paladin .50 Exec | `weaponDataMap.vaelion_paladin_50_exec` | Cost | 7,500 Cr | 15,000 Cr |
| HavokLine MKZero | `weaponDataMap.havokline_mkzero` | Rarity | Restricted | Permit Required |
| SentryGuard R40 | `weaponDataMap.sentryguard_r40` | Rarity | Permit Required | Common |
| Volkov F74 Drumfire | `weaponDataMap.volkov_f74_drumfire` | Rarity | Restricted | Permit Required |
| VexMod Ghostline V2 | `weaponDataMap.vexmod_ghostline_v2` | Rarity | Permit Required | Restricted |
| SableCorp Veilburst SMG | `weaponDataMap.sablecorp_veilburst_smg` | Rarity | Permit Required | Restricted |
| Vaelion Arclance 6 | `weaponDataMap.vaelion_arclance_6` | Rarity | Permit Required | Restricted |
| Volkov Reaver-22 | `weaponDataMap.volkov_reaver_22` | Rarity | Restricted | Permit Required |
| Ironbrand Striker | `weaponDataMap.ironbrand_striker` | Rarity | Permit Required | Common |
| Blackforge Wasp | `weaponDataMap.blackforge_wasp` | Rarity | Restricted | Permit Required |
| SableCorp Emberlash AR | `weaponDataMap.sablecorp_emberlash_ar` | Rarity | Permit Required | Restricted |
| Talon S6 Compact | `weaponDataMap.talon_s6_compact` | Rarity | Permit Required | Common |
| Vaelion Eclipse | `weaponDataMap.vaelion_eclipse` | Rarity | Permit Required | Restricted |
| VexMod "Linecutter" Mk IV | `weaponDataMap.vexmod_linecutter_mk4` | Rarity | Permit Required | Restricted |
| Talon S50 Sentinel | `weaponDataMap.talon_s50_sentinel` | Rarity | Permit Required | Restricted |
| Hollow Point Rounds | `ammoDataMap.hollow_point` | Cost | 300 Cr | 100 Cr |
| Armor-Piercing Rounds | `ammoDataMap.ap_rounds` | Cost | 600 Cr | 200 Cr |
| Shock Rounds | `ammoDataMap.shock_rounds` | Cost | 600 Cr | 150 Cr |
|  |  | Rarity | Permit Required | Common |
| Subsonic Rounds | `ammoDataMap.subsonic_rounds` | Cost | 750 Cr | 250 Cr |
| Veil-Charged Rounds | `ammoDataMap.veil_charged_rounds` | Cost | 1,200 Cr | 400 Cr |
| Breacher Slugs | `ammoDataMap.breacher_slugs` | Cost | 500 Cr | 120 Cr |
|  |  | Rarity | Permit Required | Common |
| Flashbang Grenade | `explosivesDataMap.flashbang_grenade` | Rarity | Permit Required | Common |
| Reflex Sight | `weaponModDataMap.reflex_sight` | Rarity | Common | — |
| Thermal Scope | `weaponModDataMap.thermal_scope` | Rarity | Permit Required | — |
| Silencer | `weaponModDataMap.silencer` | Rarity | Restricted | — |
| Suppressor | `weaponModDataMap.suppressor` | Rarity | Permit Required | — |
| Precision Choke | `weaponModDataMap.precision_choke` | Rarity | Common | — |
| Slug Barrel | `weaponModDataMap.slug_barrel` | Rarity | Permit Required | — |
| Compensator | `weaponModDataMap.compensator` | Rarity | Common | — |
| Smartlink | `weaponModDataMap.smartlink` | Cost | 1,500 Cr | formula: half_base_weapon_price |
|  |  | Rarity | Permit Required | — |
| Internal Recoil System | `weaponModDataMap.internal_recoil_system` | Rarity | Permit Required | — |
| Quick-Select Trigger Module | `weaponModDataMap.quick_select_trigger_module` | Rarity | Common | — |
| Quick-Load System | `weaponModDataMap.quick_load_system` | Rarity | Common | — |
| Bio-Coded Lock | `weaponModDataMap.bio_coded` | Rarity | Common | — |
| Magnification Scope | `weaponModDataMap.magnification_scope` | Rarity | Common | — |

#### Matched items that agree

Combat Knife (`combat_knife`), Warded Glaive (`warded_glaive`), Combat Axe (`combat_axe`), Wraith Claws (Cyberware) (`wraith_claws`), Veil Renders (Cyberware) (`veil_renders`), Throwing Knife (`throwing_knife`), Tomahawk (`tomahawk`), Improvised Club (`improvised_club`), Improvised Weapon (Pistol) (`improvised_weapon_pistol`), Improvised Weapon (Rifle) (`improvised_weapon_rifle`), Glass Bottle (Improvised) (`glass_bottle`), Whipsting Derringer (`whipsting_derringer`), Farsight-9 Compact (`farsight_9_compact`), Myriad Avenger P3 (`myriad_avenger_p3`), Talon S7 Service (`talon_s7_service`), Krontek "Diplomat" (`krontek_diplomat`), Corvus "Flatline" (`corvus_flatline`), Vantix Hammer .45 (`vantix_hammer_45`), Reaver Mk6 Revolver (`reaver_mk6_revolver`), Zetta Arms Viper-12 (`zetta_arms_viper_12`), Blackforge Splinter 9 (`blackforge_splinter_9`), Maverick Latch-5 (`maverick_latch_5`), RazorLine "Nixie" (`razorline_nixie`), Talon S10 Apex (`talon_s10_apex`), Vaelion Pulsebreaker (`vaelion_pulsebreaker`), Blackforge Trencher 12 (`blackforge_trencher_12`), HavokLine HydraX (`havokline_hydrax`), Ironbrand Riot 870 (`ironbrand_riot_870`), Talon Tactical Sentry (`talon_tactical_sentry`), Volkov Harrow-10 Drum (`volkov_harrow_10_drum`), Blackforge Splatterhawk (`blackforge_splatterhawk`), Blackforge Razorjaw (`blackforge_razorjaw`), SableCorp Veilshot 4 (`sablecorp_veilshot_4`), Talon S13 Recon (`talon_s13_recon`), Krontek Peacekeeper (`krontek_peacekeeper`), Ironbrand Watcher 17-S (`ironbrand_watcher_17s`), Blackforge Manhunter (`blackforge_manhunter`), SableCorp Veilpiercer (`sablecorp_veilpiercer`), Ironbrand Watcher 17 (`ironbrand_watcher_17`), Smoke Grenade (`smoke_grenade`), Nullburst Disruption Grenade (`nullburst_disruption_grenade`), Fragmentation Grenade (`fragmentation_grenade`), EMP Grenade (`emp_grenade`), Incendiary Grenade (`incendiary_grenade`), Riot Gas Grenade (`riot_gas_grenade`), Knockout Gas Grenade (`knockout_gas_grenade`), Breaching Charge (`breaching_charge`), Plastic Explosives, 1 Block (`plastic_explosives`), ArcShock™ Pulse Mine (`arcshock_pulse_mine`), Standard Wired Detonator (`standard_wired_detonator`), Remote Trigger Unit (`remote_trigger_unit`), OmniLink Detonator Chip (`omnilink_detonator_chip`), Timer Module (`timer_module`), Pressure Pad Trigger (`pressure_pad_trigger`), ArcLance Anti-Armor Rifle (`arclance_anti_armor_rifle`), Veilcore Breach Cannon (`veilcore_breach_cannon`), Riftpiercer Rocket Launcher (`riftpiercer_rocket_launcher`), Crownbreaker Recoil Cannon (`crownbreaker_recoil_cannon`), Tempest Shard Scattergun (`tempest_shard_scattergun`), Arc Disruptor Rifle (`arc_disruptor_rifle`), Razorline MG-7 (`razorline_mg7_lmg`), Vaultline “Torchwall” (`vaultline_torchwall_hmg`), Coreline M-32 Underbarrel Launcher (`coreline_m32_launcher`).

#### In the book, not on the sheet

| Book item | Book section | Cost | Rarity | Possible sheet counterpart (unconfirmed) |
|---|---|---|---|---|
| Axiom GP-7 Gauss Pistol | EXOTIC FIREARMS | 15,000 Cr | — |  |
| Axiom GR-12 Gauss Rifle | EXOTIC FIREARMS | 30,000 Cr | — |  |
| Coreline Zero-G Compact | EXOTIC FIREARMS | 24,000 Cr | — |  |
| Coreline ZR-9 Zero-G Rifle | EXOTIC FIREARMS | 46,000 Cr | — |  |
| Blackvault VX Flechette Launcher | EXOTIC FIREARMS | 19,000 Cr | — |  |
| Monofilament Garrote | EXOTIC MELEE | 9,500 Cr | — |  |
| Standard Rounds | CONVENTIONAL AMMUNITION | 100 Cr | Common |  |
| Vaultline Lance Charge | Knockout Gas Grenade › DEMOLITION CHARGES | 1,200 Cr | Restricted |  |
| Gauss Rounds | PLATFORM-SPECIFIC AMMUNITION | 500 Cr / 750 Cr | Restricted |  |
| Gyrojet Rounds | PLATFORM-SPECIFIC AMMUNITION | 500 Cr / 750 Cr | Restricted |  |
| Flechette Canister | PLATFORM-SPECIFIC AMMUNITION | 250 Cr | Restricted |  |
| Sedative Cartridges | PLATFORM-SPECIFIC AMMUNITION | 150 Cr / 300 Cr | Permit Required |  |
| Talon M12 “Jackal” | catalog table | — | — |  |
| Forged Combat Blade | catalog note | 800 Cr | Common |  |
| Standard P-CELL | item entry | 300 Cr | Permit Required |  |
| MG-7 Belted Rounds | item entry | 50 Cr | Restricted |  |
| Torchwall Heavy Belt | item entry | 75 Cr | Restricted |  |
| ArcLance Penetrator | item entry | 500 Cr | Restricted |  |
| Veilcore Plasma Charge | item entry | 900 Cr | Restricted |  |
| Riftpiercer Rocket | item entry | 2,500 Cr | Restricted |  |
| Crownbreaker Heavy Slug | item entry | 300 Cr | Restricted |  |
| Tempest Shard Canister | item entry | 450 Cr | Restricted |  |
| Arc Disruptor Charge | item entry | 750 Cr | Restricted |  |
| Flechette Canisters | item entry | 250 Cr | Restricted |  |
| Smoke Launcher Grenade | item entry | 200 Cr | Common |  |
| Flashbang Launcher Grenade | item entry | 250 Cr | Permit Required |  |
| Riot Gas Launcher Grenade | item entry | 350 Cr | Permit Required |  |
| Fragmentation Launcher Grenade | item entry | 400 Cr | Restricted |  |
| Incendiary Launcher Grenade | item entry | 500 Cr | Permit Required |  |
| EMP Launcher Grenade | item entry | 600 Cr | Restricted |  |
| Knockout Gas Launcher Grenade | item entry | 650 Cr | Restricted |  |
| Nullburst Disruption Launcher Grenade | item entry | 1,400 Cr | Restricted |  |
| Extended Magazine | item entry | 500 Cr | Common |  |

#### On the sheet, not in the book

| Sheet entry | Label | Cost | Rarity | Possible book counterpart (unconfirmed) |
|---|---|---|---|---|
| `weaponDataMap.throwing_star` | Throwing Star | 100 Cr | Common |  |
| `weaponDataMap.coreline_hush_tranq_rifle` | Coreline 'Hush' Tranq Rifle | 4,200 Cr | Permit Required |  |
| `weaponDataMap.vexmod_hush_tranq_pistol` | VexMod 'Hush' Tranq Handgun | 2,800 Cr | Permit Required |  |
| `explosivesDataMap.scatterfoam_deployment_puck` | Scatterfoam Deployment Puck | 300 Cr | Permit Required |  |

## Questions for the author or Kameron

1. Confirm the rarity changes are intended (23 weapons, mostly Restricted to Permit Required), and the two *trial* prices (Whisper Mk2 1,400 Cr, Paladin .50 Exec 7,500 Cr): is *trial* a playtest marker to carry onto the sheet?
2. Veilcore Breach Cannon: Physical damage with no P-CELL in the book, against Veil damage and a P-CELL on the sheet. Which is right?
3. The two Hush tranquilizer weapons have no stat row in Volume II. Are the sheet's values (1d4, 2,800 / 4,200 Cr) still current?
4. Throwing Star is on the sheet and not in the book. Keep or retire?
5. Should the Coreline M-32 move from `explosivesDataMap` to a Barrel/Muzzle weapon modification, with the eight launcher grenades as ammunition?
6. Ammunition is now priced per weapon class. Store four prices per ammo type, or one price per class looked up from the weapon's category?
7. Volume II still writes Pistol in 40 places; the sheet keeps Handgun. Flag to the author as before.

## Validation checklist

Use these as the pass conditions when the matching changes are built.

- [ ] Every `weaponDataMap` entry's cost and rarity match the chapter's catalog tables.
- [ ] Damage, damage type, traits, modes, MR, capacity, maximum range and Mod Slots match for every profiled weapon, including the heavy weapons table.
- [ ] `stepDownDie(4)` returns 3, and `stepDownDie(3)` returns 3.
- [ ] A weapon cannot attack two or more bands past its maximum.
- [ ] MG-7 BF totals 2d10 and FA 3d10 in a sandbox roll; Torchwall FA totals 3d10.
- [ ] Smartlink costs 1,500 Cr; Compensator refuses shotguns, heavy weapons and Loud weapons.
- [ ] Each `weaponModDataMap` entry has a rarity.
- [ ] `traitLabelMap` covers every trait in the Traits Appendix that a preset uses.
- [ ] Every changed entry's `source` names the Field Reference with a version `3.YYMMDD`.
