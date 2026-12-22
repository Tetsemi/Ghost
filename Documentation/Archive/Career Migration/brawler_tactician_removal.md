# Brawler and Tactician removed (2026-12-08)

Base: the Vanguard build, sha256 prefix `b22df29cb9376b3a` for `ghost_of_arcadia.html`. Applied with `Apply Scripts/apply_remove_brawler_tactician.py` (pin-checked, CRLF-safe, deletions only).

## Why

Both careers were stubs from the start: `primary_skills`, `secondary_skills` and `talents` were empty, and no rules document defined either one. They were not among the 26 careers in `Source/GoA_Talent_Trees.json`. Nobody could pick a talent in them, so no character holds a meaningful choice in either, and the author confirmed they are not coming back.

## What was deleted

| Layer | Removed |
|---|---|
| HTML | the two `careerDataMap` entries (19 lines each), the two Careers-tab panels with their ready controllers, both entries in each of the two career dropdowns, and both Core tab buttons |
| CSS | 36 selector lines inside comma lists (`selected_career` value rules, tab, tier and tracker blocks). No rule body was touched and no rule was left empty |
| `translation.json` | `career_brawler-u` and `career_tactician-u` |

The word "tactician" also appears inside the `engineering_desc-u` prose; that is ordinary English and was left alone.

## Not shipped, and why

No attr migration and no reconciler. Neither career has talents, skills or a ready state to preserve, and the author confirms no real character selected either. A character that somehow stored `brawler` or `tactician` in a career dropdown keeps the value in the Roll20 store and shows a blank dropdown, because Roll20 does not write back an unmatched select value; nothing reads it afterwards. `Sheet Workers.md` needs no update: no function or watcher changed.

## Verification

`gate.sh` reports `GATE_FAIL=0` across 33 scripts, including the new `test_career_lockstep.js`, `validate_presets.py`, `test_career_trees.py` (26 careers) and `test_sheet_workers_doc.js`. The new test fails on the pre-removal build and on seven one-edit mutants (a stray dropdown option, a missing tab button, a missing ready controller, a stray CSS rule, a stray translation key, an option dropped from one dropdown, a ghost career in the map), each naming the expected check. The diff against the Vanguard build is deletions only: 0 lines added.

## Commit message

```
Remove the empty Brawler and Tactician career stubs

Brawler and Tactician were placeholders with no skills and no talents,
waiting on rules documents that were never written, and neither is in
the rewritten talent trees (26 careers). The rules author confirmed they
are not coming back, so every layer is deleted instead of hidden: both
careerDataMap entries, both Careers-tab panels and ready controllers,
the two entries in each career dropdown, both Core tab buttons, 36 CSS
selector lines, and the two career_*-u translation keys.

No attr migration or reconciler is shipped. Neither career had anything
a character could own, and the author confirms no real character picked
either. A stored selection would stay in the Roll20 store unread and
show a blank dropdown. No source stamp is bumped, because no career data
changed. Sheet Workers.md is not updated, because no function or watcher
changed.

test_career_lockstep.js is added because nothing in the gate had noticed
two empty careers: it pairs careerDataMap with the panels, ready
controllers, dropdown options, tab buttons, labels and CSS value rules in
both directions. Gate: gate.sh GATE_FAIL=0 across 33 scripts, including
validate_presets.py and test_career_trees.py (26 careers). The new test
is negative-tested against the pre-removal build and seven one-edit
mutants, each failing on the expected check. The diff against the
previous build is deletions only.

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01PfvwfoZmuMYTbpVhXyFBa2
```

## Sandbox test

1. Open any existing character and touch nothing. The console should show no errors, no `Translation Error` and no "Potential CSS security violation".
2. Careers tab, Core row: it should show 13 buttons (Combat Engineer to Vanguard) wrapping evenly, with no gap or stray empty button where Brawler and Tactician were.
3. Open the Career dropdown and the secondary-career dropdown on a Core career row: neither lists Brawler or Tactician, and every other career is still there.
4. Select Vanguard and click through its tab: talents render, the Tier toggles work and the Careers XP still reads correctly.

Sandbox result: confirmed 2026-12-08 on the removal build. The first open logged no errors, no `Translation Error` and no CSS security violation, and `updateCareerReadyState` wrote 26 `_ready` flags with no `brawler_ready` or `tactician_ready`. The Core row showed 13 buttons (9 on the first line, 4 stretched on the second), neither career dropdown listed Brawler or Tactician, and the Vanguard tab rendered its Tier 1 talents. Clicking through the Vanguard tiers and toggles was not separately exercised on this build; Vanguard itself was confirmed on its own build the same day.
