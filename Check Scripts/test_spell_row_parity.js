#!/usr/bin/env node
/* The preset and custom spell rows show the same fields: same labels, in the same order.
 * Usage: node test_spell_row_parity.js ghost_of_arcadia.html */
const html = require("fs").readFileSync(process.argv[2] || "ghost_of_arcadia.html", "utf8");
const labels = (name) => {
	const a = html.indexOf(`<fieldset class="${name}">`), body = html.slice(a, html.indexOf("</fieldset>", a));
	return [...body.matchAll(/<label data-i18n="([^"]+)"/g)].map((m) => m[1]);
};
const p = labels("repeating_spellpreset"), c = labels("repeating_spellsmdr"), fails = [];
for (let i = 0; i < Math.max(p.length, c.length); i++) if (p[i] !== c[i]) fails.push(`field ${i + 1}: preset has ${p[i] || "nothing"}, custom has ${c[i] || "nothing"}`);
if (p.length < 15) fails.push(`only ${p.length} labels found on the preset row`);
if (fails.length) { console.log(`FAIL — ${fails.length}:`); fails.forEach((f) => console.log("   " + f)); process.exit(1); }
console.log(`PASS — ${p.length} spell row fields match`);
