#!/usr/bin/env node
/* Lifestyle location boxes 1 to 6 (Todo 105, ruled by Kameron 2026-12-23): they follow lifestyle_safehouse_count_mdr, which
 * updateLocDisplay writes from the safehouse rows. Any change to a safehouse row and any removal must refresh it, not only the
 * Zone. Executes the worker with Roll20 stubs that fire both the field event (change:repeating_safehouses:<field>) and the
 * section event (change:repeating_safehouses), as Roll20 does:
 *  - with two rows and the count stale at s0, typing a Name, picking a tier, a size, a split or a District, or picking a Zone
 *    each brings the count to s2;
 *  - removing a row brings it to s1;
 *  - a safehouse removal recalculates the Lifestyle totals once, in one watcher, not twice;
 *  - a new row with no Tier or Size stored (Roll20 commits neither default) is priced at its first edit, Name or Zone included
 *    (Todo 111): Low Apt, 2,500 Cr, and the Monthly Total counts it.
 * Usage: node test_safehouse_loc_refresh.js ghost_of_arcadia.html */
const fs = require("fs");
const html = fs.readFileSync(process.argv[2] || "ghost_of_arcadia.html", "utf8");
const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const say = console.log.bind(console); console.log = () => {};
const H = {};
let S = {};
let rows = [];
const handlers = (e) => H[e] || [];
const fireRow = (id, field, val) => {
	const attr = `repeating_safehouses_${id}_${field}`;
	S[attr] = val;
	const info = { sourceAttribute: attr, newValue: val, sourceType: "player" };
	[...handlers(`change:repeating_safehouses:${field}`), ...handlers("change:repeating_safehouses")].forEach((h) => h(info));
};
const fireRemove = (id) => {
	rows = rows.filter((r) => r !== id);
	handlers("remove:repeating_safehouses").forEach((h) => h({ sourceAttribute: `repeating_safehouses_${id}`, removedInfo: {} }));
};
Object.assign(globalThis, {
	on: (evs, fn) => String(evs).split(/\s+/).filter(Boolean).forEach((e) => { (H[e] = H[e] || []).push(fn); }),
	getAttrs: (ks, cb) => cb(Object.fromEntries(ks.map((k) => [k, S[k] !== undefined ? S[k] : ""]))),
	setAttrs: (o, a, b) => { for (const k in o) S[k] = String(o[k]); const done = typeof a === "function" ? a : b; if (done) done(); },
	getSectionIDs: (s, cb) => cb(s === "repeating_safehouses" ? rows.slice() : []), getSectionIDsOrdered: (s, cb) => cb([]),
	removeRepeatingRow() {}, generateRowID: () => "-x",
	getTranslationByKey: (k) => k, getTranslationLanguage: () => "en", setTranslation() {}, startRoll() {}, finishRoll() {},
});
try { new Function(worker)(); }
catch (e) { say("FAIL — worker threw at load:\n  " + e.message); process.exit(1); }
const fails = [];
const count = () => S.lifestyle_safehouse_count_mdr;

const cases = [
	["safehouse_name", "Bolt-hole"],
	["safehouse_tier", "low"],
	["safehouse_size", "studio"],
	["safehouse_split", "2"],
	["safehouse_district_core", "neon_mile"],
	["safehouse_zone", "core"],
];
for (const [field, val] of cases) {
	rows = ["-a", "-b"];
	S = { lifestyle_safehouse_count_mdr: "s0" };
	fireRow("-b", field, val);
	if (count() !== "s2") fails.push(`${field} on a safehouse row: count ${JSON.stringify(count())}, want "s2"`);
}

rows = ["-a", "-b"];
S = { lifestyle_safehouse_count_mdr: "s2" };
fireRemove("-b");
if (count() !== "s1") fails.push(`removing a safehouse: count ${JSON.stringify(count())}, want "s1"`);

const totalsOnRemove = handlers("remove:repeating_safehouses").filter((h) => /recalcLifestyleTotals/.test(String(h))).length;
if (totalsOnRemove !== 1) fails.push(`${totalsOnRemove} remove:repeating_safehouses watchers recalculate the Lifestyle totals, want 1`);

/* Todo 111: the row's cost fills at the first edit. The row holds no safehouse_tier or safehouse_size, as on a fresh +Add. */
for (const [field, val] of [["safehouse_name", "Bolt-hole"], ["safehouse_zone", "core"]]) {
	rows = ["-a"];
	S = { lifestyle_safehouse_count_mdr: "s0", lifestyle_final_cost_mdr: "0" };
	fireRow("-a", field, val);
	const cost = String(S["repeating_safehouses_-a_safehouse_cost_mdr"] || "").replace(/[^0-9]/g, "");
	const total = String(S.lifestyle_monthly_total_mdr || "").replace(/[^0-9]/g, "");
	if (cost !== "2500") fails.push(`${field} on a new row: cost ${JSON.stringify(S["repeating_safehouses_-a_safehouse_cost_mdr"])}, want 2,500 (Low Apt)`);
	if (total !== "2500") fails.push(`${field} on a new row: Monthly Total ${JSON.stringify(S.lifestyle_monthly_total_mdr)}, want 2,500`);
}

if (fails.length) { say("FAIL (" + fails.length + ")\n  - " + fails.join("\n  - ")); process.exit(1); }
say("PASS — every safehouse field change and every removal refreshes the location box count; removal totals run once; a new row is priced at its first edit");
