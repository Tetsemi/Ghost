#!/usr/bin/env node
/*
 * Ghost of Arcadia — Major Wound threshold, ruled 2026-12-09.
 *
 * Author: the threshold is half MAXIMUM HP, rounded up (13 max HP: one hit of 7+ after protection).
 * Before this the sheet wrote floor((CON+SIZ)/5 / 2) and added every HP bonus in full, so 13 max HP gave 6
 * and 15 max HP (13 + a +2 bonus) gave 8 by luck. The two diverge whenever the base is odd.
 *
 * Executes the worker and fires the real registerStatHandler, so a TDZ fault or an undefined identifier
 * fails here as it would in Roll20. Also asserts the markup: a read-only threshold input, a separate
 * editable count attr declared exactly once, both titles resolve, and the button/checkbox pair is intact.
 *
 * Usage: node test_major_wounds.js ghost_of_arcadia.html [css]
 */
const fs = require("fs"), nodePath = require("path");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const raw = fs.readFileSync(htmlPath, "utf8");
const js = raw.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const TRANS = JSON.parse(fs.readFileSync(nodePath.join(nodePath.dirname(htmlPath), "translation.json"), "utf8"));

let STORE = {}, WRITES = {};
const HANDLERS = {};
const on = (ev, fn) => String(ev).split(/\s+/).forEach((e) => { (HANDLERS[e] = HANDLERS[e] || []).push(fn); });
const getAttrs = (keys, cb) => { const o = {}; keys.forEach((k) => { o[k] = STORE[k] !== undefined ? STORE[k] : ""; }); cb(o); };
const setAttrs = (obj, opt, cb) => { Object.assign(STORE, obj); Object.assign(WRITES, obj); const d = typeof opt === "function" ? opt : cb; if (typeof d === "function") d(); };
Object.assign(globalThis, { on, getAttrs, setAttrs, getSectionIDs: (s, cb) => cb([]), getTranslationByKey: (k) => k, generateRowID: () => "-r", removeRepeatingRow: () => {} });

const _log = console.log; console.log = () => {};
let mod;
try { mod = new Function(js + "\nreturn { registerStatHandler };")(); }
catch (e) { console.log = _log; console.log("FAIL — worker threw at load:\n  " + e.message); process.exit(1); }
mod.registerStatHandler();
const fire = () => { (HANDLERS["change:con"] || []).forEach((f) => f({ sourceAttribute: "con" })); };
const fails = [];
const eq = (g, w, what) => { if (JSON.stringify(g) !== JSON.stringify(w)) fails.push(`${what}: got ${JSON.stringify(g)} want ${JSON.stringify(w)}`); };
const run = (o) => {
  STORE = Object.assign({ showracials: "human", str: "50", dex: "50", pow: "50", con: "30", app: "50", edu: "50", siz: "35", int: "50", vitality: "30", awakened: "0", char_creation_lock: "0", age: "", major_wounds: "" }, o);
  WRITES = {}; fire(); return { max: +WRITES.pulphp_max, thr: +WRITES.major_wounds };
};
const r = (o) => { const x = run(o); return [x.max, x.thr]; };

/* The author's own example: 13 max HP -> threshold 7. */
eq(r({ con: "30", siz: "35" }), [13, 7], "13 max HP (CON 30 + SIZ 35): the author's example, threshold 7");
eq(r({ con: "50", siz: "55" }), [21, 11], "21 max HP: odd, rounds up to 11");
eq(r({ con: "50", siz: "50" }), [20, 10], "20 max HP: even, exactly half");
eq(r({ con: "30", siz: "35", ct_hp_bonus_total: "2" }), [15, 8], "13 + a +2 cyberware bonus = 15 max HP: threshold measures the MAXIMUM, so 8");
eq(r({ con: "30", siz: "35", ct_hp_bonus_total: "1" }), [14, 7], "13 + 1 = 14 max HP: threshold 7");
eq(r({ con: "30", siz: "35", ct_hp_bonus_total: "3" }), [16, 8], "13 + 3 = 16 max HP: threshold 8 (the old formula gave 9)");
for (const [con, siz] of [["25", "35"], ["40", "40"], ["55", "60"], ["70", "70"]]) {
  const x = run({ con, siz }); eq(x.thr, Math.ceil(x.max / 2), `threshold is ceil(max/2) at CON ${con} SIZ ${siz}`);
}

/* Max HP is (CON + SIZ) / 5 rounded UP, as the Core Rules state (ruled 2026-12-16; it used to round down). */
eq(r({ con: "31", siz: "35" }), [14, 7], "CON 31 + SIZ 35 = 66: 13.2 rounds up to 14");
eq(r({ con: "34", siz: "35" }), [14, 7], "CON 34 + SIZ 35 = 69: 13.8 rounds up to 14");
eq(r({ con: "35", siz: "35" }), [14, 7], "CON 35 + SIZ 35 = 70: an exact 14 is not raised");
eq(r({ con: "52", siz: "55", ct_hp_bonus_total: "2" }), [24, 12], "CON 52 + SIZ 55 = 107: 22 after rounding up, then the +2 bonus");

/* Max Strain is (POW + CON) / 5 rounded UP, as the Core Rules state (ruled 2026-12-16; it used to round down). */
const strain = (o) => { run(o); return +WRITES.strain_max; };
eq(strain({ pow: "31", con: "35" }), 14, "POW 31 + CON 35 = 66: 13.2 Strain rounds up to 14");
eq(strain({ pow: "34", con: "35" }), 14, "POW 34 + CON 35 = 69: 13.8 Strain rounds up to 14");
eq(strain({ pow: "35", con: "35" }), 14, "POW 35 + CON 35 = 70: an exact 14 Strain is not raised");

/* Markup. */
const stripped = raw.replace(/<!--[\s\S]*?-->/g, "");
const decl = (a) => (stripped.match(new RegExp(`name="attr_${a}"`, "g")) || []).length;
eq(decl("major_wounds"), 1, "attr_major_wounds declared once (the read-only threshold)");
eq(decl("major_wounds_active"), 1, "attr_major_wounds_active declared once (the active-wound count)");
eq(decl("major_wounds_checkbox"), 1, "attr_major_wounds_checkbox declared once (the status flag stays)");
const thr = stripped.match(/<input[^>]*name="attr_major_wounds"[^>]*>/)?.[0] || "";
eq(/class="[^"]*sheet-readonly/.test(thr), true, "the threshold input is read-only styled");
const act = stripped.match(/<input[^>]*name="attr_major_wounds_active"[^>]*>/)?.[0] || "";
eq(/type="number"/.test(act) && !/readonly|sheet-readonly/.test(act), true, "the active-wound count is an editable number input");
eq(/<input type="hidden" name="attr_major_wounds_checkbox" value="0"\/>\s*<button type="action" name="act_major_wounds"/.test(stripped), true, "the checkbox still sits immediately before its button (the CSS sibling selector needs it)");
for (const k of ["major_wounds_threshold_title-u", "major_wounds_active_title-u"]) {
  eq(!!TRANS[k], true, `${k} exists in translation.json`);
  /* In the themed bubble on its own input since 2026-12-22 (design reuse review D1), not a browser title. */
  eq(new RegExp(`<div class="sheet-tooltip-bubble">\\s*<div class="tooltip-label" data-i18n="major-wounds-u">[^<]*</div>\\s*<span data-i18n="${k}">`).test(stripped), true, `${k} is in a themed bubble`);
  eq(stripped.includes(`data-i18n-title="${k}"`), false, `${k} is no longer a browser title`);
}
const sc = js.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
eq((sc.match(/update\["major_wounds"\]\s*=/g) || []).length, 1, "one writer of the threshold");
/* Since 2026-12-22 the button and the count move together (Volume II: Majorly Wounded while one or more Major Wounds are active). */
const click = () => (HANDLERS["clicked:major_wounds"] || []).forEach((h) => h({}));
const edit = (v) => { STORE.major_wounds_active = v; (HANDLERS["change:major_wounds_active"] || []).forEach((h) => h({ sourceAttribute: "major_wounds_active", sourceType: "player", newValue: v })); };
const both = () => [STORE.major_wounds_checkbox, STORE.major_wounds_active];
eq(!!(HANDLERS["clicked:major_wounds"] || []).length && !!(HANDLERS["change:major_wounds_active"] || []).length, true, "the button and the count both have handlers");
STORE = Object.assign(STORE, { major_wounds_checkbox: "0", major_wounds_active: "", dice_modifier_manual: "0", hp: "20", pulphp_max: "20", strain: "20", strain_max: "20" });
click(); eq(both(), ["1", "1"], "turning the button on with a blank count sets the count to 1");
eq(STORE.dice_modifier_checkbox, "-10", "and the dice modifier takes the −10");
edit("2"); eq(both(), ["1", "2"], "raising the count keeps the button on");
eq(STORE.dice_modifier_checkbox, "-10", "two Major Wounds still give only −10");
click(); eq(both(), ["0", "0"], "turning the button off sets the count to 0");
eq(STORE.dice_modifier_checkbox, "0", "and the −10 is gone");
edit("3"); eq(both()[0], "1", "typing a count above 0 turns the button on");
edit("0"); eq(both()[0], "0", "typing 0 turns it off");
edit("2"); click(); click(); eq(both(), ["1", "1"], "off clears the count and on sets it back to 1");

console.log = _log;
if (fails.length) { console.log("FAIL\n  " + fails.join("\n  ")); process.exit(1); }
console.log("PASS — Major Wound threshold is ceil(max HP / 2) including bonuses; the Major Wounds button and the active-wound count move together");
