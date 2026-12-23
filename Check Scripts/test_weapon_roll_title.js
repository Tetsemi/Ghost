#!/usr/bin/env node
/*
 * Ghost of Arcadia — a repeating weapon row's chat card always has a title (Todo 119, Kameron's sandbox, 2026-12-23).
 *
 * The weapon rows titled their attack card with the weapon name, so a row with no name (an Unarmed row, which has no
 * presets, or any manual row left unnamed) rolled a card with no title. Kameron ruled the fallback: the skill's roll
 * label ("Unarmed Roll"), as the static Unarmed row titles its card. The rows now roll @{weapon_roll_title_mdr}, written
 * by weaponRollTitle through the name, skill and preset watchers and on sheet open.
 *
 * This test executes the worker with queued callbacks and change dispatch (a write that changes nothing, or a silent
 * one, dispatches nothing), and fails
 * if: a roll button of either section titles its card with anything but @{weapon_roll_title_mdr}, or a section lacks
 * the hidden input; any weapon skill option gives an empty title; an Unarmed row, a preset row, a deselected preset, a
 * manual row's typed or cleared name, or a row opened with no stored title ends with the wrong title.
 *
 * Usage: node test_weapon_roll_title.js ghost_of_arcadia.html [ghost_of_arcadia.css] [translation.json]
 */
const fs = require("fs");
const path = require("path");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
/* gate.sh passes the stylesheet as the second argument; translation.json is read from beside the sheet unless named. */
const trPath = process.argv.slice(3).find((a) => /\.json$/.test(a)) || path.join(path.dirname(htmlPath), "translation.json");
const html = fs.readFileSync(htmlPath, "utf8");
const tr = JSON.parse(fs.readFileSync(trPath, "utf8"));
const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); };

/* Markup */
const markup = html.slice(0, html.indexOf('<script type="text/worker">')).replace(/<!--[\s\S]*?-->/g, "");
const skillOptions = new Set();
for (const section of ["repeating_weaponsmdr", "repeating_weaponmanual"]) {
	const body = (markup.match(new RegExp(`<fieldset class="${section}">([\\s\\S]*?)</fieldset>`)) || [])[1] || "";
	check(body, `${section}: fieldset not found`);
	check(/<input type="hidden" name="attr_weapon_roll_title_mdr"/.test(body), `${section}: no hidden attr_weapon_roll_title_mdr input`);
	const btns = [...body.matchAll(/<button\b[^>]*type="roll"[^>]*>/g)].map((m) => m[0]);
	check(btns.length === 2, `${section}: expected 2 roll buttons, found ${btns.length}`);
	btns.forEach((b) => {
		const t = (b.match(/\{\{name=([^}]*\}?)\}\}/) || [])[1];
		check(t === "@{weapon_roll_title_mdr}", `${section} ${(b.match(/name="([^"]*)"/) || [])[1]}: card title is ${t}, not @{weapon_roll_title_mdr}`);
	});
	const sel = (body.match(/<select name="attr_weaponskill_mdr">([\s\S]*?)<\/select>/) || [])[1] || "";
	[...sel.matchAll(/<option value="([^"]+)"/g)].forEach((m) => skillOptions.add(m[1]));
}
check(skillOptions.size >= 9, `only ${skillOptions.size} weapon skill options found`);

/* Worker */
const js = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const quiet = { log: console.log, warn: console.warn };
console.log = () => {}; console.warn = () => {};
const H = {}; let S = {}; const q = []; const rows = { repeating_weaponsmdr: [], repeating_weaponmanual: [] };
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
	getTranslationByKey: (k) => tr[k] || false, getTranslationLanguage: () => "en", setTranslation() {},
	startRoll() {}, finishRoll() {},
});
const exported = new Function(js + "\n;return { weaponRollTitle: typeof weaponRollTitle === \"function\" ? weaponRollTitle : undefined };")();
const weaponRollTitle = exported.weaponRollTitle;
let maxDrain = 0;
const drain = () => { let n = 0; while (q.length && n < 200000) { q.shift()(); n++; } maxDrain = Math.max(maxDrain, n); if (q.length) fails.push(`the callback queue did not drain (${q.length} left)`); };
const player = (k, v) => { S[k] = v; dispatch(k, v, "player"); drain(); };
const title = (sec, id) => S[`${sec}_${id}_weapon_roll_title_mdr`];

check(typeof weaponRollTitle === "function", "weaponRollTitle is not a top-level function");
if (typeof weaponRollTitle === "function") {
	skillOptions.forEach((ref) => {
		const t = weaponRollTitle("", ref);
		check(/ Roll$/.test(t || ""), `skill ${ref}: blank-name title is "${t}", not a roll label`);
	});
	check(weaponRollTitle("", "") === tr["archery-r-txt"], `a skill select with nothing stored gives "${weaponRollTitle("", "")}", not the Archery roll label it rolls`);
	check(weaponRollTitle("  Fists  ", "@{unarmed_mdr}") === "Fists", "a typed name is not used, trimmed, as the title");
}

/* Sheet open: one preset section row with Unarmed and no title, one manual row named and one blank */
const W = "repeating_weaponsmdr", M = "repeating_weaponmanual";
rows[W] = ["-w1"]; rows[M] = ["-m1", "-m2"];
Object.assign(S, {
	unarmed_mdr: "45", throw_mdr: "35", archery_mdr: "20",
	[`${W}_-w1_weaponskill_mdr`]: "@{unarmed_mdr}",
	[`${M}_-m1_weaponskill_mdr`]: "@{melee_weapons_mdr}", [`${M}_-m1_weaponname_mdr`]: "Stun Baton",
	[`${M}_-m2_weaponskill_mdr`]: "@{throw_mdr}",
});
(H["sheet:opened"] || []).forEach((h) => h({}));
drain();
check(title(W, "-w1") === "Unarmed Roll", `on open, an Unarmed row with no title gets "${title(W, "-w1")}", not "Unarmed Roll"`);
check(title(M, "-m1") === "Stun Baton", `on open, a named manual row gets "${title(M, "-m1")}", not its name`);
check(title(M, "-m2") === "Throw Roll", `on open, an unnamed manual Throw row gets "${title(M, "-m2")}", not "Throw Roll"`);

/* Preset section: switch to Throw, pick a preset, deselect it, switch to Unarmed */
player(`${W}_-w1_weaponskill_mdr`, "@{throw_mdr}");
check(title(W, "-w1") === "Throw Roll", `switching a row to Throw titles it "${title(W, "-w1")}", not "Throw Roll"`);
player(`${W}_-w1_weapon_preset_throw_mdr`, "throwing_knife");
const knife = tr["weapon_throwing_knife-u"];
check(title(W, "-w1") === knife, `picking the Throwing Knife titles the row "${title(W, "-w1")}", not "${knife}"`);
player(`${W}_-w1_weapon_preset_throw_mdr`, "");
check(title(W, "-w1") === "Throw Roll", `deselecting the preset titles the row "${title(W, "-w1")}", not "Throw Roll"`);
player(`${W}_-w1_weapon_preset_throw_mdr`, "throwing_knife");
player(`${W}_-w1_weaponskill_mdr`, "@{unarmed_mdr}");
check(title(W, "-w1") === "Unarmed Roll", `switching a Throwing Knife row to Unarmed titles it "${title(W, "-w1")}", not "Unarmed Roll"`);

/* Manual section: type a name, clear it, change the skill */
player(`${M}_-m2_weaponname_mdr`, "Brick");
check(title(M, "-m2") === "Brick", `typing a manual row's name titles it "${title(M, "-m2")}", not the name`);
player(`${M}_-m2_weaponname_mdr`, "");
check(title(M, "-m2") === "Throw Roll", `clearing a manual row's name titles it "${title(M, "-m2")}", not "Throw Roll"`);
player(`${M}_-m2_weaponskill_mdr`, "@{firearms_handgun_mdr}");
check(title(M, "-m2") === tr["firearms_hg-r-txt"], `switching an unnamed manual row to Handgun titles it "${title(M, "-m2")}", not "${tr["firearms_hg-r-txt"]}"`);

console.log = quiet.log; console.warn = quiet.warn;
if (fails.length) {
	console.log(`FAIL test_weapon_roll_title: ${fails.length} problem(s)`);
	fails.forEach((f) => console.log("  " + f));
	process.exit(1);
}
console.log(`PASS test_weapon_roll_title: both weapon sections title their cards by name or skill roll label (${skillOptions.size} skills, open, preset, deselect, manual name)`);
