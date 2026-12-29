#!/usr/bin/env node
/*
 * Ghost of Arcadia — every rarity select runs by rank (ruled by Kameron 2026-12-29, Todo 158).
 *
 * The gear rarity selects ran C, I, P, R (alphabetical by letter) while the cyberware rarity select ran by rank. Kameron
 * ruled rank for all: Common, Permit Required, Restricted, Illegal. Rarity is one of the lists on screen that is
 * deliberately not alphabetical (Claude.md, Alphabetical Ordering).
 *   R1  each select whose name holds "rarity" offers its non-empty options in rank order
 *   R2  every option of those selects carries a data-i18n key (the vehicle selects had none)
 *
 * Usage: node test_rarity_order.js ghost_of_arcadia.html
 */
const fs = require("fs");
const html = fs.readFileSync(process.argv[2] || "ghost_of_arcadia.html", "utf8").replace(/\r/g, "");
const markup = html.slice(0, html.indexOf('<script type="text/worker">')).replace(/<!--[\s\S]*?-->/g, "");
const RANK = { C: 0, common: 0, P: 1, permit: 1, R: 2, restricted: 2, I: 3, illegal: 3 };
const fails = [];
let n = 0;
for (const m of markup.matchAll(/<select\b[^>]*name="attr_([a-z0-9_]*rarity[a-z0-9_]*)"[^>]*>([\s\S]*?)<\/select>/g)) {
	n++;
	const opts = [...m[2].matchAll(/<option\b([^>]*)>/g)].map((o) => ({ val: (o[1].match(/value="([^"]*)"/) || [])[1], i18n: /data-i18n="/.test(o[1]) }));
	const vals = opts.map((o) => o.val).filter(Boolean);
	const ranks = vals.map((v) => RANK[v]);
	if (ranks.some((r) => r === undefined)) fails.push(`R1 ${m[1]} has an option that is not a rarity: ${vals.join(", ")}`);
	else if (ranks.some((r, i) => i && ranks[i - 1] > r)) fails.push(`R1 ${m[1]} is not in rank order: ${vals.join(", ")}`);
	if (opts.some((o) => !o.i18n)) fails.push(`R2 ${m[1]} has an option with no data-i18n key`);
}
if (n < 20) fails.push(`only ${n} rarity selects found`);
if (fails.length) { console.log(`FAIL test_rarity_order: ${fails.length} problem(s)`); fails.forEach((f) => console.log("  " + f)); process.exit(1); }
console.log(`PASS test_rarity_order: ${n} rarity selects run Common, Permit Required, Restricted, Illegal, with keyed options`);
