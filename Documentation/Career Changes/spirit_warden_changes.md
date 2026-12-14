# Spirit Warden migration (the 17th career)

Base: the Slicer build (html sha256 prefix ab5e1cc3303e1749). Output html sha256 prefix 42cd39727d3640cb.

## What changes
The new tree replaces the old one outright. No talent key is shared, so all 25 old talents retire and 25 new ones arrive.
- Five parallel chains of five, Tier 1 to the capstone, each talent gated on exactly one talent of the tier below (no OR list, no AND list, no tier count):
  - Spirit Companion > Companion's Senses > Deepened Bond > Practiced Partnership > True Partnership
  - Spirit Courtesy > Shared Audience > Borrowed Aspect > Shared Blessing > Greater Accord
  - Spirit Strike > Reveal Presence > Bind the Presence > Sever the Working > Banish the Hostile
  - Hold Your Ground > Break the Influence > Take the Blow > Shared Resolve > Spirit Guardian
  - Mend Spirit > Shelter the Displaced > Practiced Mending > Preserve the Spirit > Restore the Spirit
- Cadence: 15 per scene (five of them counters, the At-will talents that cost Strain: Spirit Companion, Spirit Courtesy, Spirit Strike, Companion's Senses, Shelter the Displaced), 6 per session (the five capstones and Preserve the Spirit), 4 with none (Deepened Bond, Practiced Mending, Practiced Partnership, Shared Blessing).
- Strain is the file's own figure. Shared Resolve ("1d4 additional Strain", composite) is held blank for the rules author.
- Economy: Shelter the Displaced is 1 Minute and Restore the Spirit is Full Scene, both already in talentTypeMap.
- Tags from the file as lists: spell on 17, plus subtle, v, close_cast and concentration where the file lists them.
- affected_skill derived from the descriptions: Magic (Summoning) on Spirit Strike, Reveal Presence, Bind the Presence, Sever the Working and Banish the Hostile; Perception on Companion's Senses; Perception and Stealth on Deepened Bond; Insight, Navigate, Perception and Stealth on Borrowed Aspect; blank on the other 17.
- The 25 old talents are listed in a retired_talents block (name key, tier, cost, cadence). Their rules text keys are removed and their name keys kept for the Change Log.
- source.version 2.260315 to 3.261101, date 2026-11-01, driven by GoA_Talent_Trees.json.

## Not changed, and why
- No attr migration: a character who holds old talents is repaired by updateCareerTalentEnables on open, which unticks, refunds, zeroes the used boxes and logs.
- Sheet Workers.md: no function or watcher was added, so it is unchanged.
- No new translation key beyond the 25 new names and 25 new rules texts.

## Test harness
test_career_trees.py: spirit_warden joins MIGRATED and the hyphenated-class set, and a career's scene INDEX lines are now expected to end ", counter" only where the live file already writes them that way (Codeweaver, Gravesinger and Veil Dancer do not).
test_career_reconcile.js: new section G15, SW0 to SW6.

## Checks run
gate.sh: every difftest and test script, the barrel baseline, test_sheet_workers_doc.js and validate_presets.py all passed (GATE_FAIL=0).
test_career_trees.py: PASS for all 17 migrated careers.
Mutants: 23 of 23 caught (gates, Strain, cadence, counter, economy, tags, capstone flag, retired block, source, CSS reveal, tracker row, rules header, retired name key).
Diff of the html against the Slicer build is 1019 changed lines, all in the Spirit Warden DataMap, Careers rows, INDEX comments and tracker rows. The three files hold no bare LF.

## Sandbox test
Character A, pre-migration sheet: Spirit Warden primary (Awakened), all 20 Tier 1 to 4 talents ticked plus Sanctify the Ground (280 XP of ticks), and a few Tracker used boxes ticked (for example Basic Ritual Circle scene, Sanctify the Ground session).

1. Open it on the new sheet and touch nothing. The Change Log shows five tier rows, each "talent retired", refunding 25, 50, 75, 100 and 30 XP, and one net row "Career talent XP: 275 -> -5 (-280)". A primary career stores its ticks less the free first Tier 1 pick, so 275 before and -5 after is the same base every primary career shows with an empty tree.
2. Every old checkbox is unticked and the old used boxes are gone from the Tracker. Career XP Spent reads -5 and the Ledger and XP Pool move by the same 280.
3. Walk the new tree: tick all five Tier 1 talents, then each chain to its capstone. Each Tier 2 to 5 talent unlocks only after the talent above it in its chain. Ticking one capstone locks the other four.
4. The Tracker Scene list shows 15 talents (the five counters with number boxes), the Session list shows 6, and Deepened Bond, Practiced Mending, Practiced Partnership and Shared Blessing show in neither.
5. Check a summary line and a roll card: Mend Spirit rolls 1d4, Sever the Working costs 3, and Shared Resolve shows no Strain.
6. No Translation Error and no CSS violation in the console.

## For the rules author
- Shared Resolve: "1d4 additional Strain" is composite and is held blank.
- The five At-will talents that cost Strain (Spirit Companion, Spirit Courtesy, Spirit Strike, Companion's Senses, Shelter the Displaced) become scene counters under the standing ruling. Confirm that is the intent.
- Generic skill wording is left blank rather than guessed.

## Commit message
Migrate Spirit Warden to the 2026-11-01 talent tree

Replaces the Spirit Warden tree wholesale. The file shares no talent with
the old tree, so all twenty-five old talents move to retired_talents and
twenty-five new ones arrive as five parallel chains, each talent gated on
exactly one talent of the tier below. Fifteen talents are per-scene (five
of them counters, the At-will talents that cost Strain), six per-session
and four carry no limit. Every talent stores the file's tags as a list,
the Strain figure the file gives, and an affected_skill derived from the
new description. Shared Resolve's composite "1d4 additional Strain" is
held blank for the rules author, and generic skill wording is left blank.

source.version moves from 2.260315 to 3.261101, date 2026-11-01, driven by
GoA_Talent_Trees.json. No attr migration ships: a character holding old
talents is repaired by updateCareerTalentEnables on open, which unticks,
refunds, zeroes the used boxes and logs, as in the earlier migrations.
Rules text keys of the retired talents are removed and their name keys
kept for the Change Log. Sheet Workers.md is unchanged, since no function
or watcher was added. test_career_trees.py now expects scene INDEX lines
to end ", counter" only where the live file already writes them that way.

Gate: validate_presets.py, every difftest and test script, the barrel
baseline and test_sheet_workers_doc.js passed on the built files. The new
reconcile section G15 and 23 mutants cover data, rows, tracker, reveal
rules and translation; each mutant was caught.

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01PfvwfoZmuMYTbpVhXyFBa2
