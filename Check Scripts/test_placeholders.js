#!/usr/bin/env node
/*
 * Ghost of Arcadia — one style for an empty dropdown's placeholder (design reuse review D10, ruled by Kameron 2026-12-22).
 *
 * The placeholder is the first option of a select when it holds nothing ("" or "0"). Ruled style: "— Select <thing> —",
 * with the short "— <thing> —" where a dropdown is too narrow for it (zones, districts, spell schools, the Training Facility
 * group, MedTech and Strain, the Ledger XP option, Spells Type and School, the Background lock, the Contacts level), and a
 * bare "—" in the 40px cyberlimb Side. "── Label ──" stays the separator style inside a list (sheet-lessons.md), and the old
 * "--- select item ---", "-- X --" and bare "Skill" forms are gone.
 *
 *   S1  every placeholder reads "— <words> —" or "—"
 *   S2  every placeholder has a data-i18n key, and its fallback text in the HTML equals the translation
 *
 * Usage: node test_placeholders.js ghost_of_arcadia.html
 */
const fs = require("fs"), nodePath = require("path");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const raw = fs.readFileSync(htmlPath, "utf8").replace(/\r/g, "");
const TRANS = JSON.parse(fs.readFileSync(nodePath.join(nodePath.dirname(htmlPath), "translation.json"), "utf8"));
const html = raw.replace(/<script type="text\/worker">[\s\S]*?<\/script>/, "").replace(/<rolltemplate[\s\S]*?<\/rolltemplate>/g, "");
const fails = [];
const STYLE = /^— \S(.*\S)? —$|^—$/;
let n = 0;
for (const m of html.matchAll(/<select([^>]*)>\s*<option value="(|0)"([^>]*)>([^<]*)<\/option>/g)) {
	n++;
	const name = (m[1].match(/name="attr_([^"]+)"/) || [])[1] || "(unnamed)";
	const key = (m[3].match(/data-i18n="([^"]+)"/) || [])[1];
	const fallback = m[4].trim();
	if (!key) { fails.push(`S2: ${name}: the placeholder "${fallback}" has no data-i18n key`); continue; }
	const text = TRANS[key];
	if (text === undefined) { fails.push(`S2: ${name}: ${key} is not in translation.json`); continue; }
	if (!STYLE.test(text)) fails.push(`S1: ${name}: ${key} reads "${text}", not "— Select <thing> —", "— <thing> —" or "—"`);
	if (fallback !== text) fails.push(`S2: ${name}: the HTML says "${fallback}" but ${key} is "${text}"`);
}
if (n < 200) fails.push(`only ${n} placeholders found; the pattern no longer matches the markup`);
if (fails.length) { fails.forEach((f) => console.log("FAIL - " + f)); process.exit(1); }
console.log(`PASS - ${n} dropdown placeholders in the em-dash style, each with a key and matching fallback text`);
