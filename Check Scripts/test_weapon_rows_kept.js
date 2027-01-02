#!/usr/bin/env node
/* test_weapon_rows_kept.js — a weapon row keeps its weapon when its skill's value changes, and an emptied preset select shows its placeholder
 * (Todo 198, 2027-01-01, found in Kameron's item 56 sandbox).
 *
 * Roll20 fires change: for a field whose value references an attribute when that attribute changes. A weapon row's skill select holds
 * "@{firearms_rifle_mdr}", so raising Firearms (Rifle) ran the skill watcher on every rifle row and emptied it. Roll20 then set each preset
 * select to "", which matched the disabled separators as well as the placeholder: the last one showed ("── Tranquilizer ──"), and jQuery reads
 * a select on a disabled option as null, which broke the row's next roll. Executes the whole worker under stub Roll20 globals.
 *
 *   K  kept       a skill event on an unchanged skill leaves the weapon, mods, ammunition, Impale box and mode, on a repeating row, weapon1 and a
 *                 manual row, with the class stored or not, and still refreshes the shown skill value
 *   C  cleared    switching to another skill empties the row, as before, and a row with no weapon is emptied on a switch too
 *   S  selects    no disabled option is empty or shares another option's value with the placeholder, and every select that has separators has one
 *                 enabled empty placeholder
 *
 * Usage: node test_weapon_rows_kept.js ghost_of_arcadia.html
 */
const fs = require("fs");
const nodePath = require("path");
const say = console.log.bind(console);
console.log = () => {};
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const html = fs.readFileSync(htmlPath, "utf8").replace(/\r/g, "");
const TRANS = JSON.parse(fs.readFileSync(nodePath.join(nodePath.dirname(htmlPath), "translation.json"), "utf8"));
const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const markup = html.slice(0, html.indexOf('<script type="text/worker">')).replace(/<!--[\s\S]*?-->/g, "");
const fails = [];
const eq = (name, got, want) => { if (JSON.stringify(got) !== JSON.stringify(want)) fails.push(`${name} — got ${JSON.stringify(got)} want ${JSON.stringify(want)}`); };
let STORE = {};
const HANDLERS = [];
Object.assign(globalThis, {
	on: (ev, fn) => String(ev).split(/\s+/).forEach((e) => HANDLERS.push([ e, fn ])),
	getAttrs: (keys, cb) => cb(Object.fromEntries(keys.map((k) => [ k, STORE[k] !== undefined ? STORE[k] : "" ]))),
	setAttrs: (obj, opt, cb) => { Object.keys(obj).forEach((k) => { STORE[k] = String(obj[k]); }); const done = typeof opt === "function" ? opt : cb; if (done) done(); },
	getSectionIDs: (s, cb) => cb([]), removeRepeatingRow() {}, generateRowID: () => "-x", getTranslationByKey: (k) => TRANS[k], startRoll() {}, finishRoll() {},
});
try { new Function(worker + "\n;registerWeaponManualWatchers();")(); } catch (e) { say(`FAIL — worker threw at load: ${e.message}`); process.exit(1); }
const fire = (attr, value) => {
	if (value !== undefined) STORE[attr] = value;
	const m = attr.match(/^(repeating_[a-z]+)_(-[^_]+)_(.+)$/);
	const token = m ? `change:${m[1]}:${m[3]}` : `change:${attr}`;
	HANDLERS.filter(([ e ]) => e === token).forEach(([ , fn ]) => fn({ sourceAttribute: attr, newValue: STORE[attr], sourceType: "player" }));
};
const P = "repeating_weaponsmdr_-a_", M = "repeating_weaponmanual_-m_";
const SCOPES = {
	repeating: { skill: P + "weaponskill_mdr", cls: P + "weapon_skill_class_mdr", shown: P + "weaponskill_mdr_display", preset: (s) => `${P}weapon_preset_${s}_mdr`,
		own: { [P + "weapon_optics_mdr"]: "reflex", [P + "weapon_ammo_type_mdr"]: "ap_rounds", [P + "weapon_mode_mdr"]: "bf", [P + "attack_impale_checkbox"]: "0" }, damage: P + "weapondamage_mdr" },
	weapon1: { skill: "weapon1_skill_mdr", cls: "weapon1_skill_class", shown: "weapon1_skill_mdr_display", preset: (s) => `weapon1_mdr_weapon_preset_${s}`,
		own: { weapon1_mdr_optics: "reflex", weapon1_mdr_ammo_type: "ap_rounds", weapon1_mdr_mode: "bf", roll_weapon1_mdr_attack_impale_checkbox: "0" }, damage: "weapon1_mdr_damage" },
};
Object.entries(SCOPES).forEach(([ scope, x ]) => {
	const start = (cls) => {
		STORE = { firearms_rifle_mdr: "40", heavy_weapons_mdr: "15" };
		fire(x.skill, "@{firearms_rifle_mdr}");
		fire(x.preset("rifle"), "talon_s13_recon");
		Object.assign(STORE, x.own);
		if (!cls) STORE[x.cls] = "";
	};
	const held = () => [ STORE[x.preset("rifle")], STORE[x.damage], ...Object.keys(x.own).map((k) => STORE[k]) ];
	const want = [ "talon_s13_recon", "1d8+2", ...Object.values(x.own) ];
	[ true, false ].forEach((cls) => {
		start(cls); STORE.firearms_rifle_mdr = "55"; fire(x.skill);
		eq(`K1 ${scope} raising the skill keeps the row (class ${cls ? "stored" : "missing"})`, held(), want);
		eq(`K2 ${scope} the class and the shown value follow`, [ STORE[x.cls], STORE[x.shown] ], [ "skill-rifle", "55" ]);
	});
	start(true); fire(x.skill, "@{heavy_weapons_mdr}");
	eq(`C1 ${scope} another skill empties the row`, [ STORE[x.preset("rifle")], STORE[x.damage], STORE[x.cls] ], [ "", "", "skill-heavy" ]);
	STORE = { [x.skill]: "@{firearms_rifle_mdr}", [x.cls]: "skill-rifle", [x.damage]: "1d6" }; fire(x.skill);
	eq(`K3 ${scope} a typed row with no weapon is kept`, STORE[x.damage], "1d6");
	fire(x.skill, "@{heavy_weapons_mdr}");
	eq(`C2 ${scope} and emptied on a switch`, STORE[x.damage], "");
});
STORE = { firearms_rifle_mdr: "40", heavy_weapons_mdr: "15" };
fire(M + "weaponskill_mdr", "@{firearms_rifle_mdr}");
Object.assign(STORE, { [M + "weapon_optics_mdr"]: "reflex", [M + "weapon_ammo_type_mdr"]: "ap_rounds", firearms_rifle_mdr: "55" });
fire(M + "weaponskill_mdr");
eq("K4 a manual row keeps its mods and ammunition and shows the new value", [ "weapon_optics_mdr", "weapon_ammo_type_mdr", "weaponskill_mdr_display" ].map((k) => STORE[M + k]), [ "reflex", "ap_rounds", "55" ]);
fire(M + "weaponskill_mdr", "@{heavy_weapons_mdr}");
eq("C3 another skill resets them", [ "weapon_optics_mdr", "weapon_ammo_type_mdr", "weapon_category_mdr" ].map((k) => STORE[M + k]), [ "", "standard", "heavy" ]);

let withSeps = 0;
[ ...markup.matchAll(/<select\b[^>]*?name="attr_([^"]+)"[^>]*>([\s\S]*?)<\/select>/g) ].forEach(([ , name, body ]) => {
	const opts = [ ...body.matchAll(/<option\b([^>]*)>/g) ].map((o) => ({ v: (o[1].match(/value="([^"]*)"/) || [])[1], dis: /\bdisabled\b/.test(o[1]), sep: /data-i18n="select_sep_/.test(o[1]) }));
	if (!opts.some((o) => o.sep && o.dis)) return;
	withSeps++;
	eq(`S1 ${name}: every separator is value="sep", so no stored value selects it`, opts.filter((o) => o.dis && (o.sep ? o.v !== "sep" : !o.v || o.v === "sep")).length, 0);
	eq(`S2 ${name}: one enabled empty placeholder, first`, [ opts.filter((o) => o.v === "").length, opts[0].v, opts[0].dis ], [ 1, "", false ]);
});
if (withSeps < 40) fails.push(`S0 only ${withSeps} selects with separators found`);
if (fails.length) { say(`FAIL — ${fails.length}:`); fails.forEach((f) => say("   " + f)); process.exit(1); }
say("PASS — a weapon row keeps its weapon when its skill's value changes, and an emptied preset select shows its placeholder");
