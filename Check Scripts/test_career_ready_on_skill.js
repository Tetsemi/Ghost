#!/usr/bin/env node
/*
 * Ghost of Arcadia — a career's lock follows its requirements as they change (Todo 156, found 2026-12-27).
 *
 * The career locks (<career>_ready) were recomputed after a skill, capstone or Awakening change from a setTimeout, and a Roll20 sheet worker
 * has no active character inside a setTimeout callback, so the update never ran: Bladeweaver picked at Melee Weapons 59% stayed locked
 * after the skill reached 60% until its select was changed. The harness models that: getAttrs, setAttrs and getSectionIDs refuse to run
 * outside an event or its callbacks, as Roll20 does.
 *   R  executing the worker: picked at 59% Bladeweaver is locked; raising Melee Weapons to 60% unlocks it, and lowering it locks it again,
 *      with no attr call made without a character
 *   B  a burst of skill changes ends with the right lock
 *   S  source: no setTimeout or setInterval callback in the worker reaches getAttrs, setAttrs, getSectionIDs or the career update
 *
 * Usage: node test_career_ready_on_skill.js ghost_of_arcadia.html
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
const rows = { repeating_secondarycareer: ["-s1"] };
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
const W = new Function(js + "\n;registerCareerReadyWatchers(); sheetInitComplete = true; return { careerDataMap, updateCareerReadyState };")();
const drain = () => {
	let n = 0;
	while ((q.length || timers.length) && n < 400000) {
		while (q.length && n < 400000) { q.shift()(); n++; }
		if (timers.length) { const t = timers.shift(); ctx = false; try { t(); } finally { ctx = true; } n++; }
	}
};
const ROW = "repeating_secondarycareer_-s1_secondary_career";
const cap = Object.entries(W.careerDataMap.shadowblade.talents).find(([, t]) => t.capstone)[0];
Object.assign(S, { primary_career: "shadowblade", [`shadowblade_${cap}`]: "1", [ROW]: "hexbreaker", melee_weapons: "59", melee_weapons_mdr: "59" });
W.updateCareerReadyState(); drain();
check("R0 picked at Melee Weapons 59%, Bladeweaver is locked", S.hexbreaker_ready === "0", S.hexbreaker_ready);
const skill = (v) => { setAttrs({ melee_weapons_mdr: v }); drain(); };
skill("60");
check("R1 raising Melee Weapons to 60% unlocks Bladeweaver with no other change", S.hexbreaker_ready === "1", S.hexbreaker_ready);
skill("59");
check("R2 lowering it to 59% locks it again", S.hexbreaker_ready === "0", S.hexbreaker_ready);
check("R3 no attr call was made without an active character", errors.length === 0, errors.slice(0, 3).join("; "));

/* B: several skills in one write, the last one deciding */
setAttrs({ unarmed_mdr: "70", dodge_mdr: "50", stealth_mdr: "40", athletics_mdr: "55", melee_weapons_mdr: "61" }); drain();
check("B1 a burst of skill changes ends with Bladeweaver unlocked", S.hexbreaker_ready === "1", S.hexbreaker_ready);
setAttrs({ melee_weapons_mdr: "20", unarmed_mdr: "71" }); drain();
check("B2 and a second burst ends with it locked", S.hexbreaker_ready === "0", S.hexbreaker_ready);

/* S: source */
const code = js.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");
const timerCalls = [...code.matchAll(/\bset(?:Timeout|Interval)\(/g)].map((m) => {
	let i = m.index + m[0].length, depth = 1;
	while (depth && i < code.length) { if (code[i] === "(") depth++; else if (code[i] === ")") depth--; i++; }
	return code.slice(m.index, i);
});
const bad = timerCalls.filter((c) => /getAttrs|setAttrs|getSectionIDs|updateCareerReadyState|safeGetAttrs/.test(c) || !/^setTimeout\(endSilent, 0\)$/.test(c));
check("S1 the only timer in the worker is setTimeout(endSilent, 0), which touches no attr", bad.length === 0, bad.join(" | ").slice(0, 200));

if (fails.length) { quiet.log(`FAIL — ${fails.length} problem(s):`); fails.forEach((f) => quiet.log("   " + f)); process.exit(1); }
quiet.log("PASS — a career's lock follows a skill change at once, with no attr call outside a character's context");
