#!/usr/bin/env node
/* Creation limits (Todo 38, 42 and 43, ruled 2026-12-19). The credit cap is enforced until char_creation_lock is set.
 *  - Skill cap: Bs + SP (the base plus the points in the SP box) is cut back to 75 until the lock (skill points and Foundational XP combined), and to 90 after it.
 *    Language (Own) is the exception before the lock (it begins at EDU) and also stops at 90. The displayed total of every skill stops at 90 (Todo 42).
 *  - Bs / SP / Val (Todo 43): the calculator, the one-time migration of an older character's box, and the new-character seeding.
 *  - Starting credits: every character begins with 20,000 credits; XP -> Credits and the Debt grant are added on top. The cap is on hand-entered Transfer In
 *    rows (no money_xp_source) only. A value that would go over is cut back on the row being edited. An XP -> Credits row that predates the sync
 *    (ledger_credit_legacy) was typed in by hand, so its credits are added to the allowance.
 * Executes the worker with a repeating-section store and change dispatch through the real handlers.
 * Usage: node test_creation_limits.js ghost_of_arcadia.html */
const fs = require("fs");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const html = fs.readFileSync(htmlPath, "utf8");
const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const say = console.log.bind(console); console.log = () => {};
const fails = [];
const eq = (g, w, what) => { if (JSON.stringify(g) !== JSON.stringify(w)) fails.push(`${what}: got ${JSON.stringify(g)} want ${JSON.stringify(w)}`); };

let S = {}; const H = {};
const fire = (e, i) => (H[e] || []).slice().forEach((h) => h(i || {}));
const rowsOf = (section) => { const set = new Set(); Object.keys(S).forEach((k) => { const m = k.match(new RegExp(`^repeating_${section}_(.+?)_[a-z_]+$`)); if (m) set.add(m[1]); }); return [...set]; };
Object.assign(globalThis, {
	on: (e, f) => String(e).trim().split(/\s+/).forEach((k) => (H[k] = H[k] || []).push(f)),
	getAttrs: (ks, cb) => cb(Object.fromEntries(ks.map((k) => [k, S[k] !== undefined ? S[k] : ""]))),
	setAttrs: (o, a, b) => {
		const done = typeof a === "function" ? a : b, ev = [];
		for (const k in o) { const v = String(o[k]); if (S[k] !== v) { const old = S[k]; S[k] = v; ev.push([k, v, old]); } }
		if (!(a && a.silent)) ev.forEach(([k, v, old]) => {
			const g = k.match(/^(repeating_[a-z]+)_.+?_([a-z_]+)$/);
			fire(`change:${k}`, { sourceAttribute: k, newValue: v, previousValue: old });
			if (g) fire(`change:${g[1]}:${g[2]}`, { sourceAttribute: k, newValue: v, previousValue: old });
		});
		if (done) done();
	},
	getSectionIDs: (s, cb) => cb(rowsOf(s.replace("repeating_", ""))),
	getSectionIDsOrdered: (s, cb) => cb(rowsOf(s.replace("repeating_", ""))),
	removeRepeatingRow: (p) => { Object.keys(S).forEach((k) => { if (k.startsWith(p + "_")) delete S[k]; }); },
	generateRowID: () => "-Row", getTranslationByKey: (k) => k, getTranslationLanguage: () => "en", setTranslation() {}, startRoll() {}, finishRoll() {},
});
let m;
try { m = new Function(worker + "\nreturn { SKILL_CREATION_CAP, STARTING_CREDITS, XP_CREDITS_PER_XP, skillDataMap, calculateAndUpdateSkillValues, initNewCharacterSkills, migrateSkillPoints };")(); }
catch (e) { say("FAIL — worker threw at load:\n  " + e.message); process.exit(1); }
eq([m.SKILL_CREATION_CAP, m.STARTING_CREDITS], [75, 20000], "the two limits");

/* skill cap: the cap is on Bs + SP, read from <skill>_base_mdr, and is enforced on the SP box (Todo 43) */
const edit = (attr, v) => {
	S[attr] = String(v);
	const r = attr.match(/^(repeating_[a-z]+)_.+?_([a-z_]+)$/);
	fire(r ? `change:${r[1]}:${r[2]}` : `change:${attr}`, { sourceAttribute: attr, newValue: String(v) });
};
const capTo = (k, bs, typed, extra) => { S = Object.assign({ [`${k}_base_mdr`]: String(bs) }, extra || {}); edit(`${k}_sp_mdr`, typed); return S[`${k}_sp_mdr`]; };
eq(capTo("natural_world", 10, 70), "65", "unlocked: base 10 + 70 points is cut back to the 65 points that fit under 75");
eq(capTo("natural_world", 10, 65), "65", "unlocked: base 10 + 65 points reaches 75 and is allowed");
eq(capTo("natural_world", 10, 40), "40", "unlocked: a value under the cap is untouched");
eq(capTo("natural_world", 10, 90, { char_creation_lock: "1" }), "80", "locked: base 10 + 90 points is cut back to 80, the 90 limit");
eq(capTo("natural_world", 10, 80, { char_creation_lock: "1" }), "80", "locked: base 10 + 80 points reaches 90 and is allowed");
eq(capTo("dodge", 20, 80), "55", "unlocked: Dodge at DEX 40 has Bs 20, so 55 points reach 75");
eq(capTo("dodge", 0, 80), "75", "unlocked: base 0 is cut to 75 points");
eq(capTo("language_own", 60, 40), "30", "unlocked: Language (Own) at EDU 60 may pass 75 only up to 90, so 30 points");
eq(capTo("language_own", 60, 20), "20", "unlocked: Language (Own) at EDU 60 takes 20 points (80)");
eq(capTo("language_own", 75, 20), "15", "an older Language (Own) (base 75) stops at 90 with 15 points");
eq(capTo("language_caltheran", 60, 30), "15", "the second language row (Bs EDU 60) is capped at 75 like any other skill, 15 points");
eq(capTo("language_caltheran", 60, 30, { char_creation_lock: "1" }), "30", "locked: the second language row reaches 90 with 30 points");
eq(capTo("otherskill13", 0, 80), "75", "unlocked: a free-text Other slot is capped too");
eq(capTo("otherskill13", 0, 120, { char_creation_lock: "1" }), "90", "locked: an Other slot is capped at 90");
eq(capTo("language_own", 80, 20), "10", "Language (Own) at EDU 80 stops at 90 with 10 points");
eq(capTo("dodge", 0, 120, { char_creation_lock: "1" }), "90", "locked: 120 points on a base 0 skill is cut to 90");
eq(["language_own", "language_caltheran"].every((k) => k in m.skillDataMap), true, "both language rows are in skillDataMap");

/* calculator: total = Bs + SP + bonuses, stops at 90, excess points are trimmed from the SP box and not spent */
const calc = (race, vals) => { S = Object.assign({}, vals); m.calculateAndUpdateSkillValues(race, S); return S; };
const langTotal = (pts, edu) => calc("human", { language_caltheran_sp_mdr: String(pts), edu: String(edu), char_creation_lock: "1" }).language_caltheran_mdr;
eq(langTotal(20, 60), "80", "second language row: 20 points + 60 EDU");
eq(S.language_caltheran_base_mdr, "60", "second language row: Bs is EDU");
eq(langTotal(25, 60), "85", "second language row: points added after the lock raise the total");
eq(langTotal(10, 60), "70", "second language row: lowering the points lowers the total");
eq(langTotal(75, 60), "90", "second language row: 75 points + 60 EDU stops at 90, not 135");
eq([S.language_caltheran_sp_mdr, S.total_skill_points_spent], ["30", "30"], "second language row: the 45 points EDU already covers are cut back and not spent");
eq(langTotal(90, 60), "90", "second language row: 90 points + 60 EDU stops at 90");
eq(S.language_caltheran_sp_mdr, "30", "second language row: 90 points become the 30 that fit");
eq(langTotal(5, 90), "80", "second language row: Bs stops at 75");
/* Language (Own) begins at EDU for a NEW character (stamp language_own_rules "1"); an older character keeps the 75 start untouched */
const ownTotal = (stamp, pts, edu) => calc("human", Object.assign({ language_own_sp_mdr: String(pts), edu: String(edu), char_creation_lock: "1" }, stamp ? { language_own_rules: "1" } : {})).language_own_mdr;
eq(ownTotal(true, 0, 60), "60", "new character: Language (Own) with no points is EDU");
eq(ownTotal(true, 20, 60), "80", "new character: EDU 60 + 20 points");
eq([S.language_own_sp_mdr, S.language_own_base_mdr, S.total_skill_points_spent], ["20", "60", "20"], "new character: SP holds the 20 points spent, Bs is EDU");
eq(ownTotal(true, 0, 80), "80", "new character: EDU above 75 starts above 75");
eq(ownTotal(true, 40, 60), "90", "new character: stops at 90");
eq([S.language_own_sp_mdr, S.total_skill_points_spent], ["30", "30"], "new character: only the 30 points that fit under 90 are spent");
eq(ownTotal(false, 0, 60), "75", "older character: the legacy 75 start is untouched by EDU");
eq([S.language_own_base_mdr, S.total_skill_points_spent], ["75", "0"], "older character: Bs 75 and nothing spent at the legacy start");
eq(ownTotal(false, 10, 60), "85", "older character: points above the start still count as before");
{	const init = m.initNewCharacterSkills();
	eq([init.language_own_sp_mdr, init.language_own_mdr, init.language_own_rules, init.skill_sp_model], ["", 0, "1", "1"], "initNewCharacterSkills stamps a new character and starts the Language (Own) SP box empty");
	eq([init.natural_world_sp_mdr, init.natural_world_base_mdr], ["", 10], "initNewCharacterSkills leaves the SP box empty and Bs at the base");
}
/* every skill's displayed total stops at 90, bonuses included */
const skillTotal = (k, pts, extra) => calc("human", Object.assign({ [`${k}_sp_mdr`]: String(pts), char_creation_lock: "1" }, extra || {}))[`${k}_mdr`];
eq(skillTotal("dodge", 80, { dex: "40" }), "90", "Dodge: Bs 20 (half DEX) + 80 points stops at 90");
eq(S.dodge_sp_mdr, "70", "Dodge: the 10 points that would only pass 90 are cut back from the SP box");
eq(skillTotal("dodge", 60, { dex: "40" }), "80", "Dodge: a total under 90 is untouched");
eq(S.dodge_sp_mdr, "60", "Dodge: an SP box under the limit is untouched");
eq([S.dodge_base_mdr, S.dodge_skill_mdr], ["20", "80"], "Dodge: Bs is half DEX and the derived box holds Bs + SP");
eq(skillTotal("natural_world", 65), "75", "Natural World: base 10 + 65 points is 75");
eq([S.natural_world_base_mdr, S.natural_world_sp_mdr, S.total_skill_points_spent], ["10", "65", "65"], "Natural World: Bs 10, SP 65, 65 spent");
eq(skillTotal("natural_world", 95, { char_creation_lock: "1" }), "90", "Natural World: 95 points is cut to the 80 that reach 90");
eq(S.natural_world_sp_mdr, "80", "Natural World: the SP box shows the 80 points that were spent");
eq(skillTotal("athletics", 65), "85", "Athletics: base 20 + 65 points is 85");
eq(skillTotal("language_own", 120), "90", "Language (Own): a total over 90 stops at 90");
eq(skillTotal("otherskill13", 120), "90", "an Other slot stops at 90");
eq([S.otherskill13_base_mdr, S.otherskill13_sp_mdr], ["0", "90"], "an Other slot has no Bs and keeps the 90 points that fit");

/* migration: an older character's box (base + points) becomes SP (points only), with the total and the spent count unchanged */
{	const before = { natural_world_skill_mdr: "75", dodge_skill_mdr: "60", language_own_skill_mdr: "85", language_caltheran_skill_mdr: "30",
		otherskill13_skill_mdr: "40", athletics_skill_mdr: "", edu: "60", dex: "40" };
	S = Object.assign({}, before);
	let done = false;
	m.migrateSkillPoints(() => { done = true; });
	eq(done, true, "migration calls back");
	eq([S.natural_world_sp_mdr, S.dodge_sp_mdr, S.language_own_sp_mdr, S.language_caltheran_sp_mdr, S.otherskill13_sp_mdr, S.athletics_sp_mdr],
		["65", "60", "10", "30", "40", ""], "migration: SP is the old box minus the base (the second language row and Other slots are copied)");
	eq(S.skill_sp_model, "1", "migration stamps skill_sp_model");
	m.calculateAndUpdateSkillValues("human", S);
	eq([S.natural_world_mdr, S.dodge_mdr, S.language_own_mdr, S.language_caltheran_mdr, S.otherskill13_mdr],
		["75", "80", "85", "90", "40"], "migration: every total comes out as before (Dodge includes DEX / 2), 65 + 60 + 10 + 30 + 40 spent below");
	eq(S.total_skill_points_spent, "205", "migration: Skill Points Spent is unchanged");
	/* a second open does not convert again */
	S.natural_world_sp_mdr = "10";
	m.migrateSkillPoints(() => {});
	eq(S.natural_world_sp_mdr, "10", "migration runs once only");
	/* a stamped Language (Own) is already points-only */
	S = { language_own_rules: "1", language_own_skill_mdr: "20" };
	m.migrateSkillPoints(() => {});
	eq(S.language_own_sp_mdr, "20", "migration: a stamped Language (Own) box is already points");
}

/* starting credits */
const mrow = (id, choice, credit, src) => { S[`repeating_moneyledger_${id}_money_choice`] = choice; S[`repeating_moneyledger_${id}_money_credit`] = String(credit); if (src) S[`repeating_moneyledger_${id}_money_xp_source`] = src; };
const credit = (id) => S[`repeating_moneyledger_${id}_money_credit`];
const editCredit = (id, v) => edit(`repeating_moneyledger_${id}_money_credit`, v);
S = {}; mrow("-a", "transfer_in", 0); editCredit("-a", 20000);
eq(credit("-a"), "20000", "the 20,000 grant is accepted");
editCredit("-a", 25000);
eq(credit("-a"), "20000", "25,000 on the grant row is cut back to 20,000");
S = {}; mrow("-a", "transfer_in", 15000); mrow("-b", "transfer_in", 0); editCredit("-b", 9000);
eq([credit("-a"), credit("-b")], ["15000", "5000"], "a second row is cut back so the hand-entered total is 20,000");
S = {}; mrow("-a", "transfer_in", 20000); mrow("-d", "debt", 30000); mrow("-x", "transfer_in", 2000, "-xp1"); mrow("-b", "income", 0); editCredit("-b", 99999);
eq([credit("-a"), credit("-d"), credit("-x"), credit("-b")], ["20000", "30000", "2000", "99999"], "the Debt grant, XP -> Credits rows and other choices are not counted or cut");
S = {}; mrow("-a", "transfer_in", 20000); mrow("-b", "income", 5000); edit("repeating_moneyledger_-b_money_choice", "transfer_in");
eq([credit("-a"), credit("-b")], ["20000", "0"], "changing a row to Transfer In over the cap cuts that row back");
S = { char_creation_lock: "1" }; mrow("-a", "transfer_in", 20000); mrow("-b", "transfer_in", 0); editCredit("-b", 9000);
eq(credit("-b"), "9000", "locked: nothing is cut back");
S = {}; mrow("-a", "transfer_in", 20000); mrow("-b", "transfer_in", 0);
S["repeating_ledger_-l1_ledger_choice"] = "xp_credits"; S["repeating_ledger_-l1_ledger_choice_value"] = "4"; S["repeating_ledger_-l1_ledger_credit_legacy"] = "1";
editCredit("-b", 3000);
eq(credit("-b"), "2000", "a legacy XP -> Credits row (4 XP = 2,000) raises the allowance by its credits");
S = {}; mrow("-a", "transfer_in", 20000); mrow("-b", "transfer_in", 0);
S["repeating_ledger_-l2_ledger_choice"] = "xp_credits"; S["repeating_ledger_-l2_ledger_choice_value"] = "4";
editCredit("-b", 3000);
eq(credit("-b"), "0", "a synced XP -> Credits row owns its own Money Ledger row and does not raise the hand allowance");
S = {}; mrow("-a", "transfer_in", 20000); mrow("-b", "transfer_in", 0); editCredit("-b", "1,500");
eq(credit("-b"), "0", "text such as 1,500 is read as a number");
S = {}; mrow("-a", "transfer_in", 12000);
const bal = () => S.money_balance;
fire(`change:repeating_moneyledger:money_credit`, { sourceAttribute: "repeating_moneyledger_-a_money_credit", newValue: "12000" });
eq(bal(), "12000", "the balance is still recalculated by the same handler");

if (fails.length) { say("FAIL (" + fails.length + ")\n  - " + fails.join("\n  - ")); process.exit(1); }
say("PASS — Bs + SP cap 75 before the lock (Language (Own) exempt) and 90 after it; the Bs / SP / Val calculator and migration; every skill total stops at 90; 20,000 starting credits (Debt and XP -> Credits on top), off after the lock");
