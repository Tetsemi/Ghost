#!/usr/bin/env node
/*
 * Ghost of Arcadia — every @{attr} in a repeating row's roll button resolves (Kameron's sandbox, 2026-12-22).
 *
 * Roll20 resolves @{attr} in a repeating row's roll button against that row only when the row declares the attr as
 * an input, select or textarea; a <span name="attr_..."> display is not enough. Otherwise it looks for a character
 * attribute of that name, and the card prints "No attribute was found". The MedTech roll-nothing cards failed this
 * way when they began showing medtech_effect_mdr, which the preset row declared only as a span; the Pharma row
 * declares its card text as a hidden input, which is the pattern. This test fails on a reference that is neither an
 * input in its row nor a character-level input declared outside every repeating section.
 *
 * Usage: node test_roll_refs.js ghost_of_arcadia.html
 */
const fs = require("fs");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const raw = fs.readFileSync(htmlPath, "utf8");
const markup = raw.slice(0, raw.indexOf('<script type="text/worker">')).replace(/<!--[\s\S]*?-->/g, "");
const fails = [];

/* Split the markup into repeating fieldsets and the rest. Fieldsets do not nest in this sheet. */
const fieldsets = [...markup.matchAll(/<fieldset class="(repeating_[a-z0-9_-]+)">([\s\S]*?)<\/fieldset>/g)];
if (fieldsets.length < 50) fails.push(`only ${fieldsets.length} repeating sections found; the scan is broken`);
const outside = markup.replace(/<fieldset class="repeating_[a-z0-9_-]+">[\s\S]*?<\/fieldset>/g, "");
const inputsIn = (html) => new Set([...html.matchAll(/<(?:input|select|textarea)\b[^>]*\bname="attr_([^"]+)"/g)].map((m) => m[1].toLowerCase()));
const charLevel = inputsIn(outside);

let checked = 0;
for (const [, section, body] of fieldsets) {
	const rowInputs = inputsIn(body);
	const spans = new Set([...body.matchAll(/<span\b[^>]*\bname="attr_([^"]+)"/g)].map((m) => m[1].toLowerCase()));
	for (const btn of body.matchAll(/<button\b[^>]*type="roll"[^>]*>/g)) {
		const name = (btn[0].match(/name="([^"]+)"/) || [])[1] || "?";
		const value = (btn[0].match(/value="([^"]*)"/) || [])[1] || "";
		for (const [, ref] of value.matchAll(/@\{([^}|]+)\}/g)) {
			checked++;
			const r = ref.toLowerCase();
			if (rowInputs.has(r) || charLevel.has(r)) continue;
			fails.push(`${section} ${name}: @{${ref}} is ${spans.has(r) ? "only a span in its row (add a hidden input, as the Pharma row does)" : "declared neither in its row nor at character level"}`);
		}
	}
}

if (fails.length) { console.log("FAIL\n  " + [...new Set(fails)].join("\n  ")); process.exit(1); }
console.log(`PASS — all ${checked} attribute references in ${fieldsets.length} repeating sections' roll buttons resolve`);
