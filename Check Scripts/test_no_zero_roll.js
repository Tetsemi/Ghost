#!/usr/bin/env node
/*
 * Ghost of Arcadia — a card that rolls nothing shows no Rolled row (Kameron's sandbox, 2026-12-22).
 *
 * The coc-dice-roll card hides its "Rolled:" row when the roll sends {{norolled=1}}; the talent and usage cards
 * already did. Twelve cards instead sent a constant {{diceroll=[[0]]}} and printed "Rolled: 0": the Pharma Use
 * button, the MedTech and Strain Compound buttons for items with nothing to roll, and three condition warnings
 * (Exhausted, Tired, Bloodied). This test fails if a roll button or a worker roll string sends a constant zero roll.
 *
 * Usage: node test_no_zero_roll.js ghost_of_arcadia.html
 */
const fs = require("fs");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const raw = fs.readFileSync(htmlPath, "utf8");
const fails = [];

/* 1. No constant zero roll anywhere: markup buttons, worker strings or roll templates. */
const zero = [...raw.matchAll(/\{\{diceroll=\[\[\s*0\s*\]\]\}\}/g)];
zero.forEach((m) => {
	const line = raw.slice(0, m.index).split("\n").length;
	const ctx = raw.slice(Math.max(0, m.index - 120), m.index).match(/name="(roll_[a-z_]+)"|tr\("([a-z_]+-u)"\)/g);
	fails.push(`line ${line}: a constant {{diceroll=[[0]]}}${ctx ? ` near ${ctx[ctx.length - 1]}` : ""}`);
});

/* 2. The cards that roll nothing send norolled, and coc-dice-roll still hides the Rolled row for it. */
for (const btn of ["roll_pharma_use", "roll_medtech_none_self", "roll_medtech_none_other", "roll_strain_none_self", "roll_strain_none_other"]) {
	const vals = [...raw.matchAll(new RegExp(`name="${btn}"[^>]*?value="([^"]*)"`, "g"))].map((m) => m[1]);
	if (!vals.length) continue;
	vals.forEach((v) => { if (!v.includes("{{norolled=1}}")) fails.push(`${btn} does not send norolled`); });
}
/* A card with no roll must still say something: the MedTech roll-nothing cards carry the item's effect text (Trauma
   Patch posted an empty card once its "Rolled: 0" row went, Kameron's sandbox 2026-12-22), as the Pharma Use card does. */
for (const btn of ["roll_medtech_none_self", "roll_medtech_none_other"]) {
	const vals = [...raw.matchAll(new RegExp(`name="${btn}"[^>]*?value="([^"]*)"`, "g"))].map((m) => m[1]);
	/* the preset row's Use is an action button since Todo 69 (2026-12-31), its no-roll card built by the worker (test_gear_use.js); the manual row keeps this one */
	if (vals.length !== 1) fails.push(`${btn}: expected the manual row's button, found ${vals.length}`);
	vals.forEach((v) => { if (!/\{\{result=@\{medtech_effect_mdr\}/.test(v)) fails.push(`${btn} does not show the item's effect text`); });
}
if (!/name="roll_pharma_use"[^>]*?value="[^"]*\{\{result=@\{pharma_effect_full_mdr\}\}\}/.test(raw)) fails.push("roll_pharma_use does not show the item's effect text");
const worker = raw.slice(raw.indexOf('<script type="text/worker">'));
for (const key of ["perk_roll_status_full-u"]) {
	const strs = [...worker.matchAll(/`&\{template:coc-dice-roll\}[^`]*`/g)].map((m) => m[0]).filter((x) => x.includes(key));
	if (!strs.length) fails.push(`no ${key} warning card found; the scan is broken`);
	strs.forEach((x) => { if (!x.includes("{{norolled=1}}")) fails.push(`a ${key} warning card does not send norolled`); });
}
const tpl = raw.match(/<rolltemplate class="sheet-rolltemplate-coc-dice-roll">([\s\S]*?)<\/rolltemplate>/)?.[1] || "";
if (!/\{\{\^norolled\}\}\s*<tr>\s*<td class="template_label" data-i18n="rolled">Rolled:<\/td>/.test(tpl)) fails.push("coc-dice-roll no longer hides its Rolled row for norolled");

if (fails.length) { console.log("FAIL\n  " + fails.join("\n  ")); process.exit(1); }
console.log("PASS — no card rolls a constant zero; cards that roll nothing send norolled");
