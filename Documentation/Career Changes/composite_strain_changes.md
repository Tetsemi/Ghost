# Composite Strain, first batch (2026-12-09)

The rules author's answer 1 (2026-12-09) fixed the amounts of the 20 career talents whose Strain the file writes as prose. Fifteen fit the sheet's existing `strain` field, because Strain is one pool: an "additional" cost is charged by the talent's own tracker box and sums with the base action or spell it adds to, and the tracker already charges a whole number or a dice string. No schema, worker or CSS change was needed.

## Stored in the first batch (15)

| Career | Talent | File text | Stored |
|---|---|---|---|
| Codeweaver | Arc-Thread Override | 2 Strain plus the spell's normal cost | `2` (the spell charges its own cost) |
| Codeweaver | Cascade Override | 2 additional Strain | `2` |
| Codeweaver | Command Injection | 2 additional Strain | `2` |
| Dreamshaper | Layered Deception | 1 additional Strain | `1` |
| Dreamshaper | Perfect Mask | 2 additional Strain | `2` |
| Dreamshaper | Persistent Construct | 2 additional Strain | `2` |
| Gravesinger | Corpse Channel | 2 additional Strain | `2` |
| Gravesinger | Deep Siphon | 2 additional Strain | `2` |
| Gravesinger | Lingering Weakness | 1 additional Strain | `1` |
| Investigator | Preemptive Positioning | 2 additional Strain | `2` (it had 2 before the migration blanked it) |
| Investigator | Ready Before It Breaks | 1 additional Strain | `1` (it had 1 before the migration blanked it) |
| Mindbender | Linked Suggestion | 2 additional Strain | `2` |
| Soul Forger | Linked Restoration | +2 Strain | `2` (beside Resonant Patch's own 2, 4 total) |
| Spirit Warden | Shared Resolve | 1d4 additional Strain | `1d4` (only the paid upgrade of Hold Your Ground; the passive range increase is free) |
| Stormweaver | Unbound Power | 1d6 additional Strain | `1d6` (the ban on reductions or waivers is text only) |

The eight careers carry `source: { version: "3.261209", date: "2026-12-09" }`. The edit is to nested talents, so the parent career's stamp carries it, and it comes from a direct author ruling, so the stamp takes the ruling date with the major version unchanged.

## Built the same day with counter fields (3)

The first batch held these three for a storage design; the author's answers (2026-12-09) settled it, and they use the Tracker counter, whose tick charges once and whose further steps charge once each. Three optional fields were added to a counted talent (`Claude/career_usage_tracking_spec.md`):

- **Warded Advance** (Sigilbound): `strain: "1"`, counter, `usage_max: 5`, `usage_pool: 2`. The player raises the counter to spend 1 to 5 Strain; a step or typed number past 5 is refused with the count restored and no charge. A second "Pool" number sits after the counter, gains 2 per paid use (additive) and is lowered by the player by hand; it cannot be raised past what the sheet granted since the tick. The Ward Pool's absorption, ally sharing and expiry are not tracked.
- **Hijack Protocol** (Combat Engineer): `strain: "1"`, counter, `usage_first_free: true`. The tick (first round) posts the zero-cost line; each step up (an extension) charges 1.
- **Tendon Drive** (Bioforged): `strain: "2"`; it was already a counter, so a drag attempt charges 2 each time.

The Sigilbound, Combat Engineer and Bioforged stamps become 3.261209 / 2026-12-09 (eleven careers in all). `apply_counter_pool.py` applies the data, the three Tracker rows and the stamps; the worker change that reads the fields is a plain diff. `test_counter_pool.js` guards it, negative-tested with twelve mutants (`mut_counter_pool.py`).

## Held (2)

- **Bonded Construct** and **Workshop Wisp** (Soul Forger): the cost is credits during Downtime, not Strain. **Ruled 2026-12-09: no Money Ledger hook**, because the material may cost differently for each character. They stay blank permanently and are table-adjudicated.

## How it was applied

`gen_career_trees.py` gained a `COMPOSITE_RULED` table, so the generator's mapping and `test_career_trees.py` agree with the sheet (the five held ones stay `None` and flagged). `Apply Scripts/apply_composite_strain.py` is pin-checked and CRLF-safe: it sets the 15 `strain: ""` lines and the eight stamps, asserts every match count and that each target is currently blank, and changes exactly 23 lines. `Check Scripts/test_composite_strain.js` drives the real tracker deduction and asserts the five held talents blank. `test_career_reconcile.js` had six per-career assertions that encoded the old state (the 3.261101 stamp for Soul Forger, Investigator and Spirit Warden, and the blank composite Strain on Linked Restoration, the two Investigator talents and Shared Resolve); they now assert the new state.

## Behaviour to know

- An activation is blocked at 0 Strain. A player whose spell drains the pool cannot then tick the add-on talent, so the add-on should be ticked first.
- Existing characters are not affected retroactively: Strain is charged only when the box is ticked.
- Not mechanised: Unbound Power's rule that forbids reductions or waivers.
