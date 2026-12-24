# Guide update: comparison to Source/GoA_Spells.json (2026-12-13)

Input: `Ghosts-Guide-to-the-Arcane.docx` (no revision date; front matter says First Edition, March 2026). Baseline: `Source/GoA_Spells.json` (built from the 26.11.01 PDF).

## Summary

- Spells: 248 in both. Same keys, names and schools; none added, removed or renamed.
- AC, XP and Rarity: identical on all 248. Stat lines also agree with the Appendix A index and the Quick Reference table.
- Sheet fields that change: 6 (below).
- Effect text reworded: 153. Numbers, ranges, durations or condition words differ on 95 of them.
- Description (flavor) text shortened or dropped: 193.
- Tags: 24 spells gain tags (17 Close-Cast, 12 Concentration).
- Compound values use " / " where they used ";". Values already mapped are kept; they are not re-derived.

## Sheet field changes

| Spell | Field | Old | New |
|---|---|---|---|
| Flow State | strain | 1d4 | 1d6 |
| Body Reweave | cast | action | full_scene |
| Reactive Mend | type | reaction | uncontested |
| Stolen Thunder | type | reaction | uncontested |
| Storm's Heart Reversal | type | reaction | uncontested |
| Pressure Vault | type | uncontested | null ("Contested if hostile", unmapped) |

## Effect text with token-level differences

| School | Spell | Added | Removed |
|---|---|---|---|
| alteration | Flow State | concentration, freeaction | maneuver, round, scene |
| alteration | Meridian Lock | penaltydie, reaction, scene x2 | con |
| alteration | Pulse Step | - | 1, action |
| enchantment | Brief Command | maneuver x2 | - |
| enchantment | Calm Mind | physical | - |
| enchantment | Mind Link | medium | - |
| enchantment | Plant Suggestion | self | - |
| enchantment | Read Thoughts | medium, unconscious | - |
| enchantment | Soften Hostility | action | - |
| enchantment | Suppress Memory | action, suppressed | - |
| illusion | Conceal Object | touch | - |
| illusion | Echo Chamber | engaged | - |
| illusion | False Face | physical | - |
| illusion | Flicker Step | physical | - |
| illusion | Group Disguise | medium | - |
| illusion | Invisibility | 2, action, medium | - |
| illusion | Mass Invisibility | action, concentration, medium | - |
| illusion | Mirage | maneuver, short | - |
| illusion | Mirage Burst | 1, int, penaltydie | - |
| illusion | Phantom Pain | hp | - |
| illusion | Projected Double | touch | - |
| illusion | Scene Mirage | physical | - |
| illusion | Shimmer Cloak | action, medium | - |
| illusion | Terror Vision | pow | - |
| necromancy | Bone Grasp | action, str | - |
| necromancy | Borrowed Life | healingsaturation, hp | - |
| necromancy | Corpse Senses | medium | - |
| necromancy | Death Echoes | bonusdie, veil | - |
| necromancy | Deathly Resilience | hp | - |
| necromancy | Decay Chain | 2d6, veil | - |
| necromancy | Delay Death | long | - |
| necromancy | Life Siphon | healingsaturation | - |
| necromancy | Mass Wither | con | - |
| necromancy | Mend Corpse | hp, scene | - |
| necromancy | Read Remains | bonusdie, scene | - |
| necromancy | Sense Life and Death | hp | - |
| necromancy | Still the Dead | physical, suppressed | - |
| necromancy | Suppress Recovery | con, healingsaturation, hp | - |
| necromancy | Unhallowed Ground | 2, physical | - |
| necromancy | Wither Flesh | con | - |
| necromancy | Withering Affliction | con | - |
| restoration | Body Reweave | scene | hp, veil |
| restoration | Deep Purge | - | 2, strain |
| restoration | Life Leech | hp | - |
| restoration | Major Restoration | touch, veil | hp |
| restoration | Reactive Mend | - | hp, reaction |
| restoration | Regenerate | hp | 3, healingsaturation x2, round, rounds, strain |
| restoration | Restore Mind | - | physical |
| restoration | Revive | 0, hp x2, unconscious | 1, con |
| restoration | Sever the Wound | - | 1, engaged, healingsaturation, physical |
| restoration | Veil Cleanse | - | 1, strain |
| technomancy | Circuit Burn | hp, physical | - |
| technomancy | Circuit Sprite | 10 | - |
| technomancy | Clear Fault | physical | - |
| technomancy | Device Scan | 10 | - |
| technomancy | Hardlight Barrier | 0, hp, physical, veil | - |
| technomancy | Hardlight Link | action, physical, short | - |
| technomancy | Machine Command | concentration, medium | - |
| technomancy | Machine Echo | 10, scene | - |
| technomancy | Machine Familiar | 0, 50, action, hp, maneuver | - |
| technomancy | Machine Repair | 0, healingsaturation, hp, physical | - |
| technomancy | Network Scan | reaction | - |
| technomancy | Overclock | 1, 10 x2, penaltydie, scene | - |
| technomancy | Quiet Entry | scene | - |
| technomancy | Signal Cloak | physical, short x2 | - |
| technomancy | Signal Trace | engaged, medium x2, physical, short | - |
| technomancy | Smartshot | 20 | - |
| universal | Anchor Field | physical, veil | - |
| universal | Arcane Relay | physical | - |
| universal | Arcane Shield | soak, strain | - |
| universal | Binding Seal | freeaction | - |
| universal | Dispel Magic | veil | - |
| universal | False Enchantment | 10 | - |
| universal | Feedback Lash | 0, soak, strain x3 | - |
| universal | Mage Light | freeaction | - |
| universal | Mystic Disruption | soak | - |
| universal | Quiet the Veil | 20, veil | - |
| universal | Resonant Echo | 1, bonusdie, veil | - |
| universal | Veilburst | soak | - |
| universal | Veilguard | soak, strain, veil | - |
| warding | Barrier Shatter | 2d6+2, dex, hp, physical, short | - |
| warding | Breach Glyph | 2d6, dex, short, veil | - |
| warding | Dimensional Seal | action | - |
| warding | Filtered Shelter | veil x2 | - |
| warding | Guardian Shield | freeaction | - |
| warding | Mirror Seal | medium | - |
| warding | Prism Barricade | hp | - |
| warding | Razor Ward | round | - |
| warding | Resonance Veil | physical, veil x4 | - |
| warding | Seal of Shuttering | hp, soak | - |
| warding | Shared Suffering | 0, freeaction, hp x4, medium, strain | - |
| warding | Spell Screen | soak | - |
| warding | Unravel Ward | veil | - |
| warding | Veil Mantle | physical, soak x2, veil x2 | - |
| warding | Watchful Glyph | long, round | - |

## Unresolved values carried in the JSON

Review flags: damage:multiple_candidates x4, duration:unmapped x23, range:compound x17, range:unmapped x2, resistance:unmapped x31, type:compound x5, type:unmapped x1
