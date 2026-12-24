# Vanguard career talent tree migration

Base: the Street Ronin build (the commit that follows repository HEAD `ca72bf6`), sha256 prefix `38c207e267fbe2b3` for `ghost_of_arcadia.html`. Delivered 2026-12-08. Sandbox result: confirmed 2026-12-08 (on-open reconcile 275 -> 210 with the three Change Log rows, Scene 14 / Session 0 tracker, Dodge-only skill summary, no console errors, upward ticks to 275 accepted). This is the last of the 26 careers.

## Commit message

```
Migrate Vanguard to the rewritten talent tree

Vanguard now follows Source/GoA_Talent_Trees.json. The tree keeps 25
talents, five per tier at 5/10/15/20/30 XP and five Tier 5 capstones.
Iron Gut is retired and Endurance Conditioning (Tier 3, Weight of
Experience) is new; the two rules texts are unrelated, so this is one
retirement and one addition and not a rename. Source bumped to 3.261101
/ 2026-11-01 from the tree rewrite.

Two gates change besides the retirement. Fieldcraft moves from Read the
Field to Covering Fire, and Last Round from the retired Iron Gut to
Endurance Conditioning, which leaves Unbroken (Tier 5) standing on a new
chain. A character who holds Iron Gut is reconciled by
updateCareerTalentEnables: Iron Gut is unticked and refunded as retired,
Last Round and then Unbroken are unticked and refunded as unmet, and one
net row reports the total. No attr migration is shipped, because the
reconciler is the repair path and the retired key stays in
retired_talents so the Change Log can name it.

Beaten Zone, Fire and Adapt and Weapon Platform move from Session to
Scene, and Old Dog gains a Session limit (it had none). Used-box state
is stored per cadence, so a used_session tick on a moved talent is
orphaned in the store and the Scene list shows that talent unticked;
both Clear buttons reset it. Strain: Covering Fire blank to 1, Grind
Them Down and Unit Anchor 1 to 2, Last Round and Weapon Platform 1d4 to
2, Old Dog blank to 1d4. Economy is re-derived from the file's
activation for five talents (Open the Lane, Weapon Platform, Dead
Ground, Old Dog, Unbroken) and every stored tag is replaced by the
file's empty list. affected_skill is re-derived from the descriptions:
Heavy Weapons and Rifle leave nearly every talent, Dig In moves from
Heavy Weapons to Dodge, Unit Anchor loses First Aid and Tactical
Anchor gains Dodge.

No pre-existing drift was found in the Vanguard layers: the DataMap,
Careers rows, INDEX comments, tracker blocks and CSS reveal blocks all
round-tripped through the emitters unchanged before being regenerated.
Tracker classes keep the underscore-free career part the live rows use.

Layers: the CSS reveal blocks are regenerated (Beaten Zone, Fire and
Adapt and Weapon Platform leave the Session block for the Scene block,
Old Dog joins the Session block); 24 rules texts in translation.json
are rewritten, the two Endurance Conditioning keys are added in
alphabetical position, and Iron Gut's rules key is removed while its
name key stays for the Change Log. Sheet Workers.md needs no update (no
function or watcher added, removed or renamed).

Gate: GATE_FAIL=0 across 32 scripts including validate_presets.py and
test_group_labels.js; test_career_trees.py PASS for 26 careers; G24
(Vanguard) in test_career_reconcile.js PASS on this build and 18 clean
failures against the Street Ronin build; 43 of 43 mut_vg.py mutants
caught. Not yet run in Roll20. The reconciler path for Iron Gut, Last
Round and Unbroken is covered by G24 and by the sandbox character built
for this migration; the Fieldcraft gate (a character holding Read the
Field and Fieldcraft without Covering Fire) is covered by G24 only.

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01PfvwfoZmuMYTbpVhXyFBa2
```

## Difference summary

| Talent | Tier | Change |
|---|---|---|
| Iron Gut | 3 | retired (15 XP); kept in `retired_talents` |
| Endurance Conditioning | 3 | new; needs Weight of Experience; passive, no limit |
| Fieldcraft | 3 | prerequisite Read the Field -> Covering Fire |
| Last Round | 4 | prerequisite Iron Gut -> Endurance Conditioning; Strain 1d4 -> 2 |
| Beaten Zone | 3 | Session -> Scene |
| Fire and Adapt | 3 | Session -> Scene |
| Weapon Platform | 4 | Session -> Scene; Strain 1d4 -> 2; economy action -> maneuver |
| Old Dog | 5 | usage none -> Session; Strain blank -> 1d4; economy passive -> free action |
| Covering Fire | 2 | Strain blank -> 1 |
| Grind Them Down | 4 | Strain 1 -> 2 |
| Unit Anchor | 4 | Strain 1 -> 2 |
| Open the Lane | 3 | economy special -> free action |
| Dead Ground | 5 | economy maneuver -> free action |
| Unbroken | 5 | economy special -> free action |

Every stored tag is replaced by the file's empty list, for all 25 talents.

Derived skills: Heavy Weapons leaves Beaten Zone, Controlled Withdrawal, Covering Fire, Dead Ground, Fire and Adapt, Grind Them Down, Sustained Fire, Unstoppable Barrage, Weapon Platform and Weapon Transition; Firearms (Rifle) leaves Controlled Withdrawal, Covering Fire and Grind Them Down; Firearms (Handgun) leaves Fire and Adapt; Dodge leaves Unstoppable Barrage; Dig In moves from Heavy Weapons to Dodge; Unit Anchor loses First Aid; Tactical Anchor gains Dodge.

Rules texts: 24 rewritten, two keys added (`career_vanguard_endurance_conditioning-u`, `career_vanguard_endurance_conditioning_rules-u`), one removed (`career_vanguard_iron_gut_rules-u`).

No composite-Strain talent exists in this career, so none is held for the rules author.

## Sandbox test

Use the pre-migration Vanguard character (all of Tiers 1 to 4 of the old tree, including Iron Gut and Last Round, plus Unbroken; Careers 275/275; Tracker Scene 11, Session 5, all ticked).

1. Open and touch nothing. Careers reads **210/210**. The Change Log gains four rows: Iron Gut as "talent retired" (15 XP), Last Round and Unbroken as "prerequisite no longer met" (20 and 30 XP), and the net row "Career talent XP: 275 -> 210 (-65)". The other eighteen talents stay ticked.
2. Careers tab: Iron Gut is gone, Endurance Conditioning appears unticked and available (Weight of Experience is ticked).
3. Tracker, Scene list: **14** talents. The eleven that were there stay ticked (Controlled Withdrawal, Covering Fire, Fieldcraft, Grind Them Down, Keep Moving, Open the Lane, Read the Field, Sustained Fire, Unit Anchor, Weapon Transition, Weight of Experience). The three that moved in show **unticked** (Beaten Zone, Fire and Adapt, Weapon Platform).
4. Tracker, Session list: no Career Talents rows (Last Round and Unbroken were refunded, and no other owned talent is Session-limited).
5. Career Talents Skill Summary: only **Dodge** with **Dig In**. No Heavy Weapons, Firearms (Rifle), Firearms (Handgun) or First Aid heading.
6. Console: no `Translation Error`.
7. Upward half, on the same character: tick Endurance Conditioning (Careers rises to 225), then Last Round (245), then Unbroken (275). Each unlocks in turn.
