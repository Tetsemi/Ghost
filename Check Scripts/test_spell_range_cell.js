#!/usr/bin/env node
/* test_spell_range_cell.js — the Range cell of a spell preset row.
 *
 * The cell is 60px wide and the longest ranges ("Short (Allies)", "Self/Engaged") need about 90px, so the readonly input
 * clipped them silently ("Self/Enga"). The cell is now the sheet's preview-plus-bubble pattern: a span clipped with an
 * ellipsis, and the full text in a hover bubble. The pattern has several ways to fail without an error, and none of them is
 * visible to the other checks, so each one is asserted here.
 *
 *   M  markup   one Range cell in the repeating_spellpreset fieldset, built as label + .sheet-skill-tooltip.has-notes
 *               holding a preview div and a bubble div, each with a span named attr_spellpreset_range_mdr; the bubble
 *               class is exactly sheet-tooltip-bubble (the skill- prefixed spelling has no hover rule); no input still
 *               declares the attr; the manual Range input is untouched
 *   C  css      the wrapper does not clip (overflow: hidden would cut the bubble off), the preview and its span clip with
 *               an ellipsis, the bubble is anchored right and out-ranks the generic left-anchored bubble, and the rules sit
 *               in the spell block section
 *   E  worker   spellPresetBase writes a non-empty range for every spell: the translated label, or ONE space when the Guide
 *               gave no mappable range (Roll20 may not re-render a span set to "")
 *
 * Comment-stripped HTML and CSS are used for every assertion.
 * Usage: node test_spell_range_cell.js ghost_of_arcadia.html [ghost_of_arcadia.css]
 */
const fs = require("fs");
const path = require("path");
const say = console.log.bind(console);

const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const cssPath = process.argv[3] || path.join(path.dirname(htmlPath), "ghost_of_arcadia.css");
const rawHtml = fs.readFileSync(htmlPath, "utf8").replace(/\r\n/g, "\n");
const rawCss = fs.readFileSync(cssPath, "utf8").replace(/\r\n/g, "\n");
const TRANS = JSON.parse(fs.readFileSync(path.join(path.dirname(htmlPath), "translation.json"), "utf8"));

const stripJs = (js) => js.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const stripCss = (css) => css.replace(/\/\*[\s\S]*?\*\//g, "");
const stripHtml = (h) => h.replace(/<!--[\s\S]*?-->/g, "");

const fails = [];
const check = (name, ok, detail) => { if (!ok) fails.push(`${name}${detail ? ` — ${detail}` : ""}`); };
const eq = (name, got, want) => check(name, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);

const worker = rawHtml.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const markupOnly = stripHtml(rawHtml.replace(/<script type="text\/worker">[\s\S]*?<\/script>/, ""));
const css = stripCss(rawCss);

/* ── M. markup ───────────────────────────────────────────────────────── */
{
  const fsStart = markupOnly.indexOf('<fieldset class="repeating_spellpreset">');
  const fsEnd = fsStart < 0 ? -1 : markupOnly.indexOf("</fieldset>", fsStart);
  check("M0 the repeating_spellpreset fieldset is found", fsStart >= 0 && fsEnd > fsStart);
  const fsHtml = fsStart >= 0 ? markupOnly.slice(fsStart, fsEnd) : "";

  const cells = [...fsHtml.matchAll(/^(\t*)<div class="sheet-spellblock-row spell-range">([\s\S]*?)\n\1<\/div>/gm)];
  eq("M1 exactly one Range cell inside the preset fieldset", cells.length, 1);
  const cell = cells.length ? cells[0][2] : "";
  check("M2 the cell keeps its Range label", /<label data-i18n="spell_range-u">Range<\/label>/.test(cell));
  check("M3 a .sheet-skill-tooltip.has-notes wrapper holds the preview and the bubble",
    /<div class="sheet-skill-tooltip has-notes">\s*<div class="sheet-skill-tooltip-preview">[\s\S]*?<\/div>\s*<div class="sheet-tooltip-bubble">[\s\S]*?<\/div>\s*<\/div>/.test(cell));
  eq("M4 two spans named attr_spellpreset_range_mdr (preview and bubble)", (cell.match(/<span name="attr_spellpreset_range_mdr"><\/span>/g) || []).length, 2);
  check("M5 the preview span is inside the preview div and the bubble span inside the bubble div",
    /<div class="sheet-skill-tooltip-preview"><span name="attr_spellpreset_range_mdr"><\/span><\/div>/.test(cell)
    && /<div class="sheet-tooltip-bubble"><span name="attr_spellpreset_range_mdr"><\/span><\/div>/.test(cell));
  check("M6 the bubble is not given the skill- prefixed class, which has no hover rule", !/sheet-skill-tooltip-bubble/.test(cell));
  check("M7 the cell holds no button, so the positioned wrapper cannot swallow an action button", !/<button/.test(cell));

  check("M8 no input still declares attr_spellpreset_range_mdr", !/<input[^>]*name="attr_spellpreset_range_mdr"/.test(markupOnly));
  check("M9 the manual Range input is untouched and editable",
    /<input type="text" name="attr_spell_range_mdr" placeholder="Short" data-i18n-placeholder="short-u"\/>/.test(markupOnly));
}

/* ── C. css ──────────────────────────────────────────────────────────── */
{
  const rules = [];
  const re = /([^{}]+)\{([^{}]*)\}/g;
  let m;
  while ((m = re.exec(css))) rules.push({ sel: m[1].trim().replace(/\s+/g, " "), body: m[2], at: m.index });
  const P = ".ui-dialog .tab-content .charsheet .sheet-spellblock-row.spell-range";
  const rule = (sel) => rules.filter((r) => r.sel === sel);
  const one = (name, sel) => { const r = rule(sel); eq(`${name} one rule for ${sel.replace(P, "…")}`, r.length, 1); return r[0] || { sel, body: "", at: -1 }; };
  const has = (body, prop, val) => new RegExp(`(^|[;\\s])${prop}\\s*:\\s*${val}\\s*(;|$)`).test(body.trim() + ";");

  const wrap = one("C1", `${P} .sheet-skill-tooltip`);
  check("C1 the wrapper is a flex row that fills the cell and may shrink", has(wrap.body, "display", "flex") && has(wrap.body, "width", "100%") && has(wrap.body, "min-width", "0"));
  check("C1 the wrapper does NOT clip: overflow: hidden would cut the hover bubble off", !/overflow\s*:/.test(wrap.body));
  check("C1 the wrapper is one row high", has(wrap.body, "height", "var\\(--cs_row_height\\)"));

  const prev = one("C2", `${P} .sheet-skill-tooltip-preview`);
  check("C2 the preview shrinks and clips", has(prev.body, "flex", "1 1 0") && has(prev.body, "min-width", "0") && has(prev.body, "overflow", "hidden"));

  const span = one("C3", `${P} .sheet-skill-tooltip-preview span`);
  check("C3 the preview span clips with an ellipsis on one line",
    has(span.body, "display", "block") && has(span.body, "overflow", "hidden") && has(span.body, "white-space", "nowrap") && has(span.body, "text-overflow", "ellipsis"));

  const bub = one("C4", `${P} .sheet-tooltip-bubble`);
  check("C4 the bubble is anchored to the right edge", has(bub.body, "right", "0") && has(bub.body, "left", "auto"));
  check("C4 the bubble is sized to its text", has(bub.body, "width", "max-content") && has(bub.body, "min-width", "0") && /max-width\s*:\s*\d+px/.test(bub.body));
  one("C4 the arrow before", `${P} .sheet-skill-tooltip .sheet-tooltip-bubble::before`);
  one("C4 the arrow after", `${P} .sheet-skill-tooltip .sheet-tooltip-bubble::after`);

  /* The relationship, not the existence: the generic bubble is left-anchored, and ours must out-rank it or the bubble
     renders off the right edge of the sheet. Specificity counted as classes and attribute selectors. */
  const spec = (sel) => (sel.replace(/::?[\w-]+/g, "").match(/\.[\w-]+|\[[^\]]+\]/g) || []).length;
  const GEN = ".ui-dialog .tab-content .charsheet .sheet-skill-tooltip .sheet-tooltip-bubble";
  check("C5 the generic bubble rule is still the one this cell overrides", rule(GEN).length === 1);
  check("C5 the bubble rule out-ranks the generic bubble rule", spec(`${P} .sheet-tooltip-bubble`) > spec(GEN), `${spec(`${P} .sheet-tooltip-bubble`)} vs ${spec(GEN)}`);
  check("C5 the arrow rules out-rank the generic arrow rules", spec(`${P} .sheet-skill-tooltip .sheet-tooltip-bubble::before`) > spec(`${GEN}::before`));

  /* placement: inside the spell block section, between the type cell and the toggle cell rules */
  const typeAt = (rule(".ui-dialog .tab-content .charsheet .sheet-spellblock-row.spell-type")[0] || { at: -1 }).at;
  const toggleAt = (rule(".ui-dialog .tab-content .charsheet .sheet-spellblock-row.sheet-toggle-wrapper")[0] || { at: -1 }).at;
  const mine = [wrap, prev, span, bub].map((r) => r.at);
  check("C6 the Range rules sit in the spell block section (after the type cell rule, before the toggle cell rule)",
    typeAt > 0 && toggleAt > 0 && mine.every((a) => a > typeAt && a < toggleAt), JSON.stringify({ typeAt, toggleAt, mine }));
}

/* ── E. worker ───────────────────────────────────────────────────────── */
{
  const noop = () => {};
  Object.assign(globalThis, { on: noop, getAttrs: noop, setAttrs: noop, getSectionIDs: noop, removeRepeatingRow: noop, generateRowID: () => "-r1", getTranslationByKey: (k) => TRANS[k] });
  let W;
  try { W = new Function(worker + "\nreturn { spellDataMap, spellPresetBase };")(); }
  catch (e) { say(`FAIL — worker threw at load: ${e.message}`); process.exit(1); }

  let nLive = 0, nBlank = 0, nRetired = 0;
  const bad = [];
  Object.keys(W.spellDataMap).forEach((school) => {
    Object.keys(W.spellDataMap[school]).forEach((key) => {
      const e = W.spellDataMap[school][key];
      let base;
      try { base = W.spellPresetBase(school, key); } catch (err) { bad.push(`${school}::${key} threw ${err.message}`); return; }
      const got = base.spellpreset_range_mdr;
      if (e.retired) nRetired++; else nLive++;
      if (typeof got !== "string" || got === "") { bad.push(`${school}::${key} range is ${JSON.stringify(got)}`); return; }
      if (!e.range) {
        if (!e.retired) nBlank++;
        if (got !== " ") bad.push(`${school}::${key} has no range and wrote ${JSON.stringify(got)}, not one space`);
        return;
      }
      const want = TRANS[`spell_range_${e.range}-u`];
      if (!want) bad.push(`${school}::${key} range ${e.range} has no translation`);
      else if (got !== want) bad.push(`${school}::${key} wrote ${JSON.stringify(got)}, not ${JSON.stringify(want)}`);
    });
  });
  check("E1 every spell writes a non-empty range: its label, or one space when there is none", bad.length === 0, bad.slice(0, 5).join("; "));
  check("E2 the live catalog has spells with no mappable range (otherwise the blank case is untested)", nBlank > 0, `blank ${nBlank}`);
  check("E3 spells were counted", nLive > 200 && nRetired > 100, `live ${nLive}, retired ${nRetired}`);
  var counts = { nLive, nBlank, nRetired };
}

if (fails.length) {
  say(`FAIL — ${fails.length} check(s):`);
  fails.slice(0, 60).forEach((f) => say("  " + f));
  if (fails.length > 60) say(`  … and ${fails.length - 60} more`);
  process.exit(1);
}
say(`PASS — the Range cell is a clipped preview plus a right-anchored hover bubble, its CSS out-ranks the generic bubble and does not clip it, and all ${counts.nLive + counts.nRetired} spells write a non-empty range (${counts.nBlank} live blank ones as one space)`);
