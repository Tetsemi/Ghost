#!/usr/bin/env node
/*
 * Ghost of Arcadia — a picked career that is locked says what it still needs (Kameron, 2026-12-27, Todo 157).
 *
 * updateCareerReadyState writes career_unmet_show and career_unmet_note, the line under the later career list:
 *   U  executing the worker: Bladeweaver picked with its Shadowblade capstone at Melee Weapons 59% shows one block naming Bladeweaver and
 *      only the unmet Melee Weapons condition; without the capstone too, both conditions; at 60% with the capstone the line is hidden and
 *      empty; a career with no requirements, or none picked, never shows; two locked careers give two blocks; a skill change updates it
 *   P  unmetEntryRequirements keeps an unmet "any" whole and drops the met parts of an "all"
 *   S  markup, CSS and keys: the line sits after the refusal line, hidden until its flag is "1", with its two translation keys
 *
 * Usage: node test_career_unmet.js ghost_of_arcadia.html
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
const rows = { repeating_secondarycareer: ["-s1", "-s2"] };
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
const W = new Function(js + "\n;registerCareerReadyWatchers(); sheetInitComplete = true; return { careerDataMap, updateCareerReadyState, unmetEntryRequirements };")();
const drain = () => {
	let n = 0;
	while ((q.length || timers.length) && n < 400000) {
		while (q.length && n < 400000) { q.shift()(); n++; }
		if (timers.length) { const t = timers.shift(); ctx = false; try { t(); } finally { ctx = true; } n++; }
	}
};
const R1 = "repeating_secondarycareer_-s1_secondary_career", R2 = "repeating_secondarycareer_-s2_secondary_career";
const cap = Object.entries(W.careerDataMap.shadowblade.talents).find(([, t]) => t.capstone)[0];
const head = TR["career_unmet_requirements-u"].replace(/%career%/g, TR["career_hexbreaker-u"]);
const melee = `${TR["melee_weapons-u"]} ≥ 60%`;
const run = (st) => { Object.keys(S).forEach((k) => delete S[k]); Object.assign(S, { primary_career: "shadowblade", [R1]: "", [R2]: "" }, st); W.updateCareerReadyState(); drain(); };
const note = () => S.career_unmet_note || "";

run({ [`shadowblade_${cap}`]: "1", [R1]: "hexbreaker", melee_weapons_mdr: "59" });
check("U1 a locked Bladeweaver shows the line", S.career_unmet_show === "1" && note().startsWith(head + "\n"), JSON.stringify([S.career_unmet_show, note()]));
check("U2 it names only the unmet Melee Weapons condition", note().includes(melee) && !note().includes(TR["career_entryreq_capstone-u"]), JSON.stringify(note()));
run({ [R1]: "hexbreaker", melee_weapons_mdr: "59" });
check("U3 without the capstone both conditions show", note().includes(melee) && note().includes(TR["career_entryreq_capstone-u"]), JSON.stringify(note()));
run({ [`shadowblade_${cap}`]: "1", [R1]: "hexbreaker", melee_weapons_mdr: "60" });
check("U4 met: the line is hidden and empty", S.career_unmet_show === "0" && note() === "", JSON.stringify([S.career_unmet_show, note()]));
run({ [R1]: "marksman", melee_weapons_mdr: "0" });
check("U5 a career with no requirements never shows", S.career_unmet_show === "0" && note() === "", JSON.stringify(note()));
run({});
check("U6 no later career: hidden", S.career_unmet_show === "0", S.career_unmet_show);
run({ [R1]: "hexbreaker", [R2]: "bioforged", melee_weapons_mdr: "0" });
check("U7 two locked careers give two blocks", note().split("\n\n").length === 2 && note().includes(TR["career_bioforged-u"]), JSON.stringify(note()));
run({ [`shadowblade_${cap}`]: "1", [R1]: "hexbreaker", melee_weapons_mdr: "59" });
setAttrs({ melee_weapons_mdr: "60" }); drain();
check("U8 a skill change clears it", S.career_unmet_show === "0" && note() === "", JSON.stringify([S.career_unmet_show, note()]));

/* P */
const has = {}, anc = {};
const vals = { arcanotech_mdr: "40", mechanics_mdr: "10" };
const p1 = W.unmetEntryRequirements({ all: [ { type: "skill", key: "athletics", min: 10 }, { any: [ { type: "skill", key: "arcanotech", min: 60 }, { type: "skill", key: "mechanics", min: 60 } ] } ] }, Object.assign({ athletics_mdr: "20" }, vals), has, anc);
check("P1 the met part of an all is dropped and an unmet any is kept whole", !!p1 && Array.isArray(p1.any) && p1.any.length === 2, JSON.stringify(p1));
check("P2 met requirements give null", W.unmetEntryRequirements({ type: "skill", key: "athletics", min: 10 }, { athletics_mdr: "20" }, has, anc) === null);

/* S */
const markup = html.slice(0, html.indexOf('<script type="text/worker">')).replace(/<!--[\s\S]*?-->/g, "");
const css = fs.readFileSync(nodePath.join(nodePath.dirname(htmlPath), "ghost_of_arcadia.css"), "utf8").replace(/\r/g, "");
check("S1 the line follows the refusal line, once", markup.indexOf('name="attr_career_unmet_note"') > markup.indexOf('name="attr_career_refused_note"') && markup.split('name="attr_career_unmet_note"').length === 2);
check("S2 hidden until its flag is 1", /input\.sheet-career-unmet-show:not\(\[value="1"\]\) \+ \.sheet-career-unmet-strip \{\s*display: none;/.test(css));
check("S3 the two keys exist", !!TR["career_unmet_label-u"] && !!TR["career_unmet_requirements-u"]);

if (fails.length) { quiet.log(`FAIL — ${fails.length} problem(s):`); fails.forEach((f) => quiet.log("   " + f)); process.exit(1); }
quiet.log("PASS — a picked career that is locked is named under the later career list with what it still needs, and the line clears when it is met");
