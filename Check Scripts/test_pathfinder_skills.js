#!/usr/bin/env node
/*
 * Ghost of Arcadia — Pathfinder's secondary skills are Volume I Revision 1.2's (Todo 61, ruled by the author 2026-12-26, Q39).
 *
 * Pathfinder takes Firearms (Rifle) in place of Listen. Hollow Watch keeps naming Listen: a talent may benefit a skill its
 * career does not grant. A Listen tick saved on Pathfinder is cleared on open by reconcileRetiredCareerSkills, as Combat
 * Medic's Anthropology and Archaeology are (Todo 65).
 *   D  careerDataMap: Pathfinder's secondary list is Athletics, Firearms (Rifle), First Aid, Natural World, Stealth, Veil
 *      Lore; Listen is in no list of it and in RETIRED_CAREER_SKILLS; Soulmender still lists Occult Lore and Spirit Lore;
 *      Hollow Watch's rules text still names Listen; the stamp is characters_and_city-u 3.261226
 *   H  the Pathfinder block's markup has a Firearms (Rifle) row and no Listen row
 *   M  executing the worker on open: a Pathfinder Listen tick is cleared with its lock, the Listen T box drops, one By
 *      Sheet Career row says why, a Firearms (Rifle) tick is untouched, and a second open logs nothing
 *
 * Usage: node test_pathfinder_skills.js ghost_of_arcadia.html
 */
const fs = require("fs"), nodePath = require("path");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const html = fs.readFileSync(htmlPath, "utf8").replace(/\r/g, "");
const TR = JSON.parse(fs.readFileSync(nodePath.join(nodePath.dirname(htmlPath), "translation.json"), "utf8"));
const js = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const markup = html.slice(0, html.indexOf('<script type="text/worker">')).replace(/<!--[\s\S]*?-->/g, "");
const fails = [];
const check = (n, ok, d) => { if (!ok) fails.push(`${n}${d ? ` — ${d}` : ""}`); };
const quiet = { log: console.log, warn: console.warn };
console.log = () => {}; console.warn = () => {};
const H = {}; let S = {}; const q = []; let rowSeq = 0;
const rows = {};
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
	getSectionIDs: (s, c) => q.push(() => c((rows[s] || []).slice())), getSectionIDsOrdered: (s, c) => q.push(() => c((rows[s] || []).slice())),
	removeRepeatingRow() {}, generateRowID: () => `-r${++rowSeq}`,
	getTranslationByKey: (k) => TR[k] || false, getTranslationLanguage: () => "en", setTranslation() {},
	startRoll() {}, finishRoll() {},
});
const W = new Function(js + "\n;return { skillDataMap, careerDataMap };")();
const drain = () => { let n = 0; while (q.length && n < 400000) { q.shift()(); n++; } if (q.length) fails.push(`the callback queue did not drain (${q.length} left)`); };
const tick = () => new Promise((r) => setTimeout(r, 20));

(async () => {
	const pf = W.careerDataMap.pathfinder || {};
	const sec = Object.keys(pf.secondary_skills || {});
	/* D */
	check("D1 Pathfinder's secondary list is Revision 1.2's", sec.slice().sort().join() === ["athletics", "firearms_rifle", "first_aid", "natural_world", "stealth", "veil_lore"].join(), sec.join());
	check("D2 Listen is on no Pathfinder list", !(pf.primary_skills || {}).listen && !(pf.secondary_skills || {}).listen);
	check("D3 Listen is retired from Pathfinder", /RETIRED_CAREER_SKILLS = \{[^}]*pathfinder: \[ "listen" \]/.test(js));
	const sm = W.careerDataMap.soulmender || {};
	check("D4 Soulmender keeps Occult Lore and Spirit Lore", !!(sm.secondary_skills || {}).occult_lore && !!(sm.secondary_skills || {}).spirit_lore);
	const hw = Object.entries(pf.talents || {}).find(([k]) => k === "hollow_watch");
	check("D5 Hollow Watch still names Listen", !!hw && /Listen/.test(TR[hw[1].rule_text_key] || ""), hw && TR[hw[1].rule_text_key]);
	check("D6 Pathfinder is stamped from Revision 1.2", pf.source?.doc === "characters_and_city-u" && pf.source?.version === "3.261226", JSON.stringify(pf.source));
	/* H */
	check("H1 the Pathfinder block has a Firearms (Rifle) row", markup.includes('name="attr_cs_pathfinder_firearms_rifle_mdr_checkbox"'));
	check("H2 the Pathfinder block has no Listen row", !markup.includes("attr_cs_pathfinder_listen_mdr_checkbox"));

	/* M */
	Object.assign(S, {
		showracials: "human", primary_career: "pathfinder", pathfinder_ready: "1", char_creation_lock: "0", awakened: "0", edu: "60",
		cs_pathfinder_listen_mdr_checkbox: "1", cs_pathfinder_listen_mdr_checkbox_lock: "1", listen_mdr_checkbox: "1",
		cs_pathfinder_firearms_rifle_mdr_checkbox: "1", firearms_rifle_mdr_checkbox: "1",
	});
	(H["sheet:opened"] || []).forEach((h) => h({}));
	drain(); await tick(); drain();
	const logRows = () => Object.keys(S).filter((k) => /^repeating_changelog_.+_log_detail$/.test(k)).map((k) => S[k]);
	const retired = logRows().filter((d) => d.includes(TR["changelog_detail_career_skill_retired-u"]));
	check("M1 the Listen tick is cleared with its lock", S.cs_pathfinder_listen_mdr_checkbox === "0" && S.cs_pathfinder_listen_mdr_checkbox_lock === "0");
	check("M2 Listen's T box drops", S.listen_mdr_checkbox === "0", `T box ${S.listen_mdr_checkbox}`);
	check("M3 one Change Log row says why", retired.length === 1 && retired[0].startsWith("Listen - "), JSON.stringify(retired));
	check("M4 the Firearms (Rifle) tick stays", S.cs_pathfinder_firearms_rifle_mdr_checkbox === "1" && S.firearms_rifle_mdr_checkbox === "1");
	const n = logRows().length;
	(H["sheet:opened"] || []).forEach((h) => h({}));
	drain(); await tick(); drain();
	check("M5 a second open logs nothing new", logRows().length === n, `${n} -> ${logRows().length}`);

	console.log = quiet.log; console.warn = quiet.warn;
	if (fails.length) {
		console.log(`FAIL test_pathfinder_skills: ${fails.length} problem(s)`);
		fails.forEach((f) => console.log("  " + f));
		process.exit(1);
	}
	console.log("PASS test_pathfinder_skills: Pathfinder lists Firearms (Rifle) for Listen, and a stored Listen tick is cleared and logged on open");
})();
