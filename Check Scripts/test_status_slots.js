#!/usr/bin/env node
/*
 * Ghost of Arcadia — the header row's dice, modifiers and eight status slots (Todo 103, 2026-12-24).
 *
 * Kameron ruled on 2026-12-24: remove 1D5 and 1D7 (the First Edition rolls neither; 1D3 stays, for 1d3-Round conditions
 * and the d4-to-d3 step-down), shorten the modifier labels to +20, +10, -10 and -20, and double the Statuses to eight
 * slots in two columns of four, for the character only (Minions keep four). The "Also active" line, the slot refill
 * and the post-to-chat button of the item's earlier proposal are dropped.
 *   D  the dice: 1D5 and 1D7 gone, the seven others and 1D3 kept
 *   L  the modifier labels, and the buttons in the order +10, +20, -10, -20 for the two-by-two grid (Kameron, 2026-12-24)
 *   S  eight status inputs in the Statuses wrapper, in order, with their placeholders; the Minion rows keep four
 *   C  the CSS (comments stripped): the Statuses wrapper is a two-column grid of four rows filled down the columns;
 *      the modifiers are a two-column grid under a heading that spans both, each button a Dice Rolls cell's 32px;
 *      the four blocks carry the .sheet-section border (1px var(--cs_dc_color)) inside their widths (item 124)
 *      and their row draws no frame of its own, which set them 1px inside the top row's boxes (Todo 126)
 *   W  executing the status watcher: a condition goes in the fifth slot once the first four are taken, in the eighth
 *      once seven are, and only all eight full posts the Status Full card; clearing a condition empties its slot
 *
 * Usage: node test_status_slots.js ghost_of_arcadia.html [ghost_of_arcadia.css]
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
const check = (n, ok, d) => { if (!ok) fails.push(`${n}${d ? ` — ${d}` : ""}`); };

/* D */
const dice = [...markup.matchAll(/<button type="roll" name="roll_1D(\d+)"/g)].map((m) => +m[1]);
check("D1 the dice are 1D3, 1D4, 1D6, 1D8, 1D10, 1D12 and 1D20", JSON.stringify(dice) === JSON.stringify([3, 4, 6, 8, 10, 12, 20]), dice.join(", "));

/* L */
[["plus20", "+20"], ["plus10", "+10"], ["minus10", "-10"], ["minus20", "-20"]].forEach(([k, v]) => {
	check(`L1 dice-mod-${k}-target-u reads ${v}`, TR[`dice-mod-${k}-target-u`] === v, TR[`dice-mod-${k}-target-u`]);
	check(`L2 its button's fallback text is ${v}`, markup.includes(`data-i18n="dice-mod-${k}-target-u">${v}</button>`));
});

const modOrder = [...markup.matchAll(/<button type="action" name="act_(-?\d+)" data-i18n="dice-mod-/g)].map((m) => m[1]);
check("L3 the modifier buttons run +10, +20, -10, -20", JSON.stringify(modOrder) === JSON.stringify(["10", "20", "-10", "-20"]), modOrder.join(", "));

/* S */
const wrap = (markup.match(/<div class="sheet-statuses-wrapper">([\s\S]*?)<\/div>/) || [])[1] || "";
const slots = [...wrap.matchAll(/<input type="text" class="sheet-statuses-input" name="attr_status(\d+)" placeholder="Status (\d+)" data-i18n-placeholder="status-(\d+)-u"\/>/g)];
check("S1 eight status inputs, 1 to 8 in order", JSON.stringify(slots.map((m) => +m[1])) === "[1,2,3,4,5,6,7,8]" && slots.every((m) => m[1] === m[2] && m[1] === m[3]), slots.map((m) => m[1]).join(","));
for (let n = 1; n <= 8; n++) check(`S2 status-${n}-u reads Status ${n}`, TR[`status-${n}-u`] === `Status ${n}`);
const minion = new Set([...markup.matchAll(/name="attr_minion_status(\d+)"/g)].map((m) => +m[1]));
check("S3 the Minion rows keep four slots", minion.size === 4 && [1, 2, 3, 4].every((n) => minion.has(n)), [...minion].join(","));

/* C */
const P = ".ui-dialog .tab-content .charsheet ";
const rule = (sel) => { const m = css.match(new RegExp(`(?:^|\\})\\s*${sel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\{([^}]*)\\}`)); return m ? m[1] : ""; };
const g = rule(`${P}.sheet-statuses-wrapper`);
check("C1 the Statuses wrapper is a grid of two columns and four rows, filled down the columns",
	/display: grid;/.test(g) && /grid-template-columns: 1fr 1fr;/.test(g) && /grid-template-rows: repeat\(4, var\(--cs_row_height\)\);/.test(g) && /grid-auto-flow: column;/.test(g), g);
const mg = rule(`${P}.sheet-dice-modifier-tabs`);
check("C3 the modifiers are a two-column grid", /display: grid;/.test(mg) && /grid-template-columns: 1fr 1fr;/.test(mg), mg);
check("C4 the Dice Modifiers heading spans both columns", /grid-column: 1 \/ -1;/.test(rule(`${P}.sheet-dice-modifier-tabs > h4`)));
check("C5 a modifier button is as tall as a Dice Rolls cell", /height: 32px;/.test(rule(`${P}.sheet-dice-modifier-tabs button[type="action"]`)) && /height: 32px;/.test(rule(`${P}.sheet-dice-roll-wrapper`)));
["sheet-dice", "sheet-dice_modifiers", "sheet-wounds", "sheet-statuses"].forEach((c) => {
	const r = rule(`${P}.${c}`);
	check(`C6 .${c} has the section border the top row's boxes have`, /border: 1px solid var\(--cs_dc_color\);/.test(r) && /box-sizing: border-box;/.test(r), r);
});
const m3 = rule(`${P}.sheet-middle-3col`);
check("C7 the middle row draws no frame of its own, so its blocks line up with the top row's boxes (Todo 126)", !!m3 && !/(^|;)\s*border(-left|-right|-top)?:/.test(m3) && !/padding: [1-9]/.test(m3), m3);
check("C2 a status input fills its column", /width: 100%;/.test(rule(`${P}.sheet-statuses-input`)));

/* W */
const quiet = { log: console.log, warn: console.warn };
console.log = () => {}; console.warn = () => {};
const H = {}; let S = {}; const q = []; const started = [];
const dispatch = (k, v) => (H[`change:${k}`] || []).forEach((h) => h({ sourceAttribute: k, newValue: v, sourceType: "player", triggerName: `change:${k}` }));
Object.assign(globalThis, {
	on: (e, f) => String(e).split(/\s+/).filter(Boolean).forEach((x) => (H[x] = H[x] || []).push(f)),
	getAttrs: (k, c) => q.push(() => c(Object.fromEntries(k.map((x) => [x, S[x] !== undefined ? S[x] : ""])))),
	setAttrs: (o, a, b) => { const done = typeof a === "function" ? a : b; q.push(() => { Object.assign(S, o); if (done) done(); }); },
	getSectionIDs: (s, c) => q.push(() => c([])), getSectionIDsOrdered: (s, c) => q.push(() => c([])), removeRepeatingRow() {},
	generateRowID: () => "-x", getTranslationByKey: (k) => TR[k] || false, getTranslationLanguage: () => "en", setTranslation() {},
	startRoll: (str, cb) => { started.push(str); if (cb) cb({ rollId: "r", results: {} }); }, finishRoll() {},
});
const W = new Function(js + "\n;return { getConditionLabel };")();
const drain = () => { let n = 0; while (q.length && n < 100000) { q.shift()(); n++; } };
const bloodied = W.getConditionLabel("bloodied");
const run = (seed, attr) => { S = Object.assign({ name: "Kira", strain: "10", strain_max: "10", hp: "10", pulphp_max: "10" }, seed); started.length = 0; dispatch(attr, S[attr]); drain(); };
const four = { status1: "A", status2: "B", status3: "C", status4: "D" };
run(Object.assign({}, four, { hp: "4" }), "hp");
check("W1 with four slots taken, Bloodied goes in the fifth", S.status5 === bloodied && !started.length, JSON.stringify([S.status5, started.length]));
run(Object.assign({}, four, { status5: "E", status6: "F", status7: "G", hp: "4" }), "hp");
check("W2 with seven taken, Bloodied goes in the eighth", S.status8 === bloodied && !started.length, S.status8);
run(Object.assign({}, four, { status5: "E", status6: "F", status7: "G", status8: "H", hp: "4" }), "hp");
const full = started.filter((s) => s.includes(TR["perk_roll_status_full-u"]));
check("W3 only all eight full posts the Status Full card", full.length === 1, String(full.length));
run(Object.assign({}, four, { status5: "E", status6: bloodied, hp: "9" }), "hp");
check("W4 healing above half empties Bloodied's slot, wherever it is", S.status6 === "", JSON.stringify(S.status6));
console.log = quiet.log; console.warn = quiet.warn;

if (fails.length) {
	console.log(`FAIL test_status_slots: ${fails.length} problem(s)`);
	fails.forEach((f) => console.log("  " + f));
	process.exit(1);
}
console.log("PASS test_status_slots: 1D5 and 1D7 gone, short modifier labels in a two-by-two grid, eight status slots in two columns that the condition watcher fills in order");
