# Migrations and legacy paths

Every piece of the sheet that exists only to carry older characters forward: what it does, when it was added, and when it can be deleted. Started 2026-12-26 at Kameron's request; kept up to date in every delivery that adds or removes one (Claude.md, *Documentation and Skills Check*). `Check Scripts/test_migrations_doc.js` fails when a migration function, retired-value map or new-character stamp in the worker is missing from this file, or when this file names one the worker no longer has.

Names are functions, constants and attrs in `ghost_of_arcadia.html`; search for them. No line numbers.

## When something can go

- **One-time migrations** run on every open, change a character once and then do nothing. They can be deleted once **every character in play has been opened at least once since the migration shipped** (a character opened since then has been converted). A character never opened since (an old Roll20 copy, an export, a transmogrified character) would keep its old values, so the check is per campaign, not per date.
- **Retired-value maps** translate an old stored value into a current key every time it is read. The code that declares them calls them append-only and permanent, because a stored value can outlive its key by any length of time. They can be deleted under the same condition as a one-time migration, but only when you are sure no copy of an older character will ever be opened again.
- **Legacy rule paths** keep an older character on the rules it was built under. A new character is stamped by `initNewCharacterSkills` and takes the current rules; a character without the stamp takes the old ones. These paths can be deleted only when **no unstamped character remains in play**, either because every older character has been retired or because a conversion moved them to the new rules (no conversion exists for most of them; building one is a separate decision).
- To delete one: remove the function or branch, its on-open call in `afterAllSets` or `initializeSheetOnOpen`, its markup and CSS if any, its test or the checks for it, its rows in `Documentation/Sheet Workers.md`, and its entry here, in one cleanup commit (Claude.md: cleanup stays separate from behavioural changes).
- To check a campaign: every condition below names the attr or value to look for. A read-only API report across characters (like `API Scripts/spellPreview.js`) could list them; none exists yet.

## One-time migrations

| Migration | Added | What it converts | Can go when |
|---|---|---|---|
| `migrateRetiredAncestryTalents` | 2026-07-04 | Three ancestry talents renamed (Draevi Endure the Long Walk to Deep Reserves, Stonewise Bearing to Braced Weight; Feran Silent Hand-Off to Break Their Aim): moves the tick and its state. | Every character opened since 2026-07-04 (none holds the old talent attrs ticked). |
| Tranq category self-heal in `initWeaponComputedAttrs` and `initWeapon1ModButtons` | 2026-07-19 | Weapon rows stored with the retired `tranq` category move to their entry's platform category. | Every character opened since 2026-07-19. |
| `migrateSharedGearQty` | 2026-10-15 | The twelve static gear tables' shared `<x>_qty` split into `<x>1_qty` and `<x>2_qty`. | Every character opened since 2026-10-15 (every old `<x>_qty` is 0). |
| `migrateTalentSkillRefund` | 2026-12-09 | Zeroes the retired `skill_points_talent_refund` and logs it. | Every character opened since 2026-12-09 (the attr is 0 or empty everywhere). |
| `migrateBackgroundXp` | 2026-12-09 | Moves the retired Background XP Start (`background_xp`) into an XP Gained ledger row and logs it. | Every character opened since 2026-12-09 (`background_xp` is 0 everywhere). |
| `adoptLegacyXpCreditRows` | 2026-12 (XP to Credits sync) | Marks XP to Credits ledger rows made before the Money Ledger sync as legacy, so the sync leaves their hand-entered credits alone. Runs once per character (`xp_credits_sync_stamp`). | Every character opened since the sync shipped; the legacy flag on the rows it marked must stay as long as those rows exist. |
| `migrateSkillPoints` | 2026-12-19 (Todo 43) | Converts an older character's skill boxes to the Bs / SP / Val model, once, guarded by the `skill_sp_model` stamp. | Every character has `skill_sp_model` "1" (it is set on conversion and on every new character). |
| `reconcileRetiredCareerSkills` with `RETIRED_CAREER_SKILLS` | 2026-12-23 (Todo 65); Pathfinder's Listen added 2026-12-27 (Todo 61) | Clears a career skill tick on a skill taken off the career's list (Combat Medic's Anthropology and Archaeology; Pathfinder's Listen) and logs it. | Every character opened since 2026-12-27 (the Listen entry; the Combat Medic entries since 2026-12-23); add any later list change's skills first. |
| `reconcileSkillPickGroups` | 2026-12-23 (Todo 65) | Moves an ancestry pick, the Mundane bonus or a Lifestyle training row saved under Science to Knowledge for Anthropology and Archaeology. | Every character opened since 2026-12-23. It also handles any future group move, so keep it if another is planned. |
| `reconcileSkillChoices`, its migration role | 2026-12-24 (Todo 127) | Sets the new skill choice rows from career and background ticks that predate them. | The migration role ends once every character has been opened since 2026-12-24; the function stays, as the rows' on-open refresh. |
| `reconcileSafehouseLocation`, its Todo 136 restore | 2026-12-25 (Todo 136) | Restores a safehouse District picked before the fix, when only the zone's select held it, so its rent modifier and note apply. | Every character opened since 2026-12-25; the function stays for the Tier change. |
| `reconcileSafehouseLocation`, Streets to Low | 2026-12-25 (Todo 137) | A safehouse stored at Streets (no longer offered) becomes Low. | Every character opened since 2026-12-25; the function stays for the Tier change. |
| On-open call of `reconcileLifestyleLocation` in `initLifestylePresets` | 2026-12-25 (Todo 137) | Clears a Primary Residence Zone or District the Tier does not offer, made before the Tier filter. | Every character opened since 2026-12-25; the function stays for the Tier change. |

## Retired-value maps (permanent by design)

| Map | Read by | What it keeps working | Can go when |
|---|---|---|---|
| `retiredWeaponKeyMap` | `reconcileWeaponPresetSlots`, `reconcileWeaponSkillSelect`, the melee preset watcher | A weapon preset stored under a renamed key, or in a select it moved out of. | No character holds an old key; the code says keep it. |
| `retiredAmmoKeyMap` | `reconcileAmmoTypes` | An `ammo_type` stored as a short name (`subsonic`) where the map is keyed on the full one. | No character holds a short name. |
| `retiredSpellKeyMap` | `resolveSpellTarget`, `reconcileSpellPresets` | A spell row stored under a renamed or moved Guide key. The reconcile touches only schools in `spellReconcileLive`, which is empty until the spell catalog school deliveries (Todo 92). | After Todo 92, when no character holds an old key. |
| `careerDataMap` `retired_talents` | `updateCareerTalentEnables` | Unticks and refunds a career talent the 2026-11-01 rewrite replaced. | No character holds a retired talent ticked. |
| `ancestryDataMap` `retired_talents` | `updateTalentEnables` | Unticks and refunds an ancestry talent the Ancestry 3.0 migration retired. | No character holds a retired talent ticked. |
| `RETIRED_VEHICLE_MODS` | `initVehicleModPresets` | Clears and logs a vehicle mod the First Edition removed (Additional Hardpoint, Todo 82). | No character holds one. |
| `RETIRED_LEDGER_CHOICES` | `syncLedgerRetiredLocks`, the ledger click watcher | Keeps an XP Ledger row holding XP to Reputation, XP to Faction, XP to Allies or a hand-made Car. Sec. Skill -> XP (retired as a player's pick 2026-12-26, Todo 143; the sheet still writes it for the later-Career bundle's rows) as read-only history. | Not while any such row exists: those rows are the character's history, so this stays as long as they do. |

## Legacy rule paths for older characters

Each stamp is written by `initNewCharacterSkills` on a new character only; a character without it keeps the older rules. The column "To delete" lists what goes when no unstamped character remains.

| Stamp | Added | New characters get | Older characters keep | To delete |
|---|---|---|---|---|
| `skill_sp_model` "1" | 2026-12-19 (Todo 43) | The Bs / SP / Val skill model. | Nothing: `migrateSkillPoints` converts them on open and sets the stamp. | `migrateSkillPoints` and the stamp's checks. |
| `language_own_rules` "1" | 2026-12-21 | Language (Own) begins at EDU. | Language (Own) begins at 75. | The 75 start in `skillDataMap.language_own` and `calculateAndUpdateSkillValues`, the stamp, and the hidden `attr_language_own_rules`. |
| `skill_pool_rules` (`SKILL_POOL_RULES_CURRENT`, read through `skillPoolFormulaStamps`) | 2026-12-09 | The author's Step 7 pool formula, (EDU x 3) + 80. | 180 + (EDU x 2), still stored on every career in `careerDataMap`. | The legacy formula in `careerDataMap` and the stamp test in the career skill point writer. |
| `skill_pool_split` "1" | 2026-12-24 (Todo 40, 129, 130) | Separate Career and Background, Personal and Ledger pools before the lock, the pool refunds, the lock refusal for unspent points, and the Linguist language row. | One shared skill point pool; the Linguist Perk's older skill point grant. | The unsplit branch of `recalcSkillPointsRemaining` and `capSkill`, the older Linguist grant in `registerPerkSummaryWatcher`, and the stamp's checks in `linguistLanguageActive` and `registerSkillHandler`. |
| `foundational_xp_rules` "1" | 2026-12-25 (Todo 80, 93, 133 to 135) | 30 Foundational XP in the XP pool, no Arcane career Spell XP, no free Career Talent, a lock that waits for the XP to be spent, and the Spells and Career tabs without career Spell XP fields. | 30 Spell XP from an Arcane primary career, the -5 credit for a free first Career Talent, no Foundational line. | The older branches of `careerSpellXp`, `registerPrimaryCareerXPWatcher` (the -5), `recalcXpPool` and `syncPrimarySpellXp`; then the `foundational_xp_show` controllers and the CSS that hides the Foundational line and the career Spell XP fields, which would always show or hide the same way. |
| `career_bundle_rules` "1" | 2026-12-26 (Todo 98) | A later Core or Arcane Career's 20-point bundle grants only the room its four Primary Skills and one Secondary have under 50% (`recalcCareerBundles`, kept in `secondary_career_bundle_snapshot`); the rest becomes that Career's Talent XP at once, in a read-only Skill->XP with a locked XP Ledger row; the row's Career XP Total stops at 0, so that XP pays only for its own tree; the Trained Skills strip's Warnings row. | The hand-entered Skill->XP box, no 50% ceiling, and a row total that can go below 0, so converted XP can pay for another career's talents. | The unstamped branch of `registerSecondaryCareerXPWatcher` (its grant write and unclamped total), the early return in `recalcCareerBundles`, and the unstamped subtraction of Skill->XP in `recalcSkillPointsRemaining` (`poolLost`); `secondary_career_bundle_auto` and its CSS rule, since Skill->XP would always be read-only. |
