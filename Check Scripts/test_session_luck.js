#!/usr/bin/env node
/* test_session_luck.js — Session Luck Recovery and the Fortune Favors the Bold reminder (Todo 77, 2026-12-30).
 *
 * Executes the whole worker under stub Roll20 globals and drives the real click handlers. startRoll evaluates every inline
 * roll of the string the sheet built, each die showing the face the case sets, so the gain the card prints comes from the
 * dice the card rolled. Volume I §9.7.
 *
 *   B  button    act_session-luck sits once in the Dice Rolls box, with no underscore after act_, laid over its cell; its
 *                hidden lock flag (default 1) is the sibling straight before it, and a locked button is dimmed and takes
 *                no clicks
 *   W  worker    a locked click rolls nothing; Clear Session unlocks; one roll then relocks; d100 above Luck gains 1d10 up
 *                to 95, at or below gains nothing; a Luck above 95 is never lowered; the card rolls a bare d100 (no
 *                modifier, Bonus or Penalty Dice)
 *   T  template  coc-dice-roll prints Luck, Gain and Luck now (the last two computed); coc-1, coc-vehicleattack and both
 *                attack cards print the Fortune line inside their Critical branch unless the roll sends nofortune; the
 *                Attribute, Luck, Death Save and minion rolls send nofortune and no Skill roll does; every key exists
 *
 * Usage: node test_session_luck.js ghost_of_arcadia.html [ghost_of_arcadia.css]
 */
const fs = require("fs");
const nodePath = require("path");
const say = console.log.bind(console);
console.log = () => {};
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const cssPath = process.argv[3] || nodePath.join(nodePath.dirname(htmlPath), "ghost_of_arcadia.css");
const html = fs.readFileSync(htmlPath, "utf8");
const css = fs.readFileSync(cssPath, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const TRANS = JSON.parse(fs.readFileSync(nodePath.join(nodePath.dirname(htmlPath), "translation.json"), "utf8"));
const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const markup = html.slice(0, html.indexOf('<script type="text/worker">')).replace(/<!--[\s\S]*?-->/g, "");
const fails = [];
const check = (name, ok, detail) => { if (!ok) fails.push(`${name}${detail ? ` — ${detail}` : ""}`); };
const eq = (name, got, want) => check(name, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);
const P = ".ui-dialog .tab-content .charsheet ";

/* ── stubs ────────────────────────────────────────────────────────────── */
let STORE = {}, CAPTURE = null, FACES = {}, STARTED = [], FINISHED = [];
const HANDLERS = [];
const on = (ev, fn) => { if (CAPTURE) CAPTURE.push({ events: String(ev).split(/\s+/), fn }); };
const getAttrs = (keys, cb) => { const out = {}; keys.forEach((k) => { out[k] = STORE[k] !== undefined ? STORE[k] : ""; }); cb(out); };
const setAttrs = (obj, opt, cb) => { Object.keys(obj).forEach((k) => { STORE[k] = String(obj[k]); }); const done = typeof opt === "function" ? opt : cb; if (typeof done === "function") done(); };
const fire = (token, info) => HANDLERS.filter((h) => h.events.includes(token)).forEach((h) => h.fn(info || { sourceAttribute: token }));
const evalInline = (expr) => {
	let e = expr.replace(/@\{([^}]*)\}/g, (m, a) => (STORE[a] !== undefined && STORE[a] !== "" ? `(${STORE[a]})` : "0"));
	e = e.replace(/(\d+)d(\d+)/gi, (m, n, s) => String(Number(n) * (FACES[s] !== undefined ? FACES[s] : 1)));
	try { return Function(`return (${e || 0})`)(); } catch (x) { return NaN; }
};
let ROLLID = 0;
const startRoll = (str, cb) => {
	const rollId = `r${++ROLLID}`;
	STARTED.push({ rollId, str });
	const results = {};
	for (const m of str.matchAll(/\{\{([a-z0-9_]+)=\[\[([\s\S]*?)\]\]\}\}/g)) results[m[1]] = { result: evalInline(m[2]) };
	if (typeof cb === "function") cb({ rollId, results });
	return rollId;
};
const finishRoll = (rollId, computed) => { FINISHED.push({ rollId, computed: computed || null }); };
Object.assign(globalThis, { on, getAttrs, setAttrs, getSectionIDs: (s, cb) => cb([]), removeRepeatingRow() {}, generateRowID: () => "-gen", getTranslationByKey: (k) => TRANS[k], startRoll, finishRoll });

try {
	CAPTURE = HANDLERS;
	new Function(worker)();
} catch (e) { say(`FAIL — worker threw at load: ${e.message}`); process.exit(1); }
CAPTURE = null;

/* ── B. button ────────────────────────────────────────────────────────── */
const btns = markup.match(/<button[^>]*name="act_session[^"]*"[^>]*>/g) || [];
eq("B1 one act_session-luck button, with no underscore after act_", btns.map((b) => (b.match(/name="([^"]+)"/) || [])[1]), [ "act_session-luck" ]);
check("B2 the button sits in the Dice Rolls grid, after the Custom roll",
	(() => { const g = markup.indexOf('<div class="sheet-dice-roll-grid">'), c = markup.indexOf('<div class="sheet-dice-custom">', g), b = markup.indexOf('name="act_session-luck"', g), end = markup.indexOf('<div class="sheet-dice_modifiers">', g); return g > 0 && c > g && b > c && b < end; })());
check("B3 the hidden lock flag (default 1) is the sibling straight before the button's cell",
	/<input type="hidden" class="sheet-session-luck-lock" name="attr_session_luck_lock" value="1"\/>\s*<div class="sheet-dice-roll-wrapper sheet-session-luck">[^]*?name="act_session-luck"/.test(markup));
check("B4 a locked button is dimmed and takes no clicks",
	new RegExp(`input\\.sheet-session-luck-lock:not\\(\\[value="0"\\]\\) \\+ \\.sheet-session-luck \\{[^}]*opacity: var\\(--cs_opacity_locked\\);[^}]*pointer-events: none;`).test(css));
check("B5 the action button is laid over its two-column cell", /\.sheet-session-luck \{[^}]*grid-column: span 2;/.test(css) && /\.sheet-session-luck button\[type="action"\] \{[^}]*position: absolute;[^}]*width: 100%;[^}]*height: 100%;[^}]*opacity: 0;/.test(css));

/* ── W. worker ────────────────────────────────────────────────────────── */
const reset = (luck, lock) => { STORE = { luck: String(luck), name: "Prism" }; if (lock !== undefined) STORE.session_luck_lock = lock; STARTED = []; FINISHED = []; };
const press = () => { fire("clicked:session-luck"); return FINISHED[FINISHED.length - 1] || null; };

reset(40);
press();
eq("W1 an unset lock (the default 1) rolls nothing", STARTED.length, 0);
reset(40, "1");
press();
eq("W2 a locked button rolls nothing", STARTED.length, 0);
reset(40, "1");
fire("clicked:clear_session_uses");
eq("W3 Clear Session unlocks Session Luck", STORE.session_luck_lock, "0");

FACES = { 100: 63, 10: 6 };
reset(40, "0");
let f = press();
eq("W4 above Luck: 40, a 63 and a 6 give Luck 46", STORE.luck, "46");
eq("W5 the card shows the gain and the new Luck", f && f.computed, { luckgain: "+6", lucknow: 46 });
eq("W6 the roll relocks the button", STORE.session_luck_lock, "1");
STARTED = [];
press();
eq("W7 a second press in the same session rolls nothing", STARTED.length, 0);

FACES = { 100: 40, 10: 6 };
reset(40, "0");
f = press();
eq("W8 at Luck: a 40 against 40 gains nothing", STORE.luck, "40");
eq("W9 the card says no gain", f && f.computed, { luckgain: TRANS["session_luck_no_gain-u"], lucknow: 40 });

FACES = { 100: 100, 10: 6 };
reset(94, "0");
f = press();
eq("W10 gains stop at 95: 94 and a 6 give 95, shown as +1", [ STORE.luck, f && f.computed && f.computed.luckgain ], [ "95", "+1" ]);
reset(97, "0");
press();
eq("W11 a Luck above 95 is never lowered", STORE.luck, "97");
FACES = { 100: 1, 10: 4 };
reset(0, "0");
press();
eq("W12 at Luck 0 any roll exceeds it", STORE.luck, "4");

reset(40, "0");
press();
const str = (STARTED[0] || {}).str || "";
check("W13 the card is coc-dice-roll with a bare d100 and the Luck it was made against, sent as a roll so the card boxes it", /^&\{template:coc-dice-roll\}/.test(str) && /\{\{diceroll=\[\[1d100\]\]\}\}/.test(str) && /\{\{luckwas=\[\[40\]\]\}\}/.test(str) && /\{\{luckgain=\[\[1d10\]\]\}\}/.test(str) && /\{\{lucknow=\[\[0\]\]\}\}/.test(str) && /\{\{modifier=\[\[0\]\]\}\}/.test(str), str);
check("W14 no modifier, Bonus or Penalty Dice reach the roll", !/dice_modifier|bonus|penalty/i.test(str), str);

/* ── T. templates ─────────────────────────────────────────────────────── */
const tpl = (n) => { const s = html.indexOf(`<rolltemplate class="sheet-rolltemplate-${n}">`); return s < 0 ? "" : html.slice(s, html.indexOf("</rolltemplate>", s)); };
const dr = tpl("coc-dice-roll");
check("T1 coc-dice-roll prints Luck, then the computed Gain and Luck now",
	/\{\{#luckwas\}\}[^]*?\{\{luckwas\}\}[^]*?\{\{\/luckwas\}\}\s*\{\{#luckgain\}\}[^]*?\{\{computed::luckgain\}\}[^]*?\{\{\/luckgain\}\}\s*\{\{#lucknow\}\}[^]*?\{\{computed::lucknow\}\}[^]*?\{\{\/lucknow\}\}/.test(dr));
[ "coc-1", "coc-vehicleattack", "coc-attack-1-impale", "coc-attack-1-noimpale" ].forEach((n) => {
	const t = tpl(n);
	check(`T2 ${n} prints the Fortune line inside its Critical branch unless nofortune is sent`,
		/\{\{#rollTotal\(\) roll1 1\}\}\s*<tr class="template_row_background">[^]*?data-i18n="critical"[^]*?<\/tr>\s*(?:<!--[^]*?-->\s*)?\{\{\^nofortune\}\}[^]*?data-i18n="card_fortune_note-u"[^]*?\{\{\/nofortune\}\}\s*\{\{\/rollTotal\(\) roll1 1\}\}/.test(t));
});
const rolls = [...markup.matchAll(/<button\b[^>]*>/g)].map((m) => m[0]).filter((b) => /type="roll"/.test(b)).map((b) => ({ name: (b.match(/name="([^"]+)"/) || [])[1], fort: /\{\{nofortune=1\}\}/.test(b), tpl: (b.match(/value="&\{template:([a-z0-9-]+)\}/) || [])[1] }));
const FORTUNE_TPL = [ "coc-1", "coc-vehicleattack", "coc-attack-1-impale", "coc-attack-1-noimpale" ];
const NON_SKILL = [ "roll_str_check", "roll_dex_check", "roll_pow_check", "roll_con_check", "roll_edu_check", "roll_siz_check", "roll_int_check", "roll_app_check", "roll_luck_check", "roll_con_check_nopenalty" ];
NON_SKILL.forEach((n) => check(`T3 ${n} sends nofortune`, rolls.some((r) => r.name === n && r.fort)));
const minion = rolls.filter((r) => /^roll_minion/.test(r.name) && FORTUNE_TPL.includes(r.tpl));
check("T4 every minion roll on a card with the Fortune line sends nofortune", minion.length >= 24 && minion.every((r) => r.fort), minion.filter((r) => !r.fort).map((r) => r.name).join(", "));
const leaked = rolls.filter((r) => r.fort && !NON_SKILL.includes(r.name) && !/^roll_minion/.test(r.name)).map((r) => r.name);
check("T5 no Skill roll sends nofortune", leaked.length === 0, leaked.join(", "));
check("T6 a Skill roll and a weapon attack carry no nofortune", rolls.some((r) => r.name === "roll_archery_mdr_check" && !r.fort) && rolls.some((r) => r.name === "roll_weapon1_mdr_attack_impale" && !r.fort));
[ "session_luck-u", "session_luck_title-u", "session_luck_was-u", "session_luck_gain-u", "session_luck_now-u", "session_luck_no_gain-u", "card_fortune_label-u", "card_fortune_note-u" ].forEach((k) => check(`T7 ${k} is in translation.json`, typeof TRANS[k] === "string" && TRANS[k].length > 0));

if (fails.length) { say(`FAIL test_session_luck (${fails.length})`); fails.forEach((x) => say("  " + x)); process.exit(1); }
say("PASS test_session_luck");
