#!/usr/bin/env node
/* test_weapon_mods.js — Volume II weapon modifications and feed options (Todo 56, 2027-01-02).
 *
 *   B  book     every mod and the Extended Magazine have the Chapter 10 price, rarity and slot and cite Volume II; no add-on Drum and no M-32 in the
 *               explosives map
 *   F  fits     the limits Volume II adds: who takes a Compensator, Precision Choke, Recoil System, Quick-Select, Quick-Load, M-32, Extended Magazine
 *   H  hit      the distance modifier with a Magnification Scope and with Scoped, at every band; the Precision Choke; nothing is a die any more
 *   T  tags     the ACTIVE line says what is fitted, what it gives and when it does nothing
 *   C  clicks   on weapon1, a preset row and a manual row: a Slug Barrel rolls 2d8 plus the modifier, caps the modes and gives both back; it keeps the
 *               slugs under Breacher Slugs; the M-32 takes the barrel slot; Ext. Mag adds one, and is refused where it does not fit
 *   O  open     an owned weapon loses a part it cannot take and an add-on Drum, with a Change Log line each, once, and gets its capacity back; what fits
 *               stays; a Slug Barrel fitted before gets its damage; a manual row loses the Drum
 *   U  display  each grid has the button, its flag and a rule that lights it; no Drum button, attr or rule is left;
 *               every mod button has a help bubble whose name, price, rarity and effect are the map's, under a wrapper with no position (Todo 200)
 *
 * Usage: node test_weapon_mods.js ghost_of_arcadia.html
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
try { W = new Function(worker + "\nregisterWeaponManualWatchers();\nreturn { weaponDataMap, weaponModDataMap, weaponFeedDataMap, explosivesDataMap, weaponPartFits, weaponFeed, computeWeaponHit, computeWeaponDice, buildTagsStr, deriveWeaponTags, initWeaponComputedAttrs, initWeapon1ModButtons, initWeaponManualAttrs, weaponPresetSlotBySkill };")(); }
catch (e) { say(`FAIL — worker threw at load: ${e.message}`); process.exit(1); }
const MAP = W.weaponDataMap;
const slot = (k) => W.weaponPresetSlotBySkill[MAP[k].skill];

const MOD = W.weaponModDataMap, EXT = W.weaponFeedDataMap.extended_magazine;

/* ── B. the book ──────────────────────────────────────────────────────── */
const BOOK = {
	bio_coded: [ "internal", 1000, "common" ], compensator: [ "barrel_muzzle", 1200, "common" ], coreline_m32: [ "barrel_muzzle", 2200, "permit" ], internal_recoil_system: [ "internal", 2200, "permit" ],
	magnification_scope: [ "optics", 900, "common" ], precision_choke: [ "barrel_muzzle", 600, "common" ], quick_load_system: [ "internal", 1200, "common" ], quick_select_trigger_module: [ "internal", 800, "common" ],
	reflex_sight: [ "optics", 700, "common" ], silencer: [ "barrel_muzzle", 1000, "restricted" ], slug_barrel: [ "barrel_muzzle", 1200, "permit" ], smartlink: [ "internal", 1500, "permit" ],
	suppressor: [ "barrel_muzzle", 1800, "permit" ], thermal_scope: [ "optics", 2800, "permit" ],
};
eq("B1 the mods", Object.fromEntries(Object.entries(MOD).map(([ k, m ]) => [ k, [ m.slot, m.cost, m.rarity ] ])), BOOK);
[ ...Object.entries(MOD), [ "extended_magazine", EXT ] ].forEach(([ k, m ]) => {
	eq(`B2 ${k} cites Volume II`, [ m.source.doc, m.source.version ], [ "field_reference-u", "3.261221" ]);
	check(`B3 ${k} has a name and an effect`, !!TRANS[m.name_key] && !!TRANS[m.effect_summary_key]);
});
check("B4 a Smartlink costs half the weapon if that is higher", MOD.smartlink.cost_or_half_weapon === true);
eq("B5 the Extended Magazine", [ EXT.cost, EXT.rarity, EXT.capacity_bonus, EXT.slot ], [ 500, "common", 1, undefined ]);
check("B6 the M-32 is a rifle mod, not an explosive", !W.explosivesDataMap.coreline_m32_launcher && MOD.coreline_m32.launcher.range === "L");

/* ── F. what fits ─────────────────────────────────────────────────────── */
const fits = (w, m) => W.weaponPartFits(MAP[w], m === "extmag" ? EXT : MOD[m]);
const who = (m) => Object.keys(MAP).filter((w) => fits(w, m));
eq("F1 a Precision Choke: conventional shotguns that reach Medium", who("precision_choke"), [ "blackforge_splatterhawk", "ironbrand_riot_870", "talon_tactical_sentry", "volkov_harrow_10_drum" ]);
eq("F2 a Slug Barrel: every conventional shotgun", who("slug_barrel"), [ "blackforge_razorjaw", "blackforge_splatterhawk", "ironbrand_riot_870", "talon_tactical_sentry", "volkov_harrow_10_drum" ]);
Object.keys(MAP).forEach((w) => {
	const e = MAP[w], t = e.traits || [], rate = String(e.cap.rating);
	if (fits(w, "compensator")) check(`F3 ${w} may take a Compensator`, [ "handgun", "smg", "rifle" ].includes(e.category) && !t.includes("loud") && !t.includes("veil_linked") && e.mode.includes("SA"));
	[ "silencer", "suppressor", "slug_barrel", "precision_choke" ].forEach((m) => { if (fits(w, m)) check(`F4 ${w} with a ${m} is not Veil-Linked`, !t.includes("veil_linked")); });
	if (fits(w, "internal_recoil_system")) check(`F5 ${w} fires BF or FA`, e.mode.includes("BF") || e.mode.includes("FA"));
	if (fits(w, "quick_select_trigger_module")) check(`F6 ${w} has two modes`, e.mode.length > 1);
	if (fits(w, "quick_load_system")) check(`F7 ${w} feeds from a Mag or Drum`, /^(cap|drum)_/.test(rate) && !e.cap.pcell);
	if (fits(w, "coreline_m32")) check(`F8 ${w} is a rifle with the slot`, e.category === "rifle" && e.subcategory !== "tranq" && e.mod_slots.includes("barrel_muzzle"));
	eq(`F9 ${w} Extended Magazine`, fits(w, "extmag"), /^cap_/.test(rate) && !e.cap.pcell && [ "handgun", "smg", "shotgun", "rifle" ].includes(e.category));
});
eq("F10 and some do", [ fits("farsight_9_compact", "compensator"), fits("krontek_diplomat", "silencer"), fits("volkov_f74_drumfire", "quick_load_system"), fits("volkov_reaver_22", "internal_recoil_system"), fits("talon_s13_recon", "coreline_m32"), fits("razorline_mg7_lmg", "quick_select_trigger_module") ], Array(6).fill(true));
eq("F11 feeds", [ "talon_s13_recon", "volkov_f74_drumfire", "razorline_mg7_lmg", "sablecorp_veilburst_smg", "reaver_mk6_revolver" ].map((w) => W.weaponFeed(MAP[w])), [ "mag", "drum", "belt", "pcell", "rounds" ]);

/* ── H. the roll ──────────────────────────────────────────────────────── */
const P = "repeating_weaponsmdr_-ab1_", M = "repeating_weaponmanual_-cd1_";
const bag = (o) => W.deriveWeaponTags(Object.fromEntries(Object.entries({ range_band: "medium", max_range: "X", category: "rifle", mode: "sa", ...o }).map(([ k, v ]) => [ `weapon1_mdr_${k}`, v ])), "weapon1", "", {});
const BANDS = [ "engaged", "short", "medium", "long", "extreme" ];
const sit = (o) => BANDS.map((b) => W.computeWeaponHit(bag({ ...o, range_band: b })).sitMod);
eq("H1 distance alone", sit({}), [ 0, 10, 0, -10, -20 ]);
eq("H2 a Magnification Scope", sit({ optics: "magnification" }), [ 0, 10, 0, 0, -10 ]);
eq("H3 Scoped", sit({ trait_scoped: "1" }), [ -10, 0, 0, 0, -10 ]);
eq("H4 both count once", sit({ optics: "magnification", trait_scoped: "1" }), [ -10, 0, 0, 0, -10 ]);
eq("H5 Scoped holds under another optic", sit({ optics: "reflex", trait_scoped: "1" }), [ -10, 0, 0, 0, -10 ]);
const choke = (o) => W.computeWeaponHit(bag({ category: "shotgun", max_range: "M", barrel: "Precision Choke", ...o })).bonus;
eq("H6 a Precision Choke: +10% at Medium in SS or SA, not in BF or FA, not at another band, not with slugs",
	[ choke({ mode: "ss" }), choke({}), choke({ mode: "bf" }), choke({ mode: "fa" }), choke({ range_band: "short" }), choke({ ammo_type: "breacher_slugs", ammo_active: "1" }), choke({ ammo_type: "breacher_slugs", ammo_active: "0" }) ], [ 10, 10, 0, 0, 0, 0, 10 ]);

/* ── T. the ACTIVE line ───────────────────────────────────────────────── */
const line = (o) => W.buildTagsStr(bag(o));
eq("T1 a scope at Long", line({ optics: "magnification", range_band: "long" }), "SA  •  Mag Scope  •  Long 0%");
eq("T2 Scoped at Engaged", line({ trait_scoped: "1", range_band: "engaged", category: "handgun" }), "SA  •  Scoped  •  Engaged (−1 die)  •  Engaged −10%");
eq("T3 a Suppressor", [ line({ barrel: "Suppressor" }), line({ barrel: "Suppressor", mode: "bf" }), line({ barrel: "Suppressor", mode: "bf", ammo_type: "subsonic_rounds", ammo_active: "1" }), line({ barrel: "Suppressor", mode: "fa", ammo_type: "subsonic_rounds", ammo_active: "1" }) ],
	[ "SA  •  Suppressor", "BF ×2 (−1 die)  •  Suppressor (no effect)", "BF ×2 (−1 die)  •  Suppressor", "FA ×3 (−2 dice)  •  Suppressor (no effect)" ]);
eq("T4 a choke that helps", line({ barrel: "Precision Choke", category: "shotgun", max_range: "M" }), "SA  •  Precision Choke +10%");
eq("T5 slugs reach one band further", line({ barrel: "Slug Barrel", category: "shotgun", max_range: "M", range_band: "long" }), "SA  •  Slug Barrel  •  Long −10%");
eq("T6 setup goes last, and full cover replaces the line", [ line({ setup_rule: "bipod", setup_state: "unset" }).split("  •  ").length, line({ setup_rule: "bipod", target_cover: "full" }) ], [ 2, "⚠ WARNING: Target in Full Cover" ]);

/* ── C. the buttons ───────────────────────────────────────────────────── */
const change = (a) => fire(eventOf(a), { sourceAttribute: a, newValue: STORE[a] });
const ROWS = {
	weapon1: { a: (c) => `weapon1_mdr_${c}`, flag: (c) => `weapon1_btn_${c}_mdr`, pick: (k) => { const s = `weapon1_mdr_weapon_preset_${slot(k)}`; STORE[s] = k; change(s); }, click: (b) => fire(`clicked:weapon1-${b}`, {}) },
	preset:  { a: (c) => (/^effective/.test(c) ? `${P}weapon_${c}` : `${P}weapon_${c}_mdr`), flag: (c) => `${P}weapon_btn_${c}_mdr`, pick: (k) => { const s = `${P}weapon_preset_${slot(k)}_mdr`; STORE[s] = k; change(s); }, click: (b) => fire(`clicked:repeating_weaponsmdr:weapon-${b}`, { sourceAttribute: `${P}weapon-${b}` }) },
	manual:  { a: (c) => (/^effective/.test(c) ? `${M}weapon_${c}` : `${M}weapon_${c}_mdr`), flag: (c) => `${M}weapon_btn_${c}_mdr`, pick: (k) => { STORE[`${M}weaponskill_mdr`] = `@{${MAP[k].skill}_mdr}`; change(`${M}weaponskill_mdr`);
		STORE[`${M}weapondamage_mdr`] = MAP[k].damage; change(`${M}weapondamage_mdr`); STORE[`${M}weaponcap_mdr`] = String(MAP[k].cap.rating).split("_")[1]; change(`${M}weaponcap_mdr`); }, click: (b) => fire(`clicked:repeating_weaponmanual:weapon-${b}`, { sourceAttribute: `${M}weapon-${b}` }) },
};
Object.entries(ROWS).forEach(([ name, r ]) => {
	const x = (c) => STORE[r.a(c)], dmg = () => `${x("effective_numdice")}d${x("effective_dicesize")}+${x("effective_bonus")}`;
	STORE = {}; r.pick("talon_tactical_sentry");
	const own = [ dmg(), x("modes_available") ];
	eq(`C1 ${name} the Sentry`, own[0], "3d6+1");
	r.click("barrel-sb"); eq(`C2 ${name} a Slug Barrel rolls 2d8 plus the modifier`, [ x("barrel"), dmg(), x("effective_ammo_card") ], [ "Slug Barrel", "2d8+1", "" ]);
	r.click("ammo-br"); eq(`C3 ${name} Breacher Slugs through it`, [ dmg(), /1d8/.test(x("effective_ammo_card")) ], [ "2d8+1", true ]);
	r.click("ammo-br"); r.click("barrel-pc"); eq(`C4 ${name} replacing it gives the shot back`, [ x("barrel"), dmg(), x("modes_available") ], [ "Precision Choke", ...own ]);
	STORE = {}; r.pick("volkov_harrow_10_drum");
	r.click("mode-fa"); eq(`C5 ${name} Full Auto`, x("mode"), "fa");
	r.click("barrel-sb"); check(`C6 ${name} a Slug Barrel leaves no Full Auto`, !/fa|bf/.test(x("modes_available")) && x("mode") !== "fa", `${x("modes_available")} ${x("mode")}`);
	r.click("mode-fa"); check(`C7 ${name} and refuses it`, x("mode") !== "fa");
	r.click("barrel-sb"); check(`C8 ${name} taking it off gives Full Auto back`, /fa/.test(x("modes_available")) && dmg() === "3d6+0", `${x("modes_available")} ${dmg()}`);
	STORE = {}; r.pick("talon_s13_recon");
	eq(`C9 ${name} the rifle offers the M-32 and Ext. Mag`, [ STORE[r.flag("barrel_m32")], STORE[r.flag("feed_extmag")] ], [ "1", "1" ]);
	r.click("barrel-su"); r.click("barrel-m32"); eq(`C10 ${name} the M-32 takes the barrel slot`, x("barrel"), "M-32");
	r.click("loadout-extmag"); eq(`C11 ${name} Ext. Mag adds one`, [ x("loadout"), x("cap_rating") ], [ "extmag", "cap_7" ]);
	r.click("loadout-extmag"); eq(`C12 ${name} and comes off`, [ x("loadout"), x("cap_rating") ], [ "", "cap_6" ]);
	STORE[r.flag("feed_extmag")] = "0"; r.click("loadout-extmag"); eq(`C13 ${name} it is refused where it does not fit`, x("loadout"), "");
	check(`C14 ${name} no Drum handler`, !Object.keys(HANDLERS).some((e) => /loadout-drum/.test(e)));
});

/* with no Cap typed, the counter does not compose the modes, so the barrel buttons do it alone */
STORE = { [`${M}weaponskill_mdr`]: "@{firearms_shotgun_mdr}" }; change(`${M}weaponskill_mdr`);
ROWS.manual.click("barrel-sb"); ROWS.manual.click("barrel-pc");
eq("C15 a manual row with no Cap gets its modes back when a Slug Barrel is replaced", [ STORE[`${M}weapon_barrel_mdr`], STORE[`${M}weapon_modes_available_mdr`] ], [ "Precision Choke", "ss sa fa" ]);

/* ── O. on open ───────────────────────────────────────────────────────── */
const logs = () => Object.keys(STORE).filter((k) => /^repeating_changelog_.*_log_detail$/.test(k)).map((k) => STORE[k]).sort();
[ [ "weapon1", W.initWeapon1ModButtons ], [ "preset", W.initWeaponComputedAttrs ] ].forEach(([ name, open ]) => {
	const r = ROWS[name], x = (c) => STORE[r.a(c)], seed = (k, o) => { STORE = {}; r.pick(k); Object.entries(o).forEach(([ c, v ]) => { STORE[r.a(c)] = v; }); };
	seed("ironbrand_riot_870", { barrel: "Compensator", mod_internal: "qst" }); open();
	eq(`O1 ${name} parts that no longer fit come off`, [ x("barrel"), x("mod_internal") ], [ "", "" ]);
	eq(`O2 ${name} with a line each`, logs(), [ "Compensator removed: this weapon cannot take it in Volume II.", "Quick-Select Trigger removed: this weapon cannot take it in Volume II." ]);
	open(); eq(`O3 ${name} once`, logs().length, 2);
	seed("volkov_f74_drumfire", { loadout: "drum", cap_rating: "drum_8", cap_display: "d8" }); open();
	eq(`O4 ${name} the add-on Drum goes and the capacity is its own`, [ x("loadout"), x("cap_rating"), x("cap_display"), logs() ], [ "", "drum_7", "d7", [ "Add-on Drum removed: Volume II has none. Capacity is back to the weapon's own." ] ]);
	seed("reaver_mk6_revolver", { loadout: "extmag", cap_rating: "tracked_7" }); open();
	eq(`O5 ${name} a revolver loses its Ext. Mag`, [ x("loadout"), x("cap_rating"), logs().length ], [ "", "tracked_6", 1 ]);
	seed("talon_s13_recon", { barrel: "Suppressor", optics: "magnification", loadout: "extmag", cap_rating: "cap_7" }); open();
	eq(`O6 ${name} what fits stays`, [ x("barrel"), x("optics"), x("loadout"), x("cap_rating"), logs() ], [ "Suppressor", "magnification", "extmag", "cap_7", [] ]);
	seed("talon_tactical_sentry", { barrel: "Slug Barrel" }); open();
	eq(`O7 ${name} a Slug Barrel fitted before gets its damage`, [ x("effective_numdice"), x("effective_dicesize"), x("effective_bonus") ], [ "2", "8", "1" ]);
});
STORE = {}; ROWS.manual.pick("talon_s13_recon"); Object.assign(STORE, { [`${M}weapon_loadout_mdr`]: "drum", [`${M}weapon_cap_rating_mdr`]: "cap_7", [ROWS.manual.flag("barrel_m32")]: "" }); W.initWeaponManualAttrs();
eq("O8 a manual row loses the Drum and gets the new buttons", [ STORE[`${M}weapon_loadout_mdr`], STORE[`${M}weapon_cap_rating_mdr`], STORE[ROWS.manual.flag("barrel_m32")] ], [ "", "cap_6", "1" ]);

/* ── U. display ───────────────────────────────────────────────────────── */
eq("U1 a grid of six barrel buttons on each row kind", (markup.match(/<div class="sheet-weapon-barrel-grid">(?:\s*<div class="sheet-weapon-mod-tip[^"]*">\s*<button[^>]*>[^<]*<\/button>\s*<div class="sheet-tooltip-bubble">.*<\/div>\s*<\/div>){6}\s*<\/div>/g) || []).length, 3);
[ [ "barrel_m32", "barrel", "barrel-m32" ], [ "feed_extmag", "loadout", "loadout-extmag" ] ].forEach(([ f, g, c ]) => [ "weapon", "weapon1" ].forEach((w) => {
	check(`U2 ${w} ${f} lights its button`, new RegExp(`input\\[name="attr_${w}_btn_${f}_mdr"\\]\\[value="1"\\]\\s*~ \\.sheet-weapon-${g}-grid \\.${c}[, ]`).test(css));
	eq(`U3 ${w} ${f} is declared before its grid`, (markup.match(new RegExp(`name="attr_${w}_btn_${f}_mdr" value="0"/>\\s*<div class="sheet-weapon-${g}-grid">`, "g")) || []).length, w === "weapon1" ? 1 : 2);
}));
check("U4 nothing is left of the add-on Drum", !/loadout-drum|drum_eligible/.test(html + css) && !TRANS["weapon_loadout_drum-u"]);
check("U5 the M-32 fires to Long", /Long range/.test(TRANS["grenade_m32_medium-u"]) && /Long range/.test(TRANS["grenade_delivery_note_m32-u"]) && !/M-32 — Medium/.test(html));

/* U6 to U9, the help bubble on each mod button (Todo 200): name, price and rarity, effect, all from the DataMaps */
const MODS = { ...W.weaponModDataMap, ...W.weaponFeedDataMap };
const RARITY = { common: "ct_rarity_common-u", permit: "ct_rarity_permit-u", restricted: "ct_rarity_restricted-u", illegal: "ct_rarity_illegal-u" };
const tips = [ ...markup.matchAll(/<div class="sheet-weapon-mod-tip tip-([\w-]+)">\s*<button type="action" class="sheet-\w+-btn ([\w-]+)"[^>]*>[^<]*<\/button>\s*<div class="sheet-tooltip-bubble"><div class="tooltip-label" data-i18n="([^"]+)">([^<]*)<\/div><span data-i18n="([^"]+)">([^<]*)<\/span><span data-i18n="([^"]+)">([^<]*)<\/span><\/div>\s*<\/div>/g) ];
eq("U6 a bubble on every mod button of the three row kinds", [ tips.length, (markup.match(/class="sheet-(?:optics|barrel|internal|loadout)-btn /g) || []).length ], [ 45, 45 ]);
tips.forEach(([ , tip, btn, name, nameText, price, priceText, effect, effectText ]) => {
	eq(`U6 ${btn} is wrapped under its own name`, tip, btn);
	const entry = Object.values(MODS).find((m) => m.name_key === name);
	check(`U7 ${btn} names a part`, !!entry);
	if (!entry) return;
	const cost = `${entry.cost.toLocaleString("en-US")} Cr${entry.cost_or_half_weapon ? ", or half the price of the weapon if that is higher" : ""} • ${TRANS[RARITY[entry.rarity]]}`;
	eq(`U7 ${btn} shows the map's price and rarity, and its effect`, [ TRANS[price], effect ], [ cost, entry.effect_summary_key ]);
	eq(`U7 ${btn} falls back to the same English`, [ nameText, priceText, effectText ], [ TRANS[name], TRANS[price], TRANS[effect] ]);
});
const live = css.replace(/\/\*[\s\S]*?\*\//g, "");
const tipRules = [ ...live.matchAll(/([^{}]*)\{([^{}]*)\}/g) ].filter((r) => r[1].split(",").some((x) => /\.sheet-weapon-mod-tip(?:\.[\w-]+)?\s*$/.test(x.trim())));
check("U8 the wrapper of an action button has no position, and takes the hover", tipRules.length > 0 && tipRules.every((r) => !/position\s*:/.test(r[2])) && tipRules.some((r) => /pointer-events: auto/.test(r[2])));
check("U8 no mod button sits in the positioned tooltip wrapper", !/sheet-skill-tooltip[^>]*>\s*<button type="action" class="sheet-(?:optics|barrel|internal|loadout)-btn/.test(markup));
check("U9 a hover shows the bubble", /\.sheet-weapon-mod-tip:hover \.sheet-tooltip-bubble \{\s*visibility: visible;/.test(live));
check("U9 Quick-Load keeps its two columns", /\.tip-internal-qls \{ grid-column: 1 \/ span 2; \}/.test(live) && /\.tip-internal-qst \{ grid-column: 3; \}/.test(live));

if (fails.length) { say(`FAIL — ${fails.length} of ${n}:`); fails.slice(0, 40).forEach((f) => say("   " + f)); process.exit(1); }
say(`PASS — weapon mods and feed options (${n} checks)`);
