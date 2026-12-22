#!/usr/bin/env node
/*
 * Ghost of Arcadia — Home District (Todo 75, Volume II Lifestyles, ruled by Kameron 2026-12-22).
 *
 * The book gives a Bonus Die on Navigate and Streetwise while the character operates in their Home District.
 * The sheet cannot know where the character is, and Bonus Dice are added after the roll with the Bonus/Penalty
 * chat button, so the sheet records the district and the two roll cards name it.
 *
 * An empty roll template property still prints its row (Roll20 forum, 2023), so the card property must be absent
 * when no district is chosen. The worker writes the whole {{homedistrict=...}} property into home_district_roll,
 * or nothing, and the two roll strings carry @{home_district_roll}.
 *
 * Executes the worker and fires the real change:home_district watcher and the on-open initLifestylePresets.
 *
 * Usage: node test_home_district.js ghost_of_arcadia.html
 */
const fs = require("fs"), nodePath = require("path");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const raw = fs.readFileSync(htmlPath, "utf8");
const js = raw.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const TRANS = JSON.parse(fs.readFileSync(nodePath.join(nodePath.dirname(htmlPath), "translation.json"), "utf8"));

let STORE = {};
const HANDLERS = {};
const on = (ev, fn) => String(ev).split(/\s+/).forEach((e) => { (HANDLERS[e] = HANDLERS[e] || []).push(fn); });
const getAttrs = (keys, cb) => { const o = {}; keys.forEach((k) => { o[k] = STORE[k] !== undefined ? STORE[k] : ""; }); cb(o); };
const setAttrs = (obj, opt, cb) => { Object.assign(STORE, obj); const d = typeof opt === "function" ? opt : cb; if (typeof d === "function") d(); };
Object.assign(globalThis, { on, getAttrs, setAttrs, getSectionIDs: (s, cb) => cb([]), getTranslationByKey: (k) => TRANS[k] || false, generateRowID: () => "-r", removeRepeatingRow: () => {} });

const fails = [];
const eq = (g, w, what) => { if (JSON.stringify(g) !== JSON.stringify(w)) fails.push(`${what}: got ${JSON.stringify(g)} want ${JSON.stringify(w)}`); };

const _log = console.log; console.log = () => {};
let mod;
try { mod = new Function(js + "\nreturn { districtDataMap, initLifestylePresets: typeof initLifestylePresets === 'function' ? initLifestylePresets : null };")(); }
catch (e) { console.log = _log; console.log("FAIL — worker threw at load:\n  " + e.message); process.exit(1); }

const keys = Object.keys(mod.districtDataMap);
const fire = (v) => { STORE.home_district = v; (HANDLERS["change:home_district"] || []).forEach((h) => h({ sourceAttribute: "home_district", newValue: v })); return STORE.home_district_roll; };

/* Worker. */
eq((HANDLERS["change:home_district"] || []).length, 1, "one change:home_district watcher");
eq(fire("midlight"), "{{homedistrict=Midlight: Bonus Die while there}}", "Midlight writes the whole card property, translated");
eq(fire("merchants_row"), "{{homedistrict=Merchant's Row: Bonus Die while there}}", "an apostrophe in the name survives");
eq(fire(""), "", "no Home District writes nothing, so the card row is absent");
eq(fire("not_a_district"), "", "an unknown value writes nothing");
for (const k of keys) { const r = fire(k); if (!/^\{\{homedistrict=[^{}|]+\}\}$/.test(r)) fails.push(`${k}: malformed property ${JSON.stringify(r)}`); }
STORE = { home_district: "veilcrest", home_district_roll: "" };
mod.initLifestylePresets && mod.initLifestylePresets();
eq(STORE.home_district_roll, "{{homedistrict=Veilcrest: Bonus Die while there}}", "on open, a stored district rewrites the property (it holds translated text)");

/* Markup. */
const stripped = raw.replace(/<!--[\s\S]*?-->/g, "");
const sel = stripped.match(/<select name="attr_home_district"[\s\S]*?<\/select>/)?.[0] || "";
const vals = [...sel.matchAll(/<option value="([^"]*)"/g)].map((m) => m[1]);
eq(vals[0], "", "the first option is the empty No Home District");
eq(vals.slice(1).slice().sort(), keys.slice().sort(), "the options are exactly the districtDataMap keys");
const labels = vals.slice(1).map((k) => (TRANS[`district_${k}-u`] || "").toLowerCase());
eq(labels, labels.slice().sort(), "the options are alphabetical by district name");
eq((stripped.match(/name="attr_home_district"/g) || []).length, 1, "attr_home_district declared once");
eq((stripped.match(/<input type="hidden" name="attr_home_district_roll" value=""\/>/g) || []).length, 1, "attr_home_district_roll declared once, hidden, default empty");
for (const sk of ["navigate", "streetwise"]) {
  const btn = stripped.match(new RegExp(`<button type="roll" name="roll_${sk}_mdr_check" value="([^"]*)"`))?.[1] || "";
  eq(btn.includes("&{template:coc-1}") && btn.includes("@{home_district_roll}"), true, `the ${sk} roll card carries @{home_district_roll}`);
}
const others = (stripped.match(/@\{home_district_roll\}/g) || []).length;
eq(others, 2, "only Navigate and Streetwise carry the Home District property");
const tpl = raw.match(/<rolltemplate class="sheet-rolltemplate-coc-1">([\s\S]*?)<\/rolltemplate>/)?.[1] || "";
eq(/\{\{#homedistrict\}\}[\s\S]*\{\{homedistrict\}\}[\s\S]*\{\{\/homedistrict\}\}/.test(tpl), true, "coc-1 prints the Home District row only when the property is present");
/* Themed help and bold card text (Kameron's sandbox, 2026-12-22): a title attribute is drawn by the browser and ignores the
   sheet theme, so the help uses the skill-notes bubble; the card value is bold like the Result line. */
const rowHtml = stripped.match(/<div class="ls-label-cell ls-label-wide">[\s\S]*?<select name="attr_home_district"/)?.[0] || "";
eq(/<div class="sheet-skill-tooltip has-notes">\s*<span class="skill-label" data-i18n="home_district-u">[\s\S]*<div class="sheet-tooltip-bubble[^"]*">[\s\S]*data-i18n="home_district_title-u"/.test(rowHtml), true, "the help is the themed skill-notes bubble on the label");
eq(/title=|data-i18n-title=/.test(rowHtml + (sel.match(/<select[^>]*>/)?.[0] || "")), false, "no browser title tooltip on the label or the select");
eq(/<td class="template_value_bold">\{\{homedistrict\}\}<\/td>/.test(tpl), true, "the card value cell is template_value_bold");
const css = fs.readFileSync(nodePath.join(nodePath.dirname(htmlPath), "ghost_of_arcadia.css"), "utf8");
eq(/\.sheet-rolltemplate-coc-1 td\.sheet-template_value_bold,[^{]*\{\s*font-weight: bold;/.test(css), true, "coc-1 makes template_value_bold bold");
for (const k of ["home_district-u", "home_district_bonus_die-u", "home_district_card-u", "home_district_hint-u", "home_district_none-u", "home_district_title-u"]) {
  eq(!!TRANS[k], true, `${k} exists in translation.json`);
}

console.log = _log;
if (fails.length) { console.log("FAIL\n  " + fails.join("\n  ")); process.exit(1); }
console.log("PASS — Home District: a select of every district, a card property only when one is chosen, on Navigate and Streetwise");
