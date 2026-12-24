#!/usr/bin/env node
/*
 * Ghost of Arcadia — the Cybertech tab warns when Load is above natural POW (Todo 112, 2026-12-24).
 *
 * Volume II, Chapter 12: an implant may not raise Load above natural POW (repair, removal and an equal or lower
 * replacement stay allowed). Kameron ruled a warning, not a refusal, reusing the Spell Tracker's overflow warning: a
 * hidden .sheet-overflow-mirror flag just before an .sheet-overflow-sensitive field turns the field light red.
 *   M  markup: in the Vitality Used cell, the hidden ct_vitality_over flag (.sheet-overflow-mirror, default 0) directly
 *      before ct_vitality_total, which carries .sheet-overflow-sensitive; the help bubble explains the red
 *   C  the CSS (comments stripped): the overflow rule exists and outranks the Vitality Used cell's own input rule, which
 *      would otherwise keep the field grey
 *   W  executing recalcCtVitalityTotal: Load above natural POW sets the flag, Load equal to it clears it; natural POW is
 *      pow_base, or the total less its modifier when pow_base is unset; the Cyber Rejection surcharge counts; the
 *      recalc runs on open and on a change of natural POW
 *
 * Usage: node test_cyber_load_warning.js ghost_of_arcadia.html [ghost_of_arcadia.css]
 */
const fs = require("fs"), nodePath = require("path");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const cssPath = process.argv[3] || nodePath.join(nodePath.dirname(htmlPath), "ghost_of_arcadia.css");
const html = fs.readFileSync(htmlPath, "utf8").replace(/\r/g, "");
const css = fs.readFileSync(cssPath, "utf8").replace(/\r/g, "").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ");
const TR = JSON.parse(fs.readFileSync(nodePath.join(nodePath.dirname(htmlPath), "translation.json"), "utf8"));
const js = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const markup = html.slice(0, html.indexOf('<script type="text/worker">')).replace(/<!--[\s\S]*?-->/g, "");
const fails = [];
const check = (n, ok, d) => { if (!ok) fails.push(`${n}${d !== undefined ? ` — ${d}` : ""}`); };

/* M */
const cell = (markup.match(/<div class="flex-cell ct-vitality-used">([\s\S]*?)<\/div>/) || [])[1] || "";
check("M1 the Vitality Used cell holds the hidden flag directly before the field",
	/^\s*<input type="hidden" class="sheet-overflow-mirror" name="attr_ct_vitality_over" value="0"\/>\s*<input type="text" name="attr_ct_vitality_total" class="[^"]*\bsheet-overflow-sensitive\b[^"]*"\/>\s*$/.test(cell), cell.trim());
check("M2 the help bubble explains the red", markup.includes('data-i18n="ct_vitality_over_note-u"') && /natural POW/.test(TR["ct_vitality_over_note-u"] || ""), TR["ct_vitality_over_note-u"]);

/* C */
const P = ".ui-dialog .tab-content .charsheet ";
const overflowSel = `${P}input.sheet-overflow-mirror[value="1"] ~ input.sheet-overflow-sensitive`;
const ctSel = `${P}.sheet-cybertech .sheet-ct-vitality-totals .ct-vitality-used input`;
const rule = (sel) => { const m = css.match(new RegExp(`(?:^|\\})\\s*${sel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\{([^}]*)\\}`)); return m ? m[1] : ""; };
const spec = (sel) => { const s = sel.replace(/"[^"]*"/g, ""); return [(s.match(/\.[\w-]+|\[[^\]]*\]|:(?!:)[\w-]+/g) || []).length, (s.match(/(^|[\s~+>])[a-z]+/gi) || []).length]; };
const ov = rule(overflowSel), ct = rule(ctSel);
check("C1 the overflow rule turns the field light red", /background-color: var\(--cs_budget_over_bg\);/.test(ov), ov || "missing");
const [a, b] = [spec(overflowSel), spec(ctSel)];
check("C2 it outranks the Vitality Used cell's own input rule", !!ct && (a[0] > b[0] || (a[0] === b[0] && a[1] > b[1])), `${a} against ${b}`);

/* W */
const quiet = { log: console.log, warn: console.warn };
console.log = () => {}; console.warn = () => {};
const H = {}; let S = {}; const q = [];
Object.assign(globalThis, {
	on: (e, f) => String(e).split(/\s+/).filter(Boolean).forEach((x) => (H[x] = H[x] || []).push(f)),
	getAttrs: (k, c) => q.push(() => c(Object.fromEntries(k.map((x) => [x, S[x] !== undefined ? S[x] : ""])))),
	setAttrs: (o, a2, b2) => { const done = typeof a2 === "function" ? a2 : b2; q.push(() => { Object.assign(S, o); if (done) done(); }); },
	getSectionIDs: (s, c) => q.push(() => c([])), getSectionIDsOrdered: (s, c) => q.push(() => c([])), removeRepeatingRow() {},
	generateRowID: () => "-x", getTranslationByKey: (k) => TR[k] || false, getTranslationLanguage: () => "en", setTranslation() {},
	startRoll() {}, finishRoll() {},
});
let W = null;
try { W = new Function(js + "\n;return { recalcCtVitalityTotal };")(); } catch (e) { fails.push(`W0 the worker does not load: ${e.message}`); }
const drain = () => { let n = 0; while (q.length && n < 100000) { q.shift()(); n++; } };
const run = (seed) => { S = Object.assign({}, seed); W.recalcCtVitalityTotal(); drain(); return S; };
if (W) {
	let r = run({ pow: "10", pow_base: "10", cyberoptics_vitality: "11" });
	check("W1 Load 11 against natural POW 10 sets the flag", r.ct_vitality_over === "1" && r.ct_vitality_total === 11, JSON.stringify([r.ct_vitality_over, r.ct_vitality_total]));
	r = run({ pow: "10", pow_base: "10", cyberoptics_vitality: "10" });
	check("W2 Load equal to natural POW leaves it clear", r.ct_vitality_over === "0", r.ct_vitality_over);
	r = run({ pow: "14", ct_pow_bonus_total: "4", cyberoptics_vitality: "11" });
	check("W3 with no natural score stored, natural POW is the total less its modifier", r.ct_vitality_over === "1", r.ct_vitality_over);
	r = run({ pow: "14", pow_base: "14", cyberoptics_vitality: "11" });
	check("W4 a higher natural POW clears it", r.ct_vitality_over === "0", r.ct_vitality_over);
	r = run({ pow: "10", pow_base: "10", cyberoptics_vitality: "10", flaw_cyber_rejection: "1" });
	check("W5 the Cyber Rejection surcharge can push Load over", r.ct_vitality_over === "1" && r.ct_vitality_total === 11, JSON.stringify([r.ct_vitality_over, r.ct_vitality_total]));
}
console.log = quiet.log; console.warn = quiet.warn;
const code = js.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
check("W6 the recalc runs on open", /afterAllSets[\s\S]*?\brecalcCtVitalityTotal\(\)/.test(code));
check("W7 a change of natural POW re-runs it", /on\("[^"]*\bchange:pow_base\b[^"]*",\s*recalcCtVitalityTotal\s*\)/.test(code));

if (fails.length) {
	console.log(`FAIL test_cyber_load_warning: ${fails.length} problem(s)`);
	fails.forEach((f) => console.log("  " + f));
	process.exit(1);
}
console.log("PASS test_cyber_load_warning: Vitality Used turns light red, the Spell Tracker's overflow warning, while Load is above natural POW");
