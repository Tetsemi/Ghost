#!/usr/bin/env node
/* Creation limits (Todo 38 and 42, ruled 2026-12-19). The credit cap is enforced until char_creation_lock is set.
 *  - Skill cap: a skill input typed above 75 is put back to 75 until the lock (skill points and Foundational XP combined), and above 90 back to 90 after it.
 *    Language (Own) is the exception before the lock (it begins at EDU) and also stops at 90. The displayed total of every skill stops at 90 (Todo 42).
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
try { m = new Function(worker + "\nreturn { SKILL_CREATION_CAP, STARTING_CREDITS, XP_CREDITS_PER_XP, skillDataMap, calculateAndUpdateSkillValues, initNewCharacterSkills };")(); }
catch (e) { say("FAIL — worker threw at load:\n  " + e.message); process.exit(1); }
eq([m.SKILL_CREATION_CAP, m.STARTING_CREDITS], [75, 20000], "the two limits");

/* skill cap */
const skill = Object.keys(m.skillDataMap)[0];
const edit = (attr, v) => {
	S[attr] = String(v);
	const r = attr.match(/^(repeating_[a-z]+)_.+?_([a-z_]+)$/);
	fire(r ? `change:${r[1]}:${r[2]}` : `change:${attr}`, { sourceAttribute: attr, newValue: String(v) });
};
S = {}; edit(`${skill}_skill_mdr`, 90);
eq(S[`${skill}_skill_mdr`], "75", "unlocked: 90 is put back to 75");
S = {}; edit(`${skill}_skill_mdr`, 75);
eq(S[`${skill}_skill_mdr`], "75", "unlocked: exactly 75 is allowed");
S = {}; edit(`${skill}_skill_mdr`, 40);
eq(S[`${skill}_skill_mdr`], "40", "unlocked: a value under the cap is untouched");
S = { char_creation_lock: "1" }; edit(`${skill}_skill_mdr`, 90);
eq(S[`${skill}_skill_mdr`], "90", "locked: exactly 90 is allowed");
S = { char_creation_lock: "1" }; edit(`${skill}_skill_mdr`, 91);
eq(S[`${skill}_skill_mdr`], "90", "locked: 91 is put back to 90");
S = { char_creation_lock: "1" }; edit(`${skill}_skill_mdr`, 80);
eq(S[`${skill}_skill_mdr`], "80", "locked: 80 is untouched");
["language_own", "language_caltheran", "otherskill13"].forEach((k) => {
	S = { char_creation_lock: "1" }; edit(`${k}_skill_mdr`, 120);
	eq(S[`${k}_skill_mdr`], "90", `locked: ${k} is capped at 90`);
});
S = {}; edit("otherskill13_skill_mdr", 80);
eq(S.otherskill13_skill_mdr, "75", "unlocked: a free-text Other slot is capped too");
S = {}; edit("language_own_skill_mdr", 90);
eq(S.language_own_skill_mdr, "90", "unlocked: Language (Own) begins at EDU and may pass 75");
S = {}; edit("language_own_skill_mdr", 95);
eq(S.language_own_skill_mdr, "90", "unlocked: Language (Own) still stops at 90");
S = {}; edit("language_caltheran_skill_mdr", 90);
eq(S.language_caltheran_skill_mdr, "75", "the second language row (Caltheran, or Other for a Human) is capped like any other skill");
eq(["language_own", "language_caltheran"].every((k) => k in m.skillDataMap), true, "both language rows are in skillDataMap");

/* the second language row total (Delivery 90): points plus EDU, with no clamp on the points, so points added after the lock move the total */
const langTotal = (pts, edu) => {
	S = { language_caltheran_skill_mdr: String(pts), edu: String(edu) };
	m.calculateAndUpdateSkillValues("human", S);
	return S.language_caltheran_mdr;
};
eq(langTotal(20, 60), "80", "second language row: 20 points + 60 EDU");
eq(langTotal(25, 60), "85", "second language row: points added after the lock raise the total");
eq(langTotal(10, 60), "70", "second language row: lowering the points lowers the total");
eq(langTotal(75, 60), "90", "second language row: 75 points + 60 EDU stops at 90, not 135");
eq([S.language_caltheran_skill_mdr, S.total_skill_points_spent], ["30", "30"], "second language row: the 45 points EDU already covers are cut back and not spent");
eq(langTotal(90, 60), "90", "second language row: 90 points + 60 EDU stops at 90");
eq(S.language_caltheran_skill_mdr, "30", "second language row: 90 points become the 30 that fit under 90 with 60 EDU");
eq(langTotal(5, 90), "80", "second language row: EDU alone stops at 75");
/* Language (Own) begins at EDU for a NEW character (stamp language_own_rules "1"); an older character keeps the 75 start untouched */
const ownTotal = (stamp, pts, edu) => { S = { language_own_skill_mdr: String(pts), edu: String(edu) }; if (stamp) S.language_own_rules = "1"; m.calculateAndUpdateSkillValues("human", S); return S.language_own_mdr; };
eq(ownTotal(true, 0, 60), "60", "new character: Language (Own) with no points is EDU");
eq(ownTotal(true, 20, 60), "80", "new character: EDU 60 + 20 points");
eq([S.language_own_skill_mdr, S.total_skill_points_spent], ["20", "20"], "new character: the box holds the 20 points spent");
eq(ownTotal(true, 0, 80), "80", "new character: EDU above 75 starts above 75");
eq(ownTotal(true, 40, 60), "90", "new character: stops at 90");
eq([S.language_own_skill_mdr, S.total_skill_points_spent], ["30", "30"], "new character: only the 30 points that fit under 90 are spent");
eq(ownTotal(false, 75, 60), "75", "older character: the legacy 75 start is untouched by EDU");
eq(S.total_skill_points_spent, "0", "older character: nothing is spent at the legacy start");
eq(ownTotal(false, 85, 60), "85", "older character: points above the start still count as before");
{	const init = m.initNewCharacterSkills();
	eq([init.language_own_skill_mdr, init.language_own_mdr, init.language_own_rules], [0, 0, "1"], "initNewCharacterSkills stamps a new character and starts the Language (Own) box at 0");
	eq(init.natural_world_skill_mdr, 10, "initNewCharacterSkills leaves other skills at their base");
}
/* every skill's displayed total stops at 90, bonuses included */
const skillTotal = (k, pts, extra) => { S = Object.assign({ [`${k}_skill_mdr`]: String(pts) }, extra || {}); m.calculateAndUpdateSkillValues("human", S); return S[`${k}_mdr`]; };
eq(skillTotal("dodge", 80, { dex: "40" }), "90", "Dodge: 80 points + 20 from DEX stops at 90");
eq([S.dodge_skill_mdr], ["70"], "Dodge: the 10 points that would only pass 90 are cut back from the input");
eq(skillTotal("dodge", 60, { dex: "40" }), "80", "Dodge: a total under 90 is untouched");
eq(S.dodge_skill_mdr, "60", "Dodge: an input under the limit is untouched");
{	// after the lock, an input of 95 on a base 10 skill (no bonus) is cut to 90, so 80 points are spent
	const k = Object.keys(m.skillDataMap).find((x) => m.skillDataMap[x].base === 10 && x !== "dodge" && !/^otherskill/.test(x));
	S = { char_creation_lock: "1", [`${k}_skill_mdr`]: "95" }; m.calculateAndUpdateSkillValues("human", S);
	eq([S[`${k}_skill_mdr`], S[`${k}_mdr`]], ["90", "90"], `${k}: an input of 95 on a base 10 skill is cut back to 90`);
	eq(S.total_skill_points_spent >= 80, true, `${k}: only the 80 points that fit are spent`);
}
eq(skillTotal("language_own", 120), "90", "Language (Own): a total over 90 stops at 90");
eq(skillTotal("otherskill13", 120), "90", "an Other slot stops at 90");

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
say("PASS — skill input cap 75 before the lock (Language (Own) exempt) and 90 after it; every skill total stops at 90; 20,000 starting credits (Debt and XP -> Credits on top), off after the lock");
