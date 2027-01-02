## HTML Architecture

### Structure Overview

```
<!-- Roll Templates (top of file, before sheet HTML) -->
<rolltemplate class="sheet-rolltemplate-*">...</rolltemplate>

<!-- Sheet HTML -->
<div class="sheet-layout">
    <!-- Top Section: Ghost Info + Characteristics -->
    <!-- Tab Navigation -->
    <!-- Tab Panels: Skills, Combat, Gear, Talents, Backstory, etc. -->
    <!-- NPC Section -->
</div>

<!-- Sheet Workers -->
<script type="text/worker">
    // DataMaps
    // Helper functions
    // Preset apply functions
    // on() event watchers
    // Init functions
</script>
```

`Documentation/Archive/GoA_UI_Framework.md` is the 2026-08-17 structural map — every region, every tab,
line ranges, column sets, and the repeating-section inventory (64 fieldsets
across 19 tabs) — and the analysis the UI restructure rulings came from. It is
not maintained (archived 2026-12-21): read the sheet for the current layout, and use the
snapshot only for the reasoning behind the restructure.

### Naming Conventions

- Sheet attribute inputs: `name="attr_snake_case_name"`
- CSS classes: `sheet-` prefix for all custom classes (Roll20 requirement)
- Repeating section fieldsets: `class="repeating_sectionname"`
- Repeating attribute keys inside a fieldset: no prefix (Roll20 prepends automatically)
- IDs: only used for checkbox `for`/`id` pairs; use descriptive snake_case

### Tab Bar Geometry

The main bar is three rows of six (Kameron, 2026-12-23; built for Todo 24 step
e), each its own `<div class="sheet-tab-buttons sheet-tab-row">`: **Play**
Skills, Tracker, Combat, Gear, Vehicles, Spells; **Character** Choice Summary,
Ancestry, Background, Careers, Perks & Flaws, Backstory; **Assets and records**
Ledger, Lifestyle, Possessions (`act_inventory`), Cybertech, NPCs, Change Log.
Every row stays a later sibling of the tab and Awakened controllers, so the
`~ .sheet-tab-buttons button[name="act_x"]` rules still reach every button.

`.sheet-tab-row button` is `max-width: calc(100% / 6)`, a sixth of the row
(139.66px of the 838px bar). The shared `.sheet-tab-buttons button` rule keeps
`flex: 1 1 100px; min-width: 100px; max-width: 104.75px`, because the career
and tracker sub-tab bars use the same class; change the row rule, not the
shared one, for the main bar. The container is `justify-content: flex-start`,
so a row with a hidden button gets shorter on the right instead of spreading.

One tab button hides at runtime: `act_spells`, when `attr_awakened_css` is
`"0"`. It sits last in the Play row so the hide only trims the row's end. No
button hides at the Character Creation Lock: Perks and Flaws stay visible
(ruled 2026-12-19). Where a hiding button sits in its row is a layout decision,
not an arbitrary one.

### Theme System

Four themes are supported via CSS custom properties:

- `dark` (default)
- `light`
- `cyberpunk`
- `ancestry` (dynamic — changes based on selected ancestry)

All colors must use CSS variables defined in `:root` and overridden per theme block. **Never hard-code hex values** in layout rules; always reference a variable.

### Collapsible Sections

Pattern:
```html
<input type="checkbox" class="sheet-top-collapse" id="section_collapse" name="attr_section_collapse" value="1"/>
<h4 class="sheet-section-head-collapsible">
    <span data-i18n="section_label-u">Label</span>
    <label class="sheet-top-collapse-hit" for="section_collapse"></label>
</h4>
<div class="sheet-section-body">
    <!-- content -->
</div>
```

The three must be siblings, inside a `.sheet-tab-content`. **One pair of rules collapses every such section on every tab** (design reuse review D6, 2026-12-22): `.sheet-tab-content input.sheet-top-collapse:checked ~ .sheet-section-body` hides the body and `… ~ h4 .sheet-top-collapse-hit::after` shows "+". Write no tab-scoped copy for a new section: the eight copies it replaced had missed the Vehicles tab, whose three sections never collapsed. The `.sheet-tab-content` in the selector keeps it above the ancestry and career tiers' `display: flex` body rules; a new body rule must stay below it in specificity. The top two-column block nests its body one level deeper and keeps its own rule; the Summary tab's drawers are a different design. `test_collapse.js` checks all of this.

### Ancestry Talents Are a Four-Layer Feature

Any ancestry talent **add, rename, or removal** touches all of the following. Missing any one produces a silent partial failure:

1. **DataMap** — the entry under `ancestryDataMap[race].talents` (tier, then key), plus every `prerequisite` array that references the key, plus the parent ancestry entry's `source` version/date.
2. **HTML** — the main talent row in the ancestry tab, placed by its shown name within its tier, and the tracker row by shown name within its cadence (a rename that keeps the key still moves both rows; `test_list_order.js`) (plus tier index comment and any `sheet-talent-prereq` spans naming the key), and, for `usage_limit: "session"` talents, the tracker row (`attr_show_{race}_{key}` hidden input + `sheet-tracker-item` div + tracker index comment).
3. **translation.json** — `talent_{race}_{key}-u` and `talent_{race}_{key}_rules-u`.
4. **CSS** — the per-talent visibility selector in the `/* Racial Talent Tracker - {Race} - Session */` block: `input[name="attr_show_{race}_{key}"][value="1"] ~ .sheet-{race}-{key-with-dashes}`. **The tracker row will never display without this rule**, no matter how correctly the JS writes the `show_` attr.

All sheet worker logic (watchers, XP, enables/locks, tracker mirror) is generic over DataMap keys — no per-talent JS exists or should be added.

---

## CSS Rules

- All CSS variables are defined in `:root`.
- Variables follow `--cs_category_description` naming.
- Theme overrides go in their respective theme block (`:root.sheet-theme-dark`, etc.).
- Tab indentation only, and each line one tab deeper than the bracket, tag, `{{#block}}` or rule that contains it. `Check Scripts/test_indentation.js` (in the gate) fails on a space in the leading whitespace and on a wrong depth, in the markup, rolltemplates, worker and CSS alike; only the text inside comments, template literals and multi-line strings may hold spaces. Match the depth of the surrounding code when adding a line, and let `.editorconfig` set tabs in the editor.
- Group variables by logical category with inline comments.
- Never duplicate variable definitions.
- Keep layout constants (border-radius, font sizes, row heights) as variables, not magic numbers.

### CSS Section Boundaries

The CSS file is divided into named sections with start/end markers, e.g.:

```css
/* ------- Combat - Start ------- */
/* ------------------------------------ Combat - End ------------------------------------ */
/* --- Vehicles - Start --- */
/* --- Vehicle - End --- */
```

**Always read the surrounding section markers before inserting any CSS.** Insert rules inside the correct section only. Never add vehicle CSS to the Combat section, gear CSS to the Vehicle section, etc. The Combat fieldset reset block (inside the Combat section) is Combat-only — vehicle and new gear fieldset resets belong in their own sections.

**When a feature moves between tabs, its CSS moves with it.** Relocating the
Money Ledger to the Lifestyle tab (2026-12-09) moved its `.money-*` rules out of
the `/* Gear and Inventory */` block and into the Lifestyle block; leaving them
behind creates orphaned styling in a section that no longer contains the
feature. `test_debt.js` asserts the rules sit inside the Lifestyle section.

### Val+Roll Pattern (sheet-val-roll-static)

When a row needs to display a numeric value that is also clickable to roll, use the existing `sheet-val-roll-static` wrapper — do **not** create separate value and button columns:

```html
<div class="flex-cell some-val-column">
    <div class="sheet-val-roll-static">
        <input type="text" name="attr_some_val_mdr" readonly/>
        <button type="roll" name="roll_some_check" value="..."></button>
    </div>
</div>
```

The CSS for `sheet-val-roll-static` already makes the button `position: absolute; opacity: 0` covering the full cell — the value is visible, the button is invisible but intercepts all clicks. The column cell needs `position: relative`. No separate button column is needed.

**Gear tab Price column (Todo 17, 2026-12-18).** Every Gear tab section is Item, Rarity, Equipped, Qty, Price, Effect, totalling 813px; Price is 64px and came out of Effect (535px to 471px), or out of Item in MedTech and Strain Compounds (185px to 121px). Preset rows show `gearPriceText(entry)` in a read-only span (`attr_<sec>_price`; `_price_mdr` in MedTech, Strain and Pharma, which suffix their preset attrs); manual rows have a typed number `attr_<sec>_price_mdr`. Display only: nothing reads it, and the Money Ledger is deliberately not connected (Todo 33, on hold).

### Tooltip Pattern

The gear tooltip pattern uses two nested divs inside `sheet-skill-tooltip has-notes`:

```html
<div class="sheet-skill-tooltip has-notes">
    <div class="sheet-skill-tooltip-preview"><span name="attr_x_preview_mdr"></span></div>
    <div class="sheet-tooltip-bubble"><span name="attr_x_mdr"></span></div>
</div>
```

**Critical:** The bubble class is `sheet-tooltip-bubble` (no `skill-` prefix). Using `sheet-skill-tooltip-bubble` has no CSS hover rule and the bubble will never appear. The preview div uses `sheet-skill-tooltip-preview`.

For the preview to fill its container width, the tooltip and its container need:

```css
.ui-dialog .tab-content .charsheet .SECTION-effect .sheet-skill-tooltip { display: flex; width: 100%; min-width: 0; align-items: stretch; }
.ui-dialog .tab-content .charsheet .SECTION-effect .sheet-skill-tooltip-preview { flex: 1 1 0; min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.ui-dialog .tab-content .charsheet .SECTION-effect .sheet-skill-tooltip-preview span { display: block; width: 100%; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
```

**Never truncate preview text in JavaScript** (no `substring`, no hardcoded `"…"`). CSS `text-overflow: ellipsis` handles all visual clipping. Truncating in JS hides the full value from the DOM and makes debugging impossible.

---

**Note-only variant (Ammo Loaded box, 2026-12-18).** When the box is narrow and only a hover note is wanted, the bubble is the attr span itself: `<div class="sheet-skill-tooltip sheet-ammo-tip"><input .../><span class="sheet-tooltip-bubble" name="attr_x_note"></span></div>`, with no `has-notes` class. Show it with `.sheet-ammo-tip:hover .sheet-tooltip-bubble:not(:empty)`, so an empty note (standard ammo) never shows a bubble. Anchor it with `right: 0` and mirror the two arrow pseudo-elements when the box sits at the right edge. The bubble has `pointer-events: none`, so `elementFromPoint` cannot test it; screenshot instead.

## Sheet Workers (JavaScript)

The general rules behind every section below, with the checks and tests, are in the `roll20-sheet-workers` skill (`references/patterns.md`). This part keeps how the GoA sheet applies them: the reference implementations, the incidents, and the tests that guard them.

### Patterns

- All sheet workers live inside `<script type="text/worker">` at the bottom of the HTML.
- Use `const` and arrow functions throughout.
- DataMaps are declared at the top of the script block.
- Helper/apply functions follow DataMaps.
- `on()` event watchers follow helpers.
- `on('sheet:opened', ...)` init calls go at the very end.
- **On-open behavior belongs in `afterAllSets()` as explicit named-function calls** — never register `sheet:opened` handlers inside `bootstrapGlobalWatchersOnce` (that function itself runs during `sheet:opened` dispatch, so handlers registered there never fire).

### A Computed Attr Whose Only Writer Is a `change:` Handler Goes Stale

Found 2026-08-18 in the Money Ledger: `recalcMoneyLedger` writes every row's `money_running_total` plus `money_balance`, and was registered on `change:money_credit`, `change:money_debit`, both reorder attrs and `remove:`, with no on-open call. Stored rows showed blank Total cells until a row was touched. The fix was a call in `afterAllSets`. Same family: `modes_available` (*One Attr, Two Independent Restrictions*) and *Init Parity Between Parallel Scopes*.

### Repeating Section Pattern

Read rows with `getSectionIDs` and one `getAttrs` over all row keys. Where row order matters (any running total), use the sheet's `getSectionIDsOrdered`, which reads `_reporder_repeating_<section>` and appends any IDs not listed in it.

### Preset Apply Pattern

When a `<select>` preset is chosen, an apply function reads from the relevant DataMap and calls `setAttrs()` to populate related fields. The Gear tab's 17 preset sections share one: `applyGearPreset(section, prefix, presetKey)` reads the section's entry in `gearPresetSections`, whose `fields(entry)` returns every owned attr (blanks for no entry), and writes them for the repeating row (`prefix`). Every Gear and Armor row is an added row: the two fixed rows twelve sections and Armor had moved into added rows on 2027-01-01 (Todo 190, `migrateFixedGearRows`). `initGearPresets` re-applies them on open and `registerGearPresetWatchers` registers the selects' watchers (Todo 108, 2026-12-28; template Step 5). The vehicle, weapon, cyberware and lifestyle presets keep their own `applyXxxPreset(prefix, key)`.

```javascript
clothing: { map: clothingDataMap, repeating: "repeating_clothinggear", preset: "clothing_preset", fields: gearEffectFields("clothing") },
```

### Free Skill Slots

The thirteen free-text skill slots `otherskill1`..`otherskill13` are limited by **three independent literals** in the worker: the `Array.from({ length: 13 }, …)` loop in `calculateAndUpdateSkillValues`, the same loop in the skill handler registration, and `otherSlotCount` in `initNewCharacterSkills`. Add a slot and all three move, or the new row renders and never computes (this is how `otherskill12` went uncomputed). The slots are a temporary stopgap for adding a skill in the right section until that section is updated, and Etiquette (Ancestries) deliberately has none, since each etiquette row belongs to one of the eight ancestries. A slot whose key exists in `skillDataMap` (`otherskill3`, Language (Other)) is handled there and skipped by these loops. `test_other_skill_slots.js` asserts all of it.

Adding a skill (Science (Alchemy), Todo 65, 2026-12-23) touches more than `skillDataMap`, and a missed place fails quietly: the `skillDataMap` entry (inside its group's block); the Skills tab row (checkbox, notes bubble, Bs, SP, total and a roll titled `@{<skill>_txt}`), placed by label within its section; the `<skill>_txt` name in `applyTranslationsOnOpen`'s list; the `-u`, `-r-txt` and `_desc-u` keys; an option in every skill pick select of its group (the ancestry picks, the Mundane bonus and the Lifestyle training pick; some lists leave out skills another talent covers, as Draevi Knowledge Made Practice leaves out the Marks of the Road skills); and every background and career whose book list names it or its family ("Science (choose one)"), in the entry's skills and its exclusive set, with a checkbox row in that background's or career's block, or, for a set, an option in its skill choice row's select and a hidden tick and lock inside the row (Todo 127; careers and backgrounds alike; a set of a new family also needs its `skill_choice_<family>-u` placeholder key, "— Family —"). The totals need no new code: `calculateAndUpdateSkillValues` and the watchers are driven from `skillDataMap`. `test_changelog.js` counts the Background tab's skill checkboxes (the rows' own boxes excluded), so a new background skill raises that count. `test_alchemy_skill.js` is the worked example.

Moving a skill to another group (Anthropology and Archaeology from Science to Knowledge, Todo 65, 2026-12-23) changes the pick lists it appears in, and a pick saved under the old category then names a Skill its list no longer offers: Roll20 shows that select blank, and before the creation lock the Mundane bonus drops the Skill. `reconcileSkillPickGroups` runs on open and moves every ancestry pick, the Mundane bonus and every Lifestyle training row to the category `skillPickCategory` gives its Skill, so a later group move needs only the data change. A skill taken off a career's list leaves a tick with no row to untick it: name it in `RETIRED_CAREER_SKILLS` and `reconcileRetiredCareerSkills` clears it on open with a By Sheet Career row (item 61's career skill list changes can reuse it). `test_skill_group_move.js` covers both.

The custom skill rows at the bottom of the Skills tab (`repeating_skillsmdr`) are the same row in a repeating section since 2026-12-22: T (`checkbox_mdr`, Roll20's default value kept so old ticks stay ticked), name, Bs (`skill_base_mdr`, always 0), SP (`skill_sp_mdr`) and Val (`skill_mdr`, read-only, under the roll). `calculateAndUpdateSkillValues` reads the section itself and adds the SP to Skills Spent, and `registerSkillHandler` watches the SP and row removal. Before then the row had one typed box, `skill_mdr`; the calculator copied it into an empty SP box once, flagged by `custom_skills_sp_migrated`. `test_custom_skill_rows.js` asserts it.

### Debug Output in the Worker

The worker's console output goes through six helpers declared beside its five flags (Todo 163, 2026-12-28; the rules are in Claude.md, *Debug Output*): `dbgWatch` first in every in-place watcher, `dbgStart` first in every on-open function and every function a watcher passes by name, `dbgTrace` for a reported step, `dbgValue` for what was read or written, `dbgValuesOn()` around a dump that costs work, and `dbgPerf` for the open timings. `debug_on` is the master switch; `debug_on_perf` stands apart from it. Faults are `console.warn`, unguarded. A check script that evaluates only a slice of the worker must define no-op `dbg*` stubs, or the slice throws a ReferenceError at its first debug line (`test_alteri_masks.js`, `test_spell_roll_fields.js`, 2026-12-28). `test_debug_output.js` holds the rules.

### i18n in Sheet Workers

Every user-visible string a worker writes goes through the sheet's `tr()` helper (general rules: the `roll20-i18n` skill):

```javascript
const tr = (k) => (k && typeof getTranslationByKey === "function") ? (getTranslationByKey(k) || k) : (k || "");
```

That covers condition labels (`tr("vehicle_condition_operational-u")`), speed and category display maps (`tr("vehicle_speed_fast-u")`), fallbacks (`tr("any-u")`) and any computed display string written with `setAttrs`.

**Renaming a skill's label is two keys, not one.** The Skills tab and every dropdown show `<key>-u`; the chat card's skill name is the `<skill>_txt` attr, which `applyTranslationsOnOpen` writes on every open from `<key>-r-txt` (falling back to `<key>-u`). Change both, keep the HTML fallback text equal to the new `-u` value, and leave the key, the attrs and the `skillDataMap` entry alone (the Legacy Internal Names rule). The Skills tab was laid out for one line per skill name; a longer label is checked in the sandbox, or offline only at Roll20's font size (the labels inherit it; see `roll20-sheet-testing`). Example: Todo 65's labels, 2026-12-23, `test_skill_labels.js`.

### HP / State Preservation on Init

Reference implementation: `initVehiclePresets` fetches `vehicle_hp_current` with `vehicle_preset` for each `repeating_vehiclegear` row and calls `applyVehiclePreset(p, key, hasHp)`; the apply function takes `preserveHp = false` and sets HP only when `!preserveHp`.

### Attr Migration Pattern (renamed/removed DataMap keys)

The general pattern (idempotent by construction, non-silent `setAttrs`, recompute in the callback) is in `references/patterns.md` of `roll20-sheet-workers`. GoA reference implementations:

- `migrateRetiredAncestryTalents` (the 2026-07-04 talent renames): also transfers the `show_` and `used_session_` tracker state, and recomputes with `updateTalentEnables(race)` in the `setAttrs` callback. Called from `afterAllSets` in `initializeSheetOnOpen`.
- `reconcileWeaponPresetSlots` (2026-08-01): options moved between preset selects. Run `validate_presets.py` before delivering any such move.

`cash` and `spending_level` were ruled retired 2026-08-18 with no migration, on the ruling that both are free-form leftovers and all money is already in the ledger. The markup was removed 2026-12-09 (see *The Money Ledger and Credits*), so the attrs are orphaned in the Roll20 store for existing characters, harmless and unreachable; that commit body names them so a later export is not mistaken for a defect.

---

### Roll20 Render Behaviour — Unmatched `<select>` Values

Roll20 does not write back a select value that matches no option, and no `change:` fires (verified 2026-08-01 across two full sheet-open logs with zero change events and intact attrs). The general rule, and what follows for button attrs and tab controllers, is in `roll20-sheet-workers`. GoA instances:

- Button-driven attrs: `retiredAmmoKeyMap` / `reconcileAmmoTypes` (2026-08-06) repair retired ammo keys on open; no deadline applies.
- `attr_selected_tab` and the other CSS tab controllers: prefer an alias rule to a reconciler (see *Legacy Internal Names Behind Current Labels* in Claude.md).
- **Two-attr toggles move in lockstep.** The ammo handler writes `{type: val, active: "1"}` or `{type: "standard", active: "0"}`; there is no reachable "selected but switched off" state. Still gate every reader on `active === "1"`.

### Owned-Attr Sets Must Be Generated, Not Hand-Maintained

As of 2026-08-01 the weapon apply path wrote 50 attrs while the skill-change clear covered 15 and the deselect path covered 0. The reference implementation is now `weaponPresetAttrDefaults`, with these GoA zero values beside the general ones: `"10"` for `mode_num` (SS, the ×1 multiplier; `"0"` would zero the fire-mode term) and `"zero"` / `"—"` for the CSS sign controllers and display placeholders. The seven damage fields are derived, so not listed. `weaponstrain_mdr` is player-owned: seeded, never reset.

**`weaponPresetAttrDefaults` does not reach every apply site.** There are two shapes in the file:

- `setAttrs(Object.assign(buildWeaponPresetBlank(scope, prefix), {...}))`: defaults flow through automatically.
- `setAttrs(Object.assign(clearOthers, strainSeed, baseDmg, effective, {...}))`: never touches the blank builder, so a new entry in the defaults map is never written here and an **explicit clear is required**.

Adding an owned attr means checking which shape each apply site uses, and asserting the explicit clear exists.

### Check for an Existing Watcher Before Registering a New One

On 2026-08-07 a mode recompute was registered on `change:weapon_ammo_type_mdr change:weapon_ammo_active_mdr`, which already had a handler doing the label, note, AP and effective-damage writes. Folding it into that handler's `setAttrs` callback removed the duplicate and guaranteed it reads committed values. `test_money_ledger.js` asserts exactly one handler on the credit event for the same reason, and the GoA harnesses keep every handler per event.

### Resolve the Firing Element From `eventInfo`

The weapon preset watcher resolved its key through a fixed `||` precedence chain and identified the active slot by value comparison, so a stale value in an earlier slot could hijack resolution and clear the select the user had just used. It now reads `eventInfo.sourceAttribute` and `eventInfo.newValue`.

### Init-Only Seeding Misses Rows Added Mid-Session

GoA seeds player-owned row attrs on both the `initXxx` path and the preset apply watcher, guarded on empty.

### Init Parity Between Parallel Scopes

`weapon1` and `repeating_weaponsmdr` hold the same data under different attr names, and each has its own `init` function. Twice in one session a self-heal existed in one and not the other:

| attr | repeating | weapon1 (before) |
|---|---|---|
| `modes_available` | recomputed via `updateCapCounter` | never — kept a stale barrel cap |
| `damage_numdice` / `_dicesize` / `_bonus` | `parseDamageString` per row on open | never — stayed 0 until the field was edited |

The damage gap was spotted from a console log asymmetry: four `[parseDamageString] prefix:` lines for the four repeating rows and none for the static row. The deliberate delegation: weapon1 leaves 16 summary attrs to `refreshWeapon1Summary`.

### Parallel Section Functions Must Be Parameterised, Not Duplicated

`recalcWeaponManualSmartlink` and `recalcWeaponSmdrSmartlink` were two ~83-line functions, byte-identical once the section name was normalised (`"repeating_weaponmanual"` and `"repeating_weaponsmdr"`), with a 20-key fetch list each. Merged to `recalcWeaponSmartlink(section)`; the old names remain as one-line wrappers.

### One Attr, Two Independent Restrictions

(Since 2027-01-02 only a Slug Barrel caps the modes; the Silencer and Suppressor caps below are how it was when the lesson was learned.)

`weapon_modes_available_mdr` carries the barrel cap (Silencer → SS only, from `barrelModeRestrict`) and the rounds-remaining gate in `updateCapCounter` (FA needs ≥3, BF ≥2). Each writer rebuilt the attr from `modes_base`, the weapon's unrestricted list, so whichever ran last discarded the other. Symptom: fitting a Silencer to an SA-only Handgun correctly showed SS, then clicking Ext Mag (or firing, reloading or ticking a cap box) restored SA.

- On 2026-08-07 subsonic's suppressed-BF allowance was added to `updateCapCounter` and the bug did not move: `modes_available` has **three** writers. The barrel button handler computed the restriction through `applyBarrelModeRestriction`, and an ammo change recomputed nothing. `applyBarrelModeRestriction` gained the ammo parameters and `updateCapCounter` delegates to it.
- The barrel attr is derived by name substitution on `modesAvailAttr` (as `modesBaseAttr` already was), so none of the 13 call sites changed.
- `initWeaponComputedAttrs` only seeded `modes_available` when unset; both init paths now call `updateCapCounter` per row on open.
- `updateCapCounter` reassigned `mode` only when rounds blocked it; the test is now `!availList.includes(mode)`.

### Branch on Data, Not on Code Shape

The barrel buttons were 15 hand-copied handlers across three scopes (143 lines): a `forEach` in `registerWeaponManualWatchers`, plus literal blocks for `repeating_weaponsmdr` and `weapon1`. `sl`/`co`/`su` had the mode-restricting body, `pc`/`sb` a plain toggle. Merged to `registerWeaponBarrelWatchers(scope, section)` (55 lines), branching on `barrelModeRestrict[barrelVal]` from `weaponModDataMap`. `weapon1` is not a repeating section, so it takes a scope parameter and reuses `weaponPresetAttrRep` / `weaponPresetAttrW1`, the adapter pattern of `buildWeaponPresetBlank`.

- The internal-mod (`bc`/`ir`/`ql`/`qt`/`sl`) and optics (`mag`/`ref`/`thm`) buttons went into `registerWeaponToggleWatchers`, driven by `weaponToggleFamilies`. Every click family (barrel, internal, optics, range, mode, ammo, aim) now runs through the two functions. The table's `kind` field: `toggle` (one attr, click again to clear), `set`, `gated_set` (assign only if the mode is available), `ammo` (two attrs plus the tranq guard), `cycle` (two buttons over four states). 31 handlers and 277 lines became 2 functions and about 90 lines.
- A per-family `w1Refresh` flag kept the original weapon1 summary refresh split during the merge: `change:` watchers already cover `range_band`, `mode`, `ammo_type` and `ammo_active`, and only `optics` and `mod_internal` refreshed from the callback. The double-fire (`optics`, `mod_internal` and `barrel` refreshing from both the watcher and the callback, barrel three times) was removed in a separate commit: 54 cases, all weapon1. `weapon1_mdr_modes_available` is not watched, but `weapon1_mdr_barrel` is.
- weapon1 mode buttons were renamed from `act_weapon1_mode_ss` to `act_weapon1-mode-ss` (HTML and JS only; CSS targets them by class), which deleted the `evW1` override.
- Numeric AP came from traits matching `/^ap_\d+$/` while the AP-capable flag used `startsWith("ap_")`. Since 2026-08-06 entries declare `ap: N`, conditional AP is `ap_conditional: { value, condition_key }` with `ap: 0`, and the `ap_*` trait is display only (`traitLabelMap`). Checks `W6`/`W7`/`W8` keep field and trait in agreement.
- `difftest_barrel.js` is the captured-behaviour proof: `--save` before, `--check` after, 135 cases, byte-identical (baseline `Check Scripts/barrel_baseline.json`).
- `.match(...)[1]` guards: 7 on `sourceAttribute` and 4 on values (`referenceString.match(/@{([^}]+)}/)`) were fixed. 13 dereferences remain elsewhere in the worker (cyberware and weapon summary handlers); most use `?.[1]`, a few do not.

### A Flag Describes One Branch, Not Both

`buildGrenadeSaveFailStr` tested `save_halves_damage` first and returned "half dmg", so the FAIL and PASS cells rendered alike and `condition_on_fail` was swallowed: an incendiary grenade set a failing target on fire and the sheet never said so. Both outcomes are now reported (`Burning + full dmg`). Only two of thirteen entries set the flag.

### Positional Argument Lists Over ~6 Parameters

`buildTagsStr` reached 19 positional parameters fed from 7 `getAttrs` lists and 7 duplicated derivation blocks (22 edits to add one trait). It became `weaponTagInputs` / `deriveWeaponTags`; adding a trait now takes 3 edits, two mechanically enforced. All 19 `buildTagsStr` and all 12 `computeWeaponDice` positions proved identical across the 7 sites. An earlier run's `barrel` and `mode` divergence was a false positive from `collect_bindings` scanning forwards; an `overrides` argument shipped on that reading was removed, and `deriveWeaponTags` keeps the parameter as a tested escape hatch with no callers.

---

## Roll20 API Scripts

All `.js` files in `API Scripts/` are **Roll20 API (Pro)** scripts, not browser scripts. (`Check Scripts/*.js` are Node test tools and `Documentation/Archive/Saved Code/API Scripts Retired/` holds two retired API scripts; neither folder is uploaded to Roll20.)

- They use `on('ready', ...)`, `findObjs()`, `createObj()`, `getObj()`, `setObj()`, `sendChat()` — Roll20 API globals.
- They do **not** run in the browser and cannot be imported into the sheet HTML.
- Upload them individually via the Roll20 API Script editor.

---

