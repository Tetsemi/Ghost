#!/usr/bin/env node
/* measure_tooltip_bubbles.js — every help bubble on the sheet shows its whole text (Todo 191, 2027-01-01).
 *
 * Not part of the gate: it needs puppeteer and Chrome. Renders the whole sheet in headless Chrome with every tab shown, fills the
 * text of every .sheet-tooltip-bubble with a long sentence, shows every bubble, and reports each one whose text is cut (white-space
 * nowrap, an ellipsis, or content wider than the span) or that leaves the 840px sheet. Why: the Cybertech Effect and Prerequisites
 * bubbles showed one cut line in Roll20, because a rule meant for the detail row's cells also matched the bubble's span, and the gate,
 * which reads markup and CSS text, could not see it (Kameron, 2027-01-01).
 *
 * Usage: NODE_PATH=<puppeteer> node "Check Scripts/measure_tooltip_bubbles.js" [ghost_of_arcadia.html] [--chrome /usr/bin/google-chrome]
 * Exit 1 when a bubble is cut; the list names each by its attr and the nearest classed ancestor.
 */
const fs = require("fs");
const nodePath = require("path");
const puppeteer = require("puppeteer");
const args = process.argv.slice(2);
const htmlPath = args.find((a) => !a.startsWith("--") && args[args.indexOf(a) - 1] !== "--chrome") || "ghost_of_arcadia.html";
const chrome = args.includes("--chrome") ? args[args.indexOf("--chrome") + 1] : "/usr/bin/google-chrome";
const dir = nodePath.dirname(htmlPath);
const html = fs.readFileSync(htmlPath, "utf8");
const css = fs.readFileSync(nodePath.join(dir, "ghost_of_arcadia.css"), "utf8");
const { SHEET_BASE_CSS } = require(nodePath.join(__dirname, "roll20_base.js"));
const body = html.slice(0, html.indexOf("<script")).replace(/<fieldset class="(repeating_[a-z0-9]+)">([\s\S]*?)<\/fieldset>/g, '<div class="repcontainer" data-groupname="$1"><div class="repitem">$2</div></div>');
const LONG = "This is a long help text written to check that the bubble wraps it onto several lines and shows every word of it, rather than cutting it off after one line with an ellipsis, as a clipped preview would.";

(async () => {
	const browser = await puppeteer.launch({ executablePath: chrome, args: [ "--no-sandbox" ] });
	const page = await browser.newPage();
	await page.setViewport({ width: 900, height: 900 });
	await page.setContent(`<style>${SHEET_BASE_CSS}</style><style>${css}</style><style>*{transition:none!important}</style><div class="ui-dialog"><div class="tab-content"><div class="charsheet"><div class="sheet-theme-dark" style="width:840px">${body}</div></div></div></div>`);
	const bad = await page.evaluate((LONG) => {
		document.querySelectorAll(".sheet-tab-content, [class*='sheet-section']").forEach((e) => { e.style.display = "block"; });
		const sheet = document.querySelector(".sheet-theme-dark").getBoundingClientRect();
		const out = [];
		document.querySelectorAll(".sheet-tooltip-bubble").forEach((b) => {
			b.querySelectorAll("span[name]").forEach((s) => { s.textContent = LONG; });
			b.style.visibility = "visible"; b.style.opacity = "1";
			let p = b.parentElement;
			while (p && !(p.offsetParent !== null && p.getBoundingClientRect().width > 0)) p = p.parentElement;
			if (!p || b.getBoundingClientRect().width === 0) return;	// hidden by its own rule set (a collapsed row): nothing to measure
			const spans = [ ...b.querySelectorAll("span[name], span[data-i18n]") ];	// printed text is measured as it stands
			if (!spans.length) return;
			const where = (() => { let e = b.parentElement; while (e && !/(^| )(sheet-|cw-|flex-cell)/.test(e.className || "")) e = e.parentElement; return e ? e.className : ""; })();
			const cut = spans.find((s) => { const cs = getComputedStyle(s); return cs.whiteSpace === "nowrap" || cs.textOverflow === "ellipsis" || s.scrollWidth > s.clientWidth + 1; });
			const r = b.getBoundingClientRect();
			if (cut) out.push(`cut    ${cut.getAttribute("name") || cut.getAttribute("data-i18n")}  (${where})`);
			else if (r.right > sheet.right + 1 || r.left < sheet.left - 1) out.push(`off    ${spans[0].getAttribute("name") || spans[0].getAttribute("data-i18n")}  (${where}) spans ${Math.round(r.left - sheet.left)} to ${Math.round(r.right - sheet.left)}`);
		});
		return out;
	}, LONG);
	await browser.close();
	const seen = [ ...new Set(bad) ];
	if (seen.length) { console.log(`FAIL - ${seen.length} bubble(s):`); seen.forEach((l) => console.log(`   ${l}`)); process.exit(1); }
	console.log("PASS — every help bubble shows its whole text and stays on the sheet");
})();
