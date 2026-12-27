#!/usr/bin/env node
/*
 * Ghost of Arcadia — the Speed Rating follows the author's formula, in one place (author, Q37; Todo 150).
 *
 * Speed Rating = (DEX + Athletics% - condition penalties) / 10, rounded down, held to 0-14; Bloodied, Tired and Majorly Wounded take -10 each,
 * at most -30; the roll-modifier buttons and other ordinary modifiers do not change it.
 *   F  speedRating: the plain case, all three conditions (-30, not the old -20), the 14 cap and the 0 floor
 *   C  recalcMov executed for a character with all three conditions, and the roll modifier changing nothing
 *   M  recalcMinionMov executed for a minion row with all three conditions
 *   S  source: speedRating is the only formula, mov is written only by recalcMov, the skill total worker writes no mov, and both refresh on open
 *
 * Usage: node test_speed_rating.js ghost_of_arcadia.html
 */
const fs = require("fs"), nodePath = require("path");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const html = fs.readFileSync(htmlPath, "utf8").replace(/\r/g, "");
const TR = JSON.parse(fs.readFileSync(nodePath.join(nodePath.dirname(htmlPath), "translation.json"), "utf8"));
const js = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const fails = [];
const check = (n, ok, d) => { if (!ok) fails.push(`${n}${d ? ` — ${d}` : ""}`); };
const quiet = { log: console.log, warn: console.warn };
console.log = () => {}; console.warn = () => {};
const H = {}; let S = {}; const q = []; const timers = []; let rowSeq = 0;
/* Roll20 keeps the active character for an event and its getAttrs/setAttrs/getSectionIDs callbacks, and loses it in a setTimeout callback */
let ctx = true;
const needCtx = (f) => { if (!ctx) { errors.push(`${f} with no active character`); return false; } return true; };
const errors = [];
const rows = { repeating_minion: ["-m1"] };
const dispatch = (k, v) => {
	const m = k.match(/^(repeating_[a-z0-9]+)_([^_]+)_(.+)$/);
	const evs = m ? [`change:${m[1]}:${m[3]}`, `change:${m[1]}`] : [`change:${k}`];
	evs.forEach((e) => (H[e] || []).forEach((h) => h({ sourceAttribute: k, newValue: v, sourceType: "player", triggerName: e })));
};
Object.assign(globalThis, {
	on: (e, f) => String(e).split(/\s+/).filter(Boolean).forEach((x) => (H[x] = H[x] || []).push(f)),
	getAttrs: (k, c) => needCtx("getAttrs") && q.push(() => c(Object.fromEntries(k.map((x) => [x, S[x] !== undefined ? S[x] : ""])))),
	setAttrs: (o, a, b) => {
		if (!needCtx("setAttrs")) return;
		const done = typeof a === "function" ? a : b;
		const silent = a && typeof a === "object" && a.silent;
		q.push(() => {
			const changed = Object.keys(o).filter((k) => String(S[k] === undefined ? "" : S[k]) !== String(o[k]));
			Object.assign(S, o);
			if (!silent) changed.forEach((k) => dispatch(k, o[k]));
			if (done) done();
		});
	},
	getActiveCharacterId: () => (ctx ? "-c1" : undefined), setTimeout: (f) => timers.push(f), getSectionIDs: (s, c) => needCtx("getSectionIDs") && q.push(() => c((rows[s] || []).slice())), getSectionIDsOrdered: (s, c) => q.push(() => c((rows[s] || []).slice())),
	removeRepeatingRow() {}, generateRowID: () => `-r${++rowSeq}`,
	getTranslationByKey: (k) => TR[k] || false, getTranslationLanguage: () => "en", setTranslation() {},
	startRoll() {}, finishRoll() {},
});
const W = new Function(js + "\n;return { speedRating, recalcMov, recalcMinionMov };")();
const drain = () => { let n = 0; while (q.length && n < 100000) { q.shift()(); n++; } };

/* F */
check("F1 DEX 60 + Athletics 45 gives 10", W.speedRating("60", "45", false, false, false) === 10, W.speedRating("60", "45", false, false, false));
check("F2 all three conditions take 30: (105 - 30) / 10 = 7", W.speedRating(60, 45, true, true, true) === 7, W.speedRating(60, 45, true, true, true));
check("F3 two conditions take 20", W.speedRating(60, 45, true, true, false) === 8);
check("F4 held to 14", W.speedRating(90, 90, false, false, false) === 14);
check("F5 held to 0", W.speedRating(5, 0, true, true, true) === 0, W.speedRating(5, 0, true, true, true));
check("F6 rounded down", W.speedRating(61, 47, false, false, false) === 10);

/* C */
const ALL3 = { dex: "60", athletics_skill_mdr: "45", major_wounds_checkbox: "1", hp: "4", pulphp_max: "12", strain: "3", strain_max: "20" };
S = Object.assign({}, ALL3, { dice_modifier_manual: "20", dice_modifier_checkbox: "-10" });
W.recalcMov(); drain();
check("C1 a character with all three conditions moves 7", String(S.mov) === "7", S.mov);
S.dice_modifier_manual = "-20"; S.dice_modifier_checkbox = "-30";
W.recalcMov(); drain();
check("C2 the roll modifier does not change it", String(S.mov) === "7", S.mov);
S = Object.assign({}, ALL3, { major_wounds_checkbox: "0", hp: "12", strain: "20" });
W.recalcMov(); drain();
check("C3 with no condition it moves 10", String(S.mov) === "10", S.mov);

/* M */
const P = "repeating_minion_-m1_";
S = { [P + "minionattr5"]: "60", [P + "minion_athletics"]: "45", [P + "minion_major_wounds_checkbox"]: "1", [P + "minionhp"]: "2", [P + "minionhp_max"]: "10", [P + "minionmp"]: "1", [P + "minionmp_max"]: "10" };
W.recalcMinionMov("-m1"); drain();
check("M1 a minion row with all three conditions moves 7", S[P + "minionmove"] === "7", S[P + "minionmove"]);

/* S */
const code = js.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");
check("S1 speedRating is the only Speed Rating formula", (code.match(/Math\.floor\([^;]*\/ 10\)/g) || []).filter((m) => /dex|Dex|ath/.test(m)).length === 1, JSON.stringify(code.match(/Math\.floor\([^;]*\/ 10\)/g)));
const movWrites = code.match(/setAttrs\(\{\s*mov:|update\.mov\b|\["mov"\]\s*=/g) || [];
check("S2 mov is written only by recalcMov", movWrites.length === 1, JSON.stringify(movWrites));
check("S3 the skill total worker no longer reads the roll modifier for it", !/update\.mov/.test(code));
const open = code.slice(code.indexOf("const afterAllSets"), code.indexOf("const runAfterMigration"));
check("S4 both refresh on open", /recalcMov\(\);/.test(open) && /getSectionIDs\("repeating_minion", \(ids\) => ids\.forEach\(recalcMinionMov\)\)/.test(open));

if (fails.length) { quiet.log(`FAIL — ${fails.length} problem(s):`); fails.forEach((f) => quiet.log("   " + f)); process.exit(1); }
quiet.log("PASS — the Speed Rating is the author's formula in one place, for characters and minion rows, and ignores the roll modifier");
