# Street Ronin career talent tree migration

Base: repository HEAD `ca72bf6` (Shadowblade) plus the group-label translation fix (`combat_melee-u`, `combat_ranged-u`, `knowledge-u`, `lore-u`), which must be committed first. Delivered and sandbox-confirmed 2026-12-08 (pre-migration character, plus a new character for the two Tier 2 gates).

## Commit message

```
Migrate Street Ronin to the rewritten talent tree

Street Ronin now follows Source/GoA_Talent_Trees.json. The tree keeps
all 25 talents, five per tier at 5/10/15/20/30 XP and five Tier 5
capstones, so nothing is retired or added and no refund can come from a
missing talent. Source bumped to 3.261101 / 2026-11-01 from the tree
rewrite.

Five gates change. Slip the Gap and Steel Reflex stop accepting any
Tier 1 talent and now need Urban Footwork and Disciplined Focus.
Hold the Line moves from Posture Breaker to Interception Cut,
Stillness in Motion from Posture Breaker to Slip the Gap, and
Duelmaster's Claim from Hold the Line to Steel Calm. A character built
on the old data can hold any of these without the new prerequisite;
the existing reconciler in updateCareerTalentEnables unticks and
refunds each as "prerequisite no longer met", cascading from Slip the
Gap to Stillness in Motion within the same pass. No attr migration is
shipped and no retired_talents block is written: no key is renamed or
removed.

Seven talents move from Session to Scene (Slip the Gap, Steel Reflex,
Breath Before the Cut, Draw Cut, Hold the Line, No Second Strike,
Steel Calm). Used-box state is stored per cadence, so a used_session
tick on a moved talent is orphaned in the store and the Scene list
shows that talent unticked; both Clear buttons reset it. Strain:
Interception Cut 1d4 to 1, Breath Before the Cut, Draw Cut and Ghost
Step blank to 1, Steel Calm blank to 2. Economy is re-derived from the
file's activation for twelve talents and every stored tag is replaced
by the file's empty list. affected_skill and affected_skill_group are
re-derived from the descriptions: the Combat Melee group leaves seven
talents, Urban Footwork loses Athletics and Dodge, Blade Discipline
gains Melee Weapons, and Counterguard Precision and Duelmaster's Claim
gain Dodge.

Pre-existing drift normalised while regenerating, all comment-only or
markup-only: the two tracker blocks opened with "Tracker INDEX: Street
Ronin" instead of the standard header (as Marksman did), four capstone
Careers rows wrapped a single prerequisite in a nested span, and one
session tracker comment carried a stale XP figure. Tracker classes keep
the hyphenated career part the live rows already use.

Layers: the CSS reveal blocks are regenerated (the seven moved talents
leave the Session block for the Scene block); 25 rules texts in
translation.json are rewritten and no key is added or removed.
Sheet Workers.md needs no update (no function or watcher added,
removed or renamed). translation.json also carries the four group-label
keys from the preceding commit, so that commit must land first.

Gate: GATE_FAIL=0 across 32 scripts including validate_presets.py and
test_group_labels.js; test_career_trees.py PASS for 25 careers; G23
(Street Ronin) in test_career_reconcile.js PASS on this build and 20
clean failures against the Shadowblade-era build; 38 of 38 mut_sr.py
mutants caught. Roll20 sandbox: the all-Tiers-1-to-4
character opened with 275/275, no Change Log rows, Scene 15 and Session
3 as predicted, the Skill Summary matched and no Translation Error
appeared; on a new character the Slip the Gap and Steel Reflex gates
locked and unlocked as designed. The reconciler path (old-gate
character) is covered by G23 only, not by a sandbox run.

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01PfvwfoZmuMYTbpVhXyFBa2
```

## Difference summary

| Talent | Tier | Change |
|---|---|---|
| Slip the Gap | 2 | prerequisite any Tier 1 -> Urban Footwork; Session -> Scene |
| Steel Reflex | 2 | prerequisite any Tier 1 -> Disciplined Focus; Session -> Scene |
| Hold the Line | 3 | prerequisite Posture Breaker -> Interception Cut; Session -> Scene |
| Stillness in Motion | 3 | prerequisite Posture Breaker -> Slip the Gap |
| Duelmaster's Claim | 5 | prerequisite Hold the Line -> Steel Calm |
| Breath Before the Cut | 3 | Session -> Scene; Strain blank -> 1 |
| Draw Cut | 3 | Session -> Scene; Strain blank -> 1 |
| No Second Strike | 4 | Session -> Scene |
| Steel Calm | 4 | Session -> Scene; Strain blank -> 2 |
| Interception Cut | 2 | Strain 1d4 -> 1 |
| Ghost Step | 4 | Strain blank -> 1 |

Economy re-derived for Combat Rhythm, Counterguard Precision, Draw Cut, Final Cut Doctrine, Flow Reversal, Ghost Step, Ghost Walk, Last Breath, Measured Finality, Moment Severed, No Second Strike and Posture Breaker. All 25 stored tags are replaced by the file's empty list.

Derived skills: Combat Melee group removed from Clean Entry, Combat Rhythm, Blade Discipline, Posture Breaker, Ghost Step, Moment Severed, No Second Strike. Urban Footwork loses Athletics and Dodge. Blade Discipline gains Melee Weapons. Counterguard Precision and Duelmaster's Claim gain Dodge.

No composite-Strain talent exists in this career, so none is held for the rules author.

## Sandbox test

Use the pre-migration Street Ronin character (all of Tiers 1 to 4 plus Duelmaster's Claim; Careers 275/275; Tracker Scene 8, Session 10, all ticked).

1. Open and touch nothing. Careers still reads **275/275**, all 21 talents stay ticked, and the Change Log gains **no** row and no net row (every new gate is already met on this character).
2. Tracker, Scene list: **15** talents. The eight that were there stay ticked (Combat Rhythm, Counterguard Precision, Disciplined Focus, Ghost Step, Interception Cut, Posture Breaker, Stillness in Motion, Urban Footwork). The seven that moved in show **unticked** (Breath Before the Cut, Draw Cut, Hold the Line, No Second Strike, Slip the Gap, Steel Calm, Steel Reflex).
3. Tracker, Session list: **3** talents, all still ticked (Duelmaster's Claim, Flow Reversal, Moment Severed).
4. Career Talents Skill Summary: Coordination lists Combat Rhythm; Dodge lists Blade Discipline, Combat Rhythm, Counterguard Precision, Duelmaster's Claim, Steel Calm; Melee Weapons lists Blade Discipline. There is **no** Combat Melee (Any) heading and **no** Athletics heading.
5. Console: no `Translation Error ... combat_melee-u` line.
6. Optional negative half, on a new primary Street Ronin character: tick Clean Entry only. Slip the Gap and Steel Reflex must both be locked. Tick Urban Footwork: Slip the Gap unlocks and Steel Reflex stays locked. Tick Disciplined Focus: Steel Reflex unlocks.
