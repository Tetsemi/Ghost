# Marksman migration (Source/GoA_Talent_Trees.json, 2026-11-01)

## Changes
- No talent is retired or added. All 25 keep their tier and cost.
- Counter Sniper Protocol (T4) is gated on Advanced Spotter Doctrine or Glint Trap (was Advanced Spotter Doctrine only). A widened gate cannot make a tick illegal.
- Eight economy changes: Kill Chain, Through and Through (Special Immediate to Free Action), Windcall (Passive to Free Action), Lockdown Shot (Action to Free Action), Ricochet Geometry (Action to Free Action), Kill Confirmed (Passive to Free Action), Range Gate (Free Action to Passive), Dead Line (Special Immediate to Action).
- Every talent stores an empty tag list (the file lists none).
- affected_skill re-derived: 14 talents lose Firearms (Rifle) and Sidearm Bailout loses Firearms (Handgun) because their text names no skill; Counter-Sniper Drill gains Stealth; Advanced Spotter Doctrine gains Dodge.
- source 2.260315 -> 3.261101 (2026-11-01).
- Rules texts regenerated for all 25 (Type / Cost / Usage header from the entry).

## Not changed
Strain figures, cadences (16 scene, 6 session), tracker types (no counters), costs, tiers, capstones, workers, roll templates, Sheet Workers.md.

## Pre-existing drift handled in passing (no behaviour change)
- Ghost Window's tracker row class and its CSS reveal selector read `sheet-marksman-ghost-win_dow`. That spelling is deliberate: Roll20's CSS filter rejects the word `window` (hyphens are word boundaries to it), the same as `this` (Icon's `th-is`). It is kept. `careerlib.dash()` now respells every forbidden word in any class it builds, and `validate_presets.py` R3 now checks the CSS and the markup for all ten words on the Roll20 wiki's list (data:, eval, cookie, window, parent, this, behaviour, behavior, expression, moz-binding).
- Marksman's two tracker blocks opened with `<!-- Tracker INDEX: Marksman (scene|session) -->`; now the standard `Tracker Career Talent INDEX` header.
- Ghillie Mastery and Lockdown Shot wrote `affected_skill: ["x"]` without inner spaces; Ghost Window's checkbox attributes were in a different order. Layout only.

## Checks
gate.sh clean (GATE_FAIL=0, 30 scripts, R3 extended); test_career_trees.py PASS for 20 careers; new G18 (MK0 to MK4b) in test_career_reconcile.js passes; 25 mutants (mut_mk.py) all caught.

## For the rules author
- Rifle talents (Braced Position, Cold-Bore, Measured Distance, Steady Breath, Kill Chain, Quiet Reload, Relocation Drill, Windcall, Lockdown Shot and the five capstones) lose Firearms (Rifle) because their text says "rifle attack" or "Focused Aim" without naming the skill. Should they keep it?
- The file lists no tags for Marksman.

## Sandbox test (premigration character: 20 Tier 1-4 talents + Dead Line, 275 XP, 16 scene boxes and both session boxes ticked)
1. Open on the new sheet and touch nothing: no new Change Log row, Career XP Spent and Total stay 275, all 21 ticks stay, all 16 scene and both session boxes stay ticked.
2. Roll cards: Dead Line shows Action, 1d4 Strain; Kill Chain Free Action, 1 Strain.
3. Summary tab: Windcall reads Free Action, Range Gate Passive; no tag on any Marksman talent.
4. Gate walk: untick Dead Line, Counter Sniper Protocol, Advanced Spotter Doctrine; Counter-Sniper Drill stays locked (Glint Trap needs it). Retick Counter Sniper Protocol: legal through Glint Trap alone. Untick Glint Trap: Counter Sniper Protocol is refused or locked. Retick both: XP back to 275 (245 if Dead Line is left off).
5. Skill Summary: Counter-Sniper Drill under Perception and Stealth; Advanced Spotter Doctrine under Dodge; rifle talents gone from Firearms (Rifle).
6. Ghost Window: tick it on a character with Aim Lock; its row appears in the Tracker Session list, and the sheet is still styled (no `Potential CSS security violation`).
7. Console: no Translation Error or CSS violation.

## Commit message

```
Migrate Marksman talents to the 2026-11-01 talent tree

Marksman is the twentieth career moved to the rewritten tree. Nothing
is retired or added. Counter Sniper Protocol now accepts Advanced
Spotter Doctrine or Glint Trap as its gate, which can only make more
characters legal. Eight talents change economy (Kill Chain, Through and
Through, Windcall, Lockdown Shot, Ricochet Geometry, Kill Confirmed,
Range Gate, Dead Line). Every talent now carries the file's tag list,
which is empty for this career. affected_skill is re-derived from the
descriptions; fourteen rifle talents and Sidearm Bailout lose their
skill because the text says rifle or Focused Aim without naming it,
Counter-Sniper Drill gains Stealth and Advanced Spotter Doctrine gains
Dodge. That follows the rule that generic wording stays blank and is
left for the rules author to confirm.

Ghost Window's tracker class stays spelled ghost-win_dow: Roll20's
stylesheet filter rejects the word window, so the spelling is deliberate.
The emitter now respells every word on the Roll20 wiki's forbidden list
in each class it writes, and validate_presets R3 checks the CSS and the
markup for all ten words, negative-tested per word in both places, with
a mutant for each side of the Ghost Window class. The two tracker blocks also carried a
non-standard INDEX header, normalised so the shared locator finds them
(comment only).

source: careers-u bumped 2.260315 -> 3.261101 (2026-11-01), driven by
GoA_Talent_Trees.json.

No attr migration shipped and no retired_talents block exists: every
stored tick stays legal. A tick that a later gate change makes illegal
is repaired by updateCareerTalentEnables on open. Sheet Workers.md is
unchanged. Layers left untouched: workers, roll templates.

Checks run: gate.sh clean (GATE_FAIL=0, includes validate_presets.py and
the full difftest/test suite); test_career_trees.py PASS for 20 careers;
new G18 in test_career_reconcile.js passes; 25 mutants of the Marksman
migration all caught. Not run: Roll20 sandbox (see test below).

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01PfvwfoZmuMYTbpVhXyFBa2
```
