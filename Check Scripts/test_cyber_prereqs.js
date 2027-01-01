#!/usr/bin/env node
/* test_cyber_prereqs.js — the cyberware prerequisite warning (Todo 189, ruled by Kameron 2026-12-31 and 2027-01-01; Volume II Chapter 12).
 *
 * Executes the whole worker under stub Roll20 globals.
 *
 *   D  data      every Neuralware and Internal entry whose prerequisite text names a Neural Link, a Chip Socket, a Bio-Monitor or an
 *                Auto-Injector Rig carries the matching prerequisites list; the installation-only ones (Dermal Plating Level 2, the Bone
 *                Lacings) carry none; every name in a list is in cyberPrereqDataMap, whose keys are real presets of its section
 *   W  worker    recalcCyberPrereqs flags a row whose prerequisite is not picked in its section and names what is missing, in the
 *                DataMap's order; a picked prerequisite clears it; a typed manual row does not count; a row with no prerequisites and
 *                an empty row read "0"; both sections are checked, across sections (the Blood Infuser's Neural Link)
 *   E  events    the watcher covers both preset fields and both removals, and the on-open init calls it
 *   M  markup    each section's Prerequisites cell has its flag before it, the overflow cell class, the full text, the Missing text and
 *                the help bubble with the full text; the CSS hides and shows them on the flag
 *
 * Usage: node test_cyber_prereqs.js ghost_of_arcadia.html
 */
const fs = require("fs");
const nodePath = require("path");
const say = console.log.bind(console);
console.log = () => {};
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const dir = nodePath.dirname(htmlPath);
const html = fs.readFileSync(htmlPath, "utf8").replace(/\r/g, "");
const css = fs.readFileSync(nodePath.join(dir, "ghost_of_arcadia.css"), "utf8").replace(/\r/g, "");
const TRANS = JSON.parse(fs.readFileSync(nodePath.join(dir, "translation.json"), "utf8"));
const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const markup = html.slice(0, html.indexOf('<script type="text/worker">')).replace(/<!--[\s\S]*?-->/g, "");
const fails = [];
const check = (name, ok, detail) => { if (!ok) fails.push(`${name}${detail ? ` — ${detail}` : ""}`); };
const eq = (name, got, want) => check(name, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);

let SECTIONS = {}, STORE = {};
const HANDLERS = [];
let CAPTURE = null;
const on = (ev, fn) => { if (CAPTURE) CAPTURE.push({ events: String(ev).split(/\s+/), fn }); };
const getAttrs = (keys, cb) => { const out = {}; keys.forEach((k) => { out[k] = STORE[k] !== undefined ? STORE[k] : ""; }); cb(out); };
const setAttrs = (obj, opt, cb) => { Object.keys(obj).forEach((k) => { STORE[k] = String(obj[k]); }); const done = typeof opt === "function" ? opt : cb; if (typeof done === "function") done(); };
Object.assign(globalThis, { on, getAttrs, setAttrs, getSectionIDs: (s, cb) => cb(SECTIONS[s] || []), removeRepeatingRow() {}, generateRowID: () => "-new", getTranslationByKey: (k) => TRANS[k], startRoll() {}, finishRoll() {} });
let W;
try {
	CAPTURE = HANDLERS;
	W = new Function(worker + "\nreturn { neuralwareDataMap, internalCyberDataMap, cyberPrereqDataMap, recalcCyberPrereqs };")();
} catch (e) { say(`FAIL — worker threw at load: ${e.message}`); process.exit(1); }
CAPTURE = null;

/* ── D. data ── */
const NAMES = { neural_link: /Neural Link/, chip_socket: /Chip Socket/, bio_monitor: /Bio-Monitor/, auto_injector_rig: /Auto-Injector Rig/ };
const MAPS = { neuralware: W.neuralwareDataMap, internal: W.internalCyberDataMap };
let withList = 0;
for (const [ section, map ] of Object.entries(MAPS)) {
	for (const [ key, e ] of Object.entries(map)) {
		const text = e.prerequisites_key ? TRANS[e.prerequisites_key] || "" : "";
		const install = /or equivalent|or suitable|skeletal structure/.test(text);
		const want = install ? [] : Object.keys(NAMES).filter((n) => NAMES[n].test(text));
		want.sort((a, b) => text.search(NAMES[a]) - text.search(NAMES[b]));
		eq(`D1 ${section}.${key} prerequisites`, e.prerequisites || [], want);
		if ((e.prerequisites || []).length) withList++;
	}
}
eq("D2 entries with a prerequisites list", withList, 26);
for (const [ name, r ] of Object.entries(W.cyberPrereqDataMap)) {
	check(`D3 ${name} keys are presets of ${r.section}`, r.keys.every((k) => MAPS[r.section] && MAPS[r.section][k]), r.keys.join());
	check(`D4 ${name} label`, !!TRANS[r.label], r.label);
}

/* ── W. worker ── */
const N = (id) => `repeating_neuralware_${id}_neu_`;
const I = (id) => `repeating_internal_${id}_int_`;
const run = (neu, int, extra) => {
	SECTIONS = { repeating_neuralware: Object.keys(neu), repeating_internal: Object.keys(int) };
	STORE = Object.assign({}, extra || {});
	Object.entries(neu).forEach(([ id, k ]) => { STORE[N(id) + "preset"] = k; });
	Object.entries(int).forEach(([ id, k ]) => { STORE[I(id) + "preset"] = k; });
	W.recalcCyberPrereqs();
};
run({ "-a": "skill_rig_level_2" }, {});
eq("W1 a Skill Rig alone", [ STORE[N("-a") + "prereq_missing"], STORE[N("-a") + "prereq_missing_mdr"] ], [ "1", "Missing: Neural Link, Chip Socket" ]);
run({ "-a": "skill_rig_level_2", "-b": "neural_link" }, {});
eq("W2 a Skill Rig with a Neural Link", STORE[N("-a") + "prereq_missing_mdr"], "Missing: Chip Socket");
run({ "-a": "skill_rig_level_2", "-b": "neural_link", "-c": "chip_socket_level_3" }, {});
eq("W3 a Skill Rig with both", [ STORE[N("-a") + "prereq_missing"], STORE[N("-a") + "prereq_missing_mdr"] ], [ "0", " " ]);
eq("W4 the Neural Link and the Chip Socket", [ STORE[N("-b") + "prereq_missing"], STORE[N("-c") + "prereq_missing"] ], [ "0", "0" ]);
run({ "-a": "paincut" }, { "-x": "blood_infuser", "-y": "bio_monitor" });
eq("W5 Neuralware without a Neural Link", STORE[N("-a") + "prereq_missing_mdr"], "Missing: Neural Link");
eq("W6 the Blood Infuser across sections", STORE[I("-x") + "prereq_missing_mdr"], "Missing: Neural Link, Auto-Injector Rig");
eq("W7 the Bio-Monitor", STORE[I("-y") + "prereq_missing"], "0");
run({ "-b": "neural_link" }, { "-x": "blood_infuser", "-y": "bio_monitor", "-z": "auto_injector_rig" });
eq("W8 the Blood Infuser with all three", STORE[I("-x") + "prereq_missing"], "0");
run({}, { "-x": "dermal_plating_level_2", "-y": "bone_lacing_titanium", "-z": "" });
eq("W9 installation-only and empty rows", [ STORE[I("-x") + "prereq_missing"], STORE[I("-y") + "prereq_missing"], STORE[I("-z") + "prereq_missing"] ], [ "0", "0", "0" ]);
run({ "-a": "paincut" }, {}, { "repeating_ct_-m_ct_name": "Neural Link" });
eq("W10 a typed manual row does not count", STORE[N("-a") + "prereq_missing"], "1");

/* ── E. events ── */
const watcher = HANDLERS.find((h) => h.events.includes("remove:repeating_internal") && h.events.includes("change:repeating_neuralware:neu_preset"));
check("E1 the watcher's events", watcher && [ "change:repeating_neuralware:neu_preset", "remove:repeating_neuralware", "change:repeating_internal:int_preset", "remove:repeating_internal" ].every((e) => watcher.events.includes(e)));
if (watcher) {
	SECTIONS = { repeating_neuralware: [ "-a" ], repeating_internal: [] };
	STORE = { [N("-a") + "preset"]: "paincut" };
	watcher.fn({ sourceAttribute: N("-a") + "preset" });
	eq("E2 the watcher rebuilds the flags", STORE[N("-a") + "prereq_missing"], "1");
}
const init = worker.indexOf("initInternalPresets();\n", worker.indexOf("const initializeSheetOnOpen"));
check("E3 the on-open init calls recalcCyberPrereqs", init > 0 && /recalcCyberPrereqs\(\);/.test(worker.slice(init, init + 400)));

/* ── M. markup ── */
for (const pre of [ "neu", "int" ]) {
	const re = new RegExp(`<input type="hidden" class="sheet-overflow-mirror" name="attr_${pre}_prereq_missing" value="0"/>\\s*<div class="flex-cell cw-prerequisites sheet-overflow-sensitive-cell">\\s*<span class="sheet-prereq-full" name="attr_${pre}_prerequisites_mdr"></span>\\s*<div class="sheet-skill-tooltip has-notes sheet-prereq-missing">\\s*<span class="sheet-prereq-missing-text" name="attr_${pre}_prereq_missing_mdr"></span>\\s*<div class="sheet-tooltip-bubble">\\s*<div class="tooltip-label" data-i18n="cw_prerequisites-u">Prerequisites</div>\\s*<span name="attr_${pre}_prerequisites_mdr"></span>`);
	check(`M1 the ${pre} Prerequisites cell`, re.test(markup));
}
check("M2 the Missing text is hidden", /\.sheet-cybertech \.cw-prerequisites \.sheet-prereq-missing \{ display: none; \}/.test(css));
check("M3 the flag hides the full text", /\.sheet-cybertech input\.sheet-overflow-mirror\[value="1"\] ~ \.cw-prerequisites \.sheet-prereq-full \{ display: none; \}/.test(css));
check("M4 the flag shows the Missing text", /\.sheet-cybertech input\.sheet-overflow-mirror\[value="1"\] ~ \.cw-prerequisites \.sheet-prereq-missing \{ display: flex;/.test(css));

if (fails.length) { say(`FAIL - ${fails.length}:`); fails.forEach((f) => say(`   ${f}`)); process.exit(1); }
say("PASS — cyberware prerequisites: the lists, the Missing flag and text across both sections, the watcher and on-open call, and the red cell");
