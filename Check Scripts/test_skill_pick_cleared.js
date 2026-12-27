#!/usr/bin/env node
/*
 * Ghost of Arcadia — a Broad Aptitude pick is cleared when another source trains its Skill before creation is locked (Kameron, 2026-12-27, Todo 155).
 *
 * Volume I Revision 1.2: Broad Aptitude is chosen after Background, Career and Mundane training, and must be a Skill not already trained. A pick
 * of a trained Skill is refused when made (test_ancestry_mechanics.js H9). Made first, it is cleared when the Skill is trained afterwards:
 *   C  executing mirrorSkills: a Background tick, and a Career tick, of the picked Skill empty the pick and its selects, keep the T box, set
 *      skill_pick_cleared_note and its flag, and log one Change Log row
 *   W  recalcCareerBundles puts the note first in the Trained Skills Warnings row, on stamped and unstamped characters
 *   R  picking again (syncSkillPicks) clears the note; after creation is locked, or on another ancestry, nothing is cleared
 *   S  markup, CSS, keys and data: the line under the later career list, hidden until its flag is "1"; only Broad Aptitude carries clear_when_trained
 *
 * Usage: node test_skill_pick_cleared.js ghost_of_arcadia.html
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
const rows = { repeating_secondarycareer: [], repeating_ledger: [] };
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
const W = new Function(js + "\n;return { ancestryDataMap, backgroundDataMap, careerDataMap, mirrorSkills, syncSkillPicks, recalcCareerBundles };")();
const drain = () => { let n = 0; while ((q.length || timers.length) && n < 400000) { while (q.length && n < 400000) { q.shift()(); n++; } if (timers.length) { const t = timers.shift(); ctx = false; try { t(); } finally { ctx = true; } n++; } } };
const BA = "human_broad_aptitude_pick1";
/* a Skill a Background trains and the Social category offers, and a Career that trains it */
const bgSkill = Object.values(W.backgroundDataMap).flatMap((b) => Object.keys(b.trained_skills || {})).find((k) => ["charm", "persuade", "intimidate", "fast_talk"].includes(k));
const career = Object.keys(W.careerDataMap).find((c) => Object.keys({ ...W.careerDataMap[c].primary_skills, ...W.careerDataMap[c].secondary_skills }).includes(bgSkill));
const seed = (extra) => {
	Object.keys(S).forEach((k) => delete S[k]);
	Object.assign(S, { showracials: "human", char_creation_lock: "0", [BA]: bgSkill, [`${BA}_cat`]: "social", [`${BA}_social`]: bgSkill, [`${bgSkill}_mdr_checkbox`]: "1", changelog_enabled: "1" }, extra || {});
};
const logRows = () => Object.keys(S).filter((k) => /^repeating_changelog_.+_log_detail$/.test(k)).map((k) => S[k]);
const label = TR[(W.ancestryDataMap.human.traits.broad_aptitude || {}).name_key];
check("F0 fixture: a Social Skill a Background and a Career train", !!bgSkill && !!career, `${bgSkill} ${career}`);

/* C */
seed({ [`bg_${bgSkill}_mdr_checkbox`]: "1" });
W.mirrorSkills([bgSkill]); drain();
check("C1 a Background tick of the picked Skill clears the pick and its selects", !S[BA] && !S[`${BA}_cat`] && !S[`${BA}_social`], JSON.stringify([S[BA], S[`${BA}_cat`], S[`${BA}_social`]]));
check("C2 the T box stays, trained by the Background", S[`${bgSkill}_mdr_checkbox`] === "1");
check("C3 the note names the trait and the Skill, and shows", S.skill_pick_cleared_show === "1" && (S.skill_pick_cleared_note || "").startsWith(`${label}:`) && S.skill_pick_cleared_note.includes(TR[`${bgSkill}-u`] || bgSkill), JSON.stringify(S.skill_pick_cleared_note));
check("C4 one Change Log row says it was cleared", logRows().length === 1 && logRows()[0].includes(TR["changelog_skill_pick_trained_elsewhere-u"]), JSON.stringify(logRows()));
seed({ [`cs_${career}_${bgSkill}_mdr_checkbox`]: "1" });
W.mirrorSkills([bgSkill]); drain();
check("C5 a Career tick clears it too", !S[BA] && S.skill_pick_cleared_show === "1", JSON.stringify([S[BA], S.skill_pick_cleared_show]));
seed();
W.mirrorSkills([bgSkill]); drain();
check("C6 with no other source the pick stays", S[BA] === bgSkill && !S.skill_pick_cleared_note, JSON.stringify([S[BA], S.skill_pick_cleared_note]));

/* W */
["0", "1"].forEach((stamp) => {
	seed({ [`bg_${bgSkill}_mdr_checkbox`]: "1", career_bundle_rules: stamp });
	W.mirrorSkills([bgSkill]); drain(); W.recalcCareerBundles(); drain();
	check(`W1 career_bundle_rules ${stamp}: the note is the Warnings row's first line`, S.trained_skills_warnings_show === "1" && (S.trained_skills_warnings_summary || "").split("\n")[0] === S.skill_pick_cleared_note, JSON.stringify([S.trained_skills_warnings_show, S.trained_skills_warnings_summary]));
});

/* R */
seed({ [`bg_${bgSkill}_mdr_checkbox`]: "1" });
W.mirrorSkills([bgSkill]); drain();
const other = ["charm", "persuade", "intimidate", "fast_talk"].find((k) => k !== bgSkill);
Object.assign(S, { [`${BA}_cat`]: "social", [`${BA}_social`]: other });
W.syncSkillPicks(); drain();
check("R1 picking again clears the note", S[BA] === other && !S.skill_pick_cleared_note && S.skill_pick_cleared_show === "0", JSON.stringify([S[BA], S.skill_pick_cleared_note, S.skill_pick_cleared_show]));
seed({ [`bg_${bgSkill}_mdr_checkbox`]: "1", char_creation_lock: "1" });
W.mirrorSkills([bgSkill]); drain();
check("R2 after creation is locked nothing is cleared", S[BA] === bgSkill && !S.skill_pick_cleared_note);
seed({ [`bg_${bgSkill}_mdr_checkbox`]: "1", showracials: "alteri" });
W.mirrorSkills([bgSkill]); drain();
check("R3 on another ancestry nothing is cleared here", !S.skill_pick_cleared_note);

/* S */
const markup = html.slice(0, html.indexOf('<script type="text/worker">')).replace(/<!--[\s\S]*?-->/g, "");
const css = fs.readFileSync(nodePath.join(nodePath.dirname(htmlPath), "ghost_of_arcadia.css"), "utf8").replace(/\r/g, "");
check("S1 the line follows the Locked line under the later career list, once", markup.indexOf('name="attr_skill_pick_cleared_note"') > markup.indexOf('name="attr_career_unmet_note"') && markup.split('name="attr_skill_pick_cleared_note"').length === 2);
check("S2 hidden until its flag is 1", /input\.sheet-skill-pick-cleared-show:not\(\[value="1"\]\) \+ \.sheet-skill-pick-cleared-strip,/.test(css));
check("S3 the keys exist", !!TR["skill_pick_cleared_trained-u"] && !!TR["changelog_skill_pick_trained_elsewhere-u"]);
const flagged = Object.entries(W.ancestryDataMap).flatMap(([r, d]) => [...Object.entries(d.traits || {}), ...Object.entries(d.talents || {})].filter(([, t]) => t.skill_picks && t.skill_picks.clear_when_trained).map(([k]) => `${r}.${k}`));
check("S4 only Broad Aptitude carries clear_when_trained", JSON.stringify(flagged) === JSON.stringify(["human.broad_aptitude"]), JSON.stringify(flagged));

if (fails.length) { quiet.log(`FAIL — ${fails.length} problem(s):`); fails.forEach((f) => quiet.log("   " + f)); process.exit(1); }
quiet.log("PASS — a Broad Aptitude pick another source trains before the lock is cleared, logged and said in the Warnings row and under the career list");
