#!/usr/bin/env node
/* test_spell_strain.js — spell casts take Strain (2026-12-13).
 *
 * Executes the whole worker under stub Roll20 globals and drives the real click handlers. startRoll evaluates the inline
 * rolls of the string the sheet actually built (dice come from a fixed face value), so the Strain that is deducted is the
 * Strain the card shows, and finishRoll records the computed Remaining Strain the card is given.
 *
 *   D  differential  buildSpellCastString equals the six pre-change roll-button strings (transcribed below) for every
 *                    scope and kind, once row attrs are written with the row prefix and the Strain term is the cost
 *   K  cost          spellStrainCost: blank and 0 are no cost; whole numbers, dice and sums are costs; the off-school
 *                    penalty is added; anything else is unreadable and is never guessed at
 *   B  buttons       six action buttons, no roll button left for them, six handlers registered once each
 *   C  casts         fixed and dice costs deduct what the card rolled, the penalty is included, no cost deducts nothing,
 *                    unreadable text deducts nothing and says so, overspend floors at 0 and applies Exhausted, a full
 *                    status list warns, Strain that is not there is paid from HP (floor 0) and the card shows it,
 *                    a free spell still casts at 0, the same holds in both scopes, and every roll started is finished
 *   T  cards         both templates print Remaining Strain from the computed value and the note, only when sent, and the
 *                    talents' own Remaining Strain row is untouched
 *   S  strings       the two new keys exist and translation.json stays alphabetical and unique
 *
 * Usage: node test_spell_strain.js ghost_of_arcadia.html [ghost_of_arcadia.css]
 */
const fs = require("fs");
const nodePath = require("path");
const say = console.log.bind(console);
console.log = () => {};
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const html = fs.readFileSync(htmlPath, "utf8");
const TRANSTEXT = fs.readFileSync(nodePath.join(nodePath.dirname(htmlPath), "translation.json"), "utf8");
const TRANS = JSON.parse(TRANSTEXT);
const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const strip = (js) => js.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const fails = [];
const check = (name, ok, detail) => { if (!ok) fails.push(`${name}${detail ? ` — ${detail}` : ""}`); };
const eq = (name, got, want) => check(name, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);

/* the six roll-button strings as they were before this change, transcribed from the pre-change sheet; the attack strings carry the
   unmodified {{rating}} field added on 2026-12-22 (Todo 44: the Fumble range uses the raw rating) */
/* The attack cards carry the Crippled card row, @{crippled_roll_general}, since Todo 184 (2027-01-01): a spell roll takes only the Head's die. */
const OLD = {
  "preset:uncontested": "&{template:coc-dice-roll} {{name=@{spellpreset_name_display_mdr} - Strain}} {{modifier=[[0 + @{dice_modifier_checkbox}]]}} {{diceroll=[[0 + @{spellpreset_strain_mdr} + @{spellpreset_strain_penalty_mdr}]]}} {{damage=[[0 + @{spellpreset_damage_mdr}]]}} {{damage2=[[0 + @{spellpreset_damage2_mdr}]]}} {{damage2label=@{spellpreset_damage2_label_mdr}}}",
  "preset:targeted": "&{template:coc-attack-1-noimpale} {{name=@{spellpreset_name_display_mdr}}} {{modifier=[[0 + @{dice_modifier_checkbox}]]}} {{success=[[{0, @{spellpreset_skill_val_mdr}+@{dice_modifier_checkbox}}kh1]]}} {{rating=[[@{spellpreset_skill_val_mdr}]]}} {{hard=[[{0, floor((@{spellpreset_skill_val_mdr}+@{dice_modifier_checkbox})/2)}kh1]]}} {{extreme=[[{0, floor((@{spellpreset_skill_val_mdr}+@{dice_modifier_checkbox})/5)}kh1]]}} {{roll1=[[1d100]]}} @{crippled_roll_general} {{bonusbtn=[Bonus/Penalty](@{bonuspenalty_link})}} {{damage=[[0 + @{spellpreset_damage_mdr}]]}} {{extremedamage=[[(@{spellpreset_damage_numdice_mdr}*@{spellpreset_damage_dicesize_mdr})+@{spellpreset_damage_bonus_mdr}]]}} {{damage2=[[0 + @{spellpreset_damage2_mdr}]]}} {{extremedamage2=[[(@{spellpreset_damage2_numdice_mdr}*@{spellpreset_damage2_dicesize_mdr})+@{spellpreset_damage2_bonus_mdr}]]}} {{damage2label=@{spellpreset_damage2_label_mdr}}} {{strain=[[0 + @{spellpreset_strain_mdr} + @{spellpreset_strain_penalty_mdr}]]}}",
  "preset:contested": "&{template:coc-attack-1-noimpale} {{name=@{spellpreset_name_display_mdr} vs. @{spellpreset_vs_mdr}}} {{modifier=[[0 + @{dice_modifier_checkbox}]]}} {{success=[[{0, @{spellpreset_skill_val_mdr}+@{dice_modifier_checkbox}}kh1]]}} {{rating=[[@{spellpreset_skill_val_mdr}]]}} {{hard=[[{0, floor((@{spellpreset_skill_val_mdr}+@{dice_modifier_checkbox})/2)}kh1]]}} {{extreme=[[{0, floor((@{spellpreset_skill_val_mdr}+@{dice_modifier_checkbox})/5)}kh1]]}} {{roll1=[[1d100]]}} @{crippled_roll_general} {{bonusbtn=[Bonus/Penalty](@{bonuspenalty_link})}} {{damage=[[0 + @{spellpreset_damage_mdr}]]}} {{extremedamage=[[(@{spellpreset_damage_numdice_mdr}*@{spellpreset_damage_dicesize_mdr})+@{spellpreset_damage_bonus_mdr}]]}} {{damage2=[[0 + @{spellpreset_damage2_mdr}]]}} {{extremedamage2=[[(@{spellpreset_damage2_numdice_mdr}*@{spellpreset_damage2_dicesize_mdr})+@{spellpreset_damage2_bonus_mdr}]]}} {{damage2label=@{spellpreset_damage2_label_mdr}}} {{strain=[[0 + @{spellpreset_strain_mdr} + @{spellpreset_strain_penalty_mdr}]]}}",
  "manual:uncontested": "&{template:coc-dice-roll} {{name=@{spell_name_mdr} - Strain}} {{modifier=[[0 + @{dice_modifier_checkbox}]]}} {{diceroll=[[0 + @{spell_strain_mdr} + @{strain_penalty}]]}} {{damage=[[0 + @{spell_damage_mdr}]]}} {{damage2=[[0 + @{spell_damage2_mdr}]]}} {{damage2label=^{spell_damage2-u}}}",
  "manual:targeted": "&{template:coc-attack-1-noimpale} {{name=@{spell_name_mdr}}} {{modifier=[[0 + @{dice_modifier_checkbox}]]}} {{success=[[{0, @{spell_skill_mdr}+@{dice_modifier_checkbox}}kh1]]}} {{rating=[[@{spell_skill_mdr}]]}} {{hard=[[{0, floor((@{spell_skill_mdr}+@{dice_modifier_checkbox})/2)}kh1]]}} {{extreme=[[{0, floor((@{spell_skill_mdr}+@{dice_modifier_checkbox})/5)}kh1]]}} {{roll1=[[1d100]]}} @{crippled_roll_general} {{bonusbtn=[Bonus/Penalty](@{bonuspenalty_link})}} {{damage=[[0 + @{spell_damage_mdr}]]}} {{extremedamage=[[(@{damage_numdice}*@{damage_dicesize})+@{damage_bonus}]]}} {{damage2=[[0 + @{spell_damage2_mdr}]]}} {{extremedamage2=[[(@{damage2_numdice}*@{damage2_dicesize})+@{damage2_bonus}]]}} {{damage2label=^{spell_damage2-u}}} {{strain=[[0 + @{spell_strain_mdr} + @{strain_penalty}]]}}",
  "manual:contested": "&{template:coc-attack-1-noimpale} {{name=@{spell_name_mdr} vs. @{spell_contested_mdr}}} {{modifier=[[0 + @{dice_modifier_checkbox}]]}} {{success=[[{0, @{spell_skill_mdr}+@{dice_modifier_checkbox}}kh1]]}} {{rating=[[@{spell_skill_mdr}]]}} {{hard=[[{0, floor((@{spell_skill_mdr}+@{dice_modifier_checkbox})/2)}kh1]]}} {{extreme=[[{0, floor((@{spell_skill_mdr}+@{dice_modifier_checkbox})/5)}kh1]]}} {{roll1=[[1d100]]}} @{crippled_roll_general} {{bonusbtn=[Bonus/Penalty](@{bonuspenalty_link})}} {{damage=[[0 + @{spell_damage_mdr}]]}} {{extremedamage=[[(@{damage_numdice}*@{damage_dicesize})+@{damage_bonus}]]}} {{damage2=[[0 + @{spell_damage2_mdr}]]}} {{extremedamage2=[[(@{damage2_numdice}*@{damage2_dicesize})+@{damage2_bonus}]]}} {{damage2label=^{spell_damage2-u}}} {{strain=[[0 + @{spell_strain_mdr} + @{strain_penalty}]]}}"
};

/* ── stubs ────────────────────────────────────────────────────────────── */
let STORE = {}, WRITES = [], CAPTURE = null, FACE = 3;
let STARTED = [], FINISHED = [];
const HANDLERS = [];
const on = (ev, fn) => { if (CAPTURE) CAPTURE.push({ events: String(ev).split(/\s+/), fn }); };
const getAttrs = (keys, cb) => { const out = {}; keys.forEach((k) => { out[k] = STORE[k] !== undefined ? STORE[k] : ""; }); cb(out); };
const fire = (token, info) => HANDLERS.filter((h) => h.events.includes(token)).forEach((h) => h.fn(info));
const setAttrs = (obj, opt, cb) => {
  const options = typeof opt === "function" ? {} : (opt || {});
  const done = typeof opt === "function" ? opt : cb;
  /* as in Roll20, a write that changes a value fires its change event; statuses are placed by that watcher alone */
  const changed = Object.keys(obj).filter((k) => STORE[k] !== String(obj[k]));
  Object.keys(obj).forEach((k) => { WRITES.push(k); STORE[k] = String(obj[k]); });
  if (!options.silent) changed.forEach((k) => fire(`change:${k}`, { sourceAttribute: k }));
  if (typeof done === "function") done();
};
const evalInline = (expr) => {
  let e = expr.replace(/@\{([^}]*)\}/g, (m, a) => (STORE[a] !== undefined && STORE[a] !== "" ? `(${STORE[a]})` : "0"));
  e = e.replace(/(\d+)d(\d+)/gi, (m, n) => String(Number(n) * FACE));
  if (!/^[0-9+\-*/(). ]*$/.test(e)) return 0;
  try { return Function(`return (${e || 0})`)(); } catch (x) { return 0; }
};
let ROLLID = 0;
const startRoll = (str, cb) => {
  const rollId = `r${++ROLLID}`;
  STARTED.push({ rollId, str });
  const results = {};
  for (const m of str.matchAll(/\{\{([a-z0-9_]+)=\[\[([\s\S]*?)\]\]\}\}/g)) {
    if (/^(diceroll|strain|damage|damage2|spellstrain_max)$/.test(m[1])) results[m[1]] = { result: evalInline(m[2]) };
    else results[m[1]] = { result: 0 };
  }
  if (typeof cb === "function") cb({ rollId, results });
  return rollId;
};
const finishRoll = (rollId, computed) => { FINISHED.push({ rollId, computed: computed || null, str: (STARTED.find((s) => s.rollId === rollId) || {}).str }); };
const getSectionIDs = (sec, cb) => cb([]);
Object.assign(globalThis, { on, getAttrs, setAttrs, getSectionIDs, removeRepeatingRow() {}, generateRowID: () => "-gen", getTranslationByKey: (k) => TRANS[k], startRoll, finishRoll });

let W;
try {
  CAPTURE = HANDLERS;
  W = new Function(worker + `
return { SPELL_CAST_SCOPES, SPELL_CAST_KINDS, spellStrainCost, buildSpellCastString, castSpell, getConditionLabel };`)();
} catch (e) { say(`FAIL — worker threw at load: ${e.message}`); process.exit(1); }
CAPTURE = null;
say("module loaded and evaluated without error");

const SCOPES = ["manual", "preset"], KINDS = ["uncontested", "targeted", "contested"];
const sec = (s) => W.SPELL_CAST_SCOPES[s].section;
const evName = (s, k) => `clicked:${sec(s)}:${W.SPELL_CAST_SCOPES[s].button}${k}`;
const rowId = "-r1";
const P = (s) => `${sec(s)}_${rowId}_`;
const click = (s, k) => fire(evName(s, k), { sourceAttribute: `${P(s)}${W.SPELL_CAST_SCOPES[s].button}${k}` });
const seed = (s, over) => {
  const sc = W.SPELL_CAST_SCOPES[s], p = P(s);
  STORE = Object.assign({ name: "Kira", strain: "10", strain_max: "10", [p + sc.name]: "Test Spell", [p + sc.strain]: "2", [p + sc.penalty]: "0", [p + sc.skill]: "50", [p + sc.damage]: "1d6" }, over || {});
  WRITES = []; STARTED = []; FINISHED = [];
};
const cardStrain = (s, k) => (STARTED[0] ? STARTED[0].str : "");

/* ── D. differential ──────────────────────────────────────────────────── */
{
  const unprefixed = new Set(["dice_modifier_checkbox", "bonuspenalty_link", "crippled_roll_general"]);
  SCOPES.forEach((s) => KINDS.forEach((k) => {
    const p = P(s);
    const old = OLD[`${s}:${k}`];
    const norm = (expr) => old.replace(/@\{([a-z0-9_]+)\}/g, (m, a) => (unprefixed.has(a) ? m : `@{${p}${a}}`))
      .replace(/\[\[0 \+ @\{[^}]*strain_mdr\} \+ @\{[^}]*strain_penalty[^}]*\}\]\]/, `[[${expr}]]`);
    const none = { valid: true, hasCost: false, rollExpr: "0" };
    /* The preset scope also carries the per-spell roll note (2026-12-13, test_spell_roll_note.js): one field, after the damage fields and before the Strain-left ones. */
    const noteStr = s === "preset" ? ` {{spellnote=@{${p}spellpreset_roll_note_mdr}}} {{spellnotelabel=@{${p}spellpreset_roll_note_label_mdr}}}` : "";
    eq(`D1 ${s}:${k} with no cost is the old string with the row prefix`, W.buildSpellCastString(s, k, p, none, { max: 10 }), norm("0") + noteStr);
    const cost = W.spellStrainCost("1d4", "1");
    eq(`D2 ${s}:${k} with a cost adds only the two Remaining Strain fields`, W.buildSpellCastString(s, k, p, cost, { max: 10 }), `${norm("0 + 1d4 + 1")}${noteStr} {{spellstrain_left=[[0]]}} {{spellstrain_max=[[10]]}}`);
    check(`D3 ${s}:${k} carries no text typed into the row`, !/Test Spell/.test(W.buildSpellCastString(s, k, p, cost, { max: 10 })));
  }));
}

/* ── K. cost ──────────────────────────────────────────────────────────── */
{
  const row = (e, p) => { const c = W.spellStrainCost(e, p); return [c.valid, c.hasCost, c.rollExpr]; };
  eq("K1 blank is no cost", row("", "0"), [true, false, "0"]);
  eq("K1 0 is no cost", row("0", "0"), [true, false, "0"]);
  eq("K1 a missing value is no cost", row(undefined, undefined), [true, false, "0"]);
  eq("K2 a whole number", row("2", "0"), [true, true, "0 + 2"]);
  eq("K2 dice", row("1d4", "0"), [true, true, "0 + 1d4"]);
  eq("K2 a sum of dice and numbers, spaces dropped", row("2d6 + 1d4 + 1", "0"), [true, true, "0 + 2d6+1d4+1"]);
  eq("K2 upper-case D", row("1D6", "0"), [true, true, "0 + 1D6"]);
  eq("K3 the off-school penalty is added", row("2", "1"), [true, true, "0 + 2 + 1"]);
  eq("K3 a penalty on a free spell is a cost", row("", "1"), [true, true, "0 + 0 + 1"]);
  eq("K3 a negative or garbage penalty is ignored", [row("2", "-3")[2], row("2", "x")[2]], ["0 + 2", "0 + 2"]);
  ["see notes", "1d", "d6", "2d6+", "1d4-1", "2 or 3", "1d4;", "{{x}}"].forEach((t) => eq(`K4 "${t}" is unreadable, not a cost`, row(t, "0"), [false, false, "0"]));
}

/* ── A. attrs: every attr a cast reads is declared once in its own row, so the table cannot name an attr the row lacks ── */
{
  const fieldset = (cls) => { const a = html.indexOf(`<fieldset class="${cls}">`); const b = html.indexOf("</fieldset>", a); return a < 0 ? "" : html.slice(a, b); };
  SCOPES.forEach((s) => {
    const sc = W.SPELL_CAST_SCOPES[s], block = fieldset(sc.section);
    check(`A0 the ${s} row was found`, block.length > 1000);
    ["name", "contested", "skill", "damage", "numdice", "dicesize", "bonus", "damage2", "numdice2", "dicesize2", "bonus2", "strain", "penalty"].forEach((f) =>
      eq(`A1 ${s}.${f} (${sc[f]}) is declared in the row (manual spell_damage_mdr has a pre-existing hidden twin of its visible input, so at least once)`, (block.match(new RegExp(`name="attr_${sc[f]}"`, "g")) || []).length >= 1, true));
  });
}

/* ── B. buttons ───────────────────────────────────────────────────────── */
{
  SCOPES.forEach((s) => KINDS.forEach((k) => {
    const name = `act_${W.SPELL_CAST_SCOPES[s].button}${k}`;
    const m = html.match(new RegExp(`<button type="([a-z]+)" name="${name}" class="(sheet-roll-[a-z]+)"[^>]*></button>`, "g"));
    eq(`B1 ${name} is declared once`, (m || []).length, 1);
    check(`B1 ${name} is an action button with no value string`, !!m && /type="action"/.test(m[0]) && !/value=/.test(m[0]), m && m[0]);
    check(`B1 ${name} keeps the class that shows it by spell type`, !!m && m[0].includes(`sheet-roll-${k}`));
    check(`B2 ${name} has no underscore after act_ (Roll20 wiki, Button: Action Button)`, !/_/.test(name.replace(/^act_/, "")), name);
    check(`B2 the event ${evName(s, k)} has no underscore in the button part`, !/_/.test(evName(s, k).split(":").pop()));
    eq(`B2 one handler on ${evName(s, k)}`, HANDLERS.filter((h) => h.events.includes(evName(s, k))).length, 1);
  }));
  ["roll_spellpreset_uncontested", "roll_spellpreset_targeted", "roll_spellpreset_contested", "roll_strain", "roll_spell_mdr_attack_targeted", "roll_spell_mdr_attack_contested"]
    .forEach((n) => eq(`B3 the old roll button ${n} is gone`, (html.match(new RegExp(`name="${n}"`, "g")) || []).length, 0));
  const code = strip(worker);
  eq("B4 the registrar is called once and has a single on() site", [(code.match(/registerSpellCastWatchers\(\);/g) || []).length, (code.match(/on\(`clicked:\$\{sc\.section\}:/g) || []).length], [1, 1]);
}

/* ── P. no positioned container around the cast buttons (Roll20 wiki: such a button is not recognised) ── */
{
  const cssPath = nodePath.join(nodePath.dirname(htmlPath), "ghost_of_arcadia.css");
  if (fs.existsSync(cssPath)) {
    const css = fs.readFileSync(cssPath, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    const rule = css.match(/\.sheet-spellblock-row\.sheet-val-roll-wrapper\s*\{([^}]*)\}/);
    check("P1 the Val wrapper rule exists", !!rule);
    check("P1 and sets no position", !!rule && !/position\s*:/.test(rule[1]), rule && rule[1]);
    const show = css.match(/sheet-roll-contested\s*\{\s*display:\s*block[^}]*\}/);
    check("P2 the shown cast button overlays with a margin and sets no position", !!show && !/position\s*:/.test(show[0]) && /margin:\s*calc\(-1/.test(show[0]), show && show[0]);
  }
}

/* ── C. casts ─────────────────────────────────────────────────────────── */
const finishedOnce = (name) => eq(`${name}: every roll started is finished, once`, [STARTED.length, FINISHED.length, new Set(FINISHED.map((f) => f.rollId)).size], [STARTED.length, STARTED.length, STARTED.length]);
SCOPES.forEach((s) => {
  const sc = W.SPELL_CAST_SCOPES[s], p = P(s);
  const label = (t) => `C ${s} ${t}`;
  KINDS.forEach((k) => {
    seed(s);
    click(s, k);
    eq(label(`${k}: a fixed cost of 2 takes 2 from 10`), STORE.strain, "8");
    eq(label(`${k}: the card is given the new total as a computed value`), FINISHED[0] && FINISHED[0].computed, { spellstrain_left: 8 });
    check(label(`${k}: the card string asks for Remaining Strain out of 10`), /\{\{spellstrain_left=\[\[0\]\]\}\} \{\{spellstrain_max=\[\[10\]\]\}\}/.test(cardStrain()));
    finishedOnce(label(k));
  });
  seed(s, { [p + sc.strain]: "1d4" }); click(s, "targeted");
  eq(label("a dice cost deducts what the card rolled (one die at 3)"), [STORE.strain, FINISHED[0]?.computed?.spellstrain_left], ["7", 7]);
  seed(s, { [p + sc.strain]: "2d6+1" }); click(s, "uncontested");
  eq(label("a sum deducts every term (two dice at 3, plus 1)"), STORE.strain, String(10 - 7));
  seed(s, { [p + sc.penalty]: "1" }); click(s, "contested");
  eq(label("the off-school penalty is deducted with the cost (2 + 1)"), STORE.strain, "7");
  check(label("and is in the rolled expression"), /\{\{strain=\[\[0 \+ 2 \+ 1\]\]\}\}/.test(cardStrain()));
  /* no cost */
  [["", "0"], ["0", "0"]].forEach(([c, pen]) => {
    seed(s, { [p + sc.strain]: c, [p + sc.penalty]: pen }); click(s, "targeted");
    eq(label(`no cost (${JSON.stringify(c)}): nothing is written`), WRITES.length, 0);
    check(label(`no cost (${JSON.stringify(c)}): the card carries no Remaining Strain fields and no note`), !/spellstrain|strainnote/.test(cardStrain()));
    eq(label(`no cost (${JSON.stringify(c)}): finished with no computed values`), FINISHED[0] && FINISHED[0].computed, null);
  });
  seed(s, { strain: "0", [p + sc.strain]: "" }); click(s, "uncontested");
  check(label("a free spell still casts at 0 Strain"), STARTED.length === 1 && /diceroll=\[\[0\]\]/.test(cardStrain()) && !/cannot/i.test(cardStrain()) && STORE.strain === "0");
  /* unreadable */
  seed(s, { [p + sc.strain]: "see notes" }); click(s, "targeted");
  check(label("unreadable text: nothing is deducted and the card says so"), STORE.strain === "10" && WRITES.length === 0 && cardStrain().includes(`{{strainnote=${TRANS["spell_strain_unreadable-u"]}}}`) && !/spellstrain_left/.test(cardStrain()));
  finishedOnce(label("unreadable"));
  /* overspend and exhaustion */
  seed(s, { strain: "1", [p + sc.strain]: "3" }); click(s, "targeted");
  eq(label("a cost above what is left floors at 0"), [STORE.strain, FINISHED[0]?.computed?.spellstrain_left], ["0", 0]);
  eq(label("and applies Exhausted in the first empty status slot"), STORE.status1, W.getConditionLabel("exhausted"));
  seed(s, { strain: "2", [p + sc.strain]: "2" }); click(s, "uncontested");
  eq(label("a cost equal to what is left reaches 0 and applies Exhausted"), [STORE.strain, STORE.status1], ["0", W.getConditionLabel("exhausted")]);
  seed(s, { strain: "2", [p + sc.strain]: "1", status1: "A", status2: "B" }); click(s, "uncontested");
  eq(label("a cast that leaves Strain above 0 is Tired at most, not Exhausted"), [STORE.strain, STORE.status3], ["1", W.getConditionLabel("tired")]);
  seed(s, { strain: "1", [p + sc.strain]: "1", status1: "A", status2: "B", status3: "C", status4: "D", status5: "E", status6: "F", status7: "G" }); click(s, "targeted");
  eq(label("Exhausted goes in the one empty slot, the eighth"), STORE.status8, W.getConditionLabel("exhausted"));
  seed(s, { strain: "1", [p + sc.strain]: "1", status1: "A", status2: "B", status3: "C", status4: "D", status5: "E", status6: "F", status7: "G", status8: "H" }); click(s, "targeted");
  const warned = STARTED.filter((r) => r.str.includes(TRANS["perk_roll_status_full-u"]));
  eq(label("with all eight status slots full the player is warned for Exhausted and for Tired"), [STARTED.length, warned.length, STORE.strain], [3, 2, "0"]);
  finishedOnce(label("status full"));
  seed(s, { name: "Bad }} [[name", strain: "1", [p + sc.strain]: "1", status1: "A", status2: "B", status3: "C", status4: "D", status5: "E", status6: "F", status7: "G", status8: "H" }); click(s, "targeted");
  check(label("and a name with braces cannot break a warning card"), STARTED.length === 3 && STARTED.every((r) => !/Bad \}\}/.test(r.str) && !/\[\[name/.test(r.str)));
  /* Strain that is not there comes out of HP */
  seed(s, { strain: "0", hp: "10", [p + sc.strain]: "2" }); click(s, "contested");
  eq(label("a cast at 0 Strain is paid from HP"), [STORE.strain, STORE.hp], ["0", "8"]);
  eq(label("and the card is given both figures"), FINISHED[0]?.computed, { spellstrain_left: 0, spellhp: 2 });
  check(label("and asks for the From HP row"), /\{\{spellhp=\[\[0\]\]\}\}/.test(cardStrain()) && !/cannot/i.test(cardStrain()));
  finishedOnce(label("from HP"));
  seed(s, { strain: "1", hp: "10", [p + sc.strain]: "3" }); click(s, "targeted");
  eq(label("only the part Strain cannot cover comes from HP"), [STORE.strain, STORE.hp, FINISHED[0]?.computed?.spellhp], ["0", "8", 2]);
  seed(s, { strain: "0", hp: "1", [p + sc.strain]: "4" }); click(s, "uncontested");
  eq(label("HP stops at 0 and the card shows what HP lost"), [STORE.hp, FINISHED[0]?.computed?.spellhp], ["0", 1]);
  seed(s, { strain: "0", hp: "10", [p + sc.strain]: "", [p + sc.penalty]: "1" }); click(s, "targeted");
  eq(label("the off-school penalty alone is paid from HP too"), STORE.hp, "9");
  seed(s, { strain: "5", hp: "10", [p + sc.strain]: "2" }); click(s, "targeted");
  check(label("with enough Strain HP is left alone and there is no From HP row"), STORE.hp === "10" && !WRITES.includes("hp") && !/spellhp/.test(cardStrain()));
  /* malformed source */
  seed(s); let threw = null;
  try { fire(evName(s, "targeted"), { sourceAttribute: "not_a_row_attr" }); } catch (e) { threw = e.message; }
  eq(label("a malformed source attr neither throws nor rolls"), [threw, STARTED.length, WRITES.length], [null, 0, 0]);
});

/* ── T. cards ─────────────────────────────────────────────────────────── */
{
  const tpl = (cls) => (html.match(new RegExp(`<rolltemplate class="sheet-rolltemplate-${cls}">([\\s\\S]*?)</rolltemplate>`)) || [])[1] || "";
  const dice = tpl("coc-dice-roll"), atk = tpl("coc-attack-1-noimpale");
  const rows = /\{\{#spellstrain_left\}\}[\s\S]*?\{\{computed::spellstrain_left\}\} \/ \{\{spellstrain_max\}\}[\s\S]*?\{\{\/spellstrain_left\}\}[\s\S]*?\{\{#strainnote\}\}[\s\S]*?\{\{strainnote\}\}[\s\S]*?\{\{\/strainnote\}\}/;
  check("T1 the Strain card prints Remaining Strain (computed) and the note, each behind its own test", rows.test(dice));
  check("T1 the attack card does too", rows.test(atk));
  check("T2 the attack card prints them after the Strain row and before Bonus/Penalty", atk.indexOf("{{/^rollTotal() strain 0}}") < atk.indexOf("{{#spellstrain_left}}") && atk.indexOf("{{/strainnote}}") < atk.indexOf("{{#bonusbtn}}"));
  check("T2 the Strain card prints them after the talents' row and before the result row", dice.indexOf("{{/remaining_strain}}") < dice.indexOf("{{#spellstrain_left}}") && dice.indexOf("{{/strainnote}}") < dice.indexOf("{{#result}}"));
  [dice, atk].forEach((t, i) => check(`T5 card ${i} prints From HP (computed) under Remaining Strain`, /\{\{\/spellstrain_left\}\}\s*\{\{#spellhp\}\}[\s\S]*?data-i18n="strain_from_hp-u"[\s\S]*?\{\{computed::spellhp\}\}[\s\S]*?\{\{\/spellhp\}\}/.test(t)));
  check("T3 the talents' own Remaining Strain row shows their figure, or the recovered one", /\{\{#remaining_strain\}\}\s*<tr>\s*<td class="template_label">Remaining Strain:<\/td>\s*<td class="template_value">\{\{#strain_recovered\}\}\{\{computed::strain_recovered\}\}\{\{\/strain_recovered\}\}\{\{\^strain_recovered\}\}\{\{remaining_strain\}\}\{\{\/strain_recovered\}\} \/ \{\{remaining_strain_max\}\}<\/td>\s*<\/tr>\s*\{\{\/remaining_strain\}\}/.test(dice));
  check("T4 the cast label comes from a translation key", /data-i18n="remaining_strain-u">Remaining Strain:/.test(dice) && /data-i18n="remaining_strain-u">Remaining Strain:/.test(atk));
}

/* ── S. strings ───────────────────────────────────────────────────────── */
{
  ["remaining_strain-u", "spell_strain_unreadable-u"].forEach((k) => check(`S1 ${k} exists and is not empty`, typeof TRANS[k] === "string" && TRANS[k].length > 0));
  const keys = [...TRANSTEXT.matchAll(/^\t"([^"]+)":/gm)].map((m) => m[1]);
  let bad = null;
  for (let i = 1; i < keys.length && !bad; i++) if (!(keys[i - 1] < keys[i])) bad = `${keys[i - 1]} / ${keys[i]}`;
  check("S2 translation.json is strictly alphabetical with no duplicate key", !bad && keys.length > 1000, bad);
}

if (fails.length) { say(`FAIL (${fails.length})\n  ` + fails.join("\n  ")); process.exit(1); }
say("PASS — a cast deducts the Strain its card rolled, pays what Strain cannot cover from HP, and a spell with no cost casts as before, in both scopes.");
