### Sandbox Tests

- **Every delivery names an explicit sandbox test**, in the same response as the
  files, alongside the commit message. The validation gate proves the code does
  what the code says; only Roll20 proves the sheet does what the *player* needs.
  Several defects this project has shipped passed the full gate — a missing
  `Silent` tag on open, a FAIL cell duplicating the PASS cell, an input clipping
  its own text — because no automated check looks at the rendered sheet.
- **Every step must be doable by the player with the sheet's own controls.** Kameron cannot set an attribute of a repeating row from the Roll20 console, so
  a step that needs one (forcing a refused value onto a row, say) cannot be run. Cover that case with a headless test that executes the worker, say in the
  delivery that it is covered that way, and keep it out of the numbered sandbox steps. (Delivery 85, step 7, 2026-12-19.)
- **Name the specific thing to look at, not "check it works."** The test should
  be one or two concrete actions with a stated expected result, chosen to
  exercise *the change*, not the feature around it. "Fit AP rounds to the
  Linecutter and confirm `AP (5)` and a 2d8 damage die" is a test. "Check the
  weapons tab" is not.
- **Target the failure mode the gate cannot see.** Prefer a test that would fail
  if the change were subtly wrong over one that merely shows the feature exists:
  on-open state (which no `change:` handler has recomputed), CSS visibility and
  clipping, roll-template output, and any value the player types that the sheet
  then rewrites.
- **Include the negative half where state can go stale.** Switching *away* from
  a state is where hidden attrs keep contributing — "switch the row to a
  Specialist and confirm the Ledger total returns to its previous value", not
  just "confirm N/A appears".
- **Wait for the result before stacking the next change.** Four commits went
  onto one file unvalidated on 2026-08-06; when a rebuild became necessary, none
  of them could be individually cleared.
- **When a CSS change fails in Roll20 but passes offline, check which stylesheet Roll20 is serving before debugging the code** (the general rule is in roll20-sheet-testing). Ask for a reload of the sheet and the browser tab first, then the `Check Scripts/css_probe.js` console snippet. On 2026-12-22 the D6 collapse rule failed on the Vehicles tab though the new CSS had been pasted: the probe showed the old per-tab rules still loaded, and a reload fixed it. A CSS delivery's sandbox test includes a `PROBE` block naming the rules it added and removed, so the check is ready to paste.
- **Ask for a screenshot before theorising about render order or layout.** On
  2026-08-18 an ordering question about the Money Ledger produced two
  speculative mechanisms (a `.toLowerCase()` mismatch in
  `getSectionIDsOrdered`, a possibly-wrong `change:_reporder:` event name)
  before anyone looked at the rendered table. The screenshot settled it in one
  round and both theories were wrong. A console log proves what the worker
  computed; only a screenshot proves what the player sees, and the two questions
  are routinely confused.
- **Never ask the player to untick a talent that a ticked higher-tier talent
  locks.** The lock is the sheet working as designed: a lower-tier talent that
  a ticked higher-tier talent depends on cannot be unticked from the UI, so a
  step that needs it is impossible rather than a test. Ruled 2026-12-08 after
  the request recurred ("Stop asking for that behavior"). A negative half that
  needs a state change must reach it another way: build the pre-migration
  character so the state already exists, or use a Clear button, or test the
  other direction (tick upward and confirm the sheet accepts it).
- **The Tracker lists only the talents the character owns.** Never predict a
  Scene or Session count from the career's data; count the talents the test
  character has ticked that carry that cadence. Pathfinder's test was written
  with 12 Scene talents where the correct figure for that character was 9.

- **A new repeating row fires no `change:` event, so a control that depends on rows existing may not appear on +Add.** The Lifestyle Feature and Amenity location boxes 1 to 6 appear only once the count of safehouses is refreshed: on any edit to a safehouse row (its Name, Zone, District, tier, size or split; every field since Todo 105, 2026-12-23), removing a safehouse, ticking a row's In box, or reopening the sheet. A test that needs box 1 says to add a safehouse and edit one of its fields (Kameron's D8 sandbox, 2026-12-22). The safehouse's own cost follows the same rule: Roll20 stores neither the Tier nor the Size default, so an untouched new row has no price until its first edit (Todo 111, 2026-12-23).

- **Name only catalog entries a player can pick.** A spell, talent or preset marked `retired: true` keeps its text in `translation.json` but is offered nowhere, so a step that names one cannot be done. Check the entry's DataMap row before naming it. GoA case (Todo 146, 2026-12-27): the Guide wording step named Dustwhirl, one of ten retired spells among the sixteen whose text changed; Dispel Magic was current.

## Roll template (chat card) changes
Headless Chrome cannot show what Roll20 does to a card, so the gate and `compare_roll_templates.js` are necessary but not enough. A delivery that touches roll template CSS or markup names this test:
1. Roll one card of each live kind in Roll20 chat: a skill check (`coc-1`), a weapon attack and a spell cast (the two attack cards), a Brief Catch (`coc-dice-roll`), and any vehicle, Minion defence, Body Hit Location or Bonus/Penalty card the change touched.
2. Open the browser Console (not the Inspector), paste `Check Scripts/roll_template_probe.js` and send the output. Pass means every card shows surface `#ffffff`, a white `tableBg`, a black `captionBg`, and `nowrap` on the attack cards; a card with an empty surface or a transparent table has lost its `--rt_` variables.
3. Look at the cards, on the dark chat, for contrast and weight.
4. For a change to column widths, paste `Check Scripts/roll_template_columns_probe.js` as well and send the output: every card must show the same `valueLeft`, `rowsDiffer` false and `clipped` empty. Roll the same cards at a narrow chat too (about 240 pixels).
Reference: the 2026-12-18 `coc-1` incident (see the `roll20-sheet-css` skill; cause: asterisks inside a CSS comment) passed every offline check and was found only in chat. `test_roll20_css_restrictions.js` holds the wiki's documented restrictions and R7 (no asterisk in a CSS comment).
