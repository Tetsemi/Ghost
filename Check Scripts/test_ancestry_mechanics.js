#!/usr/bin/env node
/* test_ancestry_mechanics.js — the Draevi, Human and Feran talents and traits the sheet acts on.
 *
 * Executes the whole worker with queued reads and writes; change events are delivered even for silent writes. Every die
 * rolls DIE, both in Roll20 rolls (startRoll) and in Math.random.
 *
 *   D  migrate   an old Draevi character keeps what still stands and is refunded the rest
 *   E  discount  Deep Reserves: the next Talent or spell cost is 2 lower (minimum 1), once; traits are not discounted;
 *                unticking or Clear Session cancels it
 *   W  recovery  Second Wind rolls 1d6+2 (2d6+3 with The Road Goes On) up to the maximum, even at 0 Strain
 *   M  minimum   Economical Motion is refused below 2 current Strain (Revision 1.2: 1 Strain, at least 2 current; Todo 152)
 *   C  cards     what the roll template shows for Strain: the discounted and recovered figures, not the roll's own
 *   L  lock      a skill choice saved by the old Marks of the Road is cleared, so the talent is not left locked
 *   H  human     migration refunds; skill picks that grant the T box, take it back and refuse a trained Skill; Practical
 *                Ingenuity takes trained Skills only; Hold My Beer's second box; In the Nick of Time rolls first
 *   F  feran     migration refunds and clears old trait ticks; Reflexive Recovery's two boxes share one use and refuse while
 *                Exhausted; a paired box the sheet ticked never pays; World of Echoes raises Sensory Discrimination to 4
 *                uses until Clear Scene
 *   R  veyra     migration refunds; the Overlooked Possibility counter (one, two with Function Before Form, once a Scene);
 *                Tier 4 upgrades spend their base box; Purpose Rewritten spends a use; Many Voices readies a free, ticking use
 *   N  names     every Tracker row's chat card carries the same name as the row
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
const text = (x) => JSON.stringify(x, (_, v) => typeof v === "number" ? String(v) : v); // the store keeps numbers
const eq = (n, g, w) => check(n, text(g) === text(w), `got ${JSON.stringify(g)} want ${JSON.stringify(w)}`);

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
    // Roll20 hands back what was written, so a number stays a number (0 is falsy)
    Object.keys(obj).forEach((k) => { const nv = String(obj[k]); if (String(STORE[k]) !== nv) changed.push([k, STORE[k], nv]); STORE[k] = obj[k]; });
    changed.forEach(([k, pv, nv]) => {
      const info = { sourceAttribute: k, previousValue: pv, newValue: nv, sourceType: opt && opt.player ? "player" : "sheetworker" };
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
try { W = new Function(worker + `\nreturn { ancestryDataMap, getTalentDisplayName };`)(); }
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
const set = (k, v) => { setAttrs({ [k]: v }, { player: true }); drain(); }; // a tick or entry the player makes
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
eq("E7 a trait is not a Talent (Economical Motion costs its full 1 Strain, Todo 152)", [strain(), STORE[armed]], ["19", "1"]);
/* Economical Motion now costs 1, which the discount leaves alone anyway (E6), so the trait case needs a 2-Strain trait */
fresh(); set("used_scene_alteri_unprepared_appearance", "0"); set("used_scene_alteri_unprepared_appearance_uses", "0"); arm(); set("used_scene_alteri_unprepared_appearance", "on");
eq("E7b a 2-Strain trait (Unprepared Appearance) is not discounted either", [strain(), STORE[armed]], ["18", "1"]);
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
eq("M1 refused at 1 Strain", motion("1"), ["1", "0"]);
check("M2 with the reason", ROLLS[0].includes(`${TRANS["perk_roll_needs_strain-u"]}: (2)`), ROLLS[0]);
eq("M3 allowed at 2, costing 1", motion("2"), ["1", "on"]);

/* L */
STORE = {
  showracials: "draevi", new_character_flag: "0", changelog_during_creation: "1", xp_spent_talent: "0",
  draevi_marks_of_the_road: "1", draevi_marks_of_the_road_lockflag: "1", draevi_marks_of_the_road_lockflag_skill: "1",
  draevi_marks_of_the_road_mdr_checkbox: "talent_history",
};
click("sheet:opened", {});
eq("L1 the saved lock and choice are cleared", [STORE.draevi_marks_of_the_road_lockflag_skill, STORE.draevi_marks_of_the_road_mdr_checkbox], ["0", "0"]);
eq("L2 so the talent is unlocked and still ticked", [STORE.draevi_marks_of_the_road_lockflag, STORE.draevi_marks_of_the_road], ["0", "1"]);

/* H */
const HU = W.ancestryDataMap.human;
const was = ["bad_idea_lets_go", "ill_handle_it", "borrowed_authority", "close_enough", "make_it_work"];
STORE = {
  showracials: "human", new_character_flag: "0", changelog_during_creation: "1", xp_spent_talent: "60", strain: "20", strain_max: "20",
  ...Object.fromEntries(was.map((k) => [`human_${k}`, "1"])),
};
click("sheet:opened", {});
eq("H1 only Bad Idea stays ticked", Object.keys(HU.talents).concat(Object.keys(HU.retired_talents)).filter((k) => STORE[`human_${k}`] === "1"), ["bad_idea_lets_go"]);
eq("H2 and the XP follows", STORE.xp_spent_talent, "0");
const logged = Object.values(STORE).filter((v) => String(v).includes(TRANS["changelog_detail_refunded-u"]));
const tierRow = (n) => logged.find((d) => d.startsWith(`${TRANS["changelog_tier-u"]} ${n}:`) && d.endsWith(TRANS["changelog_detail_unmet-u"])) || "";
check("H3 the old I'll Handle It is refunded as the Tier 1 it was bought as", tierRow(1).includes(`- 10 ${TRANS["changelog_xp-u"]}`), JSON.stringify(logged));
check("H4 and the old Make It Work as Tier 2", tierRow(2).includes(`- 20 ${TRANS["changelog_xp-u"]}`), JSON.stringify(logged));

const t = (k) => STORE[`${k}_mdr_checkbox`] || "0";
const pickAs = (base, n, cat, skill) => { set(`${base}_pick${n}_cat`, cat); set(`${base}_pick${n}_${cat}`, skill); };
const BA = "human_broad_aptitude", QS = "human_quick_study", PI = "human_practical_ingenuity";
ROLLS.length = 0;
pickAs(BA, 1, "social", "charm");
eq("H5 Broad Aptitude needs no talent and ticks the T box", [STORE[`${BA}_pick1`], t("charm")], ["charm", "1"]);
check("H6 the trained summary lists it", (STORE.trained_skills_summary || "").includes(TRANS["charm-u"]), STORE.trained_skills_summary);
set(`${BA}_pick1_social`, "persuade");
eq("H7 changing the pick moves the T box", [t("charm"), t("persuade")], ["0", "1"]);
set("law_mdr_checkbox", "1"); ROLLS.length = 0; set(`${BA}_pick1_cat`, "knowledge");
eq("H8 changing the category takes it back", t("persuade"), "0");
set(`${BA}_pick1_knowledge`, "law");
eq("H9 an already trained Skill is refused", [STORE[`${BA}_pick1`] || "", t("law")], ["", "1"]);
check("H10 and the chat says why", ROLLS.length === 1 && ROLLS[0].includes(TRANS["skill_pick_trained-u"]), JSON.stringify(ROLLS));
pickAs(BA, 1, "social", "charm");
set(QS, "1"); pickAs(QS, 1, "physical", "athletics"); pickAs(QS, 2, "physical", "coordination");
eq("H11 Quick Study grants both", [t("athletics"), t("coordination")], ["1", "1"]);
set("bg_athletics_mdr_checkbox", "1"); set(QS, "0");
eq("H12 unticking it takes back only what nothing else grants", [t("athletics"), t("coordination"), t("charm")], ["1", "0", "1"]);
set("charm_mdr_checkbox", "0"); click("sheet:opened", {});
eq("H13 opening the sheet restores a granted T box", t("charm"), "1");
set(PI, "1"); ROLLS.length = 0; pickAs(PI, 1, "social", "persuade");
eq("H14 Practical Ingenuity refuses an untrained Skill", [STORE[`${PI}_pick1`] || "", ROLLS.length, t("persuade")], ["", 1, "0"]);
pickAs(PI, 1, "knowledge", "law"); set(PI, "0");
eq("H15 takes a trained one, and unticking it leaves that training", t("law"), "1");
set("showracials", "alteri");
eq("H16 leaving the ancestry takes Broad Aptitude back", [STORE[`${BA}_pick1`] || "", t("charm")], ["", "0"]);
set("showracials", "human");

const box1 = "used_scene_human_hold_my_beer", box2 = `${box1}_failure`;
const use = (attr, cur, die) => { DIE = die; set(attr, "0"); set("strain", cur); ROLLS.length = 0; FINISHED.length = 0; set(attr, "on"); return [strain(), STORE[attr]]; };
set("human_hold_my_beer", "1");
eq("H17 Hold My Beer costs 2", use(box1, "10", 3), ["8", "on"]);
eq("H18 and its second box rolls 1d6", use(box2, "8", 3), ["5", "on"]);
click("clicked:clear_scene_uses", {});
eq("H19 Clear Scene empties both", [STORE[box1], STORE[box2]], ["0", "0"]);
eq("H20 I've Run Worse Odds costs 4", use("used_session_human_ive_run_worse_odds", "10", 3), ["6", "on"]);
const nick = "used_session_human_in_the_nick_of_time";
eq("H21 In the Nick of Time takes its roll when Strain is left", use(nick, "4", 3), ["1", "on"]);
eq("H22 a roll that would leave none takes nothing and unticks the box", use(nick, "3", 3), ["3", "0"]);
check("H23 and the card says so, with the roll", ROLLS.length === 1 && ROLLS[0].includes(TRANS["perk_roll_not_activated-u"]) && ROLLS[0].includes(`${TRANS["perk_roll_needs_strain-u"]}: (4)`), JSON.stringify(ROLLS));
check("H23b and is headed Cannot Activate, not as a use", ROLLS[0].includes(`{{name=${TRANS["perk_roll_cannot_activate-u"]}`) && !ROLLS[0].includes(TRANS["perk_roll_uses-u"] + " "), ROLLS[0]);
check("H23c a failed roll still shows its number", !/\{\{norolled=/.test(ROLLS[0]) && /\{\{diceroll=\[\[3\]\]\}\}/.test(ROLLS[0]), ROLLS[0]);
eq("H24 the card shows the roll and the Strain left", [shown("diceroll"), shown("remaining_strain")], ["3", `3 / ${STORE.strain_max}`]);
eq("H25 at 1 Strain it is refused and the box unticked", use(nick, "1", 3), ["1", "0"]);
check("H25b a refusal before any roll sends norolled and no roll", ROLLS[0].includes("{{norolled=1}}") && !ROLLS[0].includes("{{diceroll="), ROLLS[0]);
eq("H26 Make Every Second Count needs 3", use("used_scene_human_make_every_second_count", "2", 3), ["2", "0"]);
eq("H27 Stubborn Vitality costs 2", use("used_session_human_stubborn_vitality", "10", 3), ["8", "on"]);
eq("H28 Fail Forward rolls 1d4", use("used_session_human_fail_forward", "10", 3), ["8", "on"]);
STORE.human_hold_my_beer = "1"; STORE.human_bad_idea_lets_go = "0"; STORE[box2] = "on"; click("sheet:opened", {});
eq("H29 a talent the reconcile unticks loses both boxes", [STORE.human_hold_my_beer, STORE[box2]], ["0", "0"]);
DIE = 3;

/* V  Strain the character does not have comes out of HP, and the statuses follow */
const odds = "used_session_human_ive_run_worse_odds";
const slots = () => [1, 2, 3, 4].map((i) => STORE[`status${i}`] || "").filter(Boolean).sort();
const EXH = TRANS["condition_exhausted-u"], BLD = TRANS["condition_bloodied-u"], TIR = TRANS["condition_tired-u"];
const body = (strainNow, hp, statuses) => { STORE.strain_max = "20"; STORE.pulphp_max = "10"; STORE.hp = String(hp); STORE.strain = String(strainNow); [1, 2, 3, 4].forEach((i) => { STORE[`status${i}`] = (statuses || [])[i - 1] || ""; }); };
const spendV = (attr, die) => { DIE = die; set(attr, "0"); ROLLS.length = 0; FINISHED.length = 0; set(attr, "on"); return [strain(), STORE.hp, STORE[attr]]; };
body(2, 10); eq("V1 the part Strain cannot cover comes from HP", spendV(odds, 3), ["0", "8", "on"]);
check("V2 the card says how much", ROLLS[0].includes(`${TRANS["strain_from_hp-u"]}: 2`), ROLLS[0]);
// the sheet has always shown Tired beside Exhausted on a PC at 0 Strain
eq("V3 Exhausted is placed once, beside Tired", slots(), [EXH, TIR]);
body(4, 8, [TIR]); eq("V4 a rolled cost overflows the same way", [spendV(box2, 6), slots()], [["0", "6", "on"], [EXH, TIR]]);
body(0, 10); eq("V5 at 0 Strain the whole cost comes from HP", spendV(odds, 3), ["0", "6", "on"]);
body(4, 7, [TIR]); spendV(odds, 3); eq("V6 reaching 0 Strain keeps one Tired and adds Exhausted", slots(), [EXH, TIR]);
body(1, 7, [TIR]); spendV(odds, 3);
eq("V7 Strain and HP written together keep every status", slots(), [BLD, EXH, TIR]);
body(1, 7); spendV(odds, 3); eq("V7b and from empty slots too", slots(), [BLD, EXH, TIR]);
body(0, 5, [EXH, BLD, TIR]); spendV(odds, 3); eq("V8 spending again at 0 repeats no status", slots(), [BLD, EXH, TIR]);
body(0, 2); eq("V9 HP stops at 0", spendV(odds, 3), ["0", "0", "on"]);
check("V10 and the card shows what HP lost", ROLLS[0].includes(`${TRANS["strain_from_hp-u"]}: 2`), ROLLS[0]);
body(10, 10); spendV(odds, 3); check("V11 with enough Strain HP and the card are untouched", STORE.hp === "10" && !ROLLS[0].includes(TRANS["strain_from_hp-u"]), ROLLS[0]);
body("", 10); set("hp", "9"); eq("V12 an HP edit with no Strain entered adds no status", slots(), []);
body(20, 10); set("hp", "5"); eq("V13a HP at exactly half is not Bloodied (below half, Todo 46)", slots(), []);
set("hp", "4"); eq("V13 HP alone still sets Bloodied", slots(), [BLD]);
set("hp", "9"); eq("V14 and clears it", slots(), []);
body(0, 10); eq("V15 a talent minimum still refuses at 0", spendV(nick, 3), ["0", "10", "0"]);
DIE = 3;

/* F  Feran */
const FE = W.ancestryDataMap.feran;
const oldFeran = ["clean_footing", "unclaimed_ground", "the_second_route", "there_is_still_a_way", "lines_between_us", "break_their_aim", "shared_blind_instinct", "measured_chase"];
STORE = {
  showracials: "feran", new_character_flag: "0", changelog_during_creation: "1", xp_spent_talent: "160", strain: "20", strain_max: "20",
  ...Object.fromEntries(oldFeran.map((k) => [`feran_${k}`, "1"])),
  used_scene_feran_spatial_grace: "on", used_session_feran_pack_intuition: "on", used_session_feran_reactive_momentum: "on", used_scene_feran_clean_footing: "on",
};
click("sheet:opened", {});
eq("F1 only Clean Footing stays ticked, its box too", [Object.keys(FE.talents).concat(Object.keys(FE.retired_talents)).filter((k) => STORE[`feran_${k}`] === "1"), STORE.used_scene_feran_clean_footing], [["clean_footing"], "on"]);
eq("F2 and the XP follows", STORE.xp_spent_talent, "0");
eq("F3 ticks on removed or moved trait boxes are cleared", ["used_scene_feran_spatial_grace", "used_session_feran_pack_intuition", "used_session_feran_reactive_momentum"].map((a) => STORE[a]), ["0", "0", "0"]);

/* one use, two boxes */
const stand = "used_scene_feran_reflexive_recovery", stay = `${stand}_stay_standing`;
const pair = (attr, cur) => { set(stand, "0"); set(stay, "0"); set("strain", cur); ROLLS.length = 0; set(attr, "on"); return [strain(), STORE[stand], STORE[stay], ROLLS.length]; };
set("feran_lightning_reflexes", "1"); set("feran_reflexive_recovery", "1");
eq("F4 standing is free and uses both boxes", pair(stand, "10"), ["10", "on", "on", 1]);
eq("F5 staying up costs 2 once and uses both boxes", pair(stay, "10"), ["8", "on", "on", 1]);
set(stay, "0");
eq("F6 unticking either frees both and charges nothing", [STORE[stand], STORE[stay], strain()], ["0", "0", "8"]);
eq("F7 the free stand is refused while Exhausted", pair(stand, "0"), ["0", "0", "0", 1]);
check("F7b with the reason", (ROLLS[0] || "").includes(`${TRANS["perk_roll_needs_strain-u"]}: (1)`), ROLLS[0]);
eq("F8 and so is staying up", pair(stay, "0"), ["0", "0", "0", 1]);
pair(stay, "10"); click("clicked:clear_scene_uses", {});
eq("F9 Clear Scene empties both", [STORE[stand], STORE[stay]], ["0", "0"]);
/* the sandbox has delivered silent writes to handlers: the sibling's echo must not pay */
set("strain", "10"); ROLLS.length = 0; STORE[stand] = "on";
click(`change:${stand}`, { sourceAttribute: stand, newValue: "on", previousValue: "0", sourceType: "sheetworker" });
eq("F10 a tick the sheet wrote to a paired box charges nothing", [strain(), ROLLS.length], ["10", 0]);

/* Sensory Discrimination and World of Echoes */
const sd = "used_scene_feran_sensory_discrimination", sdn = `${sd}_uses`, woe = "used_session_feran_world_of_echoes";
set("feran_sensory_discrimination", "1"); set("feran_scent_memory", "1"); set("feran_beyond_sight", "1"); set("feran_world_of_echoes", "1");
set(woe, "0"); set(sd, "0"); set(sdn, "0"); set("strain", "20");
set(sd, "on"); set(sdn, "2");
eq("F11 one use a Scene normally", [STORE[sdn], strain()], ["1", "20"]);
DIE = 3; set(woe, "on");
eq("F12 World of Echoes rolls 1d6 and is in force", [strain(), STORE.feran_world_of_echoes_armed], ["17", "1"]);
set(sdn, "4"); eq("F13 four uses while it is in force", [STORE[sdn], strain()], ["4", "17"]);
set(sdn, "5"); eq("F14 but not five", STORE[sdn], "4");
click("clicked:clear_scene_uses", {});
eq("F15 Clear Scene ends it and leaves it used for the Session", [STORE[woe], STORE.feran_world_of_echoes_armed, STORE[sd]], ["on", "0", "0"]);
set(sd, "on"); set(sdn, "2"); eq("F16 and the count is back to one", STORE[sdn], "1");
set(woe, "0"); set(woe, "on"); set(woe, "0"); set(sdn, "2");
eq("F17 unticking World of Echoes also ends it", STORE[sdn], "1");
DIE = 3;

/* K: Khadra */
{
	const KH = W.ancestryDataMap.khadra;
	const oldTalents = ["burden_accepted", "endure_to_completion", "cost_before_collapse", "endure_the_long_night", "stone_set_focus", "consult_the_old_spirits", "borrowed_hands"];
	const oldBoxes = ["used_scene_khadra_stone_set_discipline", "used_session_khadra_oathbound_bearing", "used_session_khadra_unyielding_frame",
		"used_scene_khadra_burden_accepted", "used_session_khadra_cost_before_collapse", "used_session_khadra_endure_the_long_night"];
	STORE = {
		showracials: "khadra", new_character_flag: "0", changelog_during_creation: "1", xp_spent_talent: "150", strain: "20", strain_max: "20",
		...Object.fromEntries(oldTalents.map((k) => [`khadra_${k}`, "1"])), ...Object.fromEntries(oldBoxes.map((k) => [k, "on"])),
	};
	click("sheet:opened", {});
	eq("K1 every 2.0 talent is unticked, a reused key included", Object.keys(KH.talents).concat(Object.keys(KH.retired_talents)).filter((k) => STORE[`khadra_${k}`] === "1"), []);
	eq("K2 and refunded, leaving the free first pick", STORE.xp_spent_talent, "-10");
	eq("K3 the old tracker ticks are cleared", oldBoxes.filter((k) => STORE[k] === "on"), []);

	const own = (...keys) => keys.forEach((k) => { STORE[`khadra_${k}`] = "1"; });
	const scene = () => click("clicked:clear_scene_uses", {});
	const session = () => click("clicked:clear_session_uses", {});
	const use = (k, v = "on") => { ROLLS.length = 0; set(k, v); return strain(); };
	const fill = (cur = "20") => { set("strain", cur); ROLLS.length = 0; };
	DIE = 3;
	const ws = "used_session_khadra_weather_the_storm", w = "used_scene_khadra_weather_the_storm";
	const t = "used_scene_khadra_temper_of_the_soul", marker = "khadra_weather_the_storm_first_use";
	fill();
	eq("K4 Weather the Storm alone costs nothing", [String(use(ws)), STORE[t] || "0"], ["20", "0"]);
	use(ws, "0");
	eq("K5 taking it back gives the free use back", STORE[marker], "0");

	own("steady_resolve", "beyond_the_pain", "temper_of_the_soul");
	fill(); session();
	eq("K6 the first prevention of a Session is free and takes the shared box", [String(use(w)), STORE[t]], ["20", "on"]);
	use(w, "0");
	eq("K7 unticking clears both and returns the free use", [STORE[t], STORE[marker]], ["0", "0"]);
	use(w); scene();
	eq("K8 after that Scene the next prevention costs 2", String(use(w)), "18");
	scene();
	eq("K9 End Condition costs 2 and takes the same use", [String(use(t)), STORE[w]], ["16", "on"]);
	check("K10 its card names the Tracker row", ROLLS[0].includes(TRANS["talent_khadra_temper_of_the_soul_end_condition-u"]), ROLLS[0]);
	session(); scene(); fill();
	eq("K11 End Condition does not use up the free prevention", [String(use(t)), (scene(), String(use(w)))], ["18", "18"]);
	STORE.khadra_temper_of_the_soul = "0";
	click("sheet:opened", {});
	eq("K12 without the talent the upgraded row's tick is cleared", STORE[w], "0");

	own("weight_of_stone", "hold_fast", "resilient_structure", "the_mountain_stands");
	const rs = "used_scene_khadra_resilient_structure", ms = "used_session_khadra_the_mountain_stands";
	fill();
	eq("K13 The Mountain Stands charges 1d6 only and takes Resilient Structure's use", [String(use(ms)), STORE[rs]], ["17", "on"]);
	session(); fill();
	eq("K14 it is refused when that use is spent", [String(use(ms)), STORE[ms]], ["20", "0"]);
	check("K15 with a card that says why", ROLLS[0].includes(`${TRANS["talent_khadra_resilient_structure-u"]}: ${TRANS["tracker_use_spent-u"]}`) && ROLLS[0].includes("{{norolled=1}}"), ROLLS[0]);

	own("sheltering_presence", "interpose", "carry_the_fallen", "the_line_is_here");
	const ip = "used_scene_khadra_interpose", ipn = `${ip}_uses`, lh = "used_session_khadra_the_line_is_here";
	scene(); fill();
	eq("K16 The Line Is Here pays the first Interpose", [String(use(lh)), STORE[ip], STORE[ipn]], ["17", "on", "1"]);
	eq("K17 the second and third cost 2 each", [String(use(ipn, "2")), String(use(ipn, "3"))], ["15", "13"]);
	eq("K18 and there is no fourth", [String(use(ipn, "4")), STORE[ipn]], ["13", "3"]);
	scene(); session(); fill();
	eq("K19 alone, Interpose is one use", [String(use(ip)), String(use(ipn, "2")), STORE[ipn]], ["18", "18", "1"]);

	own("structural_eye", "salvage_the_pieces", "back_in_service", "nothing_beyond_saving");
	const wr = "used_scene_khadra_the_work_remains", nb = "used_session_khadra_nothing_beyond_saving";
	scene(); session(); fill();
	eq("K20 Nothing Beyond Saving takes The Work Remains only", [String(use(nb)), STORE[wr], STORE.used_scene_khadra_back_in_service || "0"], ["17", "on", "0"]);

	own("speak_plainly", "terms_of_understanding", "i_will_answer_for_them", "the_weight_of_my_words", "endure_the_long_night", "temper_of_the_soul");
	scene(); session(); fill();
	eq("K21 the other two upgrades take their base use", [String(use("used_session_khadra_the_weight_of_my_words")), STORE.used_scene_khadra_terms_of_understanding,
		String(use("used_session_khadra_endure_the_long_night")), STORE.used_scene_khadra_beyond_the_pain], ["17", "on", "14", "on"]);
	DIE = 3;
}

/* I: Kitsu */
{
	const KI = W.ancestryDataMap.kitsu;
	const oldTalents = ["composure_under_watch", "cultural_pattern_sense", "measured_form", "layered_address", "foxfire_step", "strike_on_the_beat", "vanishing_act"];
	const oldBoxes = ["used_scene_kitsu_composure_under_watch", "used_scene_kitsu_layered_address", "used_scene_kitsu_foxfire_step", "used_session_kitsu_strike_on_the_beat",
		"used_session_kitsu_vanishing_act", "used_session_kitsu_cyber_spirit_awareness", "used_session_kitsu_foxfire_reflex", "used_session_kitsu_sacred_misdirection"];
	STORE = {
		showracials: "kitsu", new_character_flag: "0", changelog_during_creation: "1", xp_spent_talent: "130", strain: "20", strain_max: "20",
		...Object.fromEntries(oldTalents.map((k) => [`kitsu_${k}`, "1"])), ...Object.fromEntries(oldBoxes.map((k) => [k, "on"])),
	};
	click("sheet:opened", {});
	eq("I1 every 2.0 talent is unticked, Layered Address included", Object.keys(KI.talents).concat(Object.keys(KI.retired_talents)).filter((k) => STORE[`kitsu_${k}`] === "1"), []);
	eq("I2 the XP is refunded to the free first pick", STORE.xp_spent_talent, "-10");
	eq("I3 and every old tracker tick is cleared", oldBoxes.filter((k) => STORE[k] === "on"), []);

	const own = (...keys) => keys.forEach((k) => { STORE[`kitsu_${k}`] = "1"; });
	const scene = () => click("clicked:clear_scene_uses", {});
	const session = () => click("clicked:clear_session_uses", {});
	const use = (k, v = "on") => { ROLLS.length = 0; set(k, v); return String(strain()); };
	const fill = (cur = "20") => { set("strain", cur); ROLLS.length = 0; };
	DIE = 3;
	const da = "used_session_kitsu_a_different_approach", dan = `${da}_uses`;
	scene(); session(); fill();
	eq("I4 A Different Approach costs 2 and is one use", [use(da), STORE[dan]], ["18", "1"]);
	eq("I5 a second use is refused without A Plan in Reserve", [use(dan, "2"), STORE[dan]], ["18", "1"]);
	own("choose_your_moment", "a_plan_in_reserve");
	eq("I6 with A Plan in Reserve the second costs 2 more", [use(dan, "2"), STORE[dan]], ["16", "2"]);
	eq("I7 and there is no third", [use(dan, "3"), STORE[dan]], ["16", "2"]);
	session();
	eq("I8 Clear Session empties the counter", [STORE[da], STORE[dan]], ["0", "0"]);
	STORE.kitsu_a_plan_in_reserve = "0";
	fill(); use(da);
	eq("I9 without the talent it is back to one", [use(dan, "2"), STORE[dan]], ["18", "1"]);

	own("hands_of_experience", "make_do_make_well", "the_artisans_touch", "master_of_the_living_craft");
	const md = "used_scene_kitsu_make_do_make_well", mc = "used_session_kitsu_master_of_the_living_craft", armed = "kitsu_master_of_the_living_craft_armed";
	scene(); session(); fill();
	eq("I10 Make Do, Make Well costs 2 and ticks", [use(md), STORE[md]], ["18", "on"]);
	scene(); fill();
	eq("I11 Master of the Living Craft costs 1d6 and readies a free one", [use(mc), STORE[armed]], ["17", "1"]);
	eq("I12 the first Make Do is free and leaves its box unticked", [use(md), STORE[md], STORE[armed]], ["17", "0", "0"]);
	check("I13 with a card that shows 0 Strain", ROLLS.some((r) => r.includes(`${TRANS["strain-u"]}: (0)`)), JSON.stringify(ROLLS));
	check("I13b and no Rolled row, since nothing was rolled", ROLLS.filter((r) => r.includes(`${TRANS["strain-u"]}: (0)`)).every((r) => r.includes("{{norolled=1}}")), JSON.stringify(ROLLS));
	eq("I14 the next costs 2 and ticks", [use(md), STORE[md]], ["15", "on"]);
	scene(); set(mc, "on"); STORE[armed] = "1"; scene();
	eq("I15 Clear Scene ends an unused free Make Do", [STORE[armed], use(md)], ["0", "13"]);
	session(); scene(); fill(); STORE[armed] = "1";
	eq("I16 a free use is not granted once Master is no longer ticked", [use(md), STORE[md]], ["18", "on"]);
	DIE = 3;
}

/* R: Veyra */
{
	const VE = W.ancestryDataMap.veyra;
	const oldTalents = ["pressure_map", "still_as_the_shaft", "compression_instinct", "acoustic_shadow", "the_narrow_path", "dead_air", "perfect_fit", "gone_before_the_echo"];
	const oldBoxes = ["used_scene_veyra_pressure_map", "used_scene_veyra_acoustic_shadow", "used_scene_veyra_perfect_fit", "used_session_veyra_dead_air",
		"used_session_veyra_gone_before_the_echo", "used_scene_veyra_mechanical_intuition"];
	STORE = {
		showracials: "veyra", new_character_flag: "0", changelog_during_creation: "1", xp_spent_talent: "160", strain: "20", strain_max: "20",
		...Object.fromEntries(oldTalents.map((k) => [`veyra_${k}`, "1"])), ...Object.fromEntries(oldBoxes.map((k) => [k, "on"])),
	};
	click("sheet:opened", {});
	eq("R1 every 2.0 talent is unticked", Object.keys(VE.talents).concat(Object.keys(VE.retired_talents)).filter((k) => STORE[`veyra_${k}`] === "1"), []);
	eq("R2 the XP is refunded to the free first pick", STORE.xp_spent_talent, "-10");
	eq("R3 every old tracker tick, Mechanical Intuition's included, is cleared", oldBoxes.filter((k) => STORE[k] === "on"), []);

	const own = (...keys) => keys.forEach((k) => { STORE[`veyra_${k}`] = "1"; });
	const disown = (...keys) => keys.forEach((k) => { STORE[`veyra_${k}`] = "0"; });
	const scene = () => click("clicked:clear_scene_uses", {});
	const session = () => click("clicked:clear_session_uses", {});
	const use = (k, v = "on") => { ROLLS.length = 0; set(k, v); return String(strain()); };
	const fill = (cur = "20") => { set("strain", cur); ROLLS.length = 0; };
	DIE = 3;
	const oo = "used_session_veyra_an_overlooked_possibility", oon = `${oo}_uses`, ooScene = `${oo}_scene_uses`;
	scene(); session(); fill();
	eq("R4 An Overlooked Possibility is a counter of one that costs nothing", [use(oo), STORE[oon]], ["20", "1"]);
	eq("R5 a second use is refused, count restored", [use(oon, "2"), STORE[oon]], ["20", "1"]);
	check("R5b a step past the ceiling posts the Cannot Activate card, with no roll", ROLLS.some((r) => r.includes(`${TRANS["perk_roll_cannot_activate-u"]}`) && r.includes(TRANS["tracker_use_spent-u"]) && r.includes("{{norolled=1}}") && !r.includes("{{diceroll=")), JSON.stringify(ROLLS));
	STORE.name = "Test Veyra"; ROLLS.length = 0; scene();
	check("R5c Clear Scene posts its confirmation card", ROLLS.length === 1 && ROLLS[0].includes(TRANS["tracker_clear_scene_title-u"]) && ROLLS[0].includes(TRANS["tracker_clear_scene_note-u"]) && ROLLS[0].includes("Test Veyra") && ROLLS[0].includes("{{norolled=1}}"), JSON.stringify(ROLLS));
	ROLLS.length = 0; session();
	check("R5d Clear Session posts its own", ROLLS.length === 1 && ROLLS[0].includes(TRANS["tracker_clear_session_title-u"]) && ROLLS[0].includes(TRANS["tracker_clear_session_note-u"]), JSON.stringify(ROLLS));
	set(oo, "0"); fill(); use(oo);
	own("second_purpose", "borrowed_function", "function_before_form");
	scene();
	eq("R6 owning Function Before Form raises it to two, once a Scene", [use(oon, "2"), STORE[oon]], ["20", "2"]);
	eq("R7 and there is no third", [use(oon, "3"), STORE[oon]], ["20", "2"]);
	session(); fill(); scene();
	eq("R8 Clear Session empties the counter and the Scene count", [STORE[oo], STORE[oon], STORE[ooScene]], ["0", "0", "0"]);
	eq("R9 a first use counts toward the Scene", [use(oo), STORE[oon], STORE[ooScene]], ["20", "1", "1"]);
	eq("R10 a second use in the same Scene is refused", [use(oon, "2"), STORE[oon]], ["20", "1"]);
	check("R11 and the card says why, with no roll", ROLLS.some((r) => r.includes(TRANS["tracker_scene_cap-u"]) && r.includes("{{norolled=1}}")), JSON.stringify(ROLLS));
	set(oo, "0");
	eq("R11b ticking it again in the same Scene is refused too", [use(oo), STORE[oo], STORE[oon]], ["20", "0", "0"]);
	STORE[oon] = "1"; STORE[oo] = "on";
	scene();
	eq("R12 Clear Scene allows the next use", [STORE[ooScene], use(oon, "2"), STORE[oon]], ["0", "20", "2"]);
	disown("function_before_form"); session(); scene(); fill();
	eq("R13 without Function Before Form the ceiling is one again", [use(oo), use(oon, "2"), STORE[oon]], ["20", "20", "1"]);

	// Tier 4 upgrades spend the base box and are refused while it is ticked
	own("echo_signature", "resonant_survey", "acoustic_horizon", "the_shape_of_silence");
	const rs = "used_scene_veyra_resonant_survey", ss = "used_session_veyra_the_shape_of_silence";
	scene(); session(); fill();
	eq("R14 Resonant Survey costs 1 and ticks", [use(rs), STORE[rs]], ["19", "on"]);
	eq("R15 The Shape of Silence is refused while Resonant Survey is ticked", [use(ss), STORE[ss]], ["19", "0"]);
	scene(); fill();
	eq("R16 otherwise it costs its own 1d6 and marks Resonant Survey used", [use(ss), STORE[ss], STORE[rs]], ["17", "on", "on"]);
	disown("the_shape_of_silence");

	// Purpose Rewritten expends a use of An Overlooked Possibility
	own("function_before_form", "purpose_rewritten");
	session(); scene(); fill();
	const pr = "used_session_veyra_purpose_rewritten";
	use(oo); scene(); use(oon, "2");
	eq("R17 Purpose Rewritten is refused when no use is left to expend", [use(pr), STORE[pr], STORE[oon]], ["20", "0", "2"]);
	use(pr, "0"); session(); scene(); fill(); use(oo); // the Scene's use is taken
	eq("R17b and when the Scene's use is gone", [use(pr), STORE[oon]], ["20", "1"]);
	session(); scene(); fill();
	eq("R18 with a use left it costs 1d6 and adds one", [use(pr), STORE[oon]], ["17", "1"]);
	disown("function_before_form", "purpose_rewritten");

	// Many Voices spends Distributed Expertise and readies a free Missing Perspective that still ticks
	own("shared_vocabulary", "distributed_expertise", "the_missing_perspective", "many_voices_one_purpose");
	const de = "used_scene_veyra_distributed_expertise", mp = "used_scene_veyra_the_missing_perspective", mv = "used_session_veyra_many_voices_one_purpose", armed = "veyra_many_voices_one_purpose_armed";
	session(); scene(); fill();
	eq("R19 Many Voices costs 1d6, marks Distributed Expertise used and readies a free use", [use(mv), STORE[de], STORE[armed]], ["17", "on", "1"]);
	eq("R20 the free Missing Perspective costs 0 and ticks its box", [use(mp), STORE[mp], STORE[armed]], ["17", "on", "0"]);
	set(mp, "0"); scene(); fill(); STORE[armed] = "1"; scene();
	eq("R21 Clear Scene ends an unused free use", [STORE[armed], use(mp)], ["0", "18"]);
	DIE = 3;
}

const rows = [...html.matchAll(/<input type="checkbox" name="attr_(used_(?:scene|session)_\w+)" class="sheet-tracker-checkbox"[^>]*>\s*<span class="sheet-tracker-label" data-i18n="([^"]+)"/g)];
check("N1 the Tracker rows were found", rows.length > 100, String(rows.length));
const wrong = rows.map(([, attr, key]) => [attr, W.getTalentDisplayName(attr), TRANS[key]]).filter(([, got, want]) => got !== want);
check("N2 each card name is the row's label", !wrong.length, `${wrong.length} of ${rows.length}: ${JSON.stringify(wrong.slice(0, 6))}`);
{
	/* one writer for the character's status slots: nothing outside the status watcher and clearStatusCondition may name them (minions have their own) */
	const code = worker.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
	const a = code.indexOf('on("change:strain change:hp change:pulphp_max"');
	const b = a < 0 ? -1 : code.indexOf("\n});\n", a);
	check("W1 the status watcher was found", a >= 0 && b > a);
	/* the slot list itself (eight slots since Todo 103, 2026-12-24) is declared just above the watcher, and only the watcher may use it */
	const decl = /const STATUS_SLOT_KEYS = \[[^\]]*\];/;
	/* clearStatusCondition, declared above the watcher, is the one other writer (Todo 69, 2026-12-31): a Use that removes a condition the
	   player wrote in a slot, the Advanced StimPax's Remove Stunned. It clears only slots holding that label. */
	const clearer = /const clearStatusCondition = \(conditionKey, done\) => \{[\s\S]*?\n\};\n/;
	check("W4 the one other status writer only clears a label it is given", clearer.test(code) && /updates\[k\] = ""/.test((code.match(clearer) || [""])[0]) && !/updates\[k\] = (?!"")/.test((code.match(clearer) || [""])[0]));
	const rest = (code.slice(0, a) + code.slice(b)).replace(decl, "").replace(clearer, "");
	const outside = rest.match(/(?<![A-Za-z_])status(?:[1-8](?![0-9])|\$\{)/g) || [];
	eq("W2 nothing but the status watcher names a status slot", outside, []);
	check("W3 only the status watcher uses STATUS_SLOT_KEYS", decl.test(code) && !/STATUS_SLOT_KEYS/.test(rest));
}
{
	const tpl = (html.match(/<rolltemplate class="sheet-rolltemplate-coc-dice-roll">([\s\S]*?)<\/rolltemplate>/) || [])[1] || "";
	check("P1 the Rolled row is hidden when a card sends norolled", /\{\{\^norolled\}\}\s*<tr>\s*<td class="template_label" data-i18n="rolled">[\s\S]*?<\/tr>\s*\{\{\/norolled\}\}/.test(tpl));
	/* Roll20 inverts a plain property with {{^name}}…{{/name}}; {{#^…}} is only for helper functions, written with () */
	const bad = html.match(/\{\{(?:#|\/)\^(?![A-Za-z]+\(\))[^}]*\}\}/g) || [];
	eq("P1b no template writes a plain property in the helper-function form", bad, []);
	const refusals = worker.split("\n").filter((l) => l.includes("startRoll(") && l.includes('tr("perk_roll_cannot_activate-u")') && !l.includes("diceroll=[[${"));
	check("P2 every refusal made before a roll sends norolled", refusals.length === 4 && refusals.every((l) => l.includes("{{norolled=1}}")), `${refusals.length} found`);
}
check("Z no handler threw", !ERRORS.length, ERRORS.slice(0, 3).join(" | "));
if (fails.length) { say("FAIL"); fails.forEach((f) => say("  " + f)); process.exit(1); }
say("PASS — ancestry mechanics");
