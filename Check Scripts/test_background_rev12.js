#!/usr/bin/env node
/*
 * Ghost of Arcadia — Backgrounds follow Volume I Revision 1.2 (Todo 145, go-ahead from Kameron 2026-12-29).
 *
 *   E  Enforcer trains Intimidate in place of Investigation: in backgroundDataMap and as a tick on the Enforcer block
 *   K  the three renamed kits are label changes (keys kept): Wayfarer's Kit, Legacy Portfolio, Black-Market Reserve,
 *      with the book's text, and each kit and Contacts column is sorted by the shown name
 *   T  the Feature, kit and Contact text carries the book's Revision 1.2 lines, and no Feature says "session", "GM"
 *      or "+1 bonus die"
 *   S  every background is stamped characters_and_city-u 3.261226
 *   M  executing the worker on open: an Enforcer's Investigation tick is cleared with its lock, its slot is freed (the
 *      other skills unlock), the T box drops, and one By Sheet Background row gives the reason; an Academic's
 *      Investigation tick is kept; a second open changes and logs nothing
 *
 * Usage: node test_background_rev12.js ghost_of_arcadia.html
 */
const fs = require("fs"), nodePath = require("path");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const html = fs.readFileSync(htmlPath, "utf8").replace(/\r/g, "");
const TR = JSON.parse(fs.readFileSync(nodePath.join(nodePath.dirname(htmlPath), "translation.json"), "utf8"));
const js = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const markup = html.slice(0, html.indexOf('<script type="text/worker">')).replace(/<!--[\s\S]*?-->/g, "");
const fails = [];
const check = (n, ok, d) => { if (!ok) fails.push(`${n}${d ? ` — ${d}` : ""}`); };
const block = (bg) => {
	const i = markup.indexOf(`class="sheet-bgblock sheet-bg-${bg} `);
	const j = markup.indexOf('class="sheet-bgblock sheet-bg-', i + 10);
	return i < 0 ? "" : markup.slice(i, j < 0 ? undefined : j);
};

const quiet = { log: console.log, warn: console.warn };
console.log = () => {}; console.warn = () => {};
const H = {}; let S = {}; const q = []; let rowSeq = 0;
const dispatch = (k, v, prev) => {
	const m = k.match(/^(repeating_[a-z0-9]+)_([^_]+)_(.+)$/);
	const evs = m ? [`change:${m[1]}:${m[3]}`, `change:${m[1]}`] : [`change:${k}`];
	evs.forEach((e) => (H[e] || []).forEach((h) => h({ sourceAttribute: k, newValue: v, previousValue: prev, sourceType: "sheetworker", triggerName: e })));
};
Object.assign(globalThis, {
	on: (e, f) => String(e).split(/\s+/).filter(Boolean).forEach((x) => (H[x] = H[x] || []).push(f)),
	getAttrs: (k, c) => q.push(() => c(Object.fromEntries(k.map((x) => [x, S[x] !== undefined ? S[x] : ""])))),
	setAttrs: (o, a, b) => {
		const done = typeof a === "function" ? a : b;
		const silent = a && typeof a === "object" && a.silent;
		q.push(() => {
			const changed = Object.keys(o).filter((k) => String(S[k] === undefined ? "" : S[k]) !== String(o[k]));
			const prev = Object.fromEntries(changed.map((k) => [k, S[k]]));
			Object.assign(S, o);
			if (!silent) changed.forEach((k) => dispatch(k, o[k], prev[k]));
			if (done) done();
		});
	},
	getSectionIDs: (s, c) => q.push(() => c(Object.keys(S).map((k) => (k.match(new RegExp(`^${s}_([^_]+)_`)) || [])[1]).filter((v, i, a) => v && a.indexOf(v) === i))),
	getSectionIDsOrdered: (s, c) => globalThis.getSectionIDs(s, c),
	removeRepeatingRow() {}, generateRowID: () => `-r${++rowSeq}`,
	getTranslationByKey: (k) => TR[k] || false, getTranslationLanguage: () => "en", setTranslation() {},
	startRoll() {}, finishRoll() {},
});
let W;
try { W = new Function(js + "\n;return { backgroundDataMap };")(); }
catch (e) { console.log = quiet.log; console.log("FAIL test_background_rev12: the worker threw at load: " + e.message); process.exit(1); }
const drain = () => { let n = 0; while (q.length && n < 400000) { q.shift()(); n++; } if (q.length) fails.push(`the callback queue did not drain (${q.length} left)`); };
const tick = () => new Promise((r) => setTimeout(r, 20));
const open = async () => { (H["sheet:opened"] || []).forEach((h) => h({})); drain(); await tick(); drain(); };
const logRows = () => Object.keys(S).filter((k) => /^repeating_changelog_.+_log_detail$/.test(k)).map((k) => {
	const id = k.replace(/_log_detail$/, "");
	return { by: S[`${id}_log_by`], area: S[`${id}_log_area`], change: S[`${id}_log_change`], subject: S[`${id}_log_subject`], detail: S[k] };
});

(async () => {
	const BDM = W.backgroundDataMap;

	/* E */
	const enf = BDM.enforcer.trained_skills || {};
	check("E1 Enforcer lists Intimidate", enf.intimidate === "intimidate-u");
	check("E2 Enforcer no longer lists Investigation", !enf.investigation);
	const eb = block("enforcer");
	check("E3 the Enforcer block has an Intimidate tick", eb.includes('name="attr_bg_intimidate_mdr_checkbox"'));
	check("E4 the Enforcer block has no Investigation tick", !eb.includes("attr_bg_investigation"));
	check("E5 Academic still lists Investigation", !!(BDM.academic.trained_skills || {}).investigation);

	/* K */
	const kits = { nomad: ["keepsake_relic", "Wayfarer’s Kit", "portable commlink"], privileged: ["family_relic", "Legacy Portfolio", "authenticated family records"], underworld: ["debt_marker", "Black-Market Reserve", "does not grant a mechanical Debt"] };
	Object.entries(kits).forEach(([bg, [key, name, phrase]]) => {
		check(`K1 ${bg} keeps the kit key ${key}`, !!(BDM[bg].starting_kit || {})[key]);
		check(`K2 ${key}-u reads ${name}`, TR[`${key}-u`] === name, TR[`${key}-u`]);
		check(`K3 ${key}_desc-u has the book's text`, (TR[`${key}_desc-u`] || "").includes(phrase));
	});
	const sortKey = (s) => s.toLowerCase().replace(/[^a-z0-9 ]/g, "");
	Object.keys(BDM).forEach((bg) => {
		[["starting_item", "kit"], ["contact", "Contacts"]].forEach(([attr, what]) => {
			const shown = [...block(bg).matchAll(new RegExp(`name="attr_background_${attr}_choice" value="([a-z_]+)"`, "g"))].map((m) => TR[`${m[1]}-u`] || m[1]);
			const sorted = [...shown].sort((a, b) => sortKey(a).localeCompare(sortKey(b)));
			check(`K4 ${bg}'s ${what} column is sorted by name`, JSON.stringify(shown) === JSON.stringify(sorted), shown.join(", "));
		});
	});

	/* T */
	const lines = {
		corporate_framing_desc: "Remove the qualifying Penalty Die before normal cancellation",
		doctrine_before_fear_desc: "freely embraced belief",
		command_presence_desc: "gain 1 Bonus Die on one Intimidate, Persuade, or Leadership roll",
		edge_sense_desc: "not only the Fringe",
		work_through_it_desc: "combine with Luck expenditure, a Push",
		control_the_narrative_desc: "does not automatically reduce Heat",
		always_an_exit_desc: "This creates an opportunity, not an automatic escape",
		social_gravity_desc: "gain 1 Bonus Die on the first roll",
		keep_moving_desc: "cannot reverse the successful result",
		known_quantity_desc: "does not override established hostility",
		hidden_doctrine_cache_desc: "does not grant Forbidden Lore training",
		mark_of_the_faithful_desc: "requires its equipment profile and applicable Load",
		watcher_or_handler_desc: "according to the tradition",
		hidden_cache_marker_desc: "it does not replenish automatically",
		go_bag_desc: "A pack assembled under pressure",
		evidence_of_before_desc: "Establish its practical value with the Guide",
	};
	Object.entries(lines).forEach(([k, p]) => check(`T1 ${k}-u has the book's "${p}"`, (TR[`${k}-u`] || "").includes(p), TR[`${k}-u`]));
	Object.entries(BDM).forEach(([bg, d]) => {
		const v = TR[d.feature.rule_text_key] || "";
		check(`T2 ${bg}'s Feature says "Once per Session"`, v.startsWith("Once per Session"), v.slice(0, 40));
		check(`T3 ${bg}'s Feature has no "GM" or "+1 bonus die"`, !/\bGM\b|\+1 bonus die/i.test(v));
	});

	/* S */
	Object.entries(BDM).forEach(([bg, d]) => {
		const s = d.source || {};
		check(`S1 ${bg} is stamped from Revision 1.2`, s.doc === "characters_and_city-u" && s.version === "3.261226" && s.date === "2026-12-26" && s.section === "backgrounds-u", JSON.stringify(s));
	});

	/* M: an Enforcer with five ticks, Investigation among them */
	const five = ["first_aid", "insight", "interrogation", "investigation", "law"];
	S = { background_choice: "enforcer", background_locked_choice: "enforcer", enforcer_ready: "1" };
	five.forEach((k) => { S[`bg_${k}_mdr_checkbox`] = "1"; S[`${k}_mdr_checkbox`] = "1"; });
	["intimidate", "leadership", "perception"].forEach((k) => { S[`bg_${k}_lock`] = "1"; });
	await open();
	check("M1 the Enforcer's Investigation tick is cleared with its lock", S.bg_investigation_mdr_checkbox === "0" && S.bg_investigation_lock === "0");
	check("M2 its slot is freed: Intimidate unlocks", S.bg_intimidate_lock === "0", `lock ${S.bg_intimidate_lock}`);
	check("M3 Investigation's T box drops", S.investigation_mdr_checkbox === "0", `T box ${S.investigation_mdr_checkbox}`);
	check("M4 the other four ticks stay", five.filter((k) => k !== "investigation").every((k) => S[`bg_${k}_mdr_checkbox`] === "1"));
	const why = logRows().filter((r) => (r.detail || "").includes(TR["changelog_detail_background_skill_retired-u"]));
	check("M5 one By Sheet Background row gives the reason", why.length === 1 && /^sheet$/i.test(why[0].by) && /^background$/i.test(why[0].area) && /^removed$/i.test(why[0].change), JSON.stringify(logRows()));
	const rowsBefore = logRows().length;
	const before = JSON.stringify(S);
	await open();
	check("M6 a second open logs nothing new", logRows().length === rowsBefore, `${rowsBefore} -> ${logRows().length}`);
	check("M7 a second open leaves the ticks alone", five.every((k) => JSON.parse(before)[`bg_${k}_mdr_checkbox`] === S[`bg_${k}_mdr_checkbox`]));

	/* M: an Academic keeps Investigation */
	S = { background_choice: "academic", background_locked_choice: "academic", academic_ready: "1", bg_investigation_mdr_checkbox: "1", investigation_mdr_checkbox: "1" };
	await open();
	check("M8 an Academic's Investigation tick is kept", S.bg_investigation_mdr_checkbox === "1");
	check("M9 and nothing is logged for it", !logRows().some((r) => (r.detail || "").includes(TR["changelog_detail_background_skill_retired-u"])));

	console.log = quiet.log; console.warn = quiet.warn;
	if (fails.length) {
		console.log(`FAIL test_background_rev12: ${fails.length} problem(s)`);
		fails.forEach((f) => console.log("  " + f));
		process.exit(1);
	}
	console.log("PASS test_background_rev12: Backgrounds follow Volume I Revision 1.2, and an Enforcer's Investigation tick is retired and logged");
})();
