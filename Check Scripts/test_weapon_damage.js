#!/usr/bin/env node
/* test_weapon_damage.js — weapon damage by firing mode, critical damage, and the Impale box (Todo 56, 2027-01-01).
 *
 * Volume II, Automatic Fire Damage and Critical Hits and Impaling Hits: Burst rolls the weapon's base damage twice and Full Auto three times,
 * as separate dice; the Damage Bonus is added once; an Impaling critical adds the base maximum once, a Non-Impaling one maximizes every copy.
 * The sheet rolled one copy and multiplied its total, and the machine guns multiplied a total that was already final. Executes the whole worker
 * under stub Roll20 globals and works out the real roll buttons' formulas from the attributes it wrote.
 *
 *   I  data       every weapon says whether it impales: no shotgun, blunt or improvised weapon, Hush weapon, rocket, plasma or fragment weapon does
 *   D  damage     lowest and highest roll of each button's Damage row and its critical row, in both button forms, on a repeating row, weapon1 and
 *                 a manual row: the book's printed examples, the machine guns' final totals, the Damage Bonus once, a stepped-down die
 *   P  pick       picking a weapon sets the Impale box and the button shown, and stamps the row; clearing it clears both
 *   O  open       a row from before the stamp takes the box once and each changed field, a typed value included, with one Change Log line per
 *                 change; the next open writes no line and leaves a box the player changed; the mode follows a mode list that lost it
 *   R  revisions  every field a weapon revision names reaches an owned row, and every old value differs from the value after it
 *   M  markup     each damage formula reads the three effective parts; no formula multiplies a rolled total; Unarmed has no Impale box
 *
 * Usage: node test_weapon_damage.js ghost_of_arcadia.html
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
const check = (name, ok, detail) => { if (!ok) fails.push(`${name}${detail ? ` — ${detail}` : ""}`); };
const eq = (name, got, want) => check(name, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);

/* ── stubs ────────────────────────────────────────────────────────────── */
let STORE = {}, NEXT = 0;
const HANDLERS = [];
const on = (ev, fn) => String(ev).split(/\s+/).forEach((e) => HANDLERS.push([ e, fn ]));
const getAttrs = (keys, cb) => { const out = {}; keys.forEach((k) => { out[k] = STORE[k] !== undefined ? STORE[k] : ""; }); cb(out); };
const setAttrs = (obj, opt, cb) => { Object.keys(obj).forEach((k) => { STORE[k] = String(obj[k]); }); const done = typeof opt === "function" ? opt : cb; if (typeof done === "function") done(); };
const getSectionIDs = (s, cb) => { const sec = s.startsWith("repeating_") ? s : `repeating_${s}`; cb([ ...new Set(Object.keys(STORE).filter((k) => k.startsWith(`${sec}_`)).map((k) => k.slice(sec.length + 1).split("_")[0])) ]); };
Object.assign(globalThis, { on, getAttrs, setAttrs, getSectionIDs, removeRepeatingRow() {}, generateRowID: () => `-log${String(++NEXT).padStart(4, "0")}`, getTranslationByKey: (k) => TRANS[k], startRoll() {}, finishRoll() {} });
let W;
try { W = new Function(worker + "\nreturn { weaponDataMap, weaponRevisionWriters, weaponRevisionFields, initWeaponComputedAttrs, initWeapon1ModButtons, initWeaponManualAttrs, weaponPresetSlotBySkill, registerWeaponManualWatchers };")(); }
catch (e) { say(`FAIL — worker threw at load: ${e.message}`); process.exit(1); }
try { W.registerWeaponManualWatchers(); } catch (e) { /* only the manual rows need it; D fails below if it did not run */ }
const MAP = W.weaponDataMap;
const fire = (attr, value) => {
	STORE[attr] = value;
	const m = attr.match(/^(repeating_[a-z-]+)_(-[^_]+)_(.+)$/);
	const token = m ? `change:${m[1]}:${m[3]}` : `change:${attr}`;
	HANDLERS.filter(([ e ]) => e === token).forEach(([ , fn ]) => fn({ sourceAttribute: attr, newValue: value, sourceType: "player" }));
};
const P = "repeating_weaponsmdr_-a_", M = "repeating_weaponmanual_-m_";
const slot = (k) => W.weaponPresetSlotBySkill[MAP[k].skill];
const logs = () => Object.keys(STORE).filter((k) => /^repeating_changelog_.*_log_detail$/.test(k)).map((k) => STORE[k]);

/* ── the roll buttons, worked out ─────────────────────────────────────── */
const buttonOf = (name) => { const m = markup.match(new RegExp(`name="${name}" value="([^"]*)"`)); return m ? m[1] : ""; };
const BUTTONS = {
	repeating: { no: buttonOf("roll_weaponskill_mdr_check_noimpale"), yes: buttonOf("roll_weaponskill_mdr_check_impale"), prefix: P, db: "weapondb_mdr" },
	weapon1:   { no: buttonOf("roll_weapon1_mdr_attack_noimpale"), yes: buttonOf("roll_weapon1_mdr_attack_impale"), prefix: "", db: "weapon1_mdr_db" },
	manual:    { no: buttonOf("roll_weaponmanual_noimpale"), yes: buttonOf("roll_weaponmanual_impale"), prefix: M, db: "weapondb_mdr" },
};
const formulaOf = (roll, prop) => {
	const at = roll.indexOf(`{{${prop}=[[`);
	if (at < 0) return "";
	let depth = 0;
	for (let i = at + prop.length + 3; i < roll.length; i++) {
		if (roll.startsWith("[[", i)) { depth++; i++; } else if (roll.startsWith("]]", i)) { depth--; i++; if (!depth) return roll.slice(at + prop.length + 3, i + 1); }
	}
	return "";
};
/* every die at its lowest (low) or its highest: a nested inline roll first, then the dice, then the arithmetic */
const valueOf = (formula, prefix, low) => {
	let s = formula;
	for (let i = 0; i < 4; i++) s = s.replace(/@\{([^}|]+)\}/g, (_, a) => (STORE[prefix + a] !== undefined ? STORE[prefix + a] : STORE[a] !== undefined ? STORE[a] : "MISSING_" + a));
	const calc = (x) => {
		const y = x.replace(/(\d+)d(\d+)/g, (_, n, size) => String(low ? Number(n) : n * size));
		if (!/^[\d\s+\-*/().a-z]*$/.test(y.replace(/floor|round/g, ""))) return NaN;
		try { return new Function("floor", "round", `return (${y});`)(Math.floor, Math.round); } catch (e) { return NaN; }
	};
	while (/\[\[[^\[\]]*\]\]/.test(s)) s = s.replace(/\[\[([^\[\]]*)\]\]/, (_, x) => String(calc(x)));
	return Number(s);
};
const span = (scope, form, prop) => { const b = BUTTONS[scope], f = formulaOf(b[form], prop); return f ? [ valueOf(f, b.prefix, true), valueOf(f, b.prefix, false) ] : "no formula"; };

/* ── I. which weapons impale ──────────────────────────────────────────── */
const KEYS = Object.keys(MAP);
eq("I1 every weapon says whether it impales", KEYS.filter((k) => typeof MAP[k].impaling !== "boolean"), []);
const NOT = [ "improvised_club", "improvised_weapon_pistol", "improvised_weapon_rifle", "stun_baton", "glass_bottle", "coreline_hush_tranq_rifle", "vexmod_hush_tranq_pistol",
	"arc_disruptor_rifle", "riftpiercer_rocket_launcher", "tempest_shard_scattergun", "veilcore_breach_cannon" ];
eq("I2 the weapons that do not impale: every shotgun and the named ones", KEYS.filter((k) => !MAP[k].impaling).sort(), KEYS.filter((k) => MAP[k].category === "shotgun").concat(NOT).sort());
eq("I3 damage is one readable base copy equal to its parts", KEYS.filter((k) => { const e = MAP[k], b = e.damage_bonus || 0; return e.damage !== `${e.num_dice}d${e.dice_size}${b ? (b > 0 ? "+" : "") + b : ""}`; }), []);
eq("I4 the machine guns hold one base copy (Support profiles)", [ "razorline_mg7_lmg", "vaultline_torchwall_hmg" ].map((k) => [ MAP[k].damage, MAP[k].mode.join("/"), MAP[k].mr ]), [ [ "1d10", "BF/FA", [ 0, 0 ] ], [ "1d10", "FA", [ 98, 100 ] ] ]);

/* ── D. the damage each button rolls ──────────────────────────────────── */
const MODE = { ss: "10", bf: "21", fa: "32" };
const setRow = (scope, n, d, b, mode, db = "+0") => {
	const p = { repeating: P + "weapon_effective_", manual: M + "weapon_effective_", weapon1: "weapon1_mdr_effective_" }[scope];
	STORE = { [p + "numdice"]: String(n), [p + "dicesize"]: String(d), [p + "bonus"]: String(b), damage_bonus: "1d4",
		[ scope === "weapon1" ? "weapon1_mdr_mode_num" : BUTTONS[scope].prefix + "weapon_mode_num_mdr" ]: MODE[mode], [BUTTONS[scope].prefix + BUTTONS[scope].db]: db };
};
Object.keys(BUTTONS).forEach((scope) => {
	const row = (label, args, want) => {
		setRow(scope, ...args);
		eq(`D1 ${scope} ${label}: damage, both buttons`, [ span(scope, "no", "damage"), span(scope, "yes", "damage"), span(scope, "yes", "basedamage") ], [ want[0], want[0], want[0] ]);
		eq(`D2 ${scope} ${label}: Impaling critical adds one base maximum`, span(scope, "yes", "extremedamage"), want[1]);
		eq(`D3 ${scope} ${label}: Non-Impaling critical maximizes every copy`, span(scope, "no", "extremedamage"), want[2]);
	};
	row("1d10 SS",         [ 1, 10, 0, "ss" ],                    [ [ 1, 10 ], [ 10, 10 ], [ 10, 10 ] ]);
	row("1d10 BF",         [ 1, 10, 0, "bf" ],                    [ [ 2, 20 ], [ 10, 10 ], [ 20, 20 ] ]);
	row("1d10 FA",         [ 1, 10, 0, "fa" ],                    [ [ 3, 30 ], [ 10, 10 ], [ 30, 30 ] ]);
	row("2d6+1 BF",        [ 2, 6, 1, "bf" ],                     [ [ 6, 26 ], [ 13, 13 ], [ 26, 26 ] ]);
	row("2d6+1 FA",        [ 2, 6, 1, "fa" ],                     [ [ 9, 39 ], [ 13, 13 ], [ 39, 39 ] ]);
	row("1d8 SS +1d4 DB",  [ 1, 8, 0, "ss", "+@{damage_bonus}" ], [ [ 2, 12 ], [ 8, 8 ], [ 9, 12 ] ]);
	row("1d10 FA +1d4 DB", [ 1, 10, 0, "fa", "+@{damage_bonus}" ], [ [ 4, 34 ], [ 10, 10 ], [ 31, 34 ] ]);
	setRow(scope, 1, 10, 0, "bf");
	check(`D4 ${scope}: Burst rolls two dice, not one doubled`, /\]\]d@\{/.test(formulaOf(BUTTONS[scope].no, "damage")) && !/\*\s*\(@\{[a-z0-9_]*_damage\}\)/.test(BUTTONS[scope].no + BUTTONS[scope].yes));
});

/* ── P. picking a weapon ──────────────────────────────────────────────── */
const pick = (k, scope) => fire(scope === "weapon1" ? `weapon1_mdr_weapon_preset_${slot(k)}` : `${P}weapon_preset_${slot(k)}_mdr`, k);
const box = (scope) => (scope === "weapon1" ? [ STORE.roll_weapon1_mdr_attack_impale_checkbox, STORE.attack_mode_toggle, STORE.weapon1_mdr_rev ] : [ STORE[P + "attack_impale_checkbox"], STORE[P + "attack_mode_toggle"], STORE[P + "weapon_rev_mdr"] ]);
const shown = (k, scope, mode) => {
	STORE = { weapondb_mdr: "+0", weapon1_mdr_db: "+0", [P + "weapondb_mdr"]: "+0" };
	pick(k, scope);
	if (mode) fire(scope === "weapon1" ? "weapon1_mdr_mode" : P + "weapon_mode_mdr", mode);
	const form = box(scope)[1] === "impale" ? "yes" : "no";
	return [ span(scope, form, "damage"), span(scope, form, "extremedamage") ];
};
[ "repeating", "weapon1" ].forEach((scope) => {
	STORE = {}; pick("talon_s13_recon", scope);
	eq(`P1 ${scope} a rifle ticks Impale, shows the Impale button and stamps the row`, box(scope), [ "1", "impale", "2027-01-01" ]);
	pick("ironbrand_riot_870", scope);
	eq(`P2 ${scope} a shotgun clears it`, box(scope).slice(0, 2), [ "0", "noimpale" ]);
	pick("talon_s13_recon", scope);
	fire(scope === "weapon1" ? "weapon1_mdr_weapon_preset_rifle" : P + "weapon_preset_rifle_mdr", "");
	eq(`P3 ${scope} clearing the weapon clears the box and the stamp`, box(scope), [ "0", "noimpale", "" ]);
	eq(`P4 ${scope} MG-7 BF is 2d10, critical +10`, shown("razorline_mg7_lmg", scope, "bf"), [ [ 2, 20 ], [ 10, 10 ] ]);
	eq(`P5 ${scope} MG-7 FA is 3d10, critical +10`, shown("razorline_mg7_lmg", scope, "fa"), [ [ 3, 30 ], [ 10, 10 ] ]);
	eq(`P6 ${scope} the Torchwall opens in FA at 3d10`, shown("vaultline_torchwall_hmg", scope), [ [ 3, 30 ], [ 10, 10 ] ]);
	eq(`P7 ${scope} a Burst shotgun rolls 6d6 and maximizes to 36`, shown("blackforge_splatterhawk", scope, "bf"), [ [ 6, 36 ], [ 36, 36 ] ]);
	eq(`P8 ${scope} the Recon in BF is 2d8+4, critical +10`, shown("talon_s13_recon", scope, "bf"), [ [ 6, 20 ], [ 10, 10 ] ]);
});

/* ── O. a weapon already owned ────────────────────────────────────────── */
const SCOPES = {
	repeating: { open: () => W.initWeaponComputedAttrs(), a: { damage: P + "weapondamage_mdr", malf: P + "weaponmalf_mdr", mode: P + "weapon_mode_mdr", num: P + "weapon_mode_num_mdr", avail: P + "weapon_modes_available_mdr", attacks: P + "weaponattacks_mdr", box: P + "attack_impale_checkbox", toggle: P + "attack_mode_toggle", rev: P + "weapon_rev_mdr", size: P + "weapon_effective_dicesize", n: P + "weapon_effective_numdice", cap: P + "weapon_cap_rating_mdr", base: P + "weapon_modes_base_mdr", ammo: P + "weapon_ammo_type_mdr", barrel: P + "weapon_barrel_mdr" }, preset: (k) => `${P}weapon_preset_${slot(k)}_mdr` },
	weapon1:   { open: () => W.initWeapon1ModButtons(), a: { damage: "weapon1_mdr_damage", malf: "weapon1_mdr_malf", mode: "weapon1_mdr_mode", num: "weapon1_mdr_mode_num", avail: "weapon1_mdr_modes_available", attacks: "weapon1_mdr_attacks", box: "roll_weapon1_mdr_attack_impale_checkbox", toggle: "attack_mode_toggle", rev: "weapon1_mdr_rev", size: "weapon1_mdr_effective_dicesize", n: "weapon1_mdr_effective_numdice", cap: "weapon1_mdr_cap_rating", base: "weapon1_mdr_modes_base", ammo: "weapon1_mdr_ammo_type", barrel: "weapon1_mdr_barrel" }, preset: (k) => `weapon1_mdr_weapon_preset_${slot(k)}` },
};
Object.entries(SCOPES).forEach(([ scope, { open, a, preset } ]) => {
	const torch = { [preset("vaultline_torchwall_hmg")]: "vaultline_torchwall_hmg", [a.damage]: "3d10", [a.malf]: "00", [a.mode]: "bf", [a.avail]: "bf fa", [a.base]: "bf fa", [a.attacks]: "BF/FA", [a.cap]: "belt_15", [a.ammo]: "ap_rounds", [a.barrel]: "" };
	STORE = { ...torch }; open();
	eq(`O1 ${scope} an owned Torchwall takes the book's damage, MR and mode`, [ "damage", "malf", "mode", "num", "base", "avail", "attacks", "n", "size" ].map((x) => STORE[a[x]]), [ "1d10", "98-100", "fa", "32", "fa", "fa", "FA", "1", "10" ]);
	eq(`O2 ${scope} its Impale box is set and the row stamped; its ammo is left`, [ STORE[a.box], STORE[a.toggle], STORE[a.rev], STORE[a.ammo] ], [ "1", "impale", "2027-01-02", "ap_rounds" ]);
	eq(`O3 ${scope} one line for the box and one for each revision`, logs().sort(), [ "Damage 3d10 → 1d10; Mode BF/FA → FA; Malf 00 → 98-100", "Weapon Traits Tripod Required, Suppression, AP (2) Heavy → Tripod Required, Suppression, Armor Defeat", TRANS["changelog_detail_impale_on-u"] ].sort());
	fire(a.box, "0");
	open();
	eq(`O4 ${scope} the next open logs nothing and keeps the player's box`, [ logs().length, STORE[a.box], STORE[a.toggle] ], [ 3, "0", "noimpale" ]);
	STORE = { ...torch, [a.damage]: "4d6" }; open();
	eq(`O5 ${scope} a typed value is overwritten too (ruled 2027-01-01)`, STORE[a.damage], "1d10");
	STORE = { [preset("ironbrand_riot_870")]: "ironbrand_riot_870", [a.damage]: "5d6", [a.box]: "1", [a.toggle]: "impale", [a.cap]: "tracked_5" }; open();
	eq(`O6 ${scope} a shotgun's box is cleared and logged; an unchanged field keeps the typed value`, [ STORE[a.box], STORE[a.toggle], STORE[a.damage], logs() ], [ "0", "noimpale", "5d6", [ TRANS["changelog_detail_impale_off-u"] ] ]);
	STORE = {}; fire(preset("vaultline_torchwall_hmg"), "vaultline_torchwall_hmg"); open();
	eq(`O7 ${scope} a fresh pick is not logged on open`, logs(), []);
	STORE = { [a.damage]: "1d6", [a.box]: "1", [a.toggle]: "impale" }; open();
	eq(`O8 ${scope} a row with no weapon is left alone`, [ STORE[a.box], STORE[a.rev] || "", logs() ], [ "1", "", [] ]);
});
STORE = { [M + "weapon_effective_numdice"]: "0", [M + "weapon_effective_dicesize"]: "0", [M + "weapon_effective_bonus"]: "0" }; W.initWeaponManualAttrs();
eq("O10 a typed row with no readable damage loses its stored d0 on open", STORE[M + "weapon_effective_dicesize"], "1");
check("O9 the Weapon area is labelled", TRANS["changelog_area_weapon-u"] === "Weapon");

/* ── R. revisions ─────────────────────────────────────────────────────── */
/* fields the two init functions write from the entry on every open, so a revision of one reaches its owner without a writer */
const ON_OPEN = [ "ap", "cost", "setup", "traits" ];
/* a field no attr holds: only the Change Log shows it */
const LOG_ONLY = [ "damage_type" ];
const SHARED_LABELS = [ "cost", "rarity" ];		/* gearRevisionField labels these for every section */
KEYS.forEach((k) => (MAP[k].revisions || []).forEach((r, i, all) => {
	check(`R1 ${k} revision is dated`, /^\d{4}-\d{2}-\d{2}[a-z]?$/.test(r.date));
	Object.keys(r.from || {}).forEach((f) => {
		const later = all.slice(i + 1).find((n) => n.from && f in n.from);
		check(`R2 ${k}.${f} changed`, JSON.stringify(r.from[f]) !== JSON.stringify(later ? later.from[f] : MAP[k][f]));
		check(`R3 ${k}.${f} reaches an owned row and has a label`, (W.weaponRevisionWriters[f] || ON_OPEN.includes(f) || LOG_ONLY.includes(f)) && (SHARED_LABELS.includes(f) || (W.weaponRevisionFields[f] && !!TRANS[W.weaponRevisionFields[f][0]])));
	});
}));

/* ── M. markup ────────────────────────────────────────────────────────── */
check("M1 no roll multiplies a rolled total", !/\*\s*\(@\{weapon(1_mdr)?_effective_damage\}\)/.test(markup) && !/attr_weapon(1_mdr)?_effective_damage/.test(markup));
const unarmed = markup.slice(markup.indexOf('class="sheet-weapon-default"'), markup.indexOf("sheet-weaponblock-advanced-default"));
check("M2 Unarmed has no Impale box", unarmed.length > 100 && !/attack_impale_checkbox/.test(unarmed));
check("M3 the rows hold their hidden stamp", /name="attr_weapon_rev_mdr" value=""/.test(markup) && /name="attr_weapon1_mdr_rev" value=""/.test(markup));
eq("M4 every effective die defaults to 1, never a d0", (markup.match(/name="attr_weapon(?:1_mdr)?_effective_dicesize" value="1"/g) || []).length, 3);
STORE = { [P + "weapondb_mdr"]: "+0", [P + "weapon_mode_num_mdr"]: "21" }; fire(P + "weapondamage_mdr", "");
eq("M5 an unreadable damage rolls nothing", span("repeating", "no", "damage"), [ 0, 0 ]);

if (fails.length) { say(`FAIL — ${fails.length}:`); fails.forEach((f) => say("   " + f)); process.exit(1); }
say("PASS — Burst and Full Auto roll every copy, criticals follow the Impaling rules, and a weapon's Impale box and book changes reach its rows");
