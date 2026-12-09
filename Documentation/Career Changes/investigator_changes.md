# Investigator migrated to the 2026-11-01 talent tree

Built on the Icon build plus the stale-total fix (this delivery is cumulative: all three files carry both).
Investigator is the 15th career migrated. Slicer is next.

## What changed
- Pressure Point (Tier 1, 5 XP) is retired and recorded in `retired_talents`. A ticked box is unticked and refunded 5 XP.
- Find the Leverage (Tier 1, 5 XP, Maneuver, once per scene, no Strain) is new. Its Careers row, INDEX comment, Scene tracker row and CSS reveal rule are added; its name and rules keys are in `translation.json`; the retired rules key is removed.
- Exploit Tension: gate moves from Pressure Point to Find the Leverage. Decisive Leverage: gate moves from Crack the Mask to Casefile Momentum. A character holding the old route loses the dependents as unmet, with refunds and Change Log rows.
- Reconstructive Pass (Resonance Trace or Deliberate Follow-Up), Cold Case Instinct (Broad Spectrum Assessment or Veil Discontinuity Sense) and Temporal Intuition (Veil Discontinuity Sense or Preemptive Positioning) gain a second alternative as OR lists. These only widen the rule.
- Resonance Trace and Reconstructive Pass: once per session becomes once per scene. Their tracker rows move from the Session list to the Scene list (CSS reveal rules moved to match). Their old session boxes are left alone on a legal tick, as in earlier migrations.
- Ready Before It Breaks and Preemptive Positioning lose their stored Strain (1 and 2) and become Passive. The file says "additional Strain" for both, which is composite, so Strain is held blank for the rules author.
- Nine talents change action economy (display type line only). Tags: the file lists none, so every talent ends with an empty tag list.
- `source.version` 3.261101, date 2026-11-01. Costs and tiers are unchanged.

## affected_skill (derived from the new descriptions; only changes shown)
| talent | before | after |
|---|---|---|
| find_the_leverage | (new) | deception, insight |
| deliberate_follow_up | none | investigation, perception |
| focused_subject | none | insight |
| clean_execution | investigation | none |
| crack_the_mask | insight | deception, insight, interrogation |
| anchor_the_moment | investigation, insight, perception | insight, investigation, perception |
| casefile_momentum | investigation, insight, perception | insight, investigation, perception |
| cold_case_instinct | insight, interrogation, investigation | insight, interrogation, investigation, perception |
| temporal_intuition | insight | insight, investigation |

No talent names a skill group generically, so no `affected_skill_group` is set.

## One pre-existing drift found and fixed in passing
The tier 1 INDEX comment listed Methodical Approach as `(5 XP, )` (empty cadence); regenerated as `(5 XP, none)`. Comment only.

## Checks run
- `test_career_trees.py`: 15 migrated careers match the trees file.
- `test_career_reconcile.js`: new section G13 (IV0 to IV10d) on the real data: retired key and source, new talent, gates, the Character A shape (Pressure Point, Exploit Tension, Crack the Mask unticked, 30 XP, net row 315 -> 285 in the test figures), the old Crack the Mask route to Decisive Leverage (60 XP), the wider and the unchanged gates, idempotence, the Icon and Slicer guard untouched.
- Full gate: `validate_presets.py` PASS (including R3), every difftest and test PASS, barrel baseline identical, doc test PASS (no function or watcher added).
- 23 mutants (`mut_inv.py`), each caught by TREES, RECON or VALIDATE.
- Two test-fixture mistakes of mine were fixed on the way: the Icon-section guard ticks the first two no-prerequisite Investigator Tier 1 talents, which now includes Find the Leverage, so the Investigator scenarios use a Slicer-only guard; and the old-tree character must not hold Find the Leverage.

## Sandbox test (Character A, built on the pre-migration sheet)
Character A's Investigator row holds 2.0 talents, so what it loses depends on which boxes are ticked. Look it up first.
1. Before uploading: on Character A note which of Pressure Point, Exploit Tension, Crack the Mask and Decisive Leverage are ticked, the Investigator row's Career XP Spent (280), and the Ledger "Career Talent XP Spent" (820).
2. Upload the three files, reopen. Pressure Point must be gone from the Tracker list. Exploit Tension is unticked only if Pressure Point was its only support (Find the Leverage did not exist), and Crack the Mask goes with it; Decisive Leverage is unticked only if Casefile Momentum is not ticked. The Change Log must show one row per tier ("Tier 1: Pressure Point - 5 XP refunded - talent retired", then "Unticked" rows for the rest) and one net row "Career talent XP: 280 -> 280 minus the refunds". The Investigator row, the Ledger "Career Talent XP Spent" and XP Pool Remaining must all drop by the same refund, with no 15-point mismatch (the 835 problem).
3. Negative half: Icon (260) and Slicer (280) rows unchanged, every Icon and Slicer tick and used box intact, and no CSS violation or Translation Error in the console.
4. Tick Find the Leverage (a Tier 1 talent, needs 5 XP). It must appear in the Tracker Scene list; its used box ticks and clears. Then tick Exploit Tension: the box becomes available only now.
5. If Resonance Trace or Reconstructive Pass are ticked, they must show in the Scene list and not the Session list.
6. Summary tab: Ready Before It Breaks and Preemptive Positioning show no Strain figure in their line (held for the rules author), and Find the Leverage reads "Type: Maneuver • Usage: 1/Scene".

## Commit message
Migrate Investigator to the 2026-11-01 talent tree

Brings Investigator to the 2026-11-01 tree: Pressure Point retired and
Find the Leverage added at Tier 1; Exploit Tension and Decisive Leverage
move to new gates; Reconstructive Pass, Cold Case Instinct and Temporal
Intuition gain a second alternative; Resonance Trace and Reconstructive
Pass become once per scene; nine talents change action economy. Ready
Before It Breaks and Preemptive Positioning lose their Strain because
the file words it as additional Strain, which is composite, so it is held
blank for the rules author like the other composite items. The file lists
no tags, so every talent stores an empty list.

source.version is 3.261101, date 2026-11-01, driven by
GoA_Talent_Trees.json. No attr migration or reconciler was added: a
character holding Pressure Point or an illegal dependent is repaired by
updateCareerTalentEnables on open, which unticks, refunds and logs. A
legal talent whose cadence changed keeps its old used box, as in the
earlier migrations. Sheet Workers.md is unchanged: no function or
watcher was added. The tier 1 INDEX comment for Methodical Approach
carried an empty cadence and is regenerated; comment only. CSS touched
only in the Scene and Session reveal lists; no layer left untouched
without reason.

Gate: validate_presets.py, every difftest and test script, the barrel
baseline and test_sheet_workers_doc.js passed on the built files. The
new reconcile section G13 and 23 mutants cover the data, rows, tracker,
reveal rules and translation; each mutant was caught.

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01PfvwfoZmuMYTbpVhXyFBa2
