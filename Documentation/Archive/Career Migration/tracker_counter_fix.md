# Tracker counter double charge

## What changed
One expression in the `_uses` branch of the tracker strain worker (`ghost_of_arcadia.html`, ~L77857):
`const prev = parseInt(eventInfo?.previousValue, 10) || 0;` became
`const prev = Math.max(parseInt(eventInfo?.previousValue, 10) || 0, 1);` plus a three-line comment.
Nothing else in the html differs from the Spirit Warden delivery (diffed, 1 line replaced by 4).
The css and translation.json are unchanged and included only so the folder is cumulative.

## Checks
- gate.sh: GATE_FAIL=0. test_career_trees.py: 17 migrated careers match.
- test_usage_tracking.js: PASS on the fixed sheet. Against the pre-fix sheet it fails C6b, C11, C11m, C11b, C11bm and C11c, so the new cases do catch the defect.
- Changed expectations: C2d (a step from blank to 3 now charges 2 uses, strain 12) and C6 (20, no message). The harness had assumed silent writes never reach the handler; C11* now model the sandbox echo.
- bare LF: see delivery message. Sheet Workers.md unchanged (no function or watcher added). The cause of the second event is a hypothesis (sandbox delivering the silent write, or a DOM echo); the guard works for either.

## Sandbox test
Open Spirit Warden (or any career with counters). Note Strain, tick Spirit Companion's Tracker box (Strain 2). Expect exactly one chat card and Strain down by 2 (was 22 to 20 to 18). Then raise the count from 1 to 2: expect one more card, 2 more Strain. Then untick and retick: a fresh single 2-Strain charge, and the console shows one `handleTrackerStrainDeduction` Start per action.

## Commit message
Charge a counter talent once when its Tracker box is ticked

Ticking a counter talent's Tracker box writes its use count from 0 to 1
silently, on the assumption that a silent write does not reach the count's
handler. In the Roll20 sandbox it does (seen 2026-12-07 on Spirit Warden's
Spirit Companion, Strain 2: 22 to 20 to 18 on a single tick, with two
handleTrackerStrainDeduction starts in the console). The tick paid the first
use and the echoed count write paid it again. Every career with counters was
exposed, not only Spirit Warden.

The count branch now reads a previous value below 1 as 1, since a ticked box
has already paid its first use. A real step up from 1 is charged as before.
The behavioural consequence is that a step from blank or 0 straight to n now
charges n-1 uses rather than n. Tests C2d and C6 were changed for this and
C6b and C11 to C11c added. The harness assumption that silent writes never
fire was the reason the original tests passed.

No Sheet Workers.md change (no function or watcher added). Gate and
test_career_trees.py ran clean on the fixed file; test_usage_tracking.js
fails C6b and C11 to C11c on the pre-fix file. css and translation.json
untouched. Kept separate from the Spirit Warden commit because it changes
shared behaviour.

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01PfvwfoZmuMYTbpVhXyFBa2
