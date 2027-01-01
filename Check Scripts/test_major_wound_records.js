#!/usr/bin/env node
/* test_major_wound_records.js — per-wound Major Wound records (Todo 70, 2026-12-30; Volume II §18.7 and §18.8).
 *
 * Executes the whole worker under stub Roll20 globals that keep repeating rows (getSectionIDs lists the row ids found in
 * the store; removeRepeatingRow deletes a row's attrs) and drives the real handlers.
 *
 *   D  data      majorWoundDataMap: the six Severity bands with their highest rolls, recovery and Crippled flags; the six
 *                locations each with a Crippled condition and its effects; a source; every key it names exists
 *   R  rows      each row's Severity follows its roll at every band edge, a blank roll is Minor and never Crippled, the
 *                recovery tracks follow the band, and Catastrophic or Total Destruction names the Location's Crippled
 *                condition with its effects (or asks for a Location)
 *   C  count     the Major Wounds button adds a row; the count is the number of rows and Majorly Wounded is on while any
 *                row exists, with the −10; Healed removes a row; healing the last turns it off; an edit or removal
 *                recounts; the row writes are silent
 *   M  migrate   an old count with no rows becomes that many rows, once; a character with rows or no count is untouched;
 *                it runs before the on-open recount in initializeSheetOnOpen
 *   U  markup    the section sits on the Tracker between Death Save / Rest and the Usage Tracker; the Healed action button
 *                has no underscore after act_; the location select is sorted by label; the three Tracker sections each
 *                have a collapse box straight before their heading, the Usage section still after attr_showracials, and
 *                a rule that hides only that section
 *
 * Usage: node test_major_wound_records.js ghost_of_arcadia.html [ghost_of_arcadia.css]
 */
const fs = require("fs");
const nodePath = require("path");
const say = console.log.bind(console);
console.log = () => {};
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const cssPath = process.argv[3] || nodePath.join(nodePath.dirname(htmlPath), "ghost_of_arcadia.css");
const html = fs.readFileSync(htmlPath, "utf8");
const css = fs.readFileSync(cssPath, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const TRANS = JSON.parse(fs.readFileSync(nodePath.join(nodePath.dirname(htmlPath), "translation.json"), "utf8"));
const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const markup = html.slice(0, html.indexOf('<script type="text/worker">')).replace(/<!--[\s\S]*?-->/g, "");
const fails = [];
const check = (name, ok, detail) => { if (!ok) fails.push(`${name}${detail ? ` — ${detail}` : ""}`); };
const eq = (name, got, want) => check(name, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);
const SEC = "repeating_majorwounds";

/* ── stubs ────────────────────────────────────────────────────────────── */
let STORE = {}, CAPTURE = null, NEXT = 0, LOUD = [];
const HANDLERS = [];
const on = (ev, fn) => { if (CAPTURE) CAPTURE.push({ events: String(ev).split(/\s+/), fn }); };
const getAttrs = (keys, cb) => { const out = {}; keys.forEach((k) => { out[k] = STORE[k] !== undefined ? STORE[k] : ""; }); cb(out); };
const setAttrs = (obj, opt, cb) => {
	const silent = opt && typeof opt === "object" && opt.silent;
	Object.keys(obj).forEach((k) => { STORE[k] = String(obj[k]); if (!silent && k.startsWith(SEC)) LOUD.push(k); });
	const done = typeof opt === "function" ? opt : cb; if (typeof done === "function") done();
};
const ids = () => [ ...new Set(Object.keys(STORE).filter((k) => k.startsWith(`${SEC}_`)).map((k) => k.slice(SEC.length + 1).split("_mw_")[0])) ];
const getSectionIDs = (s, cb) => cb(s === SEC ? ids() : []);
const removeRepeatingRow = (prefix) => { Object.keys(STORE).forEach((k) => { if (k.startsWith(prefix + "_")) delete STORE[k]; }); };
const fire = (token, info) => HANDLERS.filter((h) => h.events.includes(token)).forEach((h) => h.fn(info || { sourceAttribute: token }));
Object.assign(globalThis, { on, getAttrs, setAttrs, getSectionIDs, removeRepeatingRow, generateRowID: () => `-row${++NEXT}`, getTranslationByKey: (k) => TRANS[k], startRoll() {}, finishRoll() {} });

let W;
try {
	CAPTURE = HANDLERS;
	W = new Function(worker + "\nreturn { majorWoundDataMap, mwSeverity, majorWoundRowAttrs, recalcMajorWounds, migrateMajorWoundRecords };")();
} catch (e) { say(`FAIL — worker threw at load: ${e.message}`); process.exit(1); }
CAPTURE = null;
const DM = W.majorWoundDataMap;

/* ── D. data ──────────────────────────────────────────────────────────── */
eq("D1 the six bands, their highest rolls and Crippled flags", DM.severity.map((b) => [ b.key, b.max, b.crippled ]), [ [ "minor", 50, false ], [ "moderate", 65, false ], [ "serious", 75, false ], [ "severe", 95, false ], [ "catastrophic", 99, true ], [ "total", Infinity, true ] ]);
eq("D2 the six locations", Object.keys(DM.locations), [ "abdomen", "chest", "dominant_arm", "head", "leg", "non_dominant_arm" ]);
check("D3 the map carries a source", DM.source && DM.source.doc === "field_reference-u" && /^\d\.\d{6}$/.test(DM.source.version) && !!TRANS[DM.source.section]);
const keys = DM.severity.flatMap((b) => [ b.label, b.recovery ]).concat(Object.values(DM.locations).flatMap((l) => [ l.label, l.crippled, l.effects ]));
const missing = keys.filter((k) => !TRANS[k]);
check("D4 every key the map names exists", missing.length === 0, missing.join(", "));

/* ── R. rows ──────────────────────────────────────────────────────────── */
const sevOf = (roll) => W.mwSeverity(roll).key;
eq("R1 Severity at every band edge", [ 1, 50, 51, 65, 66, 75, 76, 95, 96, 99, 100, 130 ].map(sevOf), [ "minor", "minor", "moderate", "moderate", "serious", "serious", "severe", "severe", "catastrophic", "catastrophic", "total", "total" ]);
eq("R2 a blank, zero or unreadable roll is Minor", [ "", "0", "x" ].map(sevOf), [ "minor", "minor", "minor" ]);
const row = (roll, loc) => { const a = W.majorWoundRowAttrs("p_", roll, loc); return [ a.p_mw_severity_display, a.p_mw_recovery_display, a.p_mw_crippled_display, a.p_mw_crippled_effects ]; };
eq("R3 a Minor wound: any recovery track, no Crippled condition", row("42", "leg"), [ TRANS["mw_sev_minor-u"], TRANS["mw_rec_any-u"], TRANS["mw_crip_none-u"], TRANS["mw_crip_none_fx-u"] ]);
eq("R4 Severe needs a licensed clinic, still no Crippled condition", row("80", "head"), [ TRANS["mw_sev_severe-u"], TRANS["mw_rec_severe-u"], TRANS["mw_crip_none-u"], TRANS["mw_crip_none_fx-u"] ]);
eq("R5 Catastrophic names the Location's Crippled condition and its effects", row("97", "chest"), [ TRANS["mw_sev_catastrophic-u"], TRANS["mw_rec_catastrophic-u"], TRANS["mw_crip_chest-u"], TRANS["mw_crip_chest_fx-u"] ]);
eq("R6 Total Destruction needs reconstruction or replacement", row("104", "dominant_arm"), [ TRANS["mw_sev_total-u"], TRANS["mw_rec_total-u"], TRANS["mw_crip_dominant_arm-u"], TRANS["mw_crip_dominant_arm_fx-u"] ]);
eq("R7 Catastrophic with no Location asks for one", row("97", "").slice(2), [ TRANS["mw_crip_choose-u"], TRANS["mw_crip_choose_fx-u"] ]);
eq("R8 a blank roll never cripples, whatever the Location", row("", "head").slice(2), [ TRANS["mw_crip_none-u"], TRANS["mw_crip_none_fx-u"] ]);

/* ── C. count ─────────────────────────────────────────────────────────── */
const base = () => { STORE = { major_wounds_checkbox: "0", major_wounds_active: "0", dice_modifier_manual: "0", hp: "20", pulphp_max: "20", strain: "20", strain_max: "20" }; NEXT = 0; LOUD = []; };
const state = () => [ STORE.major_wounds_active, STORE.major_wounds_checkbox, ids().length ];
base();
fire("clicked:major_wounds");
eq("C1 the button adds a row; one wound, Majorly Wounded on", state(), [ "1", "1", 1 ]);
eq("C2 the −10 applies", STORE.dice_modifier_checkbox, "-10");
eq("C3 the new row is Physical and reads Minor", [ STORE[`${SEC}_-row1_mw_type`], STORE[`${SEC}_-row1_mw_severity_display`] ], [ "physical", TRANS["mw_sev_minor-u"] ]);
fire("clicked:major_wounds");
eq("C4 a second wound: two rows, still on", state(), [ "2", "1", 2 ]);
eq("C5 two wounds still give only −10", STORE.dice_modifier_checkbox, "-10");
STORE[`${SEC}_-row2_mw_roll`] = "98"; STORE[`${SEC}_-row2_mw_location`] = "leg";
fire(`change:${SEC}`, { sourceAttribute: `${SEC}_-row2_mw_roll` });
eq("C6 an edit refreshes the row", [ STORE[`${SEC}_-row2_mw_severity_display`], STORE[`${SEC}_-row2_mw_crippled_display`] ], [ TRANS["mw_sev_catastrophic-u"], TRANS["mw_crip_leg-u"] ]);
fire(`clicked:${SEC}:mw-heal`, { sourceAttribute: `${SEC}_-row1_mw-heal` });
eq("C7 Healed removes that row", [ state(), ids() ], [ [ "1", "1", 1 ], [ "-row2" ] ]);
fire(`clicked:${SEC}:mw-heal`, { sourceAttribute: `${SEC}_-row2_mw-heal` });
eq("C8 healing the last turns Majorly Wounded off", state(), [ "0", "0", 0 ]);
eq("C9 and the −10 is gone", STORE.dice_modifier_checkbox, "0");
eq("C10 every row write was silent", LOUD, []);
check("C11 a removal recounts", HANDLERS.some((h) => h.events.includes(`remove:${SEC}`)) && HANDLERS.some((h) => h.events.includes(`change:${SEC}`)));

/* ── M. migrate ───────────────────────────────────────────────────────── */
base(); STORE.major_wounds_active = "3"; STORE.major_wounds_checkbox = "1";
W.migrateMajorWoundRecords(() => W.recalcMajorWounds());
eq("M1 an old count of 3 becomes three rows", state(), [ "3", "1", 3 ]);
W.migrateMajorWoundRecords(() => W.recalcMajorWounds());
eq("M2 a second open changes nothing", state(), [ "3", "1", 3 ]);
base(); STORE.major_wounds_active = "2"; STORE[`${SEC}_-old_mw_type`] = "physical";
W.migrateMajorWoundRecords();
eq("M3 a character that has rows is not given more", ids().length, 1);
base();
W.migrateMajorWoundRecords(() => W.recalcMajorWounds());
eq("M4 no count, no rows", state(), [ "0", "0", 0 ]);
check("M5 the migrations run before the on-open recount", /migrateMajorWoundRecords\(\(\) => migrateMajorWoundProtection\(\(\) => recalcMajorWounds\(\)\)\);/.test(worker) && worker.indexOf("migrateMajorWoundRecords(() => migrateMajorWoundProtection(() => recalcMajorWounds()));") < worker.indexOf("\t\t\trecalcDiceModifier();"));

/* ── U. markup ────────────────────────────────────────────────────────── */
const trk = markup.indexOf('<div class="sheet-tab-content sheet-tracker">');
const iRest = markup.indexOf('<div class="sheet-tracker-button-row">', trk), iMw = markup.indexOf('<fieldset class="repeating_majorwounds">', trk), iUsage = markup.indexOf('<div class="sheet-tracker-section sheet-tracker-talent">', trk);
check("U1 the wound rows sit on the Tracker between Death Save / Rest and the Usage Tracker", trk > 0 && iRest > trk && iMw > iRest && iUsage > iMw);
eq("U2 one Healed action button, with no underscore after act_", (markup.match(/name="act_mw[^"]*"/g) || []), [ 'name="act_mw-heal"' ]);
const locs = ((markup.match(/<select name="attr_mw_location">([\s\S]*?)<\/select>/) || [])[1] || "").match(/>([^<]+)<\/option>/g) || [];
const labels = locs.map((o) => o.slice(1, -9));
eq("U3 the location select: placeholder first, then sorted by label", labels, [ "— Location —", "Abdomen", "Chest", "Dominant Arm", "Head", "Leg", "Non-Dominant Arm" ]);
[ [ "stim_tracker_collapse", "sheet-tracker-stim-header", "stim_tracker-u" ], [ "major_wounds_collapse", "sheet-tracker-stim-header", "major-wounds-u" ], [ "usage_tracker_collapse", "sheet-tracker-talent-header", "talent_tracker-u" ] ].forEach(([ attr, cls, key ]) => {
	check(`U4 ${attr}: a collapse box straight before its heading, with the house control`, new RegExp(`<input type="checkbox" class="sheet-tracker-collapse" id="${attr}" name="attr_${attr}" value="1"/>\\s*<h4 class="${cls}"><span data-i18n="${key}">[^<]*</span>[^]*?<label class="sheet-top-collapse-hit" for="${attr}"></label></h4>`).test(markup));
});
check("U5 the Usage section still follows attr_showracials as a sibling", /<input type="hidden" name="attr_showracials" class="sheet-tab-controller"\/>\s*<input type="checkbox" class="sheet-tracker-collapse" id="usage_tracker_collapse"[^>]*>\s*<h4[^]*?<\/h4>\s*<div class="sheet-tracker-section sheet-tracker-talent">/.test(markup));
check("U6 each box hides only its own section, and the heading control turns to +",
	/input\[name="attr_stim_tracker_collapse"\]:checked ~ \.sheet-tracker-section\.sheet-tracker-stim,\s*[^{]*input\[name="attr_major_wounds_collapse"\]:checked ~ \.sheet-mw-body,\s*[^{]*input\[name="attr_usage_tracker_collapse"\]:checked ~ \.sheet-tracker-section\.sheet-tracker-talent \{\s*display: none;/.test(css)
	&& /input\.sheet-tracker-collapse:checked \+ h4 \.sheet-top-collapse-hit::after \{\s*content: "\+";/.test(css));
check("U7 the Tracker collapse boxes are not house .sheet-top-collapse boxes, whose rule would collapse every later section", !/class="sheet-top-collapse"[^>]*name="attr_(stim_tracker|major_wounds|usage_tracker)_collapse"/.test(markup));

if (fails.length) { say(`FAIL test_major_wound_records (${fails.length})`); fails.forEach((x) => say("  " + x)); process.exit(1); }
say("PASS test_major_wound_records");
