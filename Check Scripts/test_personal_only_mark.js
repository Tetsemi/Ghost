#!/usr/bin/env node
/* The Personal-only T box (Todo 130, asked by Kameron 2026-12-24). A skill trained by neither the Background nor the primary Career (an Ancestry
 * skill pick, the Mundane bonus, a hand tick) can take only Personal and Ledger points (Volume I, Chapter 4, Step 7), so its T box takes the
 * character's ancestry colours: the fill in the ancestry's signature colour and a ring that stands out on the sheet theme. Every character.
 *   P1  executed: recalcSkillPointsRemaining sets <skill>_personal_only for an Ancestry pick, the Mundane bonus and a hand tick, clears it for a
 *       Career or Background skill (with or without an Ancestry pick too) and an untrained one, on new, older and locked characters alike, and
 *       writes only what changed
 *   P2  markup: every Skills tab T box but the Other slots has its flag directly before it and the sheet-trained-box class; the ancestry
 *       controller sits at the top level beside the theme controller
 *   P3  CSS: every sheet theme block sets --cs_anc_mark_ring (dark on a light theme, light on a dark one), every ancestry has a mark palette,
 *       and the rule colours only a flagged box
 * The colours as rendered are checked by render_personal_only_mark.js (headless Chrome, not in the gate).
 * Usage: node test_personal_only_mark.js ghost_of_arcadia.html */
const fs = require("fs");
const path = require("path");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const html = fs.readFileSync(htmlPath, "utf8").replace(/\r/g, "");
const css = fs.readFileSync(path.join(path.dirname(htmlPath), "ghost_of_arcadia.css"), "utf8").replace(/\r/g, "");
const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const say = console.log.bind(console); console.log = () => {};
const fails = [];
const eq = (g, w, what) => { if (JSON.stringify(g) !== JSON.stringify(w)) fails.push(`${what}: got ${JSON.stringify(g)} want ${JSON.stringify(w)}`); };

let S = {};
let writes = [];
Object.assign(globalThis, {
	on() {}, getAttrs: (ks, cb) => cb(Object.fromEntries(ks.map((k) => [k, S[k] !== undefined ? S[k] : ""]))),
	setAttrs: (o, a, b) => { writes.push(Object.keys(o)); for (const k in o) S[k] = String(o[k]); const done = typeof a === "function" ? a : b; if (done) done(); },
	getSectionIDs: (s, cb) => cb([]), getSectionIDsOrdered: (s, cb) => cb([]), removeRepeatingRow() {}, generateRowID: () => "-x",
	getTranslationByKey: (k) => k, getTranslationLanguage: () => "en", setTranslation() {}, startRoll() {}, finishRoll() {},
});
let m;
try { m = new Function(worker + "\nreturn { recalc: recalcSkillPointsRemaining, careerDataMap };")(); }
catch (e) { say("FAIL — worker threw at load:\n  " + e.message); process.exit(1); }

/* ── P1 ── */
const career = "codeweaver";
const base = (extra) => Object.assign({ primary_career: career, skill_pool_split: "1", char_creation_lock: "0",
	computer_use_mdr_checkbox: "1", [`cs_${career}_computer_use_mdr_checkbox`]: "1",   /* Career */
	stealth_mdr_checkbox: "1", bg_stealth_mdr_checkbox: "1",                              /* Background */
	dodge_mdr_checkbox: "1",                                                              /* an Ancestry pick or the Mundane bonus: no Career or Background source */
	swim_mdr_checkbox: "1",                                                               /* a hand tick: no source either */
	electronics_mdr_checkbox: "1", [`cs_${career}_electronics_mdr_checkbox`]: "1"         /* Career and an Ancestry pick: the Career opens the pool */
}, extra);
const marks = () => ["computer_use", "stealth", "dodge", "swim", "electronics", "climb", "navigate"].map((k) => S[`${k}_personal_only`] || "0");
const want = ["0", "0", "1", "1", "0", "0", "0"];
S = base(); m.recalc(); eq(marks(), want, "P1 a new character before the lock: only Dodge and Swim are Personal-only");
S = base({ skill_pool_split: "" }); m.recalc(); eq(marks(), want, "P1 an older character gets the same marks");
S = base({ char_creation_lock: "1" }); m.recalc(); eq(marks(), want, "P1 a locked character gets the same marks");
S = base(); m.recalc(); S.bg_stealth_mdr_checkbox = "0"; m.recalc(); eq(S.stealth_personal_only, "1", "P1 Stealth loses its Background source: its box is marked");
S.dodge_mdr_checkbox = "0"; m.recalc(); eq(S.dodge_personal_only, "0", "P1 Dodge untrained: the mark goes");
writes = []; m.recalc(); eq(writes.flat().filter((k) => /_personal_only$/.test(k)), [], "P1 a run that changes nothing writes no mark");
S = base({ otherskill5_mdr_checkbox: "1" }); m.recalc(); eq(S.otherskill5_personal_only, undefined, "P1 an Other slot is never marked (its ticked box opens the Career and Background pool)");

/* ── P2 ── */
const tab = html.slice(html.indexOf('<div class="sheet-tab-content sheet-skills">'), html.indexOf('<div class="sheet-tab-content sheet-ancestry">'));
const boxes = [...tab.matchAll(/<input type="checkbox"[^>]*name="attr_([a-z0-9_]+)_mdr_checkbox"[^>]*>/g)];
const flagged = [...tab.matchAll(/<div(?: class="sheet-linguist-cell")?><input type="hidden" class="sheet-personal-only" name="attr_([a-z0-9_]+)_personal_only" value="0"\/><input type="checkbox" class="sheet-trained-box" name="attr_([a-z0-9_]+)_mdr_checkbox" value="1"\/><\/div>/g)];
const skills = boxes.map((b) => b[1]).filter((k) => !/^otherskill\d+$/.test(k));
eq(flagged.length, skills.length, `P2 every one of the ${skills.length} Skills tab T boxes (Other slots aside) has its flag directly before it`);
eq(flagged.filter((f) => f[1] !== f[2]).map((f) => f[1]), [], "P2 each flag names its own skill");
eq(boxes.filter((b) => /^otherskill\d+$/.test(b[1]) && /sheet-trained-box/.test(b[0])).length, 0, "P2 the Other slots carry no mark");
eq(/^<input type="hidden" class="sheet-theme-controller" name="attr_theme" value="cyberpunk"\/>\n<!--[^\n]*-->\n<input type="hidden" class="sheet-ancestry-mark-controller" name="attr_showracials"\/>/.test(html.split("\n").slice(1, 5).join("\n")), true,
	"P2 the ancestry controller sits at the top level, just after the theme controller");

/* ── P3 ── */
const live = css.replace(/\/\*[\s\S]*?\*\//g, "");
const themes = { light: "dark", dark: "light", cyberpunk: "light", alteri: "dark", draevi: "dark", feran: "dark", lyranni: "dark", human: "light", khadra: "light", kitsu: "light", veyra: "light" };
Object.entries(themes).forEach(([t, tone]) => {
	const block = (live.match(new RegExp(`\\.sheet-theme-controller\\[value="${t}"\\] ~ \\.sheet-layout,[^{]*\\{([^}]*)\\}`)) || [])[1] || "";
	eq((block.match(/--cs_anc_mark_ring:\s*var\((--cs_anc_mark_\w+)\)/) || [])[1], `--cs_anc_mark_${tone}`, `P3 the ${t} theme rings the box in the ancestry's ${tone} text`);
});
["alteri", "draevi", "feran", "human", "khadra", "kitsu", "lyranni", "veyra"].forEach((a) => {
	const block = (live.match(new RegExp(`\\.sheet-ancestry-mark-controller\\[value="${a}"\\] ~ \\* \\{([^}]*)\\}`)) || [])[1] || "";
	const has = (prop, src) => new RegExp(`--cs_anc_mark_${prop}:\\s*var\\(--as_${a}_${src}\\)`).test(block);
	eq([has("fill", "dc_color"), has("dark", "txt_color_dark"), has("light", "txt_color_light")],
		[true, true, true], `P3 the ${a} mark palette: signature fill, dark and light text`);
});
eq(/input\.sheet-personal-only\[value="1"\] \+ \.sheet-trained-box \{\s*accent-color: var\(--cs_anc_mark_fill, [^)]+\)\);\s*outline: 2px solid var\(--cs_anc_mark_ring, [^)]+\)\);/.test(live), true,
	"P3 the rule fills and rings only a flagged box, with the theme's colours standing in when no ancestry is chosen");

if (fails.length) { say("FAIL (" + fails.length + ")\n  - " + fails.join("\n  - ")); process.exit(1); }
say(`PASS — the Personal-only T box: marks on every character, ${flagged.length} flagged boxes, every theme and ancestry coloured`);
