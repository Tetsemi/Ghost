#!/usr/bin/env node
/*
 * Ghost of Arcadia — exclusive skill sets shown as one choice row (Todo 127, 2026-12-24).
 *
 * Kameron's design: where a career offers one skill out of a set (Etiquette, Perform, Survival, Science), the Career tab
 * shows one row: a checkbox, the family label and a select whose first option is the skill pick placeholder, instead of a
 * row per skill held by locks. Ruled the same day: the box and select stay changeable after the Character Creation Lock.
 * The per-skill ticks stay the record every other part of the sheet reads; the row is a view of them.
 *   M  markup, for every career set (kept to the career's listed skills): one .sheet-skill-choice row with the box, its lock,
 *      the family label and a select whose options are the set's skills in label order after the placeholder; the members
 *      keep their tick and lock as hidden fields inside it and have no visible checkbox anywhere
 *   C  the CSS (comments stripped): the row's label has a fixed width so every select starts after it, and the select has
 *      an explicit width and takes the rest of the row (Roll20's own select width left it narrow at the far right in the
 *      sandbox, 2026-12-24)
 *   W  executing the worker:
 *      W1 ticking the box with nothing chosen ticks nothing; choosing a skill ticks it; choosing another moves the tick;
 *         unticking the box clears it
 *      W2 a member ticked from elsewhere shows as the box ticked with it chosen
 *      W3 on open, ticks that predate the rows set them (the migration), silently
 *      W4 on open, a box left ticked on a skill whose tick something else cleared is unticked
 *      W5 the limiter locks a secondary career's choice box when another secondary skill is the one chosen, and unlocks it
 *         when the row holds the choice; a primary career's choice box never locks
 *
 * Usage: node test_skill_choices.js ghost_of_arcadia.html
 */
const fs = require("fs"), nodePath = require("path");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const html = fs.readFileSync(htmlPath, "utf8").replace(/\r/g, "");
const TR = JSON.parse(fs.readFileSync(nodePath.join(nodePath.dirname(htmlPath), "translation.json"), "utf8"));
const js = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const markup = html.slice(0, html.indexOf('<script type="text/worker">'));
const fails = [];
const check = (n, ok, d) => { if (!ok) fails.push(`${n}${d ? ` — ${d}` : ""}`); };

/* load */
const quiet = { log: console.log, warn: console.warn };
console.log = () => {}; console.warn = () => {};
const H = {}; let S = {}; const q = []; let sections = {}; const silentWrites = [];
const dispatch = (k, v, src) => (H[`change:${k}`] || []).forEach((h) => h({ sourceAttribute: k, newValue: v, sourceType: src || "sheetworker", triggerName: `change:${k}` }));
Object.assign(globalThis, {
	on: (e, f) => String(e).split(/\s+/).filter(Boolean).forEach((x) => (H[x] = H[x] || []).push(f)),
	getAttrs: (k, c) => q.push(() => c(Object.fromEntries(k.map((x) => [x, S[x] !== undefined ? S[x] : ""])))),
	setAttrs: (o, a, b) => {
		const done = typeof a === "function" ? a : b, silent = a && typeof a === "object" && a.silent;
		q.push(() => {
			const ch = Object.keys(o).filter((k) => String(S[k] === undefined ? "" : S[k]) !== String(o[k]));
			Object.assign(S, o);
			if (silent) silentWrites.push(...ch); else ch.forEach((k) => dispatch(k, o[k]));
			if (done) done();
		});
	},
	getSectionIDs: (s, c) => q.push(() => c(sections[s] || [])), removeRepeatingRow() {},
	generateRowID: () => "-x", getTranslationByKey: (k) => TR[k] || false, getTranslationLanguage: () => "en", setTranslation() {},
	startRoll() {}, finishRoll() {},
});
let W;
try { W = new Function(js + "\n;return { careerDataMap, careerSkillChoices, allSkillChoices, reconcileSkillChoices, registerCareerSkillLimiter };")(); }
catch (e) { console.log = quiet.log; console.log(`FAIL test_skill_choices: the worker has no skill choice functions (${e.message})`); process.exit(1); }
const drain = () => { let n = 0; while (q.length && n < 200000) { q.shift()(); n++; } };

/* M */
const lab = (k) => TR[`${k}-u`] || k;
const famOf = (k) => lab(k).split(" (")[0];
const labelOrder = (keys) => { const other = keys.filter((k) => k.endsWith("_other")); return [...keys.filter((k) => !other.includes(k)).sort((a, b) => famOf(a).localeCompare(famOf(b)) || lab(a).localeCompare(lab(b))), ...other]; };
const choices = W.allSkillChoices();
check("M0 the career sets were found", choices.length >= 12, String(choices.length));
for (const ch of choices) {
	const career = ch.box.match(/^cs_(.+?)_[a-z]+_choice_mdr_checkbox$/)?.[1];
	const fam = ch.choice.replace(`cs_${career}_`, "").replace(/_choice$/, "");
	const i = markup.indexOf(`<input type="checkbox" name="attr_${ch.box}" value="1"/>`);
	const start = markup.lastIndexOf('<div class="sheet-career-skill-wrapper sheet-skill-choice">', i);
	const row = i < 0 || start < 0 ? "" : markup.slice(start, markup.indexOf("\n\t", markup.indexOf("</select>", i)) + 1 + markup.slice(markup.indexOf("</select>", i)).search(/<\/div>/));
	check(`M1 ${ch.choice}: a choice row with its box after its lock`, !!row && row.includes(`<input type="hidden" name="attr_${ch.box}_lock" value="0"/>\n`) && row.indexOf(`attr_${ch.box}_lock`) < row.indexOf(`name="attr_${ch.box}"`));
	check(`M2 ${ch.choice}: labelled ${lab(fam)}`, row.includes(`<label><span data-i18n="${fam}-u">${lab(fam)}</span></label>`) && !!TR[`${fam}-u`]);
	const sel = (row.match(new RegExp(`<select name="attr_${ch.choice}" class="sheet-skill-choice-select">([\\s\\S]*?)</select>`)) || [])[1] || "";
	const opts = [...sel.matchAll(/<option value="([^"]*)"( data-i18n="([^"]+)")?[^>]*>/g)].map((m) => [m[1], m[3]]);
	check(`M3 ${ch.choice}: the placeholder first, selected`, opts[0] && opts[0][0] === "" && opts[0][1] === "skill_pick_skill-u" && /<option value="" data-i18n="skill_pick_skill-u" selected>/.test(sel));
	const want = labelOrder(ch.skills);
	check(`M4 ${ch.choice}: the set's skills in label order`, JSON.stringify(opts.slice(1).map((o) => o[0])) === JSON.stringify(want) && opts.slice(1).every((o) => o[1] === `${o[0]}-u`), opts.slice(1).map((o) => o[0]).join(","));
	ch.skills.forEach((k) => {
		check(`M5 ${ch.choice}: ${k} keeps its tick and lock as hidden fields in the row`, row.includes(`<input type="hidden" name="attr_${ch.skillBox(k)}" value="0"/>`) && row.includes(`<input type="hidden" name="attr_${ch.skillBox(k)}_lock" value="0"/>`));
		check(`M6 ${ch.choice}: ${k} has no visible checkbox`, !markup.includes(`<input type="checkbox" name="attr_${ch.skillBox(k)}"`));
	});
}

/* C */
{
	const cssPath = nodePath.join(nodePath.dirname(htmlPath), "ghost_of_arcadia.css");
	const css = fs.readFileSync(cssPath, "utf8").replace(/\r/g, "").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ");
	const rule = (sel) => { const m = css.match(new RegExp(`(?:^|\\})\\s*${sel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\{([^}]*)\\}`)); return m ? m[1] : ""; };
	const P = ".ui-dialog .tab-content .charsheet ";
	const lb = rule(`${P}.sheet-skill-choice > label`), se = rule(`${P}.sheet-skill-choice-select`);
	check("C1 the row's label has a fixed width", /flex: 0 0 6em;/.test(lb) && /width: 6em;/.test(lb), lb);
	check("C2 the select fills the rest of the row with an explicit width", /flex: 1 1 auto;/.test(se) && /width: auto;/.test(se) && /min-width: 13em;/.test(se), se);
	check("C3 the row starts its items at the left", /justify-content: flex-start;/.test(rule(`${P}.sheet-skill-choice`)));
}

/* W */
const mb = W.careerSkillChoices("mindbender").find((c) => c.choice === "cs_mindbender_etiquette_choice");
check("W0 Mindbender's Etiquette row was found", !!mb);
if (mb) {
	const ticks = () => mb.skills.filter((k) => S[mb.skillBox(k)] === "1");
	const player = (k, v) => { S[k] = v; dispatch(k, v, "player"); drain(); };
	S = {}; silentWrites.length = 0;
	player(mb.box, "1");
	check("W1a ticking the box with nothing chosen ticks nothing", ticks().length === 0);
	player(mb.choice, "etiquette_kitsu");
	check("W1b choosing Kitsu ticks it", JSON.stringify(ticks()) === '["etiquette_kitsu"]', ticks().join());
	player(mb.choice, "etiquette_feran");
	check("W1c choosing Feran moves the tick", JSON.stringify(ticks()) === '["etiquette_feran"]', ticks().join());
	player(mb.box, "0");
	check("W1d unticking the box clears it, the choice stays", ticks().length === 0 && S[mb.choice] === "etiquette_feran");
	S = {}; dispatch(mb.skillBox("etiquette_magi"), (S[mb.skillBox("etiquette_magi")] = "1")); drain();
	check("W2 a member ticked from elsewhere shows as the box ticked with it chosen", S[mb.box] === "1" && S[mb.choice] === "etiquette_magi");
	S = { [mb.skillBox("etiquette_military")]: "1" }; silentWrites.length = 0; W.reconcileSkillChoices(); drain();
	check("W3 on open, a tick that predates the rows sets the row, silently", S[mb.box] === "1" && S[mb.choice] === "etiquette_military" && silentWrites.includes(mb.box));
	S = { [mb.box]: "1", [mb.choice]: "etiquette_kitsu" }; W.reconcileSkillChoices(); drain();
	check("W4a on open, a box left on a cleared skill is unticked", S[mb.box] === "0");
	S = { [mb.box]: "1", [mb.choice]: "" }; W.reconcileSkillChoices(); drain();
	check("W4b a box ticked with nothing chosen is left as it is", S[mb.box] === "1");
	/* W5: Mindbender as a secondary career, then as the primary */
	sections = { repeating_secondarycareer: ["-a"] };
	S = { primary_career: "codeweaver", "repeating_secondarycareer_-a_secondary_career": "mindbender", cs_mindbender_charm_mdr_checkbox: "1" };
	W.registerCareerSkillLimiter(); drain();
	check("W5a another secondary skill chosen locks the secondary career's choice box", S[`${mb.box}_lock`] === "1", S[`${mb.box}_lock`]);
	S = { primary_career: "codeweaver", "repeating_secondarycareer_-a_secondary_career": "mindbender", [mb.skillBox("etiquette_kitsu")]: "1", [mb.box]: "1", [mb.choice]: "etiquette_kitsu" };
	W.registerCareerSkillLimiter(); drain();
	check("W5b with the choice in the row its box stays unlocked and charm locks", S[`${mb.box}_lock`] === "0" && S.cs_mindbender_charm_mdr_checkbox_lock === "1", JSON.stringify([S[`${mb.box}_lock`], S.cs_mindbender_charm_mdr_checkbox_lock]));
	sections = {};
	S = { primary_career: "mindbender", cs_mindbender_charm_mdr_checkbox: "1" };
	W.registerCareerSkillLimiter(); drain();
	check("W5c a primary career's choice box does not lock", S[`${mb.box}_lock`] === "0", S[`${mb.box}_lock`]);
}

console.log = quiet.log; console.warn = quiet.warn;
if (fails.length) {
	console.log(`FAIL test_skill_choices: ${fails.length} problem(s)`);
	fails.slice(0, 40).forEach((f) => console.log("  " + f));
	process.exit(1);
}
console.log(`PASS test_skill_choices: ${choices.length} career sets shown as one choice row each, kept in step with their per-skill ticks both ways, migrated on open, and locked only when another secondary skill is chosen`);
