#!/usr/bin/env node
/* Tier, then Zone, then District (Todo 137, ruled by Kameron 2026-12-25), on the residence and the safehouse rows.
 *   T1  markup: a hidden copy of the Tier (sheet-ls-tier-ctrl) sits before the Zone and District cells in the same row; the Zone cell holds one
 *       select per Tier listing exactly the Zones with a District that offers it, and each zone's District group one select per Tier that zone
 *       offers, listing exactly those Districts, each with its placeholder first and every copy under the one attr name; the residence has no
 *       Streets copy and marks its Zone and District cells sheet-ls-location; the safehouse Tier comes first and offers no Streets
 *   T4  the Primary Residence is one row in the safehouse design (Kameron, 2026-12-25): a safehouse-style header and a row with the same cells in
 *       the same order (Tier, Zone, District, Size, Slots, ÷, Mo. Cost), a Tier copy in the header too so Streets hides its Zone and District
 *       labels, then the Note and the Home District rows; the Home District lists take no margin, so they line up with the box beside them
 *   T2  CSS: every copy hidden but the one for the Tier, and Streets hides the residence's location cells
 *   T3  executed: a residence or safehouse Tier change clears a Zone or District the Tier does not offer and keeps one it does (a restricted tier
 *       counts as offered); Streets clears both; on open a stored combination the Tier does not offer is cleared; a stored Streets safehouse
 *       becomes Low
 * Usage: node test_lifestyle_tiers.js ghost_of_arcadia.html */
const fs = require("fs");
const path = require("path");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const dir = path.dirname(htmlPath);
const raw = fs.readFileSync(htmlPath, "utf8").replace(/\r/g, "");
const css = fs.readFileSync(path.join(dir, "ghost_of_arcadia.css"), "utf8").replace(/\r/g, "").replace(/\/\*[\s\S]*?\*\//g, "");
const TR = JSON.parse(fs.readFileSync(path.join(dir, "translation.json"), "utf8"));
const worker = raw.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const html = raw.slice(0, raw.indexOf('<script type="text/worker">')).replace(/<!--[\s\S]*?-->/g, "");
const say = console.log.bind(console); console.log = () => {};
const fails = [];
const eq = (g, w, what) => { if (JSON.stringify(g) !== JSON.stringify(w)) fails.push(`${what}: got ${JSON.stringify(g)} want ${JSON.stringify(w)}`); };

let S = {};
const H = {};
const ROW = "-r1";
const fire = (attr, sourceType = "player") => {
	const m = attr.match(/^repeating_([a-z]+)_[^_]+_(.+)$/);
	const evs = m ? [`change:repeating_${m[1]}:${m[2]}`, `change:repeating_${m[1]}`] : [`change:${attr}`];
	for (const e of evs) for (const h of H[e] || []) h({ sourceAttribute: attr, newValue: S[attr], sourceType });
};
Object.assign(globalThis, {
	on: (evs, fn) => String(evs).split(/\s+/).filter(Boolean).forEach((e) => { (H[e] = H[e] || []).push(fn); }),
	getAttrs: (ks, cb) => cb(Object.fromEntries(ks.map((k) => [k, S[k] !== undefined ? S[k] : ""]))),
	setAttrs: (o, a, b) => {
		const silent = a && typeof a === "object" && a.silent;
		const changed = Object.keys(o).filter((k) => S[k] !== String(o[k]));
		for (const k in o) S[k] = String(o[k]);
		if (!silent) changed.forEach((k) => fire(k, "sheetworker"));
		const done = typeof a === "function" ? a : b; if (done) done();
	},
	getSectionIDs: (s, cb) => cb(s === "repeating_safehouses" ? [ROW] : []), getSectionIDsOrdered: (s, cb) => cb([]),
	removeRepeatingRow() {}, generateRowID: () => "-x",
	getTranslationByKey: (k) => TR[k] || false, getTranslationLanguage: () => "en", setTranslation() {}, startRoll() {}, finishRoll() {},
});
let m;
try {
	m = new Function(worker + "\nreturn { districtDataMap, initLifestylePresets, LS_TIER_INDEX };")();
} catch (e) { say("FAIL — worker threw at load:\n  " + e.message); process.exit(1); }
const DM = m.districtDataMap;
const TIERS = Object.keys(m.LS_TIER_INDEX);
eq(TIERS, ["squatter", "low", "middle", "high", "luxury", "protected_enclave"], "the Tier index covers the six Tiers a District can offer");
const offers = (k, t) => DM[k].tiers[m.LS_TIER_INDEX[t]] > 0;
const ZONES = [...new Set(Object.values(DM).map((d) => d.zone))].sort();
const zoneOffers = (z, t) => Object.keys(DM).some((k) => DM[k].zone === z && offers(k, t));
const values = (sel) => [...sel.matchAll(/<option value="([^"]*)"/g)].map((x) => x[1]);
const groups = (block, cls) => {
	/* every sheet-ls-tier-group in block: its tier and its select's name and option values */
	return [...block.matchAll(/<div class="sheet-ls-tier-group sheet-ls-tier-([a-z_]+)">\s*<select name="attr_([a-z_]+)">([\s\S]*?)<\/select>\s*<\/div>/g)]
		.map((g) => ({ tier: g[1], name: g[2], values: values(g[3]) }));
};

/* ── T1 ── */
const checkRow = (label, row, zoneAttr, districtPrefix, tierAttr) => {
	const ctl = row.search(new RegExp(`<input type="hidden" class="sheet-ls-tier-ctrl" name="attr_${tierAttr}" value="(middle|low)"/>`));
	const zcell = row.indexOf(`name="attr_${zoneAttr}"`);
	eq(ctl >= 0 && zcell > ctl, true, `T1 ${label}: the Tier controller sits before the Zone cell`);
	const all = groups(row);
	const zoneCopies = all.filter((g) => g.name === zoneAttr);
	eq(zoneCopies.map((g) => g.tier), TIERS, `T1 ${label}: one Zone copy per Tier`);
	for (const g of zoneCopies) eq(g.values, ["", ...ZONES.filter((z) => zoneOffers(z, g.tier))], `T1 ${label}: the ${g.tier} Zone copy`);
	for (const z of ZONES) {
		const copies = all.filter((g) => g.name === `${districtPrefix}${z}`);
		eq(copies.map((g) => g.tier), TIERS.filter((t) => zoneOffers(z, t)), `T1 ${label}: ${z} District copies, one per Tier it offers`);
		for (const g of copies) {
			const want = g.values.slice(1);
			eq([g.values[0], want.every((k) => DM[k] && DM[k].zone === z && offers(k, g.tier)), want.length],
				["", true, Object.keys(DM).filter((k) => DM[k].zone === z && offers(k, g.tier)).length], `T1 ${label}: the ${g.tier} ${z} District copy`);
		}
	}
	eq(all.some((g) => g.tier === "streets"), false, `T1 ${label}: no Streets copy`);
	eq(all.length, TIERS.length + ZONES.reduce((n, z) => n + TIERS.filter((t) => zoneOffers(z, t)).length, 0), `T1 ${label}: no other copies`);
};
const residenceAll = html.match(/<div class="sheet-ls-residence">([\s\S]*?)<div class="ls-row ls-row-computed">/)?.[1] || "";
const residence = residenceAll.slice(residenceAll.indexOf('<div class="sheet-ls-residence-row">'));
checkRow("residence", residence, "lifestyle_zone_select", "lifestyle_district_", "lifestyle_tier");
eq((residenceAll.match(/class="flex-cell[^"]*\bsheet-ls-location\b/g) || []).length, 4, "T1 residence: the Zone and District header labels and cells carry sheet-ls-location");
const safehouse = html.match(/<fieldset class="repeating_safehouses">([\s\S]*?)<\/fieldset>/)?.[1] || "";
checkRow("safehouse", safehouse, "safehouse_zone", "safehouse_district_", "safehouse_tier");
const shTier = safehouse.match(/<select name="attr_safehouse_tier">([\s\S]*?)<\/select>/)?.[1] || "";
eq(values(shTier), TIERS, "T1 safehouse: the Tier list offers no Streets");
eq(safehouse.indexOf('name="attr_safehouse_tier"') < safehouse.indexOf('name="attr_safehouse_zone"'), true, "T1 safehouse: Tier comes before Zone");

/* ── T4 ── */
const resHeader = residenceAll.slice(0, residenceAll.indexOf('<div class="sheet-ls-residence-row">'));
const cellOrder = (block) => [...block.matchAll(/<div class="flex-cell (ls-[a-z]+)/g)].map((x) => x[1]);
const ORDER = ["ls-tier", "ls-zone", "ls-district", "ls-size", "ls-slots", "ls-split", "ls-cost"];
eq(/^\s*<div class="sheet-lifestyle-safehouse-header">/.test(resHeader), true, "T4 the residence header is the safehouse header");
eq(cellOrder(resHeader), ORDER, "T4 the residence header's columns");
eq(cellOrder(residence), ORDER, "T4 the residence row's cells, in the header's order");
eq(/<input type="hidden" class="sheet-ls-tier-ctrl" name="attr_lifestyle_tier" value="middle"\/>\s*<div class="flex-cell ls-tier">/.test(resHeader), true, "T4 the header holds a Tier copy before its cells");
eq(/\.ls-control-cell select,\s*\.ui-dialog \.tab-content \.charsheet \.ls-control-cell input\[type="text"\] \{[^}]*\bmargin: 0;/.test(css), true, "T4 the Home District lists take no margin");
eq(html.indexOf('<div class="sheet-ls-residence">') < html.indexOf('name="attr_lifestyle_district_note_mdr"') && html.indexOf('name="attr_lifestyle_district_note_mdr"') < html.indexOf('name="attr_home_zone_select"'), true,
	"T4 the Note and Home District rows follow the residence row");

/* ── T2 ── */
eq(/\.sheet-ls-tier-group \{\s*display: none;/.test(css), true, "T2 every Tier copy is hidden by default");
for (const t of TIERS) {
	if (!css.includes(`input.sheet-ls-tier-ctrl[value="${t}"] ~ * .sheet-ls-tier-${t}`)) fails.push(`T2 no rule shows the ${t} copies`);
}
eq(/input\.sheet-ls-tier-ctrl\[value="streets"\] ~ \.sheet-ls-location \{\s*visibility: hidden;/.test(css), true, "T2 Streets hides the residence's location cells and header labels");

/* ── T3 ── */
const pick = (t, want) => Object.keys(DM).find((k) => offers(k, t) === want && (want || zoneOffers(DM[k].zone, t)));
const okHigh = pick("high", true), badHigh = pick("high", false);
/* residence: a Tier the District offers keeps it */
S = { lifestyle_tier: "high", lifestyle_zone_select: DM[okHigh].zone, lifestyle_zone: DM[okHigh].zone, lifestyle_district_mdr: okHigh, [`lifestyle_district_${DM[okHigh].zone}`]: okHigh };
fire("lifestyle_tier");
eq([S.lifestyle_zone_select, S.lifestyle_district_mdr], [DM[okHigh].zone, okHigh], `T3 residence: High keeps ${okHigh}`);
/* a Tier it does not offer clears it (its zone still offers High: only the District goes) */
S = { lifestyle_tier: "high", lifestyle_zone_select: DM[badHigh].zone, lifestyle_zone: DM[badHigh].zone, lifestyle_district_mdr: badHigh, [`lifestyle_district_${DM[badHigh].zone}`]: badHigh, lifestyle_district_note_mdr: "x" };
fire("lifestyle_tier");
eq([S.lifestyle_zone_select, S.lifestyle_district_mdr.trim(), S[`lifestyle_district_${DM[badHigh].zone}`].trim(), S.lifestyle_district_note_mdr.trim()], [DM[badHigh].zone, "", "", ""],
	`T3 residence: High clears ${badHigh} and keeps its zone (${DM[badHigh].zone} offers High)`);
/* a zone with nothing at the Tier goes too */
const zNone = ZONES.find((z) => !zoneOffers(z, "protected_enclave"));
const dNone = Object.keys(DM).find((k) => DM[k].zone === zNone);
S = { lifestyle_tier: "protected_enclave", lifestyle_zone_select: zNone, lifestyle_zone: zNone, lifestyle_district_mdr: dNone };
fire("lifestyle_tier");
eq([S.lifestyle_zone_select, S.lifestyle_zone.trim(), S.lifestyle_district_mdr.trim()], ["", "", ""], `T3 residence: Protected Enclave clears ${zNone} and ${dNone}`);
/* Streets clears both */
S = { lifestyle_tier: "streets", lifestyle_zone_select: DM[okHigh].zone, lifestyle_district_mdr: okHigh };
fire("lifestyle_tier");
eq([S.lifestyle_zone_select, S.lifestyle_district_mdr.trim()], ["", ""], "T3 residence: Streets clears the Zone and District");
/* a restricted tier counts as offered */
const [rk, rt] = Object.keys(DM).flatMap((k) => TIERS.filter((t) => DM[k].tiers[m.LS_TIER_INDEX[t]] === 2).map((t) => [k, t]))[0];
S = { lifestyle_tier: rt, lifestyle_zone_select: DM[rk].zone, lifestyle_district_mdr: rk };
fire("lifestyle_tier");
eq(S.lifestyle_district_mdr, rk, `T3 residence: ${rk} is restricted at ${rt} and stays`);
/* on open, the combination from Kameron's test is cleared */
S = { lifestyle_tier: "high", lifestyle_zone_select: "periphery", lifestyle_zone: "periphery", lifestyle_district_periphery: "bramble_district", lifestyle_district_mdr: "bramble_district", lifestyle_district_note_mdr: "x" };
m.initLifestylePresets();
eq([S.lifestyle_zone_select, S.lifestyle_district_mdr.trim(), S.lifestyle_district_periphery.trim()], [zoneOffers("periphery", "high") ? "periphery" : "", "", ""], "T3 on open: High with Bramble District is cleared");
/* safehouse */
const p = `repeating_safehouses_${ROW}_`;
S = { [p + "safehouse_tier"]: "high", [p + "safehouse_zone"]: DM[badHigh].zone, [p + "safehouse_zone_ctrl"]: DM[badHigh].zone, [p + `safehouse_district_${DM[badHigh].zone}`]: badHigh, [p + "safehouse_district_mdr"]: badHigh };
fire(p + "safehouse_tier");
eq([S[p + "safehouse_district_mdr"], S[p + `safehouse_district_${DM[badHigh].zone}`], S[p + "safehouse_district_note_mdr"]], ["", "", " "], `T3 safehouse: High clears ${badHigh}`);
S = { [p + "safehouse_tier"]: "high", [p + "safehouse_zone"]: DM[okHigh].zone, [p + "safehouse_district_mdr"]: okHigh };
fire(p + "safehouse_tier");
eq(S[p + "safehouse_district_mdr"], okHigh, `T3 safehouse: High keeps ${okHigh}`);
S = { [p + "safehouse_tier"]: "streets", [p + "safehouse_zone"]: "fringe", [p + "safehouse_district_mdr"]: "the_stacks", [p + "safehouse_district_fringe"]: "the_stacks" };
m.initLifestylePresets();
eq([S[p + "safehouse_tier"], S[p + "safehouse_district_mdr"]], ["low", "the_stacks"], "T3 on open: a Streets safehouse becomes Low, and The Stacks (Low) stays");

if (fails.length) { say("FAIL (" + fails.length + ")\n  - " + fails.slice(0, 25).join("\n  - ")); process.exit(1); }
say("PASS — Tier, then Zone, then District: the residence and safehouse lists follow the Tier, and a Tier change or an open clears what it does not offer");
