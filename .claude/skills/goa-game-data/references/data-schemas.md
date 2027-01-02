### `ancestryDataMap` — talent paths (Todo 101, 2026-12-26)

Each ancestry's 20 talents are five paths of four, Tier 1 to 4, each Tier 2–4 talent requiring the one before it. The entry's
`paths` list holds them in book order (the order of the Tier 1 list): `{ key, name_key: "ancestry_path_<race>_<key>-u",
talents: [ tier1, tier2, tier3, tier4 ] }`. Names: Volume I Revision 1.2 for Feran, Khadra, Kitsu and Veyra; ghostofarcadia.com
for Alteri, Draevi, Human and Lyranni (Alteri in title case, Kameron 2026-12-26). The Ancestry tab's Group by Path view reads
the same grouping from the markup (each talent row's `sheet-path-<N>` class, N the path's place in this list), so a talent
renamed, retired or added changes the list, the row class and the pill together; `test_ancestry_paths.js` holds them in
step. The Alteri Expression path's key stays a word inside a longer name (`ancestry_path_alteri_expression-u`): as plain text
in markup the word is one Roll20 rejects, so its heading has no English fallback.

### `ancestryDataMap` — attribute floors and ceilings

```javascript
stats: { siz: { base: 35 }, edu: { base: 40 }, ... }
```

**`base` IS the minimum**, and the value an empty score is filled with.
`applyRacialBaseStats` fills only an empty score; it never raises a stored one
(ruled 2026-12-15). No separate `min` field exists or is needed.

Core Rules minimums: SIZ 35 default, **Veyra 25**, **Khadra 45**; EDU 40 and
INT 40 for all.

**Ceilings are universal (ruled 2026-12-13):** `attributeCeilings` holds 80 at
creation and 90 by advancement, chosen by `char_creation_lock`, for every
ancestry and with none selected. The per-ancestry `stats[x].max` values are
gone; do not reintroduce them. The ceiling is compared with the natural score:
`ct_<stat>_bonus_total` is taken off first.

**Natural score and total (Todo 31, 2026-12-18).** Every Characteristic has `<stat>_base` (the
natural score the player edits, in steps of 5), `<stat>` (the total that rolls and that derived values read) and
`ct_<stat>_bonus_total` (the modifier). Total = natural + modifier. Only STR has a modifier source today
(arms and Muscle Enhancement). `recalcCyberwareBonuses` is the one place that sums the modifier per stat
(`mods`); it also seeds any unset natural score from the stored total. A stat with a modifier shows a read-only
total and, in edit mode, the Natural box in the same cell (`<stat>_augmented_css`). One handler covers all eight
stats. Adding a source for another stat is one line in `mods`.

Neither bound is clamped during play. `statLimitUpdates` follows the **skill
pattern**: an emptied field is restored to `base`, while a value below `base` or
above the ceiling is left alone and flagged red-on-white via
`attr_<stat>_below_min_css` / `attr_<stat>_over_max_css`. Flagging beats
clamping here because an illegal figure the player typed should be visible, not
silently rewritten. The flags are stored, so `refreshStatLimits` rewrites them
from `afterAllSets`.

Nothing clamps on sheet open either: a flagged value survives a reload in both
directions. Do not "restore" a clamp to make the code match older notes.

**Scores move in steps of 5 (2026-12-16).** `snapAttributeScore` rounds a score
the player types to the nearest `attributeStep`. Worker writes and scores already
stored are not touched.

**STR has a natural score and a total (2026-12-16).** `str_base` is the natural
score the player owns; `str` is the total, recalculated from it by cyberware. The
step, the minimum and the ceiling apply to the natural score. A cyberarm's STR
averages with the natural score even when that lowers it (ruled: a cheap arm is a
penalty), so a total off the step of 5 is correct. In edit mode the Natural box
takes the place of the total in the same cell. Never write a total back into
`str_base`. Extending this to the other Characteristics is Todo 31.

### `careerDataMap` — bundles and career type

```javascript
career_type: "core",              // "core" | "arcane" | "specialist"
skill_points_secondary: 20,       // the secondary-or-later skill bundle; 0 for specialist
```

Rules: a Core or Arcane career taken as a **secondary or later** career grants a
20-point skill bundle allocatable only to that career's Primary Skills and one
chosen Secondary Skill, no skill raised past 50%, and any unspent points convert
to Talent XP at 1:1 locked to that career's Talent Tree. Specialist careers get
no bundle. Primary careers have no conversion at all.

`skill_points_secondary` drives the per-row `secondary_career_bundle` CSS
controller: at `"0"` the Skill→XP input is replaced by the readonly `na-u`
placeholder, the same spacer the primary career row uses. The row update also
clears a stale `secondary_career_skill_to_xp`, because the Ledger sums it across
rows regardless of what is visible.

On a character stamped `career_bundle_rules` (new characters since 2026-12-26,
Todo 98; ruled by Kameron) both rules are mechanised by `recalcCareerBundles`:
the row grants only the room the career's four ticked Primary Skills and one
ticked Secondary have under 50%, counted once the picks are complete from each
Skill's value then and kept in the row's `secondary_career_bundle_snapshot` (a
new Secondary is counted from its value when chosen, a new career starts again);
the rest is written to Skill→XP, shown read-only and not taken off the skill pool again (`recalcSkillPointsRemaining` subtracts it only on an older character), with a locked XP Ledger row
(`skill_xp`, linked by `ledger_bundle_row`; since Todo 143 a player cannot pick that
choice, so these rows are its only new use); and the row's Career XP Total stops
at 0, so converted XP pays only for that career's talents. A Skill of the five
that goes from below 50% to above it shows in the Trained Skills strip's
Warnings row; the sheet cannot tell bundle points from Ledger points in the SP
box, so it warns rather than refuses. Lock Career Skills (Todo 144, every character):
a per-career box on the career's tab, ticked once the bundle is placed, freezes
the career's skill ticks and, on a stamped character, keeps the split as stored
and drops its warning. An older character keeps the hand-entered
box, no ceiling and an unclamped total (`Documentation/Migrations.md`).

Career cost (Volume I, Chapter 8; ruled by Kameron 2026-12-26, every character): the
buy-in is 20 XP for the first later Career, 30 for the next, then 10 more each
(`xp_spent_career_specialist`, counting only `careerDataMap` keys, so a group
header left on a row costs nothing). A player's pick whose added buy-in is more
than XP Pool Remaining is put back by the buy-in watcher; the reason is the help
bubble on the Career heading.

### DataMap Values That Reach the Player

A DataMap value is not automatically safe to display. Three distinct failure
modes, all found in `explosivesDataMap` on 2026-08-06:

- **Prose where a key belongs.** `immunity_notes` held English sentences concatenated straight into the Condition panel, so the section could not be translated. Five entries, five strings, now `-u` keys. `C2` asserts the value ends in `-u` and that the key exists.
- **A key rendered raw.** `condition_on_fail` / `condition_on_success` hold `conditionsDataMap` keys, printed verbatim — the player saw `Fail: disoriented`. They now resolve through `conditionsDataMap[key].name_key` via `grenadeConditionLabel()`, with the raw key as a visible fallback.
- **A key that does not exist.** Three of fifteen condition references named nothing: `immobilized` (meant `entangled`), `unconscious` (not a condition at all), and `magic_suppressed` (not a condition either — and `suppressed` is a *different mechanic*, Full Auto suppressive fire, so mapping them together would be a rules error). `C1` catches these.

**Declare unresolved values, do not silently tolerate them.** `C1_EXCEPTIONS` lists the two open cases with their rationale and **self-clears**: if an exception becomes a real condition, the check fails and tells you to remove it. Copy that pattern whenever a defect cannot be fixed without an author ruling — it keeps the gap visible and bounded instead of letting it multiply.

### `detonatorDataMap` on a charge row (Todo 8, 2026-12-29)
- A charge whose `explosivesDataMap` entry has `requires_detonator` (Breaching Charge, Plastic Explosives; the ArcShock Pulse Mine is triggered by a target entering Engaged range, so it has none) shows a Detonator group. The sheet lists no owned detonators, so the select offers all five. `applyGrenadePreset` writes `grenade_needs_detonator_mdr` and clears the detonator for a charge that needs none; `refreshGrenadeDetonator` writes the readout (range, `max_charges` or single use, cost and rarity, the `effect_summary_key` text), `grenade_detonator_multi_mdr` and the linked count held to 1 up to `max_charges`, and the Active line naming the detonator or warning. `grenadeDetonate`: no detonator or no charge left posts a notice and spends nothing; otherwise the charges fired (the linked count for a multi-charge detonator, at most the Qty) come off `grenade_qty_current_mdr`, a `single_use` detonator is cleared, and the damage is one roll plus `linked_bonus_damage` per extra block for a `linkable` charge, else one roll per charge
- A charge placed by hand (Todo 167): an entry whose `use_action` is `maneuver_place` (Breaching Charge, Plastic Explosives, ArcShock Pulse Mine) always gets Delivery `placed`, and a preset picked after one goes back to `throw`. A manual row picks Placed beside Throw and M-32; while it is Placed the row rolls Demolitions, is titled Charge (Placed) when unnamed, needs a detonator and gets the same Detonator group, and Detonate posts its own damage without a damage type. While `grenade_needs_detonator_mdr` is 1 the Val cell's roll is a placement check (`coc-1`, titled `Place: <title>`, no damage); the Pulse Mine needs none, so its Val keeps the attack card with damage. An empty Condition group is hidden

### `weaponSetupDataMap` and `weaponDataMap.setup` (Todo 7, 2026-12-29)
- `weaponDataMap.setup` names a rule (`bipod`, `brace`, `brace_flat`, `deploy`, `tripod`) or `"none"`. Each rule: `states` (the Setup buttons it offers), `unset_penalty_dice`, `partial_penalty_dice`, `unset_flat` (the Crownbreaker's −10%, not applied until Q42: it is an ordinary modifier, so it would go inside the ±20 pool), `blocks_fire` (Torchwall, Veilcore: the attack becomes a warning card), `braced` (the buttons read Unbraced and Braced), `manual` (offered in a manual row's Setup rule select). The row stores `setup_rule` and `setup_state` (unset, partial, set); `computeWeaponDice` adds `weaponSetupPenaltyDice`, `buildTagsStr` the `weaponSetupTag`. The preset writes the rule and unset; the on-open inits refresh the rule from the data; Clear Scene returns every state to unset; a Range change does not

### `vehicleImpactDataMap` (Todo 68, 2026-12-29)
- Volume II Chapter 15 Ramming and Crash Damage, read by the Ram and Crash buttons on every vehicle row (`rollVehicleImpact`). `ram.cases` (key, `name_key`, `self` and `target` dice, in the order the Ram card prints them; the card's rows are written in that order and `test_vehicle_impact.js` T2 holds them together), `ram.occupant_divisor` (2: enclosed occupants take half the damage rolled against their vehicle, before its DR, rounded down) and `ram.exposed_categories` (`vehiclesDataMap` categories whose riders take all of it: `arcbike`, Kameron 2026-12-29; a manual row's Kind select, `vehicle_category_manual`, stands in for the category, Ground when unset, and also sets the skill the row rolls through `vehicleKindSkill`, Todo 172). `crash.crash_die`, `crash.speed_mod` (by the `vehiclesDataMap` speed key) and `crash.tiers` (`min` of the modified roll, `vehicle` and `occupants` dice, `hp_ceiling` percent, `wrecked`, `fire`: none, roll with `fire_die` and `fire_on`, or auto). The worker picks the tier after the roll and gives the card its rows as computed values; the Ram card shows all three relative-size cases, because the Guide decides the size (Kameron 2026-12-29). The Crash uses the row's rated Speed (Kameron 2026-12-29), not the speed after Condition and System Damage, which the sheet does not track (item 74).

### `vehicleConditionDataMap` (Todo 74, 2026-12-30)
- Volume II Chapters 14 and 15. `condition.tiers` (read in order; the first whose `max_pct` the HP percent does not exceed: Wrecked at 0, Critical to 25, Heavily Damaged to 50, Operational; `name_key` the row's short label, `card_key` the full name, `penalty_dice` on every Drive or Pilot roll, `speed_drop` steps down `condition.speed_order`, never below Slow). A row with no maximum HP has no Condition. An `immobile` tier (Wrecked: Volume II, a Wreck cannot travel or be driven) shows Current Speed and the Speed column as Immobile and its penalty dice as a dash, and its Ram and Crash each post a refusal: a Wreck has already stopped, and the Crash from the hit that Wrecked a moving vehicle is rolled before its HP is set to 0 (Kameron 2026-12-30). `refreshVehicleCondition` writes the row's Condition, `vehicle_speed_current_mdr`, `vehicle_penalty_dice_mdr` and, on preset rows, the Speed column `vehicle_speed_shown_mdr` ("Slow (Fast)" when lowered; the column is 80px so both fit, Kameron 2026-12-30); it runs on an HP change, a manual Speed change, every preset apply (which no longer writes Operational itself) and on open. The dice are a readout, as on the weapon rows; the Ram card adds Condition and Unmaintained rows and the Crash uses the current Speed. `system_damage` is the 1d6 System Failure table: the System Damage card prints the result, and no lasting effect is tracked (Kameron 2026-12-30: card only). `upkeep.unmaintained_penalty_dice` (1) applies on the first Drive or Pilot roll each Scene when the row's Unmaintained box is ticked. Each row's typed `vehicle_upkeep` is summed by `recalcVehicleUpkeepTotal` into `lifestyle_vehicle_upkeep_total_mdr` and the Lifestyle Monthly Budget Total; preset rows get the book's figure once item 63 updates the catalog.

### `weaponDataMap` — damage, Impaling and revisions (Todo 56, 2027-01-01)
- `damage`, `num_dice`, `dice_size` and `damage_bonus` hold one base copy. The roll buttons multiply the number of dice and the fixed bonus by the mode (x2 Burst, x3 Full Auto), so a book table's final BF or FA total is never stored: the MG-7 is 1d10, not 2d10. The Damage Bonus is added once.
- `impaling` is on every weapon. An Impaling critical adds the base maximum once whatever the mode; a Non-Impaling one maximizes every copy. Picking a weapon sets the Impale box and `attack_mode_toggle` from it; the player may change the box. Shotguns, blunt and improvised weapons, rockets, plasma, fragments and the Hush pair do not impale (Q46 asks the author about the entries the book leaves open).
- `revisions` works as on gear, but a weapon row is not re-applied on open, since a fresh pick clears its mods, ammo and capacity. `weaponRevisionUpdates` writes only the fields a newer revision names, over a typed value (Kameron, 2027-01-01). **Revising a new field needs an entry in `weaponRevisionWriters` and `weaponRevisionFields`**; `test_weapon_damage.js` R3 fails without one. Write no apostrophe in a comment inside a DataMap: `difftest_modbuttons.js` reads it as an open string. Two revisions on the same day need different dates to both be logged, so add a letter to the second (`2027-01-01b`).
- `damage_versus: { damage, label_key }` (the Veilcore's 5d10 against stationary objects) and `card_note_key` (a rule the player needs at the roll) reach the chat card through `weaponCardExtra`, which writes whole roll template properties into one attr (`weapon_card_extra_mdr`, `weapon1_mdr_card_extra`) at the end of the preset rows' roll strings: the second damage uses the spells' `damage2` rows, now on the impale card too, and the note is the `weaponnote` row. Damage that depends on the target is an extra row, never a button (Kameron, 2027-01-01). Keep `{`, `}` and `|` out of the note's text.
- `mr: null` is a weapon with no Malfunction Range and shows "—"; `[0, 0]` is the book's 00.
- The advanced panel's Price (`weapon_price_mdr`, `weapon1_mdr_price`) is refreshed on every open; a manual row types its own. The Full Load box beside it is always worked out.

### `weaponDataMap` — AP fields

```javascript
ap: 3,                                                    // unconditional AP
traits: ["silent", "scoped", "ap_3"],                     // display only
```

Conditional AP declares the magnitude without claiming it unconditionally:

```javascript
ap: 0,
ap_conditional: { value: 2, condition_key: "armor_defeat" },
traits: ["tripod_required", "suppression", "armor_defeat"],
```

All four `ap_total` derivations read `entry.ap`. Zero `/^ap_` regex derivations
remain. `W6`/`W7`/`W8` enforce: an `ap_*` trait requires a matching `ap` field
and the two must agree; an `ap` field requires a trait to display it; a trait
not of the form `ap_<n>` must declare `ap_conditional` with `ap: 0`, and the
`condition_key` must be one of the weapon's traits, whatever the book calls it
(Armor Defeat, 2027-01-02).

### `ammoDataMap`

`ammoDataMap` was **entirely orphaned** until 2026-08-06 — the identifier appeared exactly once, its own declaration. Every ammo rule was hardcoded: the AP magnitude at ten sites, the die shift in a `reducingAmmo` array, the display name derived by stripping underscores from the key.

It is now wired through a single consumer, `ammoEffects(ammoType, ammoActive)`, returning `{ ap, dieShift, profile, extra, label, shortLabel, note }`. It returns zeroed effects for inactive ammo, `"standard"`, and unknown keys — **unknown must not throw**, since a stored value can outlive a map entry and every caller feeds either a dice expression or a display attr.

**Stored `ammo_type` values ARE `ammoDataMap` keys** as of 2026-08-06. They previously were not (`subsonic` vs `subsonic_rounds`), which made `ammoDataMap[stored]` undefined for four of six types. That fails **open**, not loud: an `ap_modifier` lookup returns 0 and looks correct, while subsonic would have silently lost its die step-down. `retiredAmmoKeyMap` + `reconcileAmmoTypes` repair stored rows; the map is append-only and permanent.

**`damage_die_shift` is constrained to `{0, -1}`.** `stepDownDie` applies exactly one step, so a `-2` would be silently under-applied. `difftest_ammo.js` rejects it as unrepresentable. The ladder (`DIE_STEPS`) is d12, d10, d8, d6, d4, d3 and stops at d3, as Volume II says (ruled 2026-12-21, Todo 48; it ended at d2 before); a die with nothing below it on the ladder stays as it is and never steps up. `test_die_step.js` guards it.

**Aim and range (ruled 2026-12-21, Todo 47 and 51).** Quick and Focused Aim do not stack, and Focused Aim cannot be used in Burst Fire or Full Auto: the aim attr holds `""`, `quick` or `focused`, and `effectiveAim(aim, mode)` reads an old stored `both` as Focused and Focused in BF or FA as no aim. A weapon may attack one Range Band past its maximum (one penalty die) but not two or more: `reachableBand(range, maxRange, barrel)` returns the farthest reachable band (a Slug Barrel's extension counts; no maximum, no limit). Both run inside `weaponTagInputs`, so every summary, dice and tag figure uses them; the buttons refuse what the weapon cannot do, and the summaries write the effective aim and band back. `test_weapon_aim.js` and `test_weapon_reach.js` guard them.

**Validate display strings before wiring them to output.** Two `name_key` values carried authoring annotations — `"AP Rounds (+AP2, −1 die)"` and `"Hollow Point (cond)"` — which would have rendered as `AP Rounds (+AP2, −1 die) · AP (2)`. Neither key was referenced from the HTML. A DataMap string being present does not mean it was written for the surface you are about to put it on.

#### Volume II ammunition (2027-01-02, Todo 56)

- `cost_full_load: { handgun, rifle, shotgun, smg }` is the price of one Full Load per class, and **a class it leaves out cannot load that ammunition**; there is no separate compatibility list. `weaponAmmoClass(entry)` maps a machine pistol to `smg`. `standard` is an entry too, for its price; it has no button, and `ammoEffects` returns nothing for it.
- A weapon that takes only its own ammunition, or a Standard P-CELL (300 Cr), has `full_load` in `weaponDataMap` and takes no special ammunition.
- `weaponAmmoFits(entry)` writes the list a weapon can load into `weapon_ammo_fits_mdr` / `weapon1_mdr_ammo_fits`. The buttons light from it (`[value~="ap_rounds"]`) and the click handler checks it, so a new rule about what fits goes there, not into CSS. A loaded type always unloads. Subsonic Rounds have `requires_mod: "suppressor"`: the weapon must be able to take one, though none need be fitted (the book gives no noise benefit without it).
- `extra_damage: { weapon_dice | roll, label_key }` is damage against one kind of target (Hollow Point, Shock, Breacher). `computeEffectiveDamage` writes it as whole roll template properties into `weapon_effective_ammo_card` / `weapon1_mdr_effective_ammo_card`, which ends all six weapon roll strings, and the cards print it as the Extra Dam row: added once after the mode, never raised by a critical (Volume II, Combining Offensive Talents).
- `damage_profile: "2d8"` (Breacher Slugs) replaces the dice and keeps the fixed modifier.
- Printed on the card but not applied: `damage_type_override` and `on_fumble` (Veil-Charged), `removes_trait` and `forces_single_target` (Breacher). Do not delete the fields; `difftest_ammo.js` holds them as GAPs.

### `weaponModDataMap` and `weaponFeedDataMap` (Volume II, 2027-01-02, Todo 56)

- `cost`, `rarity`, `slot`, and the limits `weaponPartFits(entry, part)` reads: `compatible_categories`, `compatible_subcategories`, `incompatible_traits`, `requires_mode` (one of these), `requires_mode_count`, `requires_max_range`, `requires_feed` (`weaponFeed`: mag, drum, belt, pcell, rounds). The weapon's own `mod_slots` always decide first. A manual row has no feed or range, so those limits do not apply to it. A new limit is a field and one line in `weaponPartFits`.
- **A barrel mod that stops helping is not a mode cap.** `effective_modes` lists where a Silencer, Suppressor, Compensator or Precision Choke works; BF and FA stay selectable and the Active line says "(no effect)" (`weaponBarrelIdle`; Subsonic Rounds keep a Suppressor working in BF). Only the Slug Barrel has `mode_restriction`.
- A Magnification Scope and the Scoped trait change the distance modifier (`weaponRangeMod`), not the dice, and count once together. Scoped is its own input in `weaponTagInputs`; it is no longer read as a Magnification Scope, so another optic does not hide it.
- **A trait that changes the roll needs its own flag attr**, as `trait_cq`, `trait_precision_burst` and `trait_unbalanced` have: an entry in `weaponPresetAttrDefaults` and `weaponTagInputs`, a hidden input on weapon1 and the preset row, a write in both pick handlers and both on-open inits (into `rows` too, so the same open computes the dice from it), and its name in every weapon fetch list. `test_tagfetch.js` finds a list that lacks it. The other traits are display only (Todo 201).
- A Slug Barrel's `damage_profile` beats the loaded ammunition's, and `computeEffectiveDamage` takes the barrel as its last argument: every caller passes it.
- `weaponFittedParts` links each stored value (`barrel` label, `optics`, `mod_internal`, `loadout`) to its entry. On open `removeUnfitParts` uses it to take off what no longer fits, with a Change Log line.
- The M-32 is the mod `coreline_m32`; a grenade row's M-32 button fires it, and nothing links the two.
- A mod's price, rarity and effect show in the help bubble on its button (Todo 200): the keys `name_key`, `mod_<key>_price-u` (`feed_<key>_price-u`) and `effect_summary_key`. The price line is a translation written from `cost` and `rarity`, so change it with them; `test_weapon_mods.js` U7 compares the two.

### Lifestyle DataMap Schemas

**`districtDataMap`** — one entry per district. Keys are snake_case district names.

```javascript
district_key: {
	label:    "district_key-u",           // display name translation key
	zone:     "zone_id",                  // zone group: "arcology" | "ashfall" | "bay" | "core" | "fringe" | "midline" | "periphery" | "prestige"
	tiers:    [0, 1, 2, 0, 0, 0],        // [squatter, low, middle, high, luxury, enclave] — 0=unavailable, 1=available, 2=restricted
	cost_mod: -15,                        // integer %; 0=Base, 25=+25%, -30=-30%
	dt_mod:   -5,                         // integer DT modifier
	note_key: "district_key_note-u",      // the District Quick Reference note: "Tiers: <available tiers>. <exceptions>"
	tier_rates: { high: { cost_mod: 20, dt_mod: 5 } },   // optional (Todo 99 (c)): a rent or Event modifier that replaces the district's for one Tier
	standings: { legacy_block: { label: "district_<key>_standing_legacy_block-u", cost_mod: 0 } },   // optional: a Standing the player picks, replacing it
	standing_default: "district_<key>_standing_default-u",   // with standings: the label of the printed rate, stored as "standard"
	outsider_lawless: true,               // optional (Todo 99 (d)): an outsider counts it as Lawless; a Ghost with it as Home District and the residence elsewhere sees the Lawless line
	source: { doc: "ghost_guide_to_new_arcadia-u", version: "1.261121", date: "2026-11-21", section: "district_quick_reference-u" },
},
```

`tiers` index map: `[0]`=squatter, `[1]`=low, `[2]`=middle, `[3]`=high, `[4]`=luxury, `[5]`=enclave. Value `2` = restricted (note shown, player can still select, GM adjudicates). `cost_mod` applies as `floor(base_cost × (1 + cost_mod / 100))`. Since 2026-12-25 (Todo 99 (a) and (b)) every entry cites the *Ghost Guide to New Arcadia*'s District Quick Reference v1.0 (`Source/GoA-New-Arcadia-District-Quick-Reference-v1.0.csv`, the controlling district data by the author's ruling of 2026-12-21) and its note is that location's row: `Tiers:` and the available tiers as printed, with their qualifiers, then the exceptions word for word. The exceptions are applied by hand (the author), except the split rents of item 99 (c), built 2026-12-27: `districtRates(district, tier, standing)` starts from `cost_mod` and `dt_mod`, then takes the Tier's `tier_rates` entry, then the picked Standing, each replacing (a named modifier never stacks, item 99 (d)); no District is 0 and 0. A split that follows the Tier has no control (Breakwater Reach High, Meridian Reach and Civic Crown Low; ruled by Kameron 2026-12-27); one that follows the character is a Standing list (Spirebelt Commons, The Stacks). Praxis Spire's contract subsidies print no number and stay in the note. Verdant Reach and Greenveil keep their printed rates: Kameron ruled 2026-12-27 that their outsider standing is for a Ghost with the district as Home District, not a resident. That Ghost sees a line under the Downtime Event total (`recalcLawlessNote`, `lifestyle_lawless_note_mdr`): Lawless (−10) for Downtime Events there and −10 more on the first Event roll (Kameron, 2026-12-27); the total is not changed, since the sheet rolls no Events. `test_district_rates.js`. The `tiers` array follows the same row: a tier it lists is `1`, one it qualifies in brackets is `2` (restricted; the note says how), one it leaves out is `0` (Kameron 2026-12-25, Todo 137). `test_district_notes.js` compares all 36 with the CSV.

**`lifestyleTierDataMap`** — one entry per tier. Keys: `high`, `low`, `luxury`, `middle`, `protected_enclave`, `squatter`, `streets`.

```javascript
tier_key: {
	label:       "lifestyle_tier_key-u",
	dt_modifier: 5,                       // base DT modifier for this tier
	slots: { apartment: 3, compound: 5, residence: 4, studio: null },  // null = size unavailable at this tier
	cost:  { apartment: 20000, compound: 50000, residence: 35000, studio: null },
	source: { doc: "lifestyles-u", version: "1.260416", date: "2026-04-16", section: "lifestyles-u" },
},
```

`null` in `slots` or `cost` means that size option does not exist at that tier (e.g. studio is `null` at High+). Sheet workers must guard against null combos and default size to `apartment` when tier changes to one with no studio.

**`lifestyleFeatureDataMap`** — covers both Features and Amenities. Keys are snake_case feature names.

```javascript
feature_key: {
	label:    "lifestyle_feature_key-u",
	desc_key: "lifestyle_feature_key_desc-u",
	type:     "feature",                  // "feature" | "amenity"
	slots:    1,                          // feature slot cost (2 for Medical Bay, Panic Room, Advanced Training)
	cost:     6000,                       // outright purchase cost in Cr
	upkeep:   0,                          // monthly upkeep in Cr; 0 = no upkeep
	source: { doc: "lifestyles-u", version: "1.260416", date: "2026-04-16", section: "lifestyles-u" },
},
```

`upkeep: 0` means no monthly cost — do not display an upkeep field for those entries. `creature_quarters` upkeep is stored as 275 (midpoint of 150–400 Cr range); the range is documented in `_desc-u`. `automated_kitchen` upkeep (400 Cr/mo) applies at Middle tier and below only; the waiver rule is in `_desc-u` — the DataMap always stores 400.

---

## The Money Ledger and Credits

`repeating_moneyledger` is the **sole record of credits**. There is no second
balance field and no reconciliation to perform — the free-form `cash`,
`spending_level` and `assets`-as-currency reading were **ruled retired** on
2026-08-18 on the ruling that the running total already reports available
credits.

**Status: SHIPPED 2026-12-09 with the Possessions restructure.** The markup no
longer carries `attr_spending_level` or `attr_cash`, and the keys `cash-u`,
`spendinglevel-u`, `cashandassets-u` (with its "Assests" typo) and
`gearandpossessions-u` are gone. `attr_assets` stays, now as a plain
description textarea in its own Assets section: it was never a currency field
after the ruling, and removing it would have discarded whatever players wrote.
The first two attrs remain in the Roll20 store for existing characters,
unread; a later export showing them is not a defect. A player can no longer
keep a second, hand-typed balance. `test_possessions.js` guards all of it.

### Choice semantics

`money_choice` values carry meanings the sheet does not enforce. They are
convention, and the convention matters because two queued features write rows:

| choice | meaning | side |
|---|---|---|
| `transfer_in` | money arriving free and clear — the 20,000 starting grant | credit |
| `debt` | money arriving that is **owed** — taking on a loan or a Debt tier. The Debt feature writes exactly one of these (the grant) and edits it in place | credit |
| `debt_repayment` | money leaving to pay down the Debt feature; the only choice that reduces its Outstanding figure | debit |
| `income` | earned money | credit |
| `sale` | proceeds of selling a possession | credit |
| `expense` | money leaving, including repaying a loan the sheet does not track; a Debt-feature repayment is tagged `debt_repayment` instead | debit |
| `purchase` | money leaving for an item | debit |
| `transfer_out` | money leaving free and clear | debit |

**Debt is the credit side, taking it on; repayment is a debit.** Ruled
2026-08-18 after an initial reading had it backwards. This means the balance is
**cash on hand, not net worth** — it reads the same whether the character owes
nothing or owes 30,000. The obligation is recorded on the **Debt feature** (Ledger
tab, built 2026-12-09), not in the ledger. Repaying the Debt feature is a
`debt_repayment` row (still a debit; the 2026-12-09 refinement of "an Expense").

### Consequences for queued features

- **Todo 14 (Debt, Core Rules Ch. 4 Step 11) — BUILT 2026-12-09.** The **tier
  lives as a field on the Debt feature** (Ledger tab: `debt_tier`, holder, why
  incurred, leverage, "settled another way"), and the credit grant (+5,000 /
  +15,000 / +30,000) is ONE `debt` ledger row whose id is stored in
  `debt_grant_row`; changing the tier edits that row in place, clearing it
  removes it. `debt_tier_applied` is the tier in force and is what the ledger
  row and the Blood Debt lock follow; `debt_tier` is what the select shows. The
  Granted / Repaid / Outstanding / Status readouts are derived by `recalcDebt`
  from the tier and the `debt_repayment` rows. Status is stateless: Paid when
  nothing is outstanding or "settled another way" is ticked. A grant row the
  player deletes is not resurrected on open. The tier freezes at the creation
  lock (refused by write-back, dimmed in CSS). Do not invent a separate credits
  field for it, and do not repurpose the freeform `debt` choice as the feature
  itself. The block is collapsible (`attr_debt_collapse`, the Lifestyle tab's `.sheet-lifestyle-collapsible` pattern) so a character with no Debt, or a paid one, can fold it away. The Lifestyle tab opens with Debt, then the Money Ledger it feeds, then Primary Residence (ruled 2026-12-09; both moved there from Ledger and Possessions).
- **Todo 15 (Blood Debt exclusion) — BUILT 2026-12-09, hard block, creation
  only.** A Debt tier in force locks the Blood Debt checkbox (`flaw_blood_debt_lockflag`,
  written by `recalcFlawSummary`); Blood Debt taken hides the tier select
  (`debt_blocked_css`) and `applyDebtTier` refuses the change as a backstop.
  After the creation lock neither applies, because a Flaw acquired in play is a
  consequence and not a selection.
- **XP→Attribute (Focused Training)** — the `xp_attribute` option in
  `repeating_ledger` totals into `xpledger_attribute_cost`, shown in the XP
  Point Tracker and taken from XP Pool Remaining (Todo 79, 2026-12-23). Volume
  II, Downtime: XP equal to the attribute's natural value buys +5 to it, within
  the Ancestry limits. The sheet records the XP only; the player raises the
  natural value (`<attr>_base`) and notes the attribute in the row's
  description. `test_focused_training_ledger.js`.
- **XP→Credits** — the `xp_credits` option in `repeating_ledger` totals into
  `xpledger_credits_cost` and, at 500 credits per XP (`XP_CREDITS_PER_XP`;
  rules line "Gain additional starting credits", ruled 2026-12-18), owns one
  `transfer_in` row in `repeating_moneyledger`, found by that row's
  `money_xp_source` (the XP Ledger row id). `syncXpCreditRows` runs at the end
  of the ledger handler: it adds the row, rewrites its credit, and removes it
  when the XP row is deleted, changed or emptied. Rows entered by hand have no
  source and are never touched; a hand edit to a generated row's credit is
  overwritten at the next sync. `adoptLegacyXpCreditRows` marks every
  `xp_credits` row present on first open `ledger_credit_legacy` (stamp
  `xp_credits_sync_stamp`) so old characters, who typed the credits in by hand,
  are not paid twice. It is creation-only (ruled 2026-12-18): once
  `char_creation_lock` is set the option is hidden on every row (CSS) and the
  ledger handler refuses and reverts a new pick; a row that is already
  `xp_credits` gets `ledger_credits_lock` = "1" (`syncLedgerCreditLocks`, on
  the lock event, the ledger handler and open), which freezes the row in CSS.
  Deleting it stays possible and removes its Money Ledger row.
- Nothing gates Credit against Debit per choice. Income filling Credit and
  Expense filling Debit is player discipline, not enforcement. Do not assume the
  pairing if anything downstream starts reading `money_choice`.

### Recalc behaviour

`recalcMoneyLedger` writes every row's `money_running_total` and the
sheet-level `money_balance`, and is registered on `change:` for credit and
debit, both reorder attrs, and `remove:`. It is **also called from
`afterAllSets`** as of 2026-08-18 — without that, a character whose rows had not
been edited since the handler shipped rendered blank Total cells. With `cash`
removed, the Total column is the only balance.

`money_balance` has no markup element. That is deliberate for now: the last
row's running total is the balance, and a summary readout is planned for the
Ledger tab when the section relocates. The attr is available for a Lifestyle
affordability readout without further work.

Row order comes from `getSectionIDsOrdered`, which honours
`_reporder_repeating_moneyledger` and appends any unlisted IDs. Verified against
a rendered screenshot 2026-08-18: iteration order matches screen order, and the
bottom row's total equals `money_balance`.

---

## The Three Tiers of Item Entry

Ruled 2026-08-18. The boundary between Gear and Possessions is decidable, and
stating it is most of what stops it feeling arbitrary:

1. **Preset** — the item is in a DataMap. Use the `…gear` table in the matching
   Gear section.
2. **Manual** — the category exists but the item does not. Use the `…manual`
   table in that same Gear section.
3. **Possessions** — no category fits at all. Use the Possessions tab.

A strange piece of surveillance kit is tier 2 (`surveillancemanual`). A family
heirloom is tier 3.

The Possessions tab carries **two row shapes mirroring Gear's two shapes**:
"Items" is the escape hatch for the plain 5-column gear row, and "Items
w/Applications" is the escape hatch for the use-tracking shape that Medtech,
Strain Compounds and Pharmaceuticals use. That is consistent design, not a
redundant tracking idiom.

The two free-form textareas (`gear_and_posessions`, `gear_and_posessions1`)
exist for **roleplay description** — flavor text and detail that will not fit a
table row. Items covers the mechanical case. Recorded because two
identically-styled adjacent textareas with near-identical attr names otherwise
read as an accident.

**Do not correct the `posessions` misspelling.** It is baked into the attr name;
renaming discards whatever players have written unless a migration ships with
it. The `-u` keys can be spelled correctly regardless — only the attrs are
stuck.

**Do not correct the other deliberate spellings either** (see *Roll20 Security
Filtering*). `be_havioral_read` is the Pathfinder talent key, and its tracker
class is `.sheet-pathfinder-be-havioral-read`. The word `behavioral` trips
Roll20's CSS filter, so the key stays misspelled and the tree file's
`behavioral_read` is mapped onto it. Every `th-is` class (Human, Icon and
others) and `win_dow` (Marksman's `.sheet-marksman-ghost-win_dow`) are the
same defence. **Before renaming or "fixing" any odd spelling, find out why it
is spelled that way** (`git log -S`, `validate_presets.py` R3, this file). A
misspelling that survives several careers is more likely protecting something
than overlooked.

---

## Game System Reference

### Core Mechanic
Percentile (d100) skill rolls. Success = roll ≤ skill value.
- **Critical**: roll of 01 (always)
- **Extreme**: roll ≤ skill / 5
- **Hard**: roll ≤ skill / 2
- **Success**: roll ≤ skill
- **Fail**: roll > skill
- **Fumble**: roll of 100 (rating ≥ 50) or roll of 96–100 (rating < 50). The rating is the skill's own value (Bs + SP), not the target after modifiers (Volume I, Core Rules; ruled 2026-12-21, Todo 44): every card for the four Fumble templates passes `{{rating=[[...]]}}` and the templates test it, so a card without it shows neither Fumble nor Fail. `test_fumble_rating.js` guards it

### Roll modifiers (ruled 2026-12-21, Todo 45 and 46)
- The ordinary modifier (the ±10 / ±20 buttons, `dice_modifier_manual`) is held to ±20; the exceptional penalties are then added in full: Majorly Wounded −10, Bloodied −10 (HP **below** half maximum) and Tired −10 (Strain **below** half maximum). The final value (`dice_modifier_checkbox`) is never worse than −30. `finalDiceModifier` does it for PCs and NPC rows; Veil Corruption is not tracked. Exactly half is not Bloodied or Tired
- Weapon gear (ruled by Kameron 2026-12-24, Todo 102; Volume I, Chapter 9, 9.3 *One Pool, One Total*): aim, range and Smartlink (`computeWeaponHit`, stored as the computed hit) are ordinary modifiers and go inside the ±20 with the buttons. `recalcDiceModifier` also writes each weapon's capped hit (`weapon1_mdr_capped_hit`, and `weapon_capped_hit_mdr` on every row of `WEAPON_HIT_SECTIONS`, `repeating_weaponsmdr` and `repeating_weaponmanual`): the weapon's whole modifier less `dice_modifier_checkbox`. The six attack buttons add `@{dice_modifier_checkbox}` plus the capped hit, the card's Modifier line included. A weapon with no gear modifier has a capped hit of exactly 0, the hidden input's default. Every writer of a computed hit calls `recalcDiceModifier` in its `setAttrs` callback, `afterAllSets` calls it on open, and the preset blank resets both hits to 0. The firing-mode attr stays in the rolls at 0, outside the pool (Todo 110). The row's Net Roll readout still shows the gear before the cap (Todo 128). `test_weapon_modifier_pool.js`
- A negative effective rating reads 00% (Volume I Revision 1.2, 9.2; Todo 147, 2026-12-29): every success, Hard and Extreme target is `{0, rating + modifier}kh1` (and its half and fifth), the Luck roll too, the initiative scripts floor the effective DEX at 0, and the Med-Tech roll value at 0. A natural 01 stays a Critical because the templates test `rollTotal() roll1 1` before comparing with the target, and the Fumble range comes from `{{rating}}`, the raw value. `test_negative_rating.js`
- Speed Rating takes the condition penalties (author, Q36, 2026-12-22, Todo 52) and the author settled the formula on 2026-12-26 (Q37): −10 per condition, at most −30, off DEX + Athletics%, explicit Speed Rating modifiers afterwards (the sheet has none), the result held to 0–14, ordinary roll modifiers not applied. `speedRating` is the one formula, used by `recalcMov` (the character, the only writer of `mov`) and `recalcMinionMov` (minion rows); the skill total worker no longer writes `mov`. Both refresh on open (Todo 150, `test_speed_rating.js`)

### Bonus/Penalty Dice
Roll 2d10, keep the tens die that is most favorable (bonus) or least favorable (penalty).

### Key Attributes
`STR, DEX, INT, CON, APP, POW, SIZ, EDU` — each 3–18 × 5 = 15–90 range.

### Derived Stats
- Major Wounds (Todo 70, 2026-12-30; Volume II §18.7 and §18.8): one row of `repeating_majorwounds` per wound, on the Tracker tab. The player enters the Severity Roll (`mw_roll`, blank for a wound that needed none, which counts as Minor), the Location and Physical or Veil; `majorWoundDataMap` gives the Severity band (01–50 Minor, 51–65 Moderate, 66–75 Serious, 76–95 Severe, 96–99 Catastrophic, 100+ Total Destruction), the recovery tracks for it, and at Catastrophic or Total Destruction the Location's Crippled condition with its effects. Crippled conditions reach the rolls they penalise as a card row (Todo 184, 2027-01-01): `majorWoundDataMap.crippled_rolls` names the roll groups (`physical`: the Combat skills, Dodge, Athletics, Coordination, Swim, Perform (Dance), STR, DEX, CON; `hands`: the weapon skills and Arcanotech, Coordination, Cybernetics, Electronics, First Aid, Mechanics, Medicine, Security; `ranged`, `perception`, `athletics`, `two_handed`), which Locations add a die to which groups (`dice`: Head `all`, Chest and Abdomen `physical`, Dominant Arm `hands`), the groups a Head wound's Eye box adds a second to (`eye`), the notes (`notes`: Leg on Athletics, either arm on the two-handed skills: Archery, Rifle, Shotgun, SMG, Heavy Weapons; Archery by Kameron's ruling of 2027-01-01, Q45) and the movement warnings (`move`: Leg, Chest, Abdomen). `recalcCrippledRolls`, from `recalcMajorWounds`, writes `<key>_crippled_roll` for every key a group names and `crippled_roll_general` for every other roll, each the whole `{{crippled=+N Penalty Die (Head; Head, eye); notes}}` or "" (the sources separated by semicolons), and `crippled_move` and `crippled_move_note`, which turn the Move rate red and list the limits in its bubble; a row counts when its Severity (the roll less Protective Cyberware) is Catastrophic or worse and it has a Location. The player rolls the dice with Bonus/Penalty. A weapon or grenade row rolls `@{weapon1_crippled_ref}`, `@{weapon_crippled_ref}` or `@{grenade_crippled_ref}`, a reference to its skill's attr written from its skill pick (`crippledRefFor`, `syncCrippledRefs` on open). `recalcMajorWounds` writes the readouts, the Active Major Wounds count (`major_wounds_active`, the number of rows, read-only) and Majorly Wounded (`major_wounds_checkbox`, on while any row exists, one −10 however many), silently, and reruns the dice modifier and Speed Rating when Majorly Wounded changes. A row's B box (`mw_bioknit`) holds a BioKnit patch's bonus die for the next recovery roll; while ticked the Recovery text starts "+1 Bonus Die (BioKnit) —", and the player clears it. The Major Wounds button adds a blank row; a row's Healed button removes it. `migrateMajorWoundRecords` turned an older typed count into that many blank rows.
- Armor Soak (Todo 50, 2026-12-22; Volume II Chapter 11, E1): a character wears one Underlayer and one Outerlayer, or one Full Body piece. `armorLayerTotals` counts the better of the best Full Body alone or the best Underlayer plus the best Outerlayer (Physical, then Veil Soak), read from each equipped piece's Layer cell; a manual piece whose layer it cannot read counts in full, and the totals row's note says "Layers limited" when an equipped piece is left out. `test_armor_layers.js`.
- Armor data (Todo 57, 2026-12-30; Volume II Chapter 11, Armor Catalog): `armorDataMap` holds Physical and Veil Soak, layer (Underlayer, Outerlayer, Full Body; the book has no Light / Medium / Heavy, so the Category column became Price), cost, rarity and `traits` in the book's order (`concealed`, `veil_shielded`, `modular_1`, `modular_2`, `encumbering`, `stealth_penalty_10`, `stealth_penalty_20`, `adaptive_camo`, `powered`, `sealed`), labels `armor_trait_<trait>-u`. A powered suit also has `unpowered: { physical, veil }`; the row shows the powered Soak and `armorTraitText` writes "Powered (Unpowered 4/1)" (ruled by Kameron 2026-12-30). Traits are display only (applying them is Todo 185, a Powered toggle Todo 186). The second Soak column's label reads Veil; its attrs keep the `arcane` name.
- Gear rules updates (ruled by Kameron 2026-12-30, Todo 57, for every Volume II gear item: 56, 57, 62, 63, 67, 72, 73, 78): `initGearPresets` re-applies every row's preset on open, so a changed entry reaches its owners; no credits move. A changed entry carries `revisions: [ { date, from: { field: old value } } ]`, oldest first; a dropped one stays as it was with `retired: true` and `revisions: [ { date, retired: true } ]`, disabled in its picker after `select_sep_retired_gear-u`. Each row stores the newest date it was told about in `<section>_rev` (`applyGearPreset` writes it, so a fresh pick logs nothing), and `gearRevisionLogRows` logs one Gear row per newer revision on open (Updated, each field old to new, or Retired). Fields are named by `gearRevisionField`: the section's `revisionFields`, else `cost` and `rarity`. An item the rules moved to another section (ShockBright to Pharmaceuticals, the BioKnit Recovery Patch to Medtech; ruled by Kameron 2026-12-31) is retired with `moved_to: { section, key }`: `moveGearRow` rebuilds each owned repeating row in the target section with the fields both sections list in `carry` (Qty, Equipped) and logs one Moved line, with an Updated line for any revision of the new entry. Two whole sections merged into others on 2027-01-01 (Todo 57, Kameron): Disguise & Identity Gear into Security & Infiltration (`bypass` attrs; its Disguise Kit into the new Professional & Technical Tools, `tools`), and Communications & Signal into Communications, Surveillance & Sensors (`surveillance` attrs). Their DataMaps hold only `moved_to` entries, their fieldsets stay as hidden inputs in `.sheet-merged-gear-sections`, and `migrateMergedManualRows` moves the typed rows (`MERGED_GEAR_SECTIONS`). The same day the older tool kits moved from General Utility Gear to Professional & Technical Tools, where the Cybernetic Install Kit became the book's Cyberware Installation Kit (no bonus, Kameron), and the Tactical Optics Visor to Communications; General Utility Gear holds the P-CELLs and the Smartlink HUD Visor. `!migrationreport` lists unlogged rows, unmoved rows and rows holding a retired item. A preset Volume II does not print is not retired (ruled by Kameron 2027-01-01, Todo 57): it carries `legacy: true`, keeps its data and stays pickable in its own group after the `select_sep_legacy_gear-u` separator ("Not in Volume II"), between the book's items and the retired ones, until the author answers Q33 (Todo 83); a legacy item is never logged. An effect the rules changed is named by `effect_short_key` in `from`, whose old summary stays in `translation.json` as `<item>_short_before-u`. No GM preview script. The Cybertech tab follows the same rules (Todo 62, ruled by Kameron 2026-12-31): the nine cyberware maps carry `revisions`, `retired` and `moved_to`, each apply function stores `gearRevisionLatest` in the row's or slot's `*_rev` (`cos_rev`, `neu_rev`, `int_rev`, `limb_rev`, `limb_mod<n>_rev`, `cyberoptics_rev`, `cyberoptics_mod<n>_rev`, `cyberaudio_rev`, `cyberaudio_mod<n>_rev`), and the six init functions log the newer revisions under Cyberware (`gearRevisionLogRows(section, entry, rev, "cyberware")`; `gearRevisionField` also labels `vitality`, `capacity`, `capacity_req`, `neuralware_slots` and `hp_bonus`, and prints a cyberware price as its text). `moveCyberRow` moves a row between the two sections in `cyberMoveSections` (Neuralware, Internal: Kinetic Reflex Suite and Voice Modulator), logging Moved and the new entry's revisions; no field is carried, as neither row has one beyond the preset. A CortexNode carries `omnideck: { stability, programs, mods }` for item 73. Cyberware prices stay text ("2,500 Cr").
- Medical and drug data (Todo 57, 2026-12-31; Volume II Chapter 11): StimPax `heal_roll` 1d4+2 and 1d4+4; NanoClot needs no roll; Strain compounds carry `dose_count` (CryoChill IV 2) and `strain_restore`, a dice expression the Use button rolls, or "all" (CryoChill IV), which takes the no-roll card with a note, since `[[all]]` posts nothing (2026-12-31), shown in the Doses column (the attr is still `strain_daily_mdr`); `daily_limit` is gone, since the book has one shared limit of three doses between Full Rests and one per Scene (counting it is Todo 69). New Medtech presets: Combat Medkit Resupply (restores the kit's three Uses) and the Lifeline VitalBand (Common until the author answers Q44).
- Gear Use (Todo 69, ruled by Kameron 2026-12-31; Volume II §18.2 to §18.4, §18.6): the Med-Tech gear and Strain Compound Use buttons are action buttons. Every Use spends the item, self or Other: Uses count up and the last loses one Qty; a single-use item loses one Qty; `uses: null` spends nothing; Qty 0 refuses. On yourself: a Strain compound restores its Strain ("all" restores all missing), adds `dose_count` to `strain_dose_count` and sets `strain_dose_scene`; past three doses or a second this Scene the card rolls the Overdose CON check (with the dice modifier) and applies it: Success full, Failure half rounded down (minimum 1) and the rest as HP damage, Fumble none and all as damage, bypassing Soak. A StimPax (`heal_roll`) heals up to maximum and fills one Healing Saturation pip (`health_meter_1` to `_3`); `stimpax_scene` or a full track blocks the HP; `extra_benefit` asks Remove Stunned or Restore 1 Strain (only at 0). A `field_treatment` kit (Combat Medkit, Field Surgery Kit) on yourself heals 1d8 plus 0, 2, 4 or 6 by the Medicine roll's level, once per Scene (`field_treatment_scene`), a Fumble costs 1 HP. Clear Scene clears the three flags; Full Rest also clears the pips and the count. The Strain Doses pips (`strain_meter_1` to `_3`) show the count up to three and `strain_dose_over` the rest as "+N"; the worker writes them silently and a pip the player changes resets the count. The status slots' one other writer is `clearStatusCondition`. Each card that spends shows Uses ("1 of 3 used", all used at the last) on a kit with several and Qty ("2 → 1" when it falls), as plain properties `gearuses` and `gearqty` in both `coc-dice-roll` and `coc-1` (`gearSpendRows`). A `major_wound_bonus` item (the BioKnit Recovery Patch) on yourself marks one Major Wound row (`mw_bioknit`) with a bonus die on its next recovery roll: the only unmarked row directly, one of several by a roll query of Location and Severity; with no unmarked row it spends nothing; on Other it only spends.
- Cybertech Effect cell (Todo 191, ruled by Kameron 2027-01-01): every cyberware row and mod row shows one Effect cell, `cwEffectPreview(data)`: the entry's `stat_bonus_key` text, or its `effect_short_key` summary when it has none, with `effect_key`'s full rules in the cell's bubble. No `*_stat_bonus_mdr` attr is written. Every entry needs one of the two (the Cosmeticware items got summaries 2027-01-01). On an item row the cell sits beside Prerequisites (Neuralware, Internal) or on its own detail line labelled Effect; on a mod row it is the mod row's Effect column, and an optics mod's `requirements_key` is a "Requirements: …" line under the rules in its bubble (Todo 192); no mod row has a detail line.
- Gear Effect cell (Todo 193, ruled by Kameron 2027-01-01): the 15 Gear tab sections with an Effect cell show the entry's `effect_short_key` summary in the cell and `effect_key`'s full text in its bubble, through `gearEffectPreview(entry)` (`<section>_effect_preview` for the shared `gearEffectFields`; `medtech_`, `pharma_` and `strain_effect_preview_mdr`). Every entry has one (120 written 2027-01-01, shorter than the full text; `measure_effect_summaries.js` checks they fit). The Vehicle Mods still show the full text in both, until item 63 brings Volume II's mods.
- Cyberware prerequisites (Todo 189, ruled by Kameron 2026-12-31 and 2027-01-01; Volume II Chapter 12): a Neuralware or Internal entry whose prerequisites must be installed for it to work carries `prerequisites` (names in `cyberPrereqDataMap`: `neural_link`, `chip_socket`, `bio_monitor`, `auto_injector_rig`, each with its section, the preset keys that count and the label) beside its `prerequisites_key` text; 26 entries do. Installed means a row of that section with one of the keys picked; a typed manual row does not count. `recalcCyberPrereqs` writes each row's `<prefix>prereq_missing` and `<prefix>prereq_missing_mdr` ("Missing: Chip Socket"), on a preset change or removal in either section and on open. The installation-only prerequisites (Dermal Plating Level 2 on Level 1, which it replaces; Titanium Bone Lacing; Arc-Metal Bone Lacing) have no list and stay text. Operational Requirements (a SATA CyberEye, a compatible vehicle) leave an implant working and are not checked. The only automatic effect a missing prerequisite stops is the Skill Rig's (item 67).
- Neural Imprint chips (Todo 67, ruled by Kameron 2026-12-31; Volume II Chapter 13): an `entertainmentDataMap` entry with `chip` ("skill", "combat" or "lang") has a Use button on its row and `skill_rig_level` (the Skill Rig level it needs: the row warns and a Use is refused below it, Kameron 2026-12-31), `skill_bonus_pct` (a SkillChip's or the Combat Sim Chip's bonus) or `lang_rating` (25 or 50, named on the card). A Use spends one of the 3 uses (the gear Use spend), switches the chip on for the Scene (`<row>_chip_on`) and posts a card; it is refused, spending nothing, when the chip is already on, none is left, no Skill is picked, the working Skill Rig is below the chip's Level, or the active chips reach the lower of the Skill Rig's limit (one, two at Level 2) and the Chip Socket's Level (1 to 3). `recalcCtVitalityTotal` writes from the Neuralware rows `skill_rig_installed` (the Rig fitted), `skill_rig_level` (the Rig that works: it needs a Neural Link and a Chip Socket, its prerequisites) and `chip_socket_level`. One chip cannot be ended alone: the book changes chips in Downtime. `recalcChipBonuses` writes `chip_skill_bonuses` ("skill:20|skill:10", the best active chip per Skill: chips do not stack), and `calculateAndUpdateSkillValues` adds `min(total + bonus, 60) - total` (never negative) to the Skill's value after the points cut, so Skill Points and the caps ignore it, and sets `<skill>_chip` for the Skills tab ring. Clear Scene, Clear Session and Full Rest end every chip (`endChips`); a new item the player picks on the row ends its chip.
- Protective Cyberware and implant Soak (Todo 188, ruled by Kameron 2027-01-01; Volume II Chapter 12): an `internalCyberDataMap` entry carries `protective: true` (the three Bone Lacings and two Dermal Platings) and `soak_physical` (Dermal Plating 1 and 2). `recalcCyberwareBonuses` writes the best installed implant's Soak (`ct_soak_physical_total`, a higher level replacing a lower, so Level 1 and Level 2 give 2) and its name (`ct_soak_physical_from`), and `ct_protective` ("1" while any Protective Cyberware is installed), then `recalcArmorTotals`, which adds the Soak to `armor_total_physical` beside worn armor and Khadra's +1 and names the parts in the Armor Totals bubble (`armor_total_physical_parts`), since some attacks count worn Soak only. A Major Wound row's P box (`mw_protected`) takes 10 off a Physical wound's Severity Roll (`mwEffectiveRoll`), not a Veil one's; a wound from the Major Wounds button starts ticked while `ct_protective` is "1", a +Add row is decided at its first edit, whatever the field, or when a roll is found (`mw_protected_set`), and a player's later tick stands. An existing wound's box does not follow the implant: it records the protection the wound was taken with. An entry with `replaces: { group, tier }` (Bone Lacing 1 to 3, Dermal Plating 1 and 2; Todo 197, ruled by Kameron 2027-01-01) is replaced by a higher tier of its group: `cyberReplacedBy` picks the best row, only its HP, Unarmed and Soak count, and `recalcCyberPrereqs` turns every other row's Prerequisites cell red with "Replaced by …" and a note in its bubble. Rows from before the box were kept unticked by `migrateMajorWoundProtection`.
- Max HP (`pulphp_max`) = (CON + SIZ) / 5 rounded up (ruled 2026-12-16), + 2 per career copy of Trail Hardened, + `ct_hp_bonus_total`. Perks add nothing. Major Wound threshold = half Max HP, rounded up.
- Max Strain (`strain_max`) = (POW + CON) / 5 rounded up (ruled 2026-12-16), + each career's `<career>_strain_buffer`
- Luck (`luck`) is entered by the player; the worker writes it only for Session Luck Recovery (Volume I §9.7, Todo 77, 2026-12-30): the Session Luck button (`act_session-luck`), locked by `session_luck_lock` until Clear Session writes 0, rolls d100 against Luck once and on a higher roll adds 1d10 up to 95, never lowering a Luck above 95, then relocks. Fortune Favors the Bold (+5 on an accepted natural 01 of a Skill check) has no button; the Critical branch of `coc-1`, `coc-vehicleattack` and both attack cards prints a Fortune row unless the roll sends `{{nofortune=1}}`, which the nine Attribute checks, the Death Save and the minion rolls do
- Movement (`mov`), the Speed Rating = (DEX + `athletics_skill_mdr` + the condition penalty (Majorly Wounded, Bloodied and Tired, −10 each, at most −30)) / 10 rounded down, held to 0–14 (`speedRating`; author, Q36 and Q37; Todo 150)
- Arcane Capacity (AC) = Vitality = POW − Cyberware Load, for Awakened characters only (Mundane get 0). Computed in `registerStatHandler` as `update.ac = ((iawakened === 1) ? ivit : 0)`. `attr_vitality` is written by `recalcCtVitalityTotal` as `Math.max(0, ipow - total)`; both `vitality` and `awakened` are in the handler's watched array, so installing cyberware retriggers the AC write. `attr_ac` is `readonly` because it is computed. Ghost Guide to the Arcane p.37.
- Cyber Rejection (an optional playtest Flaw, Volume I Perks and Flaws; Todo 30, 2026-12-23): while `flaw_cyber_rejection` is ticked, `recalcCtVitalityTotal` adds 1 Load per installed implant whose Vitality Cost is above 0 (a row of `repeating_ct`, `repeating_neuralware`, `repeating_internal` or `repeating_cyberlimbs`, or the eye or ear item). Mods carry no Vitality and never count; zero-cost items are unaffected; there is no surgery roll. The surcharge is inside `ct_vitality_total` (Vitality Used). `test_cyber_rejection.js`.
- Load above natural POW (Volume II, Chapter 12: an implant may not raise Load above natural POW; repair, removal and an equal or lower replacement stay allowed; Todo 112, ruled 2026-12-24): a warning only, nothing is refused. `recalcCtVitalityTotal` writes `ct_vitality_over` ("1" while `ct_vitality_total` is above natural POW, `pow_base` or the total less `ct_pow_bonus_total`), which turns Vitality Used light red. The same warning, no refusal, marks Neuralware above 5 slots (`ct_neuralware_slots_over`; a preset row counts its own slots, the Neural Link 0) and an item's Capacity Used above its chassis Capacity (`<stem>_capacity_over`, written by `recalcModCapacityUsed`) (Todo 62). Spells over Arcane Capacity already warn the same way (Prep Spell Cost, `spellcost_overflow`); nothing unprepares spells when Capacity falls. `test_cyber_load_warning.js`.

**There is no Sanity system.** Zero occurrences of `sanity` in any of the three files. An earlier version of this file listed `Sanity (MP) = POW × 5`, inherited from the Call of Cthulhu base sheet; it was never true of GoA.

### Mundane bonus trained Skill (Todo 76, built 2026-12-22)
A Mundane character trains one more Skill (Volume I, Chapter 4, Step 3): not a Magic Skill (`group` "magic") and not Forbidden Lore; Language (Own) is left out because it is already trained. No points. It uses the skill pick pattern (a category select, `mundane_bonus_cat`, with Combat added to `SKILL_PICK_CATEGORIES`, and one skill select per category, `mundane_bonus_<category>`; Kameron rejected a single 90-skill dropdown on 2026-12-22), on the Ledger tab under the Character Creation Lock, hidden by `awakened_css`, with a third copy of the Trained Skills strip (Trained Skills and Already trained) below the dropdowns, asked for by Kameron 2026-12-22. The resolved pick is the hidden `mundane_bonus_skill`, a grant source in `grantedSkillAttrs`, so the T box mirror and the duplicates summary read it. `syncMundaneBonus` empties it for an Awakened character or an ineligible skill, copies it to `mundane_bonus_fixed_skill` when the lock is set (later edits are put back; a character locked before the feature may pick once), and writes `mundane_bonus_lockflag`, a `.sheet-pick-lock`, so the skill pick lock rule disables the selects. `test_mundane_bonus.js` checks it.

### Step 7 skill point pools (Todo 40, built 2026-12-24)
Volume I, Chapter 4, Step 7; ruled by Kameron 2026-12-21 and 2026-12-24. The Career and Background pool (`primary_career_skill_points`, (EDU x 3) + 80, labelled "Career and Background Pool") pays only skills the Background or primary Career trains (a `bg_<skill>_mdr_checkbox` or `cs_<career>_<skill>_mdr_checkbox` tick; an Other slot or custom row with its T box ticked counts); the Personal pool (`personal_skill_points`, INT x 2) pays any skill but an untrained Magic Skill; the Ledger's XP -> Skill Points and the other later sources pay only trained skills. Nothing pays Forbidden Lore before the lock, on every character (`capSkill` refuses it). The player puts points on skills, not pools: `skillPoolLevel` grades each skill (0 none, 1 Personal only, 2 trained, 3 trained by the Career or Background; Language (Own) is trained by the rules) and `allocateSkillPools` pays the most restricted pool first, which leaves nothing unpaid that another split could pay. The split applies only to a character stamped `skill_pool_split` "1" (written by `initNewCharacterSkills`) and only before the lock. `recalcSkillPointsRemaining` (the Skill Points Remaining watcher, whose single figure keeps its old formula) writes `skill_pool_<cb|personal|ledger>_remain` with an overflow flag each (red while not 0) and shows their line through `skill_pool_split_show` (on the Ledger, and again above the skill columns on the Skills tab under the same attr names, Todo 131; validate_presets.py's D2 lists the three Remaining fields as display mirrors); `capSkill` refuses an untrained Magic Skill on a split character; when a skill loses the training a pool needed, only what no pool can now pay is refunded from its SP and logged (Change Log area Skill), against `skill_pool_levels` (a JSON map of the levels it saw last); and a player's lock tick is unticked while any pool is not 0, unspent or overspent. On a character stamped `foundational_xp_rules` the lock also waits for XP Pool Remaining to read 0 (Volume I, Step 9: Foundational XP must be spent during creation; ruled by Kameron 2026-12-25, Todo 133), and `recalcXpPool` turns that field red (`xp_remaining_over`) before the lock while it is not 0. Such a character has no career Spell XP, so the Spells tab hides Primary Career XP (Todo 134) and the Career tab its Total Spell XP column (Todo 135) behind the `foundational_xp_show` controller. No secondary career grants Spell XP, so the Spells tab has no Secondary Career XP for any character (Todo 135); the attr stays, written by the worker and shown in an older character's secondary Career rows. The lock label's help bubble says why. Linguist (Todo 129, ruled 2026-12-24): on a split character the Perk gives no points (`perk_linguist_sp` 0) and instead shows the static Language (Linguist) row (`language_linguist`, `pickable: false`, the `language_linguist_show` controller), trains it through the `linguist_skill` grant source, names it "Linguist" for the player to overwrite, and gives it Bs 75 (`LINGUIST_LANGUAGE_BASE`, in `calculateAndUpdateSkillValues`); points past 75 come from Personal or the Ledger points, and the row carries the Personal-only mark. An older character keeps the 75-point grant; there is no Linguist pool. On every character (not only split ones) the same function writes `<skill>_personal_only` "1" for a skill whose T box is ticked though neither the Background nor the primary Career trains it (an Ancestry skill pick, the Mundane bonus, a hand tick; never an Other slot), and the Skills tab colours that T box in the character's ancestry palette (Todo 130).

### Magic — School Alignment and Off-School Strain
Each Awakened character has one Primary Arcane Career, chosen on the Careers tab (`attr_primary_arcane_career`), which stores an `@{magic_X_mdr}` reference — **the career IS the school alignment**. Nine arcane careers map to nine schools; Universal has no career.

The Primary Arcane School select is the player's declaration of their base school, whether the first Arcane career is the Primary or a Secondary. While it is unset, every school except Universal is off-school (ruled 2026-12-19; the 2026-08-06 ruling had an unset select mean unaligned, 0). The select's label reads Primary Arcane School; the attr and the `-u` key keep their names.

Casting outside the primary school costs a **flat +1 Strain** on top of the spell's listed cost. It is not graded by "distance" between schools — no such metric exists anywhere. Universal spells are exempt. Ghost Guide to the Arcane, PDF p.43 / printed p.37. Learning off-school also costs +2 XP (Common) or +5 XP (Rare), same page.

Doc defects to raise with the author: the Casting Quick Reference (printed p.240) states "additional Strain cost on cast" without the +1, and its Universal row says "use best Magic skill" where the p.37 body says Universal is cast using the school you trained in. Those diverge whenever a secondary school is rated above the primary. The sheet follows p.37.

### Background XP Start — retired 2026-12-09
`attr_background_xp` ("Background XP Start", 30) was the version 1 pool that paid for background talents, which backgrounds no longer grant. The field is gone from the Ledger tab and the open handler no longer forces it to 30. A character that holds it keeps its pool: `migrateBackgroundXp` (called from `afterAllSets`) writes ONE `xp_gained` row to `repeating_ledger` and zeroes the attr, so the player sees it as XP Gained. New characters have no stored value. Since 2026-12-25 (Todo 80 and 93; Volume I, Step 9; ruled by Kameron 2026-12-21) a new character is stamped `foundational_xp_rules` "1" by `initNewCharacterSkills`: `recalcXpPool` counts `FOUNDATIONAL_XP` (30) in XP Pool Remaining and shows it as the Foundational XP line (`foundational_xp`, shown by `foundational_xp_show`) at the head of the XP Point Tracker, the Flaw XP staying on its own line; `careerSpellXp` grants such a character no Spell XP, so it buys spells through the Ledger's XP -> Spells rows (which reach Spell XP Remaining through `xpledger_spells_cost`); and its first Career gets no -5 credit. An older character keeps the free Ancestry (-10) and Career (-5) pick credits, the 30 Spell XP and its XP Gained rows. The pool formula still reads `background_xp` (0 after the move) so a character whose migration has not run is never short. The old attr and the dead `xp_pool_total_talent` / `xp_remaining_talent` stay in the Roll20 store for existing characters; a later export showing them is not a defect. The Spell XP pool is separate and untouched by that change; since 2026-12-09 it is granted by one worker rule, `careerSpellXp`: a PRIMARY career of type `arcane` grants 30, nothing else does, and the figure is derived on every call (never read back from the stored attr) with `syncPrimarySpellXp` correcting a stale stored value on open. There is no `spell_xp_*` field in `careerDataMap`. Ruled 2026-12-09: only a PRIMARY Arcane career grants the 30; a secondary Arcane career grants none, and Awakened is not consulted. The code already matches, so the ruling needed no change.

### Currencies
Credits (Cr) — primary economy unit. Tracked exclusively in the Money Ledger;
see *The Money Ledger and Credits* for the choice semantics and the ruling that
retirement of the free-form Cash field (shipped 2026-12-09).

---

### Lifestyle DataMaps
- **`districtDataMap` `tiers` array is index-ordered `[squatter, low, middle, high, luxury, enclave]`.** Never reorder it. `2` = restricted (GM adjudicates — do not block selection, show note text). Since 2026-12-25 (Todo 137, ruled by Kameron) the array drives the Lifestyle filter: Tier first, then only the Zones with a District offering it (1 or 2), then only those Districts, on the residence and the safehouse rows; Streets is offered by no District, so its Zone and District hide, and a safehouse cannot be Streets (Volume II, Lifestyles). A Tier change and every open clear a Zone or District the Tier does not offer. `LS_TIER_INDEX`, `districtOffersTier` and `zoneOffersTier` read it. The markup lists were built from the array and are kept in step with it by hand: a change to `tiers` must change the matching Zone and District copies, and `test_lifestyle_tiers.js` names each copy that disagrees.
- **`cost_mod` is an integer percentage point offset, not a multiplier.** Apply as `Math.floor(base_cost * (1 + cost_mod / 100))`.
- **`lifestyleTierDataMap` `slots` and `cost` use `null` for unavailable size/tier combos.** Guard and reset size to `apartment`.
- **Slots over the limit warn, never refuse (Todo 139, Kameron 2026-12-25).** `recalcLifestyleTotals` counts the slots the Features and Amenities placed at the residence and each safehouse take, and writes `lifestyle_slots_over` and `<row>_safehouse_slots_over`, which turn the Slots cell light red (the overflow warning's cell form), as the Spells tab does for Spell Cost.
- **`lifestyleFeatureDataMap` covers both `"feature"` and `"amenity"` types.** Only `"feature"` entries contribute to the mechanical slots-used count for the DT modifier summary; both consume a slot from the residence total.
- **The zone → district cascading select pattern mirrors the weapon skill-class → preset pattern.** A hidden controller input plus eight `input[value="ZONE"] ~ .district-zone-ZONE` rules. Inside `repeating_safehouses`, scope with `.repcontainer[data-groupname="repeating_safehouses"]`.
- **Safehouse split ÷ N:** guard divide-by-zero — treat split ≤ 0 as 1.
- **`districtDataMap` `note_key: ""` means no note** — guard and write `" "` to clear (`districtNote`). The note is stored text, so `initLifestylePresets` rewrites the primary residence's on open; a note text change reaches stored characters only through that refresh.
- **A safehouse row's District attrs carry the `safehouse_` prefix** (`safehouse_district_mdr`, `safehouse_district_note_mdr`), and `applyDistrictPreset` writes them for a safehouse prefix, with no Event modifier (Todo 136: until 2026-12-25 it wrote `<row>_district_mdr`, which nothing reads, so a safehouse District never priced). A new safehouse Zone clears the District; on open `reconcileSafehouseLocation` restores a pre-fix pick from the zone's select.
- **`applyDistrictPreset` must call `applyLifestyleTierPreset` (not `recalcLifestyleTotals`) for the primary residence.** `recalcLifestyleTotals` reads the already-computed final cost; only `applyLifestyleTierPreset` applies the district `cost_mod`.
- **Zone change must clear all district attrs before recomputing cost** — all eight zone-specific selects, `lifestyle_district_mdr`, the note display and the DT modifier, in a single `setAttrs`, with `applyLifestyleTierPreset` in its callback.
- **Home District (Todo 75, 2026-12-22) is chosen Zone then District, with the residence's own selects copied (`home_zone_select`, the hidden `home_zone` CSS controller, one `home_district_<zone>` select per zone; the residence CSS rule gained the `home_zone` selectors). It does not follow the residence district.** The first build was one 36-option list, replaced the same day (design reuse review D2); `home_district` stays the resolved key, so an earlier pick still works and is shown in the selects on open. The Bonus Die on Navigate and Streetwise applies only while the character operates there, so the sheet does not add it: `recalcHomeDistrict` writes the whole `{{homedistrict=<District>: Bonus Die while there}}` property into `home_district_roll`, the two roll strings carry `@{home_district_roll}`, and `coc-1` prints the row under `{{#homedistrict}}`. The property is written whole because an empty property (`{{homedistrict=}}`) still prints its row. Refreshed on open from `initLifestylePresets`. `test_home_district.js` checks it.

