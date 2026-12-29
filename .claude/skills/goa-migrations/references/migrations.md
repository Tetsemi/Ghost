## UI Restructure — Ruled 2026-08-17/18, Not Yet Shipped

These are author decisions with no code written. They came out of
`Documentation/Archive/GoA_UI_Framework.md` (archived 2026-12-21). Recorded here so the sequencing survives a
session boundary. Rechecked against the 2026-10-15 sheet: Summary Text and
Summary Type are still separate tab buttons, Perks and Flaws are still
separate, and the Cash fields were still present, so items 1, 2 and 6 were
confirmed unshipped at that date. Item 6 shipped 2026-12-09; items 1 and 2 are
tracked as Todo 24.

1. **Merge Summary Text + Summary Type** into one Summary tab with a
   Source/Type grouping toggle. Both are readonly spans over the same selected
   talent set; zero attr risk. Keep the `?` rules drawer from Summary Type. The
   retired `summary_text` / `summary_type` tab values need alias CSS rules.
   Prerequisite done 2026-12-23 (Todo 22): Summary Type has its Perks and Flaws
   group (author ruling Q9: one group independent of Talent Type, each pick's XP
   and full effect, no invented types), the last section, Flaws then Perks,
   built by `buildPerksFlawsSummary` after the Perk and Flaw summaries write.
   Done 2026-12-23 (Todo 24 steps b and c, sandbox passed): one tab,
   `summary_text`, labelled "Choice Summary" (renamed from "Choices Summary" 2026-12-23), with a "Group by Type" checkbox
   in the Show prerequisites design, checked by default (Kameron), so By Type
   shows and By Source (the old Summary Text, unchanged) hides; unchecked swaps
   them. `summary_type` is gone from the bar and `tabList` and shows the merged
   tab through an alias rule; `summary_type-u` is retired.
2. **Merge Perks + Flaws** into one tab, **Flaws above Perks**. Both sections
   stay visible after the Character Creation Lock (ruled 2026-12-19, confirmed
   for the merge 2026-12-23, replacing the earlier plan to hide the Perks
   section at the lock). Done 2026-12-24 (Todo 24 step d, sandbox passed):
   the tab keeps the `perks` value and `act_perks`, labelled by
   `perks_flaws_tab-u`; its div is `.sheet-perks-flaws` and holds a
   `.sheet-flaws` wrapper then a `.sheet-perks` wrapper, so the old tab CSS
   still styles each. `act_flaws` and its `tabList` entry are gone, a stored
   `flaws` shows the tab through an alias rule, and the Flaw summary watcher
   listens for `clicked:perks`. Displaying the **joint two-selection cap** is
   its own behavioural commit, not yet built.
3. **Move Summary to row 1**, since all five of its sources are row-1 tabs.
4. **Rebalance to 6/6/5** with `max-width: 140px` — **SUPERSEDED 2026-12-23** by
   Kameron's 6 across by 3 deep bar, grouped by type: **Play** Skills, Tracker,
   Combat, Gear, Vehicles, Spells; **Character** Choice Summary, Ancestry,
   Background, Careers, Perks & Flaws, Backstory; **Assets and records** Ledger,
   Lifestyle, Possessions, Cybertech, NPCs, Change Log. The tabs used at the table
   go on top; Choice Summary sits under Skills, and Ledger beside Lifestyle. The
   summary label becomes "Choice Summary" (2026-12-23). Tracked as Todo 24 step
   (e); done 2026-12-24 (sandbox passed; Todo 24 archived): three `.sheet-tab-row` bars, each
   button at most `calc(100% / 6)` wide. It replaced the 2026-12-09 target row set, kept here for the record: the **top row** becomes Skills, Ancestry,
   Background, Careers, **Summary**, Tracker, Ledger, Change Log (exactly eight,
   so the 104.75px maximum is unchanged); then Combat, Spells, Cybertech, Gear,
   Possessions, Backstory, Lifestyle, Vehicles; then Perks & Flaws and NPCs. The
   Summary tab's label is "Choices Summary" (ruled 2026-12-09; check the
   rendered width, see Todo 24). Tracked as Todo 24. The 6/6/5 plan below is
   kept for the reasoning only:
   - Build — Skills, Ancestry, Background, Careers, Perks & Flaws, Summary
   - Play — Combat, Spells, Tracker, Cybertech, Gear, Vehicles
   - Records — Possessions, Lifestyle, Ledger, Backstory, NPCs
   Tracker moves to Play (it is pure play); Ledger stays adjacent to the tabs
   that spend against it.
5. **Bots & Autonomous Units and Drones & Deployables move from Gear to
   Vehicles**, which becomes **Vehicles & Drones**. They are deployable units
   currently rendering the 5-column coat shape while Vehicles carries HP, DR,
   Defense, Speed, Handling, Crew, Hardpoints and Mod Slots. Gear drops from 30
   fieldsets to 26. Section names do not change, so no attr migration.
6. **Possessions restructure — SHIPPED 2026-12-09.** Retire `cash` and
   `spending_level`, relayout to full-width stacked, two new collapsibles, and
   the `inventory-u` relabel. Order: Items w/Applications, Items, Possessions
   (2 × 200px textarea), Assets (1 × 200px textarea). `.sheet-gear-flex` flips
   to `column`. `cashandassets-u` also has a typo ("Assests") and the header
   becomes just Assets.
7. **Money Ledger moves out of Possessions — SUPERSEDED and SHIPPED 2026-12-09.**
   The earlier plan (move it to the Ledger tab beside the Skill and XP trackers)
   was replaced by an author ruling: the **Lifestyle tab** now opens with
   **Debt, Money Ledger, Primary Residence**, so the money a character holds and
   owes sits with how they live. Both are `.sheet-lifestyle-collapsible`
   sections. The `.money-*` and `repeating_moneyledger` CSS moved into the
   Lifestyle block of the stylesheet with it. No attr, section or collapse-attr
   name changed (the Money Ledger keeps `attr_inventory_money_ledger_collapse`,
   the Possessions-era name, on purpose, so a character's collapsed state
   survives), so no migration was needed. The mirror of
   `lifestyle_monthly_total_mdr` and the ledger-header alignment from the old
   plan are dropped with it: the Ledger tab no longer carries a money ledger to
   align with. The Ledger tab keeps the Skill Point and XP trackers and the XP
   `repeating_ledger`.

Deliberately **not** done: folding Vehicles into Gear (vehicle-mounted weapons
is a combat surface, and burying a live-play tab under 15 collapsibles costs a
scroll during a chase), and renaming Possessions into a container for hardware.

---

## Career Talent Tree Migration — In Progress (status 2026-12-08)

`careerDataMap` is being rewritten one career at a time from `Source/GoA_Talent_Trees.json` (format 1.0.1, 2026-11-01, 26 careers). **All 26 are migrated and sandbox-confirmed** (Street Ronin and Vanguard, the last, confirmed 2026-12-08). Latest commit on branch `Claude` before the Vanguard commit: the Street Ronin migration. The per-career rulings and open author questions live in the project memory note `career-talent-rewrite` and in `Documentation/GoA Career Talent Rewrite Questions for the Rules Author.md`; this section records only the standing rules.

- **Procedure per career:** a test plan with predictions and a difference summary (prerequisite chains first) is presented; the user builds a pre-migration test character and sends the log and screenshots; the user says "Go"; the delivery carries every changed file cumulatively, the commit message in the reply, and a named sandbox test. Run `apply_career_<name>.py` (pin-checked; all 26 are archived in `Documentation/Archive/Apply Scripts/` since 2026-12-21, beside the `mut_*.py` sets for each career), `test_career_trees.py`, the career checks and `validate_presets.py`, and negative-test with a `mut_*.py` mutant.
- **Reconciler only in `updateCareerTalentEnables`.** A retired talent or an unmet prerequisite is unticked, its XP refunded and a Change Log row written ("talent retired" / "prerequisite no longer met") plus a net row "Career talent XP: A -> B (-N)". No attr migration is shipped for these.
- **Prerequisites:** `prerequisite` is an OR list, `prerequisiteAll` an AND list, `prerequisiteAny` a tier count.
- **Tracker class spelling:** Veil Dancer, Spirit Warden and Street Ronin use a hyphen in the career part of the tracker class and the CSS reveal selector (`.sheet-street-ronin-slip-the-gap`); every other career keeps the underscore. The apply scripts carry a `CLS` lambda for it and `test_career_trees.py` holds the set in `HYPHEN_CLASS`. A career whose live tracker block opens with `<!-- Tracker INDEX: <Name> (cad) -->` (Marksman, Soul Forger, Street Ronin) is normalised to the standard header by its apply script.
- **Source stamp:** `version: "3.261101"`, `date: "2026-11-01"`. Ten careers carry `3.261209` / `2026-12-09` instead (Bioforged, Codeweaver, Dreamshaper, Gravesinger, Investigator, Mindbender, Sigilbound, Soul Forger, Spirit Warden, Stormweaver): the author's answer 1 let 18 composite Strain costs be stored, three of them (Hijack Protocol, Tendon Drive, Warded Advance) through counter fields (a nested edit, stamped at the parent with the ruling date). Combat Engineer alone carries `3.261219` / `2026-12-19`: the Deadzone Entry ruling re-stamped it (Delivery 84).
- **Held for the author:** two composite-Strain talents are still blank on purpose and asserted blank by `test_composite_strain.js`: Bonded Construct and Workshop Wisp cost credits in Downtime, not Strain, and (ruled 2026-12-09) get no Money Ledger hook because the material costs differently per character. The other 18 were stored 2026-12-09 through `COMPOSITE_RULED` and `COUNTER_RULED` in `gen_career_trees.py` and `Apply Scripts/apply_composite_strain.py` / `apply_counter_pool.py`; one capstone per career; per-turn, per-round and per-target talents that cost Strain become scene counters; file tags replace stored tags; `affected_skill` and groups are derived from the description text. The derivation matches each skill's label (from `translation.json`) as a whole, case-sensitive word in the description, so **a label change moves what `test_career_trees.py` finds**: a shorter label can match a technique name ("Redirecting Throw", "Throw, Move, Strike"), which goes in `careerlib.SKILL_EXCLUDE` with its reason, and a label that now matches the book's spelling can expose a real gap (Pilot's Throttle Reflex and Drop Vector Override named "Pilot (Aircraft)" all along; fixed 2026-12-23). Old labels the descriptions still use stay as extra spellings in `skill_patterns` ("Thrown Weapon", "Unarmed Combat").
- **Primary career** stores ticks minus the free first Tier 1 pick (the "-5 base"). The Tracker lists only talents the character owns; never predict a Scene or Session count from the career's data.
- **Never ask the player to untick a talent a ticked higher-tier talent locks**, and read each prerequisite chain before writing sandbox steps (see *Sandbox Tests*).

---

## Spell Catalog — Staged Import (2026-12-13)

`Source/GoA_Spells.json` (Guide 3.261212, dated 2026-12-12) is loaded into `spellDataMap` by `apply_spell_catalog.py` (archived in `Documentation/Archive/Apply Scripts/` since 2026-12-21), **data only**: no character changes until a school is switched on. What the import did and the rules that follow from it:

- **Every Guide spell is in the map** (248: 118 carried over, 130 new) with the catalog's values, the catalog stamp, and `tags` (snake_case keys of `careerTagMap`; stored now, nothing displays them yet). `close_cast` is the old Reflexive flag. A field the Guide gives in wording the sheet cannot hold (Duration 23, Range 2, Type 1, Resistance 31 unmapped) is **blank**, never defaulted. Since 2026-12-29 (Kameron, Todo 25 and 91) such a field also carries `<field>_text_key`, a translation named `spell_<abbr>_<key>_<field>-u` holding the Guide's own text, which `spellPresetBase` shows in the row when the coded field is blank; a Resistance the Guide gives as "None" stays blank, and a new Guide spell or field follows the same rule (`test_spell_catalog.js` D11). The Guide's wording is also appended to the spell's description ("Guide wording, kept as written because the card fields cannot hold it: ..."). A flagged compound field (Range 17, Type 5) keeps the nearest sheet value and also gets that line.
- **Every spell the Guide dropped or replaced (183, including the 16 replacements) is still in the map**, byte for byte, with `retired: true` and its old stamp, so an owner's row keeps its name, cost and card. Nothing goes in `retiredSpellKeyMap`; the 16 replacements are retire-plus-add, not renames.
- **The preset selects** list the catalog spells, then, where the school has any, a disabled separator (`select_sep_retired_spells-u`) and the retired spells, also `disabled`, so nobody can newly pick one while an owner's row still shows its name. The Roll20 wiki says nothing about `disabled` on `<option>`; the sheet already used it on 57 separators and the Roll20 sandbox test of the import is what confirms it for a selected retired option.
- **The school deliveries are Todo 92** (added 2026-12-21; `spellReconcileLive` was still empty then).
- **`spellReconcileLive` is the hold.** `reconcileSpellPresets` ignores every row whose school is not in that set, so the retire/refund/re-price pass changes nothing yet; a retired spell is "gone" to `resolveSpellTarget`, so the moment a school is listed its retired rows are refunded and deleted like any other dropped spell, and its carried rows are re-applied at the new price. **A school delivery adds its key to the set and to `LIVE` in `test_spell_catalog.js` in the same commit**, and removes that school's retired options from its select (the rows are gone by then). Carried spells with a new price keep what an owner paid until their school is live; the new price applies to new picks only (the 2026-12-09 ruling), so the re-apply must keep the stored price for an existing row, which the school delivery has to build and test.
- **Deferred to the school deliveries**: `damage2` for the four multi-damage spells (Lotus Bloom Strike's fumble backlash is a caster-side roll and probably not a `damage2`; Mountain Breaker Palm, Stormbreak and Summon Major Spirit are candidates), the Pressure Vault "Contested if hostile" line in the roll output (its Type is blank and falls back to the Targeted card), and Uncontested spells with damage.
- **Notes** (`notes_key`) are written for new spells and for carried spells whose effect changed, as a Guide stat line (Type; Range; Duration). Nothing on the sheet displays them.
- **The preset Range, Type, Contested and Duration cells are clipped previews plus hover bubbles** (Range 2026-12-13; the other three 2026-12-29, Todo 91, since they show the Guide's own wording, up to 72 characters; Duration's bubble is anchored left as it sits near the left of the advanced panel). Each is two spans written as ONE space when blank. Existing character rows keep what they stored until their school's delivery re-applies them (Todo 92) or the player picks the spell again. Range, first: The 60px cell clipped "Self/Engaged" and "Short (Allies)" silently, and an `<input>` cannot show an ellipsis, so `attr_spellpreset_range_mdr` is now two spans (preview, bubble) in the gear tooltip pattern, scoped by `.spell-range` in the spell block CSS. The wrapper must not clip, and the bubble is right-anchored because the cell ends the row. Because the cell is a span, `spellPresetBase` writes a blank range as ONE space (Roll20 may not re-render a span set to `""`); `test_spell_range_cell.js` guards it. The manual Range cell is a typed input and was left alone. The Roll20 wiki confirms a span can show a saved attr but says nothing about spans inside repeating sections or hover tooltips, so both are sandbox-tested.

## Ancestry 3.0 Migration — In Progress (status 2026-12-14)

`ancestryDataMap` is rewritten one ancestry at a time from `Source/GoA_Ancestries.json` with `Apply Scripts/apply_ancestry.py <ancestry> <repo>` (pin-checked). Order: Lyranni (sandbox-confirmed), Alteri (sandbox-confirmed), Draevi (sandbox-confirmed), Human (sandbox-confirmed 2026-12-14), Feran (sandbox-confirmed 2026-12-14), Khadra (sandbox-confirmed 2026-12-15), Kitsu (sandbox-confirmed 2026-12-15), Veyra (sandbox-confirmed 2026-12-15), the last. **All eight ancestries are migrated.** Retired talents are refunded and repicked; no old-to-new mapping.

- A migrated ancestry has `retired_talents`: `{ key: { tier, cost, name_key, usage_limit } }`. Their `_rules` keys and markup are removed; names stay for the Change Log.
- `updateTalentEnables` unticks retired talents and unmet prerequisites, clears their tracker state, logs them under Ancestry and, for the selected ancestry, rewrites `xp_spent_talent`. The in-flight set `ancestryReconcilePending` stops the several on-open calls logging twice.
- An At-will talent with a Strain cost has a Scene counter that charges per use; 1/Downtime talents have no tracker box.
- A trait with more than one Strain cost has one `tracker_only` entry per cost (`tracker_of` names the trait): Alteri Shifting Form has Minor Shift (1) and Unprepared Appearance (2). Summaries skip them.
- A combined action type is stored as a list (`economy: [ "reaction", "free_action" ]`) and listed under each part.
- **Skill picks.** A talent with `skill_picks: { count, exclude }` asks for Skills by category, then skill. The markup is generated by `apply_ancestry.py` (`picker_markup`), the CSS is generic, and `syncSkillPicks` holds the rules: untick empties, changing category or choosing a skill twice clears, a complete set is fixed after creation is locked. `trained: true` takes only trained Skills, `grant: true` only untrained ones and trains the pick; `clear_when_trained: true` (Human Broad Aptitude, Todo 155) also clears a pick before creation is locked when another source later trains its Skill (`mirrorSkills`), with a Change Log row and `skill_pick_cleared_note`. `<talent>_pick<n>` is the value to read. Used by Alteri Living Memory, Draevi Knowledge Made Practice and Human Broad Aptitude, Practical Ingenuity and Quick Study; a trait may carry `skill_picks` too (owned while its ancestry is selected). A new skill needs the lists regenerated, which `test_skill_picks.js` enforces.
- The Alteri Prepared Masks list is a separate, unbuilt feature.
- A skill pick may be narrowed with `categories`, `exclude_skills` and `trained: true` (Draevi Knowledge Made Practice). Trained means the skill's T box is ticked; it is checked when the pick is made, never afterwards.
- `strain_discount` (Draevi Deep Reserves): ticking the tracker box sets `<talent>_armed`; the next Talent or spell cost the sheet charges is reduced (minimum 1) while the box is still ticked. Traits, perks and flaws are not Talents.
- `strain_recovery` (Draevi Second Wind): ticking rolls the dice in Roll20 and adds the result up to maximum Strain; `upgraded_by` names the talent that changes the dice.
- `min_strain` (Draevi Economical Motion): the use is refused below that much current Strain.
- A `grant: true` pick (Human Broad Aptitude, Quick Study) makes the Skill trained: `mirrorSkills` counts it as a T box source, removing the pick recomputes the box, and an already-trained Skill is refused.
- `extra_use: { key, strain }` (Human Hold My Beer) is a second tracker box, `<talent>_<key>`, charging its own cost; it is not discountable. `extra_uses` in the generator CONFIG names it.
- `keep_strain` (Human In the Nick of Time): the dice cost is rolled first; if paying it would leave less than this, a card shows the roll and the Strain needed, nothing is charged, the talent is not activated and the box is unticked, so the use is not spent (ruled 2026-12-14).
- Strain that is not there comes out of HP (ruled 2026-12-14): `spendStrain` serves Tracker talents and spell casts, HP stops at 0, and neither refuses at 0 Strain. Only `min_strain` and `keep_strain` still refuse. One watcher owns the character's status slots and writes Bloodied, Exhausted and Tired; spends change only Strain and HP. Two watchers read the same empty slot when one tick changed both, and one status overwrote the other (seen in Roll20 2026-12-14). Ruled the same day: one watcher per item, used by every piece of code, no compensating code elsewhere. `test_ancestry_mechanics.js` (V) and `test_spell_strain.js` cover it; `mut_strain_overflow.py` is its negative test.
- `was: { tier, cost }` on a talent that moved tier or price lets the reconciler refund what was actually paid.
- Skill pool stamp `skill_pool_rules` is `"3"` for new characters: the author's formula without the ancestry +20. `"2"` (formula with +20) and missing (legacy with +20) keep their pools.
- Foundational XP stamp `foundational_xp_rules` is `"1"` for characters created since 2026-12-25 (Todo 80 and 93): 30 Foundational XP on the Ledger, no Arcane Spell XP grant, no free Career Talent, and a Character Creation Lock that waits until XP Pool Remaining reads 0 (Todo 133). An unstamped character keeps all four as before; nothing is migrated.
- Step 7 split stamp `skill_pool_split` is `"1"` for characters created since 2026-12-24 (Todo 40): their Career and Background, Personal and Ledger points are kept apart before the lock, and the Linguist Perk gives them the Bs 75 Language (Linguist) row instead of 75 points (Todo 129). An unstamped character keeps the single Skill Points Remaining figure; nothing is re-sorted.
- A talent without `skills` clears its stored `_lockflag_skill` and `_mdr_checkbox` in `updateTalentEnables`, so a choice made under an older version cannot keep it locked (old Draevi Marks of the Road).
- A `coc-dice-roll` card that refuses before anything is rolled sends `{{norolled=1}}` and no `diceroll`, which hides the Rolled row. A failed roll keeps its number.
- There is no long-rest cadence: the Long Rest tracker and its handling were removed 2026-12-14. Tracker cadences are scene and session.
- A tracker chat card takes its name from the entry's `name_key` (perks and flaws: `name`), so it reads as the Tracker row does; `test_ancestry_mechanics.js` compares every row. A `keep_strain` roll that fails posts the Cannot Activate card and unticks the box.
- A tracker block can hold another ancestry's row (Feran Measured Chase sat in the Alteri session block). `apply_ancestry.py` moves such a row to its own block and aborts if any other feature's attr would be lost.
- `extra_use: { ..., shared: true }` (Feran Reflexive Recovery) makes the two boxes one use: ticking either ticks both and only the box the player ticked pays. A tick that arrives with `sourceType` "sheetworker" on a paired box is ignored, because the sandbox has delivered silent writes to handlers.
- `min_strain` is checked before the free-use branch, so a free box can be refused while Exhausted (ruled 2026-12-14 for Reflexive Recovery).
- `raises_usage_max: { talent, max }` (Feran World of Echoes) lifts that counter's `usage_max` while the raiser is owned, ticked and `<talent>_armed` is "1". Clear Scene disarms it and leaves the Session box ticked.
- `retired_trackers` lists tracker attrs of removed or moved traits; the reconciler sets any still ticked to "0".
- Only a box the player ticked is a use: the tracker handler returns on any tick with `sourceType` "sheetworker", for every box. Test harnesses must write a tick as the player.
- `spends_use` (Khadra Tier 4): the upgrade charges its own dice and marks the base ability's box used; it is refused while that box is ticked. Nothing Beyond Saving takes The Work Remains only; the player marks Back in Service (ruled 2026-12-14).
- `scene_when: { talent }` moves a trait's Tracker row from Session to Scene while that talent is held. The data lists both cadences, the markup carries both rows, CSS shows one, and the reconciler clears the Scene box when the talent goes. `strain_after_first` (Weather the Storm) makes only the first Scene use each Session free; `<race>_<trait>_first_use` is "current" (can be taken back), "spent" (Scene cleared) or "0".
- `shares_use` pairs a talent's box with a trait's Scene box (Temper of the Soul's End Condition with Weather the Storm); `tracker_name_key` names that row and its chat card.
- Khadra effects the player applies, pending discussion: Back in Service's extra HP, Weight of Stone's Build increase, and the penalties Beyond the Pain and Endure the Long Night ignore.
- `raises_usage_max: { talent, max, owned: true }` (Kitsu A Plan in Reserve) raises the counter while the raiser is merely owned: it has no box and needs no arming. A counter may belong to a trait (`counter_traits` in the generator; A Different Approach is a session counter of 1, 2 with the talent).
- `arms_free_use: "<talent>"` (Kitsu Master of the Living Craft): ticking the box readies ONE free use of that talent, which costs nothing, leaves its box unticked so its own Usage is not spent, and is cleared by Clear Scene or when the box is unticked. Normal cost and ticking resume after it (ruled 2026-12-15).
- Kitsu Hands of Experience is a two-skill picker limited to Technical (not Slicing), Tradecraft and Performance, trained skills only; the Bonus Die is the player's to apply. Master of the Living Craft's reroll and Three Moves Ahead's free uses for companions stay as rules text.
- `scene_cap: N` (Veyra An Overlooked Possibility): a counter may be used only N times a Scene however high its ceiling. The Scene count is `<box>_scene_uses`, cleared by Clear Scene and Clear Session; a refused use posts the Cannot Activate card (`tracker_scene_cap-u`) and restores the box or count.
- `spends_use` also works for a counter base (Veyra Purpose Rewritten spends one use of An Overlooked Possibility, refused when none is left or the Scene's use is gone). `free_use_spends: true` (Veyra Many Voices, One Purpose) makes the readied free use cost nothing but still tick its box, unlike Kitsu's free Make Do.
- Veyra's Bonus/Penalty dice, rerolls, +10% and range extensions stay rules text: the sheet has no hook for roll modifiers or ranges.
- Checks: `Check Scripts/test_ancestry_reconcile.js`, `Check Scripts/test_ancestry_mechanics.js`, `Check Scripts/test_skill_picks.js`, `Apply Scripts/test_ancestry_trees.py`, mutants in `Apply Scripts/mut_ancestry_lyranni.py`, `mut_ancestry_alteri.py`, `mut_ancestry_draevi.py` `mut_ancestry_human.py`, `mut_ancestry_feran.py`, `mut_ancestry_khadra.py`, `mut_ancestry_kitsu.py` and `mut_ancestry_veyra.py`.

---

