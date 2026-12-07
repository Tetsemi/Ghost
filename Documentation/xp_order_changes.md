# Career Talent XP total goes stale after a refund — fix

Separate behavioural commit, on top of the Icon migration (build with the corrected Icon files). Only
`ghost_of_arcadia.html` changes (one event added to `registerSecondaryCareerXPWatcher`, plus a comment).
CSS and `translation.json` are unchanged from the Icon delivery.

## What the sandbox showed
Icon 260 + Investigator 280 + Slicer 280 = 820, but the Ledger tab's "Career Talent XP Spent" read 835
(= the old Icon 275 + 560) and XP Pool Remaining -895. The log line `Combined Career Talent XP: 835` is the
secondary watcher storing a total built from the primary figure as it was before the refund.

## Cause
Both career XP watchers start on the same triggers. The primary one writes `primary_career_xp_total`; the
secondary one reads it to build `xp_spent_career_talent`. Roll20 finishes their reads and writes later, in its
own order, so the secondary can read the old primary figure and write last. Nothing re-ran it afterwards.
Existing bug, not from the Icon migration: any refund that changes the primary total can show it.

## Fix
`registerSecondaryCareerXPWatcher` also listens to `change:primary_career_xp_total`. A late primary write now
re-runs the secondary calculation, which reads the fresh figure. The watcher never writes that attr, so no loop.

## Checks
- New `Check Scripts/test_career_xp_order.js` (5 checks). X5 writes the primary total late over a total built from
  the stale figure and asserts the combined total follows; X3 asserts the registration; X4 removes the event and
  confirms X5 then fails. X5 failed on the pre-fix build (30, want 20) and passes now.
- Honest limit: I could not make the pre-fix watchers fail by modelling Roll20's call ordering (swept write
  latencies 0-6, all came out right), so the harness proves the property the fix gives, not the exact interleaving
  that went wrong in Roll20. The sandbox step below is the real proof.
- Full gate: validate_presets.py PASS, all difftests and tests PASS (including the new one), barrel baseline
  identical, test_sheet_workers_doc.js PASS (no function added, no watcher added; one event on an existing watcher).

## Sandbox test
1. On Character A (Ledger tab currently shows 835), tick any untouched Icon talent, then untick it.
   Expect "Career Talent XP Spent" = 820 and XP Pool Remaining = -880 (it was -895 with the stale 835).
   Opening the sheet alone will not correct a stale stored figure; a talent change or recalculation will.
2. Negative half: the Careers tab must still read Icon 260, Investigator 280, Slicer 280, and the Change Log must
   gain no extra rows from the tick/untick beyond the normal acquire and remove entries.

## Commit message
Recompute career talent XP when the primary total changes

The secondary career watcher builds xp_spent_career_talent from the
primary career's xp total, which the primary watcher writes. Both start
on the same tick and Roll20 completes their reads and writes in its own
order, so after the Icon refund (275 to 260) the Ledger stored 835
instead of 820 and nothing recomputed it. The secondary watcher now also
listens for change:primary_career_xp_total, so a late primary write
re-runs it with the fresh figure. It never writes that attr, so it
cannot loop.

Dated by the Roll20 sandbox log of 2026-12-07; the construct predates
the Icon migration, which only surfaced it by refunding a primary talent.
No attr migration or reconciler: a stored stale total is repaired by the
next talent change or recalculation tick, and on-open recomputation was
deliberately not added to keep open time down. Sheet Workers.md is not
updated: no function or watcher was added. Gate run: validate_presets.py
and every difftest and test script PASS, including the new
test_career_xp_order.js. The harness could not reproduce Roll20's exact
interleaving before the fix, so the sandbox step is the proof.

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01PfvwfoZmuMYTbpVhXyFBa2
