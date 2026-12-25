#!/usr/bin/env node
/* render_personal_only_mark.js — the Personal-only T box (Todo 130) as Chrome draws it. Not in the gate: it needs puppeteer (or puppeteer-core)
 * and Google Chrome; test_personal_only_mark.js is the gate test.
 *
 * Renders the whole sheet (markup and stylesheet, workers and roll templates stripped) in headless Chrome, flags Dodge as Personal-only and Archery
 * as a plain trained skill, and for several sheet themes and ancestries reads the computed style: the flagged box takes the ancestry's signature
 * colour as its accent-color and a 2px ring in the ancestry's dark text on a light theme or its light text on a dark one; with no ancestry the
 * theme's colours stand in; the plain box keeps the browser's accent and no ring. Roll20 itself must still confirm accent-color (sandbox).
 *
 * Usage: node render_personal_only_mark.js ghost_of_arcadia.html   (the css is read from the same folder; CHROME=/path overrides
 *        /usr/bin/google-chrome; NODE_PATH must resolve puppeteer or puppeteer-core). Exit 1 on any mismatch.
 */
const fs = require("fs");
let puppeteer; try { puppeteer = require("puppeteer"); } catch (e) { puppeteer = require("puppeteer-core"); }
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const D = htmlPath.replace(/[^\/\\]*$/, "");
const html = fs.readFileSync(htmlPath, "utf8").replace(/<script[\s\S]*?<\/script>/g, "").replace(/<rolltemplate[\s\S]*?<\/rolltemplate>/g, "");
const css = fs.readFileSync(D + "ghost_of_arcadia.css", "utf8");
const pal = (a, k) => (css.match(new RegExp(`--as_${a}_${k}:\\s*(#[0-9a-fA-F]{6})`)) || [])[1];
const hex2rgb = (h) => h ? `rgb(${parseInt(h.slice(1, 3), 16)}, ${parseInt(h.slice(3, 5), 16)}, ${parseInt(h.slice(5, 7), 16)})` : null;
const cases = [["light", "human", "dark"], ["dark", "lyranni", "light"], ["cyberpunk", "kitsu", "light"], ["veyra", "veyra", "light"], ["draevi", "draevi", "dark"], ["light", "", null]];
(async () => {
	const br = await puppeteer.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome", args: ["--no-sandbox"] });
	const p = await br.newPage(); await p.setViewport({ width: 900, height: 900 });
	await p.setContent(`<style>${css}</style><style>*{transition:none!important}</style><div class="ui-dialog"><div class="tab-content"><div class="charsheet" style="width:840px">${html}</div></div></div>`, { timeout: 120000 });
	let bad = 0;
	for (const [theme, anc, tone] of cases) {
		const r = await p.evaluate((theme, anc) => {
			const set = (n, v) => document.querySelectorAll(`[name="${n}"]`).forEach((e) => { if (e.type === "checkbox") e.checked = v === "1"; else { e.value = v; e.setAttribute("value", v); } });
			set("attr_theme", theme); set("attr_showracials", anc); set("attr_selected_tab", "skills");
			set("attr_dodge_personal_only", "1"); set("attr_dodge_mdr_checkbox", "1"); set("attr_archery_mdr_checkbox", "1"); set("attr_archery_personal_only", "0");
			const d = document.querySelector('.sheet-skills [name="attr_dodge_mdr_checkbox"]'), a = document.querySelector('.sheet-skills [name="attr_archery_mdr_checkbox"]');
			const cs = getComputedStyle(d), ca = getComputedStyle(a);
			return { accent: cs.accentColor, outline: cs.outlineColor + " " + cs.outlineStyle + " " + cs.outlineWidth, plainAccent: ca.accentColor, plainOutline: ca.outlineStyle, visible: d.getBoundingClientRect().width > 0 };
		}, theme, anc);
		const wantFill = anc ? hex2rgb(pal(anc, "dc_color")) : null, wantRing = anc ? hex2rgb(pal(anc, `txt_color_${tone}`)) : null;
		const ok = anc ? (r.accent === wantFill && r.outline.startsWith(wantRing) && / solid 2px$/.test(r.outline)) : (r.accent !== "auto" && /solid/.test(r.outline));
		const okPlain = r.plainAccent === "auto" && r.plainOutline !== "solid";
		if (!ok || !okPlain || !r.visible) bad++;
		console.log(`${ok && okPlain && r.visible ? "ok " : "BAD"} theme ${theme} ancestry ${anc || "(none)"}: ${JSON.stringify(r)} want fill ${wantFill} ring ${wantRing}`);
	}
	await br.close(); process.exit(bad ? 1 : 0);
})();
