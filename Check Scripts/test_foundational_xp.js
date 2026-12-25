#!/usr/bin/env node
/* Foundational XP (Todo 80 and 93; Volume I, Chapter 4, Steps 3, 5 and 9; ruled by Kameron 2026-12-21). A character stamped foundational_xp_rules "1"
 * (new characters only) receives 30 Foundational XP, shown on the Ledger and counted in XP Pool Remaining, and buys spells with it through the
 * Ledger's XP -> Spells rows; its Arcane career grants no Spell XP and its first Career no free Career Talent. An older character keeps the 30 Spell
 * XP, the -5 credit and its totals.
 *   F1  careerSpellXp: 30 for an older Arcane primary, 0 for a stamped one, 0 for a secondary career
 *   F2  executed: the primary career watcher writes no -5 credit and no Spell XP on a stamped character, and both on an older one
 *   F3  executed: syncPrimarySpellXp, on open, gives a stamped Arcane character 0 Spell XP
 *   F4  executed: recalcXpPool counts the 30 Foundational XP on a stamped character (shown on its own line) and not on an older one
 *   F5  executed: XP -> Spells rows reach the Spells tab (recalcSpellXp) and leave the pool, so a stamped character buys spells with Foundational XP
 *   F6  wiring: the stamp, the on-open call, the Ledger line and its controller, the CSS and the translation
 *   F7  executed: recalcXpPool turns XP Pool Remaining red on a stamped character before the lock while it is not 0 (Todo 133), and never on an
 *       older or a locked one; it listens to the lock, and the flag sits directly before the field
 *   F8  wiring: the Spells tab hides Primary Career XP while foundational_xp_show is "1" (Todo 134) and has no Secondary Career XP for anyone;
 *       the Career tab hides its Total Spell XP column (header, primary row, secondary rows) and drops it from the grid (Todo 135)
 * Usage: node test_foundational_xp.js ghost_of_arcadia.html */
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
	removeRepeatingRow() {}, generateRowID: () => "-x",
	getTranslationByKey: (k) => TR[k] || k, getTranslationLanguage: () => "en", setTranslation() {}, startRoll() {}, finishRoll() {},
});
let m;
try {
	m = new Function(worker + "\nregisterPrimaryCareerXPWatcher();\nreturn { careerSpellXp, syncPrimarySpellXp, recalcSpellXp, careerDataMap,"
		+ " recalcXpPool: typeof recalcXpPool === 'undefined' ? null : recalcXpPool, FOUNDATIONAL_XP: typeof FOUNDATIONAL_XP === 'undefined' ? null : FOUNDATIONAL_XP };")();
} catch (e) { say("FAIL — worker threw at load:\n  " + e.message); process.exit(1); }
if (!m.recalcXpPool || m.FOUNDATIONAL_XP !== 30) { say("FAIL — recalcXpPool or FOUNDATIONAL_XP (30) is missing"); process.exit(1); }

const arcane = Object.entries(m.careerDataMap).find(([, c]) => c.career_type === "arcane" && c.talents)[0];
const [talent, tdata] = Object.entries(m.careerDataMap[arcane].talents).find(([, t]) => (parseInt(t.cost, 10) || 0) > 0);
const cost = parseInt(tdata.cost, 10);
const stamped = { foundational_xp_rules: "1" };

/* ── F1 ── */
eq([m.careerSpellXp(arcane, "primary", {}), m.careerSpellXp(arcane, "primary", stamped), m.careerSpellXp(arcane, "secondary", {})], [30, 0, 0],
	`F1 ${arcane}: 30 Spell XP for an older primary, none for a stamped one or a secondary`);

/* ── F2 ── */
const primary = (st) => {
	S = Object.assign({ primary_career: arcane, char_creation_lock: "0", edu: "60", [`${arcane}_${talent}`]: "1" }, st);
	(H["change:primary_career"] || []).forEach((h) => h({ sourceAttribute: "primary_career", newValue: arcane }));
	return [S.primary_career_xp_spent, S.primary_career_spell_xp_total];
};
if (!(H["change:primary_career"] || []).length) fails.push("F2 no change:primary_career handler");
eq(primary(stamped), [String(cost), "0"], `F2 a stamped ${arcane} with ${talent} (${cost} XP) pays the full cost and gets no Spell XP`);
eq(primary({}), [String(cost - 5), "30"], `F2 an older ${arcane} keeps the -5 credit and the 30 Spell XP`);

/* ── F3 ── */
S = { primary_career: arcane, foundational_xp_rules: "1" }; m.syncPrimarySpellXp();
eq(S.primary_career_spell_xp_total, "0", "F3 on open, a stamped Arcane character's Spell XP is 0");
S = { primary_career: arcane }; m.syncPrimarySpellXp();
eq(S.primary_career_spell_xp_total, "30", "F3 an older Arcane character's is 30");

/* ── F4 ── */
S = Object.assign({ xpledger_flaws_gain: "10", xpledger_perks_cost: "5", xpledger_spells_cost: "20" }, stamped); m.recalcXpPool();
eq([S.foundational_xp, S.foundational_xp_show, S.xp_remaining], ["30", "1", "15"], "F4 stamped: 30 Foundational + 10 Flaw XP - 5 Perk - 20 Spells leaves 15, on its own line");
S = { xpledger_gained_xp: "30", xpledger_flaws_gain: "10", xpledger_perks_cost: "5", xpledger_spells_cost: "20" }; m.recalcXpPool();
eq([S.foundational_xp, S.foundational_xp_show, S.xp_remaining], ["0", "0", "15"], "F4 an older character's pool is unchanged (its 30 is an XP Gained row), with no Foundational line");

/* ── F5 ── */
ROWS = { repeating_spellsmdr: ["-a"] };
S = { primary_career_spell_xp_total: "0", xpledger_spells_cost: "20", "repeating_spellsmdr_-a_xp_cost_mdr": "15" }; m.recalcSpellXp();
eq([S.spell_xp_spent, S.spell_xp_remaining], ["15", "5"], "F5 20 XP -> Spells on the Ledger pays for a 15 XP spell and leaves 5 Spell XP");
ROWS = {};

/* ── F6 ── */
eq(/updates\.foundational_xp_rules = "1"/.test(code.match(/const initNewCharacterSkills = [\s\S]*?\n\};/)[0]), true, "F6 initNewCharacterSkills stamps foundational_xp_rules");
eq(/\brecalcXpPool\(\)/.test((code.match(/const afterAllSets = \(\) => \{([\s\S]*?)\n\t\t\};/) || [])[1] || ""), true, "F6 afterAllSets calls recalcXpPool");
eq(/<div class="sheet-ledger-xp">\s*<!--[^>]*-->\s*<input type="hidden" class="sheet-foundational-show" name="attr_foundational_xp_show" value="0"\/>\s*<div class="sheet-ledger-row sheet-foundational-row">\s*<div class="sheet-ledger-label" data-i18n="foundational_xp_total-u">Foundational XP<\/div>\s*<input [^>]*name="attr_foundational_xp"\/>/.test(html), true,
	"F6 the XP Point Tracker opens with the Foundational XP line, its controller directly before it");
eq(/input\.sheet-foundational-show:not\(\[value="1"\]\) ~ \.sheet-foundational-row \{\s*display: none;/.test(css.replace(/\/\*[\s\S]*?\*\//g, "")), true, "F6 the CSS hides the line unless the controller is 1");
eq(TR["foundational_xp_total-u"], "Foundational XP", "F6 the line's translation");

/* ── F7 ── */
const flag = (st) => { S = Object.assign({ xpledger_perks_cost: "0" }, st); m.recalcXpPool(); return [S.xp_remaining, S.xp_remaining_over]; };
eq(flag(stamped), ["30", "1"], "F7 a stamped character with 30 Foundational XP unspent: XP Pool Remaining shows red");
eq(flag(Object.assign({ xpledger_perks_cost: "35" }, stamped)), ["-5", "1"], "F7 overspent: red");
eq(flag(Object.assign({ xpledger_perks_cost: "30" }, stamped)), ["0", "0"], "F7 all spent: no warning");
eq(flag(Object.assign({ char_creation_lock: "1" }, stamped)), ["30", "0"], "F7 locked: no warning (XP earned in play is not Foundational)");
eq(flag({ xpledger_gained_xp: "30" }), ["30", "0"], "F7 an older character: no warning");
eq((H["change:char_creation_lock"] || []).includes(m.recalcXpPool), true, "F7 recalcXpPool listens to change:char_creation_lock");
eq(/<input type="hidden" class="sheet-overflow-mirror" name="attr_xp_remaining_over" value="0"\/>\s*<input class="[^"]*\bsheet-overflow-sensitive\b[^"]*" type="text" name="attr_xp_remaining"\/>/.test(html), true,
	"F7 the warning flag sits directly before XP Pool Remaining, which is overflow-sensitive");

/* ── F8 ── */
const strip = (t) => t.replace(/\/\*[\s\S]*?\*\//g, "");
const tracker = (html.match(/<div class="sheet-spell-tracker-grid-row">([\s\S]*?)\n\t\t\t\t\t<\/div>/) || [])[1] || "";
const ctl = tracker.search(/<input type="hidden" class="sheet-foundational-show" name="attr_foundational_xp_show"/);
const rows = [...tracker.matchAll(/<div class="sheet-spell-row sheet-career-spell-xp">\s*<label[^>]*>[^<]*<\/label>\s*<input [^>]*name="attr_(\w+)"/g)];
eq(rows.map((r) => r[1]), ["primary_career_spell_xp_total"], "F8 the Spells tab's Primary Career XP row carries sheet-career-spell-xp");
eq(ctl >= 0 && rows.length && ctl < rows[0].index, true, "F8 the controller sits in the Spell Tracker row before it");
eq(/secondary_career_spell_xp_total|secondary_career_xp-u/.test(tracker), false, "F8 the Spells tab has no Secondary Career XP (Todo 135)");
eq(/input\.sheet-foundational-show\[value="1"\] ~ \.sheet-career-spell-xp,\s*[^{]*input\.sheet-foundational-show\[value="1"\] ~ \* \.sheet-career-spell-xp \{\s*display: none;/.test(strip(css)), true,
	"F8 the CSS hides the cells while the controller is 1, as siblings and as descendants of siblings");
const career = (html.match(/<div class="sheet-career-tracker">([\s\S]*?)<\/fieldset>/) || [])[1] || "";
const cctl = career.search(/<input type="hidden" class="sheet-foundational-show" name="attr_foundational_xp_show" value="0"\/>/);
eq(cctl >= 0 && cctl < career.indexOf('class="sheet-career-grid'), true, "F8 the Career tracker opens with the controller, before the header");
eq([/<div class="sheet-career-spell-xp" data-i18n="career_column_total_spell_xp-u">/.test(career),
	/class="sheet-readonly sheet-career-spell-xp" type="text" name="attr_primary_career_spell_xp_total"/.test(career),
	/class="sheet-readonly sheet-career-spell-xp" type="text" name="attr_secondary_career_spell_xp_total"/.test(career)], [true, true, true],
	"F8 the Career tab's Total Spell XP header and both cells carry sheet-career-spell-xp");
eq(/input\.sheet-foundational-show\[value="1"\] ~ \* \.sheet-career-grid \{\s*grid-template-columns: 1\.5fr repeat\(4, 1fr\) 1\.5fr;/.test(strip(css)), true,
	"F8 the Career grid drops a column while the controller is 1");

if (fails.length) { say("FAIL (" + fails.length + ")\n  - " + fails.join("\n  - ")); process.exit(1); }
say(`PASS — Foundational XP: 30 on its own line for a stamped character, no Spell XP grant, no free talent (${arcane}, ${talent}); older characters unchanged; the lock warning and the career Spell XP cells hidden`);
