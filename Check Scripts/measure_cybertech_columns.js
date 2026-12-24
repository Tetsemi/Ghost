#!/usr/bin/env node
/* measure_cybertech_columns.js — do the Cybertech header cells line up with the cells under them?
 *
 * Renders the real Cybertech tab (markup, stylesheet and the English translations) in headless Chrome and checks two things: every fixed-width
 * column cell is as wide as its flex-basis, and each section's header row has the same cell widths as its first preset row (the mod sub-headers are
 * compared with their first mod row). A header label wider than its column makes the header cell wider than the cells under it and shifts every
 * column after it, which is what "Neuralware Slots" and bold "Capacity" did. Not in the gate: it needs puppeteer and Google Chrome.
 *
 * Usage: node measure_cybertech_columns.js ghost_of_arcadia.html   (css and translation.json are read from the same folder)
 *        Text the sheet does not size takes Roll20's 13px from roll20_base.js, not Chrome's 16px (Todo 118).
 *        NODE_PATH must resolve puppeteer; CHROME=/path/to/chrome overrides /usr/bin/google-chrome. Exit 1 on any mismatch.
 */
const fs = require("fs");
const puppeteer = require("puppeteer");
const { SHEET_BASE_CSS } = require("./roll20_base.js"); // Roll20's sheet text size, measured in the sandbox (Todo 118)
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const dir = htmlPath.replace(/[^\/\\]*$/, "");
const lines = fs.readFileSync(htmlPath, "utf8").split("\n");
const TR = JSON.parse(fs.readFileSync(dir + "translation.json", "utf8"));
const css = fs.readFileSync(dir + "ghost_of_arcadia.css", "utf8");
const a = lines.findIndex((l) => l.includes('sheet-tab-content sheet-cybertech"'));
let b = a + 1; while (!/<div class="sheet-tab-content /.test(lines[b])) b++;
const tab = lines.slice(a, b).join("\n");
(async () => {
	const br = await puppeteer.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome", args: ["--no-sandbox"] });
	const p = await br.newPage(); await p.setViewport({ width: 900, height: 900 });
	await p.setContent(`<style>${SHEET_BASE_CSS}</style><style>${css}</style><div class="ui-dialog"><div class="tab-content"><div class="charsheet" style="width:840px"><div class="sheet-bottom"><input type="hidden" class="sheet-tab-controller" name="attr_selected_tab" value="cybertech"/>${tab}</div></div></div></div>`);
	await p.evaluate((TR) => { document.querySelectorAll("[data-i18n]").forEach((e) => { const v = TR[e.getAttribute("data-i18n")]; if (v !== undefined) e.textContent = v; }); }, TR);
	const res = await p.evaluate(() => {
		const w = (el) => Math.round(el.getBoundingClientRect().width * 10) / 10;
		const out = { cells: [], rows: [] };
		document.querySelectorAll(".sheet-cybertech .flex-row > .flex-cell").forEach((c) => {
			const cs = getComputedStyle(c), r = c.getBoundingClientRect();
			/* the "Show Mod" checkbox rows are meant to shrink (flex: 0 1) */
			if (!r.width || c.closest(".ct-mod-checkbox-row") || !/px$/.test(cs.flexBasis) || cs.flexGrow !== "0") return;
			if (Math.abs(r.width - parseFloat(cs.flexBasis)) > 0.6) out.cells.push(`${c.className} (${c.textContent.trim().slice(0, 24)}): ${w(c)}px, basis ${cs.flexBasis}`);
		});
		document.querySelectorAll('[class^="sheet-cw-"][class$="-header"]').forEach((h) => {
			const isMod = /mod-header/.test(h.className);
			let row;
			if (isMod) { row = h.nextElementSibling; while (row && !row.classList.contains("cw-mod-row")) row = row.nextElementSibling; row = row && row.querySelector(".flex-row"); }
			else { const s = h.closest(".sheet-section"); row = s && s.querySelector(".cw-preset-row .flex-row"); }
			const hr = h.querySelector(".flex-row");
			if (!hr || !row) return;
			const hc = [...hr.children].map(w), rc = [...row.children].map(w);
			if (JSON.stringify(hc) !== JSON.stringify(rc)) out.rows.push(`${h.className.trim()}: header ${hc} / row ${rc}`);
		});
		return out;
	});
	await br.close();
	const all = res.cells.concat(res.rows);
	if (all.length) { console.log(`FAIL — ${all.length} misaligned:`); all.forEach((m) => console.log("   " + m)); process.exit(1); }
	console.log("PASS — every Cybertech header cell is as wide as the cells under it");
})();
