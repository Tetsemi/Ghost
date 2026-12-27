#!/usr/bin/env node
/* render_ancestry_paths.js — the Ancestry tab's Tier / Path view (Todo 101) as Chrome draws it. Not in the gate: it needs puppeteer (or
 * puppeteer-core) and Google Chrome; test_ancestry_paths.js is the gate test.
 *
 * Renders the real Ancestry tab (markup, stylesheet and the English translations) and, for each of the eight ancestries, reads what is drawn:
 *   R1  By Tier (the default): the four tier headings show, the path headings and tier pills do not.
 *   R2  Group by Path ticked: from top to bottom, each path heading then its four talents in tier order, as ancestryDataMap lists them;
 *       pills show; the tier headings and the Show prerequisites toolbars do not, even with a tier collapsed or its prerequisites shown.
 *   R3  A ticked path box hides that path's four rows and turns its control to +; the other paths keep their rows.
 *   R4  With no ancestry chosen the Group by Path toolbar is hidden.
 * Text the sheet does not size takes Roll20's 13px from roll20_base.js.
 *
 * Usage: node render_ancestry_paths.js ghost_of_arcadia.html   (css and translation.json are read from the same folder; CHROME=/path overrides
 *        /usr/bin/google-chrome; NODE_PATH must resolve puppeteer or puppeteer-core). Exit 1 on any mismatch.
 */
const fs = require("fs");
let puppeteer; try { puppeteer = require("puppeteer"); } catch (e) { puppeteer = require("puppeteer-core"); }
const { SHEET_BASE_CSS } = require("./roll20_base.js");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const dir = htmlPath.replace(/[^\/\\]*$/, "");
const raw = fs.readFileSync(htmlPath, "utf8");
const lines = raw.split("\n");
const TR = JSON.parse(fs.readFileSync(dir + "translation.json", "utf8"));
const css = fs.readFileSync(dir + "ghost_of_arcadia.css", "utf8");
const js = raw.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
Object.assign(globalThis, { on: () => {}, getAttrs: (k, c) => c({}), setAttrs: () => {}, getSectionIDs: (s, c) => c([]), generateRowID: () => "-n", removeRepeatingRow: () => {}, getTranslationByKey: (k) => k });
const A = new Function(js + "\nreturn ancestryDataMap;")();
const a = lines.findIndex((l) => l.includes('sheet-tab-content sheet-ancestry"'));
let b = a + 1; while (!/<div class="sheet-tab-content /.test(lines[b])) b++;
const tab = lines.slice(a, b).join("\n");
const RACES = ["alteri", "draevi", "feran", "human", "khadra", "kitsu", "lyranni", "veyra"];
(async () => {
	const br = await puppeteer.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome", args: ["--no-sandbox"] });
	const p = await br.newPage(); await p.setViewport({ width: 900, height: 900 });
	await p.setContent(`<style>${SHEET_BASE_CSS}</style><style>${css}</style><style>*{transition:none!important}</style><div class="ui-dialog"><div class="tab-content"><div class="charsheet" style="width:840px"><div class="sheet-bottom"><input type="hidden" class="sheet-tab-controller" name="attr_selected_tab" value="ancestry"/>${tab}</div></div></div></div>`);
	await p.evaluate((TR) => { document.querySelectorAll("[data-i18n]").forEach((e) => { const v = TR[e.getAttribute("data-i18n")]; if (v !== undefined) e.textContent = v; }); }, TR);
	const fails = [];
	const look = (race, state) => p.evaluate((race, state) => {
		const c = document.querySelector('.sheet-tab-content.sheet-ancestry > input[name="attr_showracials"]');
		c.value = race; c.setAttribute("value", race);
		document.querySelectorAll('.sheet-tab-content.sheet-ancestry input[type="checkbox"]').forEach((e) => { e.checked = false; });
		for (const n of state) document.querySelector(`input[name="${n}"]`).checked = true;
		const shown = (e) => e.getClientRects().length > 0 && getComputedStyle(e).display !== "none";
		const tb = document.querySelector(".sheet-ancestry-path-toolbar");
		if (!race) return { toolbar: shown(tb) };
		const blk = [...document.querySelectorAll(".sheet-ancestry-talents")].find(shown);
		const items = [...blk.querySelectorAll(".sheet-talent-row, .sheet-talent-path, .sheet-talent-tier > h4, .sheet-talent-tier .sheet-talent-toolbar")].filter(shown)
			.sort((x, y) => x.getBoundingClientRect().top - y.getBoundingClientRect().top);
		return {
			toolbar: shown(tb),
			seq: items.map((e) => e.classList.contains("sheet-talent-row") ? "row:" + e.querySelector(".sheet-talent-checkbox").name.replace(`attr_${race}_`, "")
				: e.classList.contains("sheet-talent-path") ? "path:" + getComputedStyle(e.querySelector(".sheet-top-collapse-hit"), "::after").content
				: e.classList.contains("sheet-talent-toolbar") ? "toolbar" : "tier"),
			pills: [...blk.querySelectorAll(".sheet-talent-tier-pill")].filter(shown).length
		};
	}, race, state);
	for (const race of RACES) {
		const paths = A[race].paths;
		const tierView = await look(race, []);
		if (!tierView.toolbar) fails.push(`R1 ${race}: the Group by Path toolbar is hidden`);
		if (tierView.seq.filter((x) => x === "tier").length !== 4 || tierView.seq.some((x) => x.startsWith("path:")) || tierView.pills)
			fails.push(`R1 ${race}: By Tier shows ${tierView.seq.filter((x) => x === "tier").length} tier headings, ${tierView.seq.filter((x) => x.startsWith("path:")).length} path headings, ${tierView.pills} pills`);
		const want = paths.flatMap((pa) => ['path:"–"'].concat(pa.talents.map((k) => "row:" + k)));
		const pv = await look(race, ["attr_ancestry_group_by_path", `attr_ancestry_${race}_tier2_collapse`, `attr_show_${race}_talent_prereqs_t3`]);
		if (JSON.stringify(pv.seq) !== JSON.stringify(want)) fails.push(`R2 ${race}: Path view draws ${pv.seq.join(" ")}`);
		if (pv.pills !== 20) fails.push(`R2 ${race}: ${pv.pills} tier pills shown, expected 20`);
		const pc = await look(race, ["attr_ancestry_group_by_path", `attr_ancestry_${race}_path2_collapse`]);
		const wantC = paths.flatMap((pa, i) => [i === 1 ? 'path:"+"' : 'path:"–"'].concat(i === 1 ? [] : pa.talents.map((k) => "row:" + k)));
		if (JSON.stringify(pc.seq) !== JSON.stringify(wantC)) fails.push(`R3 ${race}: with path 2 collapsed Path view draws ${pc.seq.join(" ")}`);
	}
	const none = await look("", []);
	if (none.toolbar) fails.push("R4 the Group by Path toolbar shows with no ancestry chosen");
	await br.close();
	if (fails.length) { console.log(`FAIL — ${fails.length}:`); fails.forEach((f) => console.log("   " + f)); process.exit(1); }
	console.log("PASS — By Tier, Group by Path and path collapse draw as ruled for all eight ancestries");
})();
