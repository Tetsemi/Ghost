#!/usr/bin/env node
/*
 * Ghost of Arcadia — every roll button has a plain roll_ name, unique in its scope (Todo 115, 2026-12-23).
 *
 * The Button page of the Roll20 wiki: a roll button's name must start with roll_, it is what the roll is called by
 * from chat and the macro quickbar, and each should be unique; in a repeating row Roll20 adds the row prefix, and
 * when two share a name the last one in the HTML is the one called. The static Unarmed row on the Combat tab named
 * its Val button "@{weapon-name}" from May 2025 to December 2026. Roll20 expands a roll button's name when it binds
 * the sheet's events, "weapon-name" is no attribute, and the expansion threw (expandReferencesInRoll: "i is null")
 * every time the sheet re-rendered, which Kameron's sandbox showed beside the Throw and Unarmed Val rolls.
 *
 * This test fails on a roll button whose name does not start with roll_, holds anything but letters, digits,
 * underscores and hyphens (an @{} reference among them; the dice buttons roll_1D3 to roll_1D20 keep their capitals,
 * since players' macros call them by name), or repeats another roll button's name in the same
 * scope: one repeating fieldset, or the markup outside every fieldset.
 *
 * Usage: node test_roll_button_names.js ghost_of_arcadia.html
 */
const fs = require("fs");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const raw = fs.readFileSync(htmlPath, "utf8");
const markup = raw.slice(0, raw.indexOf('<script type="text/worker">')).replace(/<!--[\s\S]*?-->/g, "");
const fails = [];

const fieldsetRe = /<fieldset class="(repeating_[a-z0-9_-]+)">([\s\S]*?)<\/fieldset>/g;
const scopes = [...markup.matchAll(fieldsetRe)].map((m) => [m[1], m[2]]);
if (scopes.length < 50) fails.push(`only ${scopes.length} repeating sections found; the scan is broken`);
scopes.push(["outside the repeating sections", markup.replace(fieldsetRe, "")]);

let checked = 0;
for (const [scope, body] of scopes) {
	const seen = new Set();
	for (const btn of body.matchAll(/<button\b[^>]*\btype="roll"[^>]*>/g)) {
		checked++;
		const name = (btn[0].match(/\bname="([^"]*)"/) || [])[1];
		if (name === undefined) { fails.push(`${scope}: a roll button has no name`); continue; }
		if (!/^roll_[A-Za-z0-9_-]+$/.test(name)) fails.push(`${scope}: roll button name "${name}" is not roll_ followed by letters, digits, _ or -`);
		if (seen.has(name)) fails.push(`${scope}: roll button name "${name}" is used twice`);
		seen.add(name);
	}
}
if (checked < 150) fails.push(`only ${checked} roll buttons found; the scan is broken`);

if (fails.length) {
	console.log(`FAIL test_roll_button_names: ${fails.length} problem(s)`);
	fails.forEach((f) => console.log("  " + f));
	process.exit(1);
}
console.log(`PASS test_roll_button_names: ${checked} roll buttons in ${scopes.length} scopes have plain, unique roll_ names`);
