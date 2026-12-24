#!/usr/bin/env node
/* Cybertech header columns (2026-12-18). The Neuralware header showed "Neuralware Slots" (the totals label's key) in a 48px column, and the bold
 * "Capacity" header is 63px wide in a 60px column. A flex item cannot shrink below its content without min-width: 0, so the header cell grew
 * and pushed Rarity and Cost right of the cells under them. This pins the fix: a short Slots header key, min-width: 0 on every fixed Cybertech
 * column, and the smaller Capacity header. The general check (every header cell as wide as the cells under it) needs a browser, so it is
 * measure_cybertech_columns.js and is not in the gate.
 * Usage: node test_cybertech_columns.js ghost_of_arcadia.html [ghost_of_arcadia.css] */
const fs = require("fs");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const html = fs.readFileSync(htmlPath, "utf8");
const css = fs.readFileSync(htmlPath.replace(/[^\/\\]*$/, "ghost_of_arcadia.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const tr = JSON.parse(fs.readFileSync(htmlPath.replace(/[^\/\\]*$/, "translation.json"), "utf8"));
const say = console.log.bind(console);
const fails = [];

const hdr = html.match(/<div class="sheet-cw-neu-header">[\s\S]*?<\/div>\s*<\/div>/)[0];
const cell = hdr.match(/<div class="flex-cell cw-neu-slots"><span data-i18n="([^"]+)">/);
if (!cell || cell[1] !== "cw_neu_slots-u") fails.push(`the Neuralware header Slots cell uses ${cell && cell[1]}, not cw_neu_slots-u`);
if (tr["cw_neu_slots-u"] !== "Slots") fails.push(`cw_neu_slots-u is ${JSON.stringify(tr["cw_neu_slots-u"])}, not "Slots"`);
if (!/^Neuralware Slots$/.test(tr["ct_neuralware_slots_totals-u"] || "")) fails.push("ct_neuralware_slots_totals-u (the totals label) must stay as it was");

const fixed = ["cw-name", "cw-vitality", "cw-capacity", "cw-capacity-used", "cw-hp-bonus", "cw-limb-side", "cw-neu-slots", "cw-rarity", "cw-cost"];
const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ sel: m[1].split(",").map((s) => s.trim()), body: m[2] }));
for (const c of fixed) {
	const ok = rules.some((r) => r.sel.some((s) => s.endsWith(`.sheet-cybertech .${c}`)) && /(^|;)\s*min-width:\s*0\s*(;|$)/.test(r.body));
	if (!ok) fails.push(`.sheet-cybertech .${c} has no min-width: 0 rule`);
}
for (const s of ["opt", "aud", "limb"]) {
	const ok = rules.some((r) => r.sel.some((x) => x.endsWith(`.sheet-cw-${s}-header .cw-capacity`)) && /font-size:\s*90%/.test(r.body));
	if (!ok) fails.push(`the ${s} Capacity header has no 90% font rule`);
}
/* Extra-small header labels (2026-12-22): the small size sits on the header cells only. A column-wide font-size made the numbers under
   Capacity Used, HP Bonus, Slots and Cap. Req. extra small too. */
const smallHeaders = { "cw-capacity-used": ["opt", "aud", "limb"], "cw-hp-bonus": ["int"], "cw-neu-slots": ["neu"], "cw-capacity-req": ["mod"] };
for (const [c, heads] of Object.entries(smallHeaders)) {
	if (rules.some((r) => r.sel.some((s) => s.endsWith(`.sheet-cybertech .${c}`)) && /font-size/.test(r.body)))
		fails.push(`a column-wide .sheet-cybertech .${c} rule sets font-size, so its values shrink with the header`);
	for (const h of heads)
		if (!rules.some((r) => r.sel.some((x) => x.endsWith(`.sheet-cw-${h}-header .${c}`)) && /font-size:\s*x-small/.test(r.body)))
			fails.push(`the ${h} header's .${c} cell has no x-small font rule`);
}
if (fails.length) { say(`FAIL — ${fails.length}:`); fails.forEach((f) => say("   " + f)); process.exit(1); }
say("PASS — Slots header key, min-width: 0 on the fixed Cybertech columns, the smaller Capacity header, and extra-small labels on the header cells only");
