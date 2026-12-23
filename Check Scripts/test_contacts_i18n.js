#!/usr/bin/env node
/*
 * Ghost of Arcadia — the Contacts and Allies rows carry no hardcoded English (Todo 106, found with design reuse review D10, 2026-12-22).
 *
 * Covers the block from the two starting-contact rows (Background, Career) to the end of the repeating_contacts fieldset:
 *   C1  every <option> has a data-i18n key, the key is in translation.json, and the HTML fallback text equals the translation
 *   C2  every placeholder="" has a data-i18n-placeholder key, the key exists, and the fallback equals the translation
 *   C3  the repeating row holds the A and C type options and the Minor, Moderate and Major levels (the keys the fix added)
 *
 * Usage: node test_contacts_i18n.js ghost_of_arcadia.html
 */
const fs = require("fs"), nodePath = require("path");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const raw = fs.readFileSync(htmlPath, "utf8").replace(/\r/g, "");
const TRANS = JSON.parse(fs.readFileSync(nodePath.join(nodePath.dirname(htmlPath), "translation.json"), "utf8"));
const fails = [];

const start = raw.indexOf("<!-- Starting Contact: Background -->");
const fsAt = raw.indexOf('<fieldset class="repeating_contacts">');
const end = fsAt < 0 ? -1 : raw.indexOf("</fieldset>", fsAt);
if (start < 0 || fsAt < 0 || end < 0) { console.log("FAIL — the Contacts block was not found"); process.exit(1); }
const block = raw.slice(start, end);
const row = raw.slice(fsAt, end);

let options = 0, placeholders = 0;
for (const m of block.matchAll(/<option\b([^>]*)>([^<]*)<\/option>/g)) {
	options++;
	const value = (m[1].match(/value="([^"]*)"/) || [])[1];
	const key = (m[1].match(/data-i18n="([^"]+)"/) || [])[1];
	const text = m[2].trim();
	if (!key) { fails.push(`C1: the option ${JSON.stringify(value)} ("${text}") has no data-i18n key`); continue; }
	if (TRANS[key] === undefined) { fails.push(`C1: ${key} is not in translation.json`); continue; }
	if (TRANS[key] !== text) fails.push(`C1: ${key}: the HTML reads "${text}", the translation "${TRANS[key]}"`);
}
for (const m of block.matchAll(/<(input|textarea)\b([^>]*)>/g)) {
	const ph = (m[2].match(/\splaceholder="([^"]*)"/) || [])[1];
	if (ph === undefined) continue;
	placeholders++;
	const name = (m[2].match(/name="attr_([^"]+)"/) || [])[1] || "(unnamed)";
	const key = (m[2].match(/data-i18n-placeholder="([^"]+)"/) || [])[1];
	if (!key) { fails.push(`C2: ${name}: the placeholder "${ph}" has no data-i18n-placeholder key`); continue; }
	if (TRANS[key] === undefined) { fails.push(`C2: ${name}: ${key} is not in translation.json`); continue; }
	if (TRANS[key] !== ph) fails.push(`C2: ${name}: ${key}: the HTML reads "${ph}", the translation "${TRANS[key]}"`);
}
for (const v of ["ally", "contact", "ally_minor", "ally_moderate", "ally_major"]) {
	if (!new RegExp(`<option value="${v}"[^>]*data-i18n=`).test(row)) fails.push(`C3: the repeating row has no translated option "${v}"`);
}

if (fails.length) { console.log("FAIL (" + fails.length + ")\n  - " + fails.join("\n  - ")); process.exit(1); }
console.log(`PASS — the Contacts rows carry no hardcoded English (${options} options, ${placeholders} placeholders, every key in translation.json)`);
