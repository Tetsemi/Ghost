# Pathfinder migration to the 2026-11-01 talent trees

## Commit message

Migrate Pathfinder careerDataMap to the 2026-11-01 talent trees

The Pathfinder tree in GoA_Talent_Trees.json replaces Dead Ground (Tier 1,
5 XP) with Sure Footing (Tier 1, 5 XP), whose text differs from Dead Ground's,
so it is treated as a retirement plus an addition rather than a rename: a
ticked Dead Ground is unticked, refunded and logged as retired through the
retired_talents block. Silent Country now needs Sure Footing, and Trail
Hardened now needs Strain Buffer AND Sure Footing (a prerequisiteAll list).
Anything built on those unticks and refunds under the existing prerequisite
rule, down both branches (Silent Country to Groundwork, Terrain Ghost and
Shadow of the Fringe; Trail Hardened to Hostile Ground, Iron Trail and Ghost
Country). Hollow Watch and Read the Wind become Passive, and Read the Wind
gains a Scene limit, so it joins the Tracker Scene list. The file lists no tag
on any Pathfinder talent, so every stored tag is emptied under the standing
ruling that the file's tags replace the stored ones. affected_skill is
re-derived from the descriptions: Corner of the Eye loses Listen, Pinned
Ground loses Athletics, Perception and Track, and Shadow of the Fringe loses
Perception, because the file's text names no such skill. All 25 rules texts
are regenerated from the file.

source: careerDataMap.pathfinder bumped to version 3.261101, date 2026-11-01,
from GoA_Talent_Trees.json. No attr migration or reconciler shipped: no attr
was renamed, and the reconciler in updateCareerTalentEnables already refunds a
retired or unmet talent, which is what clears a character who bought Dead
Ground. The orphaned pathfinder_dead_ground attr stays in the Roll20 store,
unread. The sheet key be_havioral_read stays misspelled on purpose (Roll20
restricts the word behavior), and the tree file's id behavioral_read is mapped
onto it in the apply script. The display names are kept as they are: the file
spells Veil-Sign with a hyphen, as the sheet already does, and it uses a curly
apostrophe in Spotter's Call and Hunter's Knowledge where the sheet uses a
straight one; no name was changed. Layers deliberately untouched: the
rolltemplates, the Sheet Workers doc (no function or watcher added) and
careerlib.py (unchanged since the Marksman build).

test_career_trees.py gains a check that every migrated talent's name_key and
rule_text_key follow the career_<career>_<key> convention. A mutant that
pointed Sure Footing's name_key at Dead Ground's key passed every other check,
and that check is what catches it.

Validators run on the delivered files: the full gate (30 scripts including
validate_presets.py R3 and the Roll20 forbidden-word check) passes;
test_career_trees.py passes for 22 migrated careers; test_career_reconcile.js
gains section G20 (PF0 to PF4b), which fails on the pre-migration file and
passes on the new one; 20 mutants (mut_pf.py) are all caught. The Roll20
sandbox test below has not yet been run.

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01PfvwfoZmuMYTbpVhXyFBa2

## Sandbox test

Open the pre-migration Pathfinder character (all Tier 1 to 4 talents including Dead Ground, plus Shadow of the Fringe) without touching it.

1. Careers tab: Career XP Spent and Total read 150, down from 275.
2. Talent boxes: Dead Ground, Silent Country, Trail Hardened, Groundwork, Hostile Ground, Terrain Ghost, Iron Trail and Shadow of the Fringe are unticked. Blood and Dust, Hollow Watch, Read the Wind, Strain Buffer, Corner of the Eye, Eyes on the Quarry, Veil-Sign, Behavioral Read, Hunter's Knowledge, Spotter's Call, Breaking Point, Cut Off and Pinned Ground are still ticked.
3. Change Log: new rows at the end, one saying Dead Ground was retired and the rest saying the prerequisite is no longer met, plus the net XP row 275 to 150.
4. Tracker: the Scene list holds the Scene-limited Pathfinder talents this character owns (9 for the pre-migration test character), Read the Wind among them; the Session list no longer has Shadow of the Fringe.
5. Negative half: tick Sure Footing, then Silent Country, then Groundwork. All stay ticked. (Do not untick Sure Footing afterwards; Silent Country locks it.)
6. Skill Summary: Corner of the Eye no longer lists Listen. Console: no "Potential CSS security violation".
