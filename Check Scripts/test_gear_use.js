#!/usr/bin/env node
/* test_gear_use.js — the gear Use buttons apply what they give (Todo 69, ruled by Kameron 2026-12-31; Volume II §18.2 to §18.4, §18.6).
 *
 * Executes the whole worker under stub Roll20 globals; startRoll returns the rolls the test sets and finishRoll records the computed values.
 *
 *   D  levels    d100SuccessLevel reads a roll as the coc-1 card does (Critical, Extreme, Hard, Regular, Failure, Fumble at 100 or 96+ under 50)
 *   S  strain    a self Use restores the Strain, counts its doses, sets the Scene flag and spends one Qty; a second this Scene or a dose past
 *                three rolls the Overdose CON check: Success full, Failure half (minimum 1) and the rest as HP damage, Fumble none and all as
 *                damage; CryoChill IV restores all missing Strain and counts 2; a manual row uses its typed restore and Doses; Other only spends
 *                Qty; Qty 0 refuses and changes nothing; past three doses the badge reads +N
 *   M  medtech   a StimPax on yourself restores HP up to maximum and fills one Healing Saturation box; a second this Scene or a full track
 *                restores none; the Advanced StimPax's query removes Stunned or restores 1 Strain at 0 Strain; a Field Treatment kit's
 *                successful Medicine roll heals 1d8 plus 0, 2, 4 or 6 and fills a box, a failure heals nothing and a Fumble costs 1 HP; a
 *                kit with Uses counts them and loses one Qty at the last; other items post their effect and spend
 *   R  resets    Full Rest and Clear Scene clear the flags; a pip the player changes resets the count; the worker's pip writes are silent
 *   Q  spent     a card that spends says what: Uses ("1 of 3 used", all used at the last) on a kit with several, Qty ("3 → 2" when it falls);
 *                a reusable kit says nothing (Kameron's sandbox, 2026-12-31)
 *   B  BioKnit   the BioKnit patch on yourself marks one Major Wound with a bonus die: the only open wound directly, one of several by a query
 *                (labels free of | , { }), never a wound already marked; with none it spends nothing; on Other it only spends; the marked
 *                row's Recovery text leads with the bonus die; the B header's bubble opens leftward, inside the sheet
 *   G  cards     every computed row a card is sent ([[0]]) is filled by finishRoll; a reason known before the roll is a plain row
 *   U  markup    the Use buttons are action buttons with no underscore after act_, laid over the label without position; the Used Today
 *                column is gone; the Tracker reads Healing Saturation and Strain Doses and holds the +N badge
 *
 * Usage: node test_gear_use.js ghost_of_arcadia.html
 */
const fs = require("fs");
const nodePath = require("path");
const say = console.log.bind(console);
console.log = () => {};
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const dir = nodePath.dirname(htmlPath);
const html = fs.readFileSync(htmlPath, "utf8").replace(/\r/g, "");
const css = fs.readFileSync(nodePath.join(dir, "ghost_of_arcadia.css"), "utf8").replace(/\r/g, "");
const TRANS = JSON.parse(fs.readFileSync(nodePath.join(dir, "translation.json"), "utf8"));
const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const markup = html.slice(0, html.indexOf('<script type="text/worker">')).replace(/<!--[\s\S]*?-->/g, "");
const fails = [];
const check = (name, ok, detail) => { if (!ok) fails.push(`${name}${detail ? ` — ${detail}` : ""}`); };
const eq = (name, got, want) => check(name, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);

/* ── stubs ────────────────────────────────────────────────────────────── */
let SECTIONS = {};
let STORE = {}, CAPTURE = null, ROLLS = [], FINISHED = [], SILENT = [], DICE = {}, PENDING = {}, UNFILLED = [];
const HANDLERS = [];
const on = (ev, fn) => { if (CAPTURE) CAPTURE.push({ events: String(ev).split(/\s+/), fn }); };
const fire = (token, info) => HANDLERS.filter((h) => h.events.includes(token)).forEach((h) => h.fn(Object.assign({ sourceAttribute: token.replace(/^[a-z]+:/, "") }, info || {})));
const getAttrs = (keys, cb) => { const out = {}; keys.forEach((k) => { out[k] = STORE[k] !== undefined ? STORE[k] : ""; }); cb(out); };
const setAttrs = (obj, opt, cb) => {
	const silent = opt && typeof opt === "object" && opt.silent;
	Object.keys(obj).forEach((k) => { STORE[k] = String(obj[k]); if (silent) SILENT.push(k); });
	if (!silent) Object.keys(obj).forEach((k) => { if (/^strain_meter_\d$/.test(k)) fire(`change:${k}`, { sourceAttribute: k, sourceType: "sheetworker" }); });
	const done = typeof opt === "function" ? opt : cb; if (typeof done === "function") done();
};
const startRoll = (str, cb) => {
	ROLLS.push(str);
	const results = {};
	for (const m of str.matchAll(/\{\{([a-z0-9]+)=\[\[([^\]]*)\]\]\}\}/g)) results[m[1]] = { result: m[1] in DICE ? DICE[m[1]] : (/^\d+$/.test(m[2].trim()) ? +m[2] : 0) };
	/* a computed row is sent as [[0]] and must be filled by finishRoll, or the card shows a bare 0 (Kameron's sandbox, 2026-12-31) */
	PENDING[`r${ROLLS.length}`] = [ ...str.matchAll(/\{\{([a-z0-9]+)=\[\[0\]\]\}\}/g) ].map((m) => m[1]).filter((k) => /^gear/.test(k));
	cb({ rollId: `r${ROLLS.length}`, results });
};
const finishRoll = (id, computed) => {
	(PENDING[id] || []).forEach((k) => { if (!computed || computed[k] === undefined || String(computed[k]).trim() === "") UNFILLED.push(`${k} in ${ROLLS[+id.slice(1) - 1].slice(0, 60)}`); });
	FINISHED.push(computed || {});
};
Object.assign(globalThis, { on, getAttrs, setAttrs, getSectionIDs: (s, cb) => cb(SECTIONS[s] || []), removeRepeatingRow() {}, generateRowID: () => "-new", getTranslationByKey: (k) => TRANS[k], startRoll, finishRoll });
let W;
try {
	CAPTURE = HANDLERS;
	W = new Function(worker + "\nreturn { d100SuccessLevel, strainCompoundsDataMap, medtechDataMap, majorWoundRowAttrs };")();
} catch (e) { say(`FAIL — worker threw at load: ${e.message}`); process.exit(1); }
CAPTURE = null;

/* ── D. levels ────────────────────────────────────────────────────────── */
const L = W.d100SuccessLevel;
eq("D1 levels at 60", [ 1, 12, 13, 30, 31, 60, 61, 99, 100 ].map((r) => L(r, 60, 0)), [ "critical", "extreme", "hard", "hard", "regular", "regular", "failure", "failure", "fumble" ]);
eq("D2 under 50, 96 and up fumble", [ L(95, 40, 0), L(96, 40, 0) ], [ "failure", "fumble" ]);
eq("D3 the modifier moves the value, not the fumble range", [ L(55, 60, -10), L(50, 60, -10), L(96, 60, -20) ], [ "failure", "regular", "failure" ]);

/* ── S. Strain compounds ──────────────────────────────────────────────── */
const base = () => ({ name: "Ghost", medicine_mdr: "40", first_aid_mdr: "40", hp: "10", pulphp_max: "14", strain: "4", strain_max: "20", con: "60", dice_modifier_checkbox: "0", strain_dose_count: "0", strain_dose_scene: "0" });
const SR = "repeating_straingear_-s1_";
const useStrain = (preset, extra, dice) => {
	STORE = Object.assign(base(), { [SR + "strain_preset"]: preset, [SR + "strain_qty"]: "3", [SR + "strain_other"]: "0" }, extra || {});
	ROLLS = []; FINISHED = []; SILENT = []; DICE = dice || {};
	fire("clicked:repeating_straingear:strain-use", { sourceAttribute: SR + "strain-use" });
	return FINISHED[FINISHED.length - 1] || {};
};
let c = useStrain("adrenapatch", {}, { diceroll: 6 });
eq("S1 a first dose restores, counts and spends", [ STORE.strain, STORE.strain_dose_count, STORE.strain_dose_scene, STORE[SR + "strain_qty"], STORE.strain_meter_1, STORE.strain_meter_2 ], [ "10", "1", "1", "2", "1", "0" ]);
check("S2 no Overdose roll within the limit", !/gearcon/.test(ROLLS[0]) && c.gearstrain === "10 / 20" && c.geardoses === "1");
c = useStrain("adrenapatch", { strain_dose_scene: "1" }, { diceroll: 8, gearcon: 10 });
check("S3 a second this Scene rolls CON", /\{\{gearcon=\[\[1d100\]\]\}\}/.test(ROLLS[0]));
eq("S4 Success: full Strain", [ STORE.strain, STORE.hp, c.gearod ], [ "12", "10", TRANS["gear_od_success-u"] ]);
check("S4b the card says why it rolled CON", ROLLS[0].includes(`{{result=${TRANS["gear_note_overdose_due-u"]}}}`));
c = useStrain("adrenapatch", { strain_dose_scene: "1" }, { diceroll: 8, gearcon: 80 });
eq("S5 Failure: half the Strain, the rest as HP damage", [ STORE.strain, STORE.hp, c.gearod ], [ "8", "6", TRANS["gear_od_failure-u"].replace("{s}", 4).replace("{d}", 4) ]);
c = useStrain("adrenapatch", { strain_dose_scene: "1" }, { diceroll: 5, gearcon: 70 });
eq("S6 Failure rounds the Strain down (5: 2 Strain, 3 damage)", [ STORE.strain, STORE.hp ], [ "6", "7" ]);
c = useStrain("adrenapatch", { strain_dose_scene: "1" }, { diceroll: 8, gearcon: 100 });
eq("S7 Fumble: no Strain, all of it as HP damage", [ STORE.strain, STORE.hp, c.gearod ], [ "4", "2", TRANS["gear_od_fumble-u"].replace("{d}", 8) ]);
c = useStrain("adrenapatch", { strain_dose_scene: "1", con: "40" }, { diceroll: 4, gearcon: 97 });
eq("S8 under 50 CON a 97 is a Fumble", [ STORE.strain, STORE.hp ], [ "4", "6" ]);
c = useStrain("psytranz", { strain_dose_count: "3" }, { diceroll: 12, gearcon: 5 });
eq("S9 the fourth dose rolls CON and shows +1", [ /gearcon/.test(ROLLS[0]), STORE.strain_dose_count, STORE.strain_dose_over, STORE.strain_meter_3 ], [ true, "4", "+1", "1" ]);
c = useStrain("cryochill_iv", { strain: "7" });
eq("S10 CryoChill restores all missing Strain and counts 2", [ STORE.strain, STORE.strain_dose_count, /norolled=1/.test(ROLLS[0]) ], [ "20", "2", true ]);
c = useStrain("cryochill_iv", { strain: "7", strain_dose_count: "2" }, { gearcon: 50 });
check("S11 CryoChill after two doses is over the limit", /gearcon/.test(ROLLS[0]) && STORE.strain_dose_count === "4");
c = useStrain("adrenapatch", { [SR + "strain_other"]: "1" }, { diceroll: 6 });
eq("S12 Other only spends Qty", [ STORE.strain, STORE.strain_dose_count, STORE[SR + "strain_qty"] ], [ "4", "0", "2" ]);
c = useStrain("adrenapatch", { [SR + "strain_qty"]: "0" }, { diceroll: 6 });
eq("S13 Qty 0 refuses", [ STORE.strain, STORE.strain_dose_count, ROLLS.length, ROLLS[0].includes(TRANS["gear_note_none_left-u"]) ], [ "4", "0", 1, true ]);
{
	const MR = "repeating_strainmanual_-m1_";
	STORE = Object.assign(base(), { [MR + "strain_name_mdr"]: "Home Brew", [MR + "strain_restore_mdr"]: "1d6+3", [MR + "strain_daily_mdr"]: "2", [MR + "strain_qty"]: "1" });
	ROLLS = []; FINISHED = []; DICE = { diceroll: 7 };
	fire("clicked:repeating_strainmanual:strain-use", { sourceAttribute: MR + "strain-use" });
	eq("S14 a manual row rolls its typed restore and counts its Doses", [ /\[\[1d6\+3\]\]/.test(ROLLS[0]), STORE.strain, STORE.strain_dose_count, STORE[MR + "strain_qty"] ], [ true, "11", "2", "0" ]);
}
check("S15 the pips are written silently", (useStrain("adrenapatch", {}, { diceroll: 2 }), SILENT.includes("strain_meter_1")) && STORE.strain_dose_count === "1");

/* ── M. Medtech ───────────────────────────────────────────────────────── */
const MR = "repeating_medtechgear_-t1_";
const useMed = (preset, extra, dice) => {
	STORE = Object.assign(base(), { [MR + "medtech_preset"]: preset, [MR + "medtech_qty"]: "2", [MR + "medtech_used_mdr"]: "0", [MR + "medtech_skill_val_mdr"]: "60", [MR + "medtech_other"]: "0" }, extra || {});
	ROLLS = []; FINISHED = []; SILENT = []; DICE = dice || {};
	fire("clicked:repeating_medtechgear:medtech-use", { sourceAttribute: MR + "medtech-use" });
	return FINISHED[FINISHED.length - 1] || {};
};
c = useMed("stimpax_basic", {}, { diceroll: 5 });
eq("M1 a StimPax heals, fills a box, sets the flag and spends", [ STORE.hp, STORE.health_meter_1, STORE.stimpax_scene, STORE[MR + "medtech_qty"], c.gearhp, c.gearsat ], [ "14", "1", "1", "1", "14 / 14", "1 / 3" ]);
check("M2 it rolls 1d4+2", /\[\[1d4\+2\]\]/.test(ROLLS[0]));
c = useMed("stimpax_basic", { hp: "3" }, { diceroll: 6 });
eq("M3 not past maximum", STORE.hp, "9");
c = useMed("stimpax_basic", { stimpax_scene: "1" }, { diceroll: 6 });
eq("M4 a second this Scene: no HP, no box", [ STORE.hp, STORE.health_meter_1 || "", ROLLS[0].includes(`{{result=${TRANS["gear_note_stim_repeat-u"]}}}`) ], [ "10", "", true ]);
c = useMed("stimpax_basic", { health_meter_1: "1", health_meter_2: "1", health_meter_3: "1" }, { diceroll: 6 });
eq("M5 a full track: no HP", [ STORE.hp, ROLLS[0].includes(`{{result=${TRANS["gear_note_saturated-u"]}}}`) ], [ "10", true ]);
c = useMed("stimpax_advanced", { strain: "0" }, { diceroll: 3, advchoice: 2 });
check("M6 the Advanced StimPax asks", /\?\{[^|]+\|[^,]+,1\|[^,]+,2\}/.test(ROLLS[0]));
eq("M7 Restore 1 Strain at 0", [ STORE.strain, STORE.hp ], [ "1", "13" ]);
c = useMed("stimpax_advanced", { strain: "5" }, { diceroll: 3, advchoice: 2 });
eq("M8 not above 0", [ STORE.strain, c.gearnote.includes(TRANS["gear_adv_strain_none-u"]) ], [ "5", true ]);
c = useMed("stimpax_advanced", { status3: TRANS["condition_stunned-u"] }, { diceroll: 3, advchoice: 1 });
eq("M9 Remove Stunned clears the slot", [ STORE.status3, c.gearnote.includes(TRANS["gear_adv_stunned_done-u"]) ], [ "", true ]);
c = useMed("combat_medkit", {}, { roll1: 10, diceroll: 3 });
eq("M10 Field Treatment: an Extreme success heals 1d8+4 and fills a box", [ /\[\[1d8\+4\]\]/.test(ROLLS[1] || ""), STORE.hp, STORE.health_meter_1, STORE.field_treatment_scene ], [ true, "13", "1", "1" ]);
eq("M11 the kit counts a Use", [ STORE[MR + "medtech_used_mdr"], STORE[MR + "medtech_qty"] ], [ "1", "2" ]);
c = useMed("combat_medkit", { [MR + "medtech_used_mdr"]: "2" }, { roll1: 50, diceroll: 2 });
eq("M12 the last Use loses one Qty", [ STORE[MR + "medtech_used_mdr"], STORE[MR + "medtech_qty"], /\[\[1d8\+0\]\]/.test(ROLLS[1] || "") ], [ "0", "1", true ]);
c = useMed("combat_medkit", {}, { roll1: 80 });
eq("M13 a failure heals nothing", [ STORE.hp, STORE.field_treatment_scene || "", ROLLS.length ], [ "10", "", 2 ]);
c = useMed("combat_medkit", {}, { roll1: 100 });
eq("M14 a Fumble costs 1 HP", STORE.hp, "9");
c = useMed("combat_medkit", { field_treatment_scene: "1" }, { roll1: 10 });
eq("M15 a second Field Treatment this Scene heals nothing", STORE.hp, "10");
c = useMed("quickpatch", {}, { roll1: 10 });
eq("M16 a First Aid kit posts only its skill card", [ ROLLS.length, STORE.hp, STORE[MR + "medtech_used_mdr"] ], [ 1, "10", "1" ]);
c = useMed("trauma_patch");
eq("M17 a no-roll item posts its effect and spends", [ ROLLS[0].includes("norolled=1"), STORE[MR + "medtech_qty"] ], [ true, "1" ]);
c = useMed("stimpax_basic", { [MR + "medtech_other"]: "1" }, { diceroll: 5 });
eq("M18 Other: card and spend only", [ STORE.hp, STORE.health_meter_1 || "", STORE[MR + "medtech_qty"] ], [ "10", "", "1" ]);
c = useMed("field_surgery_kit", {}, { roll1: 10, diceroll: 2 });
eq("M19 a reusable kit spends nothing", [ STORE[MR + "medtech_qty"], STORE[MR + "medtech_used_mdr"] ], [ "2", "0" ]);
c = useMed("combat_medkit", { medicine_mdr: "45" }, { roll1: 50 });
check("M20 the roll reads the skill at the click (45 + 20), not the stored 60", /\{\{rating=\[\[65\]\]\}\}/.test(ROLLS[0]) && STORE[MR + "medtech_skill_val_mdr"] === "65", ROLLS[0].slice(0, 200));

/* ── Q. what a Use spent ──────────────────────────────────────────────── */
const has = (i, prop) => (ROLLS[i] || "").includes(prop);
c = useMed("combat_medkit", {}, { roll1: 80 });
check("Q1 a kit's first Use: 1 of 3 used, Qty 2", has(0, `{{gearuses=${TRANS["gear_uses_count-u"].replace("{n}", 1).replace("{m}", 3)}}}`) && has(0, "{{gearqty=2}}"), ROLLS[0]);
c = useMed("combat_medkit", { [MR + "medtech_used_mdr"]: "2" }, { roll1: 80 });
check("Q2 its last Use: all used, Qty 2 → 1", has(0, `{{gearuses=${TRANS["gear_uses_all-u"].replace("{m}", 3)}}}`) && has(0, "{{gearqty=2 → 1}}"), ROLLS[0]);
c = useMed("trauma_patch");
check("Q3 a single-use item: Qty only", has(0, "{{gearqty=2 → 1}}") && !has(0, "gearuses"));
c = useMed("field_surgery_kit", {}, { roll1: 80 });
check("Q4 a reusable kit says nothing", !has(0, "gearqty") && !has(0, "gearuses"));
c = useMed("stimpax_basic", {}, { diceroll: 5 });
check("Q5 a StimPax card: Qty 2 → 1", has(0, "{{gearqty=2 → 1}}"));
c = useStrain("adrenapatch", {}, { diceroll: 6 });
check("Q6 a Strain card: Qty 3 → 2", has(0, "{{gearqty=3 → 2}}"));
c = useStrain("adrenapatch", { [SR + "strain_other"]: "1" }, { diceroll: 6 });
check("Q7 on Other too", has(0, "{{gearqty=3 → 2}}"));
check("Q8 both cards print the rows", [ "coc-dice-roll", "coc-1" ].every((t) => {
	const a = html.indexOf(`<rolltemplate class="sheet-rolltemplate-${t}">`), body = html.slice(a, html.indexOf("</rolltemplate>", a));
	return /\{\{#gearuses\}\}[\s\S]*\{\{gearuses\}\}[\s\S]*\{\{\/gearuses\}\}/.test(body) && /\{\{#gearqty\}\}[\s\S]*\{\{gearqty\}\}[\s\S]*\{\{\/gearqty\}\}/.test(body);
}));

/* ── B. BioKnit ───────────────────────────────────────────────────────── */
const WR = (id) => `repeating_majorwounds_${id}_`;
const bioknit = (wounds, extra, dice) => {
	SECTIONS = { repeating_majorwounds: Object.keys(wounds) };
	const w = {};
	Object.entries(wounds).forEach(([ id, [ roll, loc, mark ] ]) => Object.assign(w, { [WR(id) + "mw_roll"]: roll, [WR(id) + "mw_location"]: loc, [WR(id) + "mw_bioknit"]: mark || "0" }));
	const out = useMed("bioknit_recovery_patch", Object.assign(w, extra || {}), dice);
	SECTIONS = {};
	return out;
};
check("B0 the patch carries the marker", W.medtechDataMap.bioknit_recovery_patch.major_wound_bonus === true);
c = bioknit({ "-w1": [ "40", "leg" ] });
eq("B1 one open wound: marked without a query, spent", [ STORE[WR("-w1") + "mw_bioknit"], /\?\{/.test(ROLLS[0]), STORE[MR + "medtech_qty"], c.gearwound ], [ "1", false, "1", `${TRANS["mw_loc_leg-u"]} (${W.majorWoundRowAttrs("x_", "40", "leg").x_mw_severity_display})` ]);
const legLabel = TRANS["mw_loc_leg-u"];
TRANS["mw_loc_leg-u"] = "Leg, {lower|left}";   /* a label with the query's own characters */
c = bioknit({ "-w1": [ "40", "leg" ], "-w2": [ "90", "dominant_arm" ], "-w3": [ "", "head", "1" ] }, {}, { mwchoice: 1 });
TRANS["mw_loc_leg-u"] = legLabel;
const q = (ROLLS[0].match(/\{\{mwchoice=\[\[\?\{([^}]*)\}\]\]\}\}/) || [])[1] || "";
eq("B2 several: a query of the open ones, the marked one left out", q.split("|").length, 3);
check("B3 the query's labels hold no | , { } of their own", q.split("|").slice(1).every((o) => o.split(",").length === 2), q);
eq("B4 the chosen wound is marked", [ STORE[WR("-w1") + "mw_bioknit"], STORE[WR("-w2") + "mw_bioknit"], STORE[MR + "medtech_qty"] ], [ "0", "1", "1" ]);
c = bioknit({ "-w1": [ "40", "leg", "1" ] });
eq("B5 every wound already marked: nothing spent", [ STORE[MR + "medtech_qty"], ROLLS[0].includes(TRANS["gear_note_wound_all_marked-u"]) ], [ "2", true ]);
c = bioknit({});
eq("B6 no wound: nothing spent", [ STORE[MR + "medtech_qty"], ROLLS[0].includes(TRANS["gear_note_wound_none-u"]) ], [ "2", true ]);
c = bioknit({ "-w1": [ "40", "leg" ] }, { [MR + "medtech_other"]: "1" });
eq("B7 on Other: no wound marked, spent", [ STORE[WR("-w1") + "mw_bioknit"], STORE[MR + "medtech_qty"] ], [ "0", "1" ]);
{
	const marked = W.majorWoundRowAttrs("x_", "40", "leg", "1").x_mw_recovery_display, plain = W.majorWoundRowAttrs("x_", "40", "leg", "0").x_mw_recovery_display;
	eq("B8 the marked row's Recovery text leads with the bonus die", marked, `${TRANS["mw_bioknit_prefix-u"]} ${plain}`);
}
{
	const a = markup.indexOf('<fieldset class="repeating_majorwounds">'), f = markup.slice(a, markup.indexOf("</fieldset>", a));
	check("B9 the row holds the B box beside Healed", /<div class="flex-cell mw-bioknit"><input type="checkbox" name="attr_mw_bioknit" value="1"\/><\/div>\s*<div class="flex-cell mw-healed">/.test(f));
	check("B10 the header has the B column", /class="flex-cell mw-bioknit"[\s\S]{0,200}data-i18n="mw_col_bioknit-u"/.test(markup.slice(0, a)));
	check("B11 recalcMajorWounds reads the box", /recalcMajorWounds[\s\S]{0,400}mw_bioknit/.test(worker));
	/* the B column is the sheet's last but one, so its header bubble opens leftward, in the rule that anchors the Recovery and Crippled bubbles
	   to the right (Kameron's sandbox, 2026-12-31: it ran past the 840px sheet) */
	const anchored = (css.replace(/\/\*[\s\S]*?\*\//g, "").match(/([^{}]*)\{\s*left: auto;\s*right: 0;[^}]*\}/g) || []).find((r) => r.includes(".sheet-mw-row .mw-crippled .sheet-tooltip-bubble,"));
	check("B12 the B header's bubble is anchored to the right", !!anchored && anchored.includes(".sheet-mw-header .mw-bioknit .sheet-tooltip-bubble"));
}

/* ── R. resets ────────────────────────────────────────────────────────── */
STORE = Object.assign(base(), { strain_dose_scene: "1", stimpax_scene: "1", field_treatment_scene: "1", clearing_tracker: "0" });
fire("clicked:clear_scene_uses");
eq("R1 Clear Scene clears the three flags", [ STORE.strain_dose_scene, STORE.stimpax_scene, STORE.field_treatment_scene ], [ "0", "0", "0" ]);
STORE = Object.assign(base(), { strain_dose_count: "5", strain_dose_over: "+2", strain_meter_1: "1", strain_meter_2: "1", strain_meter_3: "0" });
fire("change:strain_meter_3", { sourceAttribute: "strain_meter_3", sourceType: "player" });
eq("R2 a pip the player changes resets the count", [ STORE.strain_dose_count, STORE.strain_dose_over ], [ "2", "" ]);
STORE.strain_dose_count = "5";
fire("change:strain_meter_3", { sourceAttribute: "strain_meter_3", sourceType: "sheetworker" });
eq("R3 a worker's pip write does not", STORE.strain_dose_count, "5");
fire("change:strain_meter_3", { sourceAttribute: "strain_meter_3" });
eq("R4 nor an event that does not say it was the player", STORE.strain_dose_count, "5");

/* ── U. markup ────────────────────────────────────────────────────────── */
const fs_ = (name) => { const a = markup.indexOf(`<fieldset class="${name}">`); return a < 0 ? "" : markup.slice(a, markup.indexOf("</fieldset>", a)); };
[ [ "repeating_medtechgear", "medtech-use" ], [ "repeating_straingear", "strain-use" ], [ "repeating_strainmanual", "strain-use" ] ].forEach(([ sec, act ]) => {
	const f = fs_(sec);
	check(`U1 ${sec} Use is the action button act_${act}`, f.includes(`<button type="action" name="act_${act}" class="sheet-gear-use-btn"></button>`) && !/type="roll"/.test(f));
	check(`U2 ${sec} has no Used Today cell`, !f.includes("strain-used"));
});
check("U3 no header keeps Used Today", !markup.includes("strain-used") && !("strain_used_today-u" in TRANS));
const rules = css.replace(/\/\*[\s\S]*?\*\//g, "").split("}").map((r) => r.split("{")).filter((r) => r.length === 2);
const gearUseRules = rules.filter(([sel]) => /sheet-gear-use/.test(sel));
check("U4 nothing around the Use button is positioned", gearUseRules.length >= 3 && gearUseRules.every(([, d]) => !/position\s*:/.test(d)));
check("U5 the button is laid over the label with a negative top margin", gearUseRules.some(([sel, d]) => /sheet-gear-use-btn/.test(sel) && /margin:\s*calc\(-1 \* var\(--cs_row_height\)\)/.test(d) && /opacity:\s*0/.test(d)));
eq("U6 the Tracker labels", [ TRANS["health_meter-u"], TRANS["strain_meter-u"] ], [ "Healing Saturation", "Strain Doses" ]);
check("U7 the +N badge and the count sit with the Strain Doses pips", /name="attr_strain_meter_3"[\s\S]{0,400}name="attr_strain_dose_count"[\s\S]{0,200}<span class="sheet-strain-dose-over" name="attr_strain_dose_over"><\/span>/.test(markup));
check("U8 the badge hides while empty", rules.some(([sel, d]) => /\.sheet-strain-dose-over:empty/.test(sel) && /display:\s*none/.test(d)));

/* ── G. cards ─────────────────────────────────────────────────────────── */
check("G1 every computed row a card was sent is filled", UNFILLED.length === 0, UNFILLED.join("; "));

if (fails.length) { say(`FAIL — ${fails.length}:\n   ${fails.join("\n   ")}`); process.exit(1); }
say("PASS — the Medtech and Strain compound Use buttons apply HP, Strain, Healing Saturation and doses as the book and Kameron's rulings say");
