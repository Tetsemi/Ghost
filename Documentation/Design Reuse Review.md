# Design Reuse Review

Reviewed 2026-12-22 against commit `9f0ca78`, after the *Reuse Existing Designs* rule was added to `Claude/Claude.md`. Findings only: nothing in the sheet was changed. Kameron chooses what to fix; anything chosen becomes a numbered item in `Documentation/Todo list.md` and is built one item at a time, each in a cleanup commit kept apart from behaviour changes.

Much of this code predates the rule, so a finding is not automatically a mistake. Each finding says whether the difference looks deliberate.

**Fixed findings archived 2026-12-23.** D1 to D3 and D5 to D10 are fixed or closed and were moved, word for word and under the same IDs, to `Documentation/Archive/Design Reuse Review Fixed.md`. This document keeps the open findings, D4 and D11.

## How the review was done

The sheet was searched by script rather than by eye, so the counts below can be rerun.

- **Markup:** every `title`/`data-i18n-title`, every `<select>` (option count, placeholder, separators, whether its options are skill keys), every collapse checkbox, every lock-style hidden flag and every summary display, grouped by the classes around them.
- **CSS:** rules that are identical apart from a tab or section name.
- **Worker:** the top-level functions and `on()` calls were parsed with `acorn`, then compared after replacing every identifier, string and number with a placeholder. Pairs whose structure matched by 90% or more were then diffed by hand. That compares structure, not just text; it found two functions identical apart from their name.

Not covered: the roll templates, the API scripts and the translation text itself.

## Summary

| # | Finding | Deliberate? | Risk | Size |
|---|---|---|---|---|
| D4 | Every gear section has its own copy of the same preset functions and watchers | No: the gear template tells you to copy | Medium | Large: **template rewritten 2026-12-23 (v5)**; the code is Todo 108, after the gear update |
| D11 | Parsing and translation helpers often bypassed | No | Low | Ongoing |

D1 to D3 and D5 to D10 are in the archive (see above). What is already consistent is listed at the end.

## D4. Gear preset functions copied per section

**The rule already exists:** `roll20-sheet-workers` says "Parameterise parallel functions by section; do not copy them".

**Found:**
- **13 gear sections** (Clothing, Disguise, Bypass, Comms, Omni Device, Surveillance, Arcane Supply, Utility, Survival, Entertainment, Bots, Drones, Armor) each have their own `apply…Preset` and `apply…PresetStatic` functions, which are textually identical apart from the DataMap and attr prefix.
- **Each also has its own `init…Presets` function:** 19 lines, structurally identical in every section.
- **47 near-identical watchers:** 26 for the static rows and 21 for the repeating rows.
- **The cyberware sections repeat the same shape:** `applyCyberOpticsPreset` and `applyCyberAudioPreset` match by 95%.
- **The cause is the gear template.** `Documentation/Templates/GoA_Gear_Section_Template.md` prescribes `applySECTIONPreset` and `applySECTIONPresetStatic` for each new section, so every new section copied the last one.

**Todo 108.** **Recommendation:** one table of gear sections (DataMap, prefix, static row count, repeating section name, written fields), with one apply function, one init and one watcher registration driven by it, and the template rewritten to match. Sections with extra fields (MedTech, Strain, Pharma, Armor) add them through the table rather than staying separate.
- **Size:** this removes several hundred lines.
- **Risk:** it touches every gear section. A difftest that applies every preset in every section before and after, and compares the attrs written, would make the change safe.

**Template rewritten 2026-12-23 (v5).** `GoA_Gear_Section_Template.md` Step 5 now describes the table entry, the fields function and the three shared functions in place of the per-section copies, so new sections stop copying; a new section before Todo 108 lands is raised with Kameron first. The code change itself is still Todo 108, after the gear update.

**Code built 2026-12-28 (Todo 108); sandbox passed the same day (`1f2e20e`, `93e793f`).** `gearPresetSections` drives all 17 Gear tab preset sections (the 13 above, MedTech, Strain Compounds, Pharmaceuticals and Omnidecks) through `applyGearPreset`, `initGearPresets` and `registerGearPresetWatchers`: 30 apply functions, 17 init functions and 43 watchers removed, about 970 lines net. `Check Scripts/difftest_gear_presets.js` proved every preset writes what it wrote before, and stays in the gate. By Kameron's ruling the cyberware presets are left as they are, so that part of the finding stays open. Template v6 describes the built code.

## D11. Helpers bypassed

**Found:**
- **Number parsing:** `parseInt(x, 10) || 0` is written 190 times, though the worker has a `toNum` helper.
- **Translation:** `getTranslationByKey` is called directly 26 times beside 339 calls to the `tr` helper.

**Recommendation:** not worth a sweep. Use the helpers when that code is next touched.

## Already consistent

- **Help bubbles:** one design across 202 uses.
- **Lock flags:** always a hidden flag plus a CSS sibling rule, for talents, skill picks, Background skills and checkboxes. Only the names vary.
- **Trained Skills strip:** 24 identical copies on the same attrs.
- **Skill summaries:** the Career, ancestry, Perk and Flaw skill summaries share `.sheet-skill-summary`.
- **Section headings:** all use `.sheet-section-head`.
- **Spell presets:** split by school.
- **Weapon watchers:** the barrel, toggle and manual watchers are already parameterised by section.

## Suggested order

D1 to D3 and D5 to D10 were fixed on 2026-12-22 in the order the review suggested (archived). What remains:

1. **D4, gear presets:** the template was rewritten first (v5, 2026-12-23), so new sections stop copying; the shared code waits for the gear catalog update (Todo 57), which rewrites the gear data anyway, and is Todo 108.
2. **D11, helpers:** no sweep; use `toNum` and `tr` when the code is next touched.
