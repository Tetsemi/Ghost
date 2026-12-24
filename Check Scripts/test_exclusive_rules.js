#!/usr/bin/env node
/*
 * Ghost of Arcadia — the exclusive rules shared since design reuse review D7 and D8 (2026-12-22).
 *
 * D7: one exclusive skill set rule, exclusiveSetUpdates(sets, values, cbName, lockName), used by the Careers
 * (applyExclusiveToSkillList) and by the Background limiter, which had its own copy and keeps its own lock names
 * (bg_<skill>_lock) and its 5-skill cap after it.
 * D8: one location rule for the Lifestyle feature and amenity rows, enforceLocExclusive(section, field, eventInfo), with
 * enforceLfLocExclusive and enforceLaLocExclusive as wrappers.
 *
 *   X1  exclusiveSetUpdates: one ticked locks the rest; several ticked keep the first in set order and untick and lock the rest;
 *       none ticked unlocks; it reports the skills it unticked and the locks it set
 *   X2  the Background limiter and applyExclusiveToSkillList both call it, and neither holds its own copy of the rule
 *   X3  executed Background limiter: with both members of an exclusive pair and three other skills ticked, the second member is
 *       unticked and locked, and the cap counts four ticked, so the other unticked skills stay unlocked
 *   X4  the career skill limiter calls it for the primary career's sets (Todo 104, 2026-12-24; it had its own copy) and no longer
 *       calls applyExclusiveToSkillList for that career; executed: a Dreamshaper with two Perform skills keeps the first in set order
 *       and unticks and locks the second (a secondary-list set), an Icon with one Perform locks the other Performs (a primary-list
 *       set), and a set skill a career's lists lack gets no lock (a synthetic career; the real lists are complete since item 125)
 *   X5  every skill a career's exclusive set names is on that career's lists and has its checkbox and lock on the Career tab
 *       (Todo 125, 2026-12-24: Etiquette (Specify) careers listed nine of the fourteen Etiquettes)
 *   L1  each wrapper is one call with its own section and field; executed, ticking a location box unticks the row's other six
 *       and touches no other row; unticking clears nothing
 *
 * Usage: node test_exclusive_rules.js ghost_of_arcadia.html
 */
const fs = require("fs");
const path = process.argv[2] || "ghost_of_arcadia.html";
const raw = fs.readFileSync(path, "utf8").replace(/\r/g, "");
const js = raw.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const code = js.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const fails = [];
const bad = (id, msg) => fails.push(`${id}: ${msg}`);

const body = (name) => {
	const i = code.indexOf(`const ${name} =`);
	if (i < 0) return "";
	const j = code.indexOf("\n};", i);
	return code.slice(i, j < 0 ? undefined : j);
};

/* X2 and L1 (text) */
const RULE = /checked\.length\s*>\s*1/;
const bg = body("registerBackgroundSkillLimiterV2"), ap = body("applyExclusiveToSkillList");
if (!/exclusiveSetUpdates\(/.test(bg)) bad("X2", "the Background limiter does not call exclusiveSetUpdates");
if (RULE.test(bg)) bad("X2", "the Background limiter still holds its own copy of the exclusive rule");
if (!/exclusiveSetUpdates\(/.test(ap)) bad("X2", "applyExclusiveToSkillList does not call exclusiveSetUpdates");
if (RULE.test(ap)) bad("X2", "applyExclusiveToSkillList still holds its own copy of the exclusive rule");
{
	const lim = body("registerCareerSkillLimiter");
	const cut = lim.indexOf('getSectionIDs("repeating_secondarycareer"');
	const primary = cut > -1 ? lim.slice(0, cut) : "";
	if (cut < 0) bad("X4", "the secondary career part of the career limiter was not found");
	if (!/exclusiveSetUpdates\(listedSets,/.test(primary)) bad("X4", "the career limiter does not apply exclusiveSetUpdates to the primary career's sets");
	if (/checkedSkill/.test(primary)) bad("X4", "the career limiter still holds its own copy of the exclusive rule");
	if (/applyExclusiveToSkillList\(/.test(primary)) bad("X4", "the primary career still runs applyExclusiveToSkillList as well");
}
if (!/const enforceLfLocExclusive = \(eventInfo\) => enforceLocExclusive\("repeating_lifestylefeatures", "lf_loc", eventInfo\);/.test(code))
	bad("L1", "enforceLfLocExclusive is not a one-line wrapper of enforceLocExclusive");
if (!/const enforceLaLocExclusive = \(eventInfo\) => enforceLocExclusive\("repeating_lifestyleamenities", "la_loc", eventInfo\);/.test(code))
	bad("L1", "enforceLaLocExclusive is not a one-line wrapper of enforceLocExclusive");

/* execute */
let STORE = {}, WRITES = [], HANDLERS = {};
Object.assign(globalThis, {
	on: (ev, fn) => { (HANDLERS[ev] = HANDLERS[ev] || []).push(fn); },
	getSectionIDs: (s, cb) => cb([]), getTranslationByKey: (k) => k, generateRowID: () => "-r",
	removeRepeatingRow: () => {}, setSectionOrder: () => {},
	getAttrs: (k, cb) => { const o = {}; k.forEach((x) => (o[x] = STORE[x] !== undefined ? STORE[x] : "")); cb(o); },
	setAttrs: (o, opt, cb) => { WRITES.push(Object.assign({}, o)); const d = typeof opt === "function" ? opt : cb; if (typeof d === "function") d(); },
});
const realLog = console.log;
console.log = () => {};
let mod;
try {
	mod = new Function(js + "\nreturn { exclusiveSetUpdates, registerBackgroundSkillLimiterV2, backgroundDataMap, enforceLfLocExclusive, enforceLaLocExclusive, registerCareerSkillLimiter, careerDataMap };")();
} catch (e) { console.log = realLog; console.log("FAIL - the worker threw while loading: " + e.message); process.exit(1); }

try {
	/* X1 */
	const cb = (s) => `cb_${s}`, lk = (s) => `lk_${s}`;
	const sets = [["a", "b", "c"]];
	let r = mod.exclusiveSetUpdates(sets, { cb_b: "1" }, cb, lk);
	if (r.update.lk_a !== "1" || r.update.lk_b !== "0" || r.update.lk_c !== "1" || r.unchecked.size)
		bad("X1", `one ticked: ${JSON.stringify(r.update)}`);
	r = mod.exclusiveSetUpdates(sets, { cb_b: "1", cb_c: "1" }, cb, lk);
	/* every member but the first ticked one is written unticked and locked, a ticked or not (as both copies did) */
	if (r.update.lk_b !== "0" || r.update.cb_c !== "0" || r.update.lk_c !== "1" || r.update.lk_a !== "1" || "cb_b" in r.update || !r.unchecked.has("c") || r.unchecked.has("b"))
		bad("X1", `two ticked should keep b and untick c: ${JSON.stringify(r.update)}`);
	if (!r.locked.has("lk_a") || !r.locked.has("lk_c") || r.locked.has("lk_b")) bad("X1", "the locks it reports are wrong");
	r = mod.exclusiveSetUpdates(sets, {}, cb, lk);
	if (r.update.lk_a !== "0" || r.update.lk_b !== "0" || r.update.lk_c !== "0" || r.locked.size) bad("X1", `none ticked: ${JSON.stringify(r.update)}`);

	/* X4 (executed): getAttrs and setAttrs here run their callbacks at once, so the store holds the result when the call returns */
	const limit = (career, ticks) => {
		STORE = { primary_career: career }; WRITES = [];
		ticks.forEach((k) => (STORE[`cs_${career}_${k}_mdr_checkbox`] = "1"));
		const sw = globalThis.setAttrs;
		globalThis.setAttrs = (o, opt, cb) => { Object.assign(STORE, o); sw(o, opt, cb); };
		mod.registerCareerSkillLimiter();
		globalThis.setAttrs = sw;
		return STORE;
	};
	let w = limit("dreamshaper", ["perform_dance", "perform_vocal"]);
	if (w.cs_dreamshaper_perform_dance_mdr_checkbox !== "1" || w.cs_dreamshaper_perform_vocal_mdr_checkbox !== "0" || w.cs_dreamshaper_perform_vocal_mdr_checkbox_lock !== "1" || w.cs_dreamshaper_perform_dance_mdr_checkbox_lock !== "0")
		bad("X4", `Dreamshaper with Dance and Vocal should keep Dance and untick and lock Vocal: ${JSON.stringify({ d: w.cs_dreamshaper_perform_dance_mdr_checkbox, v: w.cs_dreamshaper_perform_vocal_mdr_checkbox, vl: w.cs_dreamshaper_perform_vocal_mdr_checkbox_lock })}`);
	w = limit("icon", ["perform_acting"]);
	if (w.cs_icon_perform_dance_mdr_checkbox_lock !== "1" || w.cs_icon_perform_acting_mdr_checkbox_lock !== "0") bad("X4", "Icon with Acting should lock the other Performs");
	w = limit("mindbender", ["etiquette_magi"]);
	if (w.cs_mindbender_etiquette_military_mdr_checkbox_lock !== "1") bad("X4", "Mindbender with Etiquette (Magi) should lock the other listed Etiquettes");
	/* a set naming a skill the lists lack (as Faceman, Mindbender and Sigilbound did before item 125): a synthetic career */
	mod.careerDataMap.zz_test = { primary_skills: { pa: "x" }, secondary_skills: { sa: "x", sb: "x" }, exclusive_skill_sets: [["sa", "sb", "sz"]] };
	w = limit("zz_test", ["sa"]);
	if (w.cs_zz_test_sb_mdr_checkbox_lock !== "1") bad("X4", "the synthetic career's listed set member was not locked");
	if ("cs_zz_test_sz_mdr_checkbox_lock" in w) bad("X4", "a lock was written for a set skill the career's lists lack");
	delete mod.careerDataMap.zz_test;

	/* X5 */
	for (const [ck, c] of Object.entries(mod.careerDataMap)) {
		const listed = new Set([...Object.keys(c.primary_skills || {}), ...Object.keys(c.secondary_skills || {})]);
		const off = (c.exclusive_skill_sets || []).flat().filter((k) => !listed.has(k));
		if (off.length) bad("X5", `${ck}: its exclusive sets name skills its lists lack: ${off.join(", ")}`);
		const noRow = (c.exclusive_skill_sets || []).flat().filter((k) => listed.has(k) && !(raw.includes(`name="attr_cs_${ck}_${k}_mdr_checkbox"`) && raw.includes(`name="attr_cs_${ck}_${k}_mdr_checkbox_lock"`)));
		if (noRow.length) bad("X5", `${ck}: set skills with no Career tab checkbox and lock: ${noRow.join(", ")}`);
	}

	/* X3: a synthetic background, seven trained skills, one exclusive pair */
	mod.backgroundDataMap.zz_test = { trained_skills: ["sa", "sb", "sc", "sd", "se", "sf", "sg"], exclusive_skill_sets: [["sa", "sb"]] };
	mod.registerBackgroundSkillLimiterV2();
	const h = Object.entries(HANDLERS).map(([e, fns]) => [e, fns.filter((fn) => /BG Limiter v2/.test(String(fn)))]).find(([, fns]) => fns.length);
	if (!h) bad("X3", "no Background limiter handler was registered");
	else {
		STORE = { background_choice: "zz_test" };
		["sa", "sb", "sc", "sd", "se"].forEach((s) => (STORE[`bg_${s}_mdr_checkbox`] = "1"));
		WRITES = [];
		h[1][0]();
		const w = Object.assign({}, ...WRITES);
		if (w.bg_sb_mdr_checkbox !== "0" || w.bg_sb_lock !== "1") bad("X3", `the second pair member was not unticked and locked: ${JSON.stringify(w)}`);
		if (w.bg_sa_lock !== "0") bad("X3", "the first pair member was locked");
		if (w.bg_sf_lock !== "0" || w.bg_sg_lock !== "0") bad("X3", `with four skills left ticked the cap of 5 locked the others: sf ${w.bg_sf_lock}, sg ${w.bg_sg_lock}`);
	}

	/* L1 (executed) */
	const keys = ["r", "1", "2", "3", "4", "5", "6"];
	[["enforceLfLocExclusive", "repeating_lifestylefeatures", "lf_loc"], ["enforceLaLocExclusive", "repeating_lifestyleamenities", "la_loc"]].forEach(([fn, sec, f]) => {
		STORE = {}; keys.forEach((k) => (STORE[`${sec}_-a_${f}_${k}`] = "1"));
		STORE[`${sec}_-b_${f}_1`] = "1";
		WRITES = [];
		mod[fn]({ sourceAttribute: `${sec}_-a_${f}_2` });
		const w = WRITES[0] || {};
		const want = keys.filter((k) => k !== "2").map((k) => `${sec}_-a_${f}_${k}`).sort();
		if (JSON.stringify(Object.keys(w).sort()) !== JSON.stringify(want) || Object.values(w).some((v) => v !== "0"))
			bad("L1", `${fn}: ticking box 2 wrote ${JSON.stringify(w)}`);
		STORE[`${sec}_-a_${f}_2`] = "0"; WRITES = [];
		mod[fn]({ sourceAttribute: `${sec}_-a_${f}_2` });
		if (WRITES.some((x) => Object.keys(x).some((k) => k.includes(`_${f}_`)))) bad("L1", `${fn}: unticking a box cleared others`);
	});
} catch (e) { bad("E", "threw: " + e.message); }

console.log = realLog;
if (fails.length) { fails.forEach((f) => console.log("FAIL - " + f)); process.exit(1); }
console.log("PASS - one exclusive skill set rule for Careers (the career limiter included) and Backgrounds, one location rule for the Lifestyle rows");
