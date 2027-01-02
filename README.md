# Ghost of Arcadia — Roll20 Character Sheet

A fully custom Roll20 character sheet for **Ghost of Arcadia**, a cyberpunk/fantasy tabletop RPG set in the neon-lit sprawl of **New Arcadia**. Built on the Call of Cthulhu percentile (d100) architecture and heavily extended for the GoA ruleset: ancestries, cyberware, magic schools, lifestyle districts, vehicles, and more.

> **Requires Roll20 Pro** — the API scripts depend on Roll20's server-side sandbox.

---

## Repository Structure

### Sheet Files

| File | Purpose |
|---|---|
| `ghost_of_arcadia.html` | The entire sheet: HTML layout, all embedded sheet worker JavaScript, all DataMaps, and roll templates. This is the file you paste into Roll20's HTML editor. |
| `ghost_of_arcadia.css` | All styling — four themes (Dark, Light, Cyberpunk, Ancestry), CSS variables, section layouts, collapsible panels, tooltip system, and roll toggle patterns. Paste into Roll20's CSS editor. |
| `translation.json` | All i18n strings used by `data-i18n` attributes throughout the sheet. Strictly alphabetical by key. Paste into Roll20's Translation editor. |

### Roll20 API Scripts

These are **server-side only** — upload each one individually via the Roll20 API Script editor (Pro required). They cannot be imported into the sheet HTML.

| File | Command | Purpose |
|---|---|---|
| `bonuspenalty.js` | `!seed-bonus` | Seeds a `bonuspenalty` token action on every character. Rolls `1d10−1` using the CoC bonus/penalty dice template. Auto-seeds new characters on creation. |
| `dexInitiative.js` | *(triggered by player)* | DEX-based initiative for PCs. Reads the character's `dex` and `dice_modifier_checkbox` attributes, rolls d100, determines tier (Critical / Extreme / Hard / Normal / Fail / Fumble), and adds the character to the Roll20 turn order. |
| `dexInitiativeNPC.js` | `!initdexnpc <Name> <DEX> [modifier]` | Same DEX initiative logic for NPCs. DEX and optional modifier are passed as arguments rather than read from a character sheet. |
| `migrationReport.js` | `!migrationreport [Name] [--all] [--handout]` | GM only, read only. Lists for each character which migrations and older-rule paths it still depends on (missing new-character stamps, values a one-time migration has not converted, values a retired-value map still translates) and the sheet build it was last opened at, with a count per item, so you can tell when one can be deleted (see `Documentation/Migrations.md`). Reads one character at a time, so a large campaign does not trip Roll20's infinite-loop watchdog. |
| `moveNPC.js` | `!movenpc <Name> <MoveStat> [modifier]` | Chase/movement initiative for NPCs. Rolls `1d10`, adds MoveStat and optional modifier, outputs a roll template, and adds the NPC to the turn order. |
| `spellPreview.js` | `!spellpreview [Name] [--all] [--handout]` | GM only, read only. Shows what the Guide to the Arcane update would do to each character's spells (retired and replaced spells with XP refunds, re-priced spells, Arcane Capacity before and after). Reads one character at a time, so a large campaign does not trip Roll20's infinite-loop watchdog. |

---

## Sheet Tabs

The sheet is organised into the following tabs:

| Tab | Contents |
|---|---|
| **Skills** | All percentile skills, grouped by category. Includes ancestry-specific etiquette skills. On a new character before the Character Creation Lock, the Step 7 pools' Remaining figures show above the skill columns. A skill trained by neither the Background nor the Career (an ancestry pick, the Mundane bonus, a hand tick) has its T box in the character's ancestry colours, since only Personal points can go on it. A new character with the Linguist Perk gets a Language (Linguist) row at 75%. |
| **Combat** | Weapons, armor, grenades, explosives, and detonators. Smartlink/SATA conditional hit bonus. Setup and bracing buttons for the heavy weapons that need them. |
| **Cybertech** | Cosmeticware, neuralware, cyber optics, cyber audio, internal cyberware, and cyberlimbs with mod slots. An implant whose prerequisite is not installed shows what is missing in red. Each item and mod shows one Effect line, its Stat Bonus or summary, with the full rules on hover. |
| **Gear** | Gear by category: clothing, omni-devices, security and infiltration, communications and surveillance, professional tools, arcane supplies, MedTech, strain compounds, pharmaceuticals, utility gear, survival gear, drones, bots, and entertainment. Preset items show their price. Neural Imprint chips (SkillChips, the Combat Sim Chip and the Lang-Chips) have a Use button: an active chip adds its bonus to the chosen Skill on the Skills tab, never above 60%, within the limits of the Skill Rig (which needs a Neural Link and a Chip Socket) and the Chip Socket. |
| **Spells** | 281 spell entries across 10 magic schools with damage, damage type, and soak ignore fields. |
| **Vehicles** | Vehicle gear and mounted weapons with preset system; Condition, current Speed and penalty dice from HP; Ram, Crash and System Damage cards; Monthly Upkeep, added to the Lifestyle Monthly Budget. |
| **Lifestyle** | Primary residence, safehouses, features, and amenities. Tier, zone and district cascading selects (each list offers only what the chosen Tier allows), split-rent system, the District Quick Reference's district rents (set by Tier, or by a Standing in Spirebelt Commons and The Stacks), DT modifier summary with the Lawless outsider line, and a Home District that the Navigate and Streetwise roll cards name. |
| **Ancestry** | Eight ancestries (Alteri, Draevi, Feran, Human, Khadra, Kitsu, Lyranni, Veyra) with traits and tiered talents. Group by Path regroups the talents into their five paths, each talent marked with its tier; each tier or path heading collapses. |
| **Careers** | Career selection and career talent trees. |
| **Perks & Flaws** | Flaws above Perks on one tab, with roll support. |
| **Backstory** | Free-text biographical fields. |
| **Tracker** | Condition and resource tracker with strain deduction: the Stim Tracker (Healing Saturation and Strain Doses, filled by the Med-Tech and Strain Compound Use buttons), Death Save and Rest, one row per Major Wound with its Severity, recovery tracks and any Crippled condition (Volume II §18.7 and §18.8), whose penalty dice show as a Crippled row on the card of every roll it affects, and the Usage Tracker; each section collapses. |
| **Ledger** | Credits and financial tracking, the XP Point Tracker (opening with the 30 Foundational XP on a new character), the Character Creation Lock (which waits on a new character until every Step 7 skill point pool and the Foundational XP are spent), the Skill Point Tracker with the Career and Background, Personal and XP pools, and the Mundane bonus trained Skill. |
| **NPCs** | Separate NPC/Minion sheet section with condition penalty cap and impale roll support. |
| **Choice Summary** | Auto-generated summary of Perks, Flaws, ancestry traits and talents and career talents, grouped by Type (the default, with a rules drawer per group) or, with Group by Type unticked, by Source. |

---

## Core Game Mechanic

Ghost of Arcadia uses a **percentile (d100)** skill system derived from Call of Cthulhu.

| Result | Condition |
|---|---|
| **Critical** | Roll of 01 (always) |
| **Extreme** | Roll ≤ skill ÷ 5 |
| **Hard** | Roll ≤ skill ÷ 2 |
| **Success** | Roll ≤ skill value |
| **Fail** | Roll > skill value |
| **Fumble** | Roll of 100 (skill ≥ 50) or 96–100 (skill < 50), judged on the skill's own value before modifiers |

**Bonus/Penalty Dice:** Roll 2d10 for the tens digit, keep the most (bonus) or least (penalty) favorable result.

**Modifiers:** the ±10 / ±20 modifier is held to ±20; Majorly Wounded, Bloodied (HP below half) and Tired (Strain below half) each add −10 on top; the total is never worse than −30.

**Key Attributes:** STR, DEX, INT, CON, APP, POW, SIZ, EDU — range 15–90.

**Derived Stats:** HP = `⌈(CON + SIZ) / 5⌉` plus bonuses · Luck is rolled by the player and entered; the Session Luck button in the Dice Rolls box (unlocked by Clear Session, once per session) rolls Volume I's optional Session Luck Recovery, and a Skill check's natural 01 card reminds the player of the optional Fortune Favors the Bold +5 · MOV (Speed Rating) = `⌊(DEX + Athletics − conditions) / 10⌋`, held to 0–14, where Bloodied, Tired and Majorly Wounded take 10 each

---

## DataMaps

All game data lives in **DataMaps** — JavaScript objects declared at the top of the sheet worker block in `ghost_of_arcadia.html`. They are the single source of truth; nothing is hard-coded in HTML or sheet worker logic.

<details>
<summary>Full DataMap list (43 maps)</summary>

`ammoDataMap` · `ancestryDataMap` · `ancestryTalentDataMap` · `arcaneSuppliesDataMap` · `armorDataMap` · `backgroundDataMap` · `botsDataMap` · `bypassToolsDataMap` · `careerDataMap` · `clothingDataMap` · `commsDataMap` · `conditionsDataMap` · `cosmeticwareDataMap` · `cyberAudioDataMap` · `cyberAudioModDataMap` · `cyberOpticsDataMap` · `cyberOpticsModDataMap` · `cyberPrereqDataMap` · `cyberlimbDataMap` · `cyberlimbModDataMap` · `detonatorDataMap` · `disguiseGearDataMap` · `districtDataMap` · `dronesDataMap` · `entertainmentDataMap` · `explosivesDataMap` · `flawDataMap` · `internalCyberDataMap` · `lifestyleFeatureDataMap` · `lifestyleTierDataMap` · `medtechDataMap` · `neuralwareDataMap` · `omniDevicesDataMap` · `omnidecksDataMap` · `perkDataMap` · `pharmaceuticalsDataMap` · `professionalToolsDataMap` · `skillDataMap` · `strainCompoundsDataMap` · `surveillanceDataMap` · `survivalGearDataMap` · `utilityGearDataMap` · `vehicleConditionDataMap` · `vehicleImpactDataMap` · `vehicleModsDataMap` · `vehicleWeaponsDataMap` · `vehiclesDataMap` · `weaponDataMap` · `weaponFeedDataMap` · `weaponModDataMap` · `weaponSetupDataMap`

</details>

Every DataMap entry includes a `source: {}` object recording the rulebook document, version, date, and section it was drawn from.

---

## Themes

Four visual themes are selectable from the sheet header:

- **Dark** — default dark UI
- **Light** — light UI
- **Cyberpunk** — high-contrast neon aesthetic (default on new sheets)
- **Ancestry** — dynamically changes color palette based on the character's selected ancestry

---

## Development Notes

- **Indentation:** tabs only throughout HTML, CSS, JS, and JSON.
- **Ordering:** all DataMap entries, CSS variables, translation keys, and `<option>` lists are alphabetical.
- **i18n:** every user-visible string goes through `data-i18n` in HTML or `tr()` in sheet workers — no hard-coded display text.
- **Sheet width:** fixed at 840px.
- **Architecture notes**, failure modes, and corrected patterns are maintained in `Claude.md` at the repository root.
