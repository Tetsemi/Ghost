#!/usr/bin/env node
/* test_cybertech_effect.js — one Effect cell per Cybertech row (Todo 191, ruled by Kameron 2027-01-01).
 *
 * Executes the whole worker under stub Roll20 globals.
 *
 *   D  data      every Cosmeticware entry has a summary (effect_short_key, translated); every cyberware entry has a summary or a Stat Bonus
 *   R  require   applyOpticsModPreset writes "Requirements: …" for a mod with Requirements (the three live ones) and one space for the rest
 *   W  worker    each of the nine apply functions writes its Effect preview as the entry's Stat Bonus, or its summary when it has none,
 *                and the full rules beside it; none writes a stat_bonus_mdr attr
 *   M  markup    each item row (Cosmeticware, Neuralware, Cyber Optics, Cyber Audio, Internal, Cyberlimbs) has one Effect label and cell
 *                holding the preview and the rules bubble, and no Effect row or Stat Bonus cell is left; the mod rows keep their
 *                Effect cell and have no detail lines, an optics mod's Requirements being a line in its Effect bubble (Todo 192);
 *                no CSS rule names
 *                the removed classes; a detail row's bubble span is let out of the row's one-line clipping rule
 *
 * Usage: node test_cybertech_effect.js ghost_of_arcadia.html
 */
const fs = require("fs");
const nodePath = require("path");
const say = console.log.bind(console);
console.log = () => {};
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const dir = nodePath.dirname(htmlPath);
const html = fs.readFileSync(htmlPath, "utf8").replace(/\r/g, "");
const css = fs.readFileSync(nodePath.join(dir, "ghost_of_arcadia.css"), "utf8").replace(/\r/g, "").replace(/\/\*[\s\S]*?\*\//g, "");
const TRANS = JSON.parse(fs.readFileSync(nodePath.join(dir, "translation.json"), "utf8"));
const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const markup = html.slice(0, html.indexOf('<script type="text/worker">')).replace(/<!--[\s\S]*?-->/g, "");
const fails = [];
const check = (name, ok, detail) => { if (!ok) fails.push(`${name}${detail ? ` — ${detail}` : ""}`); };
const eq = (name, got, want) => check(name, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);

let STORE = {};
const getAttrs = (keys, cb) => { const out = {}; keys.forEach((k) => { out[k] = STORE[k] !== undefined ? STORE[k] : ""; }); cb(out); };
const setAttrs = (obj, opt, cb) => { Object.keys(obj).forEach((k) => { STORE[k] = String(obj[k]); }); const done = typeof opt === "function" ? opt : cb; if (typeof done === "function") done(); };
Object.assign(globalThis, { on() {}, getAttrs, setAttrs, getSectionIDs: (s, cb) => cb([]), removeRepeatingRow() {}, generateRowID: () => "-new", getTranslationByKey: (k) => TRANS[k], startRoll() {}, finishRoll() {} });
let W;
const MAPS = [ "cosmeticwareDataMap", "neuralwareDataMap", "cyberOpticsDataMap", "cyberOpticsModDataMap", "cyberAudioDataMap", "cyberAudioModDataMap", "internalCyberDataMap", "cyberlimbDataMap", "cyberlimbModDataMap" ];
const APPLY = [ "applyCosmeticwarePreset", "applyNeuralwarePreset", "applyOpticsModPreset", "applyCyberOpticsPreset", "applyInternalPreset", "applyCyberlimbPreset", "applyLimbModPreset", "applyAudioModPreset", "applyCyberAudioPreset" ];
try {
	W = new Function(worker + `\nreturn { ${MAPS.join(", ")}, ${APPLY.join(", ")} };`)();
} catch (e) { say(`FAIL — worker threw at load: ${e.message}`); process.exit(1); }

/* ── D. data ── */
for (const [ k, e ] of Object.entries(W.cosmeticwareDataMap))
	check(`D1 cosmeticware.${k} has a summary`, !!(e.effect_short_key && TRANS[e.effect_short_key]), e.effect_short_key);
for (const m of MAPS) for (const [ k, e ] of Object.entries(W[m]))
	check(`D2 ${m}.${k} has a summary or a Stat Bonus`, !!(TRANS[e.stat_bonus_key] || TRANS[e.effect_short_key]));

/* ── W. worker ── */
const want = (e) => TRANS[e.stat_bonus_key] || TRANS[e.effect_short_key];
const runs = [
	[ "applyCosmeticwarePreset", "cosmeticwareDataMap", (k) => W.applyCosmeticwarePreset("repeating_cosmeticware_-a_", k), "repeating_cosmeticware_-a_cos_" ],
	[ "applyNeuralwarePreset", "neuralwareDataMap", (k) => W.applyNeuralwarePreset("repeating_neuralware_-a_", k), "repeating_neuralware_-a_neu_" ],
	[ "applyInternalPreset", "internalCyberDataMap", (k) => W.applyInternalPreset("repeating_internal_-a_", k), "repeating_internal_-a_int_" ],
	[ "applyCyberlimbPreset", "cyberlimbDataMap", (k) => W.applyCyberlimbPreset("repeating_cyberlimbs_-a_", k), "repeating_cyberlimbs_-a_limb_" ],
	[ "applyLimbModPreset", "cyberlimbModDataMap", (k) => W.applyLimbModPreset("repeating_cyberlimbs_-a_", 2, k), "repeating_cyberlimbs_-a_limb_mod2_" ],
	[ "applyCyberOpticsPreset", "cyberOpticsDataMap", (k) => W.applyCyberOpticsPreset(k), "cyberoptics_" ],
	[ "applyOpticsModPreset", "cyberOpticsModDataMap", (k) => W.applyOpticsModPreset(3, k), "cyberoptics_mod3_" ],
	[ "applyCyberAudioPreset", "cyberAudioDataMap", (k) => W.applyCyberAudioPreset(k), "cyberaudio_" ],
	[ "applyAudioModPreset", "cyberAudioModDataMap", (k) => W.applyAudioModPreset(4, k), "cyberaudio_mod4_" ],
];
for (const [ fn, map, run, pre ] of runs) {
	for (const [ k, e ] of Object.entries(W[map])) {
		STORE = {};
		try { run(k); } catch (err) { fails.push(`W0 ${fn}(${k}) threw: ${err.message}`); continue; }
		eq(`W1 ${fn}(${k}) Effect preview`, STORE[pre + "effect_preview_mdr"], want(e));
		eq(`W2 ${fn}(${k}) rules`, STORE[pre + "effect_mdr"], TRANS[e.effect_key]);
		check(`W3 ${fn}(${k}) writes no Stat Bonus`, !Object.keys(STORE).some((a) => /stat_bonus_mdr$/.test(a)));
	}
}

/* ── R. requirements (Todo 192) ── */
for (const [ k, e ] of Object.entries(W.cyberOpticsModDataMap)) {
	STORE = {};
	W.applyOpticsModPreset(5, k);
	eq(`R1 optics mod ${k} Requirements`, STORE.cyberoptics_mod5_requirements_mdr, e.requirements_key ? `Requirements: ${TRANS[e.requirements_key]}` : " ");
}
check("R2 three live mods have Requirements", Object.entries(W.cyberOpticsModDataMap).filter(([ , e ]) => e.requirements_key && !e.retired).length === 3);

/* ── M. markup ── */
const effectCell = (pre) => new RegExp(`<div class="flex-cell cw-effect-label"><span data-i18n="cw_effect-u">Effect</span></div>\\s*<div class="flex-cell cw-effect-cell">\\s*<div class="sheet-skill-tooltip has-notes">\\s*<div class="sheet-skill-tooltip-preview"><span name="attr_${pre}_effect_preview_mdr"></span></div>\\s*<div class="sheet-tooltip-bubble"><span name="attr_${pre}_effect_mdr"></span></div>`, "g");
for (const pre of [ "cos", "neu", "cyberoptics", "cyberaudio", "int", "limb" ])
	eq(`M1 the ${pre} row has one Effect cell`, (markup.match(effectCell(pre)) || []).length, 1);
check("M2 no Effect row is left", !/cw-effect-row/.test(markup));
check("M3 no Stat Bonus cell is left", !/stat_bonus_mdr|cw-stat-bonus|cw-mod-stat-bonus|cw_stat_bonus-u|cw_mod_stat_bonus-u/.test(markup));
const details = markup.match(/<div class="cw-mod-detail-row cw-[a-z]+-mod\d-detail">[\s\S]*?(?=<div class="cw-mod-row|<!--|<\/fieldset>|<div class="sheet-cw-)/g) || [];
eq("M4 no mod has a detail line", details.length, 0);
for (let n = 1; n <= 8; n++)
	check(`M5 optics mod ${n}'s Requirements are in its Effect bubble`, new RegExp(`<div class="sheet-tooltip-bubble"><span name="attr_cyberoptics_mod${n}_effect_mdr"></span><span class="sheet-cw-mod-req" name="attr_cyberoptics_mod${n}_requirements_mdr"></span></div>`).test(markup));
for (const g of [ "cyberoptics", "cyberaudio", "limb" ])
	for (let n = 1; n <= 8; n++) check(`M6 ${g} mod ${n} keeps its Effect cell`, markup.includes(`name="attr_${g}_mod${n}_effect_preview_mdr"`));
check("M7 no CSS for the removed classes", !/cw-effect-row|cw-stat-bonus|cw-mod-stat-bonus|cw-mod-detail-row|cw-mod-requirements|cw-(opt|aud|limb)-mod\d-detail/.test(css));
check("M12 the Requirements line shows on its own line", /\.cw-mod-effect-cell \.sheet-tooltip-bubble \.sheet-cw-mod-req \{ display: block;/.test(css));
check("M8 the Effect label rule", /\.sheet-cybertech \.cw-effect-label \{/.test(css));
/* the detail rows clip every span[name] to one line; a bubble's span must be let out again, or the bubble shows one cut line (Kameron's
   sandbox, 2027-01-01). measure_tooltip_bubbles.js checks every bubble of the sheet in Chrome; this holds the override in the gate. */
const over = css.match(/\.sheet-cybertech \.cw-detail-row \.sheet-tooltip-bubble span\[name\] \{([^}]*)\}/);
check("M10 a detail row's bubble text wraps", over && /white-space: normal/.test(over[1]) && /overflow: visible/.test(over[1]) && /text-overflow: clip/.test(over[1]));
check("M11 the override comes after the clipping rule", over && css.indexOf(over[0]) > css.indexOf(".sheet-cybertech .cw-mod-detail-row span[name] {"));
for (const k of [ "cw_stat_bonus-u", "cw_mod_stat_bonus-u", "cw_mod_requirements-u" ]) check(`M9 ${k} is gone from translation.json`, !(k in TRANS));

if (fails.length) { say(`FAIL - ${fails.length}:`); fails.slice(0, 40).forEach((f) => say(`   ${f}`)); process.exit(1); }
say("PASS — Cybertech Effect cells: summaries, the Stat Bonus-or-summary preview in all nine apply functions, one Effect cell per row, the mod rows");
