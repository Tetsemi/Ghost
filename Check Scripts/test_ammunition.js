#!/usr/bin/env node
/* test_ammunition.js — Volume II ammunition, what each weapon can load, and the Full Load price (Todo 56, 2027-01-02).
 *
 *   B  book     every conventional ammunition has the Chapter 10 price per weapon class and rarity; every weapon that takes only its own
 *               ammunition or a Standard P-CELL has the price of a complete load, and no other weapon has one
 *   F  fits     what each weapon can load, from the map: nothing for melee, thrown, heavy, tranquilizer and Veil-Linked weapons; Breacher Slugs only
 *               in shotguns; Subsonic Rounds only where a Suppressor fits, so in no handgun; a manual row by its skill
 *   D  damage   Breacher Slugs replace the dice and keep the modifier; the die shift; the extra roll of each type, once whatever the mode
 *   C  card     both attack cards print the extra damage once, outside every critical section; all six weapon roll strings end with the attr and
 *               every row that rolls declares it
 *   W  clicks   on weapon1, a preset row and a manual row: loading and unloading moves the Full Load price and the extra roll; a type the weapon
 *               cannot load is refused, a loaded one always unloads; changing the weapon resets both
 *   O  open     an owned handgun with Subsonic Rounds goes back to Standard with one Change Log line, once; a weapon that can load its
 *               ammunition keeps it and gets its price and the new rule; a manual row too
 *   U  display  the ammunition buttons light from the list the worker writes and from nothing else; the Range box is capitalised on all three rows
 *
 * Usage: node test_ammunition.js ghost_of_arcadia.html
 */
const fs = require("fs");
const nodePath = require("path");
const say = console.log.bind(console);
console.log = () => {};
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const html = fs.readFileSync(htmlPath, "utf8").replace(/\r/g, "");
const css = fs.readFileSync(htmlPath.replace(/\.html$/, ".css"), "utf8").replace(/\r/g, "").replace(/\/\*[\s\S]*?\*\//g, "");
const TRANS = JSON.parse(fs.readFileSync(nodePath.join(nodePath.dirname(htmlPath), "translation.json"), "utf8"));
const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const markup = html.slice(0, html.indexOf('<script type="text/worker">')).replace(/<!--[\s\S]*?-->/g, "");
const fails = [];
let n = 0;
const check = (name, ok, detail) => { n++; if (!ok) fails.push(`${name}${detail ? ` — ${detail}` : ""}`); };
const eq = (name, got, want) => check(name, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);
let STORE = {}, NEXT = 0;
const HANDLERS = {};
const fire = (ev, info) => (HANDLERS[ev] || []).forEach((fn) => fn(info));
const eventOf = (k) => { const m = k.match(/^(repeating_[a-z]+)_([^_]+)_(.+)$/); return m ? `change:${m[1]}:${m[3]}` : `change:${k}`; };
Object.assign(globalThis, {
	on: (ev, fn) => String(ev).split(/\s+/).forEach((e) => (HANDLERS[e] = HANDLERS[e] || []).push(fn)),
	getAttrs: (keys, cb) => cb(Object.fromEntries(keys.map((k) => [ k, STORE[k] !== undefined ? STORE[k] : "" ]))),
	setAttrs: (obj, opt, cb) => {
		const changed = Object.keys(obj).filter((k) => (STORE[k] === undefined ? "" : STORE[k]) !== String(obj[k]));
		Object.keys(obj).forEach((k) => { if (STORE[k] === undefined) STORE[k] = ""; });
		changed.forEach((k) => { STORE[k] = String(obj[k]); });
		const done = typeof opt === "function" ? opt : cb; if (done) done();
		if (!(opt && opt.silent)) changed.forEach((k) => fire(eventOf(k), { sourceAttribute: k, newValue: STORE[k] }));
	},
	getSectionIDs: (s, cb) => cb([ ...new Set(Object.keys(STORE).filter((k) => k.startsWith(`${s}_`)).map((k) => k.slice(s.length + 1).split("_")[0])) ]),
	removeRepeatingRow() {}, generateRowID: () => `-log${String(++NEXT).padStart(4, "0")}`, getTranslationByKey: (k) => TRANS[k], startRoll() {}, finishRoll() {},
});
let W;
try { W = new Function(worker + "\nregisterWeaponManualWatchers();\nreturn { weaponDataMap, ammoDataMap, weaponAmmoFits, weaponAmmoClass, fullLoadText, computeEffectiveDamage, ammoEffects, initWeaponComputedAttrs, initWeapon1ModButtons, initWeaponManualAttrs, weaponPresetSlotBySkill };")(); }
catch (e) { say(`FAIL — worker threw at load: ${e.message}`); process.exit(1); }
const MAP = W.weaponDataMap;
const slot = (k) => W.weaponPresetSlotBySkill[MAP[k].skill];

/* ── B. the book's tables ─────────────────────────────────────────────── */
/* [handgun, SMG and machine pistol, rifle, shotgun, rarity] */
const BOOK = {
	ap_rounds: [ 400, 600, 600, null, "permit" ], breacher_slugs: [ null, null, null, 500, "permit" ], hollow_point: [ 200, 300, 300, null, "common" ],
	shock_rounds: [ 400, 600, 600, null, "permit" ], standard: [ 75, 100, 100, 100, "common" ], subsonic_rounds: [ null, 750, 750, null, "permit" ],
	veil_charged_rounds: [ 800, 1200, 1200, null, "restricted" ],
};
eq("B1 the conventional ammunition", Object.keys(W.ammoDataMap), Object.keys(BOOK));
Object.keys(BOOK).forEach((k) => {
	const e = W.ammoDataMap[k] || { cost_full_load: {}, source: {} };
	eq(`B2 ${k}`, [ ...[ "handgun", "smg", "rifle", "shotgun" ].map((c) => e.cost_full_load[c] || null), e.rarity ], BOOK[k]);
	eq(`B3 ${k} cites Volume II`, [ e.source.doc, e.source.version ], [ "field_reference-u", "3.261221" ]);
	check(`B4 ${k} has a name`, !!TRANS[e.name_key]);
});
const OWN = {
	arc_disruptor_rifle: 3750, arclance_anti_armor_rifle: 2500, coreline_hush_tranq_rifle: 300, crownbreaker_recoil_cannon: 3000, razorline_mg7_lmg: 500, riftpiercer_rocket_launcher: 2500,
	sablecorp_emberlash_ar: 300, sablecorp_emberlash_pistol: 300, sablecorp_veilburst_smg: 300, sablecorp_veilpiercer: 300, sablecorp_veilshot_4: 300, tempest_shard_scattergun: 3600,
	vaelion_arcflare: 300, vaelion_arclance_6: 300, vaelion_pulsebreaker: 300, vaultline_torchwall_hmg: 1125, veilcore_breach_cannon: 2700, vexmod_hush_tranq_pistol: 150,
};
eq("B5 weapons with their own ammunition or P-CELL", Object.fromEntries(Object.keys(MAP).filter((k) => MAP[k].full_load !== undefined).sort().map((k) => [ k, MAP[k].full_load ])), OWN);

/* ── F. what a weapon can load ────────────────────────────────────────── */
Object.keys(MAP).forEach((k) => {
	const e = MAP[k], t = e.traits || [], conventional = [ "handgun", "smg", "rifle", "shotgun" ].includes(e.category) && e.subcategory !== "tranq" && !t.includes("veil_linked");
	const want = !conventional ? "" : e.category === "shotgun" ? "breacher_slugs"
		: `ap_rounds hollow_point shock_rounds ${e.category === "handgun" ? "" : "subsonic_rounds "}veil_charged_rounds`;
	eq(`F1 ${k}`, W.weaponAmmoFits(e), want);
	eq(`F2 ${k} class`, W.weaponAmmoClass(e), OWN[k] ? String(OWN[k]) : conventional ? (e.subcategory === "machine" ? "smg" : e.category) : "");
});
eq("F3 no barrel slot, no Subsonic Rounds", W.weaponAmmoFits({ category: "smg", mod_slots: [ "optics" ] }), "ap_rounds hollow_point shock_rounds veil_charged_rounds");
eq("F4 prices: a machine pistol buys at the SMG price, an unloaded or unknown type is Standard, no class is a dash",
	[ W.fullLoadText(W.weaponAmmoClass(MAP.zetta_arms_viper_12), "ap_rounds", "1"), W.fullLoadText("handgun", "ap_rounds", "0"), W.fullLoadText("rifle", "mystery", "1"), W.fullLoadText("", "standard", "0"), W.fullLoadText("1125", "standard", "0"), W.fullLoadText("handgun", "subsonic_rounds", "1") ],
	[ "600 Cr", "75 Cr", "100 Cr", "—", "1,125 Cr", "—" ]);

/* ── D. damage ────────────────────────────────────────────────────────── */
const dmg = (type, nd, ds, b, active = "1") => { const o = W.computeEffectiveDamage(nd, ds, b, type, active, "x"); return [ `${o.x_numdice}d${o.x_dicesize}+${o.x_bonus}`, o.x_ammo_card ]; };
eq("D1 Breacher Slugs are 2d8 plus the modifier, one die more against an object", dmg("breacher_slugs", 3, 6, 1), [ "2d8+1", "{{ammodamage=[[1d8]]}} {{ammodamagelabel=vs object, AP (3)}}" ]);
eq("D2 Hollow Point adds one weapon die", dmg("hollow_point", 2, 10, 4), [ "2d10+4", "{{ammodamage=[[1d10]]}} {{ammodamagelabel=vs Soak 0-2}}" ]);
eq("D3 Shock Rounds add 1d6", dmg("shock_rounds", 1, 8, 2), [ "1d8+2", "{{ammodamage=[[1d6]]}} {{ammodamagelabel=vs mechanical}}" ]);
eq("D4 the others add no roll", [ "ap_rounds", "subsonic_rounds", "veil_charged_rounds", "standard" ].map((t) => dmg(t, 1, 8, 0)[1]), [ "", "", "", "" ]);
eq("D5 not loaded, nothing", dmg("breacher_slugs", 3, 6, 0, "0"), [ "3d6+0", "" ]);
eq("D6 a row with no damage gets no dice from its ammunition", [ dmg("breacher_slugs", 0, 0, 0), dmg("shock_rounds", 0, 0, 0) ], [ [ "0d1+0", "" ], [ "0d1+0", "" ] ]);
eq("D7 AP (2) only from Armor-Piercing Rounds", Object.keys(BOOK).map((t) => W.ammoEffects(t, "1").ap), [ 2, 0, 0, 0, 0, 0, 0 ]);

/* ── C. the chat card ─────────────────────────────────────────────────── */
[ "coc-attack-1-impale", "coc-attack-1-noimpale" ].forEach((t) => {
	const body = (markup.match(new RegExp(`<rolltemplate class="sheet-rolltemplate-${t}">([\\s\\S]*?)</rolltemplate>`)) || [ "", "" ])[1];
	const at = body.indexOf("{{#ammodamage}}"), before = body.slice(0, at);
	eq(`C1 ${t} prints the row once`, [ "{{#ammodamage}}", "{{ammodamage}}", "{{ammodamagelabel}}", "{{/ammodamage}}" ].map((p) => body.split(p).length - 1), [ 1, 1, 1, 1 ]);
	check(`C2 ${t} prints it outside every section`, at > 0 && (before.match(/\{\{[#^]/g) || []).length === (before.match(/\{\{\//g) || []).length);
});
const rolls = [ ...markup.matchAll(/name="(roll_[a-z0-9_]+)" value="(&\{template:coc-attack-1-[^"]*)"/g) ].filter((m) => m[2].includes("{{ammonote="));
eq("C3 six weapon roll strings", rolls.length, 6);
rolls.forEach((m) => check(`C4 ${m[1]} ends with the ammunition's text`, m[2].endsWith(/^roll_weapon1/.test(m[1]) ? " @{weapon1_mdr_effective_ammo_card}" : " @{weapon_effective_ammo_card}")));
const inputs = (a) => (markup.match(new RegExp(`<input type="hidden" name="attr_${a}" value=""/>`, "g")) || []).length;
eq("C5 each row declares it once", [ inputs("weapon1_mdr_effective_ammo_card"), inputs("weapon_effective_ammo_card") ], [ 1, 2 ]);
Object.keys(TRANS).filter((k) => /^ammo_(extra_.*|.*_effect)-u$/.test(k)).forEach((k) => check(`C6 ${k} holds no brace or bar`, !/[{}|]/.test(TRANS[k])));

/* ── W. the buttons ───────────────────────────────────────────────────── */
const P = "repeating_weaponsmdr_-ab1_", M = "repeating_weaponmanual_-cd1_";
const ROWS = {
	weapon1: { a: (c) => `weapon1_mdr_${c}`, pick: (k) => { const s = `weapon1_mdr_weapon_preset_${slot(k)}`; STORE[s] = k; fire(`change:${s}`, { sourceAttribute: s, newValue: k }); }, click: (b) => fire(`clicked:weapon1-ammo-${b}`, {}) },
	preset:  { a: (c) => `${P}weapon_${c}`, pick: (k) => { const s = `${P}weapon_preset_${slot(k)}_mdr`; STORE[s] = k; fire(eventOf(s), { sourceAttribute: s, newValue: k }); }, click: (b) => fire(`clicked:repeating_weaponsmdr:weapon-ammo-${b}`, { sourceAttribute: `${P}weapon-ammo-${b}` }) },
	manual:  { a: (c) => `${M}weapon_${c}`, pick: (k) => { STORE[`${M}weaponskill_mdr`] = `@{${MAP[k].skill}_mdr}`; fire("change:repeating_weaponmanual:weaponskill_mdr", { sourceAttribute: `${M}weaponskill_mdr` });
		STORE[`${M}weapondamage_mdr`] = MAP[k].damage; fire("change:repeating_weaponmanual:weapondamage_mdr", { sourceAttribute: `${M}weapondamage_mdr` }); }, click: (b) => fire(`clicked:repeating_weaponmanual:weapon-ammo-${b}`, { sourceAttribute: `${M}weapon-ammo-${b}` }) },
};
ROWS.weapon1.skill = (k) => { STORE.weapon1_skill_mdr = `@{${k}_mdr}`; fire("change:weapon1_skill_mdr", { sourceAttribute: "weapon1_skill_mdr" }); };
ROWS.preset.skill = (k) => { STORE[`${P}weaponskill_mdr`] = `@{${k}_mdr}`; fire("change:repeating_weaponsmdr:weaponskill_mdr", { sourceAttribute: `${P}weaponskill_mdr` }); };
ROWS.manual.skill = () => {};
const read = (r, name) => { const x = (c) => STORE[r.a(name === "weapon1" || /^effective/.test(c) ? c : `${c}_mdr`)]; return [ x("ammo_type"), x("full_load"), `${x("effective_numdice")}d${x("effective_dicesize")}`, /\[\[(.*)\]\]/.test(x("effective_ammo_card")) ? RegExp.$1 : "" ]; };
Object.entries(ROWS).forEach(([ name, r ]) => {
	STORE = {};
	r.pick("talon_s13_recon");
	const base = `${MAP.talon_s13_recon.num_dice}d${MAP.talon_s13_recon.dice_size}`;
	eq(`W1 ${name} a picked rifle`, read(r, name), [ "standard", "100 Cr", base, "" ]);
	r.click("hp"); eq(`W2 ${name} Hollow Point`, read(r, name), [ "hollow_point", "300 Cr", base, `1d${MAP.talon_s13_recon.dice_size}` ]);
	r.click("su"); eq(`W3 ${name} Subsonic Rounds replace it`, [ read(r, name)[0], read(r, name)[1], read(r, name)[3] ], [ "subsonic_rounds", "750 Cr", "" ]);
	r.click("su"); eq(`W4 ${name} the same button unloads`, read(r, name), [ "standard", "100 Cr", base, "" ]);
	r.click("br"); eq(`W5 ${name} a rifle refuses Breacher Slugs`, read(r, name), [ "standard", "100 Cr", base, "" ]);
	/* as in play: the skill is the filter, so another skill empties a preset row before the next pick */
	r.click("sh"); r.skill("firearms_shotgun"); r.pick("ironbrand_riot_870"); eq(`W6 ${name} changing the weapon empties it`, read(r, name), [ "standard", "100 Cr", "3d6", "" ]);
	r.click("br"); eq(`W7 ${name} Breacher Slugs`, read(r, name), [ "breacher_slugs", "500 Cr", "2d8", "1d8" ]);
	const fits = r.a(name === "weapon1" ? "ammo_fits" : "ammo_fits_mdr");
	STORE[fits] = ""; r.click("br"); eq(`W8 ${name} a loaded type always unloads`, read(r, name)[0], "standard");
});
STORE = {}; ROWS.preset.pick("razorline_mg7_lmg");
eq("W9 a machine gun shows the price of its belt and takes no other ammunition", [ STORE[`${P}weapon_full_load_mdr`], STORE[`${P}weapon_ammo_fits_mdr`] ], [ "500 Cr", "" ]);
const bare = `${P}weapon_preset_heavy_mdr`; STORE[bare] = ""; fire(eventOf(bare), { sourceAttribute: bare, newValue: "", previousValue: "razorline_mg7_lmg" });
eq("W10 clearing the weapon clears the box and the list", [ STORE[`${P}weapon_full_load_mdr`], STORE[`${P}weapon_ammo_class_mdr`] ], [ " ", "" ]);

/* ── O. on open ───────────────────────────────────────────────────────── */
const logs = () => Object.keys(STORE).filter((k) => /^repeating_changelog_.*_log_detail$/.test(k)).map((k) => STORE[k]);
[ [ "weapon1", W.initWeapon1ModButtons ], [ "preset", W.initWeaponComputedAttrs ] ].forEach(([ name, open ]) => {
	const r = ROWS[name], a = (c) => r.a(name === "weapon1" ? c : `${c}_mdr`);
	const seed = (k, type) => { STORE = {}; r.pick(k); [ "ammo_class", "ammo_fits", "full_load" ].forEach((c) => delete STORE[a(c)]); Object.keys(STORE).filter((x) => /ammo_card/.test(x)).forEach((x) => delete STORE[x]);
		STORE[a("ammo_type")] = type; STORE[a("ammo_active")] = "1"; STORE[a("ammo_type_label")] = "x"; };
	seed("farsight_9_compact", "subsonic_rounds"); open();
	eq(`O1 ${name} a handgun unloads Subsonic Rounds`, [ STORE[a("ammo_type")], STORE[a("ammo_active")], STORE[a("ammo_type_label")], STORE[a("full_load")] ], [ "standard", "0", "", "75 Cr" ]);
	eq(`O2 ${name} its damage is the full die again`, read(r, name)[2], `${MAP.farsight_9_compact.num_dice}d${MAP.farsight_9_compact.dice_size}`);
	eq(`O3 ${name} one Change Log line`, logs(), [ "Subsonic Rounds unloaded: this weapon cannot take them in Volume II." ]);
	open(); eq(`O4 ${name} a second open adds none`, logs().length, 1);
	seed("ironbrand_riot_870", "breacher_slugs"); open();
	eq(`O5 ${name} a shotgun keeps its slugs under the new rule`, read(r, name), [ "breacher_slugs", "500 Cr", "2d8", "1d8" ]);
	eq(`O6 ${name} with no Change Log line`, logs(), []);
});
STORE = { [`${M}weaponskill_mdr`]: "@{firearms_shotgun_mdr}", [`${M}weapon_category_mdr`]: "shotgun", [`${M}weapondamage_mdr`]: "3d6+1", [`${M}weapon_ammo_type_mdr`]: "breacher_slugs", [`${M}weapon_ammo_active_mdr`]: "1" };
W.initWeaponManualAttrs();
eq("O7 a manual shotgun gets its price, list and slug damage on open", [ ...read(ROWS.manual, "manual"), STORE[`${M}weapon_effective_bonus`], STORE[`${M}weapon_ammo_fits_mdr`] ], [ "breacher_slugs", "500 Cr", "2d8", "1d8", "1", "breacher_slugs" ]);
eq("O7 and the new effect text", STORE[`${M}weapon_ammo_note_mdr`], TRANS["ammo_breacher_slugs_effect-u"]);
STORE = { [`${M}weapondamage_mdr`]: "" }; W.initWeaponManualAttrs();
eq("O8 a manual row with nothing in it", [ STORE[`${M}weapon_full_load_mdr`], STORE[`${M}weapon_effective_dicesize`] ], [ "—", "1" ]);

/* ── U. display ───────────────────────────────────────────────────────── */
const BTN = { ap_rounds: "ammo-ap-rounds", breacher_slugs: "ammo-breacher", hollow_point: "ammo-hollow-point", shock_rounds: "ammo-shock", subsonic_rounds: "ammo-subsonic", veil_charged_rounds: "ammo-veil-charged" };
Object.entries(BTN).forEach(([ k, c ]) => [ "attr_weapon_ammo_fits_mdr", "attr_weapon1_mdr_ammo_fits" ].forEach((a) => check(`U1 ${a} lights ${c}`, css.includes(`input[name="${a}"][value~="${k}"] ~ .sheet-weapon-ammo-grid .${c},`) || css.includes(`input[name="${a}"][value~="${k}"] ~ .sheet-weapon-ammo-grid .${c} {`))));
check("U2 no ammunition rule reads the category, the subcategory or the Veil-Linked trait", !/(category|veil_linked)[^,{]*~ \.sheet-weapon-ammo-grid/.test(css));
eq("U3 each ammunition grid has its list beside it", (markup.match(/name="attr_weapon(?:1_mdr_ammo_fits|_ammo_fits_mdr)" value=""\/>\s*<div class="sheet-weapon-ammo-grid">/g) || []).length, 3);
eq("U4 a Full Load box after each Price", (markup.match(/name="attr_weapon(?:1_mdr_price|_price_mdr)" value=""\/>\s*<span class="sheet-weapon-adv-summary-label" data-i18n="weapon_full_load-u">Full Load<\/span>\s*<input type="text" class="sheet-weapon-price sheet-readonly"/g) || []).length, 3);
const cap = css.match(/([^{}]*)\{\s*text-transform: capitalize;\s*\}/g) || [];
check("U5 the Range box is capitalised on all three rows", cap.some((r) => /summary-ammo input\[name="attr_weapon_range_band_mdr"\]/.test(r) && /summary-ammo input\[name="attr_weapon1_mdr_range_band"\]/.test(r)));
eq("U6 the boxes sit in the ammunition summary", (markup.match(/<div class="sheet-weapon-adv-summary-ammo">(?:(?!<\/div>\s*<\/div>)[\s\S])*?<input type="text"[^>]*name="attr_weapon(?:1_mdr_range_band|_range_band_mdr)"/g) || []).length, 3);

if (fails.length) { say(`FAIL — ${fails.length} of ${n}:`); fails.slice(0, 40).forEach((f) => say("   " + f)); process.exit(1); }
say(`PASS — ammunition and the Full Load price (${n} checks)`);
