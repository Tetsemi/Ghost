#!/usr/bin/env node
/*
 * Ghost of Arcadia — capacity used by cyberware mods (design reuse review D9, 2026-12-22).
 *
 * Cyberoptics, cyberaudio and each cyberlimb row sum the capacity of their installed mods the same way: the eight slots'
 * <stem>_mod<n>_capreq where <stem>_show_mod<n> is ticked, written to <stem>_capacity_used_mdr. One function,
 * recalcModCapacityUsed(stem), does it; recalcOpticsCapacityUsed, recalcAudioCapacityUsed and recalcLimbCapacityUsed are
 * wrappers so no call site moved.
 *
 *   C1  exactly one function body sums capreq (no copy has come back)
 *   C2  each wrapper is one call to recalcModCapacityUsed with its own stem
 *   E1  executed: for optics, audio and a cyberlimb row, the written total is the sum of the ticked slots' capreq,
 *       unticked slots and unreadable capreq count 0, and only that item's total and its over-Capacity flag are written
 *   E2  the flag (<stem>_capacity_over, Todo 62) is "1" only when the total is above the chassis Capacity (<stem>_capacity_mdr)
 *
 * Usage: node test_capacity_used.js ghost_of_arcadia.html
 */
const fs = require("fs");
const path = process.argv[2] || "ghost_of_arcadia.html";
const raw = fs.readFileSync(path, "utf8").replace(/\r/g, "");
const js = raw.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const code = js.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const fails = [];
const bad = (id, msg) => fails.push(`${id}: ${msg}`);

/* C1: the capreq sum is written once */
const sums = (code.match(/_capreq`\],\s*10\)\s*\|\|\s*0;\s*\n\s*return sum \+ \(checked \? capreq : 0\)/g) || []).length;
if (sums !== 1) bad("C1", `the capacity sum appears ${sums} times in the worker, expected 1 (recalcModCapacityUsed)`);
if (!/const recalcModCapacityUsed = \(stem\) =>/.test(code)) bad("C1", "recalcModCapacityUsed(stem) is not declared");

/* C2: the wrappers */
const wrappers = {
	recalcOpticsCapacityUsed: /const recalcOpticsCapacityUsed = \(\) => recalcModCapacityUsed\("cyberoptics"\);/,
	recalcAudioCapacityUsed: /const recalcAudioCapacityUsed = \(\) => recalcModCapacityUsed\("cyberaudio"\);/,
	recalcLimbCapacityUsed: /const recalcLimbCapacityUsed = \(prefix\) => recalcModCapacityUsed\(prefix \+ "limb"\);/,
};
Object.entries(wrappers).forEach(([n, re]) => { if (!re.test(code)) bad("C2", `${n} is not a one-line wrapper of recalcModCapacityUsed`); });

/* E1: execute */
let STORE = {}, WRITES = [];
Object.assign(globalThis, {
	on: () => {}, getSectionIDs: (s, cb) => cb([]), getTranslationByKey: (k) => k, generateRowID: () => "-r",
	removeRepeatingRow: () => {}, setSectionOrder: () => {},
	getAttrs: (k, cb) => { const o = {}; k.forEach((x) => (o[x] = STORE[x] !== undefined ? STORE[x] : "")); cb(o); },
	setAttrs: (o, opt, cb) => { WRITES.push(Object.assign({}, o)); const d = typeof opt === "function" ? opt : cb; if (typeof d === "function") d(); },
});
const realLog = console.log;
console.log = () => {};
let mod;
try {
	mod = new Function(js + "\nreturn { recalcOpticsCapacityUsed, recalcAudioCapacityUsed, recalcLimbCapacityUsed };")();
} catch (e) { console.log = realLog; console.log("FAIL - the worker threw while loading: " + e.message); process.exit(1); }

const seed = (stem) => {
	const s = {};
	/* slots 1, 3, 8 ticked with 2, 5, 1; slot 4 ticked with an unreadable value; slot 2 unticked with 9 */
	s[`${stem}_show_mod1`] = "1"; s[`${stem}_mod1_capreq`] = "2";
	s[`${stem}_show_mod2`] = "0"; s[`${stem}_mod2_capreq`] = "9";
	s[`${stem}_show_mod3`] = "1"; s[`${stem}_mod3_capreq`] = "5";
	s[`${stem}_show_mod4`] = "1"; s[`${stem}_mod4_capreq`] = "x";
	s[`${stem}_show_mod8`] = "1"; s[`${stem}_mod8_capreq`] = "1";
	return s;
};
const cases = [
	["optics", "cyberoptics", () => mod.recalcOpticsCapacityUsed()],
	["audio", "cyberaudio", () => mod.recalcAudioCapacityUsed({ sourceAttribute: "cyberaudio_show_mod1" })],
	["cyberlimb row", "repeating_cyberlimbs_-abc_limb", () => mod.recalcLimbCapacityUsed("repeating_cyberlimbs_-abc_")],
];
try {
	cases.forEach(([label, stem, call]) => {
		STORE = seed(stem); WRITES = [];
		call();
		STORE[`${stem}_capacity_mdr`] = "6";
		const want = { [`${stem}_capacity_used_mdr`]: "8", [`${stem}_capacity_over`]: "1" };
		const got = WRITES.length === 1 ? WRITES[0] : null;
		if (JSON.stringify(got) !== JSON.stringify(want)) bad("E1", `${label}: wrote ${JSON.stringify(WRITES)}, expected ${JSON.stringify([want])}`);
		[["8", "0"], ["7", "1"]].forEach(([cap, flag]) => {
			STORE[`${stem}_capacity_mdr`] = cap; WRITES = [];
			call();
			if (!WRITES[0] || WRITES[0][`${stem}_capacity_over`] !== flag) bad("E2", `${label}: Capacity ${cap} with 8 used wrote over ${JSON.stringify(WRITES[0])}, expected ${flag}`);
		});
	});
} catch (e) { bad("E1", "threw: " + e.message); }

console.log = realLog;
if (fails.length) { fails.forEach((f) => console.log("FAIL - " + f)); process.exit(1); }
console.log("PASS - capacity used: one recalcModCapacityUsed, three wrappers, ticked slots summed for optics, audio and a cyberlimb row, and flagged over the chassis Capacity");
