#!/usr/bin/env node
/* Gear tab Price column (Todo 17, ruled 2026-12-18). Every one of the 15 Gear tab sections has a Price column after Qty: a header cell, a read-only
 * price in each preset and static row (written from the DataMap's cost by gearPriceText in the section's apply functions), and a typed number in each
 * manual row. The column is 64px, taken from Effect, or from Item in MedTech and Strain Compounds, so each section's columns still total 813px.
 * Display only: the price is not connected to the Money Ledger (Todo 33). Executes the apply functions; the layout checks read the markup and CSS.
 * Usage: node test_gear_prices.js ghost_of_arcadia.html [ghost_of_arcadia.css] */
const fs = require("fs");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const cssPath = process.argv[3] || htmlPath.replace(/[^\/\\]*$/, "ghost_of_arcadia.css");
const html = fs.readFileSync(htmlPath, "utf8");
const css = fs.readFileSync(cssPath, "utf8");
const tr = JSON.parse(fs.readFileSync(htmlPath.replace(/[^\/\\]*$/, "translation.json"), "utf8"));
const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const say = console.log.bind(console); console.log = () => {};
const fails = [];
const eq = (g, w, what) => { if (JSON.stringify(g) !== JSON.stringify(w)) fails.push(`${what}: got ${JSON.stringify(g)} want ${JSON.stringify(w)}`); };

/* section -> [DataMap, has static rows, attr suffix on preset rows] */
const SECTIONS = {
	arcanesupply: ["arcaneSuppliesDataMap", true, ""], bots: ["botsDataMap", true, ""], bypass: ["bypassToolsDataMap", true, ""], clothing: ["clothingDataMap", true, ""],
	comms: ["commsDataMap", true, ""], disguise: ["disguiseGearDataMap", true, ""], drones: ["dronesDataMap", true, ""], entertainment: ["entertainmentDataMap", true, ""],
	medtech: ["medtechDataMap", false, "_mdr"], omnidevice: ["omniDevicesDataMap", true, ""], pharma: ["pharmaceuticalsDataMap", false, "_mdr"],
	strain: ["strainCompoundsDataMap", false, "_mdr"], surveillance: ["surveillanceDataMap", true, ""], survival: ["survivalGearDataMap", true, ""], utility: ["utilityGearDataMap", true, ""],
};
const cap = (s) => s[0].toUpperCase() + s.slice(1);

/* ── Markup: a price cell after every Qty cell, of the right kind ── */
const gear = html.slice(html.indexOf('sheet-tab-content sheet-gear"'));
const gearEnd = gear.search(/<!-- -+ [A-Z][^>]* -+ -->\s*<div class="sheet-tab-content/);
const G = gear.slice(0, gearEnd);
const lines = G.split("\n");
for (const [sec, [, hasStatic, suffix]] of Object.entries(SECTIONS)) {
	const qty = []; lines.forEach((l, i) => { if (new RegExp(`class="flex-cell ${sec}-qty"`).test(l)) qty.push(i); });
	let headers = 0, statics = 0, presets = 0, manuals = 0;
	qty.forEach((i) => {
		const next = lines[i + 1] || "";
		if (!new RegExp(`^\\t*<div class="flex-cell ${sec}-price">`).test(next)) { fails.push(`${sec}: the Qty cell at gear line ${i + 1} is not followed by a Price cell`); return; }
		if (lines[i].includes("<span data-i18n=")) { headers++; if (!next.includes('data-i18n="gear_price-u"')) fails.push(`${sec}: header Price cell has no gear_price-u`); }
		else if (new RegExp(`name="attr_${sec}[12]_price"`).test(next)) statics++;
		else if (next.includes(`name="attr_${sec}_price${suffix}"></span>`)) presets++;
		else if (next.includes(`<input type="number" name="attr_${sec}_price_mdr"`)) manuals++;
		else fails.push(`${sec}: unrecognised Price cell at gear line ${i + 2}: ${next.trim()}`);
	});
	eq([statics, presets, manuals], [hasStatic ? 2 : 0, 1, 1], `${sec}: static, preset and manual price cells`);
	if (headers < 1) fails.push(`${sec}: no header Price cell`);
}
if (!tr["gear_price-u"]) fails.push("translation key gear_price-u is missing");

/* ── CSS: a 64px column that leaves each section at 813px ── */
const width = (cls) => { const m = css.match(new RegExp(`\\.charsheet \\.${cls}\\s*\\{([^}]*)\\}`)); const w = m && m[1].match(/(?:^|[;\s])width:\s*(\d+)px/); return w ? +w[1] : null; };
for (const sec of Object.keys(SECTIONS)) {
	const header = G.match(new RegExp(`<div class="sheet-${sec}-header">([\\s\\S]*?)</div>\\s*</div>`));
	const cols = [...header[1].matchAll(/class="flex-cell ([\w-]+)"/g)].map((m) => m[1]);
	if (!cols.includes(`${sec}-price`)) { fails.push(`${sec}: header has no price column`); continue; }
	const ws = cols.map(width);
	if (ws.includes(null)) { fails.push(`${sec}: a column has no width: ${cols.filter((c, i) => ws[i] === null)}`); continue; }
	eq(width(`${sec}-price`), 64, `${sec}: price column width`);
	eq(ws.reduce((a, b) => a + b, 0), 813, `${sec}: column widths total`);
}
eq([width("medtech-name"), width("strain-name"), width("clothing-effect"), width("pharma-effect")], [121, 121, 471, 411], "Item reduced in MedTech and Strain, Effect elsewhere");

/* ── Worker: the apply functions write the DataMap cost ── */
let written = [];
Object.assign(globalThis, {
	on() {}, getAttrs: (k, cb) => cb({}), getSectionIDs: (s, cb) => cb([]), generateRowID: () => "-r1", getTranslationByKey: (k) => k, getTranslationLanguage: () => "en", setTranslation() {}, startRoll() {}, finishRoll() {},
	setAttrs: (o) => { written.push(o); },
});
const names = Object.keys(SECTIONS).flatMap((s) => [`apply${cap(s)}Preset`].concat(SECTIONS[s][1] ? [`apply${cap(s)}PresetStatic`] : []));
let m;
try { m = new Function(worker + `\nreturn { gearPriceText, fns: { ${names.join(", ")} }, maps: { ${Object.values(SECTIONS).map((v) => v[0]).join(", ")} } };`)(); }
catch (e) { say("FAIL — worker threw at load:\n  " + e.message); process.exit(1); }
const fmt = (n) => Number(n).toLocaleString("en-US");
const want = (e) => typeof e.cost === "number" ? fmt(e.cost) : fmt(e.cost_min) + "-" + fmt(e.cost_max);
for (const [sec, [map, hasStatic, suffix]] of Object.entries(SECTIONS)) {
	const entries = Object.entries(m.maps[map]);
	for (const [key, e] of entries) {
		written = []; m.fns[`apply${cap(sec)}Preset`]("repeating_x_r_", key);
		const o = Object.assign({}, ...written);
		const got = o[`repeating_x_r_${sec}_price${suffix}`];
		if (got !== want(e)) fails.push(`${sec}/${key}: preset price ${JSON.stringify(got)} want ${JSON.stringify(want(e))}`);
	}
	if (hasStatic) {
		const [key, e] = entries[0];
		written = []; m.fns[`apply${cap(sec)}PresetStatic`](2, key);
		eq(Object.assign({}, ...written)[`${sec}2_price`], want(e), `${sec}: static row price`);
		written = []; m.fns[`apply${cap(sec)}PresetStatic`](1, "");
		eq(Object.assign({}, ...written)[`${sec}1_price`], " ", `${sec}: cleared static row price`);
	}
	written = []; m.fns[`apply${cap(sec)}Preset`]("repeating_x_r_", "");
	eq(Object.assign({}, ...written)[`repeating_x_r_${sec}_price${suffix}`], " ", `${sec}: cleared preset row price`);
}
eq([m.gearPriceText({ cost: 1500 }), m.gearPriceText({ cost: 0 }), m.gearPriceText({ cost_min: 2000, cost_max: 10000 }), m.gearPriceText(null), m.gearPriceText({})], ["1,500", "0", "2,000-10,000", " ", " "], "gearPriceText");

if (fails.length) { say(`FAIL — ${fails.length}:`); fails.slice(0, 40).forEach((f) => say("   " + f)); process.exit(1); }
say("PASS — all 15 Gear sections have a 64px Price column after Qty, totals unchanged at 813px, and every apply function writes the DataMap cost");
