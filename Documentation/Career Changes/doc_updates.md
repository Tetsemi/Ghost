# Documentation updates that go with commit 3 (affected_skill)

These two repo documents were not re-uploaded this session, so the edits are given as exact replacements instead of whole files.

## Claude/career_patch_instructions.md

1. Replace the `**\`affected_skill\` derivation:**` block (Phase 2) with:

```
**`affected_skill` derivation:**
- The field feeds the Career Talents Skill Summary: a player looks up which talents might help with a given skill check. It is derived from the talent's description.
- Include a skill key when the description names that skill as a roll the talent makes or modifies, an opposed or compared roll, a bonus or penalty target, a replacement ("roll X instead"), or a trigger or condition ("after you fail a First Aid or Medicine check").
- Do not include a skill the text only mentions as a category or a name: a school used as a spell category ("Illusion spell", "Necromancy servant"), a spell or talent name that contains a skill word ("Group Disguise", "Redirecting Throw"), a device category ("Archanotech devices"), a stat block value ("Security Rating"), or a skill the text says the talent does NOT affect ("This does not replace Slicing checks"). "Technomancy casting" and "Magic (Technomancy) roll" do name the skill.
- If the description names no skill, use `[]`. Do not carry a list over from an earlier version of the talent, and do not add a skill the text does not name "when uncertain": an unnamed skill is a rules question for the author, not a default.
- Generic wording ("your appropriate Skill", "attack and Skill rolls", "Magic rolls") names no specific skill; leave it `[]` and flag it. `affected_skill_group` is not used on careers.
- Validate all keys against `skillDataMap`. List any unresolved references in Provenance & Checks.
- Every deliberate exclusion is declared with its reason in `tools/careerlib.py` `SKILL_EXCLUDE`; `tools/test_career_trees.py` fails if an exclusion stops applying.
```

2. In the **Normalization** list, keep `Archanotech` → `Arcanotech`, and add: "The trees file writes `Archanotech`; the migration scripts apply `careerlib.normalise` to the rules text."

3. In the `type.tag` block and the canonical field order (`type: { economy, tag }`), add a note: "Careers migrated from the 2026-11-01 trees file (source version `3.261101`) use `type: { economy, tags: [...] }` instead: the file's tags in order, each a `careerTagMap` key, and `[]` when the file gives none. Ancestry and background talents keep the single `tag` until their own source documents arrive. The `_rules-u` header (`Type: … • Cost: … • Usage: … —`) is generated from the entry with `careerlib.rules_text`."

## Claude/Claude.md

- Under *Verification Tooling*, add `mut_tags2.py` / `mut_skills.py` as the mutant scripts for the tag and skill data, and note `validate_presets.py` T8–T11.
- Under *DataMaps*, add: "`affected_skill` on a career talent is derived from its description (see `career_patch_instructions.md`). The trees file carries no skill field, so a migration must derive it and must never copy the old sheet's list: on 2026-12-07, 99 of 305 migrated talents had drifted."
- Add a Lessons line: "A migration script that copies a field the new source does not define leaves stale data behind and no test notices. List every field of the old entry and name where each one now comes from."
