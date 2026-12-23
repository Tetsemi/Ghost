#!/usr/bin/env node
/*
 * Ghost of Arcadia — a new manual grenade row fills its Val at the first touch (Todo 122, Kameron's sandbox, 2026-12-23).
 *
 * A new row in repeating_grenademanual showed an empty Val although Throw was highlighted; clicking Throw filled it.
 * Roll20 fires nothing on +Add (roll20-sheet-workers, patterns.md), and only the delivery buttons and a skill change
 * wrote grenade_skill_display_mdr. The row's recompute now writes Val too, and every field and button of the row calls
 * it, so Val appears at whatever the player touches first; initGrenadeManualAttrs still fills it on open.
 *
 * This test executes the worker with queued callbacks and change dispatch (a write that changes nothing, or a silent
 * one, dispatches nothing). For each field and button of the row it adds a fresh row with nothing stored, touches only
 * that, and fails if Val is not the Throw value. It also fails if M-32 does not show the Rifles value, if unticking
 * M-32 Compatible does not bring the Throw value back, or if a row opened with nothing stored is not filled.
 *
 * Usage: node test_grenade_manual_val.js ghost_of_arcadia.html
 */
const fs = require("fs");
const html = fs.readFileSync(process.argv[2] || "ghost_of_arcadia.html", "utf8");
const js = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); };

const quiet = { log: console.log, warn: console.warn };
console.log = () => {}; console.warn = () => {};
const H = {}; let S = {}; const q = []; const rows = { repeating_grenademanual: [] };
const dispatch = (k, v, src) => {
	const m = k.match(/^(repeating_[a-z0-9]+)_([^_]+)_(.+)$/);
	const evs = m ? [`change:${m[1]}:${m[3]}`, `change:${m[1]}`] : [`change:${k}`];
	evs.forEach((e) => (H[e] || []).forEach((h) => h({ sourceAttribute: k, newValue: v, sourceType: src, triggerName: e })));
};
Object.assign(globalThis, {
	on: (e, f) => String(e).split(/\s+/).filter(Boolean).forEach((x) => (H[x] = H[x] || []).push(f)),
	getAttrs: (k, c) => q.push(() => c(Object.fromEntries(k.map((x) => [x, S[x] !== undefined ? S[x] : ""])))),
	setAttrs: (o, a, b) => {
		const done = typeof a === "function" ? a : b;
		const silent = a && typeof a === "object" && a.silent;
		q.push(() => {
			const changed = Object.keys(o).filter((k) => String(S[k] === undefined ? "" : S[k]) !== String(o[k]));
			Object.assign(S, o);
			if (!silent) changed.forEach((k) => dispatch(k, o[k], "sheetworker"));
			if (done) done();
		});
	},
	getSectionIDs: (s, c) => q.push(() => c((rows[s] || []).slice())),
	getSectionIDsOrdered: (s, c) => q.push(() => c((rows[s] || []).slice())),
	removeRepeatingRow() {}, generateRowID: () => "-x",
	getTranslationByKey: () => false, getTranslationLanguage: () => "en", setTranslation() {},
	startRoll() {}, finishRoll() {},
});
new Function(js)();
const drain = () => { let n = 0; while (q.length && n < 200000) { q.shift()(); n++; } if (q.length) fails.push(`the callback queue did not drain (${q.length} left)`); };
const G = "repeating_grenademanual";
const val = (id) => S[`${G}_${id}_grenade_skill_display_mdr`];
const player = (k, v) => { S[k] = v; dispatch(k, v, "player"); drain(); };
const click = (id, btn) => { (H[`clicked:${G}:${btn}`] || []).forEach((h) => h({ sourceAttribute: `${G}_${id}_${btn}`, triggerName: `clicked:${G}:${btn}` })); drain(); };

/* Open with one row that has nothing stored */
Object.assign(S, { throw_mdr: "35", firearms_rifle_mdr: "40", demolitions_mdr: "15" });
rows[G] = ["-open"];
(H["sheet:opened"] || []).forEach((h) => h({}));
drain();
check(val("-open") === "35", `on open, a manual grenade with nothing stored shows Val "${val("-open")}", not the Throw value 35`);

/* +Add fires nothing: add a fresh row for each first touch */
const touches = [
	["typing a name", (id) => player(`${G}_${id}_grenade_name_mdr`, "Brick")],
	["picking a rarity", (id) => player(`${G}_${id}_grenade_rarity_mdr`, "C")],
	["typing primary damage", (id) => player(`${G}_${id}_grenade_primary_display_mdr`, "3d6")],
	["typing secondary damage", (id) => player(`${G}_${id}_grenade_secondary_display_mdr`, "1d6")],
	["typing a current quantity", (id) => player(`${G}_${id}_grenade_qty_current_mdr`, "2")],
	["typing a maximum quantity", (id) => player(`${G}_${id}_grenade_qty_max_mdr`, "3")],
	["typing an effect", (id) => player(`${G}_${id}_grenade_effect_display_mdr`, "Smoke")],
	["typing a save stat", (id) => player(`${G}_${id}_grenade_save_stat_mdr`, "CON")],
	["typing a save fail", (id) => player(`${G}_${id}_grenade_save_fail_mdr`, "Blinded")],
	["typing a save pass", (id) => player(`${G}_${id}_grenade_save_pass_mdr`, "None")],
	["ticking M-32 Compatible", (id) => player(`${G}_${id}_grenade_m32_eligible_mdr`, "1")],
	["opening the advanced panel", (id) => click(id, "grenadeadvanced")],
	["clicking a blast zone", (id) => click(id, "grenade-zone-sh")],
	["clicking Throw", (id) => click(id, "grenade-delivery-throw")],
];
touches.forEach(([what, act], i) => {
	const id = `-new${i}`;
	rows[G].push(id);
	act(id);
	check(val(id) === "35", `a new row's first touch, ${what}, leaves Val "${val(id)}", not the Throw value 35`);
});

/* M-32 and back */
const m = "-m32";
rows[G].push(m);
player(`${G}_${m}_grenade_m32_eligible_mdr`, "1");
click(m, "grenade-delivery-m32");
check(val(m) === "40", `M-32 delivery shows Val "${val(m)}", not the Rifles value 40`);
player(`${G}_${m}_grenade_m32_eligible_mdr`, "0");
check(val(m) === "35", `unticking M-32 Compatible on an M-32 row shows Val "${val(m)}", not the Throw value 35`);

console.log = quiet.log; console.warn = quiet.warn;
if (fails.length) {
	console.log(`FAIL test_grenade_manual_val: ${fails.length} problem(s)`);
	fails.forEach((f) => console.log("  " + f));
	process.exit(1);
}
console.log(`PASS test_grenade_manual_val: a new manual grenade fills Val at each of ${touches.length} first touches, on open, and through M-32 and back`);
