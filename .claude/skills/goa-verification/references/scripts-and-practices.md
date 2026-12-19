## Verification Tooling

### Scripts

| Script | Purpose | Run when |
|---|---|---|
| `validate_presets.py` | Preset select ↔ DataMap invariants (W1–W8), spell schools (S1–S2), i18n (T1–T3), tag-layer lockstep (T4–T7), explosives conditions and immunity notes (C1–C2), duplicate declarations (D1), visible duplicates within a scope (D2) | Before every delivery |
| `difftest_tags.js` | 12,096-combination differential test of `deriveWeaponTags` against the canonical derivation | After any tag-layer change |
| `verify_tag_derivations.py` | Static equivalence prover; takes `<html> <functionName>`. Its position map knows only `buildTagsStr` and `computeWeaponDice`; any other name (including the already-converted `deriveWeaponTags`) ends in `KeyError`, on the pristine file as well. Unfinished, not a sheet defect | Before any positional collapse of one of those two functions |
| `difftest_talent_tags.js` | Takes **two** sheets (`<before.html> <after.html>`) and requires identical Summary Type and tracker-roll text for every talent of both. A one-off for the tag-shape change; `gate.sh` skips it | Only when comparing a build against its predecessor |
| `difftest_modbuttons.js` | Runs the retired literal `computeModButtonsLegacy` against the wired implementation across all 74 weapons x 13 mods | After any change to `weaponModDataMap` or the mod button logic |
| `difftest_modeffects.js` | Checks each mod's mechanical fields (die ranges, hit bonuses, mode restrictions) against their implementation | Same |
| `difftest_barrel.js` | Fires all barrel buttons in all scopes and diffs the resulting writes against a saved baseline (`--save` / `--check`) | Before and after any watcher consolidation. Covers barrel, internal-mod, optics, range, mode and ammo buttons: 387 cases, plus cap-counter and aim-cycle cases: 421 total |
| `difftest_ammo.js` | Transcribed pre-wiring ammo logic vs `ammoEffects` across 9 types × 3 active states; key-space bijection; per-scope CSS `[value=]` coverage; asserts the declared-but-unconsumed fields are present with their expected values. It prints 8 `GAP` lines; seven are genuine, and the eighth, `subsonic_rounds.suppressed_bf_enabled`, **is** consumed (`ammoDataMap[ammoType || ""].suppressed_bf_enabled` in `applyBarrelModeRestriction`) but through a form the test's scan does not recognise. Takes `<html> [css]` | After any ammo change |
| `test_cybertech_columns.js` | Pins the 2026-12-18 Cybertech column fix: the Neuralware header Slots cell uses the short `cw_neu_slots-u` key, every fixed `.cw-*` column has `min-width: 0`, and the Capacity headers are a size smaller. Static; the general alignment check is `measure_cybertech_columns.js`. | After any Cybertech column, header or translation change |
| `measure_cybertech_columns.js` | **Not in the gate** (needs puppeteer and Chrome). Renders the real Cybertech tab with the English translations and fails if any fixed column cell differs from its flex-basis, or any section header row differs in cell widths from its first preset row (mod sub-headers from their first mod row). | After any Cybertech column, header or translation change; run `node "Check Scripts/measure_cybertech_columns.js" ghost_of_arcadia.html` |
| `compare_roll_templates.js` | **Not in the gate** (puppeteer and Google Chrome). Renders every roll template, all Handlebars branches plus each inline roll variant, result cell and bonus link, with stylesheet A and stylesheet B and compares the computed color, background, border, font and spacing of every element: `node compare_roll_templates.js ghost_of_arcadia.html before.css after.css`. Proves a colour or selector refactor of the card CSS changed no pixel (Todo 28: 2,308 elements, 0 differences). Mutant-tested: a one-unit colour change is caught | Any change to the roll template CSS that is meant to leave the cards looking the same `ONLY=coc-1,coc-miniondef` limits the run to those cards, for comparing live cards across a removal of other cards (use the old html for both stylesheets). |
| `test_theme_variables.js` | Theme and colour variables in the stylesheet (T1 to T11). T10: no rule, roll templates included, uses a direct colour (named colours too, inside the roll templates). T11: the chat card colours are declared once on the root of every card that has rules, in two layers: a palette of literal colours (`--rt_pal_*`) and roles (`--rt_*`) that each point at one palette colour; the rules read roles only; every palette colour and role is used, none undeclared, each group alphabetical. They are on the card, not on `:root`, because a chat probe showed `:root` variables do not reach chat. Mutant-tested for T10 and T11 (hex, named colour, a rule reading the palette directly, a literal in a role, a role pointing nowhere, an unused palette colour, a palette colour that is a var(), a card missing from the list, unsorted) | After any CSS change |
| `test_roll20_css_restrictions.js` | The Roll20 wiki's documented restrictions that remove roll template styling: `**`, `@charset`, `overscroll-behavior`, `.webp`, single-quoted attributes in a `<rolltemplate>` (R1 to R5), characters above U+00FF in the stylesheet (R6: the 12 known outside comments may not grow, none in a card rule), and R7, found by sandbox experiment: no asterisk inside any CSS comment (Roll20 drops the selector that follows it). Mutant-tested. |
| `roll_template_probe.js` | **Not in the gate; paste into the Roll20 browser Console** after rolling a card of each kind. Prints, per live template in chat, whether the `--rt_` variables reached the root, the table and caption colors, the Result cell, and `nowrap` on the attack cards. The only check that sees what Roll20 does to card CSS. |
| `test_roll_template_contrast.js` | Result cells in the live chat cards (coc-1, coc-vehicleattack, coc-attack-1-impale and -noimpale): text against cell background is at least 4.5:1 (C1), the six cells of a card share one font weight (C2), the Minion defence value cell is readable (C3), and the highlighted Result row is styled with the `sheet-` prefix and a label at least 4.5:1 on it (C4, Todo 28). Resolves `--rt_` roles through the palette, applies each rule in source order. Static, so it does not replace Chrome (`compare_roll_templates.js`). The card list is in the script; a new card needs adding. Mutant-tested: a Success text colour back to black, a cell dropped from the bold rule, a palette change that breaks a pair, Minion defence back to white | After any change to the card colours or the result cell rules |
| `test_gear_prices.js` | Executes every Gear tab apply function (15 sections, repeating and static) and checks the price it writes against the DataMap `cost` (and "min-max" for cost_min and cost_max entries), a cleared preset clears it, and reads the markup and CSS: a Price cell after every Qty cell (header, static, preset and manual rows), 64px wide, each section still totalling 813px (Effect gave the width, Item in MedTech and Strain). Layout was also checked in headless Chrome, which the gate does not run. | After any Gear tab column or apply-function change |
| `test_spell_preview.js` | Runs the real `API Scripts/spellPreview.js` in a vm under a mocked Roll20 API, with fixture characters whose figures are worked out by hand (pool, paid, refund, both pricing policies, prepared Arcane Capacity before and after, replaced, moved and unidentified rows, row ids containing an underscore, mixed-case attribute names, hand-typed rows named like dropped spells). Also: the embedded data equals `Source/GoA_Spells.json` (248 spells, 16 replacements, 183 dropped names), every attribute the script reads exists in the sheet's own markup and `spellDataMap` has the same ten schools, output is neutralised and bounded in size (HTML included), non-GMs get nothing, and no attribute is ever set or removed. `SPELL_PREVIEW_JS=<path>` points it at a mutant. Negative-tested with 25 one-edit mutants (`Apply Scripts/mut_spell_preview.py`), each failing on a named check | After any change to the preview script or the spell catalog |
| `test_indentation.js` | Tabs only and correct nesting in `ghost_of_arcadia.html` and `ghost_of_arcadia.css`. Fails on any space in a line's leading whitespace (comment, template-literal and multi-line-string bodies exempt) and on any line whose tab count differs from its depth: worker code by bracket structure (acorn), markup by the tag and `{{#x}}…{{/x}}` stack, CSS by `{ }` (custom-property lines and wrapped selectors or values exempt). Also fails on a stray control character (other than tab and CR) anywhere in either file and on a backslash standing in the indentation (Todo 34). Mutant-tested: 14 mutants caught, 6 controls pass | After any edit to the sheet files; a failure means fix the indentation, not the test |
| `test_input_validity.js` | No input starts in a state the browser calls invalid: every number input's default is within its own `min` and `max` (V1), on its `step` grid counted from `min` (V2) and numeric (V3), and no input declares `required`, `pattern` or `minlength` (V4). A control that is invalid while hidden makes the browser log "The invalid form control with name='…' is not focusable" for each one on every form validation (adding a repeating row does): the 29 career usage counters were `value="0" min="1"` and logged 29 per click. Run against the pre-fix sheet it reports exactly those 29. Negative-tested with 8 one-edit mutants (`Apply Scripts/mut_input_validity.py <sheet_dir>`), two of which exercise `test_usage_tracking.js` L7c | After adding or changing any number input, and after any counter or tracker markup change |
| `test_spell_range_cell.js` | The Range cell of a spell preset row, a clipped preview plus a hover bubble: one cell in the `repeating_spellpreset` fieldset built as label + `.sheet-skill-tooltip.has-notes` holding a preview div and a `sheet-tooltip-bubble` div (not the `sheet-skill-tooltip-bubble` spelling, which has no hover rule), each with a span named `attr_spellpreset_range_mdr`, no input still declaring the attr, no button in the positioned wrapper, the manual Range input untouched; the CSS wrapper does not clip (`overflow: hidden` would cut the bubble off), the preview and its span clip with an ellipsis, the bubble is right-anchored and its specificity out-ranks the generic left-anchored bubble, all inside the spell block section; and executes the worker: `spellPresetBase` writes a non-empty range for all 431 spells, its translated label or ONE space when the Guide gave no mappable range. Negative-tested with 20 one-edit mutants (`Apply Scripts/mut_spell_range_cell.py <sheet_dir>`), each required to fail on its named check | After any spell card layout or range change |
| `test_spell_roll_note.js` | The per-spell roll note (`roll_note_key`, first used by Pressure Vault, whose Guide Type "Contested if hostile" the card cannot hold). Executes the worker: the hidden `spellpreset_roll_note_mdr` is declared once in the preset row only; `coc-dice-roll` and `coc-attack-1-noimpale` each print `{{spellnote}}` in one balanced row and no other template does; every preset cast string carries it once on the row's own attr and no manual string does; the text carries no brace, bracket or pipe; exactly one live spell carries the key; every other spell's note is an empty string and re-applying one clears a note; an old row lacking the attr is not stale, a Pressure Vault row stored before the note is re-applied once and a second pass writes nothing. The attack card's note cell must carry `template_label_wrap` (that card sets `nowrap` on every other label cell, so a long note widens it and clips in a narrow chat pane). Negative-tested with 19 one-edit mutants (`Apply Scripts/mut_spell_roll_note.py`) | After adding or changing a spell roll note, or the cast roll strings |
| `test_spell_migration.js` | Spell picks in the Change Log, `close_cast`, and the reconcile pass, executing the worker with change and remove events dispatched and synthetic `zz_*` spells. A player pick logs Added, and swapping a row's spell logs Changed with the old stored name, the new cost and the old row's stored XP as a refund, `Firewall Flicker -> False Feed - 12 XP (10 XP refunded, net +2)`, valued at the price the row stored and never at the catalog price, with the net signed and "net" read from `changelog_detail_net-u` (P9-P14, W7b; `Apply Scripts/mut_spell_pick_refund.py`, 14 one-edit mutants, each caught by a named check). Also: retired rows are deleted and refunded, renamed rows keep their prepared state, re-costed rows are re-applied, the pass writes nothing while `spellReconcileLive` is empty, and `afterAllSets` runs the reconcile pass first | After any spell pick, Change Log, reconcile or catalog-staging change |
| `test_spell_catalog.js` | Static checks of the staged Guide catalog in `spellDataMap`: every one of the 248 catalog spells equals `Source/GoA_Spells.json` field for field and carries the 3.261212 stamp and the canonical field set (no `reflexive`, no `damage2`); the 183 dropped spells are exactly the preview script's `OLD_NAMES`, each flagged `retired: true`, not re-stamped, keeping its name; the ten preset selects list placeholder, catalog spells, then (only where a school has any) a disabled separator and the disabled retired spells, each option naming its entry's `name_key` and text; every name, description and notes key and every stat word a live spell uses exists; descriptions hold each rules paragraph and every flagged Guide wording verbatim; unmapped resistances are blank; tags are in `careerTagMap`; `spellReconcileLive` is declared once and holds exactly `LIVE` (edit `LIVE` in the delivery that turns a school on); the pass, `resolveSpellTarget` and `spellPresetBase` honour the hold, the retired flag and blank fields. Negative-tested with 26 one-edit mutants (`Apply Scripts/mut_spell_catalog.py`, which also drives the executed held-state section H of `test_spell_migration.js`) | After any spell data, spell select, spell translation or reconcile change |
| `test_ammo_reconcile.js` | Executes the worker; `reconcileAmmoTypes` across all three ammo scopes, idempotency, non-destruction of unresolvable values, and that it is actually called from `afterAllSets` | After any ammo key-space change |
| `test_ammo_note.js` | Six roll buttons, both attack templates, `effect_summary_key` resolution, `translation.json` alphabetical position, note-write ≥ label-write parity, one hidden note input per scope, and the Ammo Loaded tooltip span in each (CSS visibility of the bubble was checked in headless Chrome, not in the gate) | After any ammo note or roll-template change |
| `test_grenade_i18n.js` | Asserts every grenade display string resolves through `tr()`, that each key exists in `translation.json`, and that each function declares its own local `tr` | After any grenade/explosives display change |
| `test_subsonic_bf.js` | Fires the real barrel and ammo click handlers in both orders; asserts subsonic lifts the Suppressor's BF cap and that Compensator, Silencer and other ammo do not. Harness dispatches `change:` events | After any mode-availability or ammo change |
| `test_stat_minimums.js` | Emptied stat restores to `stats[x].base`; a below-base value is flagged not clamped; a score the player types rounds to the nearest 5; asserts each below-min CSS rule **outranks** the per-stat edit-mode rule | After any stat-minimum, stat-input or edit-mode CSS change |
| `test_ancestry_minimums.js` | The eight SIZ minimums and the INT and EDU 40 floors against the Core Rules, the 80 / 90 ceilings with no per-ancestry maxima, and that `applyRacialBaseStats` fills only an empty score from `stats[x].base` | After any ancestry stat change |
| `test_str_natural.js` | Executes the worker: with cyberware the player edits natural STR (`str_base`) and the total is recalculated from it, arms average with the natural score even when that lowers it, and typed scores step by 5 on the natural figure | After any STR, cyberarm or cyberware-bonus change |
| `test_vitality_computed.js` | Current Vitality is read-only, opens as POW minus cybertech load whatever was stored, floors at 0, and Arcane Capacity follows it | After any Vitality, POW, Arcane Capacity or cybertech-load change |
| `test_weapon_dice.js` | Executes weapon bonus and penalty dice (fire mode, range, aim, magnification, target, stacking) in both the first-weapon and repeating scopes, and the ammo damage-die shift, against hand-written expected values | After any weapon tag, attack dice or ammo change |
| `test_spell_xp_rule.js` | Executes the worker with change-event dispatch: `careerSpellXp` over all 26 careers (exactly the nine Arcane primaries give 30, no secondary gives any, blank and unknown give 0), no `spell_xp_*` field left in the data or worker, `syncPrimarySpellXp` corrects and logs a stale figure on open and leaves a correct one alone, and the REAL primary-career watcher takes the 30 away on Arcane to Core, gives it back on the return, keeps 30 (not 60) between two Arcane careers and clears it with no primary. Negative-tested with nine one-edit mutants | After any Spell XP or primary-career change |
| `test_background_xp.js` | Executes the worker with change-event dispatch: `migrateBackgroundXp` moves a stored `background_xp` into ONE XP Gained ledger row (id kept as generated), zeroes the attr and writes one Change Log row under Background; XP Pool Remaining is unchanged by the move; running again adds nothing and a deleted row is not recreated; a new character stores nothing and starts at the two free-pick credits (15); garbage values create no row. Static: field, label, `xp_bg_start-u`, `.sheet-xp-base` and the forced-to-30 line are gone, the formula still reads `background_xp`, the call is in `afterAllSets`, `translation.json` sorted and unique. Negative-tested with ten one-edit mutants | After any XP pool, ledger or Background XP change |
| `test_xp_credits_ledger.js` | Executes the worker with a repeating-section store and change dispatch: an `xp_credits` XP Ledger row writes one `transfer_in` Money Ledger row at 500 credits per XP, rewrites it on an XP edit, removes it when the row is deleted, changed or emptied, reduces duplicates, leaves manual rows alone, and marks pre-existing rows legacy once, silently, on open. After the creation lock it also checks that a new XP → Credits pick is refused and put back, an existing row is flagged `ledger_credits_lock`, and deleting still works. The CSS half (option hidden, flagged row frozen) is checked in headless Chrome, not in the gate. |
| `test_xp_tracker_cleanup.js` | Executes the worker and captures the handler `registerXPTrackerWatcher` registers: `xp_pool_total_talent`, `xp_remaining_talent` and the `skillPointRefunds` map are gone, and the watcher still fires on `change:showracials` and every ancestry talent checkbox. Six scenarios compare its `setAttrs` with an independent transcription (`xp_spent_talent` = -10 plus the ticked costs, and nothing else written). `--against <old.html>` also requires the same `xp_spent_talent` as a pre-change worker. Negative-tested with seven one-edit mutants | After any ancestry talent XP or refund change |
| `test_talent_refund_retired.js` | Executes the worker with change-event dispatch: the `skill_points_talent_refund` input, the `calculateAndUpdateSkillValues` reader and the watcher's refund chain are gone (the worker mentions the attr exactly three times, all in `migrateTalentSkillRefund`); the migration zeroes a stored -10 or +30 once, writes ONE Ancestry Change Log row naming `-10 -> 0`, leaves Skills Spent alone, and does nothing for empty, `0`, garbage or missing values; the real XP tracker watcher's own write is `xp_spent_talent` only and nothing writes the refund or Skills Spent; call site in `afterAllSets`; `translation.json` sorted and unique. Negative-tested with nine one-edit mutants | After any ancestry talent XP, Skills Spent or refund change |
| `test_composite_strain.js` | Executes the worker: the 18 composite-Strain talents the author ruled storable hold their amount (integers 1 or 2, `1d4` Shared Resolve, `1d6` Unbound Power), each parses through `parseStrainExpr` as the right kind, and the real `handleTrackerStrainDeduction` charges exactly that (the dice ones are rolled and vary over 400 ticks); Linked Restoration's 2 sits beside Resonant Patch's own 2 (4 total); the eleven careers carry the 3.261209 stamp. The two held talents (Bonded Construct, Workshop Wisp) are asserted blank and charge nothing, so the gap is bounded and visible. Negative-tested with eight one-edit mutants; `apply_composite_strain.py` aborts on a changed pin and accepts LF or CRLF | After any composite Strain, ruled-cost or career Strain change |
| `test_counter_pool.js` | Executes the worker and drives the real tracker handler through a store that dispatches a change event for EVERY write, silent ones too (the Roll20 sandbox does, seen 2026-12-07). Warded Advance: a tick charges 1 and opens a pool of 2; each step up adds 2 to the pool (additive, so a hand-lowered pool stays lowered); a step or typed number past `usage_max` 5 is refused outright, count restored, no Strain, no pool; the pool can be lowered by hand but not raised past what the sheet granted since the tick (`<pool>_granted`); blank and negative entries read as 0; unticking zeroes count, pool and grant; a blocked tick or step (Strain 0) leaves the pool alone. Hijack Protocol: the first round is free, each extension 1. Tendon Drive: 2 per attempt. Also the data (the only talents with `usage_pool`, `usage_max`, `usage_first_free`), the row order in the markup, the CSS reveal rules and `tracker_pool-u`. Negative-tested with twelve one-edit mutants (`Apply Scripts/mut_counter_pool.py`), each caught by a named assertion; a missing handler fails by name rather than crashing | After any tracker counter, pool, ceiling or free-first-use change |
| `test_possessions.js` | Static checks of the Possessions tab: `attr_cash` and `attr_spending_level` gone from markup and worker, the retired keys (`cash-u`, `spendinglevel-u`, `cashandassets-u`, `gearandpossessions-u`) and the "Assests" typo gone, the tab button still `act_inventory` with `inventory-u` reading Possessions, four collapsibles in the ruled order with matching ids, two textareas in Possessions (the `posessions` attr names untouched) and one in Assets, no Money Ledger on the tab, `.sheet-gear-flex` a column, `.sheet-gear-textarea` 200px, no orphaned `.sheet-cash-*` CSS. Negative-tested with twelve one-edit mutants | After any Possessions tab change |
| `test_debt.js` | Executes the worker with a harness that dispatches `change:` and `remove:` events from `setAttrs`: picking a tier writes ONE `debt` ledger row and the balance follows; changing the tier edits it in place; only `debt_repayment` rows reduce Outstanding; status is derived (Paid on zero outstanding or settled); clearing removes the grant row and leaves other rows; Blood Debt and the creation lock refuse the tier and Blood Debt is locked by a tier before the lock only; a deleted grant row is not resurrected; the summary heals on open; markup, CSS and translation keys. Negative-tested with eleven one-edit mutants (`/tmp/mut_debt.py`, not kept), each failing on the expected check | After any Debt, Money Ledger choice or Blood Debt change |
| `test_major_wounds.js` | Executes the worker and fires `registerStatHandler`: Max HP is `(CON + SIZ) / 5` and Max Strain `(POW + CON) / 5`, both rounded up before bonuses, the Major Wound threshold is `ceil(max HP / 2)` with HP bonuses already in the maximum (13 max HP gives 7, 15 gives 8), the active-wound count is declared once, editable, and read by no worker code, the status checkbox still sits before its button, and both titles resolve. Negative-tested against the old floor formula and a doubled declaration | After any wound, max-HP or Wounds-panel change |
| `test_primary_xp_triggers.js` | Executes the worker and fires the real primary career XP watcher: only EDU (the one stat a primary skill pool formula reads) triggers it, a stat edit on a locked character does nothing, an EDU edit before lock rewrites the pool as `80 + EDU x 3`, and talent and lock events still total the XP. Fails on the old watcher, which ran on all eight stats. |
| `test_stat_natural.js` | Executes the worker with a change-dispatching `setAttrs`: all eight Characteristics have the STR markup (cell, augmented flag, read-only total, Natural box, flags, hidden `ct_<stat>_bonus_total`) and CSS rules, total = natural + modifier, typing rounds the natural score to 5, an unset natural score is seeded from the stored total on open, a blank sheet is not written as 0, and a modifier injected at the single `mods.str = strTotal;` line (a DEX +10) gives the total, the augmented flag, the back-calculation and limits compared with the natural score. Fails on a stat missing from the shared handler or the markup. `test_str_natural.js` keeps the arm model. |
| `test_full_rest.js` | Executes the worker and drives the real `clicked:strain_full_rest` handler: Strain refills to maximum and `strain_used_mdr` is zeroed on every `repeating_straingear` AND `repeating_strainmanual` row, a row in an unrelated section is left alone, and empty sections write nothing. Fails on the old handler, which reset preset rows only. |
| `test_skill_pool_rules.js` | Executes the worker and fires the primary-career watcher: the legacy 180 + (EDU x 2) stays on every career, stamp `skill_pool_rules` = `"2"` or `"3"` gives 80 + (EDU x 3) (`"3"` without the Human/Kitsu +20) (275 at EDU 65, 230 at EDU 50), a missing stamp stays legacy, the creation lock still blocks the write, and `initNewCharacterSkills` is the only writer of the stamp. Negative-tested with five mutants | After any skill-pool, new-character or primary-career change |
| `test_career_bundle.js` | Asserts `career_type` and `skill_points_secondary` agree with the rules, that no primary-career conversion survives, that the N/A controller precedes its targets, the CSS swap rules exist, and that over-cap entries are deliberately NOT clamped | After any career XP or skill-bundle change |
| `test_career_lockstep.js` | Pairs `careerDataMap` with the Careers-tab layers in both directions: one tab panel and ready controller per career (K1), the picker options (K2: both dropdowns, specialists in the secondary one only), one tab button (K3), the `career_<key>-u` labels (K4), CSS value rules (K5), and that `brawler` and `tactician` appear nowhere (K6). Negative-tested with seven one-edit mutants, each failing on the expected check. Takes `<html> [css]` | After adding or removing a career |
| `test_tagfetch.js` | Records the keys actually passed to `getAttrs` at runtime and asserts every `deriveWeaponTags` consumer fetches every attr `weaponTagInputs` declares; also cross-checks each entry's `attrs` against the keys its `derive` closure reads | After any tag-layer or fetch-list change |
| `test_money_ledger.js` | Executes the worker; running-total accumulation in row order, balance order-independence, blank/malformed input, empty section, single registration on the credit event, and the `afterAllSets` call site asserted against comment-stripped source | After any money ledger, ledger-relocation or credits change |
| `find_orphans.js` | AST walk (acorn) reporting `const` bindings with zero resolved references. Regex use-counting gives false negatives on names that also appear as string literals on their own declaration line (`internal === "qst"`) | Before any orphan sweep |
| `test_group_labels.js` | Every skill-group key used in a DataMap (`affected_skill_group` values and the `group:` arrays) has a non-empty `<key>-u` entry in `translation.json`, read as a sibling of the HTML. The summary builders resolve `tr(`${groupKey}-u`)` at runtime, so a missing key logs `Translation Error` on every open while the prettify fallback keeps the label looking right. Comment-stripped; negative-tested against the pre-fix `translation.json` (4 misses) and a copy with one key removed. Takes `<html> [css]` | After adding a skill group or a career talent that names a new `affected_skill_group` |
| `test_other_skill_slots.js` | The 13 free `otherskillN` slots: each of the five attrs declared exactly once outside repeating sections, both `otherSkills` calculation loops and `otherSlotCount` cover all 13, `calculateAndUpdateSkillValues` computes every slot's `_mdr`, and `initNewCharacterSkills` seeds every slot not in `skillDataMap`. Executes the worker. Negative-tested against the pre-fix file, a rename into an occupied slot, and a fix that changed only the comment | After adding, removing or renaming a free skill slot |
| `test_gear_qty_migration.js` | Executes the worker: each of the twelve gear tables declares `<x>1_qty` and `<x>2_qty` once at the top level and `<x>_qty` only inside its repeating rows; `migrateSharedGearQty` copies a stored shared value into both new attrs, resets the old one, is idempotent, never overwrites a value already on a new attr, never copies the default `"1"`, and is called from `afterAllSets`. Negative-tested with the call removed, a reverted rename, the overwrite guard dropped, and the old-attr reset dropped | After any gear-table quantity or static-row attr change |
| `test_sheet_workers_doc.js` | Parses the worker (acorn) and compares it with `Documentation/Sheet Workers.md`: every named top-level function has a section 5 row and no row names a removed one, the summary's function and `on()` counts match, and section 6 holds one W### row per `on()` site numbered 1..N. Line-range drift is reported, not failed. Takes `<html> [doc] [--rows]`; needs `acorn` | After any change that adds, removes or renames a worker function or watcher |
| `difftest_offschool.js` | Executes the worker; full 10×10 school matrix, all three write paths, career-change recompute, declaration order | After any spell Strain or arcane career change |
| `test_perk_flaw_limits.js` | Executes the Perk and Flaw watchers: two selections combined, Flaw XP capped at +10, both caps creation-only, XP frozen at `char_creation_lock`, lock flags self-heal from `afterAllSets`, the creation lock hides Perks but not Flaws, and a `requires_awakened` Flaw is closed to Mundane characters and cleared during creation. Takes `<html> [css]` | After any Perk, Flaw, Awakened-toggle or creation-lock change |
| `apply_dead_code_removal.py` | Pin-checked, CRLF-safe deletion of the Todo 10 targets (`<in.html> <out.html> --phase 1\|2`; `--pins` previews). Aborts without writing if any block count, line span or content hash differs from the file it was written against. Deleted in commit 7656ae9 and restored in the 2026-10-15 reorganisation commit | Retired with Todo 10; keep as the worked example. Running it on the post-sweep file aborts, by design |
| `test_dead_code_removal.js` | Executes the whole worker: 20 removal targets, 18 protected bindings, 16 scenarios whose ordered write logs are diffed against a saved baseline (`--save` / `--check`; `--scope phase1` for the first phase). `--phase post` runs the static checks only and passes on the current file. The `baseline.json.gz` the differential half needs is deliberately not in the repository (`Claude/Dead_Code_Removal_Plan.md` §3 says to keep it out), so `--check` has nothing to compare against until a baseline is saved from a pre-change file | Before and after any dead-code removal |

**Invocation.** The whole gate is `bash gate.sh [dir]` from the repository root (see *Files*). To run one script, run from a directory holding the three sheet files, passing paths explicitly: `node "Check Scripts/<script>.js" ghost_of_arcadia.html ghost_of_arcadia.css` for the difftests and tests, `python3 "Check Scripts/validate_presets.py" ghost_of_arcadia.html`, and `node "Check Scripts/difftest_barrel.js" ghost_of_arcadia.html --check "Check Scripts/barrel_baseline.json"` (the baseline path is a required argument, not implied). Checkers that read `translation.json` resolve it as a sibling of the HTML under test. Last full run recorded here is 2026-10-15 (sha256 `ad77b370…`, 17 difftest and test scripts); it predates the career migration and is no longer current. The sandbox gate on 2026-12-08 ran 30 scripts plus `validate_presets.py` against the Shadowblade build (`GATE_FAIL=0`), and `test_sheet_workers_doc.js` passes against the merged doc at repo HEAD `ca72bf6`. Re-run the whole gate at session start rather than trusting this paragraph. Original text: 2026-10-15 against the file with the gear quantity split (sha256 `ad77b370…`): `validate_presets.py` PASS, the seventeen difftest and test scripts above PASS (including `test_other_skill_slots.js` and `test_gear_qty_migration.js`), `test_sheet_workers_doc.js` PASS, `difftest_barrel.js` 421 cases identical to the saved baseline, `test_dead_code_removal.js --phase post` PASS.

`difftest_barrel.js` extracts its ammo button fixture from the sheet under test — do not reintroduce a literal copy (see *Test Fixtures That Copy Sheet Data Go Stale*).

**Baseline the gate against the pristine upload before editing.** Every script
above should be run against the unmodified GitHub checkout at session start, and
`difftest_barrel.js --save` needs its baseline captured from the *pre-edit*
file. A green run after a change means nothing unless the same run was green
before it — and `--check` against a baseline saved from the edited file is
tautological in exactly the way *Equivalence Proofs After the Collapse Has
Shipped* describes.

### Deferred Rules Are Data, Not Gaps

Three `weaponModDataMap` fields declare rules the sheet deliberately does not mechanise:

| mod | field | why deferred |
|---|---|---|
| `compensator` | `sa_follow_up_reduction` | needs to recognise a follow-up shot as *immediately* following the initial one — requires an API script with access to logs, initiative order and action history |
| `quick_load_system` | `reload_as_free_action` | reload economy is GM-adjudicated; the sheet models no action economy |
| `thermal_scope` | `ignores_low_light_penalty` | lighting is GM-adjudicated; the sheet models no ambient state |

These are scoping decisions, not defects, and the data stays authoritative — a future API script could mechanise any of them. `difftest_modeffects.js` reports them as `DEFER` with the rationale inline, so a later reader does not mistake them for a defect list and "fix" them by deleting the fields.

**`weaponDataMap` traits are undocumented defer, not declared defer.** Unlike `weaponModDataMap`, its traits are consumed only by `traitLabelMap` (display strings) and nothing mechanises them. Worked example, `vaultline_torchwall_hmg`:

- `ap_2_heavy_targets` — the key names the *target-class* condition but encodes the *Physical Soak ≥ 4* one. Those are two different bullets in the rules text; `ap_2_soak_4` would name the actual condition.
- It matches `trait_ap` (`startsWith("ap_")`) but not `ap_total` (`/^ap_\d+$/`), so it shows "AP (2) Heavy" in the traits list and no AP in the numeric label. Defensible, but decide whether that split is intended.
- The "one die type higher against light vehicles, drones and walkers" rule is **absent from the DataMap entirely** — not deferred, just missing.
- The source text contradicts itself: "one die type higher (2d10 → 3d10)". A die *type* step from d10 is d12, the example adds a die instead, and the weapon's base damage is 3d10 so the example does not match its own weapon. Needs an author ruling before encoding.

Proposed tool: `difftest_weapontraits.js`, asserting every trait in `weaponDataMap` either has a code consumer or a declared defer with rationale.

**Assert deferred data is present, do not skip it.** The first version used `if (!declared) continue`, so deleting the field or flipping it to `false` passed silently. Deferred fields are now asserted to hold their expected value and report `DATA LOST` otherwise — verified by flipping `sa_follow_up_reduction` to `false` and confirming the check fires.

**Strip comments in every scanner from the outset.** This trap recurred a *third* time in one session: a literal scanner matched the string quoted inside the comment explaining what it had replaced. Worse, the `strip` helper added to fix it was declared *below* its first use and threw a TDZ `ReferenceError` — in the very file whose job is catching that class of fault. Declare the stripper above its consumers.

**Run regex census checks against comment-stripped source.** A check banning `ammoType.replace(/_/g` fired on the comment explaining what it had replaced. Any "this pattern must no longer appear" check needs `js.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "")` first. The same applies to "is the map read" metrics: prose mentioning `ammoDataMap[stored]` inflated a reads counter to 2 when the true count was 0. It applies equally to **call-site assertions**: a check that `recalcMoneyLedger()` appears inside `afterAllSets` would pass on a deleted call if the comment explaining the call survived.

**A test that calls a function directly does not prove the function runs.** Deleting `reconcileAmmoTypes()` from `afterAllSets` left the reconciler test fully green, because the test invoked it itself. Assert the call site exists: `/afterAllSets[\s\S]{0,4000}?fnName\s*\(\s*\)\s*;/`. `test_money_ledger.js` uses the same guard and is negative-tested against a mutant with the line removed.

**Coverage checks must be per-scope, not "exists somewhere."** A CSS check asking whether *a* `[value="X"]` rule existed passed when one of two scopes had been missed during a rename. Check `ammo_type` and `ammo_type_mdr` independently.

**A negative test must fail cleanly, not crash.** Removing the unknown-key guard from `ammoEffects` made the sweep throw; the run exited non-zero but printed a stack trace instead of naming the offending input. Wrap per-case invocation in try/catch and report `threw on <input>`.

**Line-anchored source scanning breaks under any edit.** A checker that read fetch lists by line number reported three handlers as missing every tag attr — the preceding edit had shifted the offsets and it was reading unrelated regions. Verify coverage by executing the code and recording what it asks for, not by scanning text at remembered positions. That also survives a list becoming generated, at which point the literals it searched for no longer exist.

**Two checks reading the same source cannot cross-validate each other.** Emptying a `weaponTagInputs.attrs` list passed both `test_tagfetch.js` (which compares handlers against the generator — both derive from that table) and `difftest_tags.js` (whose harness seeds the store directly rather than through a fetch list). Neither could see it. The gap closed only by cross-checking each entry's declared `attrs` against the keys its `derive` closure actually reads, in both directions. When a negative test passes, ask whether the two sides share an input.

**A test fixture's sidecar files must travel with the mutant.** A negative test put a mutated sheet in `/tmp` and ran a checker that resolves `translation.json` as a sibling of the file under test. It picked up a stale copy and failed on missing keys — a real non-zero exit, for a reason unrelated to the mutation, which was never exercised. Copy every sidecar the checker reads into the same directory, and read what the failure actually *says* before accepting it as proof.

**When behaviour changes, assertions encoding the old behaviour become false failures.** `test_grenade_i18n.js` asserted the raw condition key appeared in the FAIL cell. Once condition names resolved to display labels it failed six times on correct output. Update the assertion to resolve its expectation the same way the code does — and add the inverse check (the cell must *not* show the raw key where a resolution exists) so the fix cannot silently regress.

**A non-zero exit is not proof the check fired.** A six-way negative test of T7/W6/W8 reported all six caught. In fact the mutation script had thrown on its first anchor and written no files at all, so `validate_presets.py` was exiting 1 on *file-not-found* six times. A missing file and a caught defect are indistinguishable from the exit code alone. Assert each mutated file exists and that the reported failure names the expected check, not just that the run failed.

**A validator helper that fails soft is worse than one that throws.** `field()` matches only `name: "quoted"`, so it silently returned `None` for the numeric `ap: 3` and the new W6 check passed on data it had never actually read. Added `bare_field()` for numeric and object values. When a new check passes immediately on first run, confirm it is reading the values you think it is.

**When adding an attr that parallels an existing one, assert write-site parity by count.** Asserting note-writes ≥ label-writes caught two paths on the first run — the `sAmmoType` summary variant and the `weapon1` reset. Reading the code had not found either.

Both validators exit non-zero on violation, so they drop into a pre-delivery gate.

### `node --check` Is Not Sufficient

`node --check` parses; it does **not** resolve identifiers. An undefined variable passes cleanly and throws at runtime. On 2026-08-01 a converted call site used `vals` where the callback parameter was `v`; `node --check` passed, the isolated unit test passed (it did not exercise call sites), and `refreshWeapon1Summary` threw on every sheet open.

**Any change touching variable references requires execution, not parsing.** Load the worker block into node with stubbed Roll20 globals (`on`, `getAttrs`, `setAttrs`, `getSectionIDs`, `getTranslationByKey`, `generateRowID`), then invoke the changed functions and assert no error. This also enables behavioural tests — firing a `change:` handler with a seeded store and asserting on the resulting writes.

**A harness that does not dispatch `change:` events cannot test watcher-driven
behaviour.** A stubbed `setAttrs` that only mutates the store means every
`change:` handler is dead code during the test, so a fix that depends on one
appears to fail — or worse, an existing bug appears to pass. Have `setAttrs`
compare against the previous value and fire the handlers registered for each
changed attr, honouring `{ silent: true }`. Without this, the subsonic mode
recompute tested as broken after it had been correctly written.

**Corollary: confirm the test exercises the path you think it does.** A seeded-store test that accidentally hits the deselect branch returns "no error" while proving nothing about the apply branch.

### Derived `const`s Must Be Declared After Their Source

The sheet worker is one long top-level scope evaluated top to bottom at load. A `const` derived from another `const` placed *above* its source throws `ReferenceError: Cannot access 'X' before initialization` (the temporal dead zone) and **takes the entire worker down** — not one broken feature, every watcher and init.

Shipped 2026-08-01: `barrelModeRestrict` (line ~30335) was rewritten to derive from `weaponModBarrelLabel`, which sat at ~32535 alongside `computeModButtons`. Verifying that the *source data map* (`weaponModDataMap`) preceded its consumers was not sufficient — the check applies to every new binding in the chain, including the ones just written.

Nothing static caught it: `node --check` passed (it parses, it does not evaluate), and all three difftests passed because they extract functions individually and run them in isolation, so declaration order never arises. Only executing the whole module reproduced the load sequence.

**After adding any derived `const`, assert declaration order programmatically** — locate each identifier's declaration line and assert source < consumer for every pair.

The same trap catches ordinary locals, not just module-level derived constants. Adding `damage: dmgStr` to the `initWeapon1ModButtons` diagnostic dump put a reference *above* the `const dmgStr` declaration inside the same callback — `ReferenceError` on every sheet open, `node --check` clean. Three TDZ faults occurred in one session and all three were caught by executing the module, none by parsing it. When inserting a reference into an existing block, check where the identifier is declared relative to the insertion point.

**A call added to `afterAllSets` needs the same order check, for a different reason.** `afterAllSets` executes during `sheet:opened`, long after the module has finished evaluating, so a function it calls cannot hit a TDZ. But its *dependencies* can: `recalcMoneyLedger` reads `SECTION`, `getSectionIDsOrdered` and `toNum`, all module-level consts, and `test_money_ledger.js` asserts each precedes it. Add the pairs to the guard test rather than reasoning about them once.

### Proving a Thing Is Absent

Three false absence claims were made in one session (2026-08-06). Each came from a search that could not have found the thing it was looking for, and each nearly redirected the session toward building something that already existed.

- **An "X is never written" claim must cover every assignment form.** A search for `x:` and `["x"]` missed `update.ac = ...` and produced a confident, wrong "Arcane Capacity is never computed". Cover `x:`, `["x"]`, `.x =`, `x =`, and computed keys — and exclude DataMap literals that merely share the name, since `ap:` matched 250+ spell AC costs and buried the real writer.
- **A `readonly` input is evidence FOR a writer existing, not against it.** It was read as confirmation of the absence claim. Computed fields are readonly *because* something writes them.
- **Search for the encoding, not the concept.** Searching `affinity`, `alignment`, `natural_school`, `primary_school` returned nothing and produced "the sheet has no school alignment". The sheet encodes it as `primary_arcane_career` — the career IS the alignment. When a concept search comes back empty, search for the control (`<select`, `data-i18n`) and the surrounding domain nouns before concluding anything.
- **Scope every count to the thing being counted.** A file-wide count of a common field name (`compatible_categories`, `damage`) says nothing about whether a specific DataMap is read. To find real reads of a map, match property access — `mapName\s*[\[.]` — against comment-stripped source.

**An orphaned aggregate is not always the user-visible half.** `money_balance` was found written by `recalcMoneyLedger` with zero markup elements, and reported as "the sheet computes a balance and shows it nowhere". True, but it was the wrong headline: `money_running_total` — the per-row Total column the player actually reads — is written by the *same* function, and was equally stale. When an aggregate and its per-row siblings share one writer, check whether the siblings are displayed before deciding which absence matters. The fix was identical either way; the framing determined whether the change looked cosmetic or necessary.

### Static Analysis of JS Scope Is Unreliable

A script that walks upward for the nearest `getAttrs(..., (var) =>` will happily match a *different* enclosing function and report a confident wrong answer. The same lookback produced a **false negative** (wrong variable) and a **false positive** (prefix bound outside the lookback window) in a single run — and separately, a forward-scanning binding collector returned the *earliest* rather than the nearest binding, manufacturing a divergence that did not exist and leading to a redundant `overrides` argument being shipped.

Two rules follow. Resolve bindings by scanning **backward** from the use site, stopping at the enclosing function boundary. And confirm every result against the actual line before acting on it — a prover that has been wrong once must be re-verified, not trusted because it agrees with the previous run.

### Designing a Validator Check

A check that fires on hundreds of pre-existing instances is **worse than no check** — it trains everyone to ignore the output. The first duplicate-declaration rule flagged 197 instances; narrowing to the precise failure signature (hidden + visible + disagreeing defaults + never written) reduced it to 2, both real bugs.

**Negative-test every new check against the actual bug that motivated it**, and reconstruct the true pre-fix state to do so. A first attempt at negative-testing D1 reinstated the duplicate declaration but not the missing seed; the check correctly did not fire, which proved nothing. Only with both conditions restored did it catch the original defect.

**Attrs written through a computed name are invisible to a textual search.** After the button consolidation, `D1` reported `weapon1_mdr_range_band` as never written — a false positive, because the generated writer emits `[attr]: val` where `attr` comes from `weaponPresetAttrRep`/`W1`. The check now also treats any CORE name appearing in `weaponToggleFamilies` or `weaponPresetAttrDefaults` as written. When a static check fires on code you know is correct, fix the check.

**Verify the mutation actually happened.** A later negative test of T4/T5 reported PASS on both mutated files — because the harness read the CRLF source without `newline=""`, so Python translated the line endings and the `\r\n` patterns matched nothing, leaving the files byte-identical to the original. Always assert the mutation took effect (key count, substring presence) before interpreting the check's verdict.

**D1 does not cover visible+visible duplication; `D2` does (added 2026-10-15).** D1 requires a hidden twin with a disagreeing default, which is the dangerous *silent* case. Two fully visible rows sharing one attr set — found 2026-08-17, `otherskill11` declared in both the Perform and Tradecraft skill groups — is a different defect: both render, both edit the same value, and typing in one changes the other. `D2` flags any attr declared on more than one visible text, number, select or textarea within one scope (the top level, or a single repeating fieldset), and any checkbox or radio that repeats the same `value`. Scopes come from one shared `walk_scopes()` that walks fieldset depth and serves both D1 and D2. D1 used to match `repeating_\w+`, which cannot match a hyphenated section (`repeating_inventory-item`, `repeating_inventory-item-appl`), so those inputs were filed under the top level: a real twin in them was reported under the wrong scope name, and attrs shared between the two hyphenated sections could have combined into a false hit. Fixed 2026-10-15; negative-tested with a hidden+visible twin inside `repeating_inventory-item` (now reported under that scope) and a visible duplicate inside `repeating_inventory-item-appl`. Exemptions live in `D2_EXCEPTIONS` and are self-clearing like `C1_EXCEPTIONS`: an entry that stops duplicating fails the check. Eleven are deliberate display mirrors (`ac`, `dex`, `dodge_mdr`, `unarmed_mdr`, `strain_max`, `vitality_max`, `total_skill_points_spent`, `primary_career_spell_xp_total`, `xpledger_skill_point_gain`, `xpledger_spells_cost`, and `strain`, editable in both places). `primary_career_skill_points` is read-only on Careers but an editable base on the Ledger until the 3.0 rules redo. `repeating_skillsmdr.skill_mdr` is an editable input plus its readonly roll-cell twin. The `bg_*_mdr_checkbox` family and `char_creation_lock` repeat deliberately. The twelve `*_qty` defects D2 first found (the two static preset rows in each gear table shared one quantity attr) were fixed the same day by renaming to `<x>1_qty` / `<x>2_qty` with `migrateSharedGearQty`; `D2_EXCEPTIONS` no longer lists them. Negative-tested against the pre-fix sheet (5 hits on `otherskill11`), the rename-to-12 attempt (5 hits on `otherskill12`), a fresh `otherskill13` twin, a same-value checkbox, and an exception whose target was renamed. The first attempt at fixing `otherskill11` renamed the row to `otherskill12`, which already existed, so the duplicate merely moved; **before renaming a duplicate, check that the target name is unused** (`grep -c 'name="attr_<new>_'`).

### Hand-Maintained Link Tables Need a Lockstep Check

`weaponModBtnAttr` is the only hand-maintained link between `weaponModDataMap` and the sheet, and `computeModButtons` iterates the **link table**, not the map. Every way of breaking it is silent:

- a map entry with no link is never consulted — the mod simply does not exist
- a link whose attr has no HTML element writes to nothing
- a renamed attr leaves the worker writing the old name while CSS keys off the new one

**A generator nobody calls provides no protection.** `weaponTagAttrKeys` is built from `weaponTagInputs` and its own comment says it is "generated, so it cannot fall behind the table". It had zero callers — every handler kept a hand-written `getAttrs` list instead — and one of those lists had already fallen behind by one attr. `initWeaponComputedAttrs` did not fetch `weapon_trait_silent_mdr` while writing the tags display, so on every sheet open a silenced weapon lost its Silent tag until a control was touched. When a helper exists to prevent drift, check that something actually calls it; the comment is not the mechanism.

`traitLabelMap` is the second such table: it is the only link between a weapon's traits and what the player sees, and a renamed trait falls through `traitLabelMap[t] || t` to render the raw key in the traits list. Silent, and exactly what a vocabulary rework invites. `T7` asserts bidirectional coverage — 48 traits, 48 entries at the time of writing.

Checks `M1`-`M4` in `validate_presets.py` cover all four layers: link key exists in the map (M1), map entry has a link (M2), both `attr_weapon_*` and `attr_weapon1_*` elements exist (M3), and a CSS `[value=]` rule targets the attr (M4).

Note the scope prefixes: the apply path writes `prefix + attr`, so the elements are `attr_weapon_btn_*` and `attr_weapon1_btn_*`, never the bare attr name. A first version of M3 checked for the bare name and fired on all 13 entries — the "fires on everything" antipattern, and a signal that the checker's assumption was wrong, not the code.

### Read Every Orphan Before Removing It

`find_orphans.js` reports bindings with no resolved references; it does not
tell you *why*. Two of eleven in the 2026-08-06 sweep were nearly
misdiagnosed:

- `bgLimiterRegistered` sits beside `registeredSkillHandlers` and `talentSummaryRegistered`, both of which are consulted, so it read as "the background limiter has lost its re-entry guard" — a real defect. It has not: `registerBackgroundSkillLimiterV2` guards with the boolean `BG_LIMITER_V2_REGISTERED` twelve lines above, and the `Set` is a superseded earlier form.
- `slots` is declared six times across the worker and a file-wide count reports 52 uses. Only the declaration inside `initWeaponComputedAttrs` is unused, because `computeModButtons` takes the entry rather than the slot list.

**Unreferenced is not the same as dead — check the rules text.** A binding can
be unreferenced because a feature is unfinished, or because it is a copy-paste
of a mechanic that does not apply where it was pasted. `skillToXP` in the
primary-career XP watcher read `primary_career_skill_to_xp` and discarded it,
while the secondary-career version subtracts its equivalent. That looked first
like dead code, then like a live accounting bug, and was in fact neither: the
rules grant the 20-point skill bundle and its 1:1 Talent XP conversion only when
a career is taken as **secondary or later**, so no primary control was ever
built and the attr is never written. The correct fix was to remove the watcher,
the fetch entry and the local *together*, justified by the rule — not to sweep
one unused variable and leave the other two behind with nothing to explain them.
Before removing an orphan, ask what feature it belonged to and whether the rules
say that feature should exist there.

**Delete the local, not the watcher.** `iage`, `iedu` and `iwound` were parsed
and never read, but `age`, `edu` and `major_wounds` stay in
`registerStatHandler`'s watched array — the handler must still re-fire when
they change even though it does not read those parsed values.

**A multi-line declaration needs statement-level deletion.** One `talentSkills`
was a fourteen-line `.filter().map().filter()` chain; a line-at-a-time sweep
that asserts single-line `const` will refuse it. Scan to the terminating
semicolon at depth zero.

**`find_orphans.js` scans `const` only.** Write-only `let` locals (`picked5`,
`picked10`, `picked15`) are invisible to it; run ESLint `no-unused-vars`
(`vars: "all"`, `sourceType: "commonjs"`) over the extracted worker as well.
ESLint does not chase chains: a function called only by an orphan
(`getAllTalentSkills`) appears once its parent is gone.

### Check What the Existing Aggregates Already Express

Before adding tracking, find out what is already tracked. The Skill→XP
conversion looked like it needed a separate "unspent bundle points" counter to
stop a player spending the same twenty points twice. It does not:
`total_skill_points_remain` is

```
primary + personal + secondary + ledgerGain + ledgerGainRoll
  − ledgerLost − spent + perk_linguist_sp
```

where `ledgerLost` sums every row's `secondary_career_skill_to_xp`. The
conversion already debits the same pool the skills are bought from, so a double
spend surfaces as a negative remainder. The only case the aggregate cannot
express is a career with **no** bundle at all, which is why the fix narrowed to
enforcing the Specialist zero and left over-cap entries alone.

The same reasoning ruled the Cash field redundant on 2026-08-18: the Money
Ledger's running total already reports available credits, so a second hand-typed
balance is a duplicate representation with no reconciliation between the two.
The field was removed from the sheet on 2026-12-09; see *The Money Ledger and
Credits*.

**A deliberate absence needs an assertion too.** `test_career_bundle.js` asserts
that no clamp exists on the over-cap case, so the decision is recorded in the
suite rather than in a commit message nobody re-reads. `test_money_ledger.js`
asserts that the balance is **order-independent**, which is the property that
made row placement a cosmetic question rather than a correctness one — if it
ever stops holding, the reasoning recorded in the retirement commit stops
holding with it.

### Test Fixtures That Copy Sheet Data Go Stale

`difftest_barrel.js` held its own literal copy of the ammo button values. When the stored values were renamed, its `self active` seed planted a value the handler no longer recognised, so every toggle-off case reported as a behaviour change when only the fixture was wrong — 12 false diffs that looked exactly like a real regression.

**Extract fixture data from the file under test.** Where the fixture object is serialised into a generated runner (as `OTHER` is), extraction cannot live inside the object literal — an embedded IIFE ends up in the runner with its escapes mangled. Extract in the main process and interpolate: `btns: ${JSON.stringify(AMMO_BTNS)}`, exactly as `TOGGLE_FAMILIES` already does.

This is the duplication-drift rule applied to the test suite. The suite is not exempt from it.

### Equivalence Proofs After the Collapse Has Shipped

Once a collapse has shipped, the original code is gone, and a differential written against the current file compares the new code to the source it now reads. That is tautological, and it looks like a passing proof.

Two legitimate options:

1. **Recover the pre-change revision** (`git show <rev>:ghost_of_arcadia.html`) and run old-vs-new over a swept input matrix.
2. **Transcribe the pre-change logic verbatim into the test** as the canonical reference, the way `difftest_tags.js` does. This is an independent restatement, not a second read of the source. `difftest_ammo.js` uses this form.

`difftest_ammo.js` was originally written to scrape the hardcoded literals and compare them to the map. That is the correct shape *before* wiring. The moment the literals were replaced the test had to be rewritten — expect this, and budget for it, whenever a difftest's job is to prove a duplication is safe to remove.

**Assert intended divergence precisely, not as "differs".** The ammo display name changed from a key-derived string to `tr(name_key)`. The test asserts the new value *equals the resolved translation*, with `getTranslationByKey` stubbed from the real `translation.json`, so a missing key falling back to the raw key string fails. "It changed" would have passed.

### Byte-Level Edits

`assert count == exp` on every replacement caught three wrong-target edits in one session, including a 4-tab pattern that matched as a **substring** inside a 5-tab line — which happened to be the one call site needing different handling. Anchor on the preceding newline or a following distinctive line when a pattern could match at multiple indent depths.

Regex replacement across a CRLF file needs the same line-ending discipline as `str_replace`: a `\n` in a replacement string silently introduces a bare LF. Always re-check `bare LF == 0` after any regex-based edit. Note `Claude.md` itself uses **LF**, while the three sheet files use **CRLF**.

The substring trap **recurred on 2026-08-06 in a new form**: an edit added a line to a 5-tab site, and the *next* replacement's 4-tab pattern then matched twice — once as a genuine site, once as a substring of the line just edited. The count was 1 before the earlier edit ran and 2 after. **Anchor indent-sensitive replacements on the preceding newline** (`CR + '\t\t\t\t...'`) by default, not after the assert fires.

Do not use `sed -i` to edit an edit script. A complex `sed` pattern mangled two lines mid-session; anything containing quotes or backslashes needs `str_replace` or a Python rewrite.

**A cleanup commit must be verified as deletions only.** `git diff --numstat
<parent> -- ghost_of_arcadia.html` should read `0  N`. On 2026-10-15 a
hand-applied sweep was committed as 28 insertions and 28 deletions because the
removed lines had been replaced with blank lines: the file kept its line count
and the pins the harness had been run against no longer fitted. Hash the working
file before and after each phase and compare it with the hash of what was tested.

---

