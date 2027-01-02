### translation.json
- **Every `data-i18n` attribute in HTML needs a matching key.** Missing keys silently show the key string instead of translated text in Roll20.
- **Every new feature needs its translation keys added first**, before the HTML is written.
- **No duplicate keys.** Roll20 may silently use whichever duplicate it encounters first.
- **Multi-key insertions must sort the whole affected range**, not append after an anchor.
- **Never round-trip `translation.json` values through `json.loads` + manual write.** `json.loads` decodes `\n` escape sequences into literal newline characters, and a manual write loop that only re-escapes `\` and `"` silently corrupts all multi-line values. Work on the **raw string**: find the alphabetical insertion point by scanning raw key lines with regex, then splice the new raw JSON line in directly. Never deserialize values — only deserialize keys for position lookup.

### HTML / Sheet Workers
- **Manual section watcher functions must be `const` arrow functions, not IIFEs.**
- **Repeating section attribute keys inside `<fieldset>` do NOT get the `attr_` prefix** — Roll20 adds `repeating_sectionname_id_` automatically. But the `name` attribute still needs `attr_` inside the fieldset.
- **CSS classes must have the `sheet-` prefix.**
- **Do not hard-code theme colors.** Always use CSS variables.
- **Checkbox values should be `value="1"`.**
- **Never hardcode display strings in sheet workers.** Every user-visible string written via `setAttrs` must use `tr()` against a translation key.
- **Never truncate text in JavaScript.** CSS `text-overflow: ellipsis` handles all visual truncation.
- **Roll names must use display attrs, not raw select values.** `@{vweapon_preset}` resolves to the DataMap key, not the display name. Write a `_name_display_mdr` attr via `tr(data.name_key)` and reference that.
- **`vweapon_effect_mdr` must hold effect/traits text, not the weapon name.**
- **Init functions must preserve player state.** Never unconditionally overwrite current HP or other player-editable values on `sheet:opened`.
- **`@{attr}` in spans inside repeating fieldsets won't resolve top-level attrs.** Write a per-row copy via the apply function and a sync watcher.
- **Prefer `select_sep_*` options over `<optgroup>` inside repeating fieldsets.** Roll20 drops the group *headers*, but the child `<option>` values still resolve and persist correctly — verified 2026-08-01. The consequence is cosmetic, not functional. Do not treat an existing `<optgroup>` as the cause of a data-loss bug.
- **All `<option>` elements in preset selects must have `data-i18n`.** The inline text is a fallback only.
- **All separator options use `select_sep_*` keys** with the `── Label ──` format, and `value="sep" disabled`, never `value=""`: an emptied select would land on the last separator instead of its placeholder, and the row's rolls fail (Todo 198, 2027-01-01; `test_weapon_rows_kept.js` S1). Do not reuse existing label keys.
- **A dropdown's placeholder (its empty first option) reads `— Select <thing> —`**, or `— <thing> —` where the dropdown is too narrow (measure it in headless Chrome with the real font: about 20px goes to the arrow), with a `data-i18n` key and the same fallback text. Ruled by Kameron 2026-12-22 (design reuse review D10). `test_placeholders.js` checks every one. The career selects' group headers are separators (`── Arcane ──`, `── Core ──`, `── Specialist ──`, Todo 107), shortened to fit the 147px select, which shows the first one as its default; they keep their values (`1A`, `1S`, `2A`, `2S`, `2P`) and stay pickable, since a disabled first option would make the browser show the next career instead. The Primary Arcane School select has its own placeholder, `— Arcane School —` (`primary_arcane_school_placeholder-u`, value `@{none}`).
- **`tr` is function-scoped, not module-level.** Every top-level or standalone function that calls `tr()` must declare it locally. Functions declared as `function foo()` have no access to a `tr` defined in a sibling arrow function. The definitive fix is to promote `tr` to a true module-level `const` above all DataMaps.
- **Tracker strain deduction — `tr` ReferenceError silently kills all tracker rolls.** `handleTrackerStrainDeduction` is called by every tracker checkbox `change:`. Without a local `tr`, every check throws and the roll never fires.
- **When building a new repeating section that parallels an existing one, audit every `on()` watcher that references the existing section.** `repeating_spellpreset` was built as a parallel to `repeating_spellsmdr` and the prepared-cost and XP-cost watchers were never cloned, so they silently only counted manual rows.
- **`initXxxPresets()` must only restore computed/mirror attrs — never call `applyXxxPreset` from init** where the row holds player-edited stateful values. For purely computed display attrs (name, rarity, roll type, effect text) that the player never edits, calling apply from init is correct and necessary.
- **Tooltip preview and bubble serve different purposes and must hold different values.** Preview = short terse summary; bubble = full rich description via `tr(data.effect_summary_key)`.
- **`buildXxxEffectStr` helpers may return `""` for valid presets**, which makes the bubble invisible. Use `tr(data.effect_summary_key)` for the bubble.
- **Tooltip hover area collapses when preview text is empty.** Add `min-height: var(--cs_row_height)`.
- **Absolutely-positioned buttons fill their `position: relative` ancestor, not just the visible label.** Add `width: fit-content` to the wrapper.
- **`@{attr}` in roll button `value=` strings inside repeating sections requires a `name="attr_X"` input in the same row** — **exactly one**. If a visible input already declares the attr, do not add a hidden twin.
- **Duplicate attr declarations: hidden + visible with disagreeing defaults and no worker write is a distinct bug class.** All three conditions are required. Roll20 never commits the hidden input's default, so the attr does not exist and the visible twin renders blank; a repeating row's re-render can then propagate the hidden default, so the value appears — and vanishes on reload. Plain duplication is common (197 instances sheet-wide) and usually harmless. `D1` flags only the dangerous combination. **It does not cover visible+visible duplication** — see `otherskill11` under Bugs.
- **Roll20 does NOT initialise `type="hidden"` input `value=""` defaults into the attribute store.** Always write initial values explicitly.
- **An attr used in both a dice formula and a display span must hold a valid dice expression, not a display string.** Split into two attrs. The same applies to any formatted value: `lifestyle_monthly_total_mdr` goes through `lsFmtCr` and is a display string, so arithmetic against it needs the raw number.
- **`setAttrs` with `""` may not visually clear a `<span>`.** Use `" "`.
- **DataMap `daily_limit: null` must be handled explicitly.** `String(null)` produces `"null"`.
- **Cyberware bonus stats must use the base+bonus pattern**, not write back to the raw stat. Store the player's raw value in `attr_X_base`; cyberware writes `attr_X = X_base + bonus_total`; a `change:X` watcher back-calculates `X_base`.
- **`setAttrs` callbacks fire after writes are committed; `change:` watchers fire before.** Multi-row bonus aggregation must use callbacks.
- **Double-fire from watcher + callback: remove one.** Callbacks are preferred.
- **Deselecting a preset must explicitly zero all computed bonus fields**, including hidden bonus attrs, and call the recalc in its callback.
- **Mod slot checkboxes must gate both capacity and stat bonuses.** Read `show_modN` alongside the values in the same `getAttrs`.
- **Cyberware mod slot debugging: always verify the mod slot equipped checkbox is checked first.** `cyberoptics_show_modN` must equal `"1"` or the slot is invisible to all JS logic regardless of preset. Check this before any code investigation.
- **Init with multiple async apply calls needs a barrier before the final recalc.** Set a suppress flag, then use a `getAttrs` callback as the barrier.
- **STR watcher loop: `registerStatHandler` must not write back to `attr_str`.**
- **`overflow: hidden` on an effect cell clips the absolutely-positioned tooltip bubble.** Use `overflow: visible` on the cell; clip only the preview span.
- **Mod rows in static sections need the same checkbox-gated capacity recalc as repeating sections.**
- **Regex-based HTML stripping of named block types will leave orphaned closing tags.** After any bulk HTML removal, grep for the removal marker and inspect each remnant. A stale `</div>` closes the wrong ancestor and collapses all subsequent content.

### Ancestry Talents & Session Tracker

- **Renaming or removing a DataMap talent key that players may have checked requires an attr migration shipped in the same change.** Orphaned attrs can create a checked-dependent / unchecked-prereq combination that deadlocks **both** checkboxes with no UI escape.
- **`isLocked()` locks a prereq regardless of the prereq's own checked state.** Any future attr write path must never produce checked-dependent/unchecked-prereq states.
- **The tracker row visibility is CSS-enumerated per talent.** The JS writing `show_{race}_{key} = "1"` is **not** evidence the tracker works; a console log can show the attr correctly set while the row silently never renders.
- **Never declare a file/layer out of scope based on the *kind* of change — grep every renamed or removed identifier across ALL project files.** "This is a data/HTML change, CSS isn't implicated" was exactly wrong for a talent rename.
- **When a test console log shows no trace output from a newly added function, first check whether the log predates the build.**

### CSS
- **Respect section boundaries.** Read the surrounding markers before inserting.
- **Use `sheet-val-roll-static` for value+roll columns.**
- **Tooltip bubble class is `sheet-tooltip-bubble`**, not `sheet-skill-tooltip-bubble`.
- **Never set `overflow: hidden` on the tooltip wrapper or effect cell container.**
- **Tooltip preview width requires explicit flex rules.**
- **Tooltip bubble needs `white-space: normal`** when content comes from translated DataMap text.
- **A Ledger field takes its read-only look from the `sheet-readonly` class, not the `readonly` attribute.** With the attribute, `.sheet-attr-input-small[readonly]` (the disabled background) outranks a one-class colour rule such as `.sheet-skill-remain`, so the field came out dark. Found 2026-12-24 (Todo 40) on the Step 7 Remaining fields: copy the existing Skill Points Remaining markup, which has no `readonly` attribute.
- **Add `min-height: var(--cs_row_height)` to tooltip wrappers for effect cells.**
- **A choice of one skill uses the skill pick pattern, never one long dropdown.** A category select (`.sheet-pick-category` with its hidden `.sheet-pick-cat` copy) and one `.sheet-pick-skill` select per category, shown by CSS, as the ancestry skill picks, the Mundane bonus Skill and (since design reuse review D3, 2026-12-22) the Lifestyle Training Facility do. A 90-skill single select was rejected (Mundane bonus Skill, 2026-12-22).
- **Help text uses the skill-notes bubble** (`.sheet-skill-tooltip.has-notes` wrapping a `.skill-label` and a `.sheet-tooltip-bubble` with a `.tooltip-label` heading), never a `title`; the general rule and the `pointer-events` trap are in roll20-sheet-css. Since design reuse review D1 (2026-12-22) the sheet has no `title` or `data-i18n-title` at all, and `test_tooltips.js` fails on any. Help on an input wraps the input (the Major Wounds boxes); help on a heading moves the heading's `data-i18n` onto a `skill-label` span inside it (the Tracker's Rest heading). Several texts in one bubble are one `<span data-i18n>` each, shown as paragraphs. The Armor Totals label needed `pointer-events: auto` on its wrapper.
- **A repeating roll button reads only inputs in its row** (roll20-buttons). GoA follows the Pharma row: the card text is a hidden input beside the tooltip span (`pharma_effect_full_mdr`, and since 2026-12-22 `medtech_effect_mdr`). `test_roll_refs.js` checks every repeating roll button.
- **A GoA card that rolls nothing sends `{{norolled=1}}`**, which `coc-dice-roll` hides its Rolled row on, never a constant `{{diceroll=[[0]]}}`, and still carries text (the item's effect at least); `test_no_zero_roll.js` checks it.
- **A roll template row that depends on an attr** carries the whole property in that attr, or nothing (roll20-roll-templates): `home_district_roll` holds `{{homedistrict=...}}` for the Navigate and Streetwise cards.
- **GoA chat card columns are one fixed split** (Todo 36, confirmed in chat 2026-12-19): every card with a label column has `table-layout: fixed` and a label column of 45 percent, so every card has the same `valueLeft`. A long nowrap label wraps with `template_label_wrap`. `test_roll_template_columns.js` asserts it, its K3 catches a card selector line missing its comma (the Strain card's values were left-aligned for months that way), and `roll_template_columns_probe.js` measures `valueLeft` and `clipped` in chat.
- **GoA card variables live on each card's root** (the `coc-1` card lost them in chat on 2026-12-18 to an asterisk in a CSS comment; general rule in roll20-roll-templates). `test_roll20_css_restrictions.js` enforces the wiki's restrictions; `roll_template_probe.js` is the chat check every card delivery names (`goa-verification`, `sandbox-tests.md`).
- **A smaller font for a header label goes on the header cell, never on the column rule.** A `.cw-capacity-used { font-size: x-small }` column rule fitted the "Capacity Used" label but made the numbers under it, and under HP Bonus, Slots and Cap. Req., extra small too (from `f7ebf52` until 2026-12-22). Scope it as the Capacity header does: `.sheet-cw-opt-header .cw-capacity`. `test_cybertech_columns.js` checks the Cybertech columns.
- **Duplicate `flex-row` rules in the same section are harmless but must be consolidated.**
- **Roll20 CSS toggle buttons for repeating sections: use the exact impale/noimpale pattern** — one `input[type="hidden"]` with a combined value, buttons as immediate DOM siblings, `[value="X"] + button.class` adjacent sibling selectors. Two separate toggle inputs do not work.
- **Roll toggle CSS hide rules must be placed AFTER the global `button[type="roll"].new-roll { display: flex }` rule and must include `button[type="roll"]` in the selector.** Specificity: global (0,5,1); hide rules with only the class (0,4,0) lose regardless of order; with the element (0,5,1) they tie and win only when declared later; show rules at (0,6,1) beat both.
- **All flex-cell columns in a repeating section must have explicit `flex: 0 0 Xpx`** to prevent alignment drift.
- **An insert anchored on a preceding rule must not repeat that rule's text.** Count braces before and after every CSS edit.
- **Verify column pixel totals sum to 813px** (the sheet width minus borders) after any column change.

### Roll20 CSS: Per-Attribute Edit-Mode Rules Outrank State Colouring

The eight core attributes each have their **own** edit-mode rule —
`.sheet-layout .sheet-edit-controller[value="on"] ~ * input.sheet-edit-toggle-field[name="attr_siz"]`
— in both edit-on and edit-off variants, and both set `background-color` and
`color`. They sit at specificity **(0,8,1)**.

So any state colouring on those inputs must be written **against that selector
shape**, not in the usual controller-sibling form. The below-minimum flag first
shipped at (0,7,1) and never rendered, in any theme, at any file position.

`attr_bloodied_css ~ .sheet-hp-input` works only because `attr_hp` is **not**
one of the eight and has no per-stat edit-mode rule. Copying its shape onto a
stat input does not work.

The working form adds the wrapper and the controller's two attribute selectors
to the edit-mode shape, reaching (0,11,2):

```css
.ui-dialog .tab-content .charsheet .sheet-layout
  .sheet-edit-controller[value="off"] ~ * .sheet-siz-wrapper
  input[name="attr_siz_below_min_css"][value="1"] ~ input.sheet-edit-toggle-field[name="attr_siz"]
```

**Three diagnostic lessons from getting this wrong twice:**

- **A search that excludes the syntax you are looking for returns a confident zero.** The first hunt used a pattern ending `[^{\[]*`, which excludes any selector containing `[` — that is, all twenty-two of them. "No competitors found" meant "broken search", and it was read as evidence.
- **Recount specificity after every selector change.** Dropping an element+class compound to match a known-working rule took the rule from (0,7,2) to (0,7,1) — the "fix" made it strictly worse.
- **When a CSS change does not render, prove which layer is at fault before touching either.** A one-line `debug_on` log settled it in a single round; two speculative CSS rewrites preceded it and both were wasted.

**Extend the guard test in the same commit as the fix it guards.** `test_ancestry_minimums.js` asserted SIZ and INT but not EDU, because it was written while EDU was still a deferred fix. When EDU was corrected the test was not extended, so a negative test that reverted `edu.base` to 15 passed.

**Assert the relationship, not the existence.** `test_stat_minimums.js` computes the specificity of both rules and fails if the state rule does not outrank the edit-mode rule. A check that merely asserts a rule exists passes on a rule that never renders.

- **Inputs do not honour `text-overflow: ellipsis` — they clip silently.** When several inputs in one block hold very different content, a shared width is wrong in both directions. Reallocate per cell rather than widening all. Past roughly 22 characters, switch to the preview + `sheet-tooltip-bubble` pattern. Per-cell overrides can key off `input[name=]` with no markup change.

### Roll20 Action Buttons — Naming and Positioning

Source: https://wiki.roll20.net/Button#Action_Button. Learned 2026-12-13 after a Delivery 5 build used
`act_spell_cast_targeted`: the buttons rendered, covered their cell and did nothing, and the console stayed silent,
because the click was never detected as a sheet worker event. The author read the wiki and gave the rule; it had been
guessed at for three builds before that.

- **No underscores in an action button's name after `act_`.** `act_reduce` works, `act_reduce_dex` does not trigger a
  detectable event. Use hyphens: `act_spell-cast-targeted`, handled by
  `clicked:repeating_spellsmdr:spell-cast-targeted`. Every working handler on the sheet already follows this
  (`weapon-target-prone`, `weapon-mods-toggle`, `spelladvanced`, `weapon1-mode-ss`). The event name is the part after
  `act_`. A name that must be generated from a table needs its hyphens in the table, and a test should assert that no
  registered `clicked:` name contains an underscore after the section.
- **No `position` on any container around an action button inside a repeating row.** The wiki says the button is then
  not recognised. The old val-plus-roll overlay (a `position: relative` wrapper and an absolutely positioned button) is
  right for `type="roll"` buttons and wrong for action buttons. Overlay an action button with a negative top margin
  instead, and keep the wrapper unpositioned. The wiki gives no workaround and does not say how far up the ancestors the
  bug reaches, so a dead action button in a repeating row is first checked for a positioned ancestor.
- **A roll button cannot be intercepted by a sheet worker.** Only an action button raises a `clicked:` event. Anything
  that must act on a roll (deduct Strain, read the result) is an action button that calls `startRoll` and `finishRoll`.
  Needing this does not need an API script.
- **A silent dead button is the symptom of both mistakes.** A click that logs nothing is a click that never became a
  worker event. A handler that logs on entry rules out the worker in one round.

### Roll20 Security Filtering — Forbidden Words

Source: https://wiki.roll20.net/Building_Character_Sheets#Security_Filtering

Roll20 scans the sheet's CSS and markup for forbidden words. One hit anywhere
throws the **whole stylesheet** out ("Potential CSS security violation;
character sheet template styling thrown out"), so a single class name can strip
the styling from every tab. The sheet worker `<script>` is not filtered, which
is why DataMap keys and attr names in the worker can contain the words; the
classes, attr names and values that reach CSS or markup cannot.

The ten words: `data:`, `eval`, `cookie`, `window`, `parent`, `this`,
`behaviour`, `behavior`, `expression`, `moz-binding`.

- **A hyphen is a word boundary to the filter, an underscore is a word
  character.** `.sheet-icon-this-moment` fails; `.sheet-icon-th-is-moment` and
  `ghost-win_dow` pass. `win_dow` is not a word `window`, and `ghost_window`
  passes too, but the sheet's house spelling is `win_dow`.
- **`eval` is forbidden anywhere inside a name**, so `retrieval` and `medieval`
  fail even though they are not the function.
- **Never use the class `.sheet-new-window`.**
- **Respell the class and leave the key.** When a talent key contains a
  forbidden word, only the markup and CSS spelling changes (`th-is`,
  `win_dow`, `be_havioral_read`); the DataMap key, `translation.json` keys and
  stored attrs stay, so no migration is needed. Where the key itself is the
  problem (`behavioral_read`), the key is respelled once and the source data is
  mapped onto it in the apply tooling.
- **Enforcement.** `validate_presets.py` R3 searches the CSS and the markup
  before the worker, comment-stripped, for all ten words. `careerlib.dash()`
  respells them when generating tracker classes. Neither replaces a look at the
  sandbox console, which should show no "Potential CSS security violation".
- **Why a rule here.** On 2026-12-07 "correcting" the Icon tracker's `th-is`
  class took the styling down, and a `ghost-window` class had the same effect.
  Both were found only in Roll20. The rule had lived in a validator comment and
  chat notes, which a fresh session does not read first.

### Roll20 API Scripts
- **API scripts are server-side only.** Communication is only through attribute changes and chat messages.
- **`on('ready', ...)` is required** as the entry point. Code outside it runs before the sandbox is initialized and fails silently.

### Roll20 CSS Sibling Selector Rules
- **CSS `~` only selects siblings with the exact same parent.** Confirm in the HTML that the controller input and the target container share the **same immediate parent element** before writing the rule.
- **Roll20 renders `<fieldset class="repeating_X">` as `<div class="repcontainer" data-groupname="repeating_X">`.** Never use `.repeating_X` as a CSS selector — it reaches no row. The fieldset stays in the page as a hidden template (`display: none`, sandbox 2026-12-24); the rows are in the `.repcontainer`. Todo 177 (2026-12-30) found twenty such selectors, among them the Med-Tech, strain compound and pharmaceutical Use buttons left at 24px over a 41px box; `test_repcontainer_css.js` D1 now fails on any `.repeating_` selector.
- **A CSS controller input that must reach multiple repeating sections must be placed as a sibling of all their parent wrappers, not inside any one of them.** Then use `input ~ .sheet-colrow .repcontainer[data-groupname="repeating_X"] .target-class`.

### Roll20 Repeating Section Row Add Behavior
- **Roll20 does NOT fire `change:` events reliably for all attrs on new row add.** Checkboxes initialise unchecked with no stored value and no change fires. **Do not rely on any per-row watcher to initialise display state for a brand new row.**
- **Roll20 attribute names are always lowercase.** Using uppercase in an attr name causes silent failures.
- **Roll20 checkboxes must use `value="1"` for reliable change event firing.** Never rely on same-name checkboxes with different values for radio-like behaviour.
- **The most reliable add-row proxy is a select that initialises to a non-empty value, OR a fully CSS-driven approach that requires no per-row JS write at all.** The CSS-driven approach cannot race with Roll20's row initialisation sequence and is always preferable for display state.
- **`getSectionIDs` called from a `change:` watcher that fires on row add may not include the new row's ID.** Either write directly to the triggering row using its prefix from `eventInfo.sourceAttribute`, or eliminate the per-row write with a global CSS controller.

### Ancestry Talent XP Spent goes to -10 on purpose
- `ancestryTalentXpSpent` starts its sum at -10, the free ancestry talent pick, so a character with no ancestry talents shows **-10** on the Ledger and 10 extra in XP Pool Remaining. **This is a deliberate audit line. Do not floor it at 0 or otherwise "fix" it.** If the pool has been spent down and the -10 is still showing, a reviewer can see that the free 10 went on something other than an ancestry talent. The sheet reports misspent and overspent XP and does not block either. Ruled 2026-12-15, after a session proposed flooring it.

### Every `.repitem` is a flex container
- The sheet's global CSS sets `.repitem` to `display: flex`, so a repeating row's wrapper shrinks to its contents. A row meant to span its section needs `flex: 1 1 100%; width: 100%` on the wrapper. Found 2026-12-15, when the Alteri Mask rows stopped about 200px short of the section edge. Found again 2026-12-30 (Todo 74): the vehicle rows had fixed columns that fell 20px short, and then ran 2px past the border when widened, until the row took `flex: 1 1 auto` and one column grew.
- The shared `.flex-cell input[type="text"]` rule sets `width: 100%` at specificity (0,5,1), above a plain `.charsheet .sheet-<class>` rule (0,4,0), so a width set by class on an input inside a cell is ignored: a cell with one input and a text span gives the input all the spare room, while a cell with two inputs splits it. Name the rule as the shared one is (`.flex-cell input[type="text"].sheet-<class>`) and give it `flex: 0 0 auto`. Found 2026-12-30 (Todo 174): the preset vehicle row's current-HP box was 38px and pushed "/40" right, while the manual row's two boxes shared the cell at 26px.
- A repeating row with a second child (a note line under the main row) gets the two side by side, the second vertically centred over the first, unless the section's items wrap (`flex-wrap: wrap` on its `.repitem`) and the second child takes `flex: 1 1 100%`. Found 2026-12-25 (Todo 136): the safehouse note row had held nothing since April, so it took no width until the District fix filled it, and then printed across the row. Before making a field show for the first time, check this lesson, render it with its real text, and give it the design the same kind of field already has (the safehouse note's first fix left it as bare text under the row; it now uses the residence's Note box, `goa-house-designs`).

### Rules text that states a talent-modified value follows the talent
- If on-sheet rules text states a number, cost, time or capacity that a talent changes, show a version of that text per talent state, switched by the same controller as any derived summary. Static text beside a derived line contradicts it: a capstone Alteri read "two prepared Masks" and "ten minutes of practice" under a header saying 8 and no practice (2026-12-15). Reference: `alteri_mask_rules_1a-u` to `_3c-u` and `.sheet-amask-rv`. Merged wording changes the author's text, so it is shown for approval before it is built.
