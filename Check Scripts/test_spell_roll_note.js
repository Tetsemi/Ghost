#!/usr/bin/env node
/* test_spell_roll_note.js — the per-spell roll note (2026-12-13), first user: Pressure Vault.
 *
 * Pressure Vault is "Contested if hostile" in the Guide, a Type the card cannot hold, so its Type is blank and the sheet
 * casts it as a targeted spell. The Guide wording is carried by roll_note_key, stored per row in spellpreset_roll_note_mdr
 * and printed on the cast card as {{spellnote}}. Executes the whole worker under stub Roll20 globals that dispatch change:
 * events. Synthetic spells ("zz_*") are injected so the test keeps its meaning as the real data migrates.
 *
 *   M  markup     the hidden attr is declared once, in the preset row only; the two cards that print a cast
 *                 (coc-dice-roll and coc-attack-1-noimpale) each print {{spellnote}} once, in a balanced block, and no
 *                 other template does
 *   C  cast       every preset cast string (all three kinds) carries {{spellnote=@{<row>spellpreset_roll_note_mdr}}} once, on an
 *                 attr the row declares; no manual cast string carries one
 *   T  translation  the key exists, is not empty and carries no character the roll string would treat as syntax;
 *                 translation.json stays strictly alphabetical and unique
 *   D  data       exactly one live spell carries roll_note_key (Pressure Vault), and its key resolves; every note has a
 *                 roll_note_label_key, its label on the card (2026-12-29, Todo 170: the note is a label and value row, above
 *                 the Resisted by row)
 *   B  base       a spell with a note gives the text, every other spell gives an empty string
 *   A  apply      applying Pressure Vault writes the note, and re-applying a spell without one clears it
 *   R  reconcile  a stored row of a spell with no note is not stale because it lacks the attr; a Pressure Vault row stored
 *                 before the note existed is stale, takes the note once, and a second pass writes nothing
 *
 * Comment-stripped source is used for every call-site assertion.
 * Usage: node test_spell_roll_note.js ghost_of_arcadia.html [ghost_of_arcadia.css]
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
const code = strip(worker);

const fails = [];
const check = (name, ok, detail) => { if (!ok) fails.push(`${name}${detail ? ` — ${detail}` : ""}`); };
const eq = (name, got, want) => check(name, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);

const KEY = "spell_alt_pressure_vault_roll_note-u";
const ATTR = "spellpreset_roll_note_mdr";

/* ── M. markup ──────────────────────────────────────────────────────── */
const rowBlock = (cls) => {
  const a = html.indexOf(`<fieldset class="${cls}">`);
  const b = html.indexOf("</fieldset>", a);
  return a < 0 || b < 0 ? "" : html.slice(a, b);
};
const preset = rowBlock("repeating_spellpreset");
const manual = rowBlock("repeating_spellsmdr");
const declared = (block, name) => (block.match(new RegExp(`name="attr_${name}"`, "g")) || []).length;
check("M0 both spell row scopes were found", preset.length > 1000 && manual.length > 1000, `${preset.length} / ${manual.length}`);
eq("M1 the note attr is declared once in the preset row", declared(preset, ATTR), 1);
eq("M1 and is not declared in the manual row", declared(manual, ATTR), 0);
check("M1 and is a hidden input, which is what a roll string reads", new RegExp(`type="hidden"[^>]*name="attr_${ATTR}"`).test(preset));
{
  const templates = [...html.matchAll(/<rolltemplate class="(sheet-rolltemplate-[a-z0-9-]+)">([\s\S]*?)<\/rolltemplate>/g)];
  const printing = templates.filter((m) => /spellnote/.test(m[2])).map((m) => m[1]);
  eq("M2 only the Strain card and the noimpale attack card print the note", printing, ["sheet-rolltemplate-coc-dice-roll", "sheet-rolltemplate-coc-attack-1-noimpale"]);
  printing.forEach((cls) => {
    const body = templates.find((m) => m[1] === cls)[2];
    eq(`M2 ${cls}: one block, opened and closed`, [(body.match(/\{\{#spellnote\}\}/g) || []).length, (body.match(/\{\{\/spellnote\}\}/g) || []).length], [1, 1]);
    eq(`M2 ${cls}: the value is printed once`, (body.match(/\{\{spellnote\}\}/g) || []).length, 1);
    const blk = body.match(/\{\{#spellnote\}\}([\s\S]*?)\{\{\/spellnote\}\}/);
    /* The attack card sets white-space: nowrap on every label cell but a template_label_wrap one, so a long note widens the card and clips in a narrow chat pane. */
    /* a label and value row like every other row: the note's label in the label column, the note in the value column (Kameron, 2026-12-29, Todo 170) */
    check(`M2 ${cls}: the note is a label and value row`, !!blk && /<td class="template_label">\{\{spellnotelabel\}\}<\/td>\s*<td class="template_value">\{\{spellnote\}\}<\/td>/.test(blk[1]), blk && blk[1]);
    check(`M2 ${cls}: the note sits above the Resisted by row`, body.indexOf("{{#spellnote}}") < body.indexOf("{{#resistedby}}"));
    check(`M2 ${cls}: the block is one balanced table row`, !!blk && (blk[1].match(/<tr>/g) || []).length === 1 && (blk[1].match(/<\/tr>/g) || []).length === 1, blk && blk[1]);
  });
}

/* ── T. translation ─────────────────────────────────────────────────── */
check("T1 the roll note key exists and is not empty", typeof TRANS[KEY] === "string" && TRANS[KEY].length > 0);
check("T1 the text carries no brace, bracket or pipe, which a roll string would read as syntax", !/[{}\[\]|]/.test(TRANS[KEY] || ""), TRANS[KEY]);
{
  const keys = [...TRANSTEXT.matchAll(/^\t"([^"]+)":/gm)].map((m) => m[1]);
  let bad = null;
  for (let i = 1; i < keys.length && !bad; i++) if (!(keys[i - 1] < keys[i])) bad = `${keys[i - 1]} / ${keys[i]}`;
  check("T2 translation.json is strictly alphabetical with no duplicate key", !bad && keys.length > 1000, bad);
}

/* ── Roll20 stubs that dispatch events ──────────────────────────────── */
let STORE = {}, WRITES = [];
const on = () => {};
const getAttrs = (keys, cb) => { const out = {}; keys.forEach((k) => { out[k] = STORE[k] !== undefined ? STORE[k] : ""; }); cb(out); };
const setAttrs = (obj, opt, cb) => {
  const done = typeof opt === "function" ? opt : cb;
  Object.keys(obj).forEach((k) => { WRITES.push(k); STORE[k] = String(obj[k]); });
  if (typeof done === "function") done();
};
const getSectionIDs = (sec, cb) => {
  const ids = new Set(); const re = new RegExp(`^${sec}_(-[^_]+)_`);
  Object.keys(STORE).forEach((k) => { const m = k.match(re); if (m) ids.add(m[1]); });
  cb([...ids]);
};
const getTranslationByKey = (k) => TRANS[k];
Object.assign(globalThis, { on, getAttrs, setAttrs, getSectionIDs, removeRepeatingRow: () => {}, generateRowID: () => "-gen", getTranslationByKey });

let W;
try {
  W = new Function(worker + `
return { spellReconcileLive, spellDataMap, spellPresetBase, applySpellPreset, reconcileSpellPresets, spellStaleKeys, spellSelectAttr, spellRowsRemovedBySheet, buildSpellCastString, spellStrainCost, SPELL_CAST_SCOPES };`)();
} catch (e) {
  say(`FAIL — worker threw at load: ${e.message}`);
  process.exit(1);
}
say("module loaded and evaluated without error");

/* ── C. cast strings ────────────────────────────────────────────────── */
{
  const cost = W.spellStrainCost("", "0");
  ["uncontested", "targeted", "contested"].forEach((kind) => {
    const pre = "repeating_spellpreset_-r1_";
    const s = W.buildSpellCastString("preset", kind, pre, cost, { max: 0 });
    const m = [...s.matchAll(/\{\{spellnote=@\{([a-z0-9_-]+)\}\}\}/g)];
    eq(`C1 preset ${kind}: one {{spellnote=…}}`, m.length, 1);
    check(`C1 preset ${kind}: it reads the row's own note attr`, m.length === 1 && m[0][1] === pre + ATTR, m[0] && m[0][1]);
    check(`C1 preset ${kind}: the attr is one the row declares`, declared(preset, ATTR) === 1);
    check(`C1 preset ${kind}: the note's label reads the row's own label attr, which the row declares`, s.includes(`{{spellnotelabel=@{${pre}spellpreset_roll_note_label_mdr}}}`) && declared(preset, "spellpreset_roll_note_label_mdr") === 1);
    const man = W.buildSpellCastString("manual", kind, "repeating_spellsmdr_-r1_", cost, { max: 0 });
    check(`C2 manual ${kind}: no note`, !/spellnote/.test(man));
  });
  const costly = W.spellStrainCost("1d6", "0");
  const s = W.buildSpellCastString("preset", "targeted", "repeating_spellpreset_-r1_", costly, { max: 10 });
  check("C3 the note sits before the Strain-remaining fields, so the card order is cast, damage, note, Strain left", s.indexOf("{{spellnote=") < s.indexOf("{{spellstrain_left="), "order");
}

/* ── D. data ────────────────────────────────────────────────────────── */
const SDM = W.spellDataMap;
{
  const carrying = [];
  Object.keys(SDM).forEach((sc) => Object.entries(SDM[sc]).forEach(([k, d]) => { if (d.roll_note_key) carrying.push(`${sc}:${k}${d.retired ? " (retired)" : ""}`); }));
  eq("D1 exactly one spell carries roll_note_key, and it is live Pressure Vault", carrying, ["magic_alteration:pressure_vault"]);
  eq("D1 its key is the one the translation holds", SDM.magic_alteration.pressure_vault.roll_note_key, KEY);
  /* every note has a label, so the card reads it as a label and value row (Todo 170) */
  Object.keys(SDM).forEach((sc) => Object.entries(SDM[sc]).forEach(([k, d]) => { if (d.roll_note_key) check(`D2 ${sc}:${k} has a roll_note_label_key that resolves`, !!(d.roll_note_label_key && TRANS[d.roll_note_label_key]), d.roll_note_label_key); }));
  eq("D2 Pressure Vault still has a blank Type and the engaged-or-self Range, which is why it needs the note", [SDM.magic_alteration.pressure_vault.type, SDM.magic_alteration.pressure_vault.range], ["", "self_or_engaged"]);
}

/* ── B. spellPresetBase ─────────────────────────────────────────────── */
{
  const pv = W.spellPresetBase("magic_alteration", "pressure_vault");
  eq("B1 Pressure Vault carries its note text", pv[ATTR], TRANS[KEY]);
  let nonEmpty = 0;
  Object.keys(SDM).forEach((sc) => Object.entries(SDM[sc]).forEach(([k, d]) => {
    if (d.retired || (sc === "magic_alteration" && k === "pressure_vault")) return;
    if (W.spellPresetBase(sc, k)[ATTR] !== "") nonEmpty++;
  }));
  eq("B2 every other live spell gives an empty note", nonEmpty, 0);
  TRANS["spell_zz_note-u"] = "Synthetic note.";
  SDM.magic_alteration.zz_note = Object.assign({}, SDM.magic_alteration.pressure_vault, { roll_note_key: "spell_zz_note-u", name_key: "spell_zz_note-u" });
  eq("B3 a synthetic spell with a key carries its text", W.spellPresetBase("magic_alteration", "zz_note")[ATTR], "Synthetic note.");
  SDM.magic_alteration.zz_note.roll_note_key = "spell_zz_missing-u";
  const miss = W.spellPresetBase("magic_alteration", "zz_note")[ATTR];
  check("B4 an unresolved key is shown as the key, never silently dropped", miss === "spell_zz_missing-u", miss);
  delete SDM.magic_alteration.zz_note;
}

/* ── A. apply ───────────────────────────────────────────────────────── */
{
  const p = "repeating_spellpreset_-a_";
  STORE = { magic_alteration_mdr: "40" }; WRITES = [];
  W.applySpellPreset(p, "magic_alteration", "pressure_vault", () => {});
  eq("A1 applying Pressure Vault writes the note", STORE[p + ATTR], TRANS[KEY]);
  eq("A1 and its label", [STORE[p + "spellpreset_roll_note_label_mdr"], TRANS["spell_alt_pressure_vault_roll_note_label-u"]], [TRANS["spell_alt_pressure_vault_roll_note_label-u"], "Contested:"]);
  const other = Object.keys(SDM.magic_alteration).find((k) => k !== "pressure_vault" && !SDM.magic_alteration[k].retired);
  W.applySpellPreset(p, "magic_alteration", other, () => {});
  eq(`A2 re-applying ${other}, which has none, clears it`, [STORE[p + ATTR], STORE[p + "spellpreset_roll_note_label_mdr"]], ["", ""]);
}

/* ── R. reconcile ───────────────────────────────────────────────────── */
{
  const live = "magic_alteration";
  W.spellReconcileLive.add(live);
  const rowFor = (id, key, drop) => {
    const b = W.spellPresetBase(live, key);
    const p = `repeating_spellpreset_${id}_`;
    Object.keys(b).forEach((k) => { if (!drop || !drop.test(k)) STORE[p + k] = b[k]; });
    STORE[p + W.spellSelectAttr(live)] = `${live}::${key}`;
    STORE[p + "spellpreset_school"] = live;
  };
  const seed = { char_creation_lock: "1", magic_alteration_mdr: "40", primary_arcane_career: "@{magic_alteration_mdr}", primary_career_spell_xp_total: "100", spell_xp_spent: "10" };
  const other = Object.keys(SDM[live]).find((k) => k !== "pressure_vault" && !SDM[live][k].retired);
  STORE = Object.assign({}, seed); WRITES = []; W.spellRowsRemovedBySheet.clear();
  rowFor("-o", other, new RegExp(`^${ATTR}$`));
  let done = 0; W.reconcileSpellPresets(() => { done++; });
  eq(`R1 a stored ${other} row with no note attr is not stale: nothing is written`, [done, WRITES.length], [1, 0]);

  STORE = Object.assign({}, seed); WRITES = []; W.spellRowsRemovedBySheet.clear();
  rowFor("-p", "pressure_vault", new RegExp(`^${ATTR}$`));
  done = 0; W.reconcileSpellPresets(() => { done++; });
  eq("R2 a Pressure Vault row stored before the note is re-applied and takes it", [done, STORE["repeating_spellpreset_-p_" + ATTR]], [1, TRANS[KEY]]);
  WRITES = []; W.reconcileSpellPresets(() => {});
  eq("R3 a second pass writes nothing", WRITES.length, 0);
  check("R4 the stale keys include the note attr", W.spellStaleKeys().includes(ATTR));
  W.spellReconcileLive.delete(live);
}

/* ── S. source ──────────────────────────────────────────────────────── */
check("S1 exactly one cast scope names the note attr, and it is the preset one", (code.match(/note:\s*"spellpreset_roll_note_mdr"/g) || []).length === 1 && /preset:\s*\{[\s\S]*?note:\s*"spellpreset_roll_note_mdr"/.test(code));

if (fails.length) { say(`FAIL (${fails.length})\n  ` + fails.join("\n  ")); process.exit(1); }
say("PASS — a spell can carry a roll note: stored per row, cleared on re-apply, not a reason to rewrite an old row, and printed on both cast cards.");
