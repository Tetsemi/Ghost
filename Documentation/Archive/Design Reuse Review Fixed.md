# Design Reuse Review — fixed findings

The findings of the 2026-12-22 Design Reuse Review that are fixed or closed, moved here word for word from `Documentation/Design Reuse Review.md` on 2026-12-23 at Kameron's request. They keep their IDs (D1 to D10), which commits, the skills and the Todo list cite. The open findings (D4 and D11), the method and the list of designs already consistent stay in the review.

D8 is closed: its Lifestyle pair was fixed, the Lifestyle security boxes were judged a different job and left as they are, the aim families are data-driven, and its fourth case is D7.

## Summary

| # | Finding | Deliberate? | Risk | Size |
|---|---|---|---|---|
| D1 | 84 browser tooltips beside the themed bubble, plus 240 untranslated "Toggle section" tooltips | No | Low | Medium: **fixed 2026-12-22** |
| D2 | Home District is one 37-option select; the residence already uses Zone then District | No (built 2026-12-22) | Low | Small: **fixed 2026-12-22** |
| D3 | Two designs for choosing a skill: the Lifestyle training facility and the skill pick | No | Medium | Small–medium: **fixed 2026-12-22** |
| D5 | The same gear row CSS rule written 18 times | No | Low | Small: **fixed 2026-12-22** |
| D6 | One collapse design, its CSS copied per tab; the Summary tab works the opposite way | Partly | Low | Small: **fixed 2026-12-22** |
| D7 | The exclusive skill set rule is written twice, once for Careers and once for Backgrounds | No | Medium | Small: **fixed 2026-12-22** |
| D8 | Exclusive tick boxes done four ways | Partly | Low | Small: **Lifestyle pair fixed 2026-12-22** |
| D9 | Cyberware capacity functions copied three times | No | Low | Small: **fixed 2026-12-22** |
| D10 | Five placeholder styles for an empty select | No | Low | Small: **fixed 2026-12-22** |

## D1. Browser tooltips beside the themed bubble

**The house design** is the skill-notes bubble (`.sheet-skill-tooltip.has-notes` with a `.sheet-tooltip-bubble`), used 202 times. It follows the sheet theme.

**Found:**
- **84 `data-i18n-title` tooltips**, which the browser draws dark-on-light whatever the theme: Gear 39, Cybertech 34, Combat 7, the top of the sheet 2 (Major Wound threshold and Active Major Wounds), Tracker 1 (Full Rest) and Change Log 1.
- **Most of them only repeat the column heading** ("Armor Preset", "Mod Name" 24 times, "Name" 6 times). They add nothing a player needs, and could simply be removed.
- **Real help text sits in 11 of them:** Major Wound threshold, Active Major Wounds, armor totals (2), the armor layer note, Full Rest, Cybertech Vitality and Neuralware slots (4), and the Change Log expand box. Five were added or reworded in December, the latest `armor_layer_limited_title-u` on 2026-12-22, so the habit carried on until the rule was written.
- **240 plain `title="Toggle section"` (227) and `title="Toggle rules"` (13)** sit on the collapse labels. They are hardcoded English with no translation key, which also breaks the i18n rule.

**Recommendation:** move the 11 real help texts into the bubble, and remove the tooltips that repeat a heading. For the collapse labels, either give them a translation key or remove them, since the + and − already say what the label does. Markup and translations only; no attrs change.

**Fixed 2026-12-22.** The 11 help texts moved into bubbles: on the two Major Wounds boxes, and on the Armor Totals, Rest, Vitality Used, Neuralware Slots and Change Log Detail headings. The Change Log help was reworded to say what the row box does. The 73 heading repeats and the 240 collapse-label tooltips were removed, along with the 17 translation keys only those tooltips used. The base bubble rule now resets bold, alignment and capitals, so a bubble on a heading reads as body text. `test_tooltips.js` in the gate fails on any new browser tooltip. The sandbox test then found the Armor Totals bubble never opened: the label's cell shares a `pointer-events: none` rule with the read-only totals. A rule now gives the bubble's wrapper hover back, and `test_tooltips.js` checks for the case.

## D2. Home District: a flat list where the sheet uses Zone then District

**The house design** is the residence's Zone select followed by that zone's District select, used for the Primary Residence (`lifestyle_zone_select`) and every safehouse (`safehouse_zone`).

**Found:** the Home District (item 75, built 2026-12-22) is one select of all 36 districts in alphabetical order. It should have reused the residence's pair; this is the same mistake as the first Mundane build.

**Recommendation:** rebuild it as Zone then District. Keep `home_district` as the resolved district key, as `mundane_bonus_skill` is, so existing picks keep working and no migration is needed. The roll card text and the themed help stay as they are.

**Fixed 2026-12-22** as recommended: the residence's Zone select and per-zone District selects were copied with only the attr names changed, and the residence's CSS rule extended to them.

## D3. Two designs for choosing a skill

**Found:**
- **The Lifestyle training facility** (April 2026) uses its own design: `lf_training_skill_group`, a hidden `_ctrl` copy written by a worker, `.lf-skill-group-block` CSS, and a category list that includes Magic but not Language.
- **The skill pick** (December 2026) uses a hidden input with the same name as the category select, the `.sheet-pick-*` classes, and the lock rule. It is used by 12 ancestry picks and now the Mundane bonus Skill.
- **The skill pick came second.** It was built in parallel instead of extending the Lifestyle design, but it is the one the rule now names, so it is the one to keep.

**Recommendation:** move the Lifestyle training facility onto the skill pick markup and CSS, keeping its Magic category. Its attrs live in a repeating section, so either keep their names or ship a migration. That's the one decision needed before building.

**Fixed 2026-12-22.** The Training Facility cell is now a skill pick: the shared `.sheet-skill-pick` markup and CSS, with a hidden `attr_lf_training_skill_group` copy of the category select in place of the worker-written `lf_training_skill_group_ctrl`. The attr names did not change, so stored picks keep working and no migration was needed. The shared show rule gained a Magic category. Volume II, Chapter 20 lets a facility train any one Skill, so a Language category (Caltheran and Language (Other)) was added; Language (Own) is left out, since every character has it trained and the facility gives nothing for a trained Skill. A headless render showed the same visible select, widths (90px and 173px) and computed styles for each category before and after. The Lifestyle-only CSS and 13 translation keys only it used were removed. `test_training_skill_pick.js` is in the gate.

## D5. Gear row CSS copied per section

**Found:** the same `display: flex` row rule is written 18 times, once per gear and manual section (`.repeating_clothinggear .flex-row`, `.repeating_disguisegear .flex-row` and so on). The fieldset reset is written 5 times, and the roll button rule twice.

**Recommendation:** one shared class on the gear rows, and one rule. This pairs naturally with D4 and the template rewrite.

**Fixed 2026-12-22.** No new class was needed: `.sheet-gear-collapsible`, already on every Gear and Vehicles section, reaches the same 86 rows in the raw markup. **Correction (same day):** in Roll20 a `.repeating_x` selector matches nothing, because Roll20 draws repeating rows in a `.repcontainer` (roll20-sheet-css says so; the skill was not loaded for this work). Most of the 18 copies therefore styled only the header and default rows in Roll20, and the repeating rows took the same declarations from the existing `.repitem .flex-row` rule. The shared rule reaches the `.repcontainer` rows too, with identical declarations, so nothing visible changed, and the sandbox passed. The offline computed-style comparison below was of the raw markup, not of Roll20's page. One rule on it replaced them; the Vehicles and Vehicle Weapons rows keep a small rule for their smaller text. One `fieldset[class^="repeating_"]` rule replaced ten fieldset resets across the sheet, and the Pharma value-roll button joined the weapon, MedTech and Strain rule. A headless Chrome comparison of the computed style of all 465 rows, value-roll buttons and fieldsets showed no change, apart from 29 fieldsets that had no reset. In the sandbox the probe found no fieldset on Roll20's page at all (it draws the rows in a `.repcontainer`), so nothing visible could change; the rule is only a tidy default for offline renders. The gear template now says not to write per-section row or fieldset rules. `test_gear_rows.js` is in the gate.

## D6. Collapsible sections

**The house design** is a `.sheet-top-collapse` checkbox, a `.sheet-top-collapse-hit` label in the heading, and two rules: hide `.sheet-section-body` and show "+" when checked. It is used for 440 sections.

**Found:**
- **The two rules are copied nine times**, differing only by the tab or container class: racial traits, ancestry tiers, the top two-column block, Combat, Cybertech, Inventory, Gear, career tiers and Lifestyle.
- **The Summary tab works the other way round:** `.sheet-summary-toggle`, where checked means open, with drawers. Its drawers behave differently on purpose, so this one looks deliberate.
- **Weapon mods** collapse through a hidden attr that a worker writes. That is needed because the collapse state lives in the weapon row.
- **Naming:** the ancestry `*_traits_open` attrs mean *collapsed* when ticked. Renaming them needs a migration, so leave the names and note them.

**Recommendation:** replace the nine copies with one generic rule. Leave the Summary drawers and the weapon mods as they are.

**Fixed 2026-12-22.** One pair of rules, scoped to `.sheet-tab-content` so it stays above the tiers' `display: flex` body rules, replaced the eight copies. A headless Chrome run ticked all 210 collapse boxes before and after: 207 behave exactly as before, and the three Vehicles sections (Vehicles, Vehicle Weapons, Vehicle Mods), which had used the Gear class outside the Gear tab and never collapsed, now do. The top two-column block, the Summary drawers and the weapon mods were left as they are. `test_collapse.js` is in the gate.

## D7. Exclusive skill sets written twice

**Found:**
- **Careers use a shared function:** `applyExclusiveToSkillList` (August 2025) takes a list and an attr-name function. It locks the rest of a set when one member is ticked, and when two are ticked it keeps the first and unticks the others.
- **The Background limiter repeats the same algorithm inline** (January 2026), inside `registerBackgroundSkillLimiterV2`, with its own lock naming (`bg_<skill>_lock` rather than `<checkbox>_lock`).

**Recommendation:** let the Background limiter call the shared function, adding a parameter for the lock name so no attr is renamed. It runs during character creation, so the sandbox test needs the Backgrounds with exclusive sets.

**Fixed 2026-12-22.** The Background limiter cannot call `applyExclusiveToSkillList` itself, because that function reads and writes on its own while the limiter must apply its 5-skill cap to the result in the same write. So the rule moved into a pure function, `exclusiveSetUpdates(sets, values, cbName, lockName)`, which returns the writes, the skills it unticked and the locks it set; `applyExclusiveToSkillList` and the limiter both call it, each with its own attr names, so nothing is renamed. A side-by-side run of the old and new code over random tick and lock states for the 11 Backgrounds and 10 Careers with exclusive sets gave identical writes (12,600 cases). `test_exclusive_rules.js` is in the gate. **Also found, left alone:** `registerCareerSkillLimiter` has a third inline copy for the primary career, writing the same `cs_<career>_<skill>_mdr_checkbox` attrs that `applyExclusiveToSkillList` writes for the primary skills just before it. It runs over every skill in the sets, not only the primary list, so folding it in changes what happens to secondary skills in a set; it needs its own look (Todo 104).

## D8. Exclusive tick boxes

**Found four ways of "ticking one unticks the others":**
- **`enforceLfLocExclusive` and `enforceLaLocExclusive`:** two copies of one 14-line function, for Lifestyle features and amenities.
- **Lifestyle security (item 49, 2026-12-22):** done inline inside `recalcLifestyleTotals`.
- **Quick and Focused Aim (item 47):** handled by the weapon tag families' `exclusive` kind, which is data-driven.
- **The exclusive skill sets** (D7).

**Recommendation:** merge the two Lifestyle copies into one parameterised function now. Whether security should use it too can be decided then; the aim families are data-driven and fine.

**Fixed 2026-12-22 (the Lifestyle pair).** `enforceLocExclusive(section, field, eventInfo)` replaces the two copies, which stay as one-line wrappers so the watchers did not move; the side-by-side run above covered them (1,000 cases, identical). Security stays as it is: its boxes are static attrs on the residence, not a repeating row, and a character saved with several ticked keeps the best package rather than the one just ticked, so it is not the same job.

## D9. Cyberware capacity functions

**Found:**
- **`recalcOpticsCapacityUsed` and `recalcAudioCapacityUsed`** are identical apart from the attr prefix.
- **`recalcLimbCapacityUsed`** is the same again, with the prefix passed in.

**Recommendation:** one function taking the prefix, which `recalcLimbCapacityUsed` already nearly is.

**Fixed 2026-12-22.** `recalcModCapacityUsed(stem)` sums the ticked slots for any item, the stem being `cyberoptics`, `cyberaudio` or a cyberlimb row's prefix plus `limb`. The three old functions stay as one-line wrappers, so none of their 12 call sites moved. A differential run of the old and new functions over 9,000 random stores across all three items gave identical writes. `test_capacity_used.js` is in the gate.

## D10. Placeholder styles

**Found:** the empty first option of a select comes in five styles:
- bare words: "Skill" 100 times, "Skill Category" 12 times;
- `--- select item ---`: 38 times;
- `— Select —`: 31 times;
- `── Skill ──` and similar: 32 times;
- `-- Background --` and similar: 13 times.

`sheet-lessons.md` fixes the `── Label ──` form for separators only; nothing fixes placeholders.

**Recommendation:** Kameron picks one style. It is a change of translation values only: no keys, attrs or markup change.

**Fixed 2026-12-22.** Kameron chose the Select style: `— Select <thing> —`, keeping each placeholder's own noun (Item, Weapon, Armor, Explosive, Deck, Vehicle, Mod, Cyberware, Skill, Category and so on), and the short `— <thing> —` where a headless measurement showed the dropdown too narrow: the Lifestyle zones and districts, the ten spell-school pickers and the Spells School and Type selects, the Background lock, the Ledger XP option, MedTech and Strain (`— Item —`), the Contacts level (`— Level —`, which had no key) and the Training Facility group (`— Group —`, a key of its own because the skill pick category key is shared with wider dropdowns). The 40px cyberlimb Side shows a bare `—`. 47 translation values and the matching HTML fallback text changed, and two keys were added (`contact_level_none-u`, `lifestyle_training_category-u`); no attr changed. The Training Facility group is the one that may still lose its closing dash: its 90px dropdown leaves about 66px for text and `— Group —` is 73px, and widening it would clip Perform (Impersonation) in the skill dropdown beside it. `test_placeholders.js` is in the gate. The career-list headers and the Training Facility group width are Todo 107; the Contacts row's other hardcoded text is Todo 106.
