#!/usr/bin/env node
/*
 * Ghost of Arcadia — a refused later career pick says why (Kameron, 2026-12-27, Todo 154).
 *
 * When the XP cannot pay a later career's buy-in, the buy-in watcher puts the row back (Todo 98). The player is now told:
 *   R  executing the worker: with 0 XP Pool Remaining a player's Bladeweaver pick is put back, secondary_career_refused records
 *      it, the line under the later career list (career_refused_show, career_refused_note) names the career, its cost and the XP
 *      remaining, and the Change Log holds exactly one Refused row (no pick row, no undo row); the Trained Skills strips' Warnings
 *      row, which Specialist career blocks do not have, is left alone
 *   C  it clears: once XP Pool Remaining could pay for it (recalcXpPool), and at the next pick that is not refused
 *   A  a pick the XP can pay for stays, logs one Added row and writes no refusal
 *   S  source: the refusal writes its attrs in the same setAttrs as the undo, which the selection watcher reads; one builder
 *      (careerRefusalAttrs) serves every writer; the line sits after the later career fieldset, outside every career block
 *
 * Usage: node test_career_refusal.js ghost_of_arcadia.html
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
const H = {}; let S = {}; const q = []; let rowSeq = 0;
const rows = { repeating_secondarycareer: ["-s1", "-s2"] };
const dispatch = (k, v) => {
	const m = k.match(/^(repeating_[a-z0-9]+)_([^_]+)_(.+)$/);
	const evs = m ? [`change:${m[1]}:${m[3]}`, `change:${m[1]}`] : [`change:${k}`];
	evs.forEach((e) => (H[e] || []).forEach((h) => h({ sourceAttribute: k, newValue: v, sourceType: "player", triggerName: e })));
};
Object.assign(globalThis, {
	on: (e, f) => String(e).split(/\s+/).filter(Boolean).forEach((x) => (H[x] = H[x] || []).push(f)),
	getAttrs: (k, c) => q.push(() => c(Object.fromEntries(k.map((x) => [x, S[x] !== undefined ? S[x] : ""])))),
	setAttrs: (o, a, b) => {
		const done = typeof a === "function" ? a : b;
		const silent = a && typeof a === "object" && a.silent;
		q.push(() => {
			const changed = Object.keys(o).filter((k) => String(S[k] === undefined ? "" : S[k]) !== String(o[k]));
			Object.assign(S, o);
			if (!silent) changed.forEach((k) => dispatch(k, o[k]));
			if (done) done();
		});
	},
	getActiveCharacterId: () => "-c1", getSectionIDs: (s, c) => q.push(() => c((rows[s] || []).slice())), getSectionIDsOrdered: (s, c) => q.push(() => c((rows[s] || []).slice())),
	removeRepeatingRow() {}, generateRowID: () => `-r${++rowSeq}`,
	getTranslationByKey: (k) => TR[k] || false, getTranslationLanguage: () => "en", setTranslation() {},
	startRoll() {}, finishRoll() {},
});
const W = new Function(js + "\n;return { careerDataMap, CHANGELOG_MAX_ROWS };")();
const drain = () => { let n = 0; while (q.length && n < 400000) { q.shift()(); n++; } if (q.length) fails.push(`the callback queue did not drain (${q.length} left)`); };
const tr = (k) => TR[k];
const ROW = "repeating_secondarycareer_-s1_secondary_career";
const ROW2 = "repeating_secondarycareer_-s2_secondary_career";
const logRows = () => Object.keys(S).filter((k) => /^repeating_changelog_.+_log_change$/.test(k)).map((k) => {
	const p = k.replace(/log_change$/, "");
	return { change: S[k], subject: S[p + "log_subject"], detail: S[p + "log_detail"] };
});
const clearLog = () => Object.keys(S).filter((k) => k.startsWith("repeating_changelog_")).forEach((k) => delete S[k]);
const pick = (row, next) => {
	const prev = S[row] || "";
	S[row] = next;
	["change:repeating_secondarycareer:secondary_career", "change:repeating_secondarycareer"].forEach((e) =>
		(H[e] || []).forEach((h) => h({ sourceAttribute: row, newValue: next, previousValue: prev, sourceType: "player", triggerName: e })));
	drain();
};
const seed = (extra) => {
	Object.keys(S).forEach((k) => delete S[k]);
	Object.assign(S, { primary_career: "shadowblade", xp_remaining: "0", xp_spent_career_specialist: "0", [ROW]: "", [ROW2]: "", changelog_enabled: "1" }, extra || {});
};
const label = tr("career_hexbreaker-u");
const warnText = tr("career_refused_warning-u").replace(/%career%/g, label).replace(/%cost%/g, "20").replace(/%available%/g, "0");

/* R: refused at 0 XP */
seed();
pick(ROW, "hexbreaker");
check("R1 the row is put back", S[ROW] === "", JSON.stringify(S[ROW]));
let rec = {};
try { rec = JSON.parse(S.secondary_career_refused || "{}"); } catch (e) { rec = {}; }
check("R2 secondary_career_refused records the row, career, cost and XP", rec.row === ROW && rec.career === "hexbreaker" && rec.cost === 20 && rec.available === 0, S.secondary_career_refused);
check("R3 the line under the list shows the refusal", S.career_refused_show === "1" && S.career_refused_note === warnText, JSON.stringify([S.career_refused_show, S.career_refused_note]));
let lr = logRows();
check("R4 one Change Log row, Refused, naming the career and the XP", lr.length === 1 && lr[0].change === tr("changelog_change_refused-u") && lr[0].subject === label
	&& lr[0].detail === tr("changelog_career_refused-u").replace(/%cost%/g, "20").replace(/%available%/g, "0"), JSON.stringify(lr));
check("R5 the Warnings text names the career, cost and XP", /Bladeweaver/.test(warnText) && /20 XP/.test(warnText), warnText);

/* C1: the XP rises enough */
S.xpledger_gained_xp = "25";
(H["change:xpledger_gained_xp"] || []).forEach((h) => h({ sourceAttribute: "xpledger_gained_xp", newValue: "25", previousValue: "", sourceType: "player" }));
drain();
check("C1 the refusal clears once XP Pool Remaining could pay for it", !S.secondary_career_refused && S.career_refused_show === "0" && S.career_refused_note === "", JSON.stringify([S.xp_remaining, S.secondary_career_refused, S.career_refused_show]));

/* C2: a later pick that is not refused clears it */
seed();
pick(ROW, "hexbreaker");
check("C2a refused first", !!S.secondary_career_refused, S.secondary_career_refused);
S.xp_remaining = "100";
clearLog();
pick(ROW, "hexbreaker");
check("C2 the next pick that stays clears the refusal and its line", S[ROW] === "hexbreaker" && !S.secondary_career_refused && S.career_refused_show === "0" && S.career_refused_note === "",
	JSON.stringify([S[ROW], S.secondary_career_refused, S.career_refused_show]));
lr = logRows();
check("C3 it logs one Added row", lr.length === 1 && lr[0].change === tr("changelog_change_added-u"), JSON.stringify(lr));

/* A: a pick the XP pays for */
seed({ xp_remaining: "100" });
pick(ROW, "hexbreaker");
lr = logRows();
check("A1 a paid pick stays, logs one Added row and records no refusal", S[ROW] === "hexbreaker" && !S.secondary_career_refused && lr.length === 1 && lr[0].change === tr("changelog_change_added-u"), JSON.stringify([S[ROW], S.secondary_career_refused, lr]));

/* R6: the strips' Warnings row is not used, on either kind of character */
["0", "1"].forEach((stamp) => {
	seed({ career_bundle_rules: stamp });
	pick(ROW, "hexbreaker");
	check(`R6 career_bundle_rules ${stamp}: the refusal is not in the Trained Skills Warnings row`, !(S.trained_skills_warnings_summary || "").includes(label) && S.career_refused_show === "1",
		JSON.stringify([S.trained_skills_warnings_summary, S.career_refused_show]));
});

/* S: source */
const code = js.replace(/\/\*[\s\S]*?\*\//g, "");
check("S1 the undo and the refusal are one setAttrs", /setAttrs\(Object\.assign\(\{ \[src\]: prev \}, careerRefusalAttrs\(\{/.test(code));
check("S2 every clearing writer uses careerRefusalAttrs", (code.match(/setAttrs\(careerRefusalAttrs\(null\)\)/g) || []).length === 2 && !/secondary_career_refused: ""/.test(code));
const markup = html.slice(0, html.indexOf('<script type="text/worker">')).replace(/<!--[\s\S]*?-->/g, "");
const fsEnd = markup.indexOf("</fieldset>", markup.indexOf('<fieldset class="repeating_secondarycareer">'));
const line = markup.indexOf('name="attr_career_refused_note"');
check("S3 the line sits right after the later career fieldset, once", line > fsEnd && line - fsEnd < 900 && markup.indexOf('name="attr_career_refused_note"', line + 1) < 0, String(line - fsEnd));

if (fails.length) { quiet.log(`FAIL — ${fails.length} problem(s):`); fails.forEach((f) => quiet.log("   " + f)); process.exit(1); }
quiet.log("PASS — a refused later career pick is put back, said in a line under the later career list and logged once as Refused; it clears when the XP could pay or the next pick stays");
