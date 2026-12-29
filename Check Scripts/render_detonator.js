#!/usr/bin/env node
/* render_detonator.js — the charge row's Detonator group (Todo 8) as Chrome draws it. Not in the gate: it needs puppeteer (or
 * puppeteer-core) and Google Chrome; test_detonator.js is the gate test.
 *
 * Renders the sheet's markup and stylesheet (workers and roll templates stripped) in headless Chrome and, on the preset grenade row,
 * sets the flags the worker writes, then reads the computed style: the Detonator group shows only for a charge that needs a detonator;
 * the Effect cell's warning shows only while such a charge has none chosen; the Linked input shows only for a detonator that fires
 * several charges; and the group's row fits the panel without overflowing it.
 *
 * Usage: node render_detonator.js ghost_of_arcadia.html   (CHROME=/path overrides /usr/bin/google-chrome; NODE_PATH must resolve
 *        puppeteer or puppeteer-core). Exit 1 on any mismatch.
 */
const fs = require("fs");
let puppeteer; try { puppeteer = require("puppeteer"); } catch (e) { puppeteer = require("puppeteer-core"); }
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const D = htmlPath.replace(/[^\/\\]*$/, "");
const html = fs.readFileSync(htmlPath, "utf8").replace(/<script[\s\S]*?<\/script>/g, "").replace(/<rolltemplate[\s\S]*?<\/rolltemplate>/g, "");
const css = fs.readFileSync(D + "ghost_of_arcadia.css", "utf8");
const cases = [
	[{ needs: "0", det: "", multi: "0" }, { group: false, warn: false, linked: false }],
	[{ needs: "1", det: "", multi: "0" }, { group: true, warn: true, linked: false }],
	[{ needs: "1", det: "standard_wired_detonator", multi: "0" }, { group: true, warn: false, linked: false }],
	[{ needs: "1", det: "omnilink_detonator_chip", multi: "1" }, { group: true, warn: false, linked: true }],
];
(async () => {
	const br = await puppeteer.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome", args: ["--no-sandbox"] });
	const p = await br.newPage(); await p.setViewport({ width: 900, height: 900 });
	await p.setContent(`<style>${css}</style><style>*{transition:none!important} .ui-dialog .tab-content .charsheet{font-size:13px}</style><div class="ui-dialog"><div class="tab-content"><div class="charsheet" style="width:840px">${html}</div></div></div>`, { timeout: 120000 });
	let bad = 0;
	for (const [set, want] of cases) {
		const r = await p.evaluate((set) => {
			const root = document.querySelector(".repeating_grenadesmdr .sheet-grenadeblock-grid-row");
			const put = (n, v) => root.querySelectorAll(`input[type="hidden"][name="${n}"]`).forEach((e) => e.setAttribute("value", v));
			put("attr_show_grenade_advanced", "1"); put("attr_grenade_needs_detonator_mdr", set.needs); put("attr_grenade_detonator_mdr", set.det); put("attr_grenade_detonator_multi_mdr", set.multi);
			const vis = (el) => { for (let a = el; a && a !== root; a = a.parentElement) if (getComputedStyle(a).display === "none") return false; return true; };
			const row = root.querySelector(".sheet-grenade-detonator-row"), panel = root.querySelector(".sheet-grenadeblock-advanced");
			return { group: vis(root.querySelector(".sheet-grenade-detonator")), warn: vis(root.querySelector(".sheet-grenade-needs-det")), linked: vis(root.querySelector(".sheet-grenade-detonator-linked")),
				fits: !vis(row) || row.getBoundingClientRect().right <= panel.getBoundingClientRect().right + 1 };
		}, set);
		const ok = r.group === want.group && r.warn === want.warn && r.linked === want.linked && r.fits;
		if (!ok) bad++;
		console.log(`${ok ? "ok " : "BAD"} ${JSON.stringify(set)}: ${JSON.stringify(r)} want ${JSON.stringify(want)}`);
	}
	await br.close(); process.exit(bad ? 1 : 0);
})();
