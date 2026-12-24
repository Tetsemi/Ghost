#!/usr/bin/env node
/*
 * Ghost of Arcadia — exclusive skill sets shown as one choice row (Todo 127, 2026-12-24).
 *
 * Kameron's design: where a career or background offers one skill out of a set (Etiquette, Perform, Survival, Science,
 * Firearms, Pilot, Tradecraft), the Career or Background tab shows one row: a checkbox and a select whose first option
 * names the family (— Etiquette —), instead of a row per skill held by locks. Ruled the same day: the box and select stay
 * changeable after the Character Creation Lock; the select takes the skill pick's fixed width; the row has no label and
 * sits where its family sorts (the family placeholder tells two empty rows apart).
 * The per-skill ticks stay the record every other part of the sheet reads; the row is a view of them.
 *   M  markup, for every career and background set (kept to the listed or trained skills): one .sheet-skill-choice row
 *      with the box after its lock, no label, and a select whose options are the set's skills in label order after the
 *      family placeholder (skill_choice_<family>-u, selected); the members keep their tick and lock as hidden fields inside it, after the select (the Background
 *      lock rule reaches later siblings), and have no visible checkbox in that career's or background's block
 *   C  the CSS (comments stripped): the select shares the skill pick's fixed width rule (Kameron, 2026-12-24: size it to
 *      the widest entry as the Ancestry skill picks do, not to the space left), never stretches, and shrinks only to the
 *      column; the row starts at the left; a locked row dims and freezes its select on both tabs
 *   W  executing the worker:
 *      W1 ticking the box with nothing chosen ticks nothing; choosing a skill ticks it; choosing another moves the tick;
 *         unticking the box clears it
 *      W2 a member ticked from elsewhere shows as the box ticked with it chosen
 *      W3 on open, ticks that predate the rows set them (the migration), silently
 *      W4 on open, a box left ticked on a skill whose tick something else cleared is unticked
 *      W5 the limiter locks a secondary career's choice box when another secondary skill is the one chosen, and unlocks it
 *         when the row holds the choice; a primary career's choice box never locks
 *      W6 backgrounds: a choice ticks bg_<skill>, every background row that lists the skill follows it, the tick is logged
 *         once, By Player, by the row (the tick handler skips it), the Background limiter locks the box once five other
 *         skills are ticked, and a locked row ticks nothing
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
try { W = new Function(js + "\n;return { careerDataMap, careerSkillChoices, backgroundSkillChoices, allSkillChoices, reconcileSkillChoices, registerCareerSkillLimiter, registerBackgroundSkillLimiterV2, registerChangeLogWatchers };")(); }
catch (e) { console.log = quiet.log; console.log(`FAIL test_skill_choices: the worker has no skill choice functions (${e.message})`); process.exit(1); }
const drain = () => { let n = 0; while (q.length && n < 200000) { q.shift()(); n++; } };

/* M */
const lab = (k) => TR[`${k}-u`] || k;
const famOf = (k) => lab(k).split(" (")[0];
const labelOrder = (keys) => { const other = keys.filter((k) => k.endsWith("_other")); return [...keys.filter((k) => !other.includes(k)).sort((a, b) => famOf(a).localeCompare(famOf(b)) || lab(a).localeCompare(lab(b))), ...other]; };
const choices = W.allSkillChoices();
check("M0 the sets were found: 12 career, 14 background", choices.filter((c) => c.kind === "career").length === 12 && choices.filter((c) => c.kind === "background").length === 14, `${choices.filter((c) => c.kind === "career").length} / ${choices.filter((c) => c.kind === "background").length}`);
const blockOf = (ch) => {
	if (ch.kind !== "background") return markup;
	const a = markup.indexOf(`<div class="sheet-bgblock sheet-bg-${ch.owner} sheet-bgblock-v2">`);
	const b = markup.indexOf('<div class="sheet-bgblock ', a + 10);
	return markup.slice(a, b < 0 ? undefined : b);
};
/* the whole row element around position i: from its opening div to the div that closes it */
const rowAt = (block, i) => {
	const start = block.lastIndexOf("<div", block.lastIndexOf('sheet-skill-choice">', i));
	if (start < 0) return "";
	const re = /<div\b|<\/div>/g; re.lastIndex = start; let d = 0, m;
	while ((m = re.exec(block))) { d += m[0] === "</div>" ? -1 : 1; if (d === 0) return block.slice(start, m.index + 6); }
	return "";
};
for (const ch of choices) {
	const fam = ch.choice.replace(ch.kind === "career" ? `cs_${ch.owner}_` : `bg_${ch.owner}_`, "").replace(/_choice$/, "");
	const block = blockOf(ch);
	const i = block.indexOf(`<input type="checkbox" name="attr_${ch.box}" value="1"/>`);
	const row = i < 0 ? "" : rowAt(block, i);
	check(`M1 ${ch.choice}: a choice row with its box after its lock`, !!row && row.includes(`<input type="hidden" name="attr_${ch.lock}" value="0"/>`) && row.indexOf(`attr_${ch.lock}"`) < row.indexOf(`name="attr_${ch.box}"`));
	check(`M2 ${ch.choice}: no label; the family names the empty select`, !/<label\b|sheet-bg-skill-label/.test(row) && TR[`skill_choice_${fam}-u`] === `— ${fam[0].toUpperCase()}${fam.slice(1)} —`, TR[`skill_choice_${fam}-u`]);
	const sel = (row.match(new RegExp(`<select name="attr_${ch.choice}" class="sheet-skill-choice-select">([\\s\\S]*?)</select>`)) || [])[1] || "";
	const opts = [...sel.matchAll(/<option value="([^"]*)"( data-i18n="([^"]+)")?[^>]*>/g)].map((m) => [m[1], m[3]]);
	check(`M3 ${ch.choice}: the family placeholder first, selected`, opts[0] && opts[0][0] === "" && opts[0][1] === `skill_choice_${fam}-u` && new RegExp(`<option value="" data-i18n="skill_choice_${fam}-u" selected>`).test(sel));
	const want = labelOrder(ch.skills);
	check(`M4 ${ch.choice}: the set's skills in label order`, JSON.stringify(opts.slice(1).map((o) => o[0])) === JSON.stringify(want) && opts.slice(1).every((o) => o[1] === `${o[0]}-u`), opts.slice(1).map((o) => o[0]).join(","));
	const after = row.slice(row.indexOf("</select>"));
	ch.skills.forEach((k) => {
		check(`M5 ${ch.choice}: ${k} keeps its tick and lock as hidden fields after the select`, after.includes(`<input type="hidden" name="attr_${ch.skillBox(k)}" value="0"/>`) && after.includes(`<input type="hidden" name="attr_${ch.skillLock(k)}" value="0"/>`));
		check(`M6 ${ch.choice}: ${k} has no visible checkbox in its block`, !block.includes(`<input type="checkbox" name="attr_${ch.skillBox(k)}"`));
	});
}

/* C */
{
	const cssPath = nodePath.join(nodePath.dirname(htmlPath), "ghost_of_arcadia.css");
	const css = fs.readFileSync(cssPath, "utf8").replace(/\r/g, "").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ");
	const rule = (sel) => { const m = css.match(new RegExp(`(?:^|\\})\\s*${sel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\{([^}]*)\\}`)); return m ? m[1] : ""; };
	const P = ".ui-dialog .tab-content .charsheet ";
	const se = rule(`${P}.sheet-skill-choice-select`);
	const pick = rule(`${P}.sheet-skill-pick select, ${P}.sheet-skill-choice-select`);
	check("C1 the select shares the skill pick's fixed width rule", /width: 220px;/.test(pick) && /margin: 0;/.test(pick), pick || "no shared rule");
	check("C2 the select never stretches and shrinks only to the column", /flex: 0 1 auto;/.test(se) && /min-width: 0;/.test(se) && !/width: auto|flex: 1/.test(se), se);
	check("C3 the row starts its items at the left", /justify-content: flex-start;/.test(rule(`${P}.sheet-skill-choice`)));
	const lk = rule(`${P}input[type="hidden"][name$="_choice_mdr_checkbox_lock"][value="1"] + input[type="checkbox"] + .sheet-skill-choice-select, ${P}.sheet-bg-skill-row input[type="hidden"][name^="attr_bg_"][name$="_choice_lock"][value="1"] ~ .sheet-skill-choice-select`);
	check("C4 a locked row dims and freezes its select on both tabs", /pointer-events: none;/.test(lk) && /opacity: 0.5;/.test(lk), lk || "no lock rule");
	check("C5 no rule styles a choice row label any more", !/\.sheet-skill-choice > (label|\.sheet-bg-skill-label)/.test(css));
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

/* W6: backgrounds */
{
	const fr = W.backgroundSkillChoices("fringer")[0], no = W.backgroundSkillChoices("nomad")[0];
	check("W6a the Fringer and Nomad Survival rows were found", !!fr && !!no && fr.choice === "bg_fringer_survival_choice" && no.choice === "bg_nomad_survival_choice");
	if (fr && no) {
		W.registerChangeLogWatchers();
		const player = (k, v) => { S[k] = v; dispatch(k, v, "player"); drain(); };
		const logged = () => Object.keys(S).filter((k) => /^repeating_changelog_.+_log_subject$/.test(k)).map((k) => [S[k], S[k.replace(/_log_subject$/, "_log_by")]]);
		S = { background_choice: "fringer", background_locked_choice: "fringer" };
		player(fr.box, "1"); player(fr.choice, "survival_wilderness");
		check("W6b choosing Wilderness ticks bg_survival_wilderness", S.bg_survival_wilderness_mdr_checkbox === "1");
		check("W6c the Nomad row, which lists the same skill, follows it", S[no.box] === "1" && S[no.choice] === "survival_wilderness");
		const rows = logged().filter(([subj]) => /Wilderness/.test(subj));
		check("W6d the tick is logged once, By Player", rows.length === 1 && rows[0][1] === TR["changelog_by_player-u"], JSON.stringify(logged()));
		W.registerBackgroundSkillLimiterV2();
		const others = ["athletics", "coordination", "insight", "navigate", "perception"];
		S = { background_choice: "fringer" }; others.forEach((k) => (S[`bg_${k}_mdr_checkbox`] = "1"));
		dispatch("background_choice", "fringer"); drain();
		check("W6e with five other skills ticked the Background limiter locks the row's box", S[fr.lock] === "1", String(S[fr.lock]));
		S[fr.box] = "1"; player(fr.choice, "survival_urban");
		check("W6f a locked row ticks nothing", S.bg_survival_urban_mdr_checkbox !== "1");
		S = { background_choice: "fringer" }; others.slice(0, 4).forEach((k) => (S[`bg_${k}_mdr_checkbox`] = "1"));
		dispatch("background_choice", "fringer"); drain();
		check("W6g with four ticked the row's box is unlocked", S[fr.lock] === "0", String(S[fr.lock]));
	}
}

console.log = quiet.log; console.warn = quiet.warn;
if (fails.length) {
	console.log(`FAIL test_skill_choices: ${fails.length} problem(s)`);
	fails.slice(0, 40).forEach((f) => console.log("  " + f));
	process.exit(1);
}
console.log(`PASS test_skill_choices: ${choices.length} career and background sets shown as one choice row each, kept in step with their per-skill ticks both ways, migrated on open, locked only when every member is, and logged as the player's on the Background tab`);
