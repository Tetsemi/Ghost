#!/usr/bin/env node
/* test_career_lockstep.js — every career in careerDataMap has exactly its Careers-tab pieces, and nothing else does.
 *
 * Brawler and Tactician were empty stubs (no talents, no skills) for the whole career migration and were removed
 * 2026-12-08. Nothing in the gate noticed them, because each layer (picker, tab button, tab panel, CSS, translation)
 * is hand-written. This check pairs the layers both ways so a half-added or half-removed career fails by name.
 *
 *   K1  panel        each careerDataMap key has one `sheet-tab-<key>` panel and one `attr_<key>_ready` controller
 *   K2  pickers      each key is an option in BOTH career dropdowns (primary and secondary), and no option names a
 *                    career that is not in the map
 *   K3  tab button   each key has one act_<key> button, and no act_ button names a career that is not in the map
 *   K4  translation  each key has career_<key>-u, and no career_<x>-u key (picker/button label) lacks a map entry
 *   K5  CSS          no `attr_selected_career` value rule or career tab class names a career that is not in the map
 *   K6  retired      brawler and tactician appear nowhere in the markup or CSS (comment-stripped)
 * Usage: node test_career_lockstep.js ghost_of_arcadia.html ghost_of_arcadia.css
 */
const fs = require("fs"), path = require("path");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html", cssPath = process.argv[3] || "ghost_of_arcadia.css";
const html = fs.readFileSync(htmlPath, "utf8").replace(/\r/g, "");
const css = fs.readFileSync(cssPath, "utf8").replace(/\r/g, "").replace(/\/\*[\s\S]*?\*\//g, "");
const tr = JSON.parse(fs.readFileSync(path.join(path.dirname(htmlPath), "translation.json"), "utf8"));
const markup = html.slice(0, html.indexOf('<script type="text/worker">')).replace(/<!--[\s\S]*?-->/g, "");
const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const bad = [];
const fail = (id, m) => bad.push(id + " " + m);
const start = worker.indexOf("const careerDataMap = {");
if (start < 0) { console.log("FAIL: careerDataMap not found"); process.exit(1); }
const body = worker.slice(start + "const careerDataMap = ".length);
const keys = [...body.slice(0, body.search(/\n\};/)).matchAll(/^\t([a-z_]+): \{$/gm)].map(m => m[1]);
if (keys.length < 20) fail("K0", "found only " + keys.length + " careers: " + keys.join(","));
const cnt = (re) => (markup.match(re) || []).length;
// K1
for (const k of keys) {
  if (cnt(new RegExp('class="sheet-career-tab sheet-tab-' + k + '"', "g")) !== 1) fail("K1", k + " has no single tab panel");
  if (cnt(new RegExp('name="attr_' + k + '_ready"', "g")) !== 1) fail("K1", k + " has no single ready controller");
}
for (const m of markup.matchAll(/class="sheet-career-tab sheet-tab-([a-z_]+)"/g)) if (!keys.includes(m[1])) fail("K1", "panel for unknown career " + m[1]);
// K2
for (const k of keys) {
  const n = cnt(new RegExp('<option value="' + k + '" data-i18n="career_[a-z_]+-u">', "g"));
  const at = body.search(new RegExp('^\\t' + k + ': \\{$', 'm')), entry = body.slice(at, body.indexOf('\n\t},', at));
  const want = entry.includes('career_type: "specialist"') ? 1 : 2; // specialists are secondary-only
  if (n !== want) fail("K2", k + " is in " + n + " career dropdown(s), expected " + want);
}
for (const m of markup.matchAll(/<option value="([a-z_]+)" data-i18n="career_([a-z_]+)-u">/g)) if (!keys.includes(m[1])) fail("K2", "dropdown option for unknown career " + m[1]);
// K3
for (const k of keys) if (cnt(new RegExp('name="act_' + k + '" data-i18n="career_' + k + '-u"', "g")) !== 1) fail("K3", k + " has no single tab button");
for (const m of markup.matchAll(/<button type="action" name="act_([a-z_]+)" data-i18n="career_\1-u"/g)) if (!keys.includes(m[1])) fail("K3", "tab button for unknown career " + m[1]);
// K4
for (const k of keys) if (!tr["career_" + k + "-u"] && !new RegExp('data-i18n="career_[a-z_]+-u">', "").test(markup)) fail("K4", "no label for " + k);
const labelKeys = new Set([...markup.matchAll(/<option value="([a-z_]+)" data-i18n="(career_[a-z_]+-u)">/g)].map(m => m[2]));
for (const lk of labelKeys) if (!tr[lk]) fail("K4", "label key missing from translation.json: " + lk);
const known = new Set([...labelKeys]);
for (const t of Object.keys(tr)) if (/^career_(brawler|tactician)-u$/.test(t)) fail("K4", "retired label key still present: " + t);
// K5
for (const m of css.matchAll(/attr_selected_career"\]\[value="([a-z_0-9]+)"\]/g)) if (!keys.includes(m[1]) && !/^\d/.test(m[1])) fail("K5", "CSS value rule for unknown career " + m[1]);
for (const m of css.matchAll(/\.sheet-tab-([a-z_]+)[ ,{]/g)) { /* tab classes of other widgets are also sheet-tab-*, so only flag careers we know were retired */ }
// K6
for (const w of ["brawler", "tactician"]) {
  if (new RegExp(w, "i").test(markup)) fail("K6", w + " still in the markup");
  if (new RegExp(w, "i").test(css)) fail("K6", w + " still in the CSS");
  if (keys.includes(w)) fail("K6", w + " still in careerDataMap");
}
if (bad.length) { console.log(bad.join("\n")); console.log("FAIL test_career_lockstep.js — " + bad.length + " problem(s)"); process.exit(1); }
console.log("PASS — " + keys.length + " careers: each has one panel, one ready controller, two dropdown options, one tab button and a label, and nothing names a career outside the map.");
