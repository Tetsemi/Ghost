#!/usr/bin/env node
/* test_ancestry_mechanics.js — the Draevi talents and traits the sheet acts on.
 *
 * Executes the whole worker with queued reads and writes; change events are delivered even for silent writes. Every die
 * rolls DIE, both in Roll20 rolls (startRoll) and in Math.random.
 *
 *   D  migrate   an old Draevi character keeps what still stands and is refunded the rest
 *   E  discount  Deep Reserves: the next Talent or spell cost is 2 lower (minimum 1), once; traits are not discounted;
 *                unticking or Clear Session cancels it
 *   W  recovery  Second Wind rolls 1d6+2 (2d6+3 with The Road Goes On) up to the maximum, even at 0 Strain
 *   M  minimum   Economical Motion is refused below 3 current Strain
 *   C  cards     what the roll template shows for Strain: the discounted and recovered figures, not the roll's own
 *   L  lock      a skill choice saved by the old Marks of the Road is cleared, so the talent is not left locked
 *
 * Usage: node test_ancestry_mechanics.js ghost_of_arcadia.html
 */
const fs = require("fs"), nodePath = require("path");
const say = console.log.bind(console);
console.log = () => {}; console.warn = () => {};
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const html = fs.readFileSync(htmlPath, "utf8").replace(/\r\n/g, "\n");
const TRANS = JSON.parse(fs.readFileSync(nodePath.join(nodePath.dirname(htmlPath), "translation.json"), "utf8"));
const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const fails = [];
const check = (n, ok, d) => { if (!ok) fails.push(`${n}${d ? ` — ${d}` : ""}`); };
const eq = (n, g, w) => check(n, JSON.stringify(g) === JSON.stringify(w), `got ${JSON.stringify(g)} want ${JSON.stringify(w)}`);

let DIE = 3; const ROLLS = [], FINISHED = [];
let STORE = {}, ROWSEQ = 0; const H = {}; const ERRORS = []; let QUEUE = [];
const on = (ev, fn) => String(ev).trim().split(/\s+/).forEach((k) => (H[k] = H[k] || []).push(fn));
const fire = (ev, info) => (H[ev] || []).slice().forEach((h) => { try { h(info || {}); } catch (e) { ERRORS.push(`${ev}: ${e.message}`); } });
const ROW = /^(repeating_[a-z-]+)_(-[^_]+)_(.+)$/;
const getAttrs = (keys, cb) => QUEUE.push(() => { const o = {}; keys.forEach((k) => { o[k] = STORE[k] !== undefined ? STORE[k] : ""; }); cb(o); });
const setAttrs = (obj, opt, cb) => {
  const done = typeof opt === "function" ? opt : cb;
  QUEUE.push(() => {
    const changed = [];
    Object.keys(obj).forEach((k) => { const nv = String(obj[k]); if (STORE[k] !== nv) changed.push([k, STORE[k], nv]); STORE[k] = nv; });
    changed.forEach(([k, pv, nv]) => {
      const info = { sourceAttribute: k, previousValue: pv, newValue: nv, sourceType: "sheetworker" };
      const m = k.match(ROW);
      if (m) fire(`change:${m[1]}:${m[3]}`, info);
      fire(`change:${k}`, info);
    });
    if (typeof done === "function") done();
  });
};
const getSectionIDs = (sec, cb) => QUEUE.push(() => { const ids = new Set(); const re = new RegExp(`^${sec}_(-[^_]+)_`); Object.keys(STORE).forEach((k) => { const m = k.match(re); if (m) ids.add(m[1]); }); cb([...ids]); });
const drain = () => { let n = 0; while (QUEUE.length) { const f = QUEUE.shift(); try { f(); } catch (e) { ERRORS.push(e.message); } if (++n > 200000) { ERRORS.push("queue did not settle"); QUEUE = []; } } };
/* every {{key=[[expr]]}} of a roll string, with row references resolved and each die showing DIE */
const evaluate = (str) => {
  const results = {};
  [...str.matchAll(/\{\{(\w+)=\[\[(.*?)\]\]\}\}/g)].forEach(([, key, expr]) => {
    const e = expr.replace(/@\{([^}]+)\}/g, (_, a) => STORE[a] || "0").replace(/(\d+)d(\d+)/g, (_, n) => String(Number(n) * DIE));
    results[key] = { result: /^[\d\s+*()-]+$/.test(e) ? Function(`return (${e})`)() : 0 };
  });
  return results;
};
Object.assign(globalThis, {
  on, getAttrs, setAttrs, getSectionIDs,
  removeRepeatingRow: () => {}, generateRowID: () => `-r${++ROWSEQ}`,
  getTranslationByKey: (k) => TRANS[k], getTranslationLanguage: () => "en", setTranslation: () => {},
  startRoll: (str, cb) => { ROLLS.push(str); QUEUE.push(() => cb && cb({ rollId: `roll${ROLLS.length}`, results: evaluate(str) })); },
  finishRoll: (id, computed) => FINISHED.push(computed || {}),
});
Math.random = () => (DIE - 1) / 6 + 0.01;
globalThis.setTimeout = (fn) => { QUEUE.push(fn); return 0; };
let W;
try { W = new Function(worker + `\nreturn { ancestryDataMap };`)(); }
catch (e) { say(`FAIL — worker threw at load: ${e.message}`); process.exit(1); }
const DR = W.ancestryDataMap.draevi;
/* the value cell of one template row that shows `key`, rendered for the last roll: {{key}} is the roll's own result,
   and only {{computed::key}} is what finishRoll passed */
const shown = (key) => {
  const str = ROLLS[ROLLS.length - 1], computed = FINISHED[FINISHED.length - 1], results = evaluate(str);
  const name = str.match(/&\{template:([\w-]+)\}/)[1];
  const tpl = html.split(`<rolltemplate class="sheet-rolltemplate-${name}">`)[1].split("</rolltemplate>")[0];
  const cell = [...tpl.matchAll(/<td class="template_value">(.*?)<\/td>/g)].map((m) => m[1]).find((c) => c.includes(`{{${key}}}`));
  if (!cell) return "no row";
  const has = (k) => str.includes(`{{${k}=`);
  return cell.replace(/\{\{([#^])(\w+)\}\}(.*?)\{\{\/\2\}\}/g, (_, t, k, body) => ((t === "#") === has(k) ? body : ""))
    .replace(/\{\{computed::(\w+)\}\}/g, (_, k) => computed[k] === undefined ? "unset" : computed[k])
    .replace(/\{\{(\w+)\}\}/g, (_, k) => results[k] ? results[k].result : "");
};
const set = (k, v) => { setAttrs({ [k]: v }); drain(); };
const click = (ev, info) => { fire(ev, info); drain(); };
const strain = () => STORE.strain;

/* D */
const old = ["deep_reserves", "marks_of_the_road", "braced_weight", "body_like_the_road", "claim_the_ground", "unbroken_path", "keeper_of_the_last_fire"];
STORE = {
  showracials: "draevi", new_character_flag: "0", changelog_during_creation: "1", xp_spent_talent: "140", strain: "20", strain_max: "20",
  ...Object.fromEntries(old.map((k) => [`draevi_${k}`, "1"])),
};
click("sheet:opened", {});
const ticked = () => Object.keys(DR.talents).concat(Object.keys(DR.retired_talents)).filter((k) => STORE[`draevi_${k}`] === "1").sort();
eq("D1 only the free talents whose names remain stay ticked", ticked(), ["deep_reserves", "marks_of_the_road"]);
eq("D2 the rest is refunded, leaving 10 + 10 less the free first pick", STORE.xp_spent_talent, "10");
set("strain_max", "20");
eq("D3 no Strain is charged on open", strain(), "20");

/* E */
const box = "used_session_draevi_deep_reserves", armed = "draevi_deep_reserves_armed";
const fresh = () => { set(box, "0"); set(armed, "0"); set("strain", "20"); ["used_scene_draevi_lessons_carved_in_flesh", "used_session_draevi_still_standing", "used_scene_draevi_economical_motion", "used_scene_alteri_minor_shift", "used_scene_alteri_minor_shift_uses", "used_scene_alteri_read_ahead", "used_scene_alteri_read_ahead_uses"].forEach((k) => set(k, "0")); ROLLS.length = 0; FINISHED.length = 0; };
const arm = () => set(box, "on");
fresh(); arm();
eq("E1 ticking readies it and charges nothing", [STORE[armed], strain()], ["1", "20"]);
set("used_scene_draevi_lessons_carved_in_flesh", "on");
eq("E2 a cost of 2 becomes 1", [strain(), STORE[armed]], ["19", "0"]);
check("E3 and the card names the talent and the saving", ROLLS[ROLLS.length - 1].includes(`${TRANS["talent_draevi_deep_reserves-u"]}: -1`), ROLLS[ROLLS.length - 1]);
set("used_scene_draevi_lessons_carved_in_flesh", "0"); set("used_scene_draevi_lessons_carved_in_flesh", "on");
eq("E4 only once", strain(), "17");
fresh(); arm(); DIE = 5; set("used_session_draevi_still_standing", "on");
eq("E5 a dice cost is reduced after the roll: 5 becomes 3", [strain(), STORE[armed]], ["17", "0"]);
fresh(); arm(); DIE = 1; set("used_session_draevi_still_standing", "on");
eq("E6 a cost of 1 is left alone and it stays ready", [strain(), STORE[armed]], ["19", "1"]);
DIE = 3;
fresh(); arm(); set("used_scene_draevi_economical_motion", "on");
eq("E7 a trait is not a Talent", [strain(), STORE[armed]], ["18", "1"]);
fresh(); arm(); set("used_scene_alteri_read_ahead", "on"); eq("E8a first use of a counter", strain(), "19"); arm(); set(armed, "1");
set("used_scene_alteri_read_ahead_uses", "3");
eq("E8 two uses at once have one of them reduced", strain(), "16");
fresh(); arm(); set(box, "0"); set("used_scene_draevi_lessons_carved_in_flesh", "on");
eq("E9 unticking cancels it", strain(), "18");
fresh(); arm(); click("clicked:clear_session_uses", {}); set("used_scene_draevi_lessons_carved_in_flesh", "on");
eq("E10 so does Clear Session", [STORE[box], strain()], ["0", "18"]);
fresh(); set("draevi_deep_reserves", "0"); arm(); set("used_scene_draevi_lessons_carved_in_flesh", "on");
eq("E11 without the talent there is no discount", strain(), "18");
set("draevi_deep_reserves", "1");

/* E: spells */
const P = "repeating_spellpreset_-s1_";
Object.assign(STORE, { [`${P}spellpreset_name_display_mdr`]: "Ward", [`${P}spellpreset_strain_mdr`]: "4", [`${P}spellpreset_strain_penalty_mdr`]: "0", [`${P}spellpreset_skill_val_mdr`]: "50" });
const cast = (kind) => click(`clicked:repeating_spellpreset:spellpreset-cast-${kind}`, { sourceAttribute: `${P}spellpreset-cast-${kind}` });
fresh(); arm(); cast("targeted");
eq("E12 a spell of 4 costs 2", [strain(), STORE[armed], FINISHED[FINISHED.length - 1].strain_paid], ["18", "0", 2]);
eq("C1 the spell card's Strain row shows what was paid", shown("strain"), "2");
check("E13 the card says the discount is on", ROLLS[ROLLS.length - 1].includes(`{{strainnote=${TRANS["talent_draevi_deep_reserves-u"]}: ${TRANS["strain_discount_note-u"]}}}`), ROLLS[0]);
fresh(); arm(); cast("uncontested");
eq("E14 the Strain-only roll shows the reduced figure", [strain(), FINISHED[FINISHED.length - 1].strain_paid], ["18", 2]);
eq("C2 and so does the Strain-only card", shown("diceroll"), "2");
fresh(); cast("targeted");
eq("E15 without it the spell costs 4 and nothing is noted", [strain(), /strainnote/.test(ROLLS[0]), FINISHED[FINISHED.length - 1].strain_paid], ["16", false, undefined]);
eq("C3 without a discount the card shows the roll", shown("strain"), "4");
Object.assign(STORE, { [`${P}spellpreset_strain_mdr`]: "1" }); fresh(); arm(); cast("targeted");
eq("C4 a cost the discount cannot lower still shows", [shown("strain"), STORE[armed]], ["1", "1"]);
Object.assign(STORE, { [`${P}spellpreset_strain_mdr`]: "4" });

/* W */
const sw = "used_session_draevi_second_wind";
const wind = (cur, die) => { DIE = die; set(sw, "0"); set("strain", cur); ROLLS.length = 0; FINISHED.length = 0; set(sw, "on"); return strain(); };
eq("W1 1d6+2 is recovered", wind("5", 3), "10");
check("W2 rolled by Roll20 and shown on the card", ROLLS[0].includes("[[1d6+2]]") && FINISHED[0].strain_recovered === 10, JSON.stringify([ROLLS, FINISHED]));
eq("C5 the card shows the Strain after recovering", shown("remaining_strain"), "10 / 20");
eq("W3 not past the maximum", wind("18", 6), "20");
eq("W4 it works at 0 Strain", wind("0", 3), "5");
STORE.draevi_the_road_goes_on = "1";	// set without its chain, which the talent reconcile would untick
eq("W5 The Road Goes On makes it 2d6+3", wind("5", 3), "14");
STORE.draevi_the_road_goes_on = "0"; DIE = 3;

/* M */
const em = "used_scene_draevi_economical_motion";
const motion = (cur) => { set(em, "0"); set("strain", cur); ROLLS.length = 0; set(em, "on"); return [strain(), STORE[em]]; };
eq("M1 refused at 2 Strain", motion("2"), ["2", "0"]);
check("M2 with the reason", ROLLS[0].includes(`${TRANS["perk_roll_needs_strain-u"]}: (3)`), ROLLS[0]);
eq("M3 allowed at 3", motion("3"), ["1", "on"]);

/* L */
STORE = {
  showracials: "draevi", new_character_flag: "0", changelog_during_creation: "1", xp_spent_talent: "0",
  draevi_marks_of_the_road: "1", draevi_marks_of_the_road_lockflag: "1", draevi_marks_of_the_road_lockflag_skill: "1",
  draevi_marks_of_the_road_mdr_checkbox: "talent_history",
};
click("sheet:opened", {});
eq("L1 the saved lock and choice are cleared", [STORE.draevi_marks_of_the_road_lockflag_skill, STORE.draevi_marks_of_the_road_mdr_checkbox], ["0", "0"]);
eq("L2 so the talent is unlocked and still ticked", [STORE.draevi_marks_of_the_road_lockflag, STORE.draevi_marks_of_the_road], ["0", "1"]);

check("Z no handler threw", !ERRORS.length, ERRORS.slice(0, 3).join(" | "));
if (fails.length) { say("FAIL"); fails.forEach((f) => say("  " + f)); process.exit(1); }
say("PASS — ancestry mechanics");
