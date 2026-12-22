# Icon migration (2026-11-01 talent tree)

Built on the commit 4 build (`ghost_of_arcadia.html` sha256 `644f0cf3…`, the file you merged). Result sha256 `8bf529e8…`. **This replaces the first Icon build (`160ab012…`), which Roll20 rejected** (see the next section).

## What changed

Icon keeps 24 of its 25 talents and gains one.

| | |
|---|---|
| Retired | Hold the Line (T3, 15 XP). Ticked copies are unticked and refunded by `updateCareerTalentEnables` |
| New | Rally Under Fire (T3, 15 XP, Reaction, 2 Strain, once per scene, behind Street Stage Discipline) |
| Gate changes | Resonant Persona now needs Emotional Contagion **and** Stagecraft (AND list, the second in the sheet after Soul Forger's); This Moment Will Be Remembered moves from Burning Signature to Cultural Gravity; Signature Crescendo gains All Eyes on Me as an alternative to Iconic Rally |
| Economy | Encore Effect: Special/Immediate to Reaction. Emotional Contagion: Special/Immediate to Action. This Moment Will Be Remembered: Passive to Free Action |
| Tags | The file lists no tag on any Icon talent, so every Icon talent now stores `tags: []` (commit 2 ruling) and the rules headers carry no parenthetical |
| Strain / usage / cost | Unchanged from the sheet for all 24 kept talents. No counters, no composite Strain (the 1d4 and 1d6 values on the capstones are the file's own) |
| Source | `careers-u` 3.261101 / 2026-11-01 |

Cultural Gravity's "At-will; special benefit 1/Session" stays untracked (ruling 1). The generator flagged it.

## affected_skill review (derived from the descriptions)

| Tier | Talent | Before | After |
|---|---|---|---|
| T1 | Command the Stage | charm, persuade, leadership | — |
| T1 | Encore Effect | Perform (Any) | Perform (Any) |
| T1 | Neurolinked Presence | charm, Perform (Any) | charm, Perform (Any) |
| T1 | Showstopper | deception, intimidate, Perform (Any) | deception, intimidate, Perform (Any) |
| T1 | Strain Buffer | — | — |
| T2 | Crowd Momentum | charm, leadership, persuade | Perform (Any) |
| T2 | Emotional Contagion | — | charm, Perform (Any) |
| T2 | Pulse of the Crowd | Perform (Any) | Perform (Any) |
| T2 | Stagecraft | Perform (Any) | charm, persuade, Perform (Any) |
| T2 | Street Stage Discipline | Perform (Any) | Perform (Any) |
| T3 | Burn It Brighter | — | — |
| T3 | Rally Under Fire | (new) | — |
| T3 | Resonant Persona | charm, persuade, Perform (Any) | charm, persuade, Perform (Any) |
| T3 | Shared Spotlight | — | — |
| T3 | Voice of the Moment | — | — |
| T4 | All Eyes on Me | Social (Any) | Perform (Any) |
| T4 | Burning Signature | — | charm, leadership, persuade, Perform (Any) |
| T4 | Cultural Gravity | — | — |
| T4 | Encore of Will | — | — |
| T4 | Iconic Rally | — | — |
| T5 | Crowdcarver | — | — |
| T5 | Echo Beyond the Feed | charm, persuade | charm, persuade |
| T5 | Living Legend | Social (Any) | charm, deception, intimidate, persuade |
| T5 | Signature Crescendo | persuade, Perform (Any) | persuade, Perform (Any) |
| T5 | This Moment Will Be Remembered | — | — |

Two things to know:

- **Perform is a skill group.** Where a description names Perform generically ("Perform roll", "Perform or Charm rolls") the talent now lists `Perform (Any)`, which is how the Skill Summary shows a group. The match is a roll-context pattern (`careerlib.GROUP_PATTERNS`), so the verb ("Perform one Action") does not count. None of the 13 careers already migrated names Perform that way, so the rule changes nothing for them, and `test_career_trees.py` now asserts it for all 14. The old `Social (Any)` on All Eyes on Me and Living Legend is gone: neither description names a social group. Living Legend now lists the four social skills its text names.
- **Command the Stage ends blank.** Its text names no skill ("an immediate objective", "Action roll"), where the old list had Charm, Persuade and Leadership.

## The first build broke the stylesheet, and why

The first build "corrected" the tracker class `sheet-icon-th-is-moment-will-be-remembered` to `sheet-icon-this-moment-will-be-remembered`. Roll20 answered `Potential CSS security violation; character sheet template styling thrown out` and dropped **all** the sheet's CSS. Its filter rejects the word `this` in a rule, and a hyphen counts as a word boundary, so the class name tripped it. The misspelling was a deliberate workaround, not a typo, and the live file carried no comment saying so. My apply script treated it as drift to repair, and the gate had no check that could have said otherwise. Underscored attr names such as `attr_show_icon_this_moment_will_be_remembered` are fine, as they were before.

This build keeps the `th-is` spelling in the tracker row and the reveal selector, so the HTML and CSS for that class are byte-identical to the live file. What changed besides:

- `validate_presets.py` gains **R3**: the CSS must hold the word `this` nowhere outside a comment (hyphen-bounded, comments stripped; six `this` in comments ship today and are fine). It fails on the first build's CSS and passes on the commit 4 CSS.
- `test_career_trees.py` expects the workaround spelling through one declared map (`ROLL20_CLASS`) and still checks that every reveal selector ends in the class its tracker row carries.
- `apply_career_icon.py` restores the workaround spelling just before writing, with count asserts, and says why.

## Checks run

- `gate.sh` (all 30 difftest and test scripts plus `validate_presets.py`): PASS. `test_sheet_workers_doc.js` passes unchanged: no function or watcher was added.
- `test_career_trees.py`: PASS, 14 migrated careers.
- `test_career_reconcile.js`: new section G12 (IC0 to IC11) on the real data. Character A as you built it (Icon primary, Investigator and Slicer secondary, every old Tier 1 to 4 talent plus Living Legend): only Hold the Line goes, one `3R` row, 15 XP refunded, net `275 -> 260 (-15)`, Investigator and Slicer untouched. Character B shape (Slicer primary, Icon first secondary): Resonant Persona, Burning Signature and This Moment Will Be Remembered are unticked as unmet, Hold the Line as retired, 80 XP refunded, net `110 -> 30 (-80)`.
- 19 mutants (`mut_ic.py`): the AND list as a single name, the old This Moment gate, the single-name Crescendo gate, the old Encore Effect economy, a dropped scene cadence, a hand-kept skill list, a dropped group, the old Living Legend group, a tag put back, the retired entry removed, the old source version, a dropped CSS reveal, a class respelled in one place, the word `this` in the CSS class and in the tracker class, a dropped tracker row, a wrong rules header, a dropped Careers row and an AND span showing "or". All caught. Two class mutants were **not** caught at first, because the test compared only the attr name in each reveal selector, never its class; `test_career_trees.py` now asserts the class lockstep for all 14 careers. The word `this` in the CSS is caught by R3 and by the lockstep check.
- Diff of the three sheet files against the commit 4 build: 130 lines in the HTML, all in the Icon DataMap region, the Icon Careers rows and index comments, and the two Icon tracker blocks; 4 in the CSS (the two Icon reveal lists); 51 in `translation.json` (25 rules strings, plus the two new Rally Under Fire keys and the one removed Hold the Line rules key). No bare LF.

## Commit message

```
Migrate Icon to the 2026-11-01 talent tree

Icon keeps 24 of its 25 talents and gains Rally Under Fire. Hold the Line
is retired and moves to retired_talents; a ticked copy is unticked and
refunded by the existing updateCareerTalentEnables pass, which logs it as
retired. Three gates change: Resonant Persona takes an AND list (Emotional
Contagion and Stagecraft), This Moment Will Be Remembered moves behind
Cultural Gravity, and Signature Crescendo gains All Eyes on Me as an
alternative. Encore Effect, Emotional Contagion and This Moment Will Be
Remembered change economy. The file tags no Icon talent, so every talent
stores an empty tag list.

affected_skill is derived from the descriptions, as for the other 13
careers. Perform named generically in a description now lists
Perform (Any) through careerlib.talent_groups; the old Social (Any) on All
Eyes on Me and Living Legend goes, and Command the Stage ends blank.

The tracker class for This Moment Will Be Remembered is spelled th-is, in
the row and in its reveal selector, on purpose: Roll20 throws the whole
stylesheet out when a rule holds the word this, and a hyphen is a word
boundary to its filter. The spelling is kept and validate_presets.py gains
R3, which fails on the word this outside a CSS comment. test_career_trees.py
also checks that every reveal selector ends in the class its tracker row
carries, which two class-renaming mutants had slipped past.

careerDataMap.icon source is now careers-u 3.261101 / 2026-11-01. No attr
migration or new reconciler ships: the existing reconciler handles the
retired talent and the changed gates, and test_career_reconcile.js G12
covers both on the real data. Sheet Workers.md is unchanged because no
function or watcher was added or removed. No API script, ancestry, weapon
or gear layer is touched.

Gate: validate_presets.py (with R3) and all 30 difftest and test scripts
pass; test_career_trees.py passes for 14 careers; 19 mutants of the Icon
change are caught.

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01PfvwfoZmuMYTbpVhXyFBa2
```

`careerlib.py`, `apply_career_icon.py` and `mut_ic.py` go under `tools/`, `test_career_trees.py` and `test_career_reconcile.js` under `Check Scripts/` / `tools/` where their predecessors live. `cdm_pre_icon.json` is the pre-migration DataMap dump the apply script reads.

## Sandbox test

Use Character A as it stands (Icon primary, Investigator and Slicer secondary, every old Icon Tier 1 to 4 talent and Living Legend ticked, six scene and four session boxes set).

1. **Open it and touch nothing.** Change Log: one new By Sheet row, `Career / Unticked / Hold the Line / Tier 3: Hold the Line - 15 XP refunded - talent retired`, then a net row `Career talent XP: 275 -> 260 (-15)`. The Icon row on the Careers tab reads 260. Resonant Persona stays ticked. Investigator and Slicer still read 280 and every one of their talents is still ticked. On the Tracker tab, Hold the Line is gone and the other five scene and four session Icon boxes are still ticked.
2. **The AND gate, both halves.** With Resonant Persona ticked, Emotional Contagion and Stagecraft should both be locked (neither can be unticked: an AND prerequisite is locked by any ticked dependent). Untick Living Legend, Burning Signature (after Living Legend), Cultural Gravity, then Resonant Persona: Stagecraft and Emotional Contagion should unlock. Untick Stagecraft, then try to tick Resonant Persona: it should be disabled, though Emotional Contagion is still ticked (the old gate would have allowed it). Re-tick Stagecraft and it enables again.
3. **The stylesheet loads, and the one class that matters:** the console must not show `Potential CSS security violation`, and the sheet must be styled. Untick Living Legend (one capstone per career), tick This Moment Will Be Remembered (Cultural Gravity is ticked), and confirm its row appears in the Tracker's Session list. A mismatched class would leave it invisible.
4. **New talent:** tick Rally Under Fire. It appears in the Tracker's Scene list, with a Reaction / 2 Strain header in the Careers tab text.
5. **Skill Summary** (with the Character A ticks as they stand after step 1): Charm lists Neurolinked Presence, Emotional Contagion, Stagecraft, Resonant Persona, Burning Signature and Living Legend; Leadership lists only Burning Signature; Command the Stage is under no skill; All Eyes on Me is under Perform (Any), not Social.
6. **Summary Type:** Emotional Contagion is under Action and Encore Effect under Reaction (neither under Special/Immediate any more). With This Moment Will Be Remembered ticked in place of Living Legend (step 3), it is under Free Action.

Character B, if you want it: build it on the **current** sheet before merging. Slicer primary, Icon the first secondary row, with Command the Stage, Showstopper, Street Stage Discipline, Emotional Contagion, Hold the Line, Resonant Persona, Burning Signature and This Moment Will Be Remembered ticked. After the merge, Resonant Persona, Burning Signature and This Moment should be unticked as unmet, Hold the Line as retired, with 80 XP refunded and a net row `110 -> 30 (-80)` on the Icon row.

## Doc notes (for `Claude/career_patch_instructions.md` and `Claude.md`)

- affected_skill_group: a career talent lists a skill group only when its description names the group generically; today that is Perform, as `Perform (Any)`. `careerlib.GROUP_PATTERNS` holds the pattern, and `test_career_trees.py` asserts it for every migrated career.
- Roll20 CSS filter: the word `this` in a CSS rule (hyphen-bounded, e.g. `.sheet-icon-this-moment-…`) makes Roll20 discard the entire stylesheet with `Potential CSS security violation`. `validate_presets.py` R3 guards it. The Icon tracker class `sheet-icon-th-is-moment-will-be-remembered` is a deliberate workaround; do not "correct" it.
- Tracker class lockstep: `test_career_trees.py` asserts that each CSS reveal selector ends in the class its tracker row carries. A selector whose class does not match its row hides the row without any error, and the earlier check compared only the attr name.
- Lesson: an odd-looking identifier in a live file may be a workaround for an outside system. Before regenerating one "back to normal", check why it differs (`git log -S`, the surrounding comments, the platform's own filters). The gate now has a check for this one, but it had none for the next.
