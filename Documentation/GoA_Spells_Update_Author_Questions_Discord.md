# Guide update: questions for the author (Discord)

Each block is one Discord message (under 2,000 characters). Copy and paste in order.

````
**Spell Guide update: comparison to the 26.11.01 export (1/6)**
Converted the updated Guide to the same JSON as before and compared it spell by spell.
- Same 248 spells, same names, same schools. Nothing added, removed or renamed.
- AC, XP and Rarity are identical on all 248. The stat lines agree with the Appendix A index and the Quick Reference table.
- Only 6 spells change a field the sheet stores (questions 2 to 5).
- Effect text was reworded on 153 spells. On 95 of those a number, range, duration or condition word differs (question 6).
- The flavor Description was shortened or dropped on 193 spells.
- Compound values now use " / " where they used ";" (Scene / Concentration).
- 24 spells now show Tags the earlier export did not (17 add Close-Cast, 12 add Concentration). Their Range or Duration text already implied them.
**Q1.** The file has no revision date and still says First Edition, March 2026. What version and date should the source stamp carry? Last time I stamped 3.261101 / 2026-11-01.
````

---

````
**Spell Guide update (2/6): Type changed from Reaction to Uncontested**
Reactive Mend, Stolen Thunder and Storm's Heart Reversal printed Type: Reaction before. They now print Type: Uncontested, Casting Time: Reaction, Tag: Close-Cast.
**Q2.** Is Uncontested intended on all three?
- The sheet picks the roll button from Type, so these three move from the Contested button to the Uncontested one.
- Reactive Mend is fine (Resistance None).
- Storm's Heart Reversal resolves by the caster's Dodge roll against the attacker's Success Tier, not by a target resisting. Is a casting roll still made first?
- Stolen Thunder has no target roll at all. Is the casting roll the only roll?
````

---

````
**Spell Guide update (3/6): single-spell changes**
**Q3. Pressure Vault.** Type now reads "Contested if hostile" (was Uncontested), Range "Self or Engaged", Resistance unchanged. The sheet stores one Type per spell and has no "if hostile" value.
- When is it Contested, and who resists?
- If both cases matter, should the spell card carry your wording and the sheet default to Uncontested?
**Q4. Body Reweave.** Casting Time changed from 1 Action to Full Scene, and the effect text was rewritten. The sheet already has a Full Scene value. Is the change intended, and does Full Scene mean the caster does nothing else that scene?
**Q5. Flow State.** Strain Cost changed from 1d4 to 1d6. AC and XP are unchanged. Is the strain change intended without an AC or XP change?
````

---

````
**Spell Guide update (4/6): rewritten effect text**
**Q6.** The effect wording changed on 153 spells. On these 95 a number, range, duration or condition word differs from the 26.11.01 text. Which are rules changes and which are editing only?
```
Alteration (3): Flow State, Meridian Lock, Pulse Step
Enchantment (7): Brief Command, Calm Mind, Mind Link, Plant Suggestion, Read Thoughts, Soften Hostility, Suppress Memory
Illusion (14): Conceal Object, Echo Chamber, False Face, Flicker Step, Group Disguise, Invisibility, Mass Invisibility, Mirage, Mirage Burst, Phantom Pain, Projected Double, Scene Mirage, Shimmer Cloak, Terror Vision
Necromancy (17): Bone Grasp, Borrowed Life, Corpse Senses, Death Echoes, Deathly Resilience, Decay Chain, Delay Death, Life Siphon, Mass Wither, Mend Corpse, Read Remains, Sense Life and Death, Still the Dead, Suppress Recovery, Unhallowed Ground, Wither Flesh, Withering Affliction
Restoration (10): Body Reweave, Deep Purge, Life Leech, Major Restoration, Reactive Mend, Regenerate, Restore Mind, Revive, Sever the Wound, Veil Cleanse
Technomancy (16): Circuit Burn, Circuit Sprite, Clear Fault, Device Scan, Hardlight Barrier, Hardlight Link, Machine Command, Machine Echo, Machine Familiar, Machine Repair, Network Scan, Overclock, Quiet Entry, Signal Cloak, Signal Trace, Smartshot
Universal (13): Anchor Field, Arcane Relay, Arcane Shield, Binding Seal, Dispel Magic, False Enchantment, Feedback Lash, Mage Light, Mystic Disruption, Quiet the Veil, Resonant Echo, Veilburst, Veilguard
Warding (15): Barrier Shatter, Breach Glyph, Dimensional Seal, Filtered Shelter, Guardian Shield, Mirror Seal, Prism Barricade, Razor Ward, Resonance Veil, Seal of Shuttering, Shared Suffering, Spell Screen, Unravel Ward, Veil Mantle, Watchful Glyph
```
````

---

````
**Spell Guide update (5/6): numbers that moved**
These changes are the likeliest to be real rules changes. The name is followed by what the new text adds or drops.
```
Pulse Step: drops a "1" (1 Action?)
Invisibility: new "2"
Mirage Burst: new "1"
Unhallowed Ground: new "2"
Decay Chain: damage 2d6 now stated in text
Deep Purge: drops a "2" and Strain
Regenerate: "3 rounds" now "next three turns"; Healing Saturation wording changed
Revive: "counts as 1" now "mark one box if HP returns"
Sever the Wound, Veil Cleanse: drop a "1"
Circuit Sprite, Device Scan, Machine Echo, Overclock, False Enchantment: new "10"
Smartshot, Quiet the Veil: new "20"
Machine Familiar: new "50"
```
**Q7.** Please confirm these. If any reads wrong, tell me which version is right.
````

---

````
**Spell Guide update (6/6): carried over, and what I need**
**Q8. Separators.** Does "Scene / Concentration" mean both apply (a Scene duration that needs Concentration)? Same for "Self / Engaged aura", "Medium / line or Engaged-radius area" and "Uncontested placement / resisted damage".
**Q9. Close-Cast.** The Range line no longer says (Reflexive). The Close-Cast tag replaces it on the same spells. The sheet treats the tag as the old Reflexive flag, so it ignores the in-melee casting penalty and nothing else. Correct?
**Q10. Still open from your last answer.** These four have more than one damage roll in the text, and none changed in this version:
- Lotus Bloom Strike: 2d6+2 Veil, and 1d6 Physical
- Mountain Breaker Palm: 2d6 Physical, and 1d6 Physical
- Stormbreak: 4d6 Physical to the stone, 1d6 Physical debris
- Summon Major Spirit: 1d4 and 1d8 Veil (Summon Combat Spirit: 1d6)
Which roll should the damage field hold?
**Q11.** The 16 proposed renames stay on hold. No names changed in this update.
````
