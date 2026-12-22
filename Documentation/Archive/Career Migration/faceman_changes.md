# Faceman migration (Source/GoA_Talent_Trees.json, 2026-11-01)

## Commit message

```
Migrate Faceman talents to the 2026-11-01 talent tree

Faceman is the nineteenth career moved to the rewritten tree. The file
retires Everyone Watches You Bleed (Tier 3) and All Eyes, No Cover
(Tier 4) and adds Take the Heat (Tier 3, gated on Follow My Lead) and
Break Their Confidence (Tier 4, gated on Take the Heat). Dead Man
Walking is re-gated on Break Their Confidence, and Force the Tell now
accepts Slip the Moment or Control the Narrative as its gate. Seven
talents change economy (Burn the Opening, False Opening, Familiar
Signals, Follow My Lead, Force the Tell, Keep It Messy, Speak Their
Language) and three drop from 1d4 to 1 Strain (Burn the Opening, False
Opening, Slip the Moment). Every talent now carries the file's tag list,
which is empty for this career. affected_skill is re-derived from the
descriptions; Speak Their Language and Familiar Signals name Etiquette
generically, so they now carry affected_skill_group "etiquette" and the
Skill Summary lists "Etiquette (Any)" instead of the old 14-skill list.
careerlib gains the matching etiquette group pattern.

source: careers-u bumped 2.260315 -> 3.261101 (2026-11-01), driven by
GoA_Talent_Trees.json.

No attr migration shipped. updateCareerTalentEnables repairs stored
characters on open: ticks on the two retired talents are removed and
refunded, and Dead Man Walking is unticked and refunded when its new
gate is unmet. Each change is written to the Change Log with its XP.
Retired rules keys are removed; the name keys stay so old log rows still
resolve. Sheet Workers.md is unchanged (no function or watcher added,
removed or renamed). Layers left untouched: workers, roll templates.

Checks run: gate.sh clean (GATE_FAIL=0, includes validate_presets.py and
the full difftest/test suite); test_career_trees.py PASS for 19 careers;
new G17 in test_career_reconcile.js passes; 34 mutants of the Faceman
migration all caught. Not run: Roll20 sandbox (see test below).

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01PfvwfoZmuMYTbpVhXyFBa2
```

## Sandbox test (premigration character: 21 talents, 275 XP, all scene boxes and Dead Man Walking's session box ticked)

1. Open on the new sheet and touch nothing. Change Log shows three tier rows (Tier 3 retired Everyone Watches You Bleed 15 XP, Tier 4 retired All Eyes, No Cover 20 XP, Tier 5 Dead Man Walking unmet 30 XP) and the net row "Career talent XP: 275 -> 210 (-65)". Career XP Spent reads 210.
2. Tracker: Scene list shows 17 career talents, all still ticked; Session list shows no career talents.
3. Tick Take the Heat, Break Their Confidence, Dead Man Walking: XP +15, +20, +30. While Dead Man Walking is ticked, Break Their Confidence is locked and the other four capstones are locked. Untick Dead Man Walking, then Break Their Confidence: XP -20.
4. Roll cards: Burn the Opening 1 Strain, Break Their Confidence 2, Dead Man Walking rolls 1d6.
5. Skill Summary: Speak Their Language lists "Etiquette (Any)" with Deception and Persuade.
6. Console free of Translation Error / CSS violations.

## Author questions
- Speak Their Language / Familiar Signals say "Etiquette check" generically; treated as the whole Etiquette group.
- Dead Man Walking's cost is "1d6" Strain with no cadence beyond session; kept as listed.
