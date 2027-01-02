#!/usr/bin/env node
/* test_roll_template_columns.js — the label and value columns of the chat cards are one fixed split (Todo 36, ruled 2026-12-19).
 * Roll20 chat cards were sized by their content, so the dice and the Result cell started at a different place on every card. The fix is a fixed table layout and
 * a label column of 45 percent on every card that has one. Static check of the stylesheet and markup; measure_card_columns.js measures the rendered result in
 * headless Chrome, and roll_template_columns_probe.js measures it in Roll20 chat.
 *   K1 each of the seven cards with a label column has a table rule with table-layout: fixed and width: 100%
 *   K2 each of those cards has a td.sheet-template_label rule with width: 45%
 *   K3 no card rule has a selector line that is missing its comma (the next selector would turn it into a descendant selector that matches nothing; the Strain
 *      card's centred values were lost that way until 2026-12-19)
 *   K4 the Remaining Strain label of the spell attack card may wrap (it carries template_label_wrap), because attack labels otherwise never wrap
 *   K5 each of those cards bolds its td.sheet-template_value, so a text row reads "Label: text" in the same weight on every card (Kameron, 2026-12-29,
 *      Todo 171: the first Resisted by row was bold on the attack card and plain on the Strain card)
 *   K6 every class a card's <td> cells use has a rule for that card, so no row prints unstyled (Todo 184, 2027-01-01: the Crippled row used
 *      template_value_bold, which only coc-1 styles, and printed plain on the attack cards)
 * Usage: node test_roll_template_columns.js ghost_of_arcadia.html [ghost_of_arcadia.css] */
const fs = require("fs");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const cssPath = process.argv[3] || htmlPath.replace(/[^\/\\]*$/, "ghost_of_arcadia.css");
const html = fs.readFileSync(htmlPath, "utf8").replace(/\r/g, "");
const css = fs.readFileSync(cssPath, "utf8").replace(/\r/g, "").replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "));
const CARDS = ["coc-1", "coc-vehicleattack", "coc-attack-1-impale", "coc-attack-1-noimpale", "coc-dice-roll", "coc-bp-dice-roll", "coc-miniondef"];
const fails = [];
const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ sel: m[1].split(",").map((s) => s.trim()).filter(Boolean), body: m[2], text: m[1] }));
const find = (sel) => rules.filter((r) => r.sel.includes(sel));
for (const c of CARDS) {
	const t = find(`.sheet-rolltemplate-${c} table`);
	if (!t.some((r) => /table-layout:\s*fixed/.test(r.body) && /(^|[;\s])width:\s*100%/.test(r.body))) fails.push(`K1 ${c}: no table rule with table-layout: fixed and width: 100%`);
	const l = find(`.sheet-rolltemplate-${c} td.sheet-template_label`);
	if (!l.some((r) => /(^|[;\s])width:\s*45%/.test(r.body))) fails.push(`K2 ${c}: no td.sheet-template_label rule with width: 45%`);
	/* the last weight any rule listing the value cell gives it wins, as they are of equal specificity */
	const w = find(`.sheet-rolltemplate-${c} td.sheet-template_value`).map((r) => (r.body.match(/font-weight\s*:\s*([^;]+)/) || [])[1]).filter(Boolean).map((x) => x.trim());
	if (w[w.length - 1] !== "bold") fails.push(`K5 ${c}: td.sheet-template_value is not bold (${w.length ? w.join(", ") : "no weight set"})`);
}
for (const r of rules) {
	const lines = r.text.split("\n").map((s) => s.trim()).filter(Boolean);
	for (let i = 0; i < lines.length - 1; i++) {
		if (/rolltemplate/.test(lines[i]) && /^\.sheet-rolltemplate/.test(lines[i + 1]) && !/,$/.test(lines[i])) fails.push(`K3 selector line without a comma before ${lines[i + 1]}: ${lines[i]}`);
	}
}
const t = html.match(/<rolltemplate class="sheet-rolltemplate-coc-attack-1-noimpale">[\s\S]*?<\/rolltemplate>/);
const rs = t && t[0].match(/<td class="([^"]*)" data-i18n="remaining_strain-u">/);
if (!rs || !/\btemplate_label_wrap\b/.test(rs[1])) fails.push("K4 the Remaining Strain label of coc-attack-1-noimpale does not carry template_label_wrap");
for (const m of html.matchAll(/<rolltemplate class="sheet-rolltemplate-([a-z0-9-]+)">([\s\S]*?)<\/rolltemplate>/g)) {
	const [ , c, body ] = m;
	const used = new Set([ ...body.matchAll(/<td[^>]*\sclass="([^"]+)"/g) ].flatMap((x) => x[1].split(/\s+/)));
	for (const cl of used) {
		const re = new RegExp(`^\\.sheet-rolltemplate-${c}\\b[^,]*\\.sheet-${cl.replace(/[-]/g, "\\-")}(?![\\w-])`);
		if (!rules.some((r) => r.sel.some((x) => re.test(x)))) fails.push(`K6 ${c}: no rule styles its td class ${cl}`);
	}
}
if (fails.length) { console.log("FAIL\n" + fails.join("\n")); process.exit(1); }
console.log("PASS: " + CARDS.length + " cards have table-layout fixed and a 45 percent label column; no selector line is missing its comma; the Remaining Strain label can wrap; every card's values are bold; every td class a card uses is styled for it");
