#!/usr/bin/env node
/*
 * Ghost of Arcadia — every weapon and grenade attack card has a title (Todos 119 and 120, Kameron, 2026-12-23).
 *
 * The weapon rows titled their attack card with the weapon name, so a row with no name (an Unarmed row, which has no
 * presets, or any manual row left unnamed) rolled a card with no title. Kameron ruled the fallback: the skill's roll
 * label ("Unarmed Roll"), as the static Unarmed row titles its card. The rows now roll @{weapon_roll_title_mdr}, written
 * by weaponRollTitle through the name, skill and preset watchers and on sheet open. Item 120 gave the static weapon1 row
 * the same fallback (@{weapon1_mdr_roll_title}, written by refreshWeapon1Summary) and the two grenade sections
 * "Grenade (Throw)" or "Grenade (M-32)" by Delivery (@{grenade_roll_title_mdr}, written by grenadeRollTitle from the
 * preset apply, the manual row's recompute and on open).
 *
 * This test executes the worker with queued callbacks and change dispatch (a write that changes nothing, or a silent
 * one, dispatches nothing), and fails
 * if: a roll button of a weapon or grenade section, or of the weapon1 row, titles its card with anything but its title
 * attr, or the title attr is not declared beside it; any weapon skill option gives an empty title; an Unarmed row, a
 * preset row, a deselected preset, a manual row's typed or cleared name, a grenade's delivery switch, or a row opened
 * with no stored title ends with the wrong title.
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
const fieldset = (section) => (markup.match(new RegExp(`<fieldset class="${section}">([\\s\\S]*?)</fieldset>`)) || [])[1] || "";
const titled = [
	["repeating_weaponsmdr", "weapon_roll_title_mdr", 3],	/* the two attacks and the setup warning card (Todo 7) */
	["repeating_weaponmanual", "weapon_roll_title_mdr", 3],	/* the two attacks and the setup warning card (Todo 7) */
	["repeating_grenadesmdr", "grenade_roll_title_mdr", 2],	/* the attack and the placement check of a charge placed by hand (Todo 167) */
	["repeating_grenademanual", "grenade_roll_title_mdr", 2],	/* the attack and the placement check of a charge placed by hand (Todo 167) */
];
for (const [section, attr, count] of titled) {
	const body = fieldset(section);
	check(body, `${section}: fieldset not found`);
	check(new RegExp(`<input type="hidden" name="attr_${attr}"`).test(body), `${section}: no hidden attr_${attr} input`);
	const btns = [...body.matchAll(/<button\b[^>]*type="roll"[^>]*>/g)].map((m) => m[0]);
	check(btns.length === count, `${section}: expected ${count} roll button(s), found ${btns.length}`);
	btns.forEach((b) => {
		const t = (b.match(/\{\{name=(.*?\}?)\}\}(?!\})/) || [])[1];
		/* a placement check names itself before the row's title (Todo 167) */
		const want = /sheet-roll-grenade-place/.test(b) ? `^{grenade_place-u}: @{${attr}}` : `@{${attr}}`;
		check(t === want, `${section} ${(b.match(/name="([^"]*)"/) || [])[1]}: card title is ${t}, not ${want}`);
	});
	const sel = (body.match(/<select name="attr_weaponskill_mdr">([\s\S]*?)<\/select>/) || [])[1] || "";
	[...sel.matchAll(/<option value="([^"]+)"/g)].forEach((m) => skillOptions.add(m[1]));
}
check(/<input type="hidden" name="attr_weapon1_mdr_roll_title"/.test(markup), "weapon1: no hidden attr_weapon1_mdr_roll_title input");
["roll_weapon1_mdr_attack_noimpale", "roll_weapon1_mdr_attack_impale"].forEach((n) => {
	const b = (markup.match(new RegExp(`<button\\b[^>]*name="${n}"[^>]*>`)) || [""])[0];
	const t = (b.match(/\{\{name=([^}]*\}?)\}\}/) || [])[1];
	check(t === "@{weapon1_mdr_roll_title}", `weapon1 ${n}: card title is ${t}, not @{weapon1_mdr_roll_title}`);
});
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
const exported = new Function(js + "\n;return { weaponRollTitle: typeof weaponRollTitle === \"function\" ? weaponRollTitle : undefined, grenadeRollTitle: typeof grenadeRollTitle === \"function\" ? grenadeRollTitle : undefined };")();
const grenadeRollTitle = exported.grenadeRollTitle;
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
const W = "repeating_weaponsmdr", M = "repeating_weaponmanual", G = "repeating_grenadesmdr", GM = "repeating_grenademanual";
rows[W] = ["-w1"]; rows[M] = ["-m1", "-m2"]; rows[G] = ["-g1"]; rows[GM] = ["-n1", "-n2"];
Object.assign(S, {
	unarmed_mdr: "45", throw_mdr: "35", archery_mdr: "20",
	[`${W}_-w1_weaponskill_mdr`]: "@{unarmed_mdr}",
	[`${M}_-m1_weaponskill_mdr`]: "@{melee_weapons_mdr}", [`${M}_-m1_weaponname_mdr`]: "Stun Baton",
	[`${M}_-m2_weaponskill_mdr`]: "@{throw_mdr}",
	weapon1_skill_mdr: "@{unarmed_mdr}",
	[`${GM}_-n1_grenade_name_mdr`]: "Pipe Bomb",
	[`${GM}_-n2_grenade_delivery_mdr`]: "m32", [`${GM}_-n2_grenade_m32_eligible_mdr`]: "1",
});
(H["sheet:opened"] || []).forEach((h) => h({}));
drain();
check(title(W, "-w1") === "Unarmed Roll", `on open, an Unarmed row with no title gets "${title(W, "-w1")}", not "Unarmed Roll"`);
check(title(M, "-m1") === "Stun Baton", `on open, a named manual row gets "${title(M, "-m1")}", not its name`);
check(title(M, "-m2") === "Throw Roll", `on open, an unnamed manual Throw row gets "${title(M, "-m2")}", not "Throw Roll"`);
const gTitle = (sec, id) => S[`${sec}_${id}_grenade_roll_title_mdr`];
const GT = tr["grenade_roll_title_throw-u"], GM32 = tr["grenade_roll_title_m32-u"];
check(GT === "Grenade (Throw)" && GM32 === "Grenade (M-32)", "translation.json lacks grenade_roll_title_throw-u / grenade_roll_title_m32-u as ruled");
check(S.weapon1_mdr_roll_title === "Unarmed Roll", `on open, the weapon1 row set to Unarmed with no preset gets "${S.weapon1_mdr_roll_title}", not "Unarmed Roll"`);
check(gTitle(G, "-g1") === GT, `on open, a grenade row with no preset gets "${gTitle(G, "-g1")}", not "${GT}"`);
check(gTitle(GM, "-n1") === "Pipe Bomb", `on open, a named manual grenade gets "${gTitle(GM, "-n1")}", not its name`);
check(gTitle(GM, "-n2") === GM32, `on open, an unnamed manual M-32 grenade gets "${gTitle(GM, "-n2")}", not "${GM32}"`);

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

/* weapon1: a preset, then cleared */
player("weapon1_skill_mdr", "@{firearms_handgun_mdr}");
check(S.weapon1_mdr_roll_title === tr["firearms_hg-r-txt"], `switching weapon1 to Handgun titles it "${S.weapon1_mdr_roll_title}", not "${tr["firearms_hg-r-txt"]}"`);
player("weapon1_mdr_weapon_preset_handgun", "corvus_flatline");
const corvus = tr["weapon_corvus_flatline-u"];
check(corvus && S.weapon1_mdr_roll_title === corvus, `picking Corvus 'Flatline' on weapon1 titles it "${S.weapon1_mdr_roll_title}", not "${corvus}"`);
player("weapon1_mdr_weapon_preset_handgun", "");
check(S.weapon1_mdr_roll_title === tr["firearms_hg-r-txt"], `clearing weapon1's preset titles it "${S.weapon1_mdr_roll_title}", not "${tr["firearms_hg-r-txt"]}"`);

/* Grenade preset section: pick, switch delivery, clear */
const click = (sec, id, btn) => { (H[`clicked:${sec}:${btn}`] || []).forEach((h) => h({ sourceAttribute: `${sec}_${id}_${btn}`, triggerName: `clicked:${sec}:${btn}` })); drain(); };
player(`${G}_-g1_grenade_preset_mdr`, "emp_grenade");
const emp = tr["explosive_emp_grenade-u"];
check(gTitle(G, "-g1") === emp, `picking the EMP Grenade titles the row "${gTitle(G, "-g1")}", not "${emp}"`);
click(G, "-g1", "grenade-delivery-m32");
check(S[`${G}_-g1_grenade_delivery_mdr`] === "m32" && gTitle(G, "-g1") === emp, `an EMP Grenade switched to M-32 titles the row "${gTitle(G, "-g1")}", not its name`);
player(`${G}_-g1_grenade_preset_mdr`, "");
check(gTitle(G, "-g1") === GM32, `clearing an M-32 grenade's preset titles the row "${gTitle(G, "-g1")}", not "${GM32}"`);
click(G, "-g1", "grenade-delivery-throw");
check(gTitle(G, "-g1") === GT, `switching an empty grenade row to Throw titles it "${gTitle(G, "-g1")}", not "${GT}"`);

/* Grenade manual section: delivery buttons, eligibility, name */
player(`${GM}_-n1_grenade_name_mdr`, "");
check(gTitle(GM, "-n1") === GT, `clearing a manual grenade's name titles it "${gTitle(GM, "-n1")}", not "${GT}"`);
player(`${GM}_-n1_grenade_m32_eligible_mdr`, "1");
click(GM, "-n1", "grenade-delivery-m32");
check(gTitle(GM, "-n1") === GM32, `switching an unnamed manual grenade to M-32 titles it "${gTitle(GM, "-n1")}", not "${GM32}"`);
player(`${GM}_-n1_grenade_name_mdr`, "Smoke Can");
check(gTitle(GM, "-n1") === "Smoke Can", `typing a manual grenade's name titles it "${gTitle(GM, "-n1")}", not the name`);
player(`${GM}_-n1_grenade_name_mdr`, "");
player(`${GM}_-n1_grenade_m32_eligible_mdr`, "0");
check(gTitle(GM, "-n1") === GT, `unticking M-32 Compatible on an unnamed M-32 grenade titles it "${gTitle(GM, "-n1")}", not "${GT}"`);

console.log = quiet.log; console.warn = quiet.warn;
if (fails.length) {
	console.log(`FAIL test_weapon_roll_title: ${fails.length} problem(s)`);
	fails.forEach((f) => console.log("  " + f));
	process.exit(1);
}
console.log(`PASS test_weapon_roll_title: weapon cards title by name or skill roll label (${skillOptions.size} skills, both sections and weapon1), grenade cards by name or Grenade (Throw/M-32), on open and after every change`);
