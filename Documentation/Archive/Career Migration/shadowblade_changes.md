# Shadowblade career talent tree migration

## Commit message

```
Migrate Shadowblade to the rewritten talent tree

Shadowblade now follows Source/GoA_Talent_Trees.json. The tree keeps
all 25 talents, five per tier at 5/10/15/20/30 XP and five Tier 5
capstones, so nothing is retired or added and no refund can come from a
missing talent. Source bumped to 3.261101 / 2026-11-01 from the tree
rewrite.

Three gates change. Final Knife now requires Phantom Reversal instead
of Draw and Cut, which narrows it: a character holding Final Knife
without Phantom Reversal is refunded 30 XP by the existing reconciler
as "prerequisite no longer met". Phantom Reversal and Blurred Step each
gain a second route (Draw and Cut or Momentum Slice; Draw and Cut or
Phantom Execution), so anyone who held either through Draw and Cut
stays legal. Phantom Reversal also gains 1 Strain.

No attr migration is shipped. The reconciler in
updateCareerTalentEnables already unticks and refunds a talent whose
prerequisite is no longer met and logs it in the Change Log; there are
no retired keys, so no retired_talents block is written. No cadence
changes, so no used-box state moves between the Scene and Session
lists.

Economy is re-derived from the file's activation (eleven talents move
from "special immediate" to free action, one to action, Draw and Cut
to passive) and every stored tag is replaced by the file's empty list.
affected_skill and affected_skill_group are re-derived from the
descriptions, which name few skills: Throw, Stealth, Melee Weapons and
both combat groups drop from most talents, and Athletics and
Coordination are added to Pressure Point, Crimson Rhythm and Unerring
Step. The Careers-tab prerequisite span of Fade from the Record named
Phantom Execution while the data names Quiet Terror; the regenerated
row follows the data. Momentum Slice's stored prerequisite list loses
the inner spaces the live entry carried, a formatting change only.

Layers untouched: ghost_of_arcadia.css (no cadence changed, so every
reveal selector is already correct). Sheet Workers.md needs no update
(no function or watcher added, removed or renamed).

Gate: 30 scripts PASS (GATE_FAIL=0) including validate_presets.py;
test_career_trees.py PASS for 24 careers; G22 (Shadowblade) in
test_career_reconcile.js PASS on this build and negative-tested against
the Pilot build (12 clean failures); 27 of 27 mut_sdb.py mutants caught.

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01PfvwfoZmuMYTbpVhXyFBa2
```

## Sandbox test

Use the pre-migration Shadowblade character (Tiers 1-3, four of Tier 4 without Phantom Reversal, Final Knife; Careers 255/255).

1. Open and touch nothing. Careers should read **225/225**. Change Log should gain one row, "Tier 5: Final Knife - 30 XP refunded - prerequisite no longer met", and the net row "Career talent XP: 255 -> 225 (-30)". No "talent retired" row.
2. The other 24 talents stay ticked.
3. Tracker: Scene lists 10 (Blurred Step, Cut and Vanish, Draw and Cut, Ghost Opener, Precision Hemorrhage, Pressure Point, Quiet Terror, Spinal Cut, Throw Move Strike, Vanish Step); Session lists 1 (Phantom Execution). All Scene boxes and the Phantom Execution box keep their state.
4. Skill Summary, Career Talents column: Athletics - Crimson Rhythm, Pressure Point; Coordination - Crimson Rhythm, Pressure Point; Stealth - Cloak in Motion, One Among Many, Vanish Step. The Combat (Any), Combat Melee (Any) and Thrown Weapon sections are gone.
5. Upward tick: tick Phantom Reversal (20 XP), then Final Knife (30 XP). The sheet accepts both; Careers goes 225, 245, 275; Tracker Scene becomes 11 and Session 2.
6. Close and reopen: values identical, no second refund row.
7. Console shows no "Potential CSS security violation".
