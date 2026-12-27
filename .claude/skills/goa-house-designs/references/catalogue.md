# GoA house designs

Search `ghost_of_arcadia.html` and `ghost_of_arcadia.css` for the names given. Findings behind several entries: `Documentation/Design Reuse Review.md` (the open ones, D4 and D11) and `Documentation/Archive/Design Reuse Review Fixed.md` (D1 to D3 and D5 to D10, fixed).

## Choosing one skill: the skill pick
- **Markup:** a hidden `.sheet-pick-lock` flag, then a `.sheet-skill-pick` block holding a hidden `.sheet-pick-cat` input with the same name as the `.sheet-pick-category` select, and one `.sheet-pick-skill .sheet-pick-<category>` select per category. CSS shows the select whose category matches. Every skill select takes one fixed width, 220px, wide enough for the widest skill name (`.sheet-skill-pick select`); any other skill select reuses that rule rather than filling the space left, as the skill choice rows do.
- **Worker:** `syncSkillPicks`, `registerSkillPickWatchers` and `skillPickCategory` for the ancestry picks; `syncMundaneBonus` for the Mundane bonus Skill, which resolves the chosen select into one hidden attr (`mundane_bonus_skill`) and holds a fixed copy once the Character Creation Lock is set.
- **Copy from:** the Mundane bonus Skill on the Ledger tab (`attr_mundane_bonus_cat`), the newest and simplest copy; the Lifestyle Training Facility (`attr_lf_training_skill_group`) is the copy in a repeating row, and the one with a Magic category.
- **A new category:** add its selector to the shared show rule (`input.sheet-pick-cat[value="X"] ~ select.sheet-pick-X`), as Magic was for the Training Facility.
- **Don't:** one long dropdown of every skill, or a worker-written copy of the category (the Training Facility had one until D3).

## Help text: the skill-notes bubble
- **Markup:** `.sheet-skill-tooltip.has-notes` wrapping a `.skill-label` and a `.sheet-tooltip-bubble`, which holds a `.tooltip-label` heading and one `<span data-i18n>` per paragraph. Help on an input wraps the input; help on a heading moves the heading's `data-i18n` onto a `skill-label` span inside it.
- **Copy from:** any skill row on the Skills tab (`archery_desc-u`); the Major Wounds boxes for help on an input; the Tracker's Rest heading for a heading.
- **Don't:** a `title` or `data-i18n-title` attribute (`test_tooltips.js` fails on one). Check ancestors for `pointer-events: none` (the Armor Totals label).

## Text the worker writes for the player to read: the Note box
- **Markup:** an `.ls-row` holding a `.ls-label-cell.ls-label-note` label and a `.ls-control-cell.ls-note-cell` box with a `.ls-note-text` span (and a hidden copy of the attr for anything that reads its value). The box takes the input colours and border, grows to hold several lines, and wraps the italic text.
- **Copy from:** the Primary Residence Note (`attr_lifestyle_district_note_mdr`); the safehouse rows' note (`attr_safehouse_district_note_mdr`) is the repeating-row copy, and the Home District's bonus line (`home_district_hint-u`) the box alone, after its District list. Keep the label at the residence's 60px so the box follows it directly.
- **Don't:** leave a note as bare text on the section background (the safehouse note's first fix and the Home District bonus line did, 2026-12-25, Todo 136, and Kameron sent both back), widen the label to line the box up with other columns (it left a gap Kameron sent back), or invent a second note style.

## Trained Skills strip
- **Markup:** `.sheet-trained-skills-strip` with three rows, `attr_trained_skills_summary`, `attr_trained_skills_duplicates_summary` ("Already trained") and the Warnings row (`attr_trained_skills_warnings_summary`, Todo 98), which shows only while `attr_trained_skills_warnings_show` is "1": the flag is declared before the row to hide it and again before its value cell, which takes the overflow warning's cell form. Every copy of the strip carries all three. The Skills tab repeats the Warnings row alone, below the three pools, as a `.sheet-trained-skills-strip.sheet-trained-skills-warnings` holding just that row and hidden whole by the same flag (Kameron, 2026-12-26).
- **Worker:** `updateTrainedSkillsSummary`, registered by `registerTrainedSkillsSummaryWatcher`, writes the first two rows; `recalcCareerBundles` writes the Warnings row (a later Career's Skill taken past 50%). The same row also stands alone under the later career list, as its own one-row strip with its own attrs, for a pick refused for lack of XP (Todo 154), because Specialist career blocks have no strip. Every copy shows the same attrs, so a new grant source joins the summary, and a new warning joins the Warnings row, not a new strip.
- **Copy from:** the strip under the Mundane bonus Skill, or the Background and Career copies.

## Collapsible section
- **Markup:** a `.sheet-top-collapse` checkbox, a `.sheet-top-collapse-hit` label inside the section's `h4`, and the content in a `.sheet-section-body` sibling.
- **CSS:** one shared pair of rules under `.sheet-tab-content` (D6): checked hides the body and turns the control to "+". A new section needs no CSS. `test_collapse.js` checks it.
- **Copy from:** any Gear section heading.
- **Different on purpose:** the Summary tab drawers (`.sheet-summary-toggle`, checked means open), weapon mods (a worker-written attr in the row) and the top two-column block. The ancestry `attr_ancestry_<race>_traits_open` attrs mean collapsed when ticked; the names stay.

## One skill out of an exclusive set: the skill choice row
- **Markup:** one `.sheet-career-skill-wrapper.sheet-skill-choice` row (on the Background tab `.sheet-bg-skill-row.sheet-skill-choice`), with no label: the box's hidden lock (`<attrs>_choice_mdr_checkbox_lock`; Background `bg_<background>_<family>_choice_lock`, the name the Background lock rule matches), the box (`<attrs>_choice_mdr_checkbox`), and a `.sheet-skill-choice-select` named `<attrs>_choice` whose first option names the family (`skill_choice_<family>-u`, "— Etiquette —", `selected`) and whose others are the set's skills in label order. The row sits where its family sorts in the skill list; the family placeholder is what tells two empty rows apart (Kameron, 2026-12-24, after a label-free row with the plain skill pick placeholder left Privileged with two identical empty selects). Each member keeps its tick and lock as hidden fields inside the row, after the select, so the attrs stay declared (after, because the Background lock rule reaches later siblings with `~` and needs the box ahead of them). Careers name the attrs `cs_<career>_<family>_choice`, backgrounds `bg_<background>_<family>_choice` (their member ticks are the shared `bg_<skill>_mdr_checkbox`, since one background is active at a time); the family is the key prefix the members share, else their shared `skillDataMap` group (`skillChoiceFamily`).
- **Worker:** the per-skill ticks stay the record the rest of the sheet reads. One watcher writes the ticks from the row (normally, so the T boxes and totals hear them) and the row from the ticks (silently); `reconcileSkillChoices` sets every row from its ticks on open, as the migration for ticks that predate the rows, and after any silent clear of ticks. Both limiters set the box's lock through `skillChoiceLock`: locked only when every member is locked, and a locked row ticks nothing. A background tick can sit in several backgrounds' rows (Survival in Fringer, Nomad and Survivor), so one tick sets every row that lists it. The Change Log logs Background ticks: the watcher logs a tick it writes from the row By Player, and the tick handler skips sheet-written ticks of those skills (`BG_CHOICE_SKILLS`). The box and select stay changeable after the Character Creation Lock (Kameron, 2026-12-24). CSS: the select shares the skill pick's fixed width rule (`.sheet-skill-pick select`, 220px, sized to the widest skill name), never stretches, and shrinks only to its column (the Background column is 3px short), so both tabs fit one line; a locked row dims and freezes its select with its box.
- **Copy from:** Mindbender's Etiquette and Perform rows (`attr_cs_mindbender_etiquette_choice`), or Privileged's on the Background tab (`attr_bg_privileged_etiquette_choice`), built for Todo 127.
- **Don't:** a row per skill held together by locks, a select alone with no box (the box keeps the column of checkboxes and says whether the choice is taken), or a select sized to the space left in the row instead of the skill pick's fixed width (Kameron, 2026-12-24).

## Switching a block on or off, or between two views: the Show prerequisites toggle
- **Markup:** a visually hidden checkbox (`.sheet-prereq-toggle`) directly followed by a `.sheet-talent-toolbar` holding a `.sheet-prereq-toggle-label` for it; the shared CSS draws the tick with `+` (so nothing may sit between the two) and right-aligns the toolbar. The checkbox comes before every block it controls, as their sibling, and a `:checked ~` (or `:not(:checked) ~`) rule shows or hides them. A view that should start on carries `checked`, which Roll20 takes as the default.
- **CSS:** none for the control itself; one hide rule per block, scoped to the tab.
- **Copy from:** an ancestry tier's `attr_show_<race>_talent_prereqs_t<N>`, or the Choice Summary grouping (`attr_summary_group_by_type`, checked shows By Type, unchecked By Source; Todo 24). The career trees have their own copy (`.sheet-career-prereq-toggle`), or the Ancestry tab's Group by Path (`attr_ancestry_group_by_path`, unchecked shows By Tier; Todo 101), which regroups rows rather than hiding a block (see *Regrouping the same rows*).
- **Don't:** a select or a worker-written attr for a two-way view; the checkbox needs no worker.

## Regrouping the same rows: display: contents and order
- **Use:** a second grouping of rows that already exist (the Ancestry tab's talents by Path instead of by Tier, Todo 101). Never a second copy of the rows: it would declare every checkbox twice.
- **CSS:** under the view toggle's `:checked ~`, the outer block becomes a flex column and the group wrappers and their bodies `display: contents`, so every row is an item of that column; each row carries a group class (`sheet-path-<N>`) and `order: N` puts it under its heading. Rows keep their markup order within a group, so write them in the order the new grouping wants inside each old group (tier order, here). The old headings and toolbars are hidden in the new view; a label element inside the row can carry a part only the new view shows (the tier pill, `.sheet-talent-tier-pill`).
- **Collapse:** the old groups' collapse rules stop applying (their bodies are contents). Each new group gets its own collapse, below.
- **Copy from:** the Ancestry tab's Group by Path (the `.sheet-ancestry-talents` blocks). `test_ancestry_paths.js`, `render_ancestry_paths.js`.
- **Don't:** a worker that moves rows, a repeating section, or a duplicated list.

## A collapsible group whose rows sit in other containers
- **Markup:** the group's collapse checkbox (`.sheet-path-collapse .sheet-path-collapse-<N>`, with an `id`) is placed before the containers that hold its rows, as their sibling; its heading is the standard collapsible heading (`h4.sheet-section-head` with a `.sheet-top-collapse-hit` label `for` that id) inside a wrapper (`.sheet-talent-path .sheet-path-<N>`), so the control looks and works like every other section. The checkbox is not a `.sheet-top-collapse`: the shared rule reaches only a body beside its box.
- **CSS:** one rule per group number, shared by every block: `input.sheet-path-collapse-<N>:checked ~ .sheet-talent-tier .sheet-path-<N>` hides the rows and `input.sheet-path-collapse-<N>:checked ~ .sheet-talent-path.sheet-path-<N> .sheet-top-collapse-hit::after` shows +.
- **Copy from:** the Ancestry path headings (`attr_ancestry_<race>_path<N>_collapse`, Todo 101).
- **Don't:** a hidden same-name copy of the checkbox to reach the rows (validate_presets.py D1 fails a hidden and visible twin with different defaults; read the box directly), or a group that cannot collapse (collapse is the house standard, Kameron 2026-12-26).

## Driving CSS from a select or a worker-written value: the hidden same-name copy
- **Markup:** a hidden `<input>` with the same `name` as the select or field, placed before its targets in the same parent; Roll20 keeps the two in step with no worker. A controller needed in more than one place is declared once beside each set of targets.
- **Standard (Kameron, 2026-12-24, closing Todo 121):** this is the design to use and to keep. Existing copies stay as they are, untagged. Use `:has()` instead only where it would remove lines of code; the Roll20 mechanics are in roll20-sheet-css, *Driving CSS from an attribute*.
- **Also:** one worker-written controller declared in three places: `attr_foundational_xp_show` before the Foundational XP line on the Ledger, in the Spells tab's Spell Tracker row (hiding Primary Career XP, Todo 134), and as the first child of the Career tab's `.sheet-career-tracker` (hiding the Total Spell XP column and dropping it from the grid, Todo 135). There the targets include the secondary career rows, which Roll20 draws inside a `.repcontainer` beside the controller, so the rule has a descendant form (`~ * .sheet-career-spell-xp`) beside the sibling one.
- **Don't:** remove a copy without finding the rule that reads it (it may match by class or part of the name), or rewrite working copies to `:has()` for its own sake.

## Zone, then District
- **Markup:** a `<zone>_select` select of the eight zones and a hidden `<zone>` copy, then one `.lifestyle-district-group .district-zone-<zone>` select per zone, shown by CSS.
- **Worker:** `recalcHomeDistrict` resolves the pair into one key (`home_district`), so a pick survives a markup change.
- **Copy from:** the Home District (`attr_home_zone_select`), itself copied from the Primary Residence (`lifestyle_zone_select`); the safehouse rows (`safehouse_zone` with `safehouse_zone_ctrl`) are the repeating-row copy.
- **Filtered by a first choice (Tier, Todo 137):** a hidden copy of the Tier select (`sheet-ls-tier-ctrl`) before the Zone and District cells, and in each cell one copy of its select per Tier (`.sheet-ls-tier-group .sheet-ls-tier-<tier>`) listing only what that Tier offers, all under the one attr name, so no new attrs and no migration; the CSS shows the Tier's copy with `input.sheet-ls-tier-ctrl[value="<tier>"] ~ * .sheet-ls-tier-<tier>`. The worker clears a stored choice the new Tier does not offer (`reconcileLifestyleLocation`, `reconcileSafehouseLocation`), on a Tier change and on open. The residence and safehouses use it; the Home District does not, being where the character operates.
- **Laid out as a table row:** the Primary Residence and the safehouses share one design (Todo 138): a `.sheet-lifestyle-safehouse-header` row of `.flex-cell` labels over a row of `.flex-cell` controls in the same order, with the Note box on a line under it. The residence (`.sheet-ls-residence`) has no Name column, so its District cell takes the room; the Home District stays an `.ls-row` of label, lists and Note box.
- **Don't:** one flat list of districts (D2).

## A value that is also a roll
- **Markup:** a `.sheet-val-roll-static` cell holding the read-only value input and a transparent `type="roll"` button over it.
- **Copy from:** any skill row's value cell (`attr_archery_mdr` with `roll_archery_mdr_check`). Skill rows run T checkbox, label with bubble, base (`_base_mdr`, read-only), points (`_sp_mdr`), value-roll.
- **Don't:** an action button in this overlay; it is not recognised (roll20-buttons).

## Locking a value at creation
- **Markup:** a hidden flag input before the controls and a CSS sibling rule that dims them and sets `pointer-events: none`. Skill picks use `.sheet-pick-lock` with `[value="1"] ~ .sheet-skill-pick select`; the Character Creation Lock (`attr_char_creation_lock`) drives the flags through workers.
- **Worker:** the flag is written by the pick's sync function on its watchers and on open (`syncMundaneBonus(false)` in `afterAllSets`).
- **Copy from:** `attr_mundane_bonus_lockflag`, or an ancestry `_picks_lockflag`.
- **Also, a lock the player ticks:** Lock Career Skills (Todo 144) reuses the Character Creation Lock's row (`.sheet-character-lock`, a `sheet-ledger-lock-label` with a `.sheet-lock-bubble`) and puts its checkbox beside the controls it freezes, so the CSS reads it with `:checked ~`. A hidden copy of a player's checkbox fails `validate_presets.py` D1 (a hidden and visible twin with different defaults that no worker writes); read the box directly instead.

## The character's ancestry colours in any sheet theme
- **Markup:** the top-level `.sheet-ancestry-mark-controller` (a hidden `attr_showracials`, just after the theme controller) and, for a mark on one element, a hidden flag directly before it (`.sheet-personal-only` before the T box's `.sheet-trained-box`).
- **CSS:** one block per ancestry on the controller (`--cs_anc_mark_fill` from the ancestry's `dc_color`, `--cs_anc_mark_dark` and `--cs_anc_mark_light` from its text colours), and one `--cs_anc_mark_ring` per sheet theme block picking dark or light, whichever stands out on that theme. Both sit on the same elements as the theme variables, because a custom property's `var()` resolves on the element that declares it. Give each `var()` a theme fallback for a character with no ancestry.
- **Copy from:** the Personal-only T box (Todo 130).
- **Don't:** per-ancestry colour rules on the element itself, or a new palette: the ancestry palettes in `:root` are the source.

## A static skill row that appears with a condition
- **Markup:** a hidden controller input in the skill grid directly before the row's cells (`attr_language_linguist_show`, value "0"), and the hide class on each of the row's five cells (`.sheet-linguist-cell`). A hidden input takes no grid cell.
- **CSS:** `input.sheet-linguist-show:not([value="1"]) ~ .sheet-linguist-cell { display: none; }`, so each cell keeps its own display when shown.
- **Worker:** the feature's recalc writes the controller; the skill is an ordinary `skillDataMap` entry (`pickable: false` when only that feature trains it), trained through a grant source so the T box mirror ticks it.
- **Copy from:** the Language (Linguist) row (Todo 129), whose cells copy the Language (Other) row.
- **Don't:** a repeating row the worker adds and removes, or a second set of Other slots.

## A lock that waits for a condition
- **Worker:** the function that knows the condition checks a player's tick in the box's own `change:` event (`eventInfo.sourceAttribute`, `newValue` "1", `sourceType` not "sheetworker") and writes the box back to "0" while the condition fails. Every other watcher of the box sees an ordinary untick, as if the player had done it.
- **Markup:** the reason is the help bubble on the box's label (the skill-notes bubble), and the figures the player must fix carry the overflow warning.
- **Also:** a select can be refused the same way: the later career select is put back to `eventInfo.previousValue` when the buy-in it adds is more than XP Pool Remaining (Todo 98), and the reason is the help bubble on the Career column heading. A refusal the player can miss is also said in words (Todo 154): the refusing watcher stores what it refused (`secondary_career_refused`) and the line that says it in the same setAttrs as the undo, through one builder that every writer uses (`careerRefusalAttrs`), and the line clears at the next accepted pick or once the condition holds. A skill pick the sheet clears because another source now trains its Skill (Broad Aptitude, Todo 155) is said the same way: first in every Trained Skills strip's Warnings row, and in its own one-row strip under the later career list for the Specialist blocks (`skill_pick_cleared_note`). A picked career that is locked gets the same kind of line, a second one-row strip labelled Locked, naming the unmet part of its requirements (`career_unmet_note`, written by `updateCareerReadyState`, Todo 157). Put the line beside the control the player used, where every variant of the tab shows it: the first build put it in the Trained Skills strip's Warnings row, which the Specialist career blocks do not have (Kameron, 2026-12-27). The refusing watcher logs the player's pick itself (one Refused row), since only it knows the outcome; the Change Log's own watcher skips the undo.
- **Copy from:** the Character Creation Lock and `recalcSkillPointsRemaining` (Todo 40): the lock waits until every Step 7 pool reads 0, and on a Foundational XP character until XP Pool Remaining reads 0 too (Todo 133). A second condition is another clause in the same refusal, not a second watcher that also unticks the box.
- **Don't:** a CSS lock on the box driven by a worker-written flag on its own: a text input commits on blur, so the click that blurs it lands before the worker has written the flag.

## A total over its limit: the overflow warning
- **Markup:** a hidden `.sheet-overflow-mirror` input holding "0" or "1", directly before the `.sheet-overflow-sensitive` field it colours, both in the same parent. The shared rule (`input.sheet-overflow-mirror[value="1"] ~ input.sheet-overflow-sensitive`) gives the field `--cs_budget_over_bg`, the light red of an overspent budget; a field whose own rule sets a background keeps its normal look until the flag is "1", as long as that rule is weaker than the shared one.
- **Worker:** the function that writes the total writes the flag beside it, and runs on open, so the flag never goes stale.
- **Copy from:** Prep Spell Cost against Arcane Capacity (`attr_spellcost_overflow`), or Vitality Used against natural POW (`attr_ct_vitality_over`, Todo 112).
- **Also:** the Step 7 pools' Remaining fields on the Ledger and again on the Skills tab (`attr_skill_pool_cb_over` and the other three, Todo 40 and 131), red while a pool is unspent or overspent; each sits in a `.sheet-ledger-row` and keeps the `sheet-skill-remain` colour until its flag is "1". XP Pool Remaining (`attr_xp_remaining_over`, Todo 133), red before the lock on a Foundational XP character while the pool is not 0; its writer `recalcXpPool` listens to `change:char_creation_lock`, so a refused lock (a non-silent write) turns it red again.
- **Cell form:** a total shown as text in a `.flex-cell` (the Lifestyle Slots, `attr_lifestyle_slots_over` and `attr_safehouse_slots_over`, Todo 139) takes `.sheet-overflow-sensitive-cell` with the flag directly before the cell; its rule (`input.sheet-overflow-mirror[value="1"] ~ .flex-cell.sheet-overflow-sensitive-cell`) gives only the red, since the base `.sheet-overflow-sensitive` light blue would colour the cell all the time, and lays it over `--cs_input_bg` (a `linear-gradient` of the red as `background-image`): the red is translucent, and on a read-only cell's darker panel colour it was too faint to notice (Kameron, 2026-12-26). Its writer, `recalcLifestyleTotals`, also runs at the end of the on-open pass. The Trained Skills strip's Warnings value (`.sheet-trained-skills-value.sheet-overflow-sensitive-cell`, Todo 98) is a second selector on the same rule; its row shows only while there is a warning, so the cell is red whenever it is seen.
- **Don't:** a new colour, a text badge or a `title` for an over-limit total, or a refusal where the ruling is a warning. The stronger red with white text (`--cs_state_bloodied_bg`) is a different design, for a Characteristic outside its ancestry limits and for bloodied HP.

## Ticking one unticks the others
- **Data-driven buttons:** a `weaponToggleFamilies` entry with `kind: "exclusive"` (Quick and Focused Aim).
- **Skill sets:** shown to the player as a skill choice row (see *One skill out of an exclusive set*); `exclusiveSetUpdates(sets, values, cbName, lockName)`, the pure rule (D7), still holds the per-skill ticks underneath: `registerCareerSkillLimiter` calls it directly for the primary career's sets, keeping only the skills on the career's lists and writing normally so the T boxes hear an untick (Todo 104, 2026-12-24; it held its own copy); secondary careers' primary lists go through `applyExclusiveToSkillList(careerKey, skills, makeAttrName)`, which filters to one list and writes silently; the Background limiter calls it directly before its 5-skill cap. Every set lies within one list, as the book prints each choice as one "(Specify)" entry.
- **Location boxes in a repeating row:** `enforceLocExclusive(section, field, eventInfo)` (D8), as the Lifestyle feature and amenity rows use it.
- **Toggle buttons in a repeating row:** one hidden input holding a combined value with the buttons as immediate siblings, `[value="X"] + button` (`attr_attack_mode_toggle` with `sheet-roll-impale` / `sheet-roll-noimpale`). Two toggle inputs do not work.

## A gear section
- **Template:** `Documentation/Templates/GoA_Gear_Section_Template.md`. A section carries `.sheet-gear-collapsible`, which gives its rows the shared row rule (D5); write no per-section row or fieldset CSS (`test_gear_rows.js`).
- **Worker:** one entry in the `gearSections` table, applied by shared functions (`applyGearPreset`, `initGearPresets`, `registerGearPresetWatchers`), with a fields function that returns every attr the preset owns (template Step 5, v5 of 2026-12-23). The 13 existing sections still carry their own `apply<Section>Preset`, `apply<Section>PresetStatic` and `init<Section>Presets` until Todo 108 builds the table after the gear update.
- **Don't:** copy the nearest section's functions and watchers, which is how the 13 copies came about (D4). A new section before Todo 108 lands is raised with Kameron first; the expected answer is to build the shared functions with the new section as the first entry.
- **Row help:** the effect cell is a clipped preview plus the bubble (`.clothing-effect .sheet-tooltip-bubble`).

## A card that a repeating row rolls
- **Card text:** declare each `@{attr}` the roll reads as an input in the row; a display span beside it is not enough. Copy the Pharma row (`pharma_effect_full_mdr`) or MedTech (`medtech_effect_mdr`). `test_roll_refs.js` checks every repeating roll button.
- **Nothing to roll:** send `{{norolled=1}}` to `coc-dice-roll` and put the item's effect in `result`, as the MedTech buttons do. `test_no_zero_roll.js` fails on a constant `{{diceroll=[[0]]}}`.
- **A row that depends on an attr:** the attr holds the whole `{{prop=...}}` or nothing (`home_district_roll`).
- **Card title:** never leave it to a field the player may leave blank. Roll a hidden title attr that one composing function writes from the name, or the skill's roll label when the name is blank, from every writer of the name and skill and on open: `weapon_roll_title_mdr`, `weaponRollTitle` and `refreshRollTitles` (Todo 119). A new section with a title joins `rollTitleSections` with its own build function, as the grenades did (`grenadeRollTitle`: "Grenade (Throw)" or "Grenade (M-32)" by Delivery, Todo 120). `test_weapon_roll_title.js`.

## Owned attrs of a preset
- **Worker:** one map of attrs with their zero values (`weaponPresetAttrDefaults` and `buildWeaponPresetBlank`), used by apply, deselect and reset.
- **Don't:** hand-kept clear lists per path.

## List order: by label
- **Rule (ruled 2026-12-23):** a list on screen is sorted by the label the player reads, not by its key: family first (the text before " ("), then the full label; a family's catch-all last (Magic (Universal), Etiquette (Other)); a placeholder first; a disabled separator option starts a new group. Data and `translation.json` stay by key.
- **Where it bites:** keys that drop their family name. The Science skills are `alchemy`, `biology`, `chemistry`, `engineering`, `physics`, so a list written in key order puts "Science (…)" under A, B, C, E and P.
- **Moving the first option** of a select with no placeholder changes the default of every row that never chose: mark the default `selected` (the spell row's Magic (Universal)).
- **Talent rows** are lists too: Career tab rows of one career and tier, Ancestry tab rows of one ancestry and tier, Tracker rows of one owner and cadence, by shown name, ignoring case and punctuation (added 2026-12-27, Todo 58).
- **A label change is a reorder:** a renamed label moves its row to its new place in every list that shows it, in the same change, though the key stays. On 2026-12-27 nine talents renamed as label changes kept their old places (We Carry One Another above Unshaken Presence).
- **Check:** `test_list_order.js` (Skills tab sections, career and background skill columns, every skill select, talent rows). Claude.md, *Alphabetical Ordering*, holds the rule.

## Rows in the player's order
- **Worker:** `getSectionIDsOrdered(section, cb)` for running totals and anything numbered (the Money Ledger).

## Recording a change in the Change Log
- **Worker:** `logChange(entries, opts)`, with labels from `changeLogLabel` and its `changeLog<Thing>Label` helpers and costs from `changeLogCostText`. Design: `Claude/career_migration_logging_spec.md`.

## Headings and summaries
- **Section heading:** `h4.sheet-section-head` with its `data-i18n`.
- **Skill summary:** a `.sheet-skill-summary` div holding one display span (`attr_perk_skill_summary`), shared by the racial trait, Perk, Flaw, Career and ancestry summaries inside `.sheet-skill-summary-wrapper`.

## Helpers
- `recalcModCapacityUsed(stem)` for the capacity used by a cyberware item's mods (`cyberoptics`, `cyberaudio`, or a cyberlimb row's prefix plus `limb`); a new item with `<stem>_mod<n>_capreq` and `<stem>_show_mod<n>` slots calls it rather than copying the sum (D9).
- `tr(key)` for every display string a worker writes; `toNum(v)` for numbers rather than another `parseInt(x, 10) || 0` (D11: use them when the code is next touched, no sweep).
- Separators in an option list: `── Label ──` (`sheet-lessons.md`), shortened where a narrow closed select shows one (the career selects' `── Arcane ──`, Todo 107). The career selects' headers stay enabled (disabling the first option shows a career instead), so every reader of a stored career checks `careerDataMap[value]` and treats a header as no career (the buy-in and the Change Log, Todo 98 and 142). Placeholders: `— Select <thing> —`, or `— <thing> —` in a narrow dropdown, each with its own `data-i18n` key (D10; `test_placeholders.js`).
