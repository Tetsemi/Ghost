#!/usr/bin/env node
/*
 * Ghost of Arcadia — Possessions tab restructure (ruled 2026-08-18, shipped 2026-12-09).
 *
 * The free-form Cash fields (`attr_cash`, `attr_spending_level`) were retired on the ruling that the
 * Money Ledger is the sole record of credits; `attr_assets` stays as a plain description textarea.
 * The tab is now four stacked collapsible sections: Items w/Applications, Items, Possessions
 * (two 200px textareas), Assets (one). Attr names are untouched (the `posessions` spelling is baked
 * into stored data) and the Money Ledger now lives on the Lifestyle tab.
 *
 * Usage: node test_possessions.js ghost_of_arcadia.html [css] [translation.json]
 */
const fs = require("fs");
const path = require("path");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const cssPath = process.argv[3] || htmlPath.replace(/\.html$/, ".css");
const trPath = process.argv[4] || path.join(path.dirname(htmlPath), "translation.json");
const raw = fs.readFileSync(htmlPath, "utf8");
const css = fs.readFileSync(cssPath, "utf8");
const TR = JSON.parse(fs.readFileSync(trPath, "utf8"));
const trRaw = fs.readFileSync(trPath, "utf8");
const fails = [];
const bad = (m) => fails.push(m);
const eq = (g, w, what) => { if (g !== w) bad(`${what}: got ${JSON.stringify(g)} want ${JSON.stringify(w)}`); };
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

const a = raw.indexOf('class="sheet-tab-content sheet-inventory"');
const b = raw.indexOf('class="sheet-tab-content sheet-backstory"');
if (a < 0 || b < a) { console.log("FAIL — the Possessions tab was not found"); process.exit(1); }
const tab = raw.slice(a, b);

/* ── 1. the Cash fields are gone from the whole sheet ────────────────── */
["attr_cash", "attr_spending_level"].forEach((n) => {
  if (raw.includes(`name="${n}"`)) bad(`${n} is still declared`);
});
const worker = strip(raw.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1]);
if (/["'`]cash["'`]|["'`]spending_level["'`]|attr_cash|attr_spending_level/.test(worker)) bad("worker code still reads or writes cash / spending_level");
["spendinglevel-u", "cash-u", "cashandassets-u", "gearandpossessions-u"].forEach((k) => {
  if (TR[k] !== undefined) bad(`translation key ${k} is retired but still present`);
});
["data-i18n=\"spendinglevel-u\"", "data-i18n=\"cash-u\"", "data-i18n=\"cashandassets-u\"", "data-i18n=\"gearandpossessions-u\""].forEach((k) => {
  if (raw.includes(k)) bad(`markup still uses retired ${k}`);
});
if (/Assests/.test(trRaw) || /Assests/.test(raw)) bad('the "Assests" typo is still present');
eq(TR["assets-u"], "Assets", "assets-u"); eq(TR["possessions-u"], "Possessions", "possessions-u");
eq(TR["inventory-u"], "Possessions", "the tab button label (inventory-u) reads Possessions");
if (!/name="act_inventory" data-i18n="inventory-u"/.test(raw)) bad("the tab button must keep its act_inventory name and inventory-u key (only the label value changed)");
if (!/class="sheet-tab-content sheet-inventory"/.test(raw)) bad("the stored tab class changed; characters saved on this tab would open blank");

/* ── 2. four stacked collapsibles in the ruled order ─────────────────── */
const sections = [...tab.matchAll(/<div class="sheet-colrow sheet-inventory-collapsible">\s*<input type="checkbox" class="sheet-top-collapse" id="(\w+)" name="attr_(\w+)" value="1"\/>\s*<h4 class="sheet-section-head-collapsible">\s*<span data-i18n="([\w-]+)"[^>]*>([^<]*)<\/span>\s*<label class="sheet-top-collapse-hit" for="(\w+)"/g)];
eq(JSON.stringify(sections.map((m) => m[3])), JSON.stringify(["items-appl-u", "items-u", "possessions-u", "assets-u"]), "sections in order");
sections.forEach((m) => { eq(m[1], m[2], `collapse id matches attr (${m[3]})`); eq(m[5], m[1], `label for= matches id (${m[3]})`); if (!TR[m[3]]) bad(`header key ${m[3]} missing`); });
eq(JSON.stringify(sections.map((m) => m[2])),
  JSON.stringify(["inventory_items_appl_collapse", "inventory_items_collapse", "inventory_possessions_collapse", "inventory_assets_collapse"]), "collapse attr names");
if (sections.length !== 4) { console.log("FAIL —\n  " + fails.join("\n  ") + "\n  cannot locate the four sections, remaining checks skipped"); process.exit(1); }
const secEnd = (i) => (i + 1 < sections.length ? sections[i + 1].index : tab.length);
const body = (i) => tab.slice(sections[i].index, secEnd(i));
if (!body(2).includes("sheet-gear-flex")) bad("Possessions section must use the .sheet-gear-flex stack");
eq((body(2).match(/<textarea/g) || []).length, 2, "Possessions holds exactly two textareas");
["attr_gear_and_posessions", "attr_gear_and_posessions1"].forEach((n) => { if (!body(2).includes(`name="${n}"`)) bad(`${n} is not in the Possessions section (its misspelling is stored data and stays)`); });
eq((body(3).match(/<textarea/g) || []).length, 1, "Assets holds exactly one textarea");
if (!body(3).includes('name="attr_assets"')) bad("attr_assets is not in the Assets section");
eq((raw.match(/name="attr_assets"/g) || []).length, 1, "attr_assets declared once");
eq((raw.match(/name="attr_gear_and_posessions"/g) || []).length, 1, "attr_gear_and_posessions declared once");
eq((raw.match(/name="attr_gear_and_posessions1"/g) || []).length, 1, "attr_gear_and_posessions1 declared once");
/* nothing from the old two-column layout survives, and the Money Ledger is not back here */
if (tab.includes("sheet-2colrow") || tab.includes("sheet-cash-")) bad("the old two-column Cash layout survives in the tab");
if (tab.includes("repeating_moneyledger")) bad("the Money Ledger is on the Possessions tab again");
const d = tab.match(/<div/g).length, e = tab.match(/<\/div>/g).length;
eq(e, d, "div balance of the tab (closings vs openings)");

/* ── 3. CSS: stacked, 200px, retired rules gone, collapse rules scoped ── */
if (!/\.sheet-gear-flex\s*\{[^}]*flex-direction:\s*column/.test(css)) bad(".sheet-gear-flex is not a column");
if (/\.sheet-gear-flex\s*\{[^}]*flex-direction:\s*row/.test(css)) bad(".sheet-gear-flex still flows as a row");
if (/\.sheet-cash-/.test(css)) bad("orphaned .sheet-cash-* CSS remains");
if (!/\.sheet-gear-textarea\s*\{[^}]*height:\s*200px/.test(css)) bad(".sheet-gear-textarea is not 200px tall");
if (!/\.sheet-gear-textarea\s*\{[^}]*width:\s*100%/.test(css)) bad(".sheet-gear-textarea is not full width");
/* One shared collapse rule since 2026-12-22 (design reuse review D6); test_collapse.js checks that it reaches every section. */
if (!/\.sheet-tab-content input\.sheet-top-collapse:checked ~ \.sheet-section-body\s*\{\s*display:\s*none/.test(css)) bad("the shared collapse rule is missing");

if (fails.length) { console.log("FAIL —\n  " + fails.join("\n  ")); process.exit(1); }
console.log("PASS — Possessions: four stacked collapsible sections in the ruled order, the Cash fields and their keys and CSS retired, the stored attr and tab names untouched, the typo gone.");
