#!/usr/bin/env node
/* Split rents and the Event modifier rules of the District Quick Reference v1.0 (Todo 99 (c) and (d)). Executes the worker.
 *   R1  Tier splits apply from the Tier, with no control (ruled by Kameron 2026-12-27): Breakwater Reach High +20% and Patrolled +5 in place
 *       of −5, its Low and Middle −15% and −5; Meridian Reach and Civic Crown Low −5%, their Middle Base
 *   R2  Standing splits follow the player's pick: Spirebelt Commons Legacy Block pays Base and keeps +5; The Stacks above floor five −25% and −5
 *       in place of −35% and −10; the default is the district's printed rate
 *   R3  a safehouse row takes the same rent splits from its own Tier and Standing
 *   R4  picking a District resets the Standing to the default, and a Standing another District offers changes nothing
 *   R5  (d) a named modifier replaces the district's, never stacks; no District is Common (0, 0); every residence has one District, so an
 *       arcology never adds its host district; Verdant Reach and Greenveil keep their printed −25%/−10 and −30%/−5 (ruled by Kameron
 *       2026-12-27: the outsider standing is for a Ghost with the district as Home District, not a resident)
 *   R6  the markup and CSS follow the data: one Standing list per District with `standings` in the residence and in the safehouse row, each
 *       listing "standard" (marked selected) and that District's keys with their translations in label order, and the CSS shows the row and the list for exactly those Districts
 *   R7  the Lawless outsider line (ruled by Kameron 2026-12-27): a Home District whose outsiders count as Lawless (Verdant Reach, Greenveil)
 *       with the residence elsewhere shows "Outsider in <district>: Lawless (−10) … and −10 more on the first Downtime Event roll"; living
 *       there, another Home District, or none writes " "; the line follows a change of either, does not change the Event total, and a hidden
 *       copy before the Note box hides it while empty
 * Usage: node test_district_rates.js ghost_of_arcadia.html */
const fs = require("fs");
const path = require("path");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const html = fs.readFileSync(htmlPath, "utf8").replace(/\r/g, "");
const css = fs.readFileSync(path.join(path.dirname(htmlPath), "ghost_of_arcadia.css"), "utf8").replace(/\r/g, "").replace(/\/\*[\s\S]*?\*\//g, "");
const TR = JSON.parse(fs.readFileSync(path.join(path.dirname(htmlPath), "translation.json"), "utf8"));
const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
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
	m = new Function(worker + "\nreturn { districtDataMap, lifestyleTierDataMap, districtRates, lsFmtCr, recalcHomeDistrict };")();
} catch (e) { say("FAIL — worker threw at load:\n  " + e.message); process.exit(1); }
const D = m.districtDataMap;
const T = m.lifestyleTierDataMap;
const price = (tier, mod) => m.lsFmtCr(Math.floor(T[tier].cost.apartment * (1 + mod / 100)));

/* the residence as the player leaves it: Tier, Apt, District resolved, Standing picked; the change fires the Lifestyle watcher */
const residence = (tier, district, standing) => {
	S = { lifestyle_tier: tier, lifestyle_size: "apartment", lifestyle_district_mdr: district, lifestyle_zone_select: D[district] ? D[district].zone : "", lifestyle_split: "1" };
	if (standing !== undefined) S.lifestyle_standing = standing;
	fire(standing !== undefined ? "lifestyle_standing" : "lifestyle_size");
	return [S.lifestyle_final_cost_mdr, Number(S.lifestyle_dt_district_mdr)];
};

/* ── R1 ── */
eq(residence("high", "breakwater_reach"), [price("high", 20), 5], "R1 Breakwater Reach High: +20% and Patrolled +5 in place of −5");
eq(residence("middle", "breakwater_reach"), [price("middle", -15), -5], "R1 Breakwater Reach Middle: −15% and −5");
eq(residence("low", "meridian_reach"), [price("low", -5), 0], "R1 Meridian Reach Low (outer margin): −5%");
eq(residence("middle", "meridian_reach"), [price("middle", 0), 0], "R1 Meridian Reach Middle (core civic): Base");
eq(residence("low", "civic_crown"), [price("low", -5), 0], "R1 Civic Crown Low (lower tiers): −5%");
eq(residence("middle", "civic_crown"), [price("middle", 0), 0], "R1 Civic Crown Middle (upper and central tiers): Base");

/* ── R2 ── */
eq(residence("middle", "spirebelt_commons", "standard"), [price("middle", 10), 5], "R2 Spirebelt Commons standard: +10% and +5");
eq(residence("middle", "spirebelt_commons", "legacy_block"), [price("middle", 0), 5], "R2 Spirebelt Commons Legacy Block: Base, still +5");
eq(residence("low", "the_stacks", "standard"), [price("low", -35), -10], "R2 The Stacks floor five or below: −35% and −10");
eq(residence("low", "the_stacks", "upper_floors"), [price("low", -25), -5], "R2 The Stacks above floor five: −25% and −5");
eq(residence("low", "the_stacks"), [price("low", -35), -10], "R2 an unpicked Standing is the printed rate");

/* ── R3 ── */
const p = `repeating_safehouses_${ROW}_`;
const safehouse = (tier, district, standing) => {
	S = { [p + "safehouse_tier"]: tier, [p + "safehouse_size"]: "apartment", [p + "safehouse_district_mdr"]: district, [p + "safehouse_split"]: "1", [p + "safehouse_standing"]: standing };
	fire(p + "safehouse_standing");
	return S[p + "safehouse_cost_mdr"];
};
eq(safehouse("low", "the_stacks", "upper_floors"), price("low", -25), "R3 a safehouse above floor five in The Stacks: −25%");
eq(safehouse("high", "breakwater_reach", "standard"), price("high", 20), "R3 a High safehouse in Breakwater Reach: +20%");
eq(safehouse("middle", "spirebelt_commons", "legacy_block"), price("middle", 0), "R3 a Legacy Block safehouse: Base");

/* ── R4 ── */
S = { lifestyle_tier: "low", lifestyle_size: "apartment", lifestyle_zone_select: "fringe", lifestyle_district_fringe: "the_stacks", lifestyle_standing: "legacy_block", lifestyle_split: "1" };
fire("lifestyle_district_fringe");
eq([S.lifestyle_district_mdr, S.lifestyle_standing, S.lifestyle_final_cost_mdr], ["the_stacks", "standard", price("low", -35)], "R4 picking a District resets the Standing");
eq(m.districtRates("the_stacks", "low", "legacy_block"), { cost_mod: -35, dt_mod: -10 }, "R4 another District's Standing changes nothing");
S = { [p + "safehouse_tier"]: "low", [p + "safehouse_zone"]: "fringe", [p + "safehouse_district_fringe"]: "the_stacks", [p + "safehouse_standing"]: "upper_floors" };
fire(p + "safehouse_district_fringe");
eq(S[p + "safehouse_standing"], "standard", "R4 picking a safehouse District resets its Standing");

/* ── R5 ── */
eq(m.districtRates("", "middle", ""), { cost_mod: 0, dt_mod: 0 }, "R5 no District is Common: 0% and 0");
eq(Object.entries(D).filter(([, d]) => d.tier_rates || d.standings).map(([k]) => k).sort(), ["breakwater_reach", "civic_crown", "meridian_reach", "spirebelt_commons", "the_stacks"],
	"R5 only the five split-rent Districts carry a split");
eq([m.districtRates("verdant_reach", "low", ""), m.districtRates("greenveil_district", "low", "")], [{ cost_mod: -25, dt_mod: -10 }, { cost_mod: -30, dt_mod: -5 }],
	"R5 Verdant Reach and Greenveil keep their printed rates");
const body = worker.match(/const districtRates = [\s\S]*?\n\};/)[0];
eq((body.match(/districtDataMap\[/g) || []).length, 1, "R5 the rates come from one District, so an arcology never adds its host district");

/* ── R6 ── */
const withStandings = Object.keys(D).filter((k) => D[k].standings).sort();
for (const [scope, attr, re] of [["residence", "lifestyle_standing", /^([\s\S]*?)<fieldset class="repeating_safehouses">/], ["safehouse", "safehouse_standing", /<fieldset class="repeating_safehouses">([\s\S]*?)<\/fieldset>/]]) {
	const seg = html.match(re)[1];
	const groups = [...seg.matchAll(/<div class="sheet-ls-standing-group sheet-ls-standing-([a-z-]+)">\s*<select name="attr_([a-z_]+)">([\s\S]*?)<\/select>/g)];
	eq(groups.map((g) => g[1].replace(/-/g, "_")).sort(), withStandings, `R6 the ${scope} has one Standing list per District with standings`);
	for (const g of groups) {
		const k = g[1].replace(/-/g, "_");
		eq(g[2], attr, `R6 the ${scope}'s ${k} list is ${attr}`);
		const opts = [...g[3].matchAll(/<option value="([a-z_]*)"( selected)? data-i18n="([a-z_]+-u)">([^<]*)<\/option>/g)].map((o) => [o[1], o[2], o[3], o[4]]);
		const want = [["standard", D[k].standing_default], ...Object.entries(D[k].standings).map(([sk, sv]) => [sk, sv.label])]
			.sort((x, y) => TR[x[1]].localeCompare(TR[y[1]]));
		eq(opts.map((o) => [o[0], o[2]]), want, `R6 the ${scope}'s ${k} list offers standard and its standings, with the data's keys, in label order`);
		eq(opts.filter((o) => o[1]).map((o) => o[0]), ["standard"], `R6 the ${scope}'s ${k} list marks the printed rate selected`);
		opts.forEach((o) => eq(o[3], TR[o[2]], `R6 ${o[2]} fallback equals its translation`));
	}
}
const shown = [...css.matchAll(/input\.sheet-ls-standing-ctrl\[value="([a-z_]+)"\] \+ \.ls-standing-row \{|input\.sheet-ls-standing-ctrl\[value="([a-z_]+)"\] \+ \.ls-standing-row,/g)].map((x) => x[1] || x[2]).sort();
eq(shown, withStandings, "R6 the CSS shows the Standing row for exactly the Districts with standings");
const lists = [...css.matchAll(/input\.sheet-ls-standing-ctrl\[value="([a-z_]+)"\] \+ \.ls-standing-row \.sheet-ls-standing-([a-z-]+)/g)];
eq(lists.map((x) => [x[1], x[2].replace(/-/g, "_")]).filter(([a, b]) => a === b).length, withStandings.length, "R6 the CSS shows each District's own list");

/* ── R7 ── */
const line = (k) => TR["lifestyle_lawless_note-u"].replace(/%district%/g, TR[D[k].label]);
eq(Object.keys(D).filter((k) => D[k].outsider_lawless).sort(), ["greenveil_district", "verdant_reach"], "R7 Verdant Reach and Greenveil count outsiders as Lawless");
S = { home_district: "verdant_reach", home_zone: "bay", home_district_bay: "verdant_reach", lifestyle_district_mdr: "the_stacks" };
m.recalcHomeDistrict();
eq(S.lifestyle_lawless_note_mdr, line("verdant_reach"), "R7 a Verdant Reach Home District with the residence elsewhere shows the line");
eq(/−10 more on the first Downtime Event roll/.test(S.lifestyle_lawless_note_mdr), true, "R7 the line names the extra −10 on the first Event roll");
S.lifestyle_district_mdr = "verdant_reach";
residence("low", "verdant_reach");
S.home_district = "verdant_reach"; S.lifestyle_district_mdr = "verdant_reach"; m.recalcHomeDistrict();
eq(S.lifestyle_lawless_note_mdr, " ", "R7 living in Verdant Reach writes no line");
S = { lifestyle_tier: "low", lifestyle_size: "apartment", lifestyle_district_mdr: "the_stacks", home_district: "greenveil_district", lifestyle_split: "1" };
fire("lifestyle_size");
eq([S.lifestyle_lawless_note_mdr, S.lifestyle_dt_total_mdr], [line("greenveil_district"), String(m.lifestyleTierDataMap.low.dt_modifier + -10)],
	"R7 a residence change refreshes the line, and the Event total stays the residence's own");
S.home_district = "breakwater_reach"; S.home_zone = "ashfall"; S.home_district_ashfall = "breakwater_reach"; m.recalcHomeDistrict();
eq(S.lifestyle_lawless_note_mdr, " ", "R7 another Home District writes no line");
S.home_district = ""; m.recalcHomeDistrict();
eq(S.lifestyle_lawless_note_mdr, " ", "R7 no Home District writes no line");
eq(/<input type="hidden" class="sheet-ls-lawless-ctrl" name="attr_lifestyle_lawless_note_mdr" value=""\/>\s*<div class="ls-control-cell ls-note-cell ls-lawless-note"><span class="ls-note-text" name="attr_lifestyle_lawless_note_mdr"><\/span><\/div>/.test(html), true,
	"R7 the line sits in the Note box after its hidden copy");
eq(/input\.sheet-ls-lawless-ctrl\[value=""\] \+ \.ls-lawless-note,\s*\.ui-dialog \.tab-content \.charsheet input\.sheet-ls-lawless-ctrl\[value=" "\] \+ \.ls-lawless-note \{\s*display: none;/.test(css), true,
	"R7 an empty line hides its box");

if (fails.length) { say(`FAIL (${fails.length})`); fails.forEach((f) => say("  - " + f)); process.exit(1); }
say("PASS — district rates: Tier and Standing splits for the residence and safehouses, the Standing reset, one District's modifiers, the lists and CSS from the data, and the Lawless outsider line");
