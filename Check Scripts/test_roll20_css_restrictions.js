#!/usr/bin/env node
/* Roll20 restrictions that remove roll template styling (found on the Roll20 wiki, Building Character Sheets/Roll Templates, Restrictions, page of 2026-04-05;
 * added 2026-12-18 after a chat card lost its variables in a way no browser test showed). Documented there:
 *   R1 two asterisks in a row in the sheet CSS remove the roll template styling
 *   R2 @charset in the CSS breaks parsing
 *   R3 overscroll-behavior removes all roll template formatting
 *   R4 .webp images are not supported in roll templates
 *   R5 single quotes around attributes in a <rolltemplate> make Roll20 ignore the template
 *   R6 a character with a high unicode number (above U+00FF), even as a CSS entity, removes the roll template styling.
 * R6 is enforced in two parts. The stylesheet outside comments holds a known set of such characters (the sheet's own icons and dashes in content: strings,
 * 2026-12-18) and they have not broken the cards, so the count may not grow; and no card rule (a selector with rolltemplate) may hold one or a CSS entity.
 * Characters in comments are only counted and reported. If the cards ever lose their styling all at once, convert these first.
 * R7 was found by experiment on 2026-12-18 (not on the wiki): an asterisk inside a CSS comment makes Roll20 drop the selector that follows the comment.
 *   Sandbox experiment, same variable block behind four comments: the original four-line comment (two asterisks, one in each of two parentheses) lost the variables of its
 *   first selector; the same text without the asterisks kept them; the same text without the word :root still lost them; a one-line comment kept them. Length was not
 *   the cause (the four-line comment without asterisks worked) and neither was :root.
 *   R7 no asterisk anywhere inside a comment in the stylesheet.
 * Usage: node test_roll20_css_restrictions.js ghost_of_arcadia.html [ghost_of_arcadia.css] */
const fs = require("fs");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const cssPath = process.argv[3] || htmlPath.replace(/[^\/\\]*$/, "ghost_of_arcadia.css");
const html = fs.readFileSync(htmlPath, "utf8").replace(/\r/g, "");
const css = fs.readFileSync(cssPath, "utf8").replace(/\r/g, "");
const KNOWN_HIGH_OUTSIDE_COMMENTS = 12;
const fails = [];
const blank = (s) => s.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "));
const bare = blank(css);
const lineOf = (text, i) => text.slice(0, i).split("\n").length;
for (const m of css.matchAll(/\*\*/g)) fails.push(`R1 two asterisks in a row at line ${lineOf(css, m.index)}`);
if (/@charset/i.test(css)) fails.push("R2 @charset is in the stylesheet");
if (/overscroll-behavior/i.test(css)) fails.push("R3 overscroll-behavior is in the stylesheet");
if (/\.webp\b/i.test(css)) fails.push("R4 a .webp reference is in the stylesheet");
for (const m of html.matchAll(/<rolltemplate\b[\s\S]*?<\/rolltemplate>/g)) {
	const body = m[0].replace(/<!--[\s\S]*?-->/g, "").replace(/\{\{[\s\S]*?\}\}/g, "");
	if (/<[a-z][^>]*\s[\w:-]+='/i.test(body)) fails.push(`R5 single-quoted attribute in the template starting at line ${lineOf(html, m.index)}`);
	if (/\.webp\b/i.test(body)) fails.push(`R4 a .webp image in the template starting at line ${lineOf(html, m.index)}`);
}
for (const m of css.matchAll(/\/\*([\s\S]*?)\*\//g)) if (m[1].includes("*")) fails.push(`R7 an asterisk inside the comment at line ${lineOf(css, m.index)}: ${m[1].trim().slice(0, 60).replace(/\n/g, " ")}`);
const highOut = [...bare.matchAll(/[^\u0000-\u00ff]/g)];
if (highOut.length > KNOWN_HIGH_OUTSIDE_COMMENTS) fails.push(`R6 ${highOut.length} characters above U+00FF outside comments (known: ${KNOWN_HIGH_OUTSIDE_COMMENTS}); the last is at line ${lineOf(bare, highOut[highOut.length - 1].index)}`);
for (const m of bare.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
	if (!/rolltemplate/.test(m[1])) continue;
	if (/[^\u0000-\u00ff]|\\[0-9a-fA-F]{2,6}/.test(m[1] + m[2])) fails.push(`R6 a roll template rule holds a high unicode character or CSS entity: ${m[1].trim().split("\n")[0].slice(0, 70)}`);
}
const highIn = (css.match(/[^\u0000-\u00ff]/g) || []).length - highOut.length;
if (fails.length) { console.log(`FAIL — ${fails.length}:`); fails.forEach((f) => console.log("   " + f)); process.exit(1); }
console.log(`PASS — Roll20 CSS restrictions (${highOut.length} high unicode characters outside comments, ${highIn} inside comments, none in a card rule)`);
