# Pilot career talent tree migration

## Commit message

```
Migrate Pilot to the rewritten talent tree

Pilot now follows Source/GoA_Talent_Trees.json: 25 talents, five per
tier at 5/10/15/20/30 XP, five capstones all in Tier 5, tags empty.
Source bumped to 3.261101 / 2026-11-01 from the tree rewrite.

Four talents have no counterpart in the new file and four new ones
have no predecessor (Aerial Pivot Shot, Black Sky Suppression,
Rigsight Linkage, Trace Disruptor Grid retire; Crash Discipline,
Emergency Bypass, Last Flight Protocol, System Isolation arrive).
They are treated as retire-and-refund, not renames, because the rule
text differs and a rename would carry a player's XP onto a talent they
never chose. The author should confirm none is a rename.

No attr migration is shipped. The reconciler in
updateCareerTalentEnables already refunds retired talents and unticks
any whose prerequisite is no longer met, logging each in the Change
Log. Stored attrs for the retired keys stay in the Roll20 store,
unread.

Combat Integration Mesh now requires Overclock Sync Node, replacing
its old gate. Strain corrected on Combat Integration Mesh (1) and
Tethered Assault AI (2). Overdrive Calibration and Combat Integration
Mesh move from Session to Scene; used-box state is stored per cadence,
so they show unticked in the Scene list once and no migration is
shipped (the Clear buttons reset). affected_skill and
affected_skill_group are re-derived from the descriptions, which drops
some skills the old data listed. Stored tags are replaced by the file's
(empty) tags.

Layers untouched: Sheet Workers.md needs no update (no function or
watcher added, removed or renamed). validate_presets R3 clean, no
forbidden words introduced.

Gate: 30 scripts PASS (GATE_FAIL=0) including validate_presets.py;
test_career_trees.py PASS for 23 careers; G21 (Pilot) in
test_career_reconcile.js PASS on this build and negative-tested
against the Pathfinder build (10 clean failures); 23 of 23
mut_pl.py mutants caught.

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01PfvwfoZmuMYTbpVhXyFBa2
```

## Sandbox test

Use the pre-migration Pilot test character (all Tier 1-4 talents plus Black Sky Suppression, Careers 275/275).

1. Open the character and touch nothing. Careers tab should read **200/200**. Change Log should show four "talent retired" refund rows (Rigsight Linkage 10, Aerial Pivot Shot 15, Trace Disruptor Grid 20, Black Sky Suppression 30), no "prerequisite no longer met" row, and a net row "Career talent XP: 275 -> 200 (-75)".
2. Combat Integration Mesh must still be ticked (Overclock Sync Node is ticked, so its new gate holds).
3. Open the Tracker. Expect **9 Scene** (Combat Integration Mesh, Combat Rigging, Jet Wash Drift, Overdrive Calibration, Priority Channel, Remote Override, Suppressive Vectoring, Tactical Uplink, Throttle Reflex), **6 Session** (Deadzone Reflex, Drone Lock Protocol, Drop Vector Override, Overclock Sync Node, Tethered Assault AI, Thruster Kickout) and 2 with no limit. Overdrive Calibration and Combat Integration Mesh show unticked boxes.
4. Skill Summary (expected from the derived data): Slicing - Remote Override; Drone Operation - Overclock Sync Node, Priority Channel, Tactical Uplink, Throttle Reflex; Perception - Overclock Sync Node, Priority Channel, Tactical Uplink; Gunnery - Combat Integration Mesh, Overclock Sync Node. The earlier Pilot (Any) entry should be gone.
5. Upward direction: tick Crash Discipline, then Last Flight Protocol (Tier 5). The sheet should accept both and Careers XP should rise by their costs.
6. Close and reopen: values identical, and no second set of refund rows in the Change Log.
7. Console shows no "Potential CSS security violation".
