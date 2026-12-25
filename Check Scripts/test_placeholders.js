#!/usr/bin/env node
/*
 * Ghost of Arcadia — one style for an empty dropdown's placeholder (design reuse review D10, ruled by Kameron 2026-12-22).
 *
 * The placeholder is the first option of a select when it holds nothing ("" or "0"). Ruled style: "— Select <thing> —",
 * with the short "— <thing> —" where a dropdown is too narrow for it (zones, districts, spell schools, the Training Facility
 * group, MedTech and Strain, the Ledger XP option, Spells Type and School, the Background lock, the Contacts level), and a
 * bare "—" in the 40px cyberlimb Side. "── Label ──" stays the separator style inside a list (sheet-lessons.md), and the old
 * "--- select item ---", "-- X --" and bare "Skill" forms are gone.
 *
 *   S1  every placeholder reads "— <words> —" or "—"
 *   S2  every placeholder has a data-i18n key, and its fallback text in the HTML equals the translation
 *   S3  every separator option ("── Label ──") has a select_sep_* key and matching fallback text; the career selects' group headers are
 *       separators (Todo 107: the older "— Arcane Career —" keys are gone)
 *   S4  the Primary Arcane School select's placeholder (value @{none}) has its own key in the placeholder style, not a career header's
 *
 * Usage: node test_placeholders.js ghost_of_arcadia.html
 */
const fs = require("fs"), nodePath = require("path");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const raw = fs.readFileSync(htmlPath, "utf8").replace(/\r/g, "");
const TRANS = JSON.parse(fs.readFileSync(nodePath.join(nodePath.dirname(htmlPath), "translation.json"), "utf8"));
const html = raw.replace(/<script type="text\/worker">[\s\S]*?<\/script>/, "").replace(/<rolltemplate[\s\S]*?<\/rolltemplate>/g, "");
const fails = [];
const STYLE = /^— \S(.*\S)? —$|^—$/;
let n = 0;
for (const m of html.matchAll(/<select([^>]*)>\s*<option value="(|0)"([^>]*)>([^<]*)<\/option>/g)) {
	n++;
	const name = (m[1].match(/name="attr_([^"]+)"/) || [])[1] || "(unnamed)";
	const key = (m[3].match(/data-i18n="([^"]+)"/) || [])[1];
	const fallback = m[4].trim();
	if (!key) { fails.push(`S2: ${name}: the placeholder "${fallback}" has no data-i18n key`); continue; }
	const text = TRANS[key];
	if (text === undefined) { fails.push(`S2: ${name}: ${key} is not in translation.json`); continue; }
	if (!STYLE.test(text)) fails.push(`S1: ${name}: ${key} reads "${text}", not "— Select <thing> —", "— <thing> —" or "—"`);
	if (fallback !== text) fails.push(`S2: ${name}: the HTML says "${fallback}" but ${key} is "${text}"`);
}

/* ── S3 ── */
const unescape = (t) => t.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"');
let seps = 0;
for (const m of html.matchAll(/<option([^>]*)>([^<]*)<\/option>/g)) {
	const fallback = unescape(m[2].trim());
	const key = (m[1].match(/data-i18n="([^"]+)"/) || [])[1];
	const text = key ? TRANS[key] : undefined;
	if (!fallback.startsWith("──") && !(text || "").startsWith("──")) continue;
	seps++;
	if (!key || !/^select_sep_/.test(key)) fails.push(`S3: the separator "${fallback}" has no select_sep_* key (${key || "none"})`);
	else if (text !== fallback) fails.push(`S3: the HTML says "${fallback}" but ${key} is "${text}"`);
}
for (const k of ["career_select_arcane_header-u", "career_select_core_header-u", "career_select_specialist_header-u"]) {
	if (k in TRANS || html.includes(`"${k}"`)) fails.push(`S3: ${k} is still in use; the career headers are select_sep_* separators (Todo 107)`);
}
const careerSeps = [...html.matchAll(/<option value="(1A|1S|2A|2S|2P)" data-i18n="(select_sep_[a-z_]+-u)">/g)].map((m) => m[1]);
if (careerSeps.join(" ") !== "1A 1S 2A 2S 2P") fails.push(`S3: the career selects' five group headers should be separators, found ${careerSeps.join(" ") || "none"}`);
/* ── S4 ── */
const arcane = html.match(/<select name="attr_primary_arcane_career"[^>]*>\s*<option value="@\{none\}" data-i18n="([^"]+)">([^<]*)<\/option>/);
if (!arcane) fails.push("S4: the Primary Arcane School select no longer opens with its @{none} placeholder");
else if (!/_placeholder-u$/.test(arcane[1]) || !STYLE.test(TRANS[arcane[1]] || "") || TRANS[arcane[1]] !== arcane[2].trim())
	fails.push(`S4: the Primary Arcane School placeholder uses ${arcane[1]} ("${TRANS[arcane[1]]}", HTML "${arcane[2].trim()}")`);
if (seps < 60) fails.push(`only ${seps} separators found; the pattern no longer matches the markup`);
if (n < 200) fails.push(`only ${n} placeholders found; the pattern no longer matches the markup`);
if (fails.length) { fails.forEach((f) => console.log("FAIL - " + f)); process.exit(1); }
console.log(`PASS - ${n} dropdown placeholders in the em-dash style and ${seps} separators, each with its key and matching fallback text`);
