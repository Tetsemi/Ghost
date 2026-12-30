#!/usr/bin/env node
/* test_spell_resisted_by.js — an Uncontested or Targeted spell card says who resists it (Kameron, 2026-12-29, Todo 170).
 *
 * Twelve Uncontested spells carry a resistance the Guide applies later or to someone else (False Face's "INT when examined"
 * is an observer's INT against the illusion), and three Targeted ones name the defence ("Dodge", "Normal defense"). The
 * row shows it in its Contested cell; a Contested cast names it in the card title. Every other cast now prints it as a
 * "Resisted by:" row, one rule for every spell, preset and manual rows alike.
 *
 *   M  markup     the two cards that print a cast (coc-dice-roll, coc-attack-1-noimpale) each print {{resistedby}} once, in a
 *                 balanced block whose label is spell_resisted_by-u; no other template does
 *   C  cast       an Uncontested or Targeted cast string with a resistance carries {{resistedby=<text>}} once, before the Strain
 *                 rows; a Contested one does not (its title names it); a blank resistance leaves the property out
 *   W  worker     clicking the Uncontested and Contested buttons of a preset row and a manual row reads that row's Contested
 *                 value: the Uncontested card carries it, the Contested card carries it in the title only, and a row with no
 *                 resistance sends no row
 *   M4 css        the value cells of both cards are bold (the Strain card's since 2026-12-29)
 *   T  text       the label key reads "Resisted by:", and Pressure Vault's note no longer repeats its resistance
 *
 * Usage: node test_spell_resisted_by.js ghost_of_arcadia.html [ghost_of_arcadia.css]
 */
const fs = require("fs");
const nodePath = require("path");
const say = console.log.bind(console);
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const html = fs.readFileSync(htmlPath, "utf8").replace(/\r/g, "");
const TRANS = JSON.parse(fs.readFileSync(nodePath.join(nodePath.dirname(htmlPath), "translation.json"), "utf8"));
const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const fails = [];
const check = (name, ok, detail) => { if (!ok) fails.push(`${name}${detail ? ` — ${detail}` : ""}`); };

/* M */
const templates = [...html.matchAll(/<rolltemplate class="([^"]+)">([\s\S]*?)<\/rolltemplate>/g)].map((m) => [m[1], m[2].replace(/<!--[\s\S]*?-->/g, "")]);
const printing = templates.filter(([, b]) => /resistedby/.test(b)).map(([c]) => c).sort();
check("M1 exactly the two cast cards print the resistance", JSON.stringify(printing) === JSON.stringify(["sheet-rolltemplate-coc-attack-1-noimpale", "sheet-rolltemplate-coc-dice-roll"]), printing.join(", "));
printing.forEach((cls) => {
	const b = templates.find(([c]) => c === cls)[1];
	check(`M2 ${cls}: one balanced block`, (b.match(/\{\{#resistedby\}\}/g) || []).length === 1 && (b.match(/\{\{\/resistedby\}\}/g) || []).length === 1);
	const blk = (b.match(/\{\{#resistedby\}\}([\s\S]*?)\{\{\/resistedby\}\}/) || [])[1] || "";
	check(`M3 ${cls}: the spell note row sits above it (Kameron, 2026-12-29)`, b.indexOf("{{#spellnote}}") >= 0 && b.indexOf("{{#spellnote}}") < b.indexOf("{{#resistedby}}"));
	check(`M2 ${cls}: the row has the Resisted by label and prints the value once`, /<td class="template_label" data-i18n="spell_resisted_by-u">Resisted by:<\/td>/.test(blk) && (blk.match(/\{\{resistedby\}\}/g) || []).length === 1, blk.trim().slice(0, 120));
});

/* M4: the value is bold on both cards, as Kameron asked after the sandbox (2026-12-29) */
{
	const cssPath = process.argv[3] || nodePath.join(nodePath.dirname(htmlPath), "ghost_of_arcadia.css");
	const css = fs.readFileSync(cssPath, "utf8").replace(/\r/g, "").replace(/\/\*[\s\S]*?\*\//g, "");
	const bold = (card) => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].some((m) => m[1].split(",").map((x) => x.trim()).includes(`.sheet-rolltemplate-${card} td.sheet-template_value`) && /font-weight\s*:\s*bold/.test(m[2]));
	["coc-dice-roll", "coc-attack-1-noimpale"].forEach((card) => check(`M4 ${card}: a value cell is bold, so the Resisted by text reads the same on both cards`, bold(card)));
}

/* Worker under stub globals */
const H = {}; let S = {}; const q = []; const rolls = [];
Object.assign(globalThis, {
	on: (e, f) => String(e).split(/\s+/).filter(Boolean).forEach((x) => (H[x] = H[x] || []).push(f)),
	getAttrs: (k, c) => q.push(() => c(Object.fromEntries(k.map((x) => [x, S[x] !== undefined ? S[x] : ""])))),
	setAttrs: (o, a, b) => { const done = typeof a === "function" ? a : b; q.push(() => { Object.assign(S, o); if (done) done(); }); },
	getSectionIDs: (s, c) => q.push(() => c([])), getSectionIDsOrdered: (s, c) => q.push(() => c([])), removeRepeatingRow() {}, generateRowID: () => "-g",
	getTranslationByKey: (k) => TRANS[k] || false, getTranslationLanguage: () => "en", setTranslation() {},
	startRoll: (t, c) => { rolls.push(t); }, finishRoll() {},
});
const quiet = console.log; console.log = () => {}; console.warn = () => {};
let W;
try { W = new Function(worker + "\n;return { buildSpellCastString, spellStrainCost };")(); }
catch (e) { say("FAIL test_spell_resisted_by: the worker threw at load: " + e.message); process.exit(1); }

const drain = () => { let n = 0; while (q.length && n < 100000) { q.shift()(); n++; } };

/* C */
const costly = W.spellStrainCost("1d6", "0");
["preset", "manual"].forEach((scope) => {
	const p = scope === "preset" ? "repeating_spellpreset_-r1_" : "repeating_spellsmdr_-r1_";
	["uncontested", "targeted"].forEach((kind) => {
		const s = W.buildSpellCastString(scope, kind, p, costly, { max: 10, resisted: "INT when examined" });
		check(`C1 ${scope} ${kind}: one {{resistedby=…}} with the text`, (s.match(/\{\{resistedby=INT when examined\}\}/g) || []).length === 1, s.slice(0, 160));
		check(`C1 ${scope} ${kind}: before the Strain rows`, s.indexOf("{{resistedby=") < s.indexOf("{{spellstrain_left="));
		check(`C3 ${scope} ${kind}: a blank resistance leaves the property out`, !/resistedby/.test(W.buildSpellCastString(scope, kind, p, costly, { max: 10, resisted: "" })));
	});
	check(`C2 ${scope} contested: no Resisted by row, as the title names it`, !/resistedby/.test(W.buildSpellCastString(scope, "contested", p, costly, { max: 10, resisted: "INT when examined" })));
});

/* W */
const fire = (section, button, p) => { rolls.length = 0; (H[`clicked:${section}:${button}`] || []).forEach((h) => h({ sourceAttribute: `${p}${button}`, triggerName: `clicked:${section}:${button}` })); drain(); return rolls[0] || ""; };
S = { name: "Ada", strain: "10", strain_max: "20", hp: "12",
	"repeating_spellpreset_-p1_spellpreset_name_display_mdr": "False Face", "repeating_spellpreset_-p1_spellpreset_vs_mdr": "INT when examined", "repeating_spellpreset_-p1_spellpreset_strain_mdr": "1d4",
	"repeating_spellpreset_-p2_spellpreset_name_display_mdr": "Flow State", "repeating_spellpreset_-p2_spellpreset_vs_mdr": " ", "repeating_spellpreset_-p2_spellpreset_strain_mdr": "1d4",
	"repeating_spellsmdr_-m1_spell_name_mdr": "My Hex", "repeating_spellsmdr_-m1_spell_contested_mdr": "POW", "repeating_spellsmdr_-m1_spell_strain_mdr": "1d4" };
let card = fire("repeating_spellpreset", "spellpreset-cast-uncontested", "repeating_spellpreset_-p1_");
check("W1 a preset Uncontested cast carries the row's resistance", /\{\{resistedby=INT when examined\}\}/.test(card), card.slice(0, 200));
card = fire("repeating_spellpreset", "spellpreset-cast-contested", "repeating_spellpreset_-p1_");
check("W2 a preset Contested cast names it in the title only", /vs\. @\{repeating_spellpreset_-p1_spellpreset_vs_mdr\}/.test(card) && !/resistedby/.test(card), card.slice(0, 200));
card = fire("repeating_spellpreset", "spellpreset-cast-targeted", "repeating_spellpreset_-p2_");
check("W3 a row with no resistance (one space) sends no Resisted by row", card && !/resistedby/.test(card), card.slice(0, 200));
card = fire("repeating_spellsmdr", "spell-cast-targeted", "repeating_spellsmdr_-m1_");
check("W4 a manual Targeted cast carries the typed resistance", /\{\{resistedby=POW\}\}/.test(card), card.slice(0, 200));

/* T */
check("T1 the label reads Resisted by:", TRANS["spell_resisted_by-u"] === "Resisted by:", TRANS["spell_resisted_by-u"]);
check("T2 Pressure Vault's note no longer repeats its resistance, which the card now prints", !/Resistance:/.test(TRANS["spell_alt_pressure_vault_roll_note-u"] || ""), TRANS["spell_alt_pressure_vault_roll_note-u"]);

if (fails.length) {
	say(`FAIL test_spell_resisted_by: ${fails.length} problem(s)`);
	fails.forEach((f) => say("  " + f));
	process.exit(1);
}
say("PASS test_spell_resisted_by: the two cast cards print Resisted by, Uncontested and Targeted casts of preset and manual rows carry the row's resistance, Contested casts and rows with none do not");
