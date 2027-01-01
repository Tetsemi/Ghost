# Roll20 sheet worker patterns, in full

The one-line rules in `SKILL.md`, with the reasoning, the check that finds each fault, and the test that proves the fix. Search by heading.

## A computed attr written only by `change:` goes stale

A read-only display attr written only from `change:` watchers is right only for characters edited since the watcher shipped. Every other character shows what was last committed, or a blank.

- **Check:** open a character that already has the data and touch nothing. A blank or wrong display means the recalc also belongs in the on-open path.
- Stored rows never repair themselves. A recompute that runs only when an attr is unset leaves rows that hold a stale value wrong until the player touches a control. Recompute on open whenever the function is idempotent.

## On-open work

`sheet:opened` handlers registered while `sheet:opened` is being dispatched never fire. Put on-open work in one `sheet:opened` handler as explicit calls to named functions, ordered by dependency (a recalc that reads another's output goes after it), with a comment where the order matters.

## Reading a repeating section

```javascript
getSectionIDs("repeating_section", (ids) => {
	if (!ids.length) return;
	const keys = ids.map(id => `repeating_section_${id}_field`);
	getAttrs(keys, (v) => {
		ids.forEach(id => {
			const p = `repeating_section_${id}_`;
			const field = v[p + "field"] || "";
		});
	});
});
```

`getSectionIDs` returns creation order. For anything that depends on what the player sees (running totals, numbering), read `_reporder_repeating_section`, use its order, and append the IDs it does not list.

To set the order rows show in, call `setSectionOrder("section", ids)`: the section name without `repeating_`, the ids lowercased, and the whole order (the rows to move, then `_reporder`'s ids, then the rest of `getSectionIDs`). The Sheet Worker Scripts wiki page documents reading `_reporder` only, and forum reports from earlier years describe `setSectionOrder` glitching, but GoA's sandbox test of 2027-01-01 (Todo 190, `migrateFixedGearRows`) showed it working: two rows created in a migration showed first, above the existing rows, in the order given. Call it from a worker callback, where the character is active, and guard it with `typeof setSectionOrder === "function"` in case Roll20 drops it. The wiki's only other way is to rebuild every row in the order wanted, copying each row's fields to a new row.

## Presets: one map owns the attrs

A preset select calls an apply function that reads the DataMap entry and writes the row. Every path that resets the row (deselect, a filter change, a migration) must clear exactly the attrs the apply path writes. Subsets kept by hand drift: an apply path writing 50 attrs with a clear covering 15 leaves rows half filled and still rolling the discarded item.

- Generate the attr set from one declarative map used by apply, deselect and reset.
- Give each entry its own zero value. A blanket `""` breaks dice math.

| Zero value | For |
|---|---|
| `"0"` | anything inside `[[ ]]` or read with `parseInt` |
| `" "` | display spans (Roll20 may not re-render a span set to `""`) |
| `""` | text inputs, selects, CSS flags |
| a placeholder (`"—"`) | sign controllers and display placeholders |

- Leave derived attrs out of the map: the blank builder calls the same helpers the apply path uses, so they cannot disagree.
- Leave player-owned attrs out: seed them, never reset them.
- **Assert the round trip both ways:** names rebuilt from the map equal the apply path's key set.
- An apply site that builds its `setAttrs` object without the blank builder never sees a new map entry. List the apply sites and check each one's shape.

## Init must not overwrite the player

An init that reapplies presets on open overwrites values the player has since changed (current HP). Fetch the player-owned value with the preset key, and pass a flag that tells the apply function not to write it when the value is already set:

```javascript
getAttrs([p + "preset", p + "hp_current"], (v) => {
	const key = v[p + "preset"] || "";
	const hasHp = (v[p + "hp_current"] || "") !== "";
	if (key) applyPreset(p, key, hasHp);
});
```

## Attr migrations

Renaming or removing an attr or DataMap key that players may have ticked or filled needs a migration in the same change, called on open.

```javascript
const migrateRetiredX = () => {
	getAttrs([oldAttr, newAttr], (v) => {
		if (v[oldAttr] !== "1") return;
		const updates = { [oldAttr]: "0" };
		if (v[newAttr] !== "1") updates[newAttr] = "1";
		setAttrs(updates, () => recomputeDependents());
	});
};
```

- **Idempotent by construction:** the old attr is zeroed after the transfer, so the migration never fires twice and needs no flag attr.
- Use a non-silent `setAttrs` so the existing `change:` watchers run their normal paths.
- Recompute in the `setAttrs` callback, against committed values.
- Moving an `<option>` from one select to another moves its stored value between attr names, even with the key unchanged. Ship a reconciler with the move.
- Omitting a migration is a decision to state in the commit, with the reason (a retired free-text field, say). Orphaned attrs stay in the Roll20 store, harmless and unreachable; naming them stops a later export from reading as a defect.

## Unmatched values are not written back

Roll20 does not write back a `<select>` value that matches no option. The select shows its first option, the attr keeps its value, and no `change:` fires. An on-open reconciler can therefore still read and repair it, until the player touches that select and Roll20 commits the shown option. Ship the reconciler with the change that alters the options, not later.

- Attrs set by buttons are never overwritten, so a stale value stays repairable indefinitely. The interim symptom is cosmetic: a `[value=]` rule keyed to the new name shows the button unselected. Rename the CSS in the same commit.
- A CSS tab controller with a retired value matches no rule, and its section renders empty. Keep the old value working with an alias selector (two lines, permanent, cannot fail silently), or ship a reconciler.
- Where two attrs always move together (a type and an on/off flag written in one `setAttrs`), don't design for the unreachable combinations, but gate every reader on the same attr so attrs written outside the UI cannot make two displays disagree.

## One handler per event

Before `on("change:x")`, search for the event string. Two handlers on one event both fire, in registration order, each with its own `getAttrs`. They cannot see each other's writes, and nobody can tell which owns the attr. Fold the new work into the existing handler, preferably its `setAttrs` callback, and assert the registration count afterwards.

A test harness that stores one handler per event name (`HANDLERS[ev] = fn`) silently drops duplicates. Push to an array.

## Identify the trigger from `eventInfo`

Never work out which control fired by comparing stored values: a stale value in another slot can hijack the result. Use `eventInfo.sourceAttribute` for the element and `eventInfo.newValue` for the value, with a stored-value fallback for calls made from init. It also avoids the stale read, since `getAttrs` in a `change:` watcher may not see the triggering write.

Guard every `.match(...)[1]`, on attr values as well as `sourceAttribute`: an unmatched pattern throws a `TypeError` that kills the handler. Search for `.match(` followed by `[1]` whatever the receiver, and use `?.[1]` with an early return.

`eventInfo.sourceType` is `"player"` or `"sheetworker"`; the wiki says no more than that (*Sheet Worker Scripts*). Treat it as a hint, not proof. Once (GoA, 2026-12-23) a player's untick of a Flaw box, made after a reopen, arrived as `"sheetworker"` though no worker writes that attr, and it could not be reproduced on the same box or another, open or reopened; the likely reading is a Roll20 timing quirk. A watcher that returns early on `"sheetworker"` to ignore its own writes would have skipped that player's change, so before relying on `sourceType` for anything that matters, check whether a worker can write the attr at all; where none can, the early return guards nothing.

## Refusing a checkbox tick

To make a checkbox wait for a condition (a lock that needs every pool spent), check the condition in the box's own `change:` event, from `eventInfo` (`sourceAttribute`, `newValue` "1", `sourceType` not `"sheetworker"`), and write the box back to "0" while it fails. Every other watcher of the box then sees an ordinary untick, exactly what the player would have done by hand, so nothing it froze on the tick stays frozen. A CSS lock alone is not enough: text inputs commit, and fire `change:`, only when they lose focus (CSS Wizardry), so after typing a value the player's click on the box first blurs the input and the box is ticked before the worker can write a flag from the new value. Put the reason in a help bubble on the label; a worker cannot open a dialog.

- **Example (GoA Todo 40, 2026-12-24):** the Character Creation Lock waits until every Step 7 skill point pool reads 0. `recalcSkillPointsRemaining` unticks a player's tick otherwise, and the Remaining fields carry the overflow warning.

## The whole-section event, and what +Add does not fire

`change:repeating_<section>` with no attr name fires whenever any attribute in the section changes (wiki, *Sheet Worker Scripts*). That includes the worker's own `setAttrs` into the section, unless silent.

- **Use it** for a refresh that depends on any field of any row and writes outside the section: a row count, a total, a CSS controller. One watcher, `on("change:repeating_<section> remove:repeating_<section>", refresh)`, replaces a call in each field's watcher.
- **Not** for a recalc that writes back into the section: its own write fires the event again. List the fields instead.
- **+Add fires nothing.** Roll20 sends no event when the player adds a row, and a select's `selected` default raises no `change:` until the player changes it. So a value worked out from a new row (its existence, its default Tier) appears at the row's first edit, not at +Add. Hang the computation on every field the player might touch first (a name as well as the selects), make the computing function read an unset select as its default, and recompute on open. A fixed value in the markup to cover the gap duplicates the data and is not the fix. GoA case (Todo 122): a new manual grenade row showed an empty Val with Throw highlighted until the player clicked Throw, because only the delivery buttons wrote it; the row's one rebuild function now writes Val and every field and button of the row calls it. Test it by adding a fresh row per field, touching only that field, and checking the value.
- **Example (GoA Todo 105 and 111, 2026-12-23):** the Lifestyle location boxes followed a safehouse count refreshed only by the Zone select, and a new safehouse's cost appeared only when its Tier or Size changed. One section-wide watcher now refreshes the count, and the cost watcher also fires on Name and Zone.

## Rows added mid-session

Init runs on open. A repeating row added during the session never passes through it, so an attr seeded only at init stays unset until the next reload (blank when the row is added, right after reopening). Seed on both paths, the init and the one that fills the row, guarded on empty.

## A row value that depends on a sheet-wide value

When a roll needs one value made from a sheet-wide attr and a row's own attr together, such as a single cap over both, a roll string cannot do it cleanly and the worker has to write it per row. A row nothing has computed yet holds only its hidden input's HTML default: a new row (+Add fires nothing), a row an init skipped, a row on a character made before the change. Store the row's part as its difference from the sheet-wide value and add the two in the roll string. Choose the form so that a row with nothing of its own has a difference of exactly 0, the default, and an uncomputed row then rolls right. Then make it complete: every writer of the row's input recomputes in its `setAttrs` callback (a `change:` watcher on a value the worker writes misses a write that leaves the value unchanged or is silent); the function that writes the sheet-wide value also writes every row's difference, so a sheet-wide change reaches every row; the on-open sequence calls that function; and the preset blank sets the difference to its zero with the input.

- **Example (GoA Todo 102, 2026-12-24):** weapon aim, range and Smartlink go inside the ±20 with the ±10/±20 buttons, before the condition penalties. `recalcDiceModifier` writes `dice_modifier_checkbox` and each weapon's `weapon_capped_hit_mdr` (its whole modifier less `dice_modifier_checkbox`); the attack rolls add `@{dice_modifier_checkbox}+@{weapon_capped_hit_mdr}`. A weapon with no gear has a capped hit of 0. `test_weapon_modifier_pool.js` fires every writer and checks the capped hit.

## Two scopes holding the same data

When a static row and a repeating section hold the same data under different names, each with its own init, a self-heal can exist in one and not the other with nothing visible. List the functions each init calls and compare the sets; each difference is either a deliberate delegation or a gap. A trace line that appears once per repeating row and never for the static row can point to a missing call, not just missing logging.

## Parameterise parallel functions

Two functions identical except for a hardcoded section name drift. Merge them into one taking the section, and keep the old names as one-line wrappers so no call site moves.

- **Prove identity before merging:** canonicalise the section name in both bodies and diff. No residual lines means the merge is lossless.
- Assert at runtime that each wrapper calls `getSectionIDs` with its own section. A bug that collapses both onto one section raises no error.

## One attr, several rules: one composing function

When one attr carries several independent restrictions computed in different places, each writer that rebuilds it from the unrestricted source discards the others, and whichever ran last wins.

1. **List every writer first.** Search for every mention, then for assignments, and classify each hit as writer, reader or name derivation. A fix to the one writer you know about may not move the bug.
2. Put the composition in one function that every writer calls. Don't patch each writer to match.
3. Clamp the selection as well as the option list: test `!available.includes(selected)`, which covers every reason it became unavailable.
4. The alternative is to store each restriction separately and intersect on read: cleaner, but a larger change.

The same holds when an attr's rule changes. Change every writer, the on-open init included, and write a test that finds every write and checks its value: a writer left on the old rule may be overwritten on most paths and survive on one. GoA example (Todo 110, 2026-12-23): when the firing mode moved from a flat −10% to penalty dice in March, the summary writers were set to 0 and `initWeaponComputedAttrs` kept writing −10 per die on open for nine months, right only because another write landed after it. `git log -S` dated both.

## Branch on data, not on code shape

A rule expressed by which handlers were written with which body (these buttons restrict, those toggle) has to be noticed and rewritten by hand when the data changes, and nothing fails loudly. Drive the branch from a field on the DataMap entry instead.

- A rule decided by a key matching a regex (`/^ap_\d+$/`) is the same fault: renaming the key silently changes mechanics. Declare the value as a field.
- Generate watchers from a table, with a `kind` field for mechanics that genuinely differ, so adding a button is one table entry.
- **Keep incidental behaviour during the merge**, even a known double-fire, so the consolidation stays purely structural. Fix it as its own commit, after checking that a watcher really covers the attr being written.
- Normalise outlier event names (underscores in one family) instead of special-casing them, then assert both directions: every registered event has a button, every button has a registered event.
- **Prove the merge with captured behaviour:** fire every button in every scope against seeded stores covering each branch, record the `setAttrs` writes, save a baseline before the change and compare after. It also covers copies that look different but behave the same.
- Copies drift in robustness as well as logic (one guards a `match`, another doesn't). Merge to the guarded form.

## A flag describes one branch

A boolean that names the outcome of one branch (what a successful save does) must be tested only in that branch. Tested first with an early return, it makes both outcomes render the same and swallows the other branch's conditions. Rarely set flags hide this, so give the rare branch a test.

## Long positional argument lists

Past about six positional parameters, especially interchangeable `"1"`/`""` flags, a transposition gives wrong output with no error, and an omitted argument arrives as `undefined` and drops silently. Replace the list with one declarative input table and a generated object that is complete by construction.

Prove the call sites equivalent before collapsing, and check the prover first: a scan that searches its window forwards and keeps the first hit returns the earliest binding, not the nearest preceding one in scope. Search backwards and stop at the function boundary.
