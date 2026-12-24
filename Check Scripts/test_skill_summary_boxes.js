#!/usr/bin/env node
/*
 * Ghost of Arcadia — the Skills tab summary boxes never end shorter than their text (Todo 116, 2026-12-23).
 *
 * Kameron's sandbox (item 65): a long Ancestry Traits Skill Summary ran out of its box and printed under the Perk Skill
 * Summary heading. The boxes were flex: 1 and flex: 3 (flex-basis 0) with min-height: 100px. An explicit min-height
 * replaces a flex item's content minimum, so whenever the column's height is not set by its content the boxes size from
 * 100px and the text overflows; a headless render with the column held to a fixed height reproduced it (box 100px,
 * text 250px). The fix keeps the growth ratio and the 100px floor but takes the basis from the content and forbids
 * shrinking: flex: 1 0 auto and flex: 3 0 auto.
 *
 * This test fails if either rule's flex has a basis other than auto, allows shrinking, or loses its growth ratio, or if
 * the 100px floor is gone.
 *
 * Usage: node test_skill_summary_boxes.js ghost_of_arcadia.html [ghost_of_arcadia.css]
 */
const fs = require("fs"), nodePath = require("path");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const cssPath = process.argv[3] || nodePath.join(nodePath.dirname(htmlPath), "ghost_of_arcadia.css");
const css = fs.readFileSync(cssPath, "utf8").replace(/\r/g, "").replace(/\/\*[\s\S]*?\*\//g, "");
const fails = [];
const rule = (selector) => {
	const i = css.indexOf(selector + " {");
	if (i < 0) return null;
	return css.slice(i, css.indexOf("}", i));
};
const box = rule(".ui-dialog .tab-content .charsheet .sheet-skill-summary");
const first = rule(".ui-dialog .tab-content .charsheet .sheet-skill-column .sheet-skill-summary:first-of-type");
if (!box) fails.push("the .sheet-skill-summary rule is missing");
if (!first) fails.push("the first-of-type summary rule is missing");
const flex = (r) => ((r || "").match(/\bflex:\s*([^;]+);/) || [])[1] || "";
if (box && flex(box).trim() !== "1 0 auto") fails.push(`.sheet-skill-summary has flex: ${flex(box)}; it needs 1 0 auto (grow 1, no shrink, basis from the content)`);
if (first && flex(first).trim() !== "3 0 auto") fails.push(`the first summary has flex: ${flex(first)}; it needs 3 0 auto`);
if (box && !/\bmin-height:\s*100px;/.test(box)) fails.push(".sheet-skill-summary lost its 100px minimum height");

if (fails.length) {
	console.log(`FAIL test_skill_summary_boxes: ${fails.length} problem(s)`);
	fails.forEach((f) => console.log("  " + f));
	process.exit(1);
}
console.log("PASS test_skill_summary_boxes: the summary boxes grow from their content and never shrink below it");
