---
name: "roll20-i18n"
description: "Use when adding or changing any user-visible text on a Roll20 character sheet, or editing its translation.json, data-i18n attributes, or getTranslationByKey calls."
---

# Roll20 sheet i18n

- Add the key to `translation.json` before writing the markup or worker code that uses it. A missing key shows as the raw key.
- Every `data-i18n` needs a matching key, including `<option>`s in preset selects.
- Every `<option>` and every placeholder carries a key: `data-i18n` on the option, `data-i18n-placeholder` beside `placeholder=`. A bare `placeholder=` and the options of a locked or disabled select are hardcoded English too. Keep the English in the markup as the fallback, equal to the translation, so a check can compare them.
- Before adding a key, search the translation file for one already written for that surface and never used (GoA Todo 106: `contact_badge-u` had waited nine months for the Contacts row's C).
- Workers resolve display text with `getTranslationByKey`, typically through a `tr` helper. Make sure `tr` is in scope in every function that calls it; a ReferenceError kills the whole handler.
- Never concatenate English into output. DataMaps hold keys (`burning-u`), and the worker resolves them before display.
- Check that a string was written for the surface it will appear on before reusing its key.
- Keep keys unique, and alphabetical if the project sorts them. Insert in position.
- Edit `translation.json` as raw text. Deserializing values and re-serializing by hand corrupts escapes such as `\n`.
- Keep the project's existing line endings.