#!/usr/bin/env node
/* test_spell_catalog.js — the staged import of the Guide spell catalog (Source/GoA_Spells.json, 3.261212).
 *
 * The catalog is data only: every catalog spell is in spellDataMap with the catalog's values, every spell the Guide dropped
 * or replaced is still there flagged `retired: true` (so a character's row keeps its name and XP), the ten preset selects
 * list one and the other, the translation keys exist, and the reconcile pass stays held for every school that has not had
 * its own delivery. Nothing here needs the Roll20 worker to run; the held behaviour is executed in test_spell_migration.js
 * section H.
 *
 *   D  data       each catalog spell equals its spellDataMap entry field for field, carries the catalog stamp and the
 *                 canonical field set; no entry is both live and retired; the retired set is exactly the preview script's
 *                 independent list of dropped spells and none is re-stamped, each keeps its fields and name
 *   S  selects    per school: placeholder, the catalog spells in key order, then (only when the school has retired
 *                 spells) one disabled separator and the retired spells, all disabled; every option names its entry's
 *                 name_key and shows that key's text
 *   T  text       name, description and notes keys exist for every entry, every sheet stat word a live spell uses has
 *                 its key, the description carries each rules paragraph and every flagged Guide wording verbatim
 *                 (with the house spellings: Full Rest for "long rest" and Arcanotech for the Guide's "Archanotech", ruled 2026-12-21,
 *                 and Guide for "GM", ruled 2026-12-27)
 *   W  worker     spellReconcileLive is declared once, before the reconcile pass, holding exactly LIVE (edit LIVE in the
 *                 delivery that turns a school on); the pass and resolveSpellTarget honour it and the retired flag;
 *                 spellPresetBase keys nothing from a blank
 *   Z  deferred   no entry declares damage2 yet (the four multi-damage spells wait for their school's delivery)
 *
 * Comment-stripped source is used for every worker assertion.
 * Usage: node test_spell_catalog.js ghost_of_arcadia.html [ghost_of_arcadia.css]
 */
const fs = require("fs");
const path = require("path");
const say = console.log.bind(console);

/* The schools whose reconcile pass is live. Empty while the catalog is staged; a school delivery adds its key here and to
   spellReconcileLive in the worker, in the same commit. */
const LIVE = [];

const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const html = fs.readFileSync(htmlPath, "utf8").replace(/\r\n/g, "\n").replace(/<option value="sep" disabled/g, '<option value="" disabled');	/* a separator reads as an empty disabled option below; its real value is test_weapon_rows_kept.js S1 */
const TRANS = JSON.parse(fs.readFileSync(path.join(path.dirname(htmlPath), "translation.json"), "utf8"));
const CAT = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "Source", "GoA_Spells.json"), "utf8"));
const previewSrc = fs.readFileSync(path.join(__dirname, "..", "API Scripts", "spellPreview.js"), "utf8");

const fails = [];
const check = (name, ok, detail) => { if (!ok) fails.push(`${name}${detail ? ` — ${detail}` : ""}`); };
const eq = (name, got, want) => check(name, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);
const strip = (js) => js.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

/* ── load spellDataMap ───────────────────────────────────────────────── */
const start = html.indexOf("\nspellDataMap = {");
const end = html.indexOf("\n}\n", start);
if (start < 0 || end < 0) { say("FAIL — spellDataMap block not found"); process.exit(1); }
let SDM;
try { SDM = new Function("return " + html.slice(start + "\nspellDataMap = ".length, end + 2))(); }
catch (e) { say(`FAIL — spellDataMap does not evaluate: ${e.message}`); process.exit(1); }
const schools = Object.keys(CAT.schools);
eq("D0 the same ten schools", Object.keys(SDM).sort(), schools.slice().sort());

/* the preview script's independent list of dropped spells (old school::key -> old name) */
const oldNames = (() => {
  const m = previewSrc.match(/const OLD_NAMES = (\{[\s\S]*?\n\t\});/);
  return m ? new Function("return " + m[1])() : null;
})();
check("D0 the preview script's OLD_NAMES list is found", !!oldNames);

/* ── D. data ─────────────────────────────────────────────────────────── */
const LIVE_FIELDS = ["ac", "cast", "close_cast", "damage", "damage_type", "desc_key", "duration", "name_key", "notes_key", "range", "rarity", "resistance", "school", "soak_ignore_amount", "soak_ignore_type", "source", "strain", "tags", "type", "xp"];
const RETIRED_FIELDS = LIVE_FIELDS.filter((f) => f !== "tags").concat("retired").sort();
let nLive = 0, nRetired = 0;
const blank = (v) => (v === null || v === undefined ? "" : v);
schools.forEach((sc) => {
  const cat = CAT.schools[sc], map = SDM[sc];
  Object.keys(cat).forEach((key) => {
    const c = cat[key], e = map[key];
    if (!e) { check(`D1 ${sc}::${key} is in spellDataMap`, false); return; }
    nLive++;
    const want = { ac: c.ac, cast: blank(c.cast), close_cast: !!c.close_cast, damage: blank(c.damage), damage_type: blank(c.damage_type), duration: blank(c.duration), range: blank(c.range), rarity: c.rarity, resistance: blank(c.resistance), school: sc, soak_ignore_amount: blank(c.soak_ignore_amount), soak_ignore_type: blank(c.soak_ignore_type), strain: String(c.strain), tags: c.tags, type: blank(c.type), xp: c.xp };
    Object.keys(want).forEach((f) => { if (JSON.stringify(e[f]) !== JSON.stringify(want[f])) check(`D2 ${sc}::${key}.${f}`, false, `got ${JSON.stringify(e[f])} want ${JSON.stringify(want[f])}`); });
    /* Pressure Vault alone also carries roll_note_key (2026-12-13, test_spell_roll_note.js); no other spell may. */
    /* A blank duration, range, resistance or type may carry <field>_text_key, the Guide's own wording (Todo 25 and 91): exactly when the
       field is blank and the Guide prints something for it other than "None", and its translation is that text (D11). */
    const textKeys = ["duration", "range", "resistance", "type"].filter((f) => e[`${f}_text_key`] !== undefined).map((f) => `${f}_text_key`);
    eq(`D3 ${key} carries the canonical field set`, Object.keys(e).filter((f) => !textKeys.includes(f)).sort(), key === "pressure_vault" ? LIVE_FIELDS.concat("roll_note_key", "roll_note_label_key").sort() : LIVE_FIELDS);
    ["duration", "range", "resistance", "type"].forEach((f) => {
      const guide = c.pdf_text && c.pdf_text[f];
      const wantKey = e[f] === "" && guide && guide !== "None";
      check(`D11 ${sc}::${key}.${f}_text_key is there exactly when the field is blank and the Guide prints it`, wantKey === (e[`${f}_text_key`] !== undefined), `field ${JSON.stringify(e[f])}, Guide ${JSON.stringify(guide)}, key ${e[`${f}_text_key`]}`);
      if (e[`${f}_text_key`] !== undefined) {
        check(`D11 ${sc}::${key}.${f}_text_key follows the name pattern`, e[`${f}_text_key`] === e.name_key.replace(/-u$/, `_${f}-u`), e[`${f}_text_key`]);
        check(`D11 ${sc}::${key}.${f}_text_key reads the Guide's text`, TRANS[e[`${f}_text_key`]] === guide, `${JSON.stringify(TRANS[e[`${f}_text_key`]])} vs ${JSON.stringify(guide)}`);
      }
    });
    check(`D4 ${key} is not flagged retired`, e.retired === undefined);
    eq(`D5 ${key} carries the catalog stamp`, [e.source.doc, e.source.version, e.source.date], ["ghost_guide_to_the_arcane-u", "3.261212", "2026-12-12"]);
    const abbr = e.name_key.match(/^spell_(\w+?)_/)[1];
    eq(`D6 ${key} key names follow the school pattern`, [e.name_key, e.desc_key, e.notes_key], [`spell_${abbr}_${key}-u`, `spell_${abbr}_${key}_desc-u`, `spell_${abbr}_${key}_notes-u`]);
  });
  Object.keys(map).filter((k) => !cat[k]).forEach((key) => {
    const e = map[key];
    nRetired++;
    check(`D7 ${sc}::${key} is flagged retired`, e.retired === true);
    eq(`D7 ${key} keeps the field set it had, plus retired`, Object.keys(e).sort(), RETIRED_FIELDS);
    check(`D8 ${key} is not re-stamped with the catalog version`, e.source.version !== "3.261212" && e.source.date !== "2026-12-12", JSON.stringify(e.source));
    check(`D8 ${key} is in the preview script's dropped list`, !!oldNames && oldNames[`${sc}::${key}`] !== undefined);
    if (oldNames && oldNames[`${sc}::${key}`] !== undefined) check(`D8 ${key} keeps its name`, TRANS[e.name_key] === oldNames[`${sc}::${key}`], `${TRANS[e.name_key]} vs ${oldNames[`${sc}::${key}`]}`);
  });
});
eq("D9 live spells are the catalog's 248 and nothing else is live", nLive, Object.values(CAT.schools).reduce((n, s) => n + Object.keys(s).length, 0));
eq("D9 retired spells are exactly the preview script's list", nRetired, oldNames ? Object.keys(oldNames).length : -1);
const tagVocab = (() => {
  const i = html.indexOf("const careerTagMap = {");
  const body = html.slice(i, html.indexOf("\n};", i));
  return new Set([...body.matchAll(/^\t(\w+):\s+\{/gm)].map((m) => m[1]));
})();
check("D10 every stored tag is in careerTagMap", schools.every((sc) => Object.values(SDM[sc]).every((e) => (e.tags || []).every((t) => tagVocab.has(t)))),
  [...new Set(schools.flatMap((sc) => Object.values(SDM[sc]).flatMap((e) => (e.tags || []).filter((t) => !tagVocab.has(t)))))].join(", "));

/* ── S. selects ──────────────────────────────────────────────────────── */
schools.forEach((sc) => {
  const short = sc.replace("magic_", "");
  const m = html.match(new RegExp(`<select name="attr_spellpreset_spell_${short}"[^>]*>\\n([\\s\\S]*?)\\n\\t*</select>`));
  if (!m) { check(`S0 ${short} select found`, false); return; }
  const opts = [...m[1].matchAll(/<option value="([^"]*)"( disabled)?( data-i18n="([^"]*)")?>([^<]*)<\/option>/g)].map((x) => ({ value: x[1], disabled: !!x[2], i18n: x[4], text: x[5] }));
  const live = Object.keys(CAT.schools[sc]).sort();
  const retired = Object.keys(SDM[sc]).filter((k) => SDM[sc][k].retired).sort();
  const want = ["", ...live.map((k) => `${sc}::${k}`)].concat(retired.length ? ["", ...retired.map((k) => `${sc}::${k}`)] : []);
  eq(`S1 ${short}: placeholder, catalog spells, then the retired block`, opts.map((o) => o.value), want);
  check(`S2 ${short}: the placeholder is enabled`, opts[0] && !opts[0].disabled);
  const sepIdx = retired.length ? 1 + live.length : -1;
  if (sepIdx > 0) {
    check(`S3 ${short}: the separator is disabled and uses the retired separator key`, !!opts[sepIdx] && opts[sepIdx].disabled && opts[sepIdx].i18n === "select_sep_retired_spells-u");
    check(`S4 ${short}: every retired option is disabled`, opts.slice(sepIdx + 1).every((o) => o.disabled));
  } else check(`S3 ${short}: a school with nothing retired has no separator`, !m[1].includes("select_sep_retired_spells-u"));
  check(`S5 ${short}: no catalog option is disabled`, opts.slice(1, 1 + live.length).every((o) => !o.disabled));
  opts.filter((o) => o.value.includes("::")).forEach((o) => {
    const key = o.value.split("::")[1];
    if (!SDM[sc][key]) { check(`S6 ${short}::${key}: the option has an entry in spellDataMap`, false); return; }
    check(`S6 ${short}::${key}: the option names its entry's name_key and shows that text`, o.i18n === SDM[sc][key].name_key && o.text === TRANS[o.i18n], `${o.i18n} / ${o.text} / ${TRANS[o.i18n]}`);
  });
});

/* ── T. text ─────────────────────────────────────────────────────────── */
const FLAG_FIELD = { "duration:unmapped": "duration", "range:compound": "range", "range:unmapped": "range", "resistance:unmapped": "resistance", "type:compound": "type", "type:unmapped": "type" };
schools.forEach((sc) => {
  Object.entries(SDM[sc]).forEach(([key, e]) => {
    ["name_key", "desc_key", "notes_key"].forEach((f) => check(`T1 ${key}.${f} exists in translation.json`, TRANS[e[f]] !== undefined, e[f]));
    if (e.retired) return;
    [["cast", "spell_cast_"], ["duration", "spell_duration_"], ["range", "spell_range_"], ["type", "spell_type_"]].forEach(([f, pre]) => {
      if (e[f]) check(`T2 ${key}: the stat word for ${f} "${e[f]}" exists`, TRANS[`${pre}${e[f]}-u`] !== undefined, `${pre}${e[f]}-u`);
    });
    const c = CAT.schools[sc][key], desc = TRANS[e.desc_key] || "";
    if (!c) { check(`T0 ${sc}::${key} is a catalog spell or flagged retired`, false); return; }
    c.rules_text.filter((p) => p.trim()).forEach((p, i) => check(`T3 ${key}: description holds rules paragraph ${i + 1} verbatim`, desc.includes(p.trim().replace("qualifying long rests", "qualifying Full Rests").replace(/Archanotech/g, "Arcanotech").replace(/at GM discretion/g, "at the Guide's discretion").replace(/\bGM\b/g, "Guide"))));   // no Long Rest on the sheet, ruled 2026-12-15; Guide, not GM (Todo 146)
    const flagged = [...new Set(c.review.map((r) => FLAG_FIELD[r.split(" ")[0]]).filter(Boolean))];
    flagged.forEach((f) => check(`T4 ${key}: the Guide's ${f} wording "${c.pdf_text[f]}" is on the card`, desc.includes(c.pdf_text[f])));
    if (!flagged.length) check(`T4 ${key}: an unflagged spell adds no wording line`, !desc.includes("Guide wording"));
    if (c.key_status !== "carried_over" || c.update.effect_changed) check(`T5 ${key}: notes are not blank`, (TRANS[e.notes_key] || "").trim() !== "");
    if (c.resistance === null) check(`T6 ${key}: an unmapped resistance is blank, never None`, e.resistance === "");
  });
});
["select_sep_retired_spells-u", "spell_cast_full_scene-u", "spell_cast_one_minute-u", "spell_range_self_or_engaged-u", "spell_type_petition-u"].forEach((k) => check(`T7 ${k} exists`, TRANS[k] !== undefined));
{
  const keys = Object.keys(TRANS), sorted = keys.slice().sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  check("T8 translation.json stays alphabetical and unique", JSON.stringify(keys) === JSON.stringify(sorted) && new Set(keys).size === keys.length);
}

/* ── W. worker ───────────────────────────────────────────────────────── */
{
  const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
  const code = strip(worker);
  const decl = [...code.matchAll(/const spellReconcileLive = new Set\(([^)]*)\);/g)];
  eq("W1 spellReconcileLive is declared once", decl.length, 1);
  const listed = decl.length ? [...decl[0][1].matchAll(/"(magic_\w+)"/g)].map((x) => x[1]).sort() : null;
  eq("W2 it holds exactly the schools this delivery turns on (LIVE in this test)", listed, LIVE.slice().sort());
  const at = (re) => { const m = code.search(re); return m < 0 ? Infinity : m; };
  check("W3 spellReconcileLive is declared before the reconcile pass", at(/const spellReconcileLive\b/) < at(/const reconcileSpellPresets\b/));
  check("W4 the pass skips a row whose school is not live", /if \(!ident \|\| !spellReconcileLive\.has\(ident\.school\)\) \{ after \+= storedXp; return; \}/.test(code));
  check("W5 resolveSpellTarget treats a retired spell as gone in both lookups", /spellDataMap\[cur\.school\]\?\.\[cur\.key\] && !spellDataMap\[cur\.school\]\[cur\.key\]\.retired/.test(code) && /spellDataMap\[s\]\[cur\.key\] && !spellDataMap\[s\]\[cur\.key\]\.retired/.test(code));
  check("W6 spellPresetBase builds no key from a blank cast, duration, range or type",
    ["cast", "duration", "range", "type"].every((f) => new RegExp(`data\\.${f}\\s+\\? \`spell_${f}_\\$\\{data\\.${f}\\}-u\`\\s+: ""`).test(code)));
}

/* ── Z. deferred ─────────────────────────────────────────────────────── */
check("Z1 no spell declares damage2 yet", !/\bdamage2(_type|_label_key)?:/.test(html.slice(start, end)));

if (fails.length) {
  say(`FAIL — ${fails.length} check(s):`);
  fails.slice(0, 60).forEach((f) => say("  " + f));
  if (fails.length > 60) say(`  … and ${fails.length - 60} more`);
  process.exit(1);
}
say(`PASS — ${nLive} Guide spells and ${nRetired} retired spells are in spellDataMap, the ten selects list them, every key resolves, and the reconcile pass is held for ${schools.length - LIVE.length} of ${schools.length} schools.`);
