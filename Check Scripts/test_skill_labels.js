#!/usr/bin/env node
/*
 * Ghost of Arcadia — skill labels follow the First Edition's skill names (Todo 65, labels part, 2026-12-23).
 *
 * Volume I, Chapter 7 names six Skills differently from the sheet's old labels. Only the translation values changed; the
 * keys, attrs and skillDataMap entries did not (the Legacy Internal Names rule in Claude.md).
 *   L1  each label key reads the book's name, and its -r-txt roll label is the same name plus " Roll"
 *   L2  every data-i18n element for those keys carries the same text as its fallback in the HTML
 *   L3  Arcanotech keeps the sheet's spelling (ruled 2026-12-21); test_terminology.js holds the rest of that rule
 *
 * Usage: node test_skill_labels.js ghost_of_arcadia.html
 */
const fs = require("fs"), nodePath = require("path");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const html = fs.readFileSync(htmlPath, "utf8").replace(/\r/g, "");
const TR = JSON.parse(fs.readFileSync(nodePath.join(nodePath.dirname(htmlPath), "translation.json"), "utf8"));
const BOOK = {
	drive_auto:        "Drive (Ground Vehicles)",
	pilot_aircraft:    "Pilot (Aircraft)",
	pilot_mech_walker: "Pilot (Mech/Walker)",
	pilot_watercraft:  "Pilot (Water Vehicles)",
	throw:             "Throw",
	unarmed:           "Unarmed",
};
const fails = [];
let fallbacks = 0;
for (const [key, name] of Object.entries(BOOK)) {
	if (TR[`${key}-u`] !== name) fails.push(`L1: ${key}-u reads ${JSON.stringify(TR[`${key}-u`])}, want ${JSON.stringify(name)}`);
	if (TR[`${key}-r-txt`] !== `${name} Roll`) fails.push(`L1: ${key}-r-txt reads ${JSON.stringify(TR[`${key}-r-txt`])}, want ${JSON.stringify(name + " Roll")}`);
	for (const m of html.matchAll(new RegExp(`data-i18n="${key}-u"[^>]*>([^<]+)<`, "g"))) {
		fallbacks++;
		if (m[1].trim() !== name) fails.push(`L2: a ${key}-u element's fallback reads ${JSON.stringify(m[1].trim())}, want ${JSON.stringify(name)}`);
	}
}
if (TR["arcanotech-u"] !== "Arcanotech") fails.push(`L3: arcanotech-u reads ${JSON.stringify(TR["arcanotech-u"])}, want "Arcanotech"`);
if (fallbacks < 30) fails.push(`L2: found ${fallbacks} fallbacks for the six keys, expected at least 30; the pattern no longer matches the markup`);

if (fails.length) { console.log("FAIL (" + fails.length + ")\n  - " + fails.join("\n  - ")); process.exit(1); }
console.log(`PASS — six skill labels read the First Edition's names, with their roll labels and ${fallbacks} HTML fallbacks`);
