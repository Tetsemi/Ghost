#!/usr/bin/env node
/* test_weapon_catalog.js — the Volume II weapon catalog, its prices and the heavy weapons (Todo 56, 2027-01-02).
 *
 *   A  catalog    every firearm, melee and improvised weapon matches its Chapter 10 table row (damage, Veil, rarity, price, modes, Malfunction Range,
 *                 capacity, P-CELL, maximum range, traits); the table below was read from the book's text, not from the sheet
 *   H  heavy      the six heavy weapons and two machine guns match the heavy and support catalogs; the Veilcore's damage against stationary objects
 *   S  source     every weapon cites Volume II, apart from the legacy Throwing Star, listed under its own heading in both Throw pickers
 *   P  price      the advanced panel's Price: picked, cleared, refreshed on open, a dash for a weapon that is not sold; on weapon1, preset and
 *                 manual rows, the manual one typed
 *   C  card       weaponCardExtra gives whole, balanced properties; both preset buttons of both row kinds end with the attr and no manual one does;
 *                 both attack cards print the Note row; every note has text and holds no brace or bar
 *   O  open       an owned Veilcore, ArcLance, Riftpiercer, Emberlash and Flashbang take the book's values with one line per change, once
 *   M  modes      a machine gun short of rounds keeps its own first mode and never offers SS; a weapon with SS still falls back to it
 *
 * Usage: node test_weapon_catalog.js ghost_of_arcadia.html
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
let STORE = {}, NEXT = 0;
const HANDLERS = [];
Object.assign(globalThis, {
	on: (ev, fn) => String(ev).split(/\s+/).forEach((e) => HANDLERS.push([ e, fn ])),
	getAttrs: (keys, cb) => cb(Object.fromEntries(keys.map((k) => [ k, STORE[k] !== undefined ? STORE[k] : "" ]))),
	setAttrs: (obj, opt, cb) => { Object.keys(obj).forEach((k) => { STORE[k] = String(obj[k]); }); const done = typeof opt === "function" ? opt : cb; if (done) done(); },
	getSectionIDs: (s, cb) => cb([ ...new Set(Object.keys(STORE).filter((k) => k.startsWith(`${s}_`)).map((k) => k.slice(s.length + 1).split("_")[0])) ]),
	removeRepeatingRow() {}, generateRowID: () => `-log${String(++NEXT).padStart(4, "0")}`, getTranslationByKey: (k) => TRANS[k], startRoll() {}, finishRoll() {},
});
let W;
try { W = new Function(worker + "\nreturn { weaponDataMap, explosivesDataMap, weaponCardExtra, weaponPriceText, traitsDisplayStr, mrDisplayStr, parseCapRating, initWeaponComputedAttrs, initWeapon1ModButtons, initGrenadeComputedAttrs, weaponPresetSlotBySkill, updateCapCounter };")(); }
catch (e) { say(`FAIL — worker threw at load: ${e.message}`); process.exit(1); }
const MAP = W.weaponDataMap;
const slot = (k) => W.weaponPresetSlotBySkill[MAP[k].skill];
const logs = () => Object.keys(STORE).filter((k) => /^repeating_changelog_.*_log_detail$/.test(k)).map((k) => STORE[k]);

/* ── A. the Chapter 10 tables ─────────────────────────────────────────── */
/* [damage, Veil, rarity (null: not retail or a cyberware implant), price, modes, MR, capacity, P-CELL, maximum range, traits] */
const BOOK = {
	arc_blade: ["1d6", 1, "permit", 4000, "", "", 0, 0, "E", "AP (2), Veil-Linked"],
	arc_katana: ["1d10", 1, "permit", 7500, "", "", 0, 0, "E", "AP (3), Veil-Linked"],
	blackforge_manhunter: ["2d10+4", 0, "restricted", 7200, "SS", "96-00", 5, 0, "X", "Loud, AP (5), Knockback"],
	blackforge_razorjaw: ["3d6", 0, "permit", 1800, "SS", "94-00", 2, 0, "S", "Concealable, CQ, Double-Barrel, Unstable"],
	blackforge_splatterhawk: ["3d6", 0, "restricted", 3800, "SS/BF", "94-00", 2, 0, "M", "Flechette, Scatter Spray, CQ, Unstable"],
	blackforge_splinter_9: ["1d8", 0, "common", 1600, "SA/BF", "94-00", 6, 0, "M", "Loud, Drum-Fed, Unstable"],
	blackforge_trencher_12: ["1d8", 0, "restricted", 3200, "SA/FA", "96-00", 6, 0, "M", "AP (1), Loud, Unstable"],
	blackforge_twinser: ["2d6", 0, "permit", 3800, "SS", "94-00", 2, 0, "S", "Double-Barrel, Loud, Unstable"],
	blackforge_wasp: ["1d8+2", 0, "restricted", 3500, "SA/FA", "94-00", 5, 0, "M", "Smartlink, CQ"],
	combat_axe: ["1d8+1", 0, "common", 800, "", "", 0, 0, "E", "AP (1), Heavy"],
	combat_knife: ["1d4+2", 0, "common", 100, "", "", 0, 0, "E", "Concealable"],
	corvus_flatline: ["1d8+1", 0, "common", 1800, "SA/BF", "96-00", 4, 0, "M", "Loud, Unstable"],
	farsight_9_compact: ["1d8", 0, "common", 750, "SA", "00", 3, 0, "M", "Smartlink"],
	glass_bottle: ["1d4", 0, null, 10, "", "", 0, 0, "S", "Thrown, Improvised, Cheap"],
	havokline_hydrax: ["1d6+2", 0, "permit", 3600, "SA/BF", "94-00", 6, 0, "S", "CQ, Drum-Fed, Scatter Spray, Unstable"],
	havokline_mkzero: ["1d6+2", 0, "restricted", 2200, "SA/BF/FA", "96-00", 5, 0, "M", "Full Auto, Unstable, Smartlink"],
	improvised_club: ["1d6+1", 0, null, 50, "", "", 0, 0, "E", "Cheap, Improvised, Unbalanced"],
	improvised_weapon_pistol: ["1d4", 0, null, null, "", "", 0, 0, "E", "Improvised"],
	improvised_weapon_rifle: ["1d6", 0, null, null, "", "", 0, 0, "E", "Improvised, Heavy, Unbalanced"],
	ironbrand_riot_870: ["3d6", 0, "common", 1200, "SS", "00", 5, 0, "M", "Loud, Reliable, CQ"],
	ironbrand_striker: ["1d8+3", 0, "permit", 3000, "SA", "00", 5, 0, "M", "Reliable, AP (3)"],
	ironbrand_watcher_17: ["2d8+1", 0, "permit", 5800, "SA", "98-00", 2, 0, "X", "Scoped, Loud, AP (3)"],
	ironbrand_watcher_17s: ["1d12+2", 0, "permit", 4800, "SA", "00", 3, 0, "L", "Scoped, AP (2), Smartlink"],
	krontek_diplomat: ["1d8", 0, "permit", 2000, "SA", "00", 3, 0, "M", "Silent, Concealable, Biometric"],
	krontek_peacekeeper: ["1d8+1", 0, "permit", 3200, "SA/BF", "00", 6, 0, "L", "Smartlink, Precision Burst"],
	maverick_latch_5: ["1d6+1", 0, "common", 950, "SA/BF", "96-00", 5, 0, "M", "Loud, Cheap, Unstable"],
	mono_blade_katana: ["1d10", 0, "common", 3200, "", "", 0, 0, "E", "AP (2)"],
	myriad_avenger_p3: ["1d6+2", 0, "common", 1200, "SA", "98-00", 3, 0, "M", "Fast Draw, Concealable"],
	razorline_nixie: ["1d6+1", 0, "common", 1800, "SA/BF", "98-00", 4, 0, "M", "Concealable, CQ, Smartlink"],
	reaver_mk6_revolver: ["1d10+1", 0, "permit", 3000, "SS", "00", 6, 0, "M", "AP (2), Loud"],
	sablecorp_emberlash_ar: ["1d10", 1, "permit", 6000, "SA/BF", "96-00", 4, 1, "L", "Veil-Linked, Smartlink, Knockback"],
	sablecorp_emberlash_pistol: ["1d6+2", 1, "permit", 8500, "SA", "96-00", 2, 1, "M", "Veil-Linked, Smartlink, Concealable"],
	sablecorp_veilburst_smg: ["1d8", 1, "permit", 6000, "SA/BF", "98-00", 5, 1, "M", "Veil-Linked, Smartlink"],
	sablecorp_veilpiercer: ["2d8+2", 1, "restricted", 8000, "SS", "96-00", 4, 1, "X", "Veil-Linked, Smartlink, Silent, AP (4)"],
	sablecorp_veilshot_4: ["2d8", 1, "permit", 4200, "SS", "98-00", 4, 1, "S", "Veil-Linked, CQ, Knockback"],
	sentryguard_r40: ["1d8", 0, "permit", 2000, "SA/BF", "00", 6, 0, "M", "Smartlink, Reliable"],
	skyline_firehawk: ["1d8+2", 0, "permit", 4200, "SA/BF", "98-00", 4, 0, "M", "Smartlink, Burst-Capable"],
	stun_baton: ["1d8", 0, "permit", 1200, "", "", 0, 0, "E", "Stunning, Electric"],
	talon_s10_apex: ["1d8+1", 0, "permit", 3500, "SA/BF", "00", 6, 0, "M", "Smartlink"],
	talon_s13_recon: ["1d8+2", 0, "common", 2400, "SA/BF", "00", 6, 0, "L", "Smartlink"],
	talon_s50_sentinel: ["2d8+4", 0, "permit", 6800, "SS", "00", 6, 0, "X", "Reliable, Heavy, Scoped, AP (4), Minimum Floor"],
	talon_s6_compact: ["1d8+1", 0, "permit", 2800, "SA/BF", "00", 4, 0, "M", "Smartlink, Concealable, AP (1)"],
	talon_s7_service: ["1d8", 0, "common", 1500, "SA", "00", 4, 0, "M", "Smartlink, Reliable"],
	talon_tactical_sentry: ["3d6+1", 0, "permit", 2600, "SA", "00", 2, 0, "M", "Smartlink"],
	throwing_knife: ["1d4", 0, "common", 150, "", "", 0, 0, "S", "Thrown, Multi-Throw, Concealable"],
	tomahawk: ["1d6", 0, "common", 600, "", "", 0, 0, "S", "Thrown, AP (1)"],
	vaelion_arcflare: ["1d10", 1, "permit", 9000, "SA", "98-00", 2, 1, "M", "Veil-Linked, Veil Residue"],
	vaelion_arclance_6: ["3d8", 1, "permit", 7500, "SS", "98-00", 4, 1, "M", "Veil-Linked, Smartlink, Knockback"],
	vaelion_eclipse: ["2d10+2", 0, "permit", 7000, "SS", "00", 6, 0, "X", "Smartlink, Scoped, AP (4)"],
	vaelion_paladin_50_exec: ["1d12", 0, "restricted", 7500, "SA", "96-00", 2, 0, "M", "Loud, AP (3), Smartlink, Heavy"],
	vaelion_pulsebreaker: ["1d10", 1, "restricted", 9000, "SA/BF/FA", "94-00", 4, 1, "M", "Veil-Linked, Unstable"],
	vantix_hammer_45: ["1d10", 0, "permit", 2500, "SA", "98-00", 2, 0, "M", "AP (2), Loud, Heavy"],
	veil_renders: ["1d10", 1, null, null, "", "", 0, 0, "E", "AP (2), Concealed, Cyberware"],
	vexmod_ghostline_v2: ["1d8", 0, "permit", 3200, "SA/BF", "00", 5, 0, "M", "Silent, Concealable, CQ"],
	vexmod_linecutter_mk4: ["2d10", 0, "permit", 6500, "SS", "00", 7, 0, "X", "Silent, Scoped, AP (3)"],
	vexmod_whisper_mk2: ["1d6+1", 0, "permit", 1400, "SA", "98-00", 3, 0, "S", "Silent, Concealable"],
	volkov_f74_drumfire: ["1d6+1", 0, "restricted", 2800, "SA/BF/FA", "96-00", 7, 0, "M", "Drum-Fed, Loud, Unstable"],
	volkov_harrow_10_drum: ["3d6", 0, "restricted", 3800, "SA/FA", "96-00", 4, 0, "M", "Drum-Fed, Brutal, Unstable"],
	volkov_reaver_22: ["1d10", 0, "restricted", 3600, "SA/FA", "96-00", 5, 0, "L", "Loud, Unstable"],
	warded_glaive: ["1d10", 1, "restricted", 8000, "", "", 0, 0, "S", "Heavy, Sigilbound, Veil-Linked, Reach"],
	whipsting_derringer: ["1d6", 0, "common", 650, "SS", "95-00", 2, 0, "S", "Concealable, Silent, Fast Draw, Micro-Frame"],
	wraith_claws: ["1d8", 0, null, null, "", "", 0, 0, "E", "AP (1), Concealed, Cyberware"],
	zetta_arms_viper_12: ["1d6+1", 0, "common", 1000, "SA/BF", "96-00", 4, 0, "S", "Concealable, Unstable, CQ"],
};
const norm = (t) => t.split(", ").sort().join(", ");
Object.entries(BOOK).forEach(([ k, b ]) => {
	const e = MAP[k] || {};
	eq(`A1 ${k} matches its row`, [ e.damage, e.damage_type === "veil" ? 1 : 0, b[2] === null ? null : e.rarity, e.cost || null, (e.mode || []).join("/"), (e.mode || []).length ? W.mrDisplayStr(e.mr).replace("100", "00") : "",
		W.parseCapRating((e.cap || {}).rating).capCount, (e.cap || {}).pcell ? 1 : 0, (e.range || []).slice(-1)[0], norm(W.traitsDisplayStr(e.traits)) ], b.slice(0, 9).concat(norm(b[9])));
});
const HEAVY = [ "arc_disruptor_rifle", "arclance_anti_armor_rifle", "crownbreaker_recoil_cannon", "razorline_mg7_lmg", "riftpiercer_rocket_launcher", "tempest_shard_scattergun", "vaultline_torchwall_hmg", "veilcore_breach_cannon" ];
eq("A2 the map holds the book's weapons, the heavy ones, the Hush pair and the legacy star", Object.keys(MAP).sort(), Object.keys(BOOK).concat(HEAVY, [ "coreline_hush_tranq_rifle", "vexmod_hush_tranq_pistol", "throwing_star" ]).sort());

/* ── H. heavy weapons: damage, Veil, price, MR, capacity, P-CELL, ranges, setup, traits ── */
const HBOOK = {
	arc_disruptor_rifle:         [ "3d10", 1, 19000, "00", 5, 1, "S/M", "brace", [ "veil_linked", "brace_recommended" ] ],
	arclance_anti_armor_rifle:   [ "4d10", 0, 18000, "00", 5, 0, "E/S/M/L", "bipod", [ "bipod_required" ] ],
	crownbreaker_recoil_cannon:  [ "3d10", 0, 15000, "00", 10, 0, "E/S", "brace_flat", [] ],
	razorline_mg7_lmg:           [ "1d10", 0, 9500, "00", 10, 0, "E/S/M", "bipod", [ "bipod_required", "barrel_overheat", "suppression" ] ],
	riftpiercer_rocket_launcher: [ "6d10", 0, 16000, "—", 1, 0, "E/S/M/L", "none", [] ],
	tempest_shard_scattergun:    [ "2d10", 0, 12000, "00", 8, 0, "E/S", "none", [ "shard_saturation" ] ],
	vaultline_torchwall_hmg:     [ "1d10", 0, 14000, "98-100", 15, 0, "E/S/M/L", "tripod", [ "tripod_required", "suppression", "armor_defeat" ] ],
	veilcore_breach_cannon:      [ "3d10", 0, 15000, "00", 3, 0, "E/S/M", "deploy", [] ],
};
Object.entries(HBOOK).forEach(([ k, b ]) => {
	const e = MAP[k];
	eq(`H1 ${k}`, [ e.damage, e.damage_type === "veil" ? 1 : 0, e.cost, W.mrDisplayStr(e.mr), W.parseCapRating(e.cap.rating).capCount, e.cap.pcell ? 1 : 0, e.range.join("/"), e.setup, e.traits ], b);
	eq(`H2 ${k} is Restricted`, e.rarity, "restricted");
});
eq("H3 the Veilcore deals 5d10 to stationary objects", (MAP.veilcore_breach_cannon.damage_versus || {}).damage, "5d10");
eq("H4 the Torchwall's AP is conditional under Armor Defeat", MAP.vaultline_torchwall_hmg.ap_conditional, { value: 2, condition_key: "armor_defeat" });

/* ── S. source and the legacy star ────────────────────────────────────── */
Object.keys(MAP).forEach((k) => check(`S1 ${k} cites Volume II, or is legacy`, MAP[k].legacy ? MAP[k].source.doc === "gear_loadout-u" : MAP[k].source.doc === "field_reference-u"));
eq("S2 only the Throwing Star is legacy", Object.keys(MAP).filter((k) => MAP[k].legacy), [ "throwing_star" ]);
const throwSel = [ ...markup.matchAll(/<select[^>]*name="attr_weapon(?:1_mdr_weapon)?_preset_throw(?:_mdr)?">([\s\S]*?)<\/select>/g) ].map((m) => [ ...m[1].matchAll(/<option value="([^"]*)"/g) ].map((o) => o[1]));
eq("S3 both Throw pickers list it last, under Not in Volume II", throwSel, Array(2).fill([ "", "glass_bottle", "throwing_knife", "tomahawk", "sep", "throwing_star" ]));

/* ── P. price ─────────────────────────────────────────────────────────── */
const P = "repeating_weaponsmdr_-a_";
const SC = {
	repeating: { pick: (k) => `${P}weapon_preset_${slot(k)}_mdr`, a: (c) => `${P}weapon_${c}_mdr`, open: () => W.initWeaponComputedAttrs(), dmg: P + "weapondamage_mdr", malf: P + "weaponmalf_mdr", range: P + "weaponrange_mdr" },
	weapon1:   { pick: (k) => `weapon1_mdr_weapon_preset_${slot(k)}`, a: (c) => (c === "rarity" ? "weapon1_rarity" : `weapon1_mdr_${c}`), open: () => W.initWeapon1ModButtons(), dmg: "weapon1_mdr_damage", malf: "weapon1_mdr_malf", range: "weapon1_mdr_range" },
};
const fire = (attr, value) => {
	STORE[attr] = value;
	const m = attr.match(/^(repeating_[a-z]+)_(-[^_]+)_(.+)$/);
	const token = m ? `change:${m[1]}:${m[3]}` : `change:${attr}`;
	HANDLERS.filter(([ e ]) => e === token).forEach(([ , fn ]) => fn({ sourceAttribute: attr, newValue: value, sourceType: "player" }));
};
Object.entries(SC).forEach(([ n, x ]) => {
	STORE = {}; fire(x.pick("vaelion_paladin_50_exec"), "vaelion_paladin_50_exec");
	eq(`P1 ${n} a pick shows the price`, STORE[x.a("price")], "7,500 Cr");
	fire(x.pick("vaelion_paladin_50_exec"), "");
	eq(`P2 ${n} clearing it clears the price and the card text`, [ STORE[x.a("price")], STORE[x.a("card_extra")] ], [ " ", "" ]);
	STORE = { [x.pick("combat_axe")]: "combat_axe" }; x.open();
	eq(`P3 ${n} a stored weapon gets its price on open`, STORE[x.a("price")], "800 Cr");
});
eq("P4 a weapon that is not sold shows a dash", [ "improvised_weapon_rifle", "veil_renders" ].map((k) => W.weaponPriceText(MAP[k])), [ "—", "—" ]);
eq("P5 one Price box on weapon1, a preset row and a manual row; only the manual one is typed",
	[ ...markup.matchAll(/<input type="text" class="sheet-weapon-price([^"]*)" name="attr_([a-z0-9_]*price[a-z0-9_]*)"/g) ].map((m) => [ m[2], m[1].trim() ]), [ [ "weapon1_mdr_price", "sheet-readonly" ], [ "weapon_price_mdr", "sheet-readonly" ], [ "weapon_price_mdr", "" ] ]);

/* ── C. what a weapon adds to its card ────────────────────────────────── */
Object.keys(MAP).forEach((k) => {
	const x = W.weaponCardExtra(MAP[k]);
	check(`C1 ${k} whole properties`, x === "" || /^(\{\{[a-z0-9]+=[^{}|]+\}\} ?)+$/.test(x), x);
	eq(`C2 ${k} a note only from card_note_key, and it has text`, /weaponnote/.test(x), !!MAP[k].card_note_key);
	if (MAP[k].card_note_key) check(`C2 ${k} note text`, !!TRANS[MAP[k].card_note_key] && !/[{}|]/.test(TRANS[MAP[k].card_note_key]));
});
const vc = W.weaponCardExtra(MAP.veilcore_breach_cannon);
check("C3 the Veilcore rolls 5d10 against stationary objects, 50 on a critical", vc.includes("{{damage2=[[5d10]]}}") && vc.includes("{{extremedamage2=[[50]]}}") && vc.includes("{{damage2label=vs. stationary objects}}"), vc);
eq("C4 the weapons with a note", Object.keys(MAP).filter((k) => MAP[k].card_note_key).sort(), [ "arc_disruptor_rifle", "tempest_shard_scattergun", "vaultline_torchwall_hmg", "veilcore_breach_cannon" ]);
const btn = (n) => (markup.match(new RegExp(`name="${n}" value="([^"]*)"`)) || [])[1] || "";
[ [ "roll_weaponskill_mdr_check_noimpale", "@{weapon_card_extra_mdr}" ], [ "roll_weaponskill_mdr_check_impale", "@{weapon_card_extra_mdr}" ], [ "roll_weapon1_mdr_attack_noimpale", "@{weapon1_mdr_card_extra}" ], [ "roll_weapon1_mdr_attack_impale", "@{weapon1_mdr_card_extra}" ] ]
	.forEach(([ n, a ]) => check(`C5 ${n} ends with the card text, then the ammunition's`, / @\{weapon(1_mdr)?_effective_ammo_card\}$/.test(btn(n)) && btn(n).replace(/ @\{[^}]*\}$/, "").endsWith(` ${a}`)));
check("C5 a manual row has none", btn("roll_weaponmanual_noimpale").length > 100 && !/card_extra/.test(btn("roll_weaponmanual_noimpale") + btn("roll_weaponmanual_impale")));
[ "impale", "noimpale" ].forEach((t) => {
	const body = (html.match(new RegExp(`<rolltemplate class="sheet-rolltemplate-coc-attack-1-${t}">([\\s\\S]*?)</rolltemplate>`)) || [])[1] || "";
	check(`C6 the ${t} card prints the Note row`, /\{\{#weaponnote\}\}[\s\S]*?data-i18n="weapon_card_note-u"[\s\S]*?\{\{weaponnote\}\}[\s\S]*?\{\{\/weaponnote\}\}/.test(body));
});

/* ── O. owned rows ────────────────────────────────────────────────────── */
Object.entries(SC).forEach(([ n, x ]) => {
	const own = (k, more) => { STORE = { [x.pick(k)]: k, [x.a("rev")]: "2027-01-01", ...more }; x.open(); };
	own("veilcore_breach_cannon", { [x.dmg]: "5d10", [x.a("cap_pcell")]: "1" });
	eq(`O1 ${n} Veilcore`, [ STORE[x.dmg], STORE[x.a("cap_pcell")], STORE[x.a("rev")], /damage2=\[\[5d10\]\]/.test(STORE[x.a("card_extra")]) ], [ "3d10", "0", "2027-01-02", true ]);
	eq(`O2 ${n} Veilcore's line`, logs(), [ "Cap 3 (P-CELL) → 3; Damage 5d10 → 3d10; Damage Type Veil → Physical; Weapon Traits Veil-Linked → —" ]);
	x.open(); eq(`O3 ${n} logged once`, logs().length, 1);
	own("riftpiercer_rocket_launcher", { [x.malf]: "00", [x.range]: "E/S/M", [x.a("max_range")]: "M" });
	eq(`O4 ${n} Riftpiercer`, [ STORE[x.malf], STORE[x.range], STORE[x.a("max_range")], logs() ], [ "—", "E/S/M/L", "L", [ "Malf 00 → —; Range E/S/M → E/S/M/L" ] ]);
	own("sablecorp_emberlash_pistol", { [x.a("rarity")]: "R" });
	eq(`O5 ${n} a rarity reaches the row`, [ STORE[x.a("rarity")], logs() ], [ "P", [ "Rarity Restricted → Permit Required" ] ]);
});
const G = "repeating_grenadesmdr_-g_";
STORE = { [G + "grenade_preset_mdr"]: "flashbang_grenade", [G + "grenade_rarity_mdr"]: "C" }; W.initGrenadeComputedAttrs();
eq("O6 an owned Flashbang is Permit Required and logged", [ STORE[G + "grenade_rarity_mdr"], STORE[G + "grenade_rev_mdr"], logs() ], [ "P", "2027-01-02", [ "Rarity Common → Permit Required" ] ]);
W.initGrenadeComputedAttrs(); eq("O7 logged once", logs().length, 1);
STORE = {}; fire(G + "grenade_preset_mdr", "flashbang_grenade"); W.initGrenadeComputedAttrs(); eq("O8 a fresh pick logs nothing", logs(), []);
check("O9 the grenade row holds its stamp", /name="attr_grenade_rev_mdr" value=""/.test(markup));

/* ── M. a weapon short of rounds ──────────────────────────────────────── */
const short = (base, cap, left, mode) => {
	STORE = { r_cap: cap, r_modes_base: base, r_modes_available: base, r_mode: mode };
	for (let n = left + 1; n <= W.parseCapRating(cap).capCount; n++) STORE[`r_box_${n}`] = "1";
	W.updateCapCounter("r_cap", (n) => `r_box_${n}`, "r_count", 15, "r_mode", "r_modes_available");
	return [ STORE.r_modes_available, STORE.r_mode, STORE.r_count ];
};
eq("M1 the Torchwall with 2 rounds keeps FA", short("fa", "belt_15", 2, "fa"), [ "fa", "fa", "2/15" ]);
eq("M2 the MG-7 with 1 round falls to BF", short("bf fa", "belt_10", 1, "fa"), [ "bf", "bf", "1/10" ]);
eq("M3 the MG-7 with 2 rounds offers BF only", short("bf fa", "belt_10", 2, "fa"), [ "bf", "bf", "2/10" ]);
eq("M4 a weapon with SS still falls back to it", short("ss bf", "cap_2", 0, "bf"), [ "ss", "ss", "0/2" ]);

if (fails.length) { say(`FAIL — ${fails.length}:`); fails.forEach((f) => say("   " + f)); process.exit(1); }
say("PASS — the weapons match Volume II, prices show, and the heavy weapons' rules reach the card and their owners");
