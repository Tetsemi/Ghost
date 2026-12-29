#!/usr/bin/env node
/* The later-Career 20-point Skill bundle (Volume I, Chapter 8; ruled by Kameron 2026-12-26, Todo 98). Executes the worker.
 *   B1  a stamped character's later Core career, picks complete: the row grants only the room its four Primary Skills and one Secondary have under
 *       50% (13 here), Skill->XP holds the rest (7), and a locked XP Ledger row (Car. Sec. Skill -> XP) names the career and the points
 *   B2  the split is kept: points placed on the five Skills do not shrink the grant; a Skill that goes from below 50% to above it shows a Warnings
 *       row naming it; at or under 50% there is none
 *   B3  another Secondary Skill: the new one counts from its value now, the others keep theirs, and the same Ledger row is updated
 *   B4  room for all 20: nothing converts and the Ledger row goes; picks not complete: all 20 granted, nothing converts; a Specialist: 0
 *   B5  the Ledger row deleted by the player is made again; a Ledger row whose secondary career row is gone is removed
 *   B6  a character without the stamp: recalcCareerBundles writes no row attr and hides the Warnings row; the secondary XP watcher still grants 20
 *       and lets Skill->XP take the row total below 0, while on a stamped character it leaves the grant alone and stops the total at 0
 *   B7  wiring: the stamp in initNewCharacterSkills, the on-open call, and the watcher on the career select, the career Skill ticks and the
 *       Skill values
 *   B8  markup, CSS and translations: the Warnings row after Duplicated Skills in every Trained Skills strip, hidden until its flag is "1", its
 *       value in the overflow warning's cell form; the row flags before Skill->XP and the rule that takes it out of reach; the Ledger flags before
 *       ledger_credits_lock and the read-only row rule; the three keys
 *   B9  the skill pool takes the converted points once: on a stamped character the row's grant is already the room, so Skill->XP does not
 *       come off Skill Points Remaining or the Ledger pool again (Kameron's sandbox, 2026-12-26: 260 + 120 + 7 - 13 - 380 read -6); an older
 *       character's full 20 less its hand-entered conversion comes out the same
 *   B10 a later career the XP cannot pay for is refused (Kameron, 2026-12-26): the player's pick on an empty row is put back and the buy-in is not
 *       written; with enough XP it is kept and the buy-in rises; the second career costs 30; changing one career for another, or a write by the
 *       sheet, is never refused; a group header left on a row is no career and costs nothing
 *   B11 the help bubble on the Career heading, which says why a later career can be refused
 *   B12 the Warnings row again on the Skills tab, below the three pools (Kameron, 2026-12-26), hidden until its flag is 1
 *   B13 Lock Career Skills (Todo 144): cs_<career>_later is written for a career on a later career row, on every character; a locked career keeps
 *       its stored split when its picks change, keeps its Ledger row, and raises no warning above 50%; unlocked, it recounts; the lock row and box
 *       sit in every career skill block before the columns, hidden unless the career is a later one, and the ticked box freezes the columns
 * Usage: node test_career_bundle_split.js ghost_of_arcadia.html [ghost_of_arcadia.css] */
const fs = require("fs");
const path = require("path");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const dir = path.dirname(htmlPath);
const raw = fs.readFileSync(htmlPath, "utf8").replace(/\r/g, "");
const css = fs.readFileSync(process.argv[3] || path.join(dir, "ghost_of_arcadia.css"), "utf8").replace(/\r/g, "").replace(/\/\*[\s\S]*?\*\//g, "");
const TR = JSON.parse(fs.readFileSync(path.join(dir, "translation.json"), "utf8"));
const worker = raw.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const html = raw.slice(0, raw.indexOf('<script type="text/worker">')).replace(/<!--[\s\S]*?-->/g, "");
const say = console.log.bind(console); console.log = () => {};
const fails = [];
const eq = (g, w, what) => { if (JSON.stringify(g) !== JSON.stringify(w)) fails.push(`${what}: got ${JSON.stringify(g)} want ${JSON.stringify(w)}`); };

let S = {}, IDS = {}, H = {}, nextId = 0, removed = [];
Object.assign(globalThis, {
	on: (events, fn) => events.split(/\s+/).filter(Boolean).forEach((e) => (H[e] = H[e] || []).push(fn)),
	getAttrs: (ks, cb) => cb(Object.fromEntries(ks.map((k) => [k, S[k] !== undefined ? S[k] : ""]))),
	setAttrs: (o, a, b) => { for (const k in o) S[k] = String(o[k]); const done = typeof a === "function" ? a : b; if (done) done(); },
	getSectionIDs: (s, cb) => cb((IDS[s] || []).slice()), getSectionIDsOrdered: (s, cb) => cb([]),
	removeRepeatingRow: (r) => { removed.push(r); const id = r.replace(/^repeating_ledger_/, ""); IDS.repeating_ledger = (IDS.repeating_ledger || []).filter((x) => x !== id); },
	generateRowID: () => `-L${++nextId}`,
	getTranslationByKey: (k) => TR[k] || false, getTranslationLanguage: () => "en", setTranslation() {}, startRoll() {}, finishRoll() {},
});
let m;
try {
	m = new Function(worker + "\nreturn { careerDataMap, careerBundleSplit, recalcCareerBundles, registerSecondaryCareerXPWatcher, initNewCharacterSkills, recalcSkillPointsRemaining };")();
} catch (e) { say("FAIL — worker threw at load:\n  " + e.message); process.exit(1); }
const buyInWatcher = (H["change:repeating_secondarycareer:secondary_career"] || []).find((fn) => /buyIn\(/.test(String(fn)));

const C = "combat_medic";
const pri = Object.keys(m.careerDataMap[C].primary_skills);
const sec = Object.keys(m.careerDataMap[C].secondary_skills);
const R = "-r1";
const row = (a) => `repeating_secondarycareer_${R}_${a}`;
const led = (id, a) => `repeating_ledger_${id}_${a}`;
/* Primary values 45, 50, 48, 60 (room 5, 0, 2, 0) and the chosen Secondary 44 (room 6): 13 of room */
const base = (extra = {}) => {
	IDS = { repeating_secondarycareer: [R], repeating_ledger: [] }; nextId = 0; removed = [];
	const st = { career_bundle_rules: "1", [row("secondary_career")]: C };
	[45, 50, 48, 60].forEach((v, i) => { st[`cs_${C}_${pri[i]}_mdr_checkbox`] = "1"; st[`${pri[i]}_mdr`] = String(v); });
	st[`cs_${C}_${sec[0]}_mdr_checkbox`] = "1"; st[`${sec[0]}_mdr`] = "44";
	st[`${sec[1]}_mdr`] = "30";
	return Object.assign(st, extra);
};
const run = () => { m.recalcCareerBundles(); IDS.repeating_ledger = [...new Set([...(IDS.repeating_ledger || []), ...Object.keys(S).map((k) => (k.match(/^repeating_ledger_(-L\d+)_ledger_choice$/) || [])[1]).filter((id) => id && !removed.includes(`repeating_ledger_${id}`))])]; };
const careerName = TR[`career_${C}-u`];

/* ── B1 ── */
S = base(); run();
eq([S[row("secondary_career_skill_points")], S[row("secondary_career_skill_to_xp")], S[row("secondary_career_bundle_auto")]], ["13", "7", "1"], "B1 the row grants the 13 points of room and converts 7");
const lid = S[row("secondary_career_bundle_ledger")];
eq(!!lid, true, "B1 the row stores its Ledger entry");
eq([S[led(lid, "ledger_choice")], S[led(lid, "ledger_choice_value")], S[led(lid, "ledger_bundle_lock")], S[led(lid, "ledger_bundle_row")]], ["skill_xp", "7", "1", R], "B1 the Ledger row is a locked Car. Sec. Skill -> XP of 7 for this row");
eq((S[led(lid, "ledger_choice_description")] || "").includes(careerName) && (S[led(lid, "ledger_choice_description")] || "").includes("7"), true, "B1 the Ledger description names the career and the points");
eq(S.trained_skills_warnings_show, "0", "B1 no Skill is above 50%: no Warnings row");

/* ── B2 ── */
S[`${pri[0]}_mdr`] = "50"; S[`${sec[0]}_mdr`] = "50"; run();
eq([S[row("secondary_career_skill_points")], S[row("secondary_career_skill_to_xp")], S.trained_skills_warnings_show], ["13", "7", "0"], "B2 points placed up to 50% keep the split, and no warning");
S[`${pri[2]}_mdr`] = "55"; run();
eq(S.trained_skills_warnings_show, "1", "B2 a Skill taken from 48% to 55% shows the Warnings row");
eq((S.trained_skills_warnings_summary || "").includes(careerName) && (S.trained_skills_warnings_summary || "").includes("55%"), true, "B2 the warning names the career and the value");
S[`${pri[3]}_mdr`] = "70"; S[`${pri[2]}_mdr`] = "48"; run();
eq(S.trained_skills_warnings_show, "0", "B2 a Skill that was already above 50% raises no warning");

/* ── B3 ── */
S = base(); run();
const lid3 = S[row("secondary_career_bundle_ledger")];
S[`${pri[0]}_mdr`] = "50";	/* the player placed 5 points on it: kept at its stored 45 */
S[`cs_${C}_${sec[0]}_mdr_checkbox`] = "0"; S[`cs_${C}_${sec[1]}_mdr_checkbox`] = "1"; run();
eq([S[row("secondary_career_skill_points")], S[row("secondary_career_skill_to_xp")]], ["20", ""], "B3 a Secondary at 30% (room 20) with the Primaries kept at their stored values: 27 of room, all 20 granted");
eq(removed.includes(`repeating_ledger_${lid3}`), true, "B3 nothing converts any more, so the Ledger row goes");
S[`${sec[1]}_mdr`] = "48"; S[`cs_${C}_${sec[1]}_mdr_checkbox`] = "0"; S[`cs_${C}_${sec[2]}_mdr_checkbox`] = "1"; S[`${sec[2]}_mdr`] = "49"; run();
eq([S[row("secondary_career_skill_points")], S[row("secondary_career_skill_to_xp")]], ["8", "12"], "B3 another Secondary at 49%: 7 + 1 of room, 8 granted, 12 converted");
const lid3b = S[row("secondary_career_bundle_ledger")];
S[`cs_${C}_${sec[2]}_mdr_checkbox`] = "0"; S[`cs_${C}_${sec[3]}_mdr_checkbox`] = "1"; S[`${sec[3]}_mdr`] = "47"; run();
eq([S[row("secondary_career_skill_points")], S[row("secondary_career_bundle_ledger")], S[led(lid3b, "ledger_choice_value")]], ["10", lid3b, "10"], "B3 a third Secondary at 47%: 10 granted, and the same Ledger row now holds 10");

/* ── B4 ── */
S = base({ [`${pri[1]}_mdr`]: "20" }); run();
eq([S[row("secondary_career_skill_points")], S[row("secondary_career_skill_to_xp")] || "", S[row("secondary_career_bundle_ledger")] || ""], ["20", "", ""], "B4 43 of room: all 20 granted, nothing converted, no Ledger row");
S = base({ [`cs_${C}_${sec[0]}_mdr_checkbox`]: "0" }); run();
eq([S[row("secondary_career_skill_points")], S[row("secondary_career_skill_to_xp")] || ""], ["20", ""], "B4 no Secondary chosen yet: all 20 granted, nothing converted");
S = base({ [row("secondary_career")]: "bioforged" }); run();
eq([S[row("secondary_career_skill_points")], S[row("secondary_career_skill_to_xp")] || ""], ["0", ""], "B4 a Specialist career has no bundle");

/* ── B5 ── */
S = base(); run();
const lid5 = S[row("secondary_career_bundle_ledger")];
IDS.repeating_ledger = []; run();
const lid5b = S[row("secondary_career_bundle_ledger")];
eq([lid5b !== lid5, S[led(lid5b, "ledger_choice_value")]], [true, "7"], "B5 a deleted Ledger row is made again");
IDS.repeating_secondarycareer = []; run();
eq(removed.includes(`repeating_ledger_${lid5b}`), true, "B5 the row is gone, so its Ledger entry is removed");

/* ── B6 ── */
S = base({ career_bundle_rules: "" }); run();
eq([S[row("secondary_career_skill_points")], S[row("secondary_career_skill_to_xp")], S[row("secondary_career_bundle_ledger")], S.trained_skills_warnings_show], [undefined, undefined, undefined, "0"], "B6 an unstamped character: no row attr written, the Warnings row hidden");
H = {}; m.registerSecondaryCareerXPWatcher();
const fire = (st) => { S = st; (H["change:repeating_secondarycareer:secondary_career"] || []).forEach((fn) => fn({ sourceAttribute: row("secondary_career"), sourceType: "player" })); };
fire(base({ career_bundle_rules: "", [row("secondary_career_skill_to_xp")]: "7" }));
eq([S[row("secondary_career_skill_points")], S[row("secondary_career_xp_total")]], ["20", "-7"], "B6 unstamped: the watcher grants 20 and lets the hand-entered 7 take the row total below 0");
fire(base({ [row("secondary_career_skill_points")]: "13", [row("secondary_career_skill_to_xp")]: "7" }));
eq([S[row("secondary_career_skill_points")], S[row("secondary_career_xp_total")]], ["13", "0"], "B6 stamped: the watcher leaves the grant of 13 and stops the row total at 0");

/* ── B7 ── */
const w = worker.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");
eq(m.initNewCharacterSkills().career_bundle_rules, "1", "B7 a new character is stamped career_bundle_rules");
eq(/const afterAllSets[\s\S]*?recalcCareerBundles\(\);[\s\S]*?recalcSkillPointsRemaining\(\);/.test(w), true, "B7 the on-open pass calls recalcCareerBundles");
H = {}; new Function("on", "careerDataMap", "careerBundleSkills", "recalcCareerBundles", "dbgWatch", w.match(/\non\(\[\n\t"change:repeating_secondarycareer:secondary_career add:[\s\S]*?\]\.join\(" "\), \((eventInfo)?\) => \{?[^\n]*?recalcCareerBundles\(\);? ?\}?\);/)[0])(globalThis.on, m.careerDataMap, (c) => [...Object.keys(m.careerDataMap[c]?.primary_skills || {}), ...Object.keys(m.careerDataMap[c]?.secondary_skills || {})], () => {}, () => {});
eq(["change:repeating_secondarycareer:secondary_career", `change:cs_${C}_${sec[0]}_mdr_checkbox`, `change:${pri[0]}_mdr`, "remove:repeating_ledger", `change:cs_${C}_skills_lock`].every((e) => H[e]), true, "B7 the watcher hears the career select, a career Skill tick, a Skill value, a deleted Ledger row and the career's skill lock");

/* ── B8 ── */
const strips = (html.match(/<div class="sheet-trained-skills-strip">/g) || []).length;
const warnRows = (html.match(/<span name="attr_trained_skills_duplicates_summary"><\/span>\s*<\/div>\s*<\/div>\s*<input type="hidden" class="sheet-trained-skills-warn-show" name="attr_trained_skills_warnings_show" value="0"\/>\s*<div class="sheet-trained-skills-row sheet-trained-skills-warnings">\s*<div class="sheet-trained-skills-label" data-i18n="trained_skills_warnings-u">Warnings<\/div>\s*<input type="hidden" class="sheet-overflow-mirror" name="attr_trained_skills_warnings_show" value="0"\/>\s*<div class="sheet-trained-skills-value sheet-overflow-sensitive-cell">\s*<span name="attr_trained_skills_warnings_summary"><\/span>/g) || []).length;
eq([strips > 0, warnRows], [true, strips], "B8 every Trained Skills strip has the Warnings row after Duplicated Skills, with its two flags");
eq(/input\.sheet-trained-skills-warn-show:not\(\[value="1"\]\) \+ \.sheet-trained-skills-warnings \{\s*display: none;/.test(css), true, "B8 the Warnings row is hidden until its flag is 1");
eq(/input\.sheet-overflow-mirror\[value="1"\] ~ \.sheet-trained-skills-value\.sheet-overflow-sensitive-cell,\s*[^{]*\{\s*background-color: var\(--cs_input_bg\);/.test(css), true, "B8 its value takes the overflow warning's cell form");
eq(/span\[name="attr_trained_skills_warnings_summary"\] \{\s*display: block;\s*white-space: pre-wrap;/.test(css), true, "B8 the warning text wraps one per line");
const secRow = html.slice(html.indexOf('<fieldset class="repeating_secondarycareer">'), html.indexOf("</fieldset>", html.indexOf('<fieldset class="repeating_secondarycareer">')));
eq(secRow.indexOf('name="attr_secondary_career_bundle_auto"') > 0 && secRow.indexOf('name="attr_secondary_career_bundle_auto"') < secRow.indexOf('name="attr_secondary_career_skill_to_xp"'), true, "B8 the read-only flag comes before Skill->XP");
eq(/input\[name="attr_secondary_career_bundle_auto"\]\[value="1"\] ~ input\[name="attr_secondary_career_skill_to_xp"\] \{\s*pointer-events: none;\s*\}/.test(css), true, "B8 a stamped row's Skill->XP takes no input");
eq(/name="attr_ledger_bundle_row" value=""\/>\s*<input type="hidden" name="attr_ledger_bundle_lock" value="0"\/>\s*<input type="hidden" name="attr_ledger_credits_lock" value="0"\/>\s*<div class="sheet-repeating-ledger-row">/.test(html), true, "B8 the Ledger flags sit before ledger_credits_lock, which keeps its place next to the row");
eq(/input\[name="attr_ledger_bundle_lock"\]\[value="1"\] ~ \.sheet-repeating-ledger-row,\s*[^{]*\{\s*opacity: 0\.6;\s*pointer-events: none;/.test(css), true, "B8 a bundle Ledger row is read-only");
eq(["career_bundle_warning-u", "ledger_career_bundle_conversion-u", "trained_skills_warnings-u"].every((k) => TR[k]), true, "B8 the three translation keys exist");

/* ── B9 ── */
const pool = (st) => { IDS = { repeating_secondarycareer: [R], repeating_skillsmdr: [] }; S = Object.assign({ primary_career_skill_points: "260", personal_skill_points: "120", total_skill_points_spent: "380", char_creation_lock: "1" }, st); m.recalcSkillPointsRemaining(); return [S.total_skill_points_remain, S.xpledger_skill_point_lost]; };
eq(pool({ career_bundle_rules: "1", [row("secondary_career_skill_points")]: "7", [row("secondary_career_skill_to_xp")]: "13" }), ["7", "13"], "B9 stamped: a grant of 7 with 13 converted leaves the 7 to spend, and the line still shows 13");
eq(pool({ [row("secondary_career_skill_points")]: "20", [row("secondary_career_skill_to_xp")]: "13" }), ["7", "13"], "B9 unstamped: 20 less the hand-entered 13 leaves the same 7");
S = { primary_career_skill_points: "260", personal_skill_points: "120", total_skill_points_spent: "380", career_bundle_rules: "1", skill_pool_split: "1", [row("secondary_career_skill_points")]: "7", [row("secondary_career_skill_to_xp")]: "13" };
IDS = { repeating_secondarycareer: [R], repeating_skillsmdr: [] }; m.recalcSkillPointsRemaining();
eq(S.skill_pool_ledger_remain, "7", "B9 before the lock the Ledger pool holds the 7, not 7 - 13");

/* ── B10 ── */
eq(typeof buyInWatcher, "function", "B10 the buy-in watcher is registered on the later career select");
const pick = (st, rowId, next, prev, sourceType = "player") => {
	IDS = { repeating_secondarycareer: Object.keys(st).map((k) => (k.match(/^repeating_secondarycareer_(-r\d)_secondary_career$/) || [])[1]).filter(Boolean) };
	S = Object.assign({}, st);
	buyInWatcher({ sourceAttribute: `repeating_secondarycareer_${rowId}_secondary_career`, sourceType, newValue: next, previousValue: prev });
	return [S[`repeating_secondarycareer_${rowId}_secondary_career`], S.xp_spent_career_specialist];
};
const r = (id) => `repeating_secondarycareer_${id}_secondary_career`;
if (buyInWatcher) {
	eq(pick({ [r("-r1")]: C, xp_remaining: "0", xp_spent_career_specialist: "0" }, "-r1", C, ""), ["", "0"], "B10 no XP: the pick is put back and no buy-in is written");
	eq(pick({ [r("-r1")]: C, xp_remaining: "19", xp_spent_career_specialist: "0" }, "-r1", C, "2A"), ["2A", "0"], "B10 19 XP for a 20 XP career: refused, the header restored");
	eq(pick({ [r("-r1")]: C, xp_remaining: "20", xp_spent_career_specialist: "0" }, "-r1", C, ""), [C, "20"], "B10 20 XP: kept, the buy-in is 20");
	eq(pick({ [r("-r1")]: C, [r("-r2")]: "icon", xp_remaining: "25", xp_spent_career_specialist: "20" }, "-r2", "icon", ""), ["", "20"], "B10 a second career costs 30: refused with 25");
	eq(pick({ [r("-r1")]: C, [r("-r2")]: "icon", xp_remaining: "30", xp_spent_career_specialist: "20" }, "-r2", "icon", ""), ["icon", "50"], "B10 30 XP for the second: kept, the buy-in is 50");
	eq(pick({ [r("-r1")]: "icon", xp_remaining: "0", xp_spent_career_specialist: "20" }, "-r1", "icon", C), ["icon", "20"], "B10 changing one career for another adds nothing and is not refused");
	eq(pick({ [r("-r1")]: C, [r("-r2")]: "icon", xp_remaining: "0", xp_spent_career_specialist: "20" }, "-r2", "icon", C), [C, "20"], "B10 a duplicate row changed to a new career adds one: refused with no XP, the row put back to its career");
	eq(pick({ [r("-r1")]: C, xp_remaining: "0", xp_spent_career_specialist: "0" }, "-r1", C, "", "sheetworker"), [C, "20"], "B10 a write by the sheet is not refused");
	eq(pick({ [r("-r1")]: "2A", xp_remaining: "0", xp_spent_career_specialist: "20" }, "-r1", "2A", C), ["2A", "0"], "B10 a group header left on a row costs nothing");
}

/* ── B11 ── */
eq(/<div class="sheet-career-grid sheet-career-header">\s*<div>\s*<div class="sheet-skill-tooltip has-notes">\s*<span class="skill-label" data-i18n="career_column_career-u">Career<\/span>\s*<div class="sheet-tooltip-bubble">\s*<div class="tooltip-label" data-i18n="career_column_career-u">Career<\/div>\s*<span data-i18n="career_cost_help-u">/.test(html) && !!TR["career_cost_help-u"], true, "B11 the Career heading carries the career cost help bubble");

/* ── B12 ── */
eq(/name="attr_skill_pool_ledger_remain"\/>\s*<\/div>\s*<\/div>\s*<input type="hidden" class="sheet-trained-skills-warn-show" name="attr_trained_skills_warnings_show" value="0"\/>\s*<div class="sheet-trained-skills-strip sheet-trained-skills-warnings">\s*<div class="sheet-trained-skills-row">\s*<div class="sheet-trained-skills-label" data-i18n="trained_skills_warnings-u">Warnings<\/div>\s*<input type="hidden" class="sheet-overflow-mirror" name="attr_trained_skills_warnings_show" value="0"\/>\s*<div class="sheet-trained-skills-value sheet-overflow-sensitive-cell">\s*<span name="attr_trained_skills_warnings_summary"><\/span>\s*<\/div>\s*<\/div>\s*<\/div>\s*<div class="sheet-skill-columns">/.test(html), true, "B12 the Skills tab has the Warnings row below the three pools, before the skill columns");

/* ── B13 ── */
S = base({ career_bundle_rules: "" }); run();
eq([S[`cs_${C}_later`], S.cs_icon_later], ["1", undefined], "B13 an unstamped character's later career gets cs_<career>_later 1; a career on no row is left at 0");
S = base(); run();
const lockLid = S[row("secondary_career_bundle_ledger")];
Object.assign(S, { [`cs_${C}_skills_lock`]: "1", [`cs_${C}_${sec[0]}_mdr_checkbox`]: "0", [`cs_${C}_${sec[1]}_mdr_checkbox`]: "1", [`${pri[2]}_mdr`]: "60" });
run();
eq([S[row("secondary_career_skill_points")], S[row("secondary_career_skill_to_xp")], S[row("secondary_career_bundle_ledger")], S[led(lockLid, "ledger_choice_value")]], ["13", "7", lockLid, "7"], "B13 locked: another Secondary does not recount; the split and its Ledger row stay");
eq(S.trained_skills_warnings_show, "0", "B13 locked: a Skill taken from 48% to 60% raises no warning");
S[`cs_${C}_skills_lock`] = "0"; run();
eq([S[row("secondary_career_skill_points")], S.trained_skills_warnings_show], ["20", "1"], "B13 unlocked: it recounts (the new Secondary at 30% has room) and warns again");
const blocks = (html.match(/<div class="sheet-career-skill-block">/g) || []).length;
const locks = (html.match(/<input type="hidden" class="sheet-career-later-flag" name="attr_cs_([a-z_]+)_later" value="0"\/>\s*<div class="sheet-character-lock sheet-career-skills-lock">\s*<div class="sheet-skill-tooltip has-notes">\s*<span class="skill-label sheet-ledger-lock-label" data-i18n="career_skills_lock-u">Lock Career Skills<\/span>[\s\S]{0,800}?<input type="checkbox" class="sheet-career-skills-lock-box" name="attr_cs_\1_skills_lock" value="1"\/>\s*<div class="sheet-career-skill-columns">/g) || []).length;
eq([blocks, locks], [22, 22], "B13 every career skill block has the later flag, the lock row and its box just before the columns");
eq(/input\.sheet-career-later-flag:not\(\[value="1"\]\) \+ \.sheet-career-skills-lock,\s*[^{]*input\.sheet-career-later-flag:not\(\[value="1"\]\) ~ input\.sheet-career-skills-lock-box \{\s*display: none;/.test(css), true, "B13 the lock row and box hide unless the career is a later one");
eq(/input\.sheet-career-later-flag\[value="1"\] ~ input\.sheet-career-skills-lock-box:checked ~ \.sheet-career-skill-columns input\[type="checkbox"\],[\s\S]{0,400}?\{\s*pointer-events: none;/.test(css), true, "B13 the ticked box freezes the columns' ticks, selects and labels");
eq(["career_skills_lock-u", "career_skills_lock_title-u"].every((k) => TR[k]), true, "B13 the two keys exist");

if (fails.length) { say(`FAIL — ${fails.length}:`); fails.forEach((f) => say("   " + f)); process.exit(1); }
say("PASS — test_career_bundle_split: the split, its conversion and Ledger row, the kept snapshot, the Warnings row and the stamp all agree.");
