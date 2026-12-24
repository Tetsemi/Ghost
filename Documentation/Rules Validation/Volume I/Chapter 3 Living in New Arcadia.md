# Volume I, Chapter 3: Living in New Arcadia — sheet validation

**Source:** *Ghost of Arcadia Core Rules, Volume I: Characters and City*, First Edition, Word-compatible export received 2026-12-21. Chapter 3, printed pages 42–54 by the book's contents page.  
**Compared against:** `Tetsemi/Ghost`, branch `Claude`, commit `dc8b78c` (2026-12-19).  
**Sheet areas:** `omniDevicesDataMap`, item rarity.

Statuses: **Matches** — book and sheet agree. **Differs** — both have it and disagree. **Missing** — the book has it and the sheet has nothing. **Conflicts** — the book disagrees with an earlier ruling or deliberate sheet behaviour. **Confirm** — not settled by reading the code; check in the sandbox or ask. **GM-side** — table procedure the sheet does not need to model.

Nothing in this document has been changed on the sheet.

## Summary

Chapter 3 is daily life: the Omni, the ArcNet, transit (NATS), work, food (GUNK), housing by band, fashion, entertainment, and law. It was deferred in the earlier review as world-building; nothing in the First Edition text changes that. The few mechanical hooks are listed below; the items themselves are priced in Volume II.

## Rules that bear on sheet code

| # | Rule (book) | Sheet today | Status |
|---|---|---|---|
| L1 | An **Omni** is identity, payment, communicator and permit registry; Ghosts carry clean and secondary Omnis. | `omniDevicesDataMap` (OmniLite, OmniCore, OmniStratus, OmniPhantom, OmniAscend). | Volume II replaced these with Burner / Standard / Rugged / Secure / Ghost Omnis (Volume II Chapter 11). |
| L2 | **Omni flags**: a minor flag adds checks and delays; a major flag can suspend services and revoke permits. | None. | GM-side. A flag field on the Omni row is optional. |
| L3 | Permits govern weapons, vehicles, restricted cyberware, licensed magic and regulated services; violations are administrative and can add Omni flags. | Item rarity is stored (`common` / `permit` / `restricted` / `illegal`). | Consistent. No permit tracking. |
| L4 | Council Data Mandate 12.4 (seven-year record retention), NATS, GUNK, Veilene. | None. | Setting only. |

## Questions for the author or Kameron

1. Track Omni flags on the sheet, or leave them to the Guide?

## Validation checklist

- [ ] Omni devices match Volume II Chapter 11.
