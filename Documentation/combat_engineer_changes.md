# Combat Engineer migration (the 18th career)

Base: the build that already holds Spirit Warden and the counter double-charge fix (html sha256 prefix 64f989bcd47a4746). Output html sha256 prefix 11903380551b044b, css 87653c4766e7478a, translation 24273d515bfdf6f2.
Commit order: Spirit Warden (the build_sw7 files), then the counter fix, then this. This delivery is cumulative, so it already contains the first two.

## What changes
- Deadzone Entry (Tier 2) is retired; Breach and Advance (Tier 2, 10 XP, Passive, once per scene, gated on Breachfinder's Eye) is new. Treated as retire plus add, not a rename (awaiting any ruling to the contrary).
- The other 24 keep tier, cost and capstone flag. No gate changes. Two things are representation only: Field Constructor's one-name list becomes a plain string, and Auto-Repair Subroutines keeps its live OR-pair order.
- Auto-Repair Subroutines goes from per-session to per-scene (13 scene talents, 12 session, no counters).
- Precision Override and Saboteur's Signature go from Passive to Free Action.
- Hijack Protocol's composite Strain ("None initially; 1 Strain per additional round") stays blank, held for the rules author.
- The file lists no tag on any Combat Engineer talent, so every talent stores an empty tag list (the old single tags repair, scan, guard and so on go).
- Rules text regenerated from the file with the generated Type / Cost / Usage header. Field Constructor is the only description in the whole file with paragraph breaks (its three construction profiles); they are kept as \n in translation.json, and the Careers tab shows them as one paragraph (white-space: normal), as the 24 ancestry rules texts already do.
- affected_skill re-derived from the descriptions: Rigged Countermeasure and Reactive Primer lose Mechanics (the text names no skill); Structural Collapse and Collapse Engineer gain Dodge; Master of Collapse goes from blank to Athletics, Demolitions, Dodge and Mechanics; Breach and Advance is blank.
- Retired block lists Deadzone Entry (name key, tier, cost, cadence); its rules key is removed. source.version 2.260315 to 3.261101, date 2026-11-01.

## Not changed, and why
- No attr migration: a character holding Deadzone Entry is repaired by updateCareerTalentEnables on open (unticks, refunds, zeroes the used box, logs).
- Auto-Repair Subroutines' old session used box is left as stored (the talent is kept); the new scene box starts empty. Same behaviour as Resonance Trace in the Investigator build.
- Sheet Workers.md: no function or watcher added, unchanged.

## Checks run
- gate.sh: GATE_FAIL=0 (validate_presets.py, every difftest and test script, barrel baseline, test_sheet_workers_doc.js).
- test_career_trees.py: PASS, 18 migrated careers match the trees file.
- test_career_reconcile.js: new section G16 (CE0 to CE5c) passes; against the pre-migration file it fails 11 checks.
- Mutants (tools/mut_ce.py): 26 of 26 caught (gates, economy, cadence, Strain, capstone flag, tags, skills, retired block, source, CSS reveal, tracker row, Careers row, rules header, flattened Field Constructor text).
- Diff against the previous build: 136 changed lines, all in the Combat Engineer DataMap entry, its Careers rows, INDEX comments, tracker rows (two divider comments there carried drift) and one OR-span comment. No bare LF in the three files.
- Known live drift regenerated, comment-only: the scene tracker's divider comment, one stale XP figure in each tracker block's comments, and Reactive Tune-Up's prerequisite span comment.

## Sandbox test (Character A, the pre-migration character you supplied)
1. Open it on the new sheet and touch nothing. Change Log: one tier row, Tier 2 "talent retired" (Deadzone Entry), refunding 10 XP, and a net row "Career talent XP: 275 -> 265 (-10)". Careers shows Career XP Spent 265. No other row.
2. Tracker. Scene list, 12 talents: Auto-Repair Subroutines, Breachfinder's Eye, Collapse Engineer, Failsafe Architect, Improvised Expertise, Power Splice, Quick Bypass, Reactive Primer, Reactive Scaffold, Reactive Tune-Up, Structural Familiarity, Tactical Recompiler. Deadzone Entry is gone; Reactive Scaffold is still ticked; Auto-Repair Subroutines is now here and UNticked. Session list, 8 talents: Field Constructor, Field Fix, Hijack Protocol, Precision Override, Rapid Jury-Rig, Rigged Countermeasure, Saboteur's Signature, Structural Collapse, with Hijack Protocol still ticked.
3. Negative half: tick Breach and Advance on the Careers tab. It unlocks, Career XP Spent goes to 275, and it appears in the Scene list (13 talents). Untick it: it leaves the list and XP returns to 265.
4. Capstone lock: with Field Constructor ticked the other four capstones are locked; untick it and all five are available; retick it.
5. Roll cards: Precision Override charges 1 Strain, Failsafe Architect 2, Field Constructor rolls 1d4, Hijack Protocol shows no Strain.
6. Careers tab, Field Constructor description: one paragraph, no stray "\n" characters. Console: no Translation Error, no CSS violation.

## For the rules author
- Hijack Protocol: "None initially; 1 Strain per additional round" is composite and held blank.
- The file lists no tags for Combat Engineer (nor 12 other unmigrated careers); the old tags are dropped as they were for Slicer and Investigator.
- Breach and Advance reads as the successor of Deadzone Entry (same gate, same trigger). Confirm retire plus add is intended.

## Commit message
Migrate Combat Engineer to the 2026-11-01 talent tree

Retires Deadzone Entry and adds Breach and Advance at Tier 2, gated on
Breachfinder's Eye like its predecessor. The other twenty-four talents keep
their tier, cost, capstone flag and gates. Auto-Repair Subroutines moves
from per-session to per-scene, Precision Override and Saboteur's Signature
become Free Actions, and every talent stores the file's tags, which for
this career is an empty list. Rules text is regenerated from the file with
the generated Type, Cost and Usage header; Field Constructor keeps the
paragraph breaks of its three construction profiles as newline escapes,
which the Careers tab renders as one paragraph. affected_skill is
re-derived from the descriptions.

Hijack Protocol's composite Strain ("None initially; 1 Strain per
additional round") is held blank for the rules author. Deadzone Entry is
treated as retired rather than renamed, so a character holding it is
refunded 10 XP and the Change Log records it.

source.version moves from 2.260315 to 3.261101, date 2026-11-01, driven by
GoA_Talent_Trees.json. No attr migration ships: updateCareerTalentEnables
repairs a character holding the retired talent on open, as in the earlier
migrations. Auto-Repair Subroutines' old session used box is left as
stored and its new scene box starts empty. Sheet Workers.md is unchanged,
since no function or watcher was added.

Gate: validate_presets.py, every difftest and test script, the barrel
baseline and test_sheet_workers_doc.js passed on the built files;
test_career_trees.py passes for 18 careers. The new reconcile section G16
fails 11 checks against the pre-migration file, and 26 mutants covering
data, rows, tracker, reveal rules and translation were each caught.

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01PfvwfoZmuMYTbpVhXyFBa2
