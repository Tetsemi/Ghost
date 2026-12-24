#!/usr/bin/env node
/* Career Preview: every career tab has the toggle in the position the CSS reaches it from, and the read-only rule is present.
 * Usage: node test_career_preview.js ghost_of_arcadia.html [ghost_of_arcadia.css] */
const fs = require("fs");
const p = process.argv[2] || "ghost_of_arcadia.html";
const html = fs.readFileSync(p, "utf8");
const css = fs.readFileSync(process.argv[3] || p.replace(/\.html$/, ".css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const fails = [];
const careers = [...html.matchAll(/name="attr_(\w+)_ready" class="sheet-career-ready-controller"/g)];
if (careers.length < 26) fails.push(`only ${careers.length} career tabs found`);
for (const m of careers) {
	const c = m[1], after = html.slice(m.index, m.index + 900);
	const t = after.indexOf(`name="attr_${c}_preview"`), o = after.indexOf('class="sheet-career-locked-overlay"');
	if (t < 0 || o < 0 || t > o) fails.push(`${c}: preview toggle is missing or not before the overlay`);
}
if (!/sheet-career-preview-toggle:checked ~ \.sheet-career-interactive-block \* \{\s*pointer-events: none !important;/.test(css)) fails.push("previewed careers are not made read-only");
if (!/sheet-career-preview-toggle:checked ~ \.sheet-career-locked-overlay \{\s*display: none;/.test(css)) fails.push("preview does not hide the overlay");
if (fails.length) { console.log(`FAIL — ${fails.length}:`); fails.forEach((f) => console.log("   " + f)); process.exit(1); }
console.log(`PASS — Preview wired on ${careers.length} career tabs, read-only rule present`);
