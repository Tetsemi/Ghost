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

`.sheet-tab-buttons button` is `flex: 1 1 100px; min-width: 100px;
max-width: 104.75px`. That maximum is `--cs_sheet_width` (840px) ÷ 8, which is
why the rows hold eight buttons — eight exactly fills the bar, and a shorter row
leaves ragged whitespace on the right because the container is
`justify-content: flex-start`.

**Any change to the buttons-per-row count needs that maximum changed to match**:
7 per row → 120px, 6 per row → 140px.

Two tab buttons hide at runtime, so a row can shorten without warning:

- `act_perks` hides when `attr_char_creation_lock` is checked. **Flaws stays
  visible on purpose** — Core Rules Step 9: Perks cannot be purchased after
  creation, while Flaws can be acquired through play and grant no retroactive
  XP. The worker freezes `xpledger_flaws_gain` at the lock.
- `act_spells` hides when `attr_awakened_css` is `"0"`.

A locked Mundane character therefore sees two fewer buttons than the markup
declares. Where a hiding button sits in its row is a layout decision, not an
arbitrary one.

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

1. **DataMap** — the entry under `ancestryDataMap[race].talents` (tier-then-alphabetical position), plus every `prerequisite` array that references the key, plus the parent ancestry entry's `source` version/date.
2. **HTML** — the main talent row in the ancestry tab (plus tier index comment and any `sheet-talent-prereq` spans naming the key), and, for `usage_limit: "session"` talents, the tracker row (`attr_show_{race}_{key}` hidden input + `sheet-tracker-item` div + tracker index comment).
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

**Gear tab Price column (Todo 17, 2026-12-18).** Every Gear tab section is Item, Rarity, Equipped, Qty, Price, Effect, totalling 813px; Price is 64px and came out of Effect (535px to 471px), or out of Item in MedTech and Strain Compounds (185px to 121px). Preset and static rows show `gearPriceText(entry)` in a read-only span (`attr_<sec>_price`, `attr_<sec>1_price`; `_price_mdr` in MedTech, Strain and Pharma, which suffix their preset attrs); manual rows have a typed number `attr_<sec>_price_mdr`. Display only: nothing reads it, and the Money Ledger is deliberately not connected (Todo 33, on hold).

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

### Patterns

- All sheet workers live inside `<script type="text/worker">` at the bottom of the HTML.
- Use `const` and arrow functions throughout.
- DataMaps are declared at the top of the script block.
- Helper/apply functions follow DataMaps.
- `on()` event watchers follow helpers.
- `on('sheet:opened', ...)` init calls go at the very end.
- **On-open behavior belongs in `afterAllSets()` as explicit named-function calls** — never register `sheet:opened` handlers inside `bootstrapGlobalWatchersOnce` (that function itself runs during `sheet:opened` dispatch, so handlers registered there never fire).

### A Computed Attr Whose Only Writer Is a `change:` Handler Goes Stale

If a readonly display attr is written *only* from `change:` watchers, it is
correct only for characters edited since the watcher shipped. Everything else
renders whatever was last committed — or blank, if nothing ever was.

Found 2026-08-18 in the Money Ledger: `recalcMoneyLedger` writes every row's
`money_running_total` plus `money_balance`, and was registered on
`change:money_credit`, `change:money_debit`, both reorder attrs and `remove:`,
with no on-open call. Stored rows showed blank Total cells until a row was
touched.

The test is simple and worth applying to any new recalc: **open a character that
has the data and touch nothing.** If the display is blank or wrong, the recalc
belongs in `afterAllSets`. This is the same family as *Stored rows do not
self-heal unless something recomputes them* (`modes_available`) and
*Init parity between parallel scopes*.

### Repeating Section Pattern

```javascript
getSectionIDs("repeating_sectionname", (ids) => {
	if (!ids.length) return;
	const fetchKeys = ids.map(id => `repeating_sectionname_${id}_attr_key`);
	getAttrs(fetchKeys, (rows) => {
		ids.forEach(id => {
			const p = `repeating_sectionname_${id}_`;
			const val = rows[p + "attr_key"] || "";
			// process...
		});
	});
});
```

Where row **order** matters — anything accumulating a running total — use
`getSectionIDsOrdered`, which reads `_reporder_repeating_<section>` and appends
any IDs not listed in it. Plain `getSectionIDs` returns creation order, which is
not what the player sees once a row has been dragged.

### Preset Apply Pattern

When a `<select>` preset is chosen, an `applyXxxPreset(prefix, key)` function reads from the relevant DataMap and calls `setAttrs()` to populate related fields.

```javascript
const applyGearPreset = (prefix, key) => {
	const data = gearDataMap[key];
	if (!data) return;
	setAttrs({
		[prefix + "gear_rarity"]: data.rarity || "",
		[prefix + "gear_effect"]: tr(data.effect_key) || "",
	});
};
```

### Free Skill Slots

The thirteen free-text skill slots `otherskill1`..`otherskill13` are limited by **three independent literals** in the worker: the `Array.from({ length: 13 }, …)` loop in `calculateAndUpdateSkillValues`, the same loop in the skill handler registration, and `otherSlotCount` in `initNewCharacterSkills`. Add a slot and all three move, or the new row renders and never computes (this is how `otherskill12` went uncomputed). The slots are a temporary stopgap for adding a skill in the right section until that section is updated, and Etiquette (Ancestries) deliberately has none, since each etiquette row belongs to one of the eight ancestries. A slot whose key exists in `skillDataMap` (`otherskill3`, Language (Other)) is handled there and skipped by these loops. `test_other_skill_slots.js` asserts all of it.

### i18n in Sheet Workers

**Never hardcode display strings in sheet worker logic.** All user-visible strings must go through `tr()`:

```javascript
const tr = (k) => (k && typeof getTranslationByKey === "function") ? (getTranslationByKey(k) || k) : (k || "");
```

This applies to:
- Condition labels (`tr("vehicle_condition_operational-u")` not `"Operational"`)
- Speed/category display maps (`tr("vehicle_speed_fast-u")` not `"Fast"`)
- Fallback strings (`tr("any-u")` not `"Any"`)
- Any computed display string written to an attr via `setAttrs`

If a translation key doesn't exist yet, **add it to `translation.json` first**, then use `tr()` in the sheet worker.

### HP / State Preservation on Init

When `initXxxPresets()` runs on `sheet:opened`, it must **not** overwrite values the player has already set (e.g. current HP). Fetch the existing value alongside the preset key and pass a `preserveState` flag:

```javascript
const initVehiclePresets = () => {
	getSectionIDs("repeating_vehiclegear", (ids) => {
		if (!ids.length) return;
		const fetchKeys = ids.flatMap(id => [
			`repeating_vehiclegear_${id}_vehicle_preset`,
			`repeating_vehiclegear_${id}_vehicle_hp_current`,
		]);
		getAttrs(fetchKeys, (rows) => {
			ids.forEach(id => {
				const p     = `repeating_vehiclegear_${id}_`;
				const key   = rows[p + "vehicle_preset"] || "";
				const hasHp = (rows[p + "vehicle_hp_current"] || "") !== "";
				if (key) applyVehiclePreset(p, key, hasHp);
			});
		});
	});
};
```

The apply function accepts `preserveHp = false` and only sets HP when `!preserveHp`.

### Attr Migration Pattern (renamed/removed DataMap keys)

When a DataMap key that players may have **checked or filled** is renamed or removed, ship a one-time migration in the same change:

```javascript
/* One-time attr migration for X renamed YYYY-MM-DD. Idempotent — old attrs
   are zeroed after transfer, so it never re-fires.
   Called from afterAllSets in initializeSheetOnOpen. */
const migrateRetiredX = () => {
	getAttrs([oldAttr, newAttr, ...trackerAttrs], (values) => {
		const updates = {};
		if (values[oldAttr] !== "1") return;
		updates[oldAttr] = "0";
		if (values[newAttr] !== "1") updates[newAttr] = "1";
		// transfer show_/used_session_ tracker state where applicable
		if (!Object.keys(updates).length) return;
		setAttrs(updates, () => {
			// recompute enables/locks against COMMITTED values — callback, not watcher
			updateTalentEnables(race);
		});
	});
};
```

- Idempotent by construction — no migration flag attr needed.
- Non-silent `setAttrs` so the existing `change:` watchers (XP, tracker mirror) fire their normal paths.
- The final recompute goes in the `setAttrs` **callback** per the committed-values rule.
- Reference implementation: `migrateRetiredAncestryTalents` (2026-07-04 talent renames).
- **Moving an `<option>` between preset `<select>`s is equally attr-affecting**, even when the DataMap key itself is unchanged. The stored value lives in an attr named after the select, so relocating the option relocates the value between attribute names and the old value silently stops resolving. Ship a reconciler pass or an attr migration with any such move, and run `validate_presets.py` before delivery. Reference implementation: `reconcileWeaponPresetSlots` (2026-08-01).

**Omitting a migration is a decision that must be stated, not a default.**
`cash` and `spending_level` were ruled retired 2026-08-18 with no migration, on
the ruling that both are free-form leftovers and all money is already in the
ledger. The markup was removed 2026-12-09 (see *The Money Ledger and
Credits*), so the attrs are orphaned in the Roll20 store for existing
characters — harmless and unreachable, but a later export showing them should
not be mistaken for a defect, which is why that commit body names them.

---

### Roll20 Render Behaviour — Unmatched `<select>` Values

**Roll20 does NOT write back an unmatched `<select>` value on render.** If a stored value matches no `<option>` in the rendered select, the browser displays the placeholder but the attribute retains its original value and **no `change:` event fires**. Verified 2026-08-01 across two full sheet-open logs with zero change events and intact attrs.

This is what makes an on-open reconciler viable: a stale or misplaced value is still readable and repairable *before* the player touches the row. The value is only destroyed once the player interacts with the select, at which point Roll20 commits the browser's index-0 fallback (empty).

Practical consequence: after any change to preset select membership, the repair window is "until the player next touches that row." Ship the reconciler in the same change, not the next one.

**That rule is specific to `<select>`s. Button-driven attrs are more forgiving.** Roll20 never overwrites the stored string, so a stale value persists indefinitely and an on-open reconciler can repair it at any later date — there is no deadline. The only interim symptom is cosmetic: CSS `[value=]` rules keyed to the new name leave the button rendering unselected while the attr still holds the old value. Rename the CSS in the same commit and even that does not appear. Reference implementation: `retiredAmmoKeyMap` / `reconcileAmmoTypes` (2026-08-06).

**The same trap applies to `attr_selected_tab` and every other CSS tab controller.** The stored value drives a `[value="x"] ~ .sheet-x` rule; retire the value and no rule matches, so the bottom section renders empty with nothing to write it back. Merging or removing a tab therefore needs either an alias rule keeping the old value working, or a reconciler. Prefer the alias — two selector lines, permanent, and it cannot fail silently.

**Two-attr toggles move in lockstep.** The ammo handler writes `{type: val, active: "1"}` or `{type: "standard", active: "0"}` — there is no reachable "selected but switched off" state. Do not design logic that distinguishes them; do still gate consistently on `active === "1"`, so that attrs written outside the UI cannot make two displays disagree.

### Owned-Attr Sets Must Be Generated, Not Hand-Maintained

When a preset apply path writes N attrs, every reset path (deselect, filter change, migration) must cover the same N. Hand-maintained subsets drift: as of 2026-08-01 the weapon apply path wrote 50 attrs while the skill-change clear covered 15 and the deselect path covered 0, leaving rows half-populated and still rolling a discarded weapon.

The fix is a single declarative map consumed by all paths — `weaponPresetAttrDefaults` is the reference implementation. Each entry carries its own zero-state default, because a blanket `""` breaks any attr feeding a dice expression.

| Default | Use |
|---|---|
| `"0"` | anything inside `[[ ]]` or read via `parseInt` |
| `"10"` | `mode_num` (SS, the ×1 multiplier); `"0"` would zero the fire-mode term |
| `" "` | display spans (Roll20 may not re-render a span set to `""`) |
| `"zero"` / `"—"` | CSS sign controllers and display placeholders |
| `""` | text inputs, selects, CSS flags |

Derived attrs (e.g. the seven damage fields) are **not** listed; the blank builder calls the same helpers the apply path uses, so they cannot disagree.

Enforce with a round-trip assertion: rebuilding the attr names from the map must equal the apply path's key set exactly, **in both directions**.

Player-owned attrs (e.g. `weaponstrain_mdr`) stay out of the map — they are seeded, never reset by deselect.

**`weaponPresetAttrDefaults` does not universally reach the preset apply path.** There are two shapes in the file:

- `setAttrs(Object.assign(buildWeaponPresetBlank(scope, prefix), {...}))` — defaults flow through automatically.
- `setAttrs(Object.assign(clearOthers, strainSeed, baseDmg, effective, {...}))` — never touches the blank builder, so a new entry in the defaults map is never written here and an **explicit clear is required**.

Adding an owned attr means checking which shape each apply site uses, and asserting the explicit clear exists rather than assuming the map covers it.

### Check for an Existing Watcher Before Registering a New One

Before adding `on("change:...")`, search for the event string. If a handler is
already registered on those events, **fold the new work into it** rather than
registering a second one.

```
grep -n 'change:repeating_weaponsmdr:weapon_ammo_type_mdr' file
```

Two handlers on the same event both fire, in registration order, each with its
own `getAttrs`. That is not merely untidy: they cannot see each other's writes,
so any ordering assumption between them is silent and fragile, and a later
reader has no way to tell which one owns the attr. On 2026-08-07 a mode
recompute was registered on
`change:weapon_ammo_type_mdr change:weapon_ammo_active_mdr`, which already had
a handler doing the label, note, AP and effective-damage writes; folding it into
that handler's `setAttrs` callback both removed the duplicate and guaranteed it
reads committed values.

Assert the count after the edit — `registrations on those events: 1` — because
a duplicate is invisible at runtime until two handlers disagree.
`test_money_ledger.js` asserts exactly one handler on the credit event for the
same reason.

**A harness that stores one handler per event name silently drops duplicate
`on()` registrations.** If the test harness does `HANDLERS[ev] = fn` rather than
pushing to an array, the second registration overwrites the first and the
duplication the sheet actually has cannot be observed.

### Resolve the Firing Element From `eventInfo`

Never infer which control fired by comparing stored values. The weapon preset watcher resolved its key through a fixed `||` precedence chain and identified the active slot by value comparison, so a stale value in an earlier slot could hijack resolution and clear the select the user had just used.

Use `eventInfo.sourceAttribute` for the element and `eventInfo.newValue` for the value, with a stored-value fallback for init-driven calls. This also removes the stale-read hazard, since `getAttrs` inside a `change:` watcher may not see the triggering write.

### Init-Only Seeding Misses Rows Added Mid-Session

`initXxx` functions run on `sheet:opened`. A repeating row added during the session never passes through them, so any attr seeded only at init stays unset until the next reload — the symptom is a field that is blank when you add the row and correct after close/open.

Seed player-owned attrs on **both** the init path and the path that populates the row (usually the preset apply watcher), guarded on empty so a typed value is never overwritten.

### Init Parity Between Parallel Scopes

`weapon1` and `repeating_weaponsmdr` hold the same data under different attr names, and each has its own `init` function. Twice in one session a self-heal existed in one and not the other, and neither failure was visible until someone happened to look:

| attr | repeating | weapon1 (before) |
|---|---|---|
| `modes_available` | recomputed via `updateCapCounter` | never — kept a stale barrel cap |
| `damage_numdice` / `_dicesize` / `_bonus` | `parseDamageString` per row on open | never — stayed 0 until the field was edited |

The damage gap was spotted from a **console log asymmetry**: four `[parseDamageString] prefix:` lines for the four repeating rows and none for the static row. A missing trace line is worth chasing — it can indicate a missing *call*, not just missing logging.

**When two scopes hold the same data, diff what each `init` actually recomputes**, not just what it writes once. A rough check: list the functions each init calls and compare the sets. Anything present in one and absent in the other is either a deliberate delegation (weapon1 leaves 16 summary attrs to `refreshWeapon1Summary`) or a gap — and it should be obvious which.

### Parallel Section Functions Must Be Parameterised, Not Duplicated

`recalcWeaponManualSmartlink` and `recalcWeaponSmdrSmartlink` were two ~83-line functions whose bodies were byte-identical once the section name was normalised — one hardcoded `"repeating_weaponmanual"`, the other `"repeating_weaponsmdr"`. Two copies of a 20-key attr-fetch list is the same drift hazard that produced the 50/15/0 preset-attr gap, and they had already begun to diverge cosmetically.

Merge to `recalcWeaponSmartlink(section)` and keep the original names as one-line wrappers, so no call site moves and the blast radius stays inside the two bodies.

**Prove textual identity before merging**: canonicalise the section name in both bodies and diff. Zero residual lines means the merge is lossless. Then assert at runtime that each wrapper still calls `getSectionIDs` with *its own* section — a parameterisation bug that collapses both onto one section produces no error, just silently wrong rows.

### One Attr, Two Independent Restrictions

`weapon_modes_available_mdr` carries **two** restrictions that are computed in different places: the barrel cap (Silencer → SS only, from `barrelModeRestrict`) and the rounds-remaining gate in `updateCapCounter` (FA needs ≥3, BF ≥2). Each was written by rebuilding the attr from `modes_base`, which holds the weapon's *unrestricted* list — so whichever ran last silently discarded the other.

Symptom: fitting a Silencer to an SA-only pistol correctly showed SS, then clicking Ext Mag restored SA. Not specific to the magazine button — any cap change (firing, reloading, ticking a cap box) did the same. Latent since barrel restrictions were introduced.

Fix: `updateCapCounter` applies the barrel cap before the rounds gate, with the same empty-intersection fallback the barrel watcher uses. The barrel attr is derived by name substitution on `modesAvailAttr` (as `modesBaseAttr` already was), so none of the 13 call sites changed.

Two follow-ons the first fix missed:

- **Stored rows do not self-heal unless something recomputes them.** `initWeaponComputedAttrs` only seeded `modes_available` when it was *unset*, so rows carrying a stale value stayed wrong until the player touched a control. Both init paths now call `updateCapCounter` per row on open — idempotent, and it composes both restrictions.
- **Clamp the selection, not just the option list.** `updateCapCounter` reassigned `mode` only when *rounds* blocked it, so a Silencer left the row showing SS available with SA still selected. The test is now `!availList.includes(mode)`, which covers every reason a mode became unavailable.

**Enumerate the writers before patching one — the principle above is not self-executing.** On 2026-08-07 subsonic's suppressed-BF allowance was added to `updateCapCounter` and shipped, and the reported bug did not move: `modes_available` has **three** writers, not two. The barrel button handler computes the restriction independently through `applyBarrelModeRestriction`, and an ammo change recomputed nothing at all. Knowing the rule was not enough; the writers have to be listed.

```
grep -n 'modes_available' file          # every mention
grep -n 'updates\[.*modes_available\]' # assignments specifically
```

Then read each hit and classify it: writer, reader, or attr-name derivation. The fix is to put the composition in **one** function every writer calls — here `applyBarrelModeRestriction` gained the ammo parameters and `updateCapCounter` now delegates to it instead of duplicating the logic — rather than to patch each writer to match.

**When one attr encodes several independent rules, every writer must compose them, not recompute from the raw source.** The general alternative is to store each restriction separately and intersect on read; that is cleaner but a larger change.

### Branch on Data, Not on Code Shape

The barrel buttons existed as 15 hand-copied handlers across three scopes (143 lines): a `forEach` in `registerWeaponManualWatchers`, plus literal blocks for `repeating_weaponsmdr` and `weapon1`. The literals encoded the mode-restriction rule **structurally** — `sl`/`co`/`su` were written with the mode-restricting body, `pc`/`sb` with a plain toggle.

That is a rule expressed as code shape rather than data. A mod that newly gained a `mode_restriction` would need someone to notice and rewrite its handler by hand; nothing would fail loudly. The generated version branches at runtime on `barrelModeRestrict[barrelVal]`, which derives from `weaponModDataMap` — so the data drives the behaviour and no handler needs touching.

Merged to `registerWeaponBarrelWatchers(scope, section)`, 143 lines to 55. `weapon1` is not a repeating section (no rowId, different event name, different attr names, plus a `refreshWeapon1Summary` callback), so it takes a scope parameter and reuses `weaponPresetAttrRep` / `weaponPresetAttrW1` — the same adapter pattern as `buildWeaponPresetBlank`.

The internal-mod buttons (`bc`/`ir`/`ql`/`qt`/`sl`) and the optics buttons (`mag`/`ref`/`thm`) had the identical three-scope split. Both are the same mechanic — several buttons toggling one attr, where selecting a second clears the first — so rather than write a second near-copy they were generalised into `registerWeaponToggleWatchers`, driven by a `weaponToggleFamilies` table. Adding a family, or a button to one, is now a single table entry.

All click-button families (barrel, internal, optics, range, mode, ammo, aim) now run through two functions. The `weaponToggleFamilies` table gained a `kind` discriminator — `toggle` (one attr, click again to clear), `set` (plain assignment), `gated_set` (assign only if the mode is currently available), `ammo` (two attrs plus the tranq guard), `cycle` (two buttons over four states) — so families with genuinely different mechanics still share one registrar.

**Preserve incidental behaviour during the merge, then fix it as its own change.** The merge initially made every weapon1 family refresh the summary from the `setAttrs` callback. But `change:` watchers already cover `range_band`, `mode`, `ammo_type` and `ammo_active`, so that double-fired; only `optics` and `mod_internal` refreshed from the callback originally. A per-family `w1Refresh` flag preserved the original split exactly, keeping the consolidation purely structural.

The pre-existing double-fire (`optics`, `mod_internal` and `barrel` refreshed from BOTH the watcher and the callback — barrel three times, since it writes three watched attrs) was then removed as a separate commit: 54 cases changed, all weapon1, each click now writing only its own attr. Before the consolidation that would have been 13 edits; after, it was one line plus two flags. Verify the watcher actually covers the written attr first — `weapon1_mdr_modes_available` is NOT watched, but every barrel click also changes `weapon1_mdr_barrel`, which is.

**Normalise event names rather than special-casing them.** weapon1 mode buttons were `act_weapon1_mode_ss` (underscores) where every other weapon1 family uses hyphens, which needed an `evW1` override in the family table. CSS targets those buttons by class, not name, so renaming them to `act_weapon1-mode-ss` was HTML+JS only and let the override mechanism be deleted. Assert both directions afterwards: every registered event has a button, and every button has a registered event.

**Applicability decided by a name matching a regex is the same antipattern.** Numeric AP was derived by testing weapon traits against `/^ap_\d+$/`, so a trait named `ap_2` was unconditional while `ap_2_anything` was invisible to the numeric label — yet still set the AP-capable flag, which used the looser `startsWith("ap_")`. The rule lived in the naming convention, so renaming a trait silently changed mechanics. Fixed 2026-08-06 by declaring `ap: N` on the entry, with conditional AP as `ap_conditional: { value, condition_key }` alongside `ap: 0`. The `ap_*` trait stays for display via `traitLabelMap` but determines no number, and `W6`/`W7`/`W8` keep field and trait in agreement. Watch for this shape wherever a key's *format* rather than its *content* drives behaviour.

**When the second copy appears, generalise instead of duplicating the fix.** The optics merge could have been a third `registerWeaponXxxWatchers`; noticing it was structurally identical to the internal-mod case collapsed both into one function. Combined, the consolidations took **31 handlers and 277 lines down to 2 functions and ~90 lines**.

**Prove it with captured behaviour, not by reading.** `difftest_barrel.js` fires every button in every scope against seeded stores covering both branches and the empty-`avail` fallback, and records the resulting `setAttrs` writes. Capture a baseline with `--save` before the change and `--check` after: 135 cases, byte-identical output. This is the general recipe for consolidating watcher copies, and it is stronger than textual diffing because it covers the case where two copies *look* different but behave identically.

**Guard every `.match(...)[1]`, on values as well as `sourceAttribute`.** An unmatched pattern makes `[1]` throw a `TypeError` that kills the handler. Two distinct sites: `eventInfo.sourceAttribute.match(...)` (7 fixed) and attribute *values* such as `referenceString.match(/@{([^}]+)}/)` where the attr is unset or not an `@{}` reference (4 fixed). A scan for only the first form misses the second — grep for `.match(` followed by `[1]` regardless of receiver. All now use `?.[1]` with an early return, verified against malformed, missing and empty-store input.

**Copies drift in robustness, not just logic.** The retired internal-mod literals indexed `eventInfo.sourceAttribute.match(...)[1]` with no null check and would throw a `TypeError` on any non-matching attribute; the generated manual version had `if (!rowId) return;`. Merging adopted the guarded form. 13 unguarded `.match(...)[1]` dereferences remain elsewhere in the worker (cyberware and weapon summary handlers) — most use `?.[1]`, but a few do not.

### A Flag Describes One Branch, Not Both

`buildGrenadeSaveFailStr` tested `save_halves_damage` first and returned "half
dmg". That flag describes what a **successful** save does, so the FAIL and PASS
cells rendered identically and the failure outcome was never shown. Worse, the
early return swallowed `condition_on_fail` entirely — an incendiary grenade set
a failing target on fire and the sheet never said so.

When a boolean names the outcome of one branch, test it only in that branch and
build the other from the conditions that actually apply. Both outcomes are now
reported (`Burning + full dmg`).

Only two of thirteen entries set the flag, so the bug was invisible in the
common case — a rarely-taken branch deserves a test rather than an eyeball.

### Positional Argument Lists Over ~6 Parameters

`buildTagsStr` reached 19 positional parameters fed from 7 independently maintained `getAttrs` lists and 7 duplicated derivation blocks — **22 edits to add one trait**. Nine of the parameters were interchangeable `"1"`/`""` flags, so a transposition produced wrong output with no error, and an omitted argument arrived as `undefined` (falsy) and silently dropped the tag.

Collapse to a single declarative input table plus a generated bag (`weaponTagInputs` / `deriveWeaponTags`). The bag is complete by construction, so no consumer can read `undefined`. Cost of adding a trait drops from ~22 edits to 3, two of which are mechanically enforced.

**Prove equivalence before collapsing** — but verify the prover before trusting it. All 19 `buildTagsStr` positions and all 12 `computeWeaponDice` positions proved identical across all 7 sites. An earlier run reported `barrel` and `mode` as divergent at the barrel-toggle handler; that was **a false positive**. `collect_bindings` scanned its lookback window forward and kept the first hit, returning the *earliest* binding rather than the nearest preceding one, so `const barrel = cur === barrelVal ? "" : barrelVal` from a different function was attributed to a call site whose in-scope binding was the plain `v[p+"weapon_barrel_mdr"] || ""`. Fix: scan backward and stop at the enclosing function boundary.

An `overrides` argument was shipped on the strength of that false reading. It was harmless — it passed the same values the table derives — but it has been removed. `deriveWeaponTags` keeps the `overrides` parameter as a tested escape hatch with no current callers.

---

## Roll20 API Scripts

All `.js` files in `API Scripts/` are **Roll20 API (Pro)** scripts, not browser scripts. (`Check Scripts/*.js` are Node test tools and `Documentation/Archive/Saved Code/API Scripts Retired/` holds two retired API scripts; neither folder is uploaded to Roll20.)

- They use `on('ready', ...)`, `findObjs()`, `createObj()`, `getObj()`, `setObj()`, `sendChat()` — Roll20 API globals.
- They do **not** run in the browser and cannot be imported into the sheet HTML.
- Upload them individually via the Roll20 API Script editor.

---

