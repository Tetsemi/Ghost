#!/usr/bin/env node
/* render_detonator.js — the charge row's Detonator group (Todo 8) as Chrome draws it. Not in the gate: it needs puppeteer (or
 * puppeteer-core) and Google Chrome; test_detonator.js is the gate test.
 *
 * Renders the sheet's markup and stylesheet (workers and roll templates stripped) in headless Chrome and, on the preset grenade row,
 * sets the flags the worker writes, then reads the computed style: the Detonator group shows only for a charge that needs a detonator;
 * the Effect cell's warning shows only while such a charge has none chosen; the Linked input shows only for a detonator that fires
 * several charges; and the group's row fits the panel without overflowing it. For a charge placed by hand (Todo 167), on the preset
 * and the manual row: the Val cell shows the placement check in place of the attack while a detonator is needed; a preset row with
 * Delivery Placed shows only the Placed button, a manual row Throw, M-32 and Placed; the manual row's three on one line; and an empty Condition group is hidden.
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
const G = "repeating_grenadesmdr", GM = "repeating_grenademanual";
const cases = [
	[{ sec: G, needs: "0", det: "", multi: "0", del: "throw", cond: "No save required" }, { group: false, warn: false, linked: false, attack: true, place: false, throw: true, m32: true, placed: false, cond: true }],
	[{ sec: G, needs: "1", det: "", multi: "0", del: "placed", cond: "" }, { group: true, warn: true, linked: false, attack: false, place: true, throw: false, m32: false, placed: true, cond: false }],
	[{ sec: G, needs: "1", det: "standard_wired_detonator", multi: "0", del: "placed", cond: "" }, { group: true, warn: false, linked: false, attack: false, place: true, throw: false, m32: false, placed: true, cond: false }],
	[{ sec: G, needs: "1", det: "omnilink_detonator_chip", multi: "1", del: "placed", cond: "" }, { group: true, warn: false, linked: true, attack: false, place: true, throw: false, m32: false, placed: true, cond: false }],
	[{ sec: G, needs: "0", det: "", multi: "0", del: "placed", cond: "Roll CON" }, { group: false, warn: false, linked: false, attack: true, place: false, throw: false, m32: false, placed: true, cond: true }],
	[{ sec: GM, needs: "0", det: "", multi: "0", del: "throw", cond: "No save required" }, { group: false, linked: false, attack: true, place: false, throw: true, m32: true, placed: true, cond: true , row3: true }],
	[{ sec: GM, needs: "1", det: "", multi: "0", del: "placed", cond: "No save required" }, { group: true, linked: false, attack: false, place: true, throw: true, m32: true, placed: true, cond: true , row3: true }],
	[{ sec: GM, needs: "1", det: "omnilink_detonator_chip", multi: "1", del: "placed", cond: "" }, { group: true, linked: true, attack: false, place: true, throw: true, m32: true, placed: true, cond: false , row3: true }],
];
(async () => {
	const br = await puppeteer.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome", args: ["--no-sandbox"] });
	const p = await br.newPage(); await p.setViewport({ width: 900, height: 900 });
	await p.setContent(`<style>${css}</style><style>*{transition:none!important} .ui-dialog .tab-content .charsheet{font-size:13px}</style><div class="ui-dialog"><div class="tab-content"><div class="charsheet" style="width:840px">${html}</div></div></div>`, { timeout: 120000 });
	let bad = 0;
	for (const [set, want] of cases) {
		const r = await p.evaluate((set) => {
			const root = document.querySelector(`.${set.sec} .sheet-grenadeblock-grid-row`);
			const put = (n, v) => root.querySelectorAll(`input[type="hidden"][name="${n}"]`).forEach((e) => e.setAttribute("value", v));
			put("attr_show_grenade_advanced", "1"); put("attr_grenade_needs_detonator_mdr", set.needs); put("attr_grenade_detonator_mdr", set.det); put("attr_grenade_detonator_multi_mdr", set.multi); put("attr_grenade_delivery_mdr", set.del);
			root.querySelectorAll('span[name="attr_grenade_condition_display_mdr"]').forEach((e) => { e.textContent = set.cond; });
			const vis = (el) => { if (!el) return null; for (let a = el; a && a !== root; a = a.parentElement) if (getComputedStyle(a).display === "none") return false; return true; };
			const row = root.querySelector(".sheet-grenade-detonator-row"), panel = root.querySelector(".sheet-grenadeblock-advanced");
			return { group: vis(root.querySelector(".sheet-grenade-detonator")), warn: vis(root.querySelector(".sheet-grenade-needs-det")), linked: vis(root.querySelector(".sheet-grenade-detonator-linked")),
				attack: vis(root.querySelector(".sheet-roll-grenade-attack")), place: vis(root.querySelector(".sheet-roll-grenade-place")),
				throw: vis(root.querySelector(".delivery-throw")), m32: vis(root.querySelector(".delivery-m32")), placed: vis(root.querySelector(".delivery-placed")),
				cond: vis(root.querySelector('span[name="attr_grenade_condition_display_mdr"]')),
				row3: Math.abs(root.querySelector(".delivery-throw").getBoundingClientRect().top - root.querySelector(".delivery-placed").getBoundingClientRect().top) < 1,
				fits: !vis(row) || row.getBoundingClientRect().right <= panel.getBoundingClientRect().right + 1 };
		}, set);
		const ok = Object.keys(want).every((k) => r[k] === want[k]) && r.fits;
		if (!ok) bad++;
		console.log(`${ok ? "ok " : "BAD"} ${JSON.stringify(set)}: ${JSON.stringify(r)} want ${JSON.stringify(want)}`);
	}
	await br.close(); process.exit(bad ? 1 : 0);
})();
