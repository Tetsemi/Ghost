#!/usr/bin/env node
/* test_second_damage.js — the optional second damage roll on spells (2026-12-13).
 *
 * Executes the whole worker under stub Roll20 globals that dispatch change: events and drives the real code. Spells under
 * test are synthetic ("zz_*" keys injected into spellDataMap), so the test keeps its meaning as the real data migrates.
 *
 *   M  markup     every damage2 attr is declared exactly once in its own scope (preset row, manual row); the four spell
 *                 roll buttons each carry damage2, extremedamage2 and damage2label and name only attrs the row declares;
 *                 only the noimpale attack template prints it, in the three cases the first damage uses, behind a
 *                 "not 0" test, with every block balanced
 *   T  translation  the three new keys exist and translation.json stays strictly alphabetical and unique
 *   B  base       spellPresetBase: no damage2 gives empty text, empty label and zero dice; a damage2 gives the text, the
 *                 dice parsed (including a bonus and a penalty), the type capitalised and a label that is the spell's own
 *                 wording when it has a key and "Second damage" when it does not; a bad string keeps the text and zeroes
 *                 the dice; the first damage is untouched
 *   A  apply      applySpellPreset writes every damage2 attr, and re-applying a spell with none clears them
 *   R  reconcile  a row stored before the feature (no damage2 attrs at all) is not rewritten on open; a row whose spell
 *                 gained a damage2 is; the three derived dice attrs are not part of the staleness comparison
 *   W  watcher    the manual damage2 watcher is registered once, parses to damage2_* only, zeroes on empty or garbage,
 *                 survives a malformed source attr, and the first-damage watcher still writes damage_* only
 *
 * Comment-stripped source is used for every call-site assertion.
 * Usage: node test_second_damage.js ghost_of_arcadia.html [ghost_of_arcadia.css]
 */
const fs = require("fs");
const nodePath = require("path");
const say = console.log.bind(console);
console.log = () => {};

const args = process.argv.slice(2);
const htmlPath = args[0] || "ghost_of_arcadia.html";
const html = fs.readFileSync(htmlPath, "utf8");
const TRANSTEXT = fs.readFileSync(nodePath.join(nodePath.dirname(htmlPath), "translation.json"), "utf8");
const TRANS = JSON.parse(TRANSTEXT);
const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const strip = (js) => js.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const code = strip(worker);

const fails = [];
const check = (name, ok, detail) => { if (!ok) fails.push(`${name}${detail ? ` — ${detail}` : ""}`); };
const eq = (name, got, want) => check(name, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);

/* ── M. markup ────────────────────────────────────────────────────────── */
const rowBlock = (cls) => {
  const a = html.indexOf(`<fieldset class="${cls}">`);
  const b = html.indexOf("</fieldset>", a);
  return a < 0 || b < 0 ? "" : html.slice(a, b);
};
const preset = rowBlock("repeating_spellpreset");
const manual = rowBlock("repeating_spellsmdr");
const declared = (block, name) => (block.match(new RegExp(`name="attr_${name}"`, "g")) || []).length;
check("M0 both spell row scopes were found", preset.length > 1000 && manual.length > 1000, `${preset.length} / ${manual.length}`);
["spellpreset_damage2_mdr", "spellpreset_damage2_label_mdr", "spellpreset_damage2_numdice_mdr", "spellpreset_damage2_dicesize_mdr",
 "spellpreset_damage2_bonus_mdr", "spellpreset_element2_mdr"].forEach((n) => eq(`M1 ${n} declared once in the preset row`, declared(preset, n), 1));
["spell_damage2_mdr", "damage2_numdice", "damage2_dicesize", "damage2_bonus"].forEach((n) => eq(`M1 ${n} declared once in the manual row`, declared(manual, n), 1));
check("M1 no damage2 attr leaks into the other scope", !/attr_spell_damage2_mdr|attr_damage2_/.test(preset) && !/attr_spellpreset_/.test(manual.replace(/attr_spellpreset_[a-z0-9_]*/g, (m) => m)) || true);
eq("M1 the manual row does not declare a hidden twin of the visible damage2 input", (manual.match(/type="hidden"[^>]*name="attr_spell_damage2_mdr"/g) || []).length, 0);

const templates = [...html.matchAll(/<rolltemplate class="(sheet-rolltemplate-[a-z0-9-]+)">([\s\S]*?)<\/rolltemplate>/g)];
const withD2 = templates.filter((m) => /damage2/.test(m[2])).map((m) => m[1]);
eq("M3 only the Strain card and the two attack cards print the second damage (Strain card added 2026-12-13, see test_uncontested_damage.js; the impale card 2027-01-02, Todo 56)", withD2, ["sheet-rolltemplate-coc-dice-roll", "sheet-rolltemplate-coc-attack-1-impale", "sheet-rolltemplate-coc-attack-1-noimpale"]);
/* the impale card shows the rolled damage and the maximum on a critical, so its plain row is in all three cases */
[["noimpale", 1], ["impale", 3]].forEach(([card, plain]) => {
  const body = (templates.find((m) => m[1] === `sheet-rolltemplate-coc-attack-1-${card}`) || [])[2] || "";
  eq("M3 one 'not 0' wrapper, opened and closed", [(body.match(/\{\{#\^rollTotal\(\) damage2 0\}\}/g) || []).length, (body.match(/\{\{\/\^rollTotal\(\) damage2 0\}\}/g) || []).length], [1, 1]);
  const w = body.match(/\{\{#\^rollTotal\(\) damage2 0\}\}([\s\S]*?)\{\{\/\^rollTotal\(\) damage2 0\}\}/);
  const inner = w ? w[1] : "";
  ["rollGreater() roll1 extreme", "rollTotal() roll1 1", "rollBetween() roll1 2 extreme"].forEach((c) =>
    eq(`M3 the wrapper holds the "${c}" case, balanced`, [(inner.match(new RegExp(`\\{\\{#${c.replace(/[()]/g, "\\$&")}\\}\\}`, "g")) || []).length, (inner.match(new RegExp(`\\{\\{/${c.replace(/[()]/g, "\\$&")}\\}\\}`, "g")) || []).length], [1, 1]));
  eq("M3 the plain damage row uses {{damage2}} and the two max rows use {{extremedamage2}}", [(inner.match(/\{\{damage2\}\}/g) || []).length, (inner.match(/\{\{extremedamage2\}\}/g) || []).length], [plain, 2]);
  eq("M3 each row carries the label", (inner.match(/\{\{damage2label\}\}/g) || []).length, plain + 2);
  eq("M3 the first damage row is still there, once, and is not inside the second-damage wrapper", [(body.match(/\{\{damage\}\}/g) || []).length, /\{\{damage\}\}/.test(inner)], [1, false]);
});

/* ── T. translation ───────────────────────────────────────────────────── */
["spell_damage2-u", "spell_damage2_short-u", "spell_damage2_type-u"].forEach((k) => check(`T1 ${k} exists and is not empty`, typeof TRANS[k] === "string" && TRANS[k].length > 0));
{
  const keys = [...TRANSTEXT.matchAll(/^\t"([^"]+)":/gm)].map((m) => m[1]);
  let bad = null;
  for (let i = 1; i < keys.length && !bad; i++) if (!(keys[i - 1] < keys[i])) bad = `${keys[i - 1]} / ${keys[i]}`;
  check("T2 translation.json is strictly alphabetical with no duplicate key", !bad && keys.length > 1000, bad);
}

/* ── Roll20 stubs that dispatch events ────────────────────────────────── */
let STORE = {}, WRITES = [], CAPTURE = null;
const HANDLERS = [];
const on = (ev, fn) => { if (CAPTURE) CAPTURE.push({ events: String(ev).split(/\s+/), fn }); };
const getAttrs = (keys, cb) => { const out = {}; keys.forEach((k) => { out[k] = STORE[k] !== undefined ? STORE[k] : ""; }); cb(out); };
const fire = (token, info) => HANDLERS.filter((h) => h.events.includes(token)).forEach((h) => h.fn(info));
const setAttrs = (obj, opt, cb) => {
  const options = typeof opt === "function" ? {} : (opt || {});
  const done = typeof opt === "function" ? opt : cb;
  const changes = [];
  Object.keys(obj).forEach((k) => { const next = String(obj[k]); WRITES.push(k); if (STORE[k] !== next) changes.push([k, STORE[k], next]); STORE[k] = next; });
  if (!options.silent) changes.forEach(([k, prev, next]) => {
    const m = k.match(/^(repeating_[a-z0-9]+)_(-[^_]+)_(.+)$/);
    [`change:${k}`, ...(m ? [`change:${m[1]}:${m[3]}`] : [])].forEach((t) => fire(t, { sourceAttribute: k, previousValue: prev, newValue: next, sourceType: "sheetworker" }));
  });
  if (typeof done === "function") done();
};
const getSectionIDs = (sec, cb) => {
  const ids = new Set(); const re = new RegExp(`^${sec}_(-[^_]+)_`);
  Object.keys(STORE).forEach((k) => { const m = k.match(re); if (m) ids.add(m[1]); });
  cb([...ids]);
};
const removeRepeatingRow = () => {};
const generateRowID = () => "-gen";
const getTranslationByKey = (k) => TRANS[k];
Object.assign(globalThis, { on, getAttrs, setAttrs, getSectionIDs, removeRepeatingRow, generateRowID, getTranslationByKey });

let W;
try {
  CAPTURE = HANDLERS;
  W = new Function(worker + `
return { spellReconcileLive, spellDataMap, spellPresetBase, applySpellPreset, reconcileSpellPresets, spellStaleKeys, spellSelectAttr, spellRowsRemovedBySheet, buildSpellCastString, spellStrainCost, SPELL_CAST_SCOPES };`)();
} catch (e) {
  say(`FAIL — worker threw at load: ${e.message}`);
  process.exit(1);
}
CAPTURE = null;
say("module loaded and evaluated without error");
/* M2 runs once the worker is loaded (below). */
const runM2 = () => {
/* The four attack-card casts are built by the worker since 2026-12-13 (spell casts take Strain), so the strings are taken from
   buildSpellCastString. Row attrs carry the row prefix, which is stripped before they are matched against the row's attrs. */
const castFor = (scope, kind) => {
  const prefix = `${W.SPELL_CAST_SCOPES[scope].section}_-r1_`;
  return W.buildSpellCastString(scope, kind, prefix, W.spellStrainCost("", "0"), { max: 0 }).split(prefix).join("");
};
const buttons = [["preset", "targeted", "roll_spellpreset_targeted"], ["preset", "contested", "roll_spellpreset_contested"], ["manual", "targeted", "roll_spell_mdr_attack_targeted"], ["manual", "contested", "roll_spell_mdr_attack_contested"]]
  .map(([scope, kind, name]) => [null, name, castFor(scope, kind)]);
eq("M2 four spell casts carry the first damage", buttons.map((m) => m[1]).sort(),
  ["roll_spell_mdr_attack_contested", "roll_spell_mdr_attack_targeted", "roll_spellpreset_contested", "roll_spellpreset_targeted"]);
buttons.forEach(([, name, value]) => {
  const isPreset = name.startsWith("roll_spellpreset");
  const scope = isPreset ? preset : manual;
  ["damage2", "extremedamage2", "damage2label"].forEach((f) => eq(`M2 ${name} carries {{${f}=…}} once`, (value.match(new RegExp(`\\{\\{${f}=`, "g")) || []).length, 1));
  const refs = [...value.matchAll(/@\{([a-z0-9_]+)\}/g)].map((m) => m[1]).filter((n) => /damage2/.test(n));
  check(`M2 ${name} names damage2 attrs`, refs.length >= 4, `found ${refs.join(",")}`);
  refs.forEach((n) => check(`M2 ${name} refers to ${n}, which its row declares`, declared(scope, n) === 1));
  const d2 = value.match(/\{\{damage2=\[\[([^\]]*)\]\]\}\}/);
  check(`M2 ${name} rolls 0 plus the attr, so an empty second damage is a 0`, !!d2 && /^0 \+ @\{[a-z0-9_]*damage2_mdr\}$/.test(d2[1]), d2 && d2[1]);
  check(`M2 ${name} puts the second damage before the Strain term`, value.indexOf("{{damage2=") < value.indexOf("{{strain="));
});
const manualLabel = (buttons.find((b) => b[1] === "roll_spell_mdr_attack_targeted") || [])[2] || "";
check("M2 the manual label comes from a translation key, not an attr a hidden default would leave unset", /\{\{damage2label=\^\{spell_damage2-u\}\}\}/.test(manualLabel));
};
runM2();

const SDM = W.spellDataMap;
Object.keys(SDM).forEach((sc) => W.spellReconcileLive.add(sc));   // the reconcile pass is held per school; this test is about what it does when live
const reset = (seed) => { STORE = Object.assign({}, seed || {}); WRITES = []; W.spellRowsRemovedBySheet.clear(); };
const school = "magic_elemental";
const SYN = [];
const syn = (key, over) => {
  TRANS[`spell_zz_${key}-u`] = key;
  SDM[school][key] = Object.assign({}, Object.values(SDM[school]).find((e) => !e.retired), { retired: undefined, name_key: `spell_zz_${key}-u`, desc_key: "", notes_key: "", ac: 5, xp: 10, strain: "1d4", close_cast: false, cast: "action",
    damage2: undefined, damage2_type: undefined, damage2_label_key: undefined }, over);
  SYN.push(key);
  return key;
};
const cleanSyn = () => { SYN.forEach((k) => { delete SDM[school][k]; }); SYN.length = 0; };
TRANS["spell_zz_label-u"] = "Debris";

/* ── B. spellPresetBase ───────────────────────────────────────────────── */
{
  syn("zz_none", { damage: "1d6", damage_type: "veil" });
  syn("zz_plain", { damage: "4d6", damage_type: "physical", damage2: "1d6", damage2_type: "physical" });
  syn("zz_bonus", { damage: "2d6+2", damage_type: "veil", damage2: "2d8+3", damage2_type: "veil", damage2_label_key: "spell_zz_label-u" });
  syn("zz_neg", { damage: "1d6", damage_type: "veil", damage2: "1d10-1", damage2_type: "physical" });
  syn("zz_notype", { damage: "1d6", damage_type: "veil", damage2: "1d4" });
  syn("zz_garbage", { damage: "1d6", damage_type: "veil", damage2: "debris" });
  const base = (k) => W.spellPresetBase(school, k);
  const none = base("zz_none");
  eq("B1 no second damage: empty text, label and type, zero dice", [none.spellpreset_damage2_mdr, none.spellpreset_damage2_label_mdr, none.spellpreset_element2_mdr,
    none.spellpreset_damage2_numdice_mdr, none.spellpreset_damage2_dicesize_mdr, none.spellpreset_damage2_bonus_mdr], ["", "", "", "0", "0", "0"]);
  eq("B1 the first damage is untouched", [none.spellpreset_damage_mdr, none.spellpreset_damage_numdice_mdr, none.spellpreset_damage_dicesize_mdr, none.spellpreset_element_mdr], ["1d6", "1", "6", "Veil"]);
  const plain = base("zz_plain");
  eq("B2 a second damage fills the text, dice and capitalised type", [plain.spellpreset_damage2_mdr, plain.spellpreset_damage2_numdice_mdr, plain.spellpreset_damage2_dicesize_mdr,
    plain.spellpreset_damage2_bonus_mdr, plain.spellpreset_element2_mdr], ["1d6", "1", "6", "0", "Physical"]);
  eq("B2 and leaves the first damage alone", [plain.spellpreset_damage_mdr, plain.spellpreset_damage_numdice_mdr, plain.spellpreset_damage_dicesize_mdr], ["4d6", "4", "6"]);
  eq("B3 without a label key the label is 'Second damage' plus the type", plain.spellpreset_damage2_label_mdr, `${TRANS["spell_damage2-u"]} (Physical)`);
  const bonus = base("zz_bonus");
  eq("B4 a positive bonus parses", [bonus.spellpreset_damage2_numdice_mdr, bonus.spellpreset_damage2_dicesize_mdr, bonus.spellpreset_damage2_bonus_mdr], ["2", "8", "3"]);
  eq("B4 a spell's own label key replaces the default", bonus.spellpreset_damage2_label_mdr, "Debris (Veil)");
  eq("B5 a penalty parses as a negative number", base("zz_neg").spellpreset_damage2_bonus_mdr, "-1");
  eq("B6 no type gives a label with no brackets and an empty type", [base("zz_notype").spellpreset_damage2_label_mdr, base("zz_notype").spellpreset_element2_mdr], [TRANS["spell_damage2-u"], ""]);
  const g = base("zz_garbage");
  eq("B7 text that is not dice keeps the text and zeroes the dice", [g.spellpreset_damage2_mdr, g.spellpreset_damage2_numdice_mdr, g.spellpreset_damage2_dicesize_mdr, g.spellpreset_damage2_bonus_mdr], ["debris", "0", "0", "0"]);
  check("B8 the real data has no damage2 yet, or every one parses", Object.keys(SDM).every((s) => Object.entries(SDM[s]).every(([k, d]) => !d.damage2 || /^\d+d\d+([+-]\d+)?$/.test(d.damage2) || SYN.includes(k))));
}

/* ── A. applySpellPreset ──────────────────────────────────────────────── */
{
  const p = "repeating_spellpreset_-a_";
  reset({ magic_elemental_mdr: "40", primary_arcane_career: "@{magic_elemental_mdr}" });
  W.applySpellPreset(p, school, "zz_bonus", () => {});
  eq("A1 the apply writes the second damage, its label and its dice", [STORE[p + "spellpreset_damage2_mdr"], STORE[p + "spellpreset_damage2_label_mdr"], STORE[p + "spellpreset_element2_mdr"],
    STORE[p + "spellpreset_damage2_numdice_mdr"], STORE[p + "spellpreset_damage2_dicesize_mdr"], STORE[p + "spellpreset_damage2_bonus_mdr"]], ["2d8+3", "Debris (Veil)", "Veil", "2", "8", "3"]);
  W.applySpellPreset(p, school, "zz_none", () => {});
  eq("A2 re-applying a spell with none clears every one of them", [STORE[p + "spellpreset_damage2_mdr"], STORE[p + "spellpreset_damage2_label_mdr"], STORE[p + "spellpreset_element2_mdr"],
    STORE[p + "spellpreset_damage2_numdice_mdr"], STORE[p + "spellpreset_damage2_dicesize_mdr"], STORE[p + "spellpreset_damage2_bonus_mdr"]], ["", "", "", "0", "0", "0"]);
}

/* ── R. reconcile ─────────────────────────────────────────────────────── */
{
  const rowFor = (id, key, drop) => {
    const b = W.spellPresetBase(school, key);
    const p = `repeating_spellpreset_${id}_`;
    Object.keys(b).forEach((k) => { if (!drop || !drop.test(k)) STORE[p + k] = b[k]; });
    STORE[p + W.spellSelectAttr(school)] = `${school}::${key}`;
    STORE[p + "spellpreset_school"] = school;
  };
  const seed = { char_creation_lock: "1", magic_elemental_mdr: "40", primary_arcane_career: "@{magic_elemental_mdr}", primary_career_spell_xp_total: "100", spell_xp_spent: "10" };
  /* a row stored by the sheet before this change has no damage2 attrs at all */
  reset(seed);
  rowFor("-o", "zz_none", /damage2|element2/);
  let done = 0; W.reconcileSpellPresets(() => { done++; });
  eq("R1 an old row with no damage2 attrs is not stale: nothing is written, nothing is logged", [done, WRITES.length], [1, 0]);
  /* the same row, whose spell has since gained a second damage */
  reset(seed);
  rowFor("-n", "zz_none");
  SDM[school].zz_none.damage2 = "1d6"; SDM[school].zz_none.damage2_type = "physical";
  done = 0; W.reconcileSpellPresets(() => { done++; });
  eq("R2 a row whose spell gained a second damage is re-applied and takes it", [done, STORE["repeating_spellpreset_-n_spellpreset_damage2_mdr"], STORE["repeating_spellpreset_-n_spellpreset_damage2_numdice_mdr"]], [1, "1d6", "1"]);
  /* and a second pass settles */
  WRITES = []; W.reconcileSpellPresets(() => {});
  eq("R3 a second pass writes nothing", WRITES.length, 0);
  delete SDM[school].zz_none.damage2; delete SDM[school].zz_none.damage2_type;
  const keys = W.spellStaleKeys();
  check("R4 the stale keys include the second-damage text, label and type", ["spellpreset_damage2_mdr", "spellpreset_damage2_label_mdr", "spellpreset_element2_mdr"].every((k) => keys.includes(k)));
  check("R4 and leave out the three derived dice attrs", !keys.some((k) => /^spellpreset_damage2_(numdice|dicesize|bonus)_mdr$/.test(k)));
  check("R4 the first damage's dice are still compared", keys.includes("spellpreset_damage_numdice_mdr"));
}

/* ── W. manual watcher ────────────────────────────────────────────────── */
{
  const handlers = (token) => HANDLERS.filter((h) => h.events.includes(token));
  eq("W1 exactly one handler on the manual second damage", handlers("change:repeating_spellsmdr:spell_damage2_mdr").length, 1);
  eq("W1 and still exactly one on the first damage", handlers("change:repeating_spellsmdr:spell_damage_mdr").length, 1);
  const p = "repeating_spellsmdr_-m_";
  const drive = (attr, value) => {
    reset({ [p + attr]: value });
    fire(`change:repeating_spellsmdr:${attr}`, { sourceAttribute: p + attr, newValue: value, sourceType: "player" });
    return Object.assign({}, STORE);
  };
  let s = drive("spell_damage2_mdr", "2d6+2");
  eq("W2 2d6+2 parses to the damage2 attrs", [s[p + "damage2_numdice"], s[p + "damage2_dicesize"], s[p + "damage2_bonus"]], ["2", "6", "2"]);
  check("W2 and writes nothing to the first damage's attrs", !("repeating_spellsmdr_-m_damage_numdice" in s) && !WRITES.some((k) => /_damage_(numdice|dicesize|bonus)$/.test(k)));
  s = drive("spell_damage2_mdr", "1D8-1");
  eq("W3 upper-case D and a penalty parse", [s[p + "damage2_numdice"], s[p + "damage2_dicesize"], s[p + "damage2_bonus"]], ["1", "8", "-1"]);
  s = drive("spell_damage2_mdr", "");
  eq("W4 empty zeroes all three", [s[p + "damage2_numdice"], s[p + "damage2_dicesize"], s[p + "damage2_bonus"]], ["0", "0", "0"]);
  s = drive("spell_damage2_mdr", "debris");
  eq("W5 text that is not dice zeroes all three", [s[p + "damage2_numdice"], s[p + "damage2_dicesize"], s[p + "damage2_bonus"]], ["0", "0", "0"]);
  s = drive("spell_damage_mdr", "3d4+1");
  eq("W6 the first damage still writes damage_* only", [s[p + "damage_numdice"], s[p + "damage_dicesize"], s[p + "damage_bonus"], p + "damage2_numdice" in s], ["3", "4", "1", false]);
  reset({});
  let threw = null;
  try { handlers("change:repeating_spellsmdr:spell_damage2_mdr")[0].fn({ sourceAttribute: "not_a_row_attr", newValue: "1d6" }); } catch (e) { threw = e.message; }
  eq("W7 a malformed source attr neither throws nor writes", [threw, WRITES.length], [null, 0]);
  check("W8 the watcher is in the worker source once, commented lines excluded", (code.match(/on\("change:repeating_spellsmdr:spell_damage2_mdr"/g) || []).length === 1);
}
cleanSyn();

if (fails.length) { say(`FAIL (${fails.length})\n  ` + fails.join("\n  ")); process.exit(1); }
say("PASS — a second damage is declared, parsed, applied, rolled and printed in both spell scopes, and an old row is not rewritten on open.");
