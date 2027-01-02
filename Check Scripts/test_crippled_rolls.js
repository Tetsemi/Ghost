#!/usr/bin/env node
/* test_crippled_rolls.js — Crippled conditions reach the rolls they penalise (Todo 184, ruled by Kameron 2027-01-01).
 *
 * Volume II §18.8: a Catastrophic or Total Destruction Major Wound cripples its Location. Each active condition adds a Crippled row to the
 * chat card of every roll it penalises ("+1 Penalty Die (Head)", and notes such as a two-handed weapon being unusable); nothing is
 * rolled for the player, who applies the dice with Bonus/Penalty. Movement limits turn the Move rate red and list themselves in its bubble.
 * Executes the whole worker under stub Roll20 globals.
 *
 *   D  data      every group names a skill or characteristic with a Crippled card attr; dice, eye, notes and move name real Locations,
 *                groups and translation keys
 *   C  cards     recalcCrippledRolls writes each card attr from the wound rows: Head gives every roll a die and the Eye box a second to
 *                ranged attacks and Perception; Chest and Abdomen physical rolls; the dominant arm weapon and hand rolls; either arm the
 *                two-handed note; the Leg the Athletics note; below Catastrophic, with no Location, or brought below by Protective
 *                Cyberware, nothing; dice add up across Locations
 *   V  move      Leg, Chest and Abdomen turn the Move rate red and list their limits; the arms and Head do not
 *   R  refs      a weapon or grenade row's reference follows its picked skill, by the watcher and on open, in every section with a skill pick
 *   B  buttons   every PC percentile roll button carries a Crippled attr just before Bonus/Penalty, the one for its own skill where a
 *                condition can reach it; every attr it names has its hidden input; minions do not
 *   T  templates the three percentile card templates show the Crippled row before Bonus/Penalty
 *   O  open      recalcMajorWounds refreshes the card attrs and the open path syncs the references
 *   M  markup    the Move rate's bubble and red flag, and the Head wound's Eye box shown only on a Head row
 *
 * Usage: node test_crippled_rolls.js ghost_of_arcadia.html
 */
const fs = require("fs");
const nodePath = require("path");
const say = console.log.bind(console);
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const dir = nodePath.dirname(htmlPath);
const html = fs.readFileSync(htmlPath, "utf8").replace(/\r/g, "");
const css = fs.readFileSync(nodePath.join(dir, "ghost_of_arcadia.css"), "utf8").replace(/\r/g, "");
const TR = JSON.parse(fs.readFileSync(nodePath.join(dir, "translation.json"), "utf8"));
const markup = html.slice(0, html.indexOf('<script type="text/worker">'));
const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const stripJs = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const stripCss = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "");
const fails = [];
const check = (name, ok, detail) => { if (!ok) fails.push(`${name}${detail !== undefined ? ` — ${typeof detail === "string" ? detail : JSON.stringify(detail)}` : ""}`); };
const eq = (name, got, want) => check(name, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);

let STORE = {}, ID = 0;
const rowsOf = (section) => {
	const set = new Set();
	Object.keys(STORE).forEach((k) => { const m = k.match(new RegExp(`^${section}_(-[A-Za-z0-9]+)_`)); if (m) set.add(m[1]); });
	return [ ...set ];
};
const handlers = {};
Object.assign(globalThis, {
	on: (events, fn) => String(events).split(/\s+/).filter(Boolean).forEach((e) => { (handlers[e] = handlers[e] || []).push(fn); }),
	getAttrs: (ks, cb) => cb(Object.fromEntries(ks.map((k) => [ k, STORE[k] ]))),
	setAttrs: (o, a, b) => { for (const k in o) STORE[k] = String(o[k]); const done = typeof a === "function" ? a : b; if (done) done(); },
	getSectionIDs: (s, cb) => cb(rowsOf(s)), removeRepeatingRow: (r) => { Object.keys(STORE).forEach((k) => { if (k.startsWith(r + "_")) delete STORE[k]; }); },
	generateRowID: () => `-New${++ID}`, getTranslationByKey: (k) => TR[k] || false, getTranslationLanguage: () => "en", setTranslation() {},
	startRoll: (t, cb) => { if (cb) cb({ rollId: "r", results: {} }); }, finishRoll() {},
});
const quiet = console.log; console.log = () => {};
let W;
try { W = new Function(worker + "\nreturn { majorWoundDataMap, skillDataMap, CRIPPLED_KEYS, CRIPPLED_REF_FIELDS, crippledCardFor, crippledRefFor, recalcCrippledRolls, syncCrippledRefs, recalcMajorWounds };")(); }
catch (e) { console.log = quiet; say("FAIL — worker threw at load: " + e.message); process.exit(1); }
console.log = quiet;
const fire = (event, info) => { const q = console.log; console.log = () => {}; (handlers[event] || []).forEach((fn) => fn(info || {})); console.log = q; };
const call = (fn, ...args) => { const q = console.log; console.log = () => {}; fn(...args); console.log = q; };
const cr = W.majorWoundDataMap.crippled_rolls;
const locs = W.majorWoundDataMap.locations;

/* ── D. data ── */
const NON_SKILL = [ "con", "dex", "str" ];	/* the characteristics */
Object.entries(cr.groups).forEach(([g, keys]) => keys.forEach((k) => check(`D1 ${g}: ${k} is a skill or characteristic`, W.skillDataMap[k] || NON_SKILL.includes(k))));
W.CRIPPLED_KEYS.forEach((k) => check(`D2 ${k} has its hidden card attr`, new RegExp(`<input type="hidden" name="attr_${k}_crippled_roll" value=""/>`).test(markup)));
const groupOk = (g) => g === "all" || cr.groups[g];
Object.entries(cr.dice).forEach(([loc, gs]) => { check(`D3 dice Location ${loc}`, locs[loc]); gs.forEach((g) => check(`D3 dice group ${g}`, groupOk(g))); });
cr.eye.forEach((g) => check(`D4 eye group ${g}`, groupOk(g)));
cr.notes.forEach((n) => { n.location.forEach((l) => check(`D5 note Location ${l}`, locs[l])); check(`D5 note group ${n.group}`, groupOk(n.group)); check(`D5 note text ${n.text}`, TR[n.text]); });
Object.entries(cr.move).forEach(([loc, key]) => { check(`D6 move Location ${loc}`, locs[loc]); check(`D6 move text ${key}`, TR[key]); });
[ "mw_crip_card-u", "mw_crip_card_die-u", "mw_crip_card_dice-u", "mw_crip_card_eye-u", "move_rate_help-u", "mw_eye-u", "mw_eye_title-u", "mw_eye_help-u" ].forEach((k) => check(`D7 key ${k}`, TR[k]));

/* ── C. cards ── */
const MW = "repeating_majorwounds";
const run = (wounds) => {
	STORE = {};
	wounds.forEach((w, i) => {
		const p = `${MW}_-w${i}_`;
		STORE[`${p}mw_roll`] = String(w.roll); STORE[`${p}mw_location`] = w.loc || ""; STORE[`${p}mw_type`] = w.type || "physical";
		STORE[`${p}mw_protected`] = w.p ? "1" : "0"; STORE[`${p}mw_eye`] = w.eye ? "1" : "0";
	});
	call(W.recalcCrippledRolls);
};
const card = (k) => STORE[k ? `${k}_crippled_roll` : "crippled_roll_general"];
const die = (list) => `{{crippled=+1 Penalty Die (${list})}}`;
const CAT = 96;	/* Catastrophic */
run([]);
eq("C1 no wounds: every card attr empty", [ card(""), ...W.CRIPPLED_KEYS.map(card) ].filter((x) => x !== "").length, 0);
run([ { roll: CAT, loc: "head" } ]);
eq("C2 Head: a die on a roll no group names", card(""), die("Head"));
eq("C2 Head: a die on Perception", card("perception"), die("Head"));
eq("C2 Head: one die on a rifle, no eye", card("firearms_rifle"), die("Head"));
run([ { roll: CAT, loc: "head", eye: true } ]);
eq("C3 Head and eye: two dice on a rifle", card("firearms_rifle"), "{{crippled=+2 Penalty Dice (Head; Head, eye)}}");
eq("C3 Head and eye: two on Perception", card("perception"), "{{crippled=+2 Penalty Dice (Head; Head, eye)}}");
eq("C3 Head and eye: one on Medicine", card("medicine"), die("Head"));
run([ { roll: CAT, loc: "chest" } ]);
eq("C4 Chest: STR", card("str"), die("Chest"));
eq("C4 Chest: Athletics", card("athletics"), die("Chest"));
eq("C4 Chest: nothing on Electronics", card("electronics"), "");
eq("C4 Chest: nothing on a general roll", card(""), "");
run([ { roll: CAT, loc: "abdomen" } ]);
eq("C5 Abdomen: Dodge", card("dodge"), die("Abdomen"));
run([ { roll: CAT, loc: "dominant_arm" } ]);
eq("C6 dominant arm: Electronics", card("electronics"), die("Dominant Arm"));
eq("C6 dominant arm: a rifle, with the two-handed note", card("firearms_rifle"), `{{crippled=+1 Penalty Die (Dominant Arm); ${TR["mw_crip_card_two_handed-u"]}}}`);
eq("C6 dominant arm: a handgun, no note", card("firearms_handgun"), die("Dominant Arm"));
eq("C6 dominant arm: a bow, with the two-handed note (Kameron, 2027-01-01)", card("archery"), `{{crippled=+1 Penalty Die (Dominant Arm); ${TR["mw_crip_card_two_handed-u"]}}}`);
eq("C6 dominant arm: nothing on STR", card("str"), "");
run([ { roll: CAT, loc: "non_dominant_arm" } ]);
eq("C7 non-dominant arm: the note alone on a shotgun", card("firearms_shotgun"), `{{crippled=${TR["mw_crip_card_two_handed-u"]}}}`);
eq("C7 non-dominant arm: nothing on a handgun", card("firearms_handgun"), "");
run([ { roll: CAT, loc: "leg" } ]);
eq("C8 leg: the Athletics note", card("athletics"), `{{crippled=${TR["mw_crip_card_leg-u"]}}}`);
eq("C8 leg: nothing on Dodge", card("dodge"), "");
run([ { roll: 95, loc: "head" } ]);
eq("C9 below Catastrophic: nothing", card(""), "");
run([ { roll: CAT, loc: "" } ]);
eq("C10 no Location: nothing", card(""), "");
run([ { roll: 100, loc: "head", p: true } ]);
eq("C11 Protective Cyberware takes 100 to 90: nothing", card(""), "");
run([ { roll: 100, loc: "head", p: true, type: "veil" } ]);
eq("C12 a Veil wound keeps its roll", card(""), die("Head"));
run([ { roll: CAT, loc: "head" }, { roll: 100, loc: "chest" } ]);
eq("C13 Head and Chest: two dice on Athletics", card("athletics"), "{{crippled=+2 Penalty Dice (Head; Chest)}}");
run([ { roll: CAT, loc: "head" }, { roll: 99, loc: "head" } ]);
eq("C14 two Head wounds: one condition", card(""), die("Head"));
run([ { roll: CAT, loc: "chest", eye: true } ]);
eq("C15 the Eye box counts on a Head wound only", card("perception"), "");
check("C16 no braces or pipes from a translation reach the card", !/[{}|]/.test(W.crippledCardFor("perception", [ "head" ], true).slice(11, -2)));

/* ── V. move ── */
run([ { roll: CAT, loc: "leg" } ]);
eq("V1 Leg: red, and its limit listed", [ STORE.crippled_move, STORE.crippled_move_note ], [ "1", TR["mw_crip_move_leg-u"] ]);
run([ { roll: CAT, loc: "chest" }, { roll: CAT, loc: "abdomen" } ]);
eq("V2 Chest and Abdomen: both listed", [ STORE.crippled_move, STORE.crippled_move_note ], [ "1", `${TR["mw_crip_move_chest-u"]} ${TR["mw_crip_move_abdomen-u"]}` ]);
run([ { roll: CAT, loc: "head" }, { roll: CAT, loc: "dominant_arm" } ]);
eq("V3 Head and arm: not red", [ STORE.crippled_move, STORE.crippled_move_note ], [ "0", " " ]);

/* ── R. refs ── */
eq("R1 a reachable skill", W.crippledRefFor("@{firearms_rifle_mdr}"), "@{firearms_rifle_crippled_roll}");
eq("R2 another skill", W.crippledRefFor("@{stealth_mdr}"), "@{crippled_roll_general}");
eq("R3 none picked", W.crippledRefFor(""), "@{crippled_roll_general}");
STORE = { "repeating_weaponsmdr_-a_weaponskill_mdr": "@{firearms_smg_mdr}" };
fire("change:repeating_weaponsmdr:weaponskill_mdr", { sourceAttribute: "repeating_weaponsmdr_-a_weaponskill_mdr" });
eq("R4 the watcher sets a weapon row's reference", STORE["repeating_weaponsmdr_-a_weapon_crippled_ref"], "@{firearms_smg_crippled_roll}");
STORE = { weapon1_skill_mdr: "@{melee_weapons_mdr}" };
fire("change:weapon1_skill_mdr", { sourceAttribute: "weapon1_skill_mdr" });
eq("R5 the watcher sets weapon1's reference", STORE.weapon1_crippled_ref, "@{melee_weapons_crippled_roll}");
STORE = { "repeating_grenademanual_-g_grenade_skill_mdr": "@{throw_mdr}", "repeating_weaponmanual_-m_weaponskill_mdr": "@{stealth_mdr}", weapon1_skill_mdr: "@{unarmed_mdr}" };
call(W.syncCrippledRefs);
eq("R6 on open: every row", [ STORE["repeating_grenademanual_-g_grenade_crippled_ref"], STORE["repeating_weaponmanual_-m_weapon_crippled_ref"], STORE.weapon1_crippled_ref ],
	[ "@{throw_crippled_roll}", "@{crippled_roll_general}", "@{unarmed_crippled_roll}" ]);
W.CRIPPLED_REF_FIELDS.forEach((f) => check(`R7 ${f.ref} has its hidden input${f.section ? ` in ${f.section}` : ""}`, new RegExp(`<input type="hidden" name="attr_${f.ref}" value="@\\{(archery|throw)_crippled_roll\\}"/>`).test(markup)));
W.CRIPPLED_REF_FIELDS.filter((f) => f.section).forEach((f) => {
	const m = markup.match(new RegExp(`<fieldset class="${f.section}">([\\s\\S]*?)</fieldset>`));
	check(`R8 ${f.section} holds ${f.ref}`, m && m[1].includes(`name="attr_${f.ref}"`));
});

[ ...markup.matchAll(/<fieldset class="(repeating_[a-z0-9]+)">([\s\S]*?)<\/fieldset>/g) ].forEach(([, sec, inner]) => {
	[ "weaponskill_mdr", "grenade_skill_mdr" ].forEach((sk) => { if (inner.includes(`name="attr_${sk}"`)) check(`R9 ${sec}'s ${sk} is watched`, W.CRIPPLED_REF_FIELDS.some((f) => f.section === sec && f.skill === sk)); });
});

/* ── B. buttons ── */
const btns = [ ...markup.matchAll(/<button[^>]*type="roll"[^>]*>/g) ].map((m) => m[0]);
let carried = 0;
btns.forEach((b) => {
	const v = (b.match(/value="([^"]*)"/) || [])[1] || "";
	const n = (b.match(/name="([^"]*)"/) || [])[1] || "?";
	if (!v.includes("{{bonusbtn=")) return;
	const minion = /minion/.test(n) || n === "roll_con_check_nopenalty";
	const m = v.match(/@\{([a-z0-9_]+)\} \{\{bonusbtn=/);
	const a = m && /crippled/.test(m[1]) ? m[1] : "";
	if (minion) { check(`B1 ${n} carries no Crippled row`, !a); return; }
	check(`B2 ${n} carries a Crippled attr before Bonus/Penalty`, a);
	if (!a) return;
	carried++;
	check(`B3 ${n}: ${a} has its input`, a === "crippled_roll_general" || new RegExp(`name="attr_${a}"`).test(markup));
	const sk = (v.match(/\{\{success=\[\[\{0, @\{([a-z0-9_]+)\}/) || [])[1] || "";
	const own = W.CRIPPLED_KEYS.find((k) => sk === `${k}_mdr` || sk === k);
	if (own && !/crippled_ref$/.test(a)) eq(`B4 ${n} rolls ${sk}: its own card attr`, a, `${own}_crippled_roll`);
	if (!own && a.endsWith("_crippled_roll") && a !== "crippled_roll_general") check(`B5 ${n} names ${a}`, [ "roll_medtech_skill_self", "roll_medtech_skill_other", "roll_vehicle_gunnery_check", "roll_vehicle_manual_gunnery" ].includes(n), sk);
});
check("B6 at least 147 buttons carry the row", carried >= 147, carried);
const src = stripJs(worker);
check("B7 the MedTech skill card carries its skill's row", /CRIPPLED_KEYS\.includes\(entry\.roll_required\)/.test(src));
check("B8 the spell cast card carries the general row", /\{\{roll1=\[\[1d100\]\]\}\} @\{crippled_roll_general\} \{\{bonusbtn=/.test(src));

/* ── T. templates ── */
[ "coc-1", "coc-attack-1-impale", "coc-attack-1-noimpale" ].forEach((t) => {
	const m = html.match(new RegExp(`<rolltemplate class="sheet-rolltemplate-${t}">([\\s\\S]*?)</rolltemplate>`));
	const body = m ? m[1] : "";
	const i = body.indexOf("{{#crippled}}"), j = body.indexOf("{{#bonusbtn}}");
	check(`T1 ${t} shows the Crippled row before Bonus/Penalty`, i > -1 && j > i && /\{\{#crippled\}\}[\s\S]*?data-i18n="mw_crip_card-u"[\s\S]*?\{\{crippled\}\}[\s\S]*?\{\{\/crippled\}\}/.test(body.slice(i, j)));
	/* the value cell every card bolds (K5 of test_roll_template_columns.js); template_value_bold is styled on coc-1 only, and printed plain on the attack cards */
	check(`T2 ${t}'s Crippled value is a template_value cell`, /<td class="template_value">\{\{crippled\}\}<\/td>/.test(body.slice(i, j)));
});

/* ── O. open ── */
const body = (name) => { const i = src.indexOf(`const ${name} =`); return i < 0 ? "" : src.slice(i, src.indexOf("\n};", i)); };
check("O1 recalcMajorWounds refreshes the card attrs", /recalcCrippledRolls\(done\)/.test(body("recalcMajorWounds")));
check("O2 the open path syncs the references", /syncCrippledRefs\(\)/.test(body("initializeSheetOnOpen")));
STORE = { [`${MW}_-o_mw_roll`]: "97", [`${MW}_-o_mw_location`]: "chest", [`${MW}_-o_mw_type`]: "physical" };
call(W.recalcMajorWounds);
eq("O3 recalcMajorWounds writes the cards", card("str"), die("Chest"));

/* ── M. markup ── */
check("M1 the Move rate bubble lists the note", /sheet-move-tip[\s\S]{0,600}data-i18n="move_rate_help-u"[\s\S]{0,300}name="attr_crippled_move_note"/.test(markup));
check("M2 the red flag sits just before the Move rate", /<input type="hidden" class="sheet-overflow-mirror" name="attr_crippled_move" value="0"\/>\s*<input class="sheet-attr-input sheet-edit-toggle-field" type="text" name="attr_mov"\/>/.test(markup));
/* the edit-mode rules give the Move rate its disabled colours in both modes, so the red must outrank them in both (sandbox, 2027-01-01) */
[ "off", "on" ].forEach((m) => check(`M6 the red reaches the Move rate with edit mode ${m}`, new RegExp(`\\.sheet-layout \\.sheet-edit-controller\\[value="${m}"\\] ~ \\* input\\.sheet-overflow-mirror\\[value="1"\\] ~ input\\.sheet-edit-toggle-field\\[name="attr_mov"\\][\\s\\S]*?\\{[^}]*background-image: linear-gradient\\(var\\(--cs_budget_over_bg\\)`).test(stripCss(css))));
/* the roll overlay covers the whole Move wrapper at z-index 2, so the label's bubble must sit above it (sandbox, 2027-01-01) */
check("M7 the Move rate label sits above the roll overlay", /\.sheet-move-wrapper \.sheet-move-tip \{\s*position: relative;\s*z-index: 3;\s*\}/.test(stripCss(css)));
const row = (markup.match(/<div class="flex-row sheet-mw-row">([\s\S]*?)<button/) || [])[1] || "";
check("M3 the Location flag comes before the Location cell", /<input type="hidden" class="sheet-mw-loc-flag" name="attr_mw_location" value=""\/>\s*<div class="flex-cell mw-location">/.test(row));
check("M4 the Eye box and its bubble sit in the Location cell", /mw-location">[\s\S]*?<\/select>\s*<div class="sheet-skill-tooltip has-notes sheet-mw-eye">[\s\S]*?name="attr_mw_eye"[\s\S]*?data-i18n="mw_eye_help-u"/.test(row));
check("M5 CSS hides the Eye box off a Head row", /input\.sheet-mw-loc-flag:not\(\[value="head"\]\) ~ \.mw-location \.sheet-mw-eye \{ display: none; \}/.test(stripCss(css)));

if (fails.length) { say(`FAIL (${fails.length})`); fails.forEach((f) => say("  " + f)); process.exit(1); }
say("PASS — a Crippled condition adds its row to the card of every roll it penalises, lists its movement limits on the Move rate, and the Eye box counts on Head wounds only.");
