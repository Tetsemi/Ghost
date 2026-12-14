# Slicer migrated to the 2026-11-01 talent tree

Built on the Investigator build (cumulative: Icon + stale-total fix + Investigator + Slicer). Slicer is the 16th career migrated.
Nothing is retired and nothing is added: all 25 talents keep their keys, tiers and costs, so no `retired_talents` block, no new
translation key and no attr migration. Source moves from 2.260701 to 3.261101 (2026-11-01).

## What changed
- Gates: Predictive Override now needs Aggressive Handshake OR Null Pulse Routine (was ICEbreaker Thread, so this widens in one direction and
  narrows in the other); Silent Loop needs Trace Evasion Protocol (was Null Pulse Routine); Iceburn Protocol needs Predictive Override (was Kill Switch
  Routine); Total Signal Collapse needs Expanded Node Logic (was Black Trace Nullifier).
- Strain added: ICEbreaker Thread, Null Pulse Routine, Command Fork, Kill Switch Routine, Predictive Override, Silent Loop (1 each), Iceburn Protocol (2).
  Pulse Cloak Shell 1 -> 2. Digital Ghost State 1d4 -> 1d6. Root Authority Rewrite 1d8 -> 1d6. The dice are the file's own text, not composite.
- Cadence: ICEbreaker Thread, Omnideck Recompiler, Command Fork, Kill Switch Routine, Silent Loop go from per session to per scene; Predictive Override
  gains a scene limit; Deck Hardening Suite and Expanded Node Logic lose their per-session limit (their Session tracker rows go; Expanded Node Logic is Passive).
  Tracker rows and CSS reveal rules move to match.
- Seven talents change action economy (Signal Ghost, Trace Evasion Protocol, Predictive Override, Silent Loop, Black Trace Nullifier, Dead Man's Switch to
  Free Action; Expanded Node Logic to Passive).
- Tags: the file lists none, so every talent ends with an empty list (each held a hand-written tag before).

## affected_skill: please look at this one
`affected_skill` is derived from the new descriptions (standing rule: a skill is listed only where the text names it). Before, 21 of the 25 Slicer
talents listed `slicing` (Iceburn Protocol, Pulse Cloak Shell, Deck Hardening Suite and Expanded Node Logic were already empty). Now only four do, because
only their text says "Slicing": ICEbreaker Thread, Total Signal Collapse, Failsafe Override Core and Root Authority Rewrite. The other 17 lose it:
code_pressure, false_readout, fastjack_ready, signal_ghost, system_sniffer, aggressive_handshake, null_pulse_routine, omnideck_recompiler,
trace_evasion_protocol, command_fork, emergency_partition, kill_switch_routine, predictive_override, silent_loop, black_trace_nullifier, dead_mans_switch,
digital_ghost_state. Their descriptions talk about Access Rolls, Active Actions and Overrun rolls (Slicing rolls in the rules) without naming the skill, and
Command Fork only says "counter-slicing". This follows the "generic wording stays blank" rule already on the author list. If you would rather keep `slicing`
on every Slicer talent, say so and I will add a Slicer exception as its own change.

## Pre-existing drift found and handled in passing (all layout or comment, no behaviour)
- The five Slicer capstones wrote `affected_skill: ["slicing"]` without inner spaces (emitter writes `[ "slicing" ]`).
- Two Tier 2 rows sat one newline apart with no blank line; regenerated with the blank line.
- INDEX comments held empty cadences for System Sniffer and Predictive Override; regenerated.
- The Scene tracker CSS header reads `Slicer - Scene (alphabetized)`; kept as found. The trees test now accepts a header suffix.
- One stale XP figure in a Session tracker comment, regenerated.

## Checks run
- `test_career_trees.py`: 16 migrated careers match the trees file.
- `test_career_reconcile.js`: new section G14 (SL0 to SL10c) on the real data: no retired block, source, gates, Strain, cadences; the sandbox character (all of
  Tier 1 to 4 plus Root Authority Rewrite, 280 XP) is legal and nothing changes; the old single gates (Predictive Override on ICEbreaker Thread alone, with
  Iceburn Protocol following: 35 XP; Silent Loop on Null Pulse Routine alone, with Pulse Cloak Shell and Digital Ghost State: 65 XP; Total Signal Collapse on
  Black Trace Nullifier: 30 XP); the net row; idempotence; every new legal route; gates that did not widen still bind.
- Full gate: validate_presets.py (including R3) and every difftest and test PASS, barrel baseline identical, doc test PASS (no function or watcher added).
- 23 mutants (`mut_sl.py`), each caught by TREES, RECON or VALIDATE.

## Sandbox test
1. Character A (Icon 245, Investigator 250, Slicer 280, Ledger Career Talent XP Spent 775). Upload all three files, reopen. Expect NO new Change Log rows
   from Slicer and no change in any total: every Slicer tick on this character is legal under the new gates (Predictive Override is held through Aggressive
   Handshake and Null Pulse Routine, Silent Loop through Trace Evasion Protocol, Iceburn Protocol through Predictive Override). The Careers row for Slicer
   stays 280 and the Ledger stays 775. This is the "legal character is not written to" check.
2. Tracker tab: ICEbreaker Thread, Omnideck Recompiler, Command Fork, Kill Switch Routine, Silent Loop and Predictive Override are in the Scene list (a
   ticked one's used box ticks and clears), and nowhere in the Session list. Deck Hardening Suite and Expanded Node Logic appear in neither list.
3. Summary tab: Predictive Override reads `Type: Free Action • Cost: 1 Strain • Usage: 1/Scene`; Iceburn Protocol `Cost: 2 Strain`; Pulse Cloak Shell
   `Cost: 2 Strain`; Digital Ghost State `Cost: 1d6 Strain`. Roll Predictive Override from the Tracker: the chat card shows Strain 1.
4. Console: no Translation Error, no CSS violation.
5. Optional, for the gate changes (the only way to see an unticking in the sandbox): build a Character B on the PRE-migration sheet with Slicer as a secondary
   row and these ticked: code_pressure, icebreaker_thread, kill_switch_routine, predictive_override, iceburn_protocol, system_sniffer, null_pulse_routine,
   silent_loop, pulse_cloak_shell, digital_ghost_state. Expect Predictive Override and Iceburn Protocol unticked (35 XP) and Silent Loop, Pulse Cloak Shell and
   Digital Ghost State unticked (65 XP): five Unticked rows in two tiers' worth of rows (Tier 3 x2, Tier 4 x2, Tier 5), one net row 280-ish minus 100, and the
   Slicer row, the Ledger and XP Pool Remaining all moving by the same 100.

## Commit message
Migrate Slicer to the 2026-11-01 talent tree

Brings Slicer to the 2026-11-01 tree. Predictive Override, Silent Loop,
Iceburn Protocol and Total Signal Collapse move to new gates (Predictive
Override gains Aggressive Handshake as an alternative to Null Pulse
Routine); Strain is added to seven talents and Pulse Cloak Shell, Digital
Ghost State and Root Authority Rewrite change cost; six talents become
per-scene and two lose their per-session limit; seven change action
economy. The file lists no tags, so every talent stores an empty list.
affected_skill is derived from the new descriptions, which name Slicing on
only four talents; the other seventeen that listed it lose the hand-kept slicing entry,
which follows the rule that generic wording stays blank and is left for
the rules author to confirm.

source.version moves from 2.260701 to 3.261101, date 2026-11-01, driven by
GoA_Talent_Trees.json. Nothing is retired or added, so there is no
retired_talents block, no translation key change and no attr migration; a
character holding a talent whose gate changed is repaired by
updateCareerTalentEnables on open, which unticks, refunds and logs. A
legal talent whose cadence changed keeps its old used box, as in the
earlier migrations. Sheet Workers.md is unchanged: no function or watcher
was added. Layout drift found on the way (capstone affected_skill spacing,
a missing blank line between two rows, empty cadences in two INDEX
comments, one stale XP figure in a tracker comment) is regenerated; the
Scene CSS header suffix is kept. test_career_trees.py now accepts a
header suffix.

Gate: validate_presets.py, every difftest and test script, the barrel
baseline and test_sheet_workers_doc.js passed on the built files. The new
reconcile section G14 and 23 mutants cover data, rows, tracker, reveal
rules and translation; each mutant was caught.

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01PfvwfoZmuMYTbpVhXyFBa2
