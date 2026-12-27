#!/usr/bin/env node
/*
 * Ghost of Arcadia — Anthropology and Archaeology are Knowledge skills (Todo 65, ruled by Kameron 2026-12-23).
 *
 * Volume I lists Anthropology and Archaeology as their own skills, outside Science (Specify). Kameron ruled them into
 * the Knowledge group with plain labels, and off Combat Medic, whose list says "Science (Specify)". Stored values
 * follow: a skill pick saved under Science moves to Knowledge, and a Combat Medic tick on either is cleared and logged.
 *   D  skillDataMap: both in the Knowledge group and block, stamped from Volume I; translations read the plain names;
 *      no "Science (Anthropology)" or "Science (Archaeology)" text is left in the sheet
 *   R  the Skills tab's Knowledge/Science section is sorted by label: Anthropology, Arcana, Archaeology, Architecture,
 *      and Occult Lore, Science (Alchemy), Science (Biology)
 *   P  no Science pick list offers them; every Knowledge pick list does, except Kitsu Hands of Experience (Tradecraft
 *      only) and Draevi Knowledge Made Practice, which leaves out the Marks of the Road skills (Anthropology)
 *   C  Combat Medic lists neither, in its skills, its Science set or its markup; Academic keeps both, outside its Science set
 *   M  executing the worker on open: a Combat Medic tick on Anthropology is cleared with its lock, its T box drops, and
 *      one By Sheet Career row says why; an ancestry pick, the Mundane bonus and a Lifestyle training row saved under
 *      Science move to Knowledge with the same Skill; a second open changes and logs nothing
 *
 * Usage: node test_skill_group_move.js ghost_of_arcadia.html
 */
const fs = require("fs"), nodePath = require("path");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const html = fs.readFileSync(htmlPath, "utf8").replace(/\r/g, "");
const TR = JSON.parse(fs.readFileSync(nodePath.join(nodePath.dirname(htmlPath), "translation.json"), "utf8"));
const js = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const markup = html.slice(0, html.indexOf('<script type="text/worker">')).replace(/<!--[\s\S]*?-->/g, "");
const fails = [];
const check = (n, ok, d) => { if (!ok) fails.push(`${n}${d ? ` — ${d}` : ""}`); };
const MOVED = ["anthropology", "archaeology"];

const quiet = { log: console.log, warn: console.warn };
console.log = () => {}; console.warn = () => {};
const H = {}; let S = {}; const q = []; let rowSeq = 0;
const rows = { repeating_lifestylefeatures: ["-lf1"] };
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
const W = new Function(js + "\n;return { skillDataMap, backgroundDataMap, careerDataMap };")();
const drain = () => { let n = 0; while (q.length && n < 400000) { q.shift()(); n++; } if (q.length) fails.push(`the callback queue did not drain (${q.length} left)`); };
const tick = () => new Promise((r) => setTimeout(r, 20));

(async () => {
	/* D */
	MOVED.forEach((k) => {
		const d = W.skillDataMap[k] || {};
		check(`D1 ${k} is in the Knowledge group`, d.group === "knowledge", `group ${d.group}`);
		check(`D2 ${k} is stamped from Volume I`, d.source && d.source.doc === "characters_and_city-u");
	});
	const block = (js.match(/\/\* Knowledge \*\/([\s\S]*?)\/\* Social \*\//) || [])[1] || "";
	check("D3 both entries sit in the Knowledge block", MOVED.every((k) => new RegExp(`\\t${k}: \\{`).test(block)));
	check("D4 labels read the plain names", TR["anthropology-u"] === "Anthropology" && TR["archaeology-u"] === "Archaeology");
	check("D5 roll labels read the plain names", TR["anthropology-r-txt"] === "Anthropology Roll" && TR["archaeology-r-txt"] === "Archaeology Roll");
	check("D6 no Science (Anthropology) or Science (Archaeology) text is left", !/Science \((Anthropology|Archaeology)\)/.test(html + JSON.stringify(TR)));

	/* R */
	const labels = [...markup.matchAll(/class="skill-label" data-i18n="([a-z0-9_]+)-u"/g)].map((m) => m[1]);
	const at = labels.indexOf("anthropology");
	check("R1 the section opens Anthropology, Arcana, Archaeology, Architecture", JSON.stringify(labels.slice(at, at + 4)) === JSON.stringify(["anthropology", "arcana", "archaeology", "architecture"]), labels.slice(at, at + 4).join(", "));
	const oc = labels.indexOf("occult_lore");
	check("R2 Occult Lore is followed by Science (Alchemy) and Science (Biology)", labels[oc + 1] === "alchemy" && labels[oc + 2] === "biology", labels.slice(oc, oc + 3).join(", "));

	/* P */
	const lists = (cat) => [...markup.matchAll(new RegExp(`<select name="(attr_[a-z0-9_]+)" class="sheet-pick-skill sheet-pick-${cat}">([\\s\\S]*?)</select>`, "g"))];
	lists("science").forEach((m) => check(`P1 ${m[1]} no longer offers them`, !/value="(anthropology|archaeology)"/.test(m[2])));
	lists("knowledge").forEach((m) => {
		const want = /kitsu_hands_of_experience/.test(m[1]) ? [] : /draevi_knowledge_made_practice/.test(m[1]) ? ["archaeology"] : MOVED;
		const has = MOVED.filter((k) => new RegExp(`value="${k}"`).test(m[2]));
		check(`P2 ${m[1]} offers ${want.join(" and ") || "neither"}`, JSON.stringify(has) === JSON.stringify(want), has.join(", "));
	});

	/* C */
	const medic = W.careerDataMap.combat_medic || {};
	check("C1 Combat Medic lists neither", MOVED.every((k) => !(medic.secondary_skills || {})[k] && !(medic.primary_skills || {})[k]));
	check("C2 Combat Medic's Science set holds neither", (medic.exclusive_skill_sets || []).every((s) => MOVED.every((k) => !s.includes(k))));
	check("C3 the Combat Medic block has no row for either", MOVED.every((k) => !markup.includes(`attr_cs_combat_medic_${k}_mdr_checkbox`)));
	const acad = W.backgroundDataMap.academic || {};
	check("C4 Academic keeps both, outside its Science set", MOVED.every((k) => (acad.trained_skills || {})[k]) && (acad.exclusive_skill_sets || []).every((s) => MOVED.every((k) => !s.includes(k))));

	/* M */
	Object.assign(S, {
		/* creation locked: the Broad Aptitude and Mundane picks name the same Skill, which before the lock clears the Broad Aptitude pick (Todo 155) */
		showracials: "human", primary_career: "combat_medic", combat_medic_ready: "1", char_creation_lock: "1", awakened: "0", edu: "60",
		cs_combat_medic_anthropology_mdr_checkbox: "1", cs_combat_medic_anthropology_mdr_checkbox_lock: "1", anthropology_mdr_checkbox: "1",
		human_broad_aptitude_pick1_cat: "science", human_broad_aptitude_pick1_science: "archaeology", human_broad_aptitude_pick1: "archaeology",
		mundane_bonus_cat: "science", mundane_bonus_science: "archaeology", mundane_bonus_skill: "archaeology",
		"repeating_lifestylefeatures_-lf1_lf_training_skill_group": "science",
		"repeating_lifestylefeatures_-lf1_lf_training_skill_science": "archaeology",
		"repeating_lifestylefeatures_-lf1_lf_training_skill_mdr": "Science (Archaeology)",
	});
	(H["sheet:opened"] || []).forEach((h) => h({}));
	drain(); await tick(); drain();
	const logRows = () => Object.keys(S).filter((k) => /^repeating_changelog_.+_log_detail$/.test(k)).map((k) => S[k]);
	const medicRows = logRows().filter((d) => d.includes(TR["changelog_detail_career_skill_retired-u"]));
	check("M1 the Combat Medic tick is cleared with its lock", S.cs_combat_medic_anthropology_mdr_checkbox === "0" && S.cs_combat_medic_anthropology_mdr_checkbox_lock === "0");
	check("M2 Anthropology's T box drops (the picks train Archaeology, so the tick was its only source)", S.anthropology_mdr_checkbox === "0", `T box ${S.anthropology_mdr_checkbox}`);
	check("M3 one Change Log row says why", medicRows.length === 1 && medicRows[0].startsWith("Anthropology - "), JSON.stringify(medicRows));
	check("M4 the ancestry pick moves to Knowledge", S.human_broad_aptitude_pick1_cat === "knowledge" && S.human_broad_aptitude_pick1_knowledge === "archaeology" && !S.human_broad_aptitude_pick1_science && S.human_broad_aptitude_pick1 === "archaeology",
		`${S.human_broad_aptitude_pick1_cat} / ${S.human_broad_aptitude_pick1_knowledge} / ${S.human_broad_aptitude_pick1}`);
	check("M5 the Mundane bonus moves to Knowledge", S.mundane_bonus_cat === "knowledge" && S.mundane_bonus_knowledge === "archaeology" && !S.mundane_bonus_science && S.mundane_bonus_skill === "archaeology",
		`${S.mundane_bonus_cat} / ${S.mundane_bonus_knowledge} / ${S.mundane_bonus_skill}`);
	const lf = (f) => S[`repeating_lifestylefeatures_-lf1_lf_training_skill_${f}`];
	check("M6 the Lifestyle training row moves to Knowledge and shows the new label", lf("group") === "knowledge" && lf("knowledge") === "archaeology" && !lf("science") && lf("mdr") === "Archaeology",
		`${lf("group")} / ${lf("knowledge")} / ${lf("mdr")}`);
	const before = JSON.stringify(S);
	const rowsBefore = logRows().length;
	(H["sheet:opened"] || []).forEach((h) => h({}));
	drain(); await tick(); drain();
	check("M7 a second open logs nothing new", logRows().length === rowsBefore, `${rowsBefore} -> ${logRows().length}`);
	check("M8 a second open leaves the moved values alone", ["human_broad_aptitude_pick1_cat", "mundane_bonus_cat", "cs_combat_medic_anthropology_mdr_checkbox"].every((k) => JSON.parse(before)[k] === S[k]));

	console.log = quiet.log; console.warn = quiet.warn;
	if (fails.length) {
		console.log(`FAIL test_skill_group_move: ${fails.length} problem(s)`);
		fails.forEach((f) => console.log("  " + f));
		process.exit(1);
	}
	console.log("PASS test_skill_group_move: Anthropology and Archaeology are Knowledge skills, off Combat Medic, and stored picks and ticks follow");
})();
