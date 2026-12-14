# Operator migration to the 2026-11-01 talent trees

## Commit message

Migrate Operator careerDataMap to the 2026-11-01 talent trees

The Operator tree in GoA_Talent_Trees.json keeps all 25 talents, tiers, costs
and prerequisites, so no talent is retired or added and no Change Log row is
produced. What changed is the rules data: five talents (Suppression
Discipline, Deadzone Entry, Hard-Coded Reflexes, Saturation Fire, Tactical
Apex) move from a Session limit to a Scene limit, and eight change economy
(Fire and Fade, Rapid Clearance, Deadzone Entry, Sweep and Reposition,
Precision Reacquired, Tactical Apex and Shatterpoint Protocol to Free Action;
Zeroed Vector Killbox from Action to Maneuver). The file lists no tag on any
Operator talent, so every stored tag is emptied under the standing ruling that
the file's tags replace the stored ones. affected_skill is re-derived from the
descriptions: Quickdraw, Deadzone Entry and Kinetic Retaliation lose Firearms
(Handgun) and Firearms (SMG), and Rapid Clearance loses Dodge, because the
file's text names no skill for them. All 25 rules texts are regenerated from
the file.

The five moved talents leave the Session list and join the Scene list in the
Tracker, so the Scene reveal block gains five selectors and the Session block
loses them. The tier-count gate on Endurance Conditioning and the OR pairs on
Hard Exit Protocol, Shatterpoint Protocol and Tactical Lock-In are unchanged.

source: careerDataMap.operator bumped to version 3.261101, date 2026-11-01,
from GoA_Talent_Trees.json. No attr migration or reconciler shipped. No attr
was renamed or removed, and the per-talent reconciler in
updateCareerTalentEnables already unticks any tick whose prerequisite is unmet.
The one visible effect is on used-boxes: a used_session_operator_* tick on a
moved talent is orphaned in the store and the Scene list shows that talent
unticked; both used lists are reset by their Clear buttons, so it is safe.
Layers deliberately untouched: the rolltemplates, the Sheet Workers doc (no
function or watcher added) and careerlib.py (unchanged since the Marksman
build).

Pre-existing drift normalised while regenerating: the live Session tracker rows
of Hard Exit Protocol and Last Man Doctrine lacked the sheet-tracker-checkbox
class and carried value attributes the other rows do not, and Kinetic
Retaliation's Careers row had a stray blank line. Comment-only and
markup-only, no behaviour.

Validators run on the delivered files: the full gate (30 scripts including
validate_presets.py R3 and the Roll20 forbidden-word check) passes;
test_career_trees.py passes for 21 migrated careers; test_career_reconcile.js
gains section G19 (OP0 to OP4b), which fails on the pre-migration file and
passes on the new one; 28 mutants (mut_op.py) are all caught. The Roll20
sandbox test below has not yet been run.

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01PfvwfoZmuMYTbpVhXyFBa2

## Sandbox test

Open the pre-migration Operator character (all Tier 1 to 4 plus Zeroed Vector Killbox) without touching it.

1. Careers tab: Career XP Spent and Total read 275 and the Change Log has no new row.
2. Tracker tab: the Scene list shows 12 Operator talents (the 7 before plus Suppression Discipline, Deadzone Entry, Hard-Coded Reflexes, Saturation Fire, Tactical Apex, all unticked). The Session list shows 5: Grim Resolve, Kinetic Retaliation, Precision Reacquired, Sweep and Reposition, Zeroed Vector Killbox.
3. Negative half: tick Tactical Apex in the Scene list and press Clear Session; it stays ticked. Press Clear Scene; it unticks, and the 7 ticked Scene boxes clear with it.
4. Talent Summary and Skill Summary: Zeroed Vector Killbox reads Maneuver; Quickdraw, Deadzone Entry, Kinetic Retaliation and Rapid Clearance no longer list Firearms or Dodge.
5. Console: no "Potential CSS security violation".
