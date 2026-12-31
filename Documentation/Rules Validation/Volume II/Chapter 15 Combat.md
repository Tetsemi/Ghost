# Volume II, Chapter 15: Combat — sheet validation

**Source:** *Ghost of Arcadia Core Rules, Volume II: Field Reference*, First Edition (title page dated March 2026), Word-compatible export received 2026-12-21. Chapter 15, printed pages 263–307 by the book's contents page.  
**Compared against:** `Tetsemi/Ghost`, branch `Claude`, commit `dc8b78c` (2026-12-19).  
**Sheet areas:** `conditionsDataMap`; `recalcDiceModifier`, `recalcMov`, `recalcMinionDiceModifier`, `recalcMinionMov`, `computeWeaponDice`, `computeWeaponHit`; `API Scripts/dexInitiative.js`.

Statuses: **Matches** — book and sheet agree. **Differs** — both have it and disagree. **Missing** — the book has it and the sheet has nothing. **Conflicts** — the book disagrees with an earlier ruling recorded in the Todo list. **Confirm** — not settled by reading the code; check in the sandbox or ask. **GM-side** — table procedure the sheet does not need to model.

Nothing in this document has been changed on the sheet. It records what the book says against what the code does today, so each item can be ruled on and fixed in its own delivery.

## Summary

Most of Chapter 15 is table procedure the Guide runs, and the sheet does not need to model it. The parts the sheet does model are the condition penalties, the weapon roll modifiers, initiative (through the `!initdex` API script), and the HP and Major Wound threshold. Five of those disagree with the book, and the Conditions list changed.

## Conditions (15.10) against `conditionsDataMap`

| Book condition | Sheet key | Status |
|---|---|---|
| Blinded | `blind` (label "Blind") | Rules agree (2 penalty dice; no Called Shots or Targeted Strikes; no sight-based Reactions). **Label** differs: Blinded. |
| Bleeding | — | **Missing.** Lose 1 HP at turn start, bypasses Soak, until stopped. Career talents already apply it (Shadowblade Precision Hemorrhage). |
| Bloodied | `bloodied` | **Trigger differs**, see C1. |
| Burning | `burning` | Agrees (1d6 per turn; Action and Maneuver plus a means to extinguish). |
| Chilled | `chilled` | Agrees. |
| Deafened | `deafened` | Agrees; the book adds a usual duration of 1d3 Rounds. |
| Disoriented | `disoriented` | Agrees (−10% to Skill rolls, 1 penalty die on Initiative). |
| Exhausted | `exhausted` | **Rules differ.** Book: a CON roll at the start of each turn or fall Unconscious; one combat activity for the **whole Round** (not the turn), counting anything already done that Round; cannot buy Maneuvers or Reactions. Sheet text: one action per turn, no CON roll. |
| Hobbled | `hobbled` | **Text differs.** Book: Disengaging still costs 2 Maneuvers (sheet text says "a Maneuver as normal"); ends after 1 Round, not "at the start of the attacker's next turn". |
| Impaired | `impaired` | Agrees. |
| Jammed | `jammed` | **Rules differ.** Book: an **Action** and a roll with the weapon's Firearms skill; a Fumble makes the weapon unusable for the Scene. Sheet text: a Maneuver and a Hard Mechanics roll, once per round. |
| Majorly Wounded | — (the sheet uses `major_wounds_checkbox`) | **Missing as a condition.** −10% while any Major Wound is active, does not stack per wound; Death Checks ignore it. |
| Panicked | `panicked` | Agrees. |
| Poisoned | `poisoned` | Agrees in substance; book limits the −10% to physical Skill rolls *affected by the poison*. |
| Restrained | `entangled` (label "Entangled / Restrained") | **Text differs.** Book adds: cannot Dodge; physical Actions take 1 penalty die when the restraint interferes. **Label**: the book uses Restrained only. |
| Shaken | `shaken` | **Text differs.** Book adds −10% to the next Dodge or Fight Back roll. |
| Slowed | `slowed` | **Text differs.** Book: only the *first* Maneuver of a move is paid with the Action; further Maneuvers are paid normally. |
| Stunned | `stunned` | Agrees; the book adds that the character cannot buy extra Actions or Maneuvers that turn. |
| Suppressed | `suppressed` | **Rules differ.** Book: offensive attacks take 1 penalty die (the sheet text says the character cannot attack at all); the POW test happens even on a miss; duration depends on whose turn it is. |
| Tired | `tired` | **Trigger differs**, see C1. |
| Unconscious | — | **Missing.** |
| — | `weakened` | **Not in Volume I or II.** Confirm whether Weakened is retired. |

Prone, Helpless, Dying and Surprised are defined in 15.4, 15.5, 15.7 and 15.1 rather than in the Conditions list; the sheet has none of them as conditions.

## Rules that bear on sheet code

| # | Rule (book) | Sheet today | Status |
|---|---|---|---|
| C1 | **Bloodied** applies when HP falls **below** half maximum and ends when HP returns to **at least** half. **Tired** is the same against Strain. | `recalcMov`, `recalcDiceModifier`, `recalcMinionDiceModifier`, `recalcMinionMov`: `hp <= hpMax / 2` and `strain <= strainMax / 2`. | **Differs at exactly half.** A 20-HP character at 10 HP is Bloodied on the sheet and not in the book. Change `<=` to `<` in all four places (and the condition rule text). |
| C2 | Ordinary flat modifiers cap at +20% / −20%. **Bloodied, Tired and Majorly Wounded** are the only conditions that may push past −20%, and the final penalty cannot exceed **−30%** (Volume I Chapter 9 has the full rule). | `Math.max(cond, -20)`: the three conditions together are capped at −20, then the manual ±10/±20 toggle is added on top. | **Differs.** All three together should give −30, and the manual toggle plus conditions should not pass −30. Confirmed by Volume I §9.3 (ordinary subtotal capped at ±20, then the exceptional penalties, final floor −30). |
| C3 | **Quick Aim** (+10%) and **Focused Aim** (+10% and 1 bonus die) **do not stack**. Focused Aim cannot be used with Burst Fire or Full Auto. | The aim toggle allows `"both"`: +20% and the bonus die. | **Differs.** Make the two buttons exclusive, and block Focused with BF/FA. |
| C4 | Initiative: DEX roll by Success Tier; ties go to **raw DEX before temporary modifiers**, then PCs before NPCs. Surprise gives the ambushers 1 bonus die and the surprised 1 penalty die; Disoriented gives 1 penalty die. | `!initdex` ranks by tier then by DEX **with** `dice_modifier_checkbox` folded in; no bonus or penalty dice. | **Differs.** The tie-break should use unmodified DEX and favour PCs; bonus/penalty dice are not supported. |
| C5 | A ranged attack two or more bands past the listed maximum is not allowed. | Allowed with one penalty die per band. | Differs (also W3 in Chapter 10). |
| C6 | Partial Cover 1 penalty die; Full Cover blocks targeting; Prone: 1 penalty die beyond Engaged, 1 bonus die at Engaged. | Same in `computeWeaponDice`. | Matches. |
| C7 | Firing modes: SA up to three rolls (0 / 1 / 2 penalty dice); BF 1 penalty die ×2 base; FA 2 penalty dice ×3 base. | BF and FA penalty dice match; SA follow-up penalties are not shown. | Matches for BF and FA. **Confirm** whether the SA follow-up shots need their own buttons. |
| C8 | Major Wound: damage after all protection equal to or above half maximum HP (compare before capping HP loss). | Threshold = half maximum HP rounded up (`test_major_wounds.js`). | Matches the worked examples (20 HP → 10; 18 HP → 9). |
| C9 | **Every Major Wound is tracked separately** with its own Severity, location and recovery. | One count (`major_wounds`) and one active checkbox. | **Gap**, shared with Chapter 18. **Built 2026-12-30 (Todo 70):** one row per wound on the Tracker tab; the Crippled effects are Todo 184. |
| C10 | Luck: spend 1 for 1 after rolling; cannot create an Extreme or Critical; not on Initiative, Reactions, Malfunctions or Death Checks. *It's Only a Scratch*: 20 Luck for −1d6 damage once per hit. *Avoiding Certain Death*: needs 30+ Luck, spends all of it, heals 1d6+1, no more Luck that Session. | Luck is a player-entered number; nothing spends it. | Not modelled. A Luck ledger or buttons would be new work. |
| C11 | Combat rolls cannot be Pushed. | Roll buttons offer no push option on attacks. | Matches. |
| C12 | Extra Maneuvers: sacrifice the Action for one, spend **3 Strain** for one (at most one bought with Strain); maximum three. Disengaging costs 2 Maneuvers. | Not modelled (no action economy on the sheet). | GM-side. |

## Questions for the author or Kameron

1. Bloodied and Tired at exactly half: confirm the book's "below half" is intended (the sheet uses at-or-below).
2. Penalty cap: Volume I §9.3 confirms the −30 final floor; build it in the same delivery as the Volume I Chapter 9 Fumble fix?
3. Weakened is on the sheet and in neither volume. Retire it?
4. Add Bleeding, Majorly Wounded and Unconscious to `conditionsDataMap`?

## Validation checklist

Use these as the pass conditions when the matching changes are built.

- [ ] At exactly half HP the character is not Bloodied; at exactly half Strain not Tired.
- [ ] Bloodied + Tired + Majorly Wounded gives −30; nothing passes −30.
- [ ] Quick Aim and Focused Aim cannot both be active; Focused Aim is unavailable in BF or FA.
- [ ] `!initdex` breaks ties on unmodified DEX, then PCs before NPCs.
- [ ] Each condition's rule text matches 15.10.
