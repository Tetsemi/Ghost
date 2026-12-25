#!/usr/bin/env node
/* Step 7 skill point pools (Todo 40; Volume I, Chapter 4; ruled by Kameron 2026-12-21 and 2026-12-24).
 * The Career and Background pool pays only skills the Background or primary Career trains, the Personal pool any skill but an untrained Magic
 * Skill, the Ledger points only trained skills; nothing pays Forbidden Lore before the lock. (Linguist gives a split character a Bs 75 language
 * instead of points, Todo 129, so there is no Linguist pool.)
 *   S1  skillPoolLevel and allocateSkillPools: the levels, the most-restricted-first split, the book's examples
 *   S2  capSkill refuses Forbidden Lore before the lock for every character, an untrained Magic Skill on a split character only, and allows both
 *       after the lock
 *   S3  executed: recalcSkillPointsRemaining writes each pool's remaining points and warning flag on a split character before the lock, shows the
 *       rows, and leaves an older character and a locked one on the single figure, which keeps its old formula
 *   S4  refunds: a career skill that loses its tick keeps the points Personal can pay and loses only the rest; an untrained Magic Skill loses all;
 *       each refund is logged; a second run changes nothing
 *   S5  the lock: refused (unticked) while any pool is not 0, unspent or overspent; kept when every pool reads 0, and the rows then hide; on a
 *       character stamped foundational_xp_rules also refused while XP Pool Remaining is not 0 (Todo 133)
 *   S6  wiring: the stamp, the on-open call, mirrorSkills calls it, the markup rows and flags (on the Ledger, and again on the Skills tab,
 *       Todo 131), the help bubble, the CSS rules and translations
 * Usage: node test_skill_pools.js ghost_of_arcadia.html */
const fs = require("fs");
const path = require("path");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const dir = path.dirname(htmlPath);
const html = fs.readFileSync(htmlPath, "utf8").replace(/\r/g, "");
const css = fs.readFileSync(path.join(dir, "ghost_of_arcadia.css"), "utf8").replace(/\r/g, "");
const TR = JSON.parse(fs.readFileSync(path.join(dir, "translation.json"), "utf8"));
const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const code = worker.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const say = console.log.bind(console); console.log = () => {};
const fails = [];
const eq = (g, w, what) => { if (JSON.stringify(g) !== JSON.stringify(w)) fails.push(`${what}: got ${JSON.stringify(g)} want ${JSON.stringify(w)}`); };

let S = {};
let ROWS = {};
const H = {};
Object.assign(globalThis, {
	on: (evs, fn) => String(evs).split(/\s+/).filter(Boolean).forEach((e) => { (H[e] = H[e] || []).push(fn); }),
	getAttrs: (ks, cb) => cb(Object.fromEntries(ks.map((k) => [k, S[k] !== undefined ? S[k] : ""]))),
	setAttrs: (o, a, b) => { for (const k in o) S[k] = String(o[k]); const done = typeof a === "function" ? a : b; if (done) done(); },
	getSectionIDs: (s, cb) => cb((ROWS[s] || []).slice()), getSectionIDsOrdered: (s, cb) => cb((ROWS[s] || []).slice()),
	removeRepeatingRow() {}, generateRowID: (() => { let n = 0; return () => `-g${String(n++).padStart(4, "0")}`; })(),
	getTranslationByKey: (k) => TR[k] || k, getTranslationLanguage: () => "en", setTranslation() {}, startRoll() {}, finishRoll() {},
});
let m;
try {
	m = new Function(worker + "\nreturn { skillPoolLevel: typeof skillPoolLevel === 'undefined' ? null : skillPoolLevel,"
		+ " allocateSkillPools: typeof allocateSkillPools === 'undefined' ? null : allocateSkillPools,"
		+ " recalc: typeof recalcSkillPointsRemaining === 'undefined' ? null : recalcSkillPointsRemaining, capSkill, careerDataMap, skillDataMap };")();
} catch (e) { say("FAIL — worker threw at load:\n  " + e.message); process.exit(1); }
if (!m.skillPoolLevel || !m.allocateSkillPools || !m.recalc) { say("FAIL — skillPoolLevel, allocateSkillPools or recalcSkillPointsRemaining is missing"); process.exit(1); }

/* ── S1 ── */
const L = m.skillPoolLevel;
eq([L("forbidden_lore", true, true, true), L("forbidden_lore", false, false, false)], [0, 0], "S1 Forbidden Lore: no pool, split or not");
eq([L("magic_warding", false, false, true), L("magic_warding", true, false, true), L("magic_warding", true, true, true)], [0, 2, 3], "S1 a Magic Skill: none untrained, Personal and Ledger when trained, every pool when the Career trains it");
eq([L("magic_warding", false, false, false), L("dodge", false, false, false)], [1, 1], "S1 an older character: only Forbidden Lore is refused");
eq([L("dodge", false, false, true), L("dodge", true, false, true), L("dodge", true, true, true), L("language_own", false, false, true)], [1, 2, 3, 2],
	"S1 levels: untrained Personal only, trained 2, Career or Background 3; Language (Own) is trained by the rules");
const A = (items, pools) => { const r = m.allocateSkillPools(items, Object.assign({ cb: 0, personal: 0, ledger: 0 }, pools)); return [r.cb, r.personal, r.ledger, r.unpaid]; };
eq(A([{ d: 150, level: 3 }, { d: 200, level: 1 }], { cb: 260, personal: 100 }), [150, 100, 0, 100], "S1 book example: 150 on career skills, 200 elsewhere: 110 Career and Background unspent, 100 nothing can pay");
eq(A([{ d: 280, level: 3 }, { d: 70, level: 1 }], { cb: 260, personal: 100 }), [260, 90, 0, 0], "S1 280 on career skills and 70 elsewhere: Personal pays the 20 over and the 70");
eq(A([{ d: 30, level: 2 }, { d: 30, level: 1 }], { ledger: 30, personal: 30 }), [0, 30, 30, 0], "S1 the Ledger points pay the trained skill and leave Personal for the untrained one");
eq(A([{ d: 20, level: 0 }], { personal: 100 }), [0, 0, 0, 20], "S1 nothing pays a level 0 skill");

/* ── S2 ── */
const cap = (attr, typed, st) => { S = Object.assign({ char_creation_lock: "0" }, st, { [attr]: String(typed) }); m.capSkill({ sourceAttribute: attr, newValue: String(typed) }); return S[attr]; };
eq(cap("forbidden_lore_sp_mdr", 10, {}), "", "S2 Forbidden Lore refused before the lock on an older character");
eq(cap("forbidden_lore_sp_mdr", 10, { skill_pool_split: "1" }), "", "S2 Forbidden Lore refused before the lock on a split character");
eq(cap("forbidden_lore_sp_mdr", 10, { char_creation_lock: "1" }), "10", "S2 Forbidden Lore takes points after the lock");
eq(cap("magic_warding_sp_mdr", 10, { skill_pool_split: "1" }), "", "S2 an untrained Magic Skill refused on a split character");
eq(cap("magic_warding_sp_mdr", 10, { skill_pool_split: "1", magic_warding_mdr_checkbox: "1" }), "10", "S2 a trained Magic Skill takes points");
eq(cap("magic_warding_sp_mdr", 10, {}), "10", "S2 an older character's untrained Magic Skill is not refused");
eq(cap("dodge_sp_mdr", 80, { skill_pool_split: "1", dodge_base_mdr: "20" }), "55", "S2 the 75 creation cap still applies");

/* ── S3 ── */
const career = Object.keys(m.careerDataMap).find((c) => Object.keys(m.careerDataMap[c].primary_skills || {}).length >= 1);
const cSkill = Object.keys(m.careerDataMap[career].primary_skills).find((k) => k !== "language_own" && !/^magic_/.test(k) && k !== "forbidden_lore");
const other = ["dodge", "climb", "swim", "stealth", "navigate"].find((k) => m.skillDataMap[k] && k !== cSkill && !(m.careerDataMap[career].primary_skills || {})[k] && !(m.careerDataMap[career].secondary_skills || {})[k]);
const base = (extra) => Object.assign({ skill_pool_split: "1", char_creation_lock: "0", primary_career: career, primary_career_skill_points: "260", personal_skill_points: "100",
	[`cs_${career}_${cSkill}_mdr_checkbox`]: "1", [`${cSkill}_mdr_checkbox`]: "1" }, extra);
const run = (st, ev) => { ROWS = {}; S = st; m.recalc(ev); return S; };
const rem = () => ["cb", "personal", "ledger"].map((k) => S[`skill_pool_${k}_remain`]);
const over = () => ["cb", "personal", "ledger"].map((k) => S[`skill_pool_${k}_over`]);
run(base({ [`${cSkill}_sp_mdr`]: "150", [`${other}_sp_mdr`]: "200", total_skill_points_spent: "350" }));
eq([rem(), over(), S.skill_pool_split_show, S.total_skill_points_remain], [["110", "-100", "0"], ["1", "1", "0"], "1", "10"],
	`S3 150 on ${cSkill} (career) and 200 on ${other}: Career and Background 110 left, Personal 100 over, the single figure still 10`);
run(base({ [`${cSkill}_sp_mdr`]: "260", [`${other}_sp_mdr`]: "100", total_skill_points_spent: "360" }));
eq([rem(), over()], [["0", "0", "0"], ["0", "0", "0"]], "S3 every point placed: every pool reads 0, no warning");
run(base({ [`${cSkill}_sp_mdr`]: "10", total_skill_points_spent: "10", skill_pool_split: "" }));
eq([S.skill_pool_split_show, S.skill_pool_cb_remain, S.total_skill_points_remain], ["0", "", "350"], "S3 an older character keeps the single figure and no rows");
run(base({ [`${cSkill}_sp_mdr`]: "10", total_skill_points_spent: "10", char_creation_lock: "1" }));
eq([S.skill_pool_split_show, S.total_skill_points_remain], ["0", "350"], "S3 a locked character: no split");
{
	ROWS = { repeating_skillsmdr: ["-c"], repeating_secondarycareer: [] };
	S = base({ "repeating_skillsmdr_-c_skill_sp_mdr": "260", "repeating_skillsmdr_-c_checkbox_mdr": "1", "otherskill5_sp_mdr": "100", total_skill_points_spent: "360" });
	m.recalc();
	eq(rem(), ["0", "0", "0"], "S3 a custom row with its T box ticked takes Career and Background points; an unticked Other slot takes Personal");
	ROWS = {};
}

/* ── S4 ── */
{
	const st = base({ [`${cSkill}_sp_mdr`]: "200", [`${other}_sp_mdr`]: "60", total_skill_points_spent: "260" });
	run(st);
	const lv = JSON.parse(S.skill_pool_levels || "{}");
	eq(lv[cSkill], 3, "S4 the stored level of the career skill");
	S[`cs_${career}_${cSkill}_mdr_checkbox`] = "0"; S[`${cSkill}_mdr_checkbox`] = "0";
	m.recalc();
	eq([S[`${cSkill}_sp_mdr`], rem()], ["40", ["260", "0", "0"]], `S4 ${cSkill} loses its tick: Personal pays 40 of its 200 beside the 60 on ${other}, the other 160 are refunded`);
	const logs = Object.keys(S).filter((k) => /^repeating_changelog_.*_log_detail$/.test(k)).map((k) => S[k]);
	eq(logs, [`160 ${TR["changelog_detail_skill_points_refunded-u"]}`], "S4 the refund is logged once");
	const snap = JSON.stringify(S); m.recalc();
	eq(JSON.stringify(S) === snap, true, "S4 a second run changes nothing");
}
{
	run(base({ magic_warding_mdr_checkbox: "1", magic_warding_sp_mdr: "30", [`${cSkill}_sp_mdr`]: "10", total_skill_points_spent: "40" }));
	S.magic_warding_mdr_checkbox = "0";
	m.recalc();
	eq(S.magic_warding_sp_mdr, "", "S4 a Magic Skill that loses its training is refunded in full, though Personal has room");
}
{
	run(base({ [`${cSkill}_sp_mdr`]: "50", total_skill_points_spent: "50" }));
	S[`cs_${career}_${cSkill}_mdr_checkbox`] = "0"; S[`${cSkill}_mdr_checkbox`] = "0";
	m.recalc();
	eq([S[`${cSkill}_sp_mdr`], S.skill_pool_personal_remain], ["50", "50"], "S4 points Personal can pay are moved, not refunded");
}

/* ── S5 ── */
const lockEv = { sourceAttribute: "char_creation_lock", newValue: "1", sourceType: "player" };
run(base({ [`${cSkill}_sp_mdr`]: "200", [`${other}_sp_mdr`]: "100", total_skill_points_spent: "300", char_creation_lock: "1" }), lockEv);
eq([S.char_creation_lock, S.skill_pool_cb_over, S.skill_pool_split_show], ["0", "1", "1"], "S5 60 Career and Background points unspent: the lock is unticked and the pool shows red");
run(base({ [`${cSkill}_sp_mdr`]: "260", [`${other}_sp_mdr`]: "150", total_skill_points_spent: "410", char_creation_lock: "1" }), lockEv);
eq([S.char_creation_lock, S.skill_pool_personal_over], ["0", "1"], "S5 Personal 50 over: the lock is unticked");
run(base({ [`${cSkill}_sp_mdr`]: "260", [`${other}_sp_mdr`]: "100", total_skill_points_spent: "360", char_creation_lock: "1" }), lockEv);
eq([S.char_creation_lock, S.skill_pool_split_show], ["1", "0"], "S5 every pool at 0: the lock holds and the rows hide");
run(base({ [`${cSkill}_sp_mdr`]: "10", total_skill_points_spent: "10", char_creation_lock: "1", skill_pool_split: "" }), lockEv);
eq(S.char_creation_lock, "1", "S5 an older character's lock is never refused");
run(base({ [`${cSkill}_sp_mdr`]: "10", total_skill_points_spent: "10", char_creation_lock: "1" }), { sourceAttribute: "char_creation_lock", newValue: "1", sourceType: "sheetworker" });
eq(S.char_creation_lock, "1", "S5 only a player's tick is refused");
const settled = (extra) => base(Object.assign({ [`${cSkill}_sp_mdr`]: "260", [`${other}_sp_mdr`]: "100", total_skill_points_spent: "360", char_creation_lock: "1" }, extra));
run(settled({ foundational_xp_rules: "1", xp_remaining: "30" }), lockEv);
eq(S.char_creation_lock, "0", "S5 every pool at 0 but 30 Foundational XP unspent: the lock is unticked (Todo 133)");
run(settled({ foundational_xp_rules: "1", xp_remaining: "-5" }), lockEv);
eq(S.char_creation_lock, "0", "S5 XP Pool Remaining 5 over: the lock is unticked");
run(settled({ foundational_xp_rules: "1", xp_remaining: "0" }), lockEv);
eq(S.char_creation_lock, "1", "S5 every pool and XP Pool Remaining at 0: the lock holds");
run(settled({ foundational_xp_rules: "1", xp_remaining: "30", skill_pool_split: "" }), lockEv);
eq(S.char_creation_lock, "0", "S5 the Foundational XP refusal does not depend on the pool split");
run(settled({ xp_remaining: "30", skill_pool_split: "" }), lockEv);
eq(S.char_creation_lock, "1", "S5 an older character with XP left in the pool locks as before");

/* ── S6 ── */
eq(/updates\.skill_pool_split = "1"/.test(code.match(/const initNewCharacterSkills = [\s\S]*?\n\};/)[0]), true, "S6 initNewCharacterSkills stamps skill_pool_split");
eq(/\brecalcSkillPointsRemaining\(\)/.test((code.match(/const afterAllSets = \(\) => \{([\s\S]*?)\n\t\t\};/) || [])[1] || ""), true, "S6 afterAllSets calls recalcSkillPointsRemaining");
eq((code.match(/const mirrorSkills = [\s\S]*?\n\};/)[0].match(/recalcSkillPointsRemaining\(\)/g) || []).length, 2, "S6 mirrorSkills calls it on both branches");
const ledger = html.slice(html.indexOf('<div class="sheet-ledger-skill-points">'), html.indexOf("<!-- XP Tracker -->"));
eq(/<input type="hidden" class="sheet-pool-split-show" name="attr_skill_pool_split_show" value="0"\/>\s*<div class="sheet-ledger-skill-points sheet-pool-split">/.test(ledger), true, "S6 the show flag sits directly before the pools' Remaining line, its sibling");
["cb", "personal", "ledger"].forEach((k) => {
	const re = new RegExp(`<input type="hidden" class="sheet-overflow-mirror" name="attr_skill_pool_${k}_over" value="0"/>\\s*<input class="[^"]*sheet-overflow-sensitive[^"]*" type="text" name="attr_skill_pool_${k}_remain"/>`);
	eq(re.test(ledger), true, `S6 the ${k} row: the overflow flag directly before its Remaining field`);
});
{	/* Todo 131: the same line on the Skills tab, between the Skills heading and the skill columns, under the same names and controller */
	const skills = html.slice(html.indexOf('<div class="sheet-tab-content sheet-skills">'), html.indexOf('<div class="sheet-skill-columns">'));
	const names = (seg) => [...seg.matchAll(/name="(attr_skill_pool_[a-z_]+)"/g)].map((x) => x[1]).join(",");
	const ledgerLine = ledger.slice(ledger.indexOf('class="sheet-pool-split-show"') - 40);
	eq(/<h4 class="sheet-section-head" data-i18n="investigatorskills-u">Skills<\/h4>[\s\S]*<input type="hidden" class="sheet-pool-split-show" name="attr_skill_pool_split_show" value="0"\/>\s*<div class="sheet-ledger-skill-points sheet-pool-split">/.test(skills), true,
		"S6 the Skills tab has the pool line, its controller directly before it, between the heading and the skill columns");
	eq(names(skills), names(ledgerLine), "S6 the Skills tab line uses the Ledger line's attr names, in the same order");
}
eq(/data-i18n="char_creation_lock_title-u"/.test(html) && !!TR["char_creation_lock_title-u"], true, "S6 the lock's help bubble and its text");
const live = css.replace(/\/\*[\s\S]*?\*\//g, "");
eq(/\.sheet-ledger-skill-points\.sheet-pool-split \{\s*display: none;/.test(live) && /input\.sheet-pool-split-show\[value="1"\] ~ \.sheet-ledger-skill-points\.sheet-pool-split \{\s*display: flex;/.test(live), true, "S6 the CSS hides the line unless the flag is 1");
eq(["changelog_area_skill-u", "changelog_detail_skill_points_refunded-u", "skill_pool_cb_remaining-u", "skill_pool_ledger_remaining-u", "skill_pool_personal_remaining-u"].filter((k) => !TR[k]), [], "S6 the new translation keys exist");
eq(/skill_pool_linguist/.test(html) || "skill_pool_linguist_remaining-u" in TR, false, "S6 no Linguist pool is left (Todo 129)");
eq(TR["skill_points_primary-u"], "Career and Background Pool", "S6 the pool's label follows the book");

if (fails.length) { say("FAIL (" + fails.length + ")\n  - " + fails.join("\n  - ")); process.exit(1); }
say(`PASS — Step 7 pools: levels, split, refusals, refunds, the lock and the wiring (career ${career}, skill ${cSkill}, other ${other})`);
