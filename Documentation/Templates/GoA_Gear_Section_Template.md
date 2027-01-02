# Ghost of Arcadia — Gear Tab Section Template

*v6 (2026-12-28) — Step 5 describes the table and shared functions as built (Todo 108): `gearPresetSections`, `gearEffectFields`, the `write` hook and `emptyDefaults`, and the gate's difftest. v5 (2026-12-23): presets applied from one table of sections, no per-section copies (design reuse review D4). v4: vehicle tab patterns, tooltip fix, val+roll pattern, i18n enforcement*

---

## Overview

Each gear section on the Gear tab follows the same pattern established by the Clothing & Streetwear section. This guide covers every file that needs to change for each new section, with templates for the markup, the CSS and the data.

The three files changed for every new section are:

- `ghost_of_arcadia.html` — data map, HTML, and one entry in the gear section table (no new functions or watchers)
- `ghost_of_arcadia.css` — column sizing only
- `translation.json` — all i18n keys

> **New in v5 (2026-12-23)**
>
> - **No per-section worker code.** A section is one entry in the `gearPresetSections` table, applied by shared functions (Step 5). v4 told each section to write its own `applySECTIONPreset`, `applySECTIONPresetStatic`, `initSECTIONPresets` and three watchers; 13 sections did, which is design reuse review D4.
> - **No per-section row or fieldset CSS** (D5, 2026-12-22): the old Step 6c rules are gone, and the fieldset reset instructions with them.
> - **Placeholders** use the `— Select Item —` style (D10, 2026-12-22).
> - The data map table at the end is generated from the sheet, with its real names.

> **New in v4**
>
> - Vehicle tab implemented as the reference pattern for complex sections with stat columns, val+roll cells, condition tracking, and skill sync.
> - Tooltip pattern clarified: bubble class must be `sheet-tooltip-bubble` (not `sheet-skill-tooltip-bubble`).
> - Val+roll pattern documented: use `sheet-val-roll-static` — never create a separate button column.
> - i18n enforcement: all display strings written via `setAttrs` must use `tr()`. No hardcoded English strings. No JS truncation.

---

## Naming Conventions

Replace `SECTION` throughout with your section's short identifier (e.g. `disguise`, `comms`, `bypass`). This must be consistent across all four files.

| Thing | Pattern | Clothing Example |
|---|---|---|
| Data map const | `SECTIONDataMap` | `clothingDataMap` |
| Section CSS classes | `sheet-SECTION-header/default` | `sheet-clothing-header` |
| Repeating fieldset | `repeating_SECTIONgear` | `repeating_clothinggear` |
| Manual fieldset | `repeating_SECTIONmanual` | `repeating_armormanual` |
| Repeating preset attr | `attr_SECTION_preset` | `attr_clothing_preset` |
| Collapse checkbox id | `gear_SECTION_collapse` | `gear_clothing_collapse` |
| i18n key prefix | `SECTION_` | `clothing_` |
| CSS column classes | `.SECTION-name`, `.SECTION-rarity` etc. | `.clothing-name` |
| Gear table entry | `gearPresetSections.SECTION` (Step 5) | `gearPresetSections.clothing` |
| Attr stem | `SECTION_<field>` on the repeating rows. No fixed rows: every row is an added row (Todo 190, ruled by Kameron 2026-12-31) | `clothing_effect` |

---

## Step 0 — Column Design

Before writing any code, decide what columns your section needs. The standard layout is: Name (select), Rarity (24px), Equipped (24px), Effect (tooltip text). Other sections may add or remove columns as needed.

Use fixed pixel widths for all columns — do **NOT** use flex percentages. The total of all column widths should stay within ~815px. The standard layout (Item, Rarity, Equipped, Qty, Price, Effect) totals 813px:

| Column type | Width | Notes |
|---|---|---|
| Name / select | 190px | Main item picker |
| Rarity | 24px | Single letter abbreviation — C/P/R/I. `text-align: center` |
| Equipped checkbox | 24px | Always 24px, matches armor section |
| Quantity | 40px | `flex: 0 0 40px`, `text-align: center`. A number input. |
| Price | 64px | `flex: 0 0 64px`, `text-align: center`. Read-only on preset rows (`gearPriceText(entry)`), a typed number input on manual rows. Display only: not connected to the Money Ledger (Todo 33). |
| Effect / description | 471px | Truncated with ellipsis + hover tooltip. `position: relative` |
| Short numeric | 60–80px | If replacing Effect — cost, rating, charges, etc. |
| Short text | 100–160px | If replacing Effect — category, skill ref, etc. |
| Val+Roll column | 50px | Numeric value that is also a roll button. `position: relative`. Use `sheet-val-roll-static`. No separate button column. |

> **RULE**
>
> Always adjust remaining column widths when adding or removing columns. The total must stay ~815px or content will overflow. When adding a 24px Rarity column, reduce the Effect column by 24px. When the Price column was added (64px) Effect went from 535px to 471px; a section whose Effect column has no room to give, such as MedTech and Strain Compounds, gives the width up from Item instead (185px to 121px). `test_gear_prices.js` asserts every Gear tab section still totals 813px.

---

## Step 1 — Data Map (HTML)

Add the data map object inside the `<script>` block, grouped with the other data maps. Alphabetize entries within the map. Stamp every entry's `source` from the document the data came from: major version 3 (`3.YYMMDD`, ruled 2026-12-08), and `field_reference-u` for data from the First Edition's Volume II. (Most gear entries still cite the earlier `gear_loadout-u` document until the gear update, Todo 57.)

If the section references a skill, store the **skillDataMap key** (e.g. `"drive_auto"`) in the `skill` field — not the sheet attribute name. The apply function resolves `skillDataMap[data.skill].bonus` to get the attr name and `skillDataMap[data.skill].label` for display.

### Standard fields

```javascript
/* ══════════════════════════════════════════════════════
   SECTION DATA MAP
   Source: Gear & Loadout, section: SECTION_source_key
   Fields:
     name_key   — i18n key for display name
     cost       — credit cost (number)
     rarity     — "common" | "permit" | "restricted" | "illegal"
     effect_key — i18n key for effect description (the full text, shown in the Effect bubble)
     effect_short_key — i18n key for a one-sentence summary, shown in the Effect cell (Todo 193)
   ══════════════════════════════════════════════════════ */
const SECTIONDataMap = {
	item_key: {
		name_key:   "SECTION_item_key-u",
		cost:       0,
		rarity:     "common",
		effect_key: "SECTION_item_key_effect-u",
		effect_short_key: "SECTION_item_key_short-u",
		source: { doc: "field_reference-u", version: "3.YYMMDD",
		          date: "YYYY-MM-DD", section: "SECTION_source-u" },
	},
};
```

> **RARITY VALUES**
>
> Must be exactly one of: `"common"`, `"permit"`, `"restricted"`, `"illegal"`. The `rarityAbbrevKey` map (already in the codebase) converts these to C/P/R/I via i18n.

> **A RULES UPDATE TO AN EXISTING ENTRY (ruled by Kameron 2026-12-30, Todo 57)**
>
> `initGearPresets` re-applies every row's preset on open, so editing an entry reaches every owner. Record what the entry held before in a `revisions` list, oldest first: `revisions: [ { date: "YYYY-MM-DD", from: { cost: 1200, traits: ["flexible"] } } ]`, naming only the fields that changed, with their old values. Each owner then gets one Change Log line on the next open (Gear, Updated, each field old to new), once. An item the rules dropped is never deleted: leave it as it was, add `retired: true` and `revisions: [ { date, retired: true } ]` (one Retired line), and list it disabled in the picker after the `select_sep_retired_gear-u` separator. An item the rules moved to another section is retired the same way but with `moved_to: { section, key }` naming its new entry, and no retirement revision: on open `moveGearRow` rebuilds each owned repeating row in the target section, carrying the fields both sections name in `carry` (5a), and logs one Moved line (ruled by Kameron 2026-12-31; ShockBright, the BioKnit Recovery Patch and the Veil-Sight Goggles). A whole section merged into another keeps its DataMap, every entry `moved_to`, and its two fieldsets as hidden inputs in `.sheet-merged-gear-sections`, so stored rows can be read; add it to `MERGED_GEAR_SECTIONS` and its typed rows move too (Kameron, 2027-01-01; Disguise and Communications). A preset Volume II does not print is not retired (ruled by Kameron 2027-01-01, Todo 57): it carries `legacy: true`, keeps its data and stays pickable in its own group after the `select_sep_legacy_gear-u` separator ("Not in Volume II"), between the book's items and the retired ones, until the author answers Q33 (Todo 83); a legacy item is never logged. A changed effect is recorded as `from: { effect_short_key: "<item>_short_before-u" }`, a key holding the old summary. The Change Log names `cost` and `rarity` for every section; a section whose own fields can change names them in its `revisionFields` (5a). `Check Scripts/test_gear_revisions.js` holds this for armor; armor's entry is the example.

---

## Step 2 — Translation Keys (translation.json)

Add all keys in alphabetical order within the file. The four rarity abbreviation keys and `rarity-u` header key are already in the codebase — do not add them again.

**When inserting many keys that span an existing range**, extract the full affected key group, add the new entries, sort the combined set, and write it back using Python. Never use a sequential anchor-after insertion strategy for multi-key additions — it produces out-of-order clumps.

**If your apply function uses any display strings** (condition labels, speed categories, category names, fallback strings), add their translation keys here before writing any JS. Never hardcode English strings in `setAttrs` calls.

### Required keys for every section

```json
"SECTION_effect-u": "Effect",
"SECTION_equipped-u": "E",
"SECTION_item_name-u": "Item",
"SECTION_preset-u": "SECTION Preset",
"SECTION_rarity-u": "R",
"SECTION_select_placeholder-u": "— Select Item —",
"SECTION_source-u": "Section Display Name",
```

### Per-item keys

```json
"SECTION_item_key-u": "Display Name",
"SECTION_item_key_effect-u": "Full effect text as it appears in the sheet.",
```

> **ALPHABETICAL ORDER**
>
> `translation.json` must stay alphabetically ordered. Insert new keys at the correct position — do not append to the end.

---

## Step 3 — CSS (ghost_of_arcadia.css)

**Before writing any CSS, read the surrounding section start/end markers.** Insert rules inside the correct named section only. Never add CSS from one section into another section's boundary block.

Add the CSS block inside the appropriate section area. Add no fieldset reset: one shared rule resets every repeating fieldset (see below).

```css
/* ---- SECTION section flex-cell column sizing ---- */
.ui-dialog .tab-content .charsheet .SECTION-name    { width: 190px; }
.ui-dialog .tab-content .charsheet .SECTION-rarity  { width: 24px; text-align: center; }
.ui-dialog .tab-content .charsheet .SECTION-equipped { width: 24px; }
.ui-dialog .tab-content .charsheet .SECTION-qty     { width: 40px; flex: 0 0 40px; text-align: center; }
.ui-dialog .tab-content .charsheet .SECTION-price   { width: 64px; flex: 0 0 64px; text-align: center; }
.ui-dialog .tab-content .charsheet .SECTION-effect  { width: 471px; position: relative; }

```

**No row or fieldset rule for the section (design reuse review D5, 2026-12-22).** The section's outer div carries `sheet-gear-collapsible` (Step 4), and one shared rule, `.sheet-gear-collapsible .flex-row`, gives its header, default, preset and manual rows the standard fixed row. One `fieldset[class^="repeating_"]` rule resets every repeating fieldset. Write only the column widths above. A section that needs something extra (the Vehicles and Vehicle Weapons rows' smaller text) adds just that declaration. `test_gear_rows.js` fails on a per-section copy.

### Tooltip effect cell CSS

When a section uses the `sheet-skill-tooltip has-notes` pattern for an effect cell, add these scoped rules to make the preview text fill the full cell width:

```css
.ui-dialog .tab-content .charsheet .SECTION-effect .sheet-skill-tooltip { display: flex; width: 100%; min-width: 0; align-items: stretch; }
.ui-dialog .tab-content .charsheet .SECTION-effect .sheet-skill-tooltip-preview { flex: 1 1 0; min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.ui-dialog .tab-content .charsheet .SECTION-effect .sheet-skill-tooltip-preview span { display: block; width: 100%; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
```

**Never apply these rules globally** to `sheet-skill-tooltip-preview` — scope them to the specific effect cell class. A global rule will constrain preview text in other sections.

### Val+Roll columns

For columns that display a value and trigger a roll on click:

```css
.ui-dialog .tab-content .charsheet .SECTION-valcol { width: 50px; position: relative; }
```

Use `sheet-val-roll-static` in the HTML (see Step 4). No separate button column is needed or appropriate.

---

## Step 4 — HTML Section (ghost_of_arcadia.html)

Add the new section inside the `sheet-gear` tab div, after the closing `</div>` of the previous section.

### Tooltip effect cell HTML

```html
<div class="flex-cell SECTION-effect">
    <div class="sheet-skill-tooltip has-notes">
        <div class="sheet-skill-tooltip-preview"><span name="attr_SECTION_effect_preview"></span></div>
        <div class="sheet-tooltip-bubble"><span name="attr_SECTION_effect"></span></div>
    </div>
</div>
```

**Critical:** `sheet-tooltip-bubble` — not `sheet-skill-tooltip-bubble`. The wrong class has no CSS hover rule and the bubble never appears.

The cell shows `attr_SECTION_effect_preview`, the entry's **one-sentence summary** from `effect_short_key`, and the bubble `attr_SECTION_effect`, the **full effect text** from `effect_key` (Kameron, 2027-01-01, Todo 193: never the same text in both). `gearEffectPreview(entry)` writes the summary, falling back to the full text for an entry with none. Write a summary that fits the cell (`Check Scripts/measure_effect_summaries.js` measures them) and says what the item does; the row's other columns already show uses, bonus and cost. CSS handles visual clipping. Never truncate in JS.

### Val+Roll cell HTML

```html
<div class="flex-cell SECTION-valcol">
    <div class="sheet-val-roll-static">
        <input type="text" name="attr_SECTION_val_mdr" readonly/>
        <button type="roll" name="roll_SECTION_check"
            value="&{template:coc-1} {{name=@{SECTION_name_display_mdr}}} {{success=[[@{SECTION_val_mdr}]]}} ...">
        </button>
    </div>
</div>
```

The button is `opacity: 0; position: absolute` covering the full cell — clicking the value triggers the roll. No separate button column needed.

### Roll name attribute

**Never use `@{SECTION_preset}` in a roll name field** — that resolves to the raw DataMap key (e.g. `cargo_van`), not a display name. Add a `name_display_mdr` field, `tr(entry.name_key)`, to the section's fields function (Step 5) and reference `@{SECTION_name_display_mdr}` in the roll formula.

### Full section template

```html
<div class="sheet-colrow sheet-section sheet-gear-collapsible">
    <input type="checkbox" class="sheet-top-collapse" id="gear_SECTION_collapse"
        name="attr_gear_SECTION_collapse" value="1"/>
    <h4 class="sheet-section-head-collapsible">
        <span data-i18n="SECTION_source-u">Section Name</span>
        <label class="sheet-top-collapse-hit" for="gear_SECTION_collapse"></label>
    </h4>
    <div class="sheet-section-body">
        <div class="sheet-section">
            <!-- Column header -->
            <div class="sheet-SECTION-header">
                <div class="flex-row">
                    <div class="flex-cell SECTION-name"><span data-i18n="SECTION_preset-u">Item</span></div>
                    <div class="flex-cell SECTION-rarity"><span data-i18n="rarity-u">R</span></div>
                    <div class="flex-cell SECTION-equipped"><span data-i18n="SECTION_equipped-u">E</span></div>
                    <div class="flex-cell SECTION-qty"><span data-i18n="quantity-u">Qty</span></div>
                    <div class="flex-cell SECTION-price"><span data-i18n="gear_price-u">Price</span></div>
                    <div class="flex-cell SECTION-effect"><span data-i18n="SECTION_effect-u">Effect</span></div>
                </div>
            </div>
            <!-- Repeating rows -->
            <fieldset class="repeating_SECTIONgear">
                <div>
                    <div class="flex-row">
                        <div class="flex-cell SECTION-name">
                            <select name="attr_SECTION_preset">
                                <option value="" data-i18n="SECTION_select_placeholder-u">— Select Item —</option>
                                <!-- options -->
                            </select>
                        </div>
                        <div class="flex-cell SECTION-rarity">
                            <span name="attr_SECTION_rarity"></span>
                        </div>
                        <div class="flex-cell SECTION-equipped">
                            <input type="checkbox" name="attr_SECTION_equipped" value="1"/>
                        </div>
                        <div class="flex-cell SECTION-qty"><input type="number" name="attr_SECTION_qty" value="1" min="0"/></div>
                        <div class="flex-cell SECTION-price"><span name="attr_SECTION_price"></span></div>
                        <div class="flex-cell SECTION-effect">
                            <div class="sheet-skill-tooltip has-notes">
                                <div class="sheet-skill-tooltip-preview"><span name="attr_SECTION_effect"></span></div>
                                <div class="sheet-tooltip-bubble"><span name="attr_SECTION_effect"></span></div>
                            </div>
                        </div>
                    </div>
                </div>
            </fieldset>
        </div>
    </div>
</div>
```

---

## Step 5 — Register the Section in the Gear Table

A gear section's presets are applied by shared functions that read one table, `gearPresetSections`. A new section is **one entry in that table**. Do not write `applySECTIONPreset`, `applySECTIONPresetStatic`, `initSECTIONPresets` or preset select watchers for it: v4 of this template prescribed them, so every section copied the one before, and 17 sections carried the same functions and 43 near-identical watchers until Todo 108 (design reuse review D4). The `roll20-sheet-workers` rule is the same: parameterise parallel functions by section; do not copy them.

> **STATUS (2026-12-28)**
>
> Built (Todo 108): the table and the shared functions drive all 17 Gear tab preset sections. `Check Scripts/difftest_gear_presets.js` in the gate picks every preset of every section, and an empty one, on a repeating row, and runs the open path, against `Check Scripts/gear_preset_baseline.json`. A new section is added to its `SECTIONS` list as well as to the table, and the baseline is saved again on purpose (`--save`), which the commit body states. The cyberware presets (Cyberoptics, Cyberaudio and the rest) are not in the table.

### 5a — The table entry

```javascript
/* One entry per gear section, alphabetical by key. The shared functions read it; a section adds no functions of its own. */
const gearPresetSections = {
	SECTION: {
		map:          SECTIONDataMap,             // the section's DataMap
		repeating:    "repeating_SECTIONgear",    // the preset fieldset
		preset:       "SECTION_preset",           // the preset select's field in that fieldset
		fields:       gearEffectFields("SECTION"), // what the preset writes (5b)
	},
};
```

Optional parts, for a section that needs them:

- `write: (attrs, entry, name)` replaces the plain `setAttrs(attrs)`, for a section that must read another attr before writing. `name(field)` turns a field name into the row's attr name. MedTech uses it: its roll value is the character's skill plus the kit's bonus, so it reads the skill first.
- `emptyDefaults: { field: value }` is written on open to a repeating row with no preset whose field is unset. MedTech and Strain Compounds use it for the roll toggle, which a new row would otherwise never get.
- `carry: { qty: "SECTION_qty", equipped: "SECTION_equipped_checkbox" }` and `label: "SECTION_source-u"`, for a section a moved item leaves or reaches: the player fields a moved row brings, and the heading the Change Log names.
- `revisionFields: { field: [labelKey, format] }` names a field a revision can record, for the Change Log line, where it is not `cost` or `rarity` (Armor: `physical`, `veil`, `traits`). A section whose entries carry `revisions` also holds a hidden `<input type="hidden" name="attr_SECTION_rev" value=""/>` in each preset row (`SECTION1_rev`, `SECTION2_rev` on the static rows): `applyGearPreset` writes the newest revision date there (Step 1, *A rules update*).

### 5b — The fields function

One function returns every attr the preset owns, as attr name (as on a repeating row) → value, from the DataMap entry, or from `null` when the select is cleared. It is the one list used to apply, deselect and reset (the *Owned attrs of a preset* house design), so clearing the select clears every field and nothing is left behind. A static row writes the same names with its row number after the section key: `clothing_effect` becomes `clothing2_effect`.

```javascript
/* The fields most sections need: the effect text, the rarity letter and the price (already in the sheet). */
const gearEffectFields = (key) => (entry) => ({
	[key + "_effect"]: entry && entry.effect_key ? tr(entry.effect_key) : " ",
	[key + "_effect_preview"]: gearEffectPreview(entry),
	[key + "_rarity"]: entry ? tr(rarityAbbrevKey[entry.rarity] || "") : " ",
	[key + "_price"]:  gearPriceText(entry),
});

/* A section with more columns spreads the standard fields and adds its own. */
	SECTION: { /* … */ fields: (entry) => ({
		...gearEffectFields("SECTION")(entry),
		SECTION_bonus_mdr: entry && entry.skill_bonus_pct ? "+" + entry.skill_bonus_pct + "%" : " ",
	}) },
```

**Rules:**
- Return a value for every field when `entry` is `null`: `" "` (single space) for a display span, since Roll20 ignores a `setAttrs` to `""`, and `"0"` for anything used inside dice math. Never return early, and never return `null` (Armor did until 2026-12-28, so clearing its preset left the old values in the row). An editable input the preset fills takes `""`, so its placeholder shows as on a new row.
- The effect goes in one `effect` field, which the preview and the bubble both show (Step 4). CSS handles the clipping; never truncate in JS.
- All display strings through `tr()`. If the key doesn't exist yet, add it to `translation.json` first.
- A `skill` field holds the `skillDataMap` key: look up `skillDataMap[entry.skill].bonus` for the attr name and `.label` for the display name. Never hardcode the attr name.
- Only computed attrs. The player's own attrs (Qty, Equipped, a typed note) are never in `fields`, so the on-open re-apply cannot overwrite them.
- A field that needs another attr's value goes through a `write` hook (5a).

### 5c — The shared functions

| Function | Job |
|---|---|
| `applyGearPreset(section, prefix, presetKey)` | Looks up the entry, calls `fields`, and writes every field as `prefix + field` (`prefix` is `repeating_SECTIONgear_<id>_`). Hands the write to the section's `write` hook when it has one. |
| `initGearPresets()` | Called once from `initializeSheetOnOpen`: re-applies every stored preset in every section's rows, and fills `emptyDefaults`. First it logs one Change Log line for each revision of a row's preset newer than the row's `SECTION_rev` (`gearRevisionLogRows`, Todo 57). |
| `registerGearPresetWatchers()` | Called once at load: registers the preset select watchers for every section from the table, `change:<repeating>:<preset>`. |

A new section therefore needs no init call, no watcher and no apply function: its table entry is picked up by all three.

---

## Step 6 — Manual Row Pattern

The manual fieldset is always separated from the preset fieldset by a divider rule and preceded by a duplicate column header row, so the header labels apply to both sections.

### 6a — HTML structure

```html
<!-- Divider + duplicate header above the manual fieldset -->
<hr class="sheet-armor-divider"/>
<div class="sheet-SECTION-header">
    <div class="flex-row">
        <!-- exact same header cells as the preset header above -->
        <div class="flex-cell SECTION-name"><span data-i18n="SECTION_item_name-u">Item</span></div>
        <div class="flex-cell SECTION-rarity"><span data-i18n="rarity-u">R</span></div>
        ...
    </div>
</div>
<fieldset class="repeating_SECTIONmanual">
    <div class="...">
        <!-- Hidden persistent attrs at grid-row level -->
        <!-- Main flex-row: text inputs replacing the preset selects -->
        <!-- Advanced panel (if the section has one) -->
    </div>
</fieldset>
```

### 6b — Key differences from the preset fieldset

| Preset fieldset | Manual fieldset |
|---|---|
| `<select>` drives all display fields | User types directly into `<input type="text">` fields |
| Name cell: `<select name="attr_SECTION_preset">` | Name cell: `<input type="text" name="attr_item_name_mdr">` |
| Rarity: `<span>` driven by `applyPreset` | Rarity: `<select>` with C/I/P/R options, `sheet-armor-rarity-select` |
| Read-only display attrs (span) | Editable inputs for every column the user should control |
| `applyPreset` writes all fields on select change | Watchers parse typed input and compute derived fields |
| No blast zone / mode button watchers | Named `const` function registers all button and change watchers |

### 6c — CSS additions

None. The manual rows sit inside the section's `sheet-gear-collapsible` div, so the shared `.sheet-gear-collapsible .flex-row` rule sizes them like the preset rows, and the shared `fieldset[class^="repeating_"]` rule resets the fieldset (D5). A per-section copy fails `test_gear_rows.js`. In Roll20 a `.repeating_SECTIONmanual` selector matches nothing anyway: Roll20 draws repeating rows in a `.repcontainer`.

### 6d — JS: named `const` function for manual watchers

Manual rows have watchers of their own, because they parse what the player types rather than apply a preset. Declare them in one named `const` arrow function in the **Initialization Section** (before `/* Initialization Section - End */`), called from `afterAllSets` inside `initializeSheetOnOpen`. Do not use an IIFE. Before writing one, look for an existing manual section whose watchers do the same job (the weapon, grenade and vehicle manual watchers are already parameterised by section); extend it with a parameter rather than copying it.

```javascript
const registerSECTIONManualWatchers = () => {
	const S = "repeating_SECTIONmanual";
	const id = (src) => {
		const m = (src || "").match(new RegExp(`^${S}_([^_]+)_`));
		return m ? m[1] : null;
	};

	on(`change:${S}:item_name_mdr`, (eventInfo) => {
		const rowId = id(eventInfo.sourceAttribute); if (!rowId) return;
		// ... resolve and setAttrs
	});
};
```

### 6e — Init function extension

```javascript
const initSECTIONManualAttrs = () => {
	getSectionIDs("repeating_SECTIONmanual", (ids) => {
		if (!ids.length) return;
		// fetch and resolve any display attrs for existing rows
	});
};

// In afterAllSets inside initializeSheetOnOpen (the presets are covered by initGearPresets):
initSECTIONManualAttrs();
registerSECTIONManualWatchers();
```

---

## Known Gotchas

| Gotcha | What to do |
|---|---|
| Fields don't clear on deselect | The fields function returns every field for a `null` entry (Step 5b): `" "` for a display span (not `""`, which Roll20 ignores), `"0"` inside dice math. Never return early. |
| `class=` on named spans ignored | Use a wrapper div for styling. The rarity span is the exception — single letter, no truncation needed. |
| Column widths don't add up | When adding or removing a column, adjust the others. Standard total is 813px: 190 + 24 + 24 + 40 + 64 + 471. |
| Tooltip bubble never appears | Bubble class must be `sheet-tooltip-bubble` — NOT `sheet-skill-tooltip-bubble`. The wrong class has no hover rule. Both `sheet-skill-tooltip` and `has-notes` must be on the wrapper div. |
| `overflow: hidden` clips tooltip bubble | Never set `overflow: hidden` on the effect cell or tooltip wrapper. Only the preview div and its inner span get it. |
| Preview text truncates too early | The base `sheet-skill-tooltip` is `display: inline-flex` and sizes to content. Add scoped rules: `display: flex; width: 100%; min-width: 0` on tooltip, `flex: 1 1 0; min-width: 0` on preview div, `display: block; width: 100%` on inner span. |
| Preview text truncated in wrong place | Never truncate in JS. No `substring()`, no hardcoded `"…"`. Write the full translated string to both `_preview_mdr` and `_mdr`. CSS `text-overflow: ellipsis` handles visual clipping. |
| Flex percentages don't work | Use `width: Npx` for all columns. Roll20's global `.flex-cell` rules fight `flex-basis` values. |
| Manual row ID extraction fails | Section name must have NO underscores after `repeating_`. Use `repeating_armormanual` not `repeating_armor_manual`. |
| Repeating section name breaks Roll20 | Roll20 splits repeating section names on underscores. `repeating_foo_bar` is treated as section `"foo"` with sub-key `"bar"`. Always use a single concatenated word after `repeating_`. |
| Roll name shows raw DataMap key | Never use `@{SECTION_preset}` in a roll name. Write `SECTION_name_display_mdr` via `tr(data.name_key)` in the apply function and reference that attr in the roll formula. |
| Val column shows dice icon, not value | Use `sheet-val-roll-static` — a wrapper with a `readonly` input showing the value and an `opacity:0` button covering the cell. The column needs `position: relative`. No separate button column. |
| Top-level attr unresolved in repeating span | `<span name="attr_gunnery_mdr">` inside a repeating fieldset won't resolve top-level attrs. Write a per-row copy of the value as a hidden attr via the apply function, and add a sync watcher on the source attr. |
| Hardcoded display strings break translation | Any string written to a display attr via `setAttrs` must use `tr()`. Add missing keys to `translation.json` before writing the JS. |
| CSS inserted in wrong section | Always read surrounding section start/end markers, and put the column widths inside the section's own block. A gear section writes no row or fieldset reset (D5). |
| Init overwrites player state | `initGearPresets` re-applies every preset on open and writes only the `fields`. Keep the player's own attrs (Qty, Equipped, HP, ammo) out of `fields`. |

---

## Implementation Checklist

### Preset section (Steps 1–5)

- [ ] `translation.json` — all name keys added and alphabetised
- [ ] `translation.json` — all effect keys added and alphabetised
- [ ] `translation.json` — a summary (`<item>_short-u`) for every item, shorter than its effect text, fitting the cell (`measure_effect_summaries.js`)
- [ ] `translation.json` — section label, preset, placeholder, equipped, effect header keys added
- [ ] `translation.json` — any display strings used in apply function (condition labels, speed, category, fallbacks) added
- [ ] `translation.json` — do NOT add `rarity-u` or `rarity_abbrev_*-u` (already in codebase)
- [ ] HTML data map — all entries have `name_key`, `effect_key`, `effect_short_key`, `cost`, `rarity`, `source`
- [ ] HTML data map — `rarity` value is exactly `"common"`, `"permit"`, `"restricted"`, or `"illegal"`
- [ ] HTML data map — `skill` field holds skillDataMap key, not sheet attr name
- [ ] HTML data map — entries alphabetised within the map
- [ ] HTML section — collapse checkbox `id` and `for=` match
- [ ] HTML section — added rows only, no fixed rows above them (Todo 190)
- [ ] HTML section — repeating fieldset class is `repeating_SECTIONgear`
- [ ] HTML section — rarity cell between name and equipped in every row and header
- [ ] HTML effect cells — wrapper div carries the class, not the named span
- [ ] HTML effect cells — tooltip div uses `class="sheet-skill-tooltip has-notes"` (both classes)
- [ ] HTML effect cells — bubble div uses `class="sheet-tooltip-bubble"` (NOT `sheet-skill-tooltip-bubble`)
- [ ] HTML effect cells — both `_preview_mdr` and `_mdr` attrs get full text; no JS truncation
- [ ] HTML roll names — use `SECTION_name_display_mdr` attr, not raw preset select attr
- [ ] HTML val+roll columns — use `sheet-val-roll-static` wrapper; no separate button column
- [ ] HTML rarity cells — plain named span, no wrapper div needed
- [ ] CSS — column widths in pixels, not flex percentages
- [ ] CSS — total column width 813px (190 + 24 + 24 + 40 + 64 + 471)
- [ ] CSS — no row or fieldset rule for the section (`test_gear_rows.js`)
- [ ] CSS — tooltip scoped rules added for preview width
- [ ] CSS — val+roll columns have `position: relative`
- [ ] JS — one `gearPresetSections` entry (`map`, `repeating`, `preset`, `fields`), alphabetical by key, and the section added to `difftest_gear_presets.js` with its baseline saved again
- [ ] JS — no `applySECTIONPreset`, `applySECTIONPresetStatic`, `initSECTIONPresets` or preset select watchers
- [ ] JS — `fields` returns every owned attr, with `" "` or `"0"` for a `null` entry; no early return
- [ ] JS — rarity through `rarityAbbrevKey` and price through `gearPriceText` (both in `gearEffectFields`); the manual row has a typed `attr_SECTION_price_mdr` number input
- [ ] JS — any other attr the fields need read in a `write` hook
- [ ] JS — the player's own attrs (Qty, Equipped) not in `fields`
- [ ] JS — all display strings via `tr()`, no hardcoded English
- [ ] JS — no `substring()` or `"…"` truncation

### Manual section (Step 6)

- [ ] HTML — `<hr class="sheet-armor-divider"/>` before manual header
- [ ] HTML — duplicate header div with identical cells above manual fieldset
- [ ] HTML — manual fieldset class is `repeating_SECTIONmanual` (no mid-word underscores)
- [ ] HTML — hidden persistent attrs at grid-row level (not inside `flex-row`)
- [ ] HTML — rarity is a `<select>` not a `<span>` (user picks C/I/P/R)
- [ ] HTML — all display fields are `<input type="text">` (user editable)
- [ ] CSS — none for the manual rows (the shared row and fieldset rules cover them)
- [ ] JS — `registerSECTIONManualWatchers` declared as `const` arrow function, called from `afterAllSets`, unless an existing parameterised manual watcher can take the section
- [ ] JS — `initSECTIONManualAttrs()` defined and called from `afterAllSets`

---

## Existing Data Maps Available

The Gear tab's DataMaps, generated from `ghost_of_arcadia.html` on 2026-12-23. *Prefix* is the shared start of the entries' `name_key`; *Extra fields* are the fields beyond `name_key`, `cost`, `rarity`, `effect_key` and `source`. The weapon, explosive and vehicle maps are listed in Claude.md.

| Const name | Entries | Prefix | Extra fields |
|---|---|---|---|
| `arcaneSuppliesDataMap` | 8 | `gear_` | `legacy`, `revisions`, `skill`, `skill_bonus_pct`, `uses` (Volume II since 2027-01-01, Todo 57) |
| `armorDataMap` | 15 | `armor_` | `layer`, `layer_key`, `pcell_required`, `physical`, `retired`, `revisions`, `traits`, `unpowered`, `veil` (Volume II catalog since 2026-12-30, Todo 57; the retired Duskweave Jacket keeps its old `category`, `category_key` and `trait_keys`) |
| `botsDataMap` | 5 | `bot_` | `armed`, `security_rating` |
| `bypassToolsDataMap` | 20 | `gear_` | `legacy`, `revisions`, `skill`, `skill_bonus_die`, `skill_bonus_pct` (Security & Infiltration, Volume II since 2027-01-01, Todo 57) |
| `clothingDataMap` | 16 | `clothing_` | `legacy`, `revisions` (Volume II since 2027-01-01, Todo 57) |
| `commsDataMap` | 5 | `gear_` | merged 2027-01-01 (Todo 57): every entry `retired` with `moved_to` |
| `disguiseGearDataMap` | 4 | `gear_` | merged 2027-01-01 (Todo 57): every entry `retired` with `moved_to` |
| `dronesDataMap` | 7 | `drone_` | `armed`, `disposable` |
| `entertainmentDataMap` | 19 | `ent_` | `category`, `cost_max`, `cost_min`, `illegal_risk`, `lang_rating`, `requires_skill_rig`, `skill_bonus_pct`, `uses` |
| `medtechDataMap` | 11 | `gear_` | `extra_benefit`, `field_treatment`, `heal_roll`, `heals_strain`, `revisions`, `roll_required`, `skill_bonus_pct`, `ticks_saturation`, `uses` (Volume II since 2026-12-31, Todo 57) |
| `omnidecksDataMap` | 8 | `gear_` | `mod_slots`, `program_slots`, `revisions`, `stability` (Volume II since 2027-01-01, Todo 57) |
| `omniDevicesDataMap` | 10 | `gear_` | `legacy`, `profiles` (Volume II since 2027-01-01, Todo 57; the five legacy Omnis keep `arcane_compat`, `privacy_mode` and `veil_reg`) |
| `pharmaceuticalsDataMap` | 14 | `pharma_` | `moved_to`, `retired`, `revisions` (Volume II since 2026-12-31; ShockBright's name key is `gear_shockbright-u`, shared with its retired Strain Compound entry) |
| `professionalToolsDataMap` | 10 | `gear_` | `legacy`, `revisions`, `skill`, `skill_bonus_die`, `skill_bonus_pct` (new 2027-01-01, Todo 57) |
| `strainCompoundsDataMap` | 6 | `gear_` | `dose_count`, `moved_to`, `retired`, `revisions`, `strain_restore` (Volume II since 2026-12-31: `daily_limit` is gone; the retired ShockBright and VoxStim keep theirs) |
| `surveillanceDataMap` | 25 | `gear_` | `legacy`, `skill`, `skill_bonus_pct` (Communications, Surveillance & Sensors, Volume II since 2027-01-01, Todo 57) |
| `survivalGearDataMap` | 29 | `gear_` | `legacy`, `skill`, `skill_bonus_die`, `skill_bonus_pct`, `uses` (Volume II since 2027-01-01, Todo 57) |
| `utilityGearDataMap` | 13 | `gear_` | `legacy`, `moved_to`, `retired`, `revisions`, `skill`, `skill_bonus_pct` (the P-CELLs and the Smartlink HUD Visor; the other nine moved to other sections 2027-01-01, Todo 57) |
