#!/usr/bin/env node
/* measure_effect_summaries.js — every Gear Effect cell's summary fits its cell (Todo 193, 2027-01-01).
 *
 * Not part of the gate: it needs puppeteer and Chrome. For each of the 15 Gear sections whose rows show an Effect cell, renders one
 * repeating row per DataMap entry in headless Chrome at Roll20's base text size, writes the entry's summary (effect_short_key) into the
 * cell, and reports each one wider than the cell, where the ellipsis would hide it. test_ui_standards.js (E) holds the data and the
 * markup in the gate; this is the check by eye it cannot make.
 *
 * Usage: NODE_PATH=<puppeteer> node "Check Scripts/measure_effect_summaries.js" [ghost_of_arcadia.html] [--chrome /usr/bin/google-chrome]
 * Exit 1 when a summary does not fit.
 */
const fs = require("fs");
const nodePath = require("path");
const puppeteer = require("puppeteer");
const args = process.argv.slice(2);
const ci = args.indexOf("--chrome");
const chrome = ci >= 0 ? args[ci + 1] : "/usr/bin/google-chrome";
const htmlPath = args.find((a, i) => !a.startsWith("--") && (ci < 0 || i !== ci + 1)) || "ghost_of_arcadia.html";
const dir = nodePath.dirname(htmlPath);
const html = fs.readFileSync(htmlPath, "utf8");
const css = fs.readFileSync(nodePath.join(dir, "ghost_of_arcadia.css"), "utf8");
const TR = JSON.parse(fs.readFileSync(nodePath.join(dir, "translation.json"), "utf8"));
const { SHEET_BASE_CSS } = require(nodePath.join(__dirname, "roll20_base.js"));
const SECTIONS = [ "arcanesupply", "bots", "bypass", "clothing", "comms", "disguise", "drones", "entertainment", "medtech", "omnidevice", "pharma", "strain", "surveillance", "survival", "utility" ];

const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
Object.assign(globalThis, { on() {}, getAttrs: (k, cb) => cb({}), setAttrs: () => {}, getSectionIDs: (s, cb) => cb([]), getTranslationByKey: (k) => TR[k] });
const log = console.log; console.log = () => {};
const W = new Function(worker + "\nreturn { gearPresetSections };")();
console.log = log;

let body = "";
const cases = [];
for (const s of SECTIONS) {
	const g = W.gearPresetSections[s];
	const open = `<fieldset class="${g.repeating}">`;
	const a = html.indexOf(open), b = html.indexOf("</fieldset>", a);
	const row = html.slice(a + open.length, b);
	for (const [k, e] of Object.entries(g.map)) {
		cases.push([ s, k, TR[e.effect_short_key] || "" ]);
		body += `<div class="repcontainer" data-groupname="${g.repeating}"><div class="repitem">${row}</div></div>`;
	}
}

(async () => {
	const browser = await puppeteer.launch({ executablePath: chrome, args: [ "--no-sandbox" ] });
	const page = await browser.newPage();
	await page.setViewport({ width: 900, height: 800 });
	await page.setContent(`<style>${SHEET_BASE_CSS}</style><style>${css}</style><style>*{transition:none!important}</style><div class="ui-dialog"><div class="tab-content"><div class="charsheet"><div class="sheet-theme-dark"><div class="sheet-gear" style="width:840px">${body}</div></div></div></div></div>`);
	const res = await page.evaluate((cases) => [ ...document.querySelectorAll(".repcontainer") ].map((c, i) => {
		const [ s, k, txt ] = cases[i];
		const span = c.querySelector('[name$="_effect_preview"], [name$="_effect_preview_mdr"]');
		if (!span) return [ s, k, "no summary span" ];
		span.textContent = txt;
		/* the preview and, in some sections, its span clip: the text fits only when neither is wider inside than out */
		const cell = span.closest('[class*="effect-preview"]') || span.parentElement;
		const over = [ cell, span ].map((e) => e.scrollWidth - e.clientWidth);
		const worst = over[0] >= over[1] ? cell : span;
		return [ s, k, worst.scrollWidth, worst.clientWidth, txt ];
	}), cases);
	await browser.close();
	const bad = res.filter((r) => typeof r[2] !== "number" || !r[4] || r[3] === 0 || r[2] > r[3] + 1);
	if (bad.length) {
		console.log(`FAIL — ${bad.length} of ${res.length} summaries do not fit their cell:`);
		bad.forEach((r) => console.log(`   ${r[0]} ${r[1]}: ${typeof r[2] === "number" ? `${r[2]}px in ${r[3]}px "${r[4]}"` : r[2]}`));
		process.exit(1);
	}
	console.log(`PASS — all ${res.length} Gear Effect summaries fit their cells`);
})();
