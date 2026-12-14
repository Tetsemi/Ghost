# Career talent trees — dry-run report

Generated from `GoA_Talent_Trees.json` (format 1.0.1, 2026-11-01) against the sheet at html sha `6ef43d19…`. Nothing in the sheet was changed. Regenerate with `tools/gen_career_trees.py` then `tools/dryrun_career_trees.py`.

## 1. Per career

| career | talents | kept | new | retired | XP refunded if all owned |
|---|---|---|---|---|---|
| combat_engineer | 25 | 24 | 1 | 1 | 10 |
| combat_medic | 25 | 25 | 0 | 0 | 0 |
| faceman | 25 | 23 | 2 | 2 | 35 |
| icon | 25 | 24 | 1 | 1 | 15 |
| investigator | 25 | 24 | 1 | 1 | 5 |
| marksman | 25 | 25 | 0 | 0 | 0 |
| operator | 25 | 25 | 0 | 0 | 0 |
| pathfinder | 25 | 23 | 2 | 2 | 20 |
| pilot | 25 | 21 | 4 | 4 | 75 |
| shadowblade | 25 | 25 | 0 | 0 | 0 |
| slicer | 25 | 25 | 0 | 0 | 0 |
| street_ronin | 25 | 25 | 0 | 0 | 0 |
| vanguard | 25 | 24 | 1 | 1 | 15 |
| codeweaver | 25 | 23 | 2 | 2 | 40 |
| dreamshaper | 25 | 23 | 2 | 2 | 15 |
| gravesinger | 25 | 6 | 19 | 19 | 305 |
| mindbender | 25 | 4 | 21 | 21 | 365 |
| sigilbound | 25 | 12 | 13 | 13 | 245 |
| soulmender | 25 | 7 | 18 | 18 | 290 |
| spirit_warden | 25 | 0 | 25 | 25 | 400 |
| stormweaver | 25 | 3 | 22 | 22 | 350 |
| veil_dancer | 25 | 11 | 14 | 14 | 185 |
| arcane_gunslinger | 20 | 7 | 13 | 13 | 320 |
| bioforged | 20 | 1 | 19 | 19 | 460 |
| hexbreaker | 20 | 1 | 19 | 19 | 490 |
| soul_forger | 20 | 3 | 17 | 17 | 420 |
| **total** | 630 | 414 | 216 | 216 | 4060 |

Not in the new file: **brawler** and **tactician** (waiting on docs). They stay as they are.

## 2. Same key, different content

The 416 kept talents (415 by key, plus the one rename) are the same *key*, not the same talent. Comparing the new file to the sheet:

| field | kept talents that change |
|---|---|
| activation type (economy) | 108 |
| usage limit | 51 |
| Strain | 81 (incl. composite costs, see 4) |
| prerequisites (as a set) | 70 |
| tier / XP cost | 3 (soulmender `the_body_remembers` 4→5, veil_dancer `slip_inside_the_strike` 1→2, `impossible_footing` 4→3) |
| rules text | all 416 |

A character who owns one of the three that change tier or cost has a spent total that moves without any untick. The reconciler should log those as 'repriced', not refund them.

## 3. Retired talents (214)

Retired = key on the sheet, absent from the new file, after the two rulings below. Ruled: auto-untick, log it, refund, and untick dependents (cascade until stable), zeroing `used_*` and `_uses`.

Rulings applied (2026-12-04): `be_havioral_read` stays as the sheet key for the file's `behavioral_read`. The misspelling is deliberate, because Roll20 restricts the correct spelling, so the generator keeps the sheet key and rewrites any prerequisite that names it. `unassailable_mind` (Mindbender, tier 5) is renamed to `unassailable_minds`, so owners keep their tick and the new key takes over.

No other retired talent has a near-identical name in its career, so the other 214 are genuine retirements, worth 4,015 XP if every one were owned.

## 4. Needs a ruling before the data can be written

**Composite Strain (20 talents): held for the rules author.** The generator leaves Strain blank and flags them; they carry no Strain, and so no tracker charge, until ruled:

- combat_engineer.hijack_protocol: "None initially; 1 Strain per additional round"
- investigator.ready_before_it_breaks: "1 additional Strain"
- investigator.preemptive_positioning: "2 additional Strain"
- codeweaver.cascade_override: "2 additional Strain"
- codeweaver.arc_thread_override: "2 Strain plus the spell’s normal cost"
- codeweaver.command_injection: "2 additional Strain"
- dreamshaper.layered_deception: "1 additional Strain"
- dreamshaper.persistent_construct: "2 additional Strain"
- dreamshaper.perfect_mask: "2 additional Strain"
- gravesinger.lingering_weakness: "1 additional Strain"
- gravesinger.corpse_channel: "2 additional Strain"
- gravesinger.deep_siphon: "2 additional Strain"
- mindbender.linked_suggestion: "2 additional Strain"
- sigilbound.warded_advance: "1–5 Strain"
- spirit_warden.shared_resolve: "1d4 additional Strain"
- stormweaver.unbound_power: "1d6 additional Strain"
- bioforged.tendon_drive: "None / 2 Strain"
- soul_forger.bonded_construct: "Frame construction cost"
- soul_forger.workshop_wisp: "Wisp construction cost"
- soul_forger.linked_restoration: "+2 Strain"

**Odd activations:** `downtime_activity`, `full_scene`, `one_minute` and `passive_maneuver` already exist in `talentTypeMap` (source 3.261101, orders 120/110/100/75), so no type entry needs adding. They are used by spirit_warden.shelter_the_displaced, spirit_warden.restore_the_spirit, bioforged.tendon_drive, soul_forger.bonded_construct, soul_forger.workshop_wisp.

**Usage mapped to a counter (Strain-bearing per-turn, per-round, per-target, at-will):** 27 talents.

**Usage mapped to a shared group:** stormweaver.air_channel, stormweaver.earth_channel, stormweaver.fire_channel, stormweaver.water_channel

**Left untracked on purpose (ruling 1):** icon.cultural_gravity (At-will; special benefit 1/Session), pathfinder.veil_sign (Once per entity per Scene), shadowblade.crimson_cascade (At-will; secondary effect 1/Scene), stormweaver.steady_channel (While channeling), soul_forger.bonded_construct (One personal construct), soul_forger.workshop_wisp (One Workshop Wisp)

## 5. Prerequisites

- Tier-count requirements in the file are all 'one talent from the tier below'. Where a named prerequisite is also given it satisfies that count, so the generator drops the count (ruled). Where the count stands alone (4 talents) it becomes `prerequisite: ""`.

- Two or more named requirements become `prerequisiteAll`; an any-list becomes `prerequisite`; both together become `prerequisite` plus `prerequisiteAll`.

- **38 kept talents have a new prerequisite that names a brand-new talent.** A character owning one of them cannot own that prerequisite, so the cascade will untick it. These are the main source of dependent unticks.

- The 12 sheet `prerequisiteAny` entries: none survive the new file (the new file has no standalone tier counts above 1). Seven are on kept talents; they are cleared by the conversion. The earlier question about 4 'stale' entries is therefore moot: the swap clears all 12, and the cascade re-checks owned talents against the new rules.

- Sigil Pulse (`sigilbound.sigil_pulse`) is not in the new file: it is retired by the swap, with the other 12 Sigilbound retirements.

## 6. Text and keys

- All 630 rules texts change. The sheet stores a composed string (`Type: … (tag) • Cost: … • Usage: … — description`); the new file stores the description bare, so the generator must rebuild the prefix. 9 existing texts omit parts of the prefix (e.g. Passive talents omit Cost), so the builder must reproduce that rule.

- The parenthesised tag (`type.tag`) is preserved for kept talents. The file's `tags` field is empty for 477 of 630 talents, so **214 new talents need a tag authored by hand** (and each must exist in `talentTagMap`).

- `affected_skill` is not in the new file. Kept talents keep theirs; the 214 new talents need it derived from their text and validated against `skillDataMap`.

- Translation keys: 214 × 2 added, 214 × 2 removed, 416 rules texts replaced; names unchanged for kept talents.

- Capstones: the file marks all five tier-5 talents of every career as capstones, and the purchase rule is one per career. The worker reads `capstone === true` in several places (the career handler builds a capstone checkbox list from it), so a limit looks to be enforced from the DataMap flag. I have not executed it to confirm it enforces one-per-career; the swap keeps the flag as the file gives it.

## 7. What the swap needs beyond the data (not built)

1. The four-layer change for 214 added and 214 retired talents: HTML rows, tracker rows for new scene/session talents, CSS reveal rules, translation keys.
2. The reconciler: rename map, auto-untick with cascade, refund via the career XP recompute, `used_*` and `_uses` zeroed, logged to the Change Log with the per-career and outcome rows already specced.
3. Source version bump to 3.X on all 26 careers and the Hexbreaker→Bladeweaver display name.
