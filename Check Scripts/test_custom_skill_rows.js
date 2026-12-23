#!/usr/bin/env node
/*
 * Ghost of Arcadia — the custom skill rows (repeating_skillsmdr) at the bottom of the Skills tab.
 *
 * They are the Other slots in a repeating section (ruled by Kameron 2026-12-22): the same columns (T, name, Bs read-only,
 * SP typed, Val read-only with the roll over it), Bs 0, Val = SP up to SKILL_MAX, and the SP counts toward Skills Spent.
 * Before then the row had one typed box, skill_mdr, under the Bs heading and no Bs or SP; the calculator copies that value
 * into an empty SP box once, flagged by custom_skills_sp_migrated.
 *
 *   M1  the row's controls match the static Other row (otherskill10) control for control: tag, type, classes, read-only,
 *       and the attr name once the otherskill10 prefix is mapped to the row's names
 *   E1  Val = SP and Bs = 0 for a row with SP
 *   E2  SP above SKILL_MAX is cut to it, and Val with it
 *   E3  the rows' SP is added to total_skill_points_spent
 *   E4  migration: with the flag unset, an old value in skill_mdr moves into an empty SP box, and the flag is set
 *   E5  with the flag set, an empty SP box stays empty and Val is 0
 *   E6  an empty row is left empty
 *   W1  registerSkillHandler watches the rows' SP and row removal
 *
 * Usage: node test_custom_skill_rows.js ghost_of_arcadia.html
 */
const fs = require("fs");
const path = process.argv[2] || "ghost_of_arcadia.html";
const raw = fs.readFileSync(path, "utf8").replace(/\r/g, "");
const fails = [];
const bad = (id, msg) => fails.push(`${id}: ${msg}`);

/* ── M1: markup ── */
const controls = (block) => [...block.matchAll(/<(input|button)\b([^>]*)>/g)].map(([, tag, a]) => {
	const at = (n) => (a.match(new RegExp(`\\b${n}="([^"]*)"`)) || [])[1] || "";
	return { tag, type: at("type"), cls: at("class").split(/\s+/).filter(Boolean).sort().join(" "),
		readonly: /\breadonly\b/.test(a), name: at("name") };
});
const fs1 = raw.match(/<fieldset class="repeating_skillsmdr">([\s\S]*?)<\/fieldset>/);
const other = raw.match(/<div class="sheet-skill-grid">\s*<div><input type="checkbox" name="attr_otherskill10_mdr_checkbox"[\s\S]*?<\/button>\s*<\/div>\s*<\/div>/);
if (!fs1) bad("M1", "no repeating_skillsmdr fieldset");
if (!other) bad("M1", "the static Other row (otherskill10) was not found");
if (fs1 && other) {
	const nameMap = { attr_otherskill10_mdr_checkbox: "attr_checkbox_mdr", attr_otherskill10_mdr_name: "attr_skill_mdr_name",
		attr_otherskill10_base_mdr: "attr_skill_base_mdr", attr_otherskill10_sp_mdr: "attr_skill_sp_mdr", attr_otherskill10_mdr: "attr_skill_mdr",
		roll_otherskill10_mdr_check: "roll_skill_mdr_check" };
	const a = controls(other[0]).map((c) => Object.assign(c, { name: nameMap[c.name] || c.name }));
	const b = controls(fs1[1]);
	if (a.length !== b.length) bad("M1", `the custom row has ${b.length} controls, the Other row ${a.length}`);
	a.forEach((x, i) => {
		const y = b[i];
		if (!y) return;
		["tag", "type", "cls", "readonly", "name"].forEach((k) => {
			/* the T box keeps Roll20's default value ("on") so ticked rows stay ticked; its value attribute is not compared */
			if (x[k] !== y[k]) bad("M1", `control ${i + 1} ${k}: custom row "${y[k]}", Other row "${x[k]}"`);
		});
	});
	if (/sheet-improved-indicator|attr_skill_mdr_label/.test(fs1[1])) bad("M1", "the unused improvement box is still in the row");
}

/* ── E: execute the calculator ── */
const js = raw.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
let STORE = {}, IDS = [], LAST = null, EVENTS = [];
const getAttrs = (k, cb) => { const o = {}; k.forEach((x) => (o[x] = STORE[x] !== undefined ? STORE[x] : "")); cb(o); };
const setAttrs = (o, opt, cb) => { LAST = Object.assign({}, o); const d = typeof opt === "function" ? opt : cb; if (typeof d === "function") d(); };
Object.assign(globalThis, { on: (ev) => EVENTS.push(ev), getAttrs, setAttrs,
	getSectionIDs: (s, cb) => cb(s === "repeating_skillsmdr" ? IDS.slice() : []), getTranslationByKey: (k) => k,
	generateRowID: () => "-r", removeRepeatingRow: () => {}, setSectionOrder: () => {} });
const realLog = console.log;
console.log = () => {};
let mod;
try {
	mod = new Function(js + "\nreturn { calculateAndUpdateSkillValues, registerSkillHandler, SKILL_MAX };")();
} catch (e) { console.log = realLog; console.log("FAIL - the worker threw while loading: " + e.message); process.exit(1); }

const run = (store, ids) => {
	STORE = store; IDS = ids; LAST = null;
	mod.calculateAndUpdateSkillValues("", {}, { silent: true });
	return LAST || {};
};
const P = (id) => `repeating_skillsmdr_${id}_`;
try {
	const base = run({}, []);
	const baseSpent = parseInt(base.total_skill_points_spent, 10) || 0;

	const u = run({ custom_skills_sp_migrated: "1", [P("-a") + "skill_sp_mdr"]: "35", [P("-b") + "skill_sp_mdr"]: "150" }, ["-a", "-b"]);
	if (String(u[P("-a") + "skill_mdr"]) !== "35") bad("E1", `Val is ${u[P("-a") + "skill_mdr"]}, expected 35`);
	if (String(u[P("-a") + "skill_base_mdr"]) !== "0") bad("E1", `Bs is ${u[P("-a") + "skill_base_mdr"]}, expected 0`);
	if (String(u[P("-b") + "skill_mdr"]) !== String(mod.SKILL_MAX) || String(u[P("-b") + "skill_sp_mdr"]) !== String(mod.SKILL_MAX))
		bad("E2", `SP 150 gave SP ${u[P("-b") + "skill_sp_mdr"]} and Val ${u[P("-b") + "skill_mdr"]}, expected ${mod.SKILL_MAX}`);
	if ((parseInt(u.total_skill_points_spent, 10) || 0) !== baseSpent + 35 + mod.SKILL_MAX)
		bad("E3", `Skills Spent is ${u.total_skill_points_spent}, expected ${baseSpent + 35 + mod.SKILL_MAX}`);

	const m = run({ [P("-a") + "skill_mdr"]: "40", [P("-c") + "skill_mdr"]: "" }, ["-a", "-c"]);
	if (String(m[P("-a") + "skill_sp_mdr"]) !== "40" || String(m[P("-a") + "skill_mdr"]) !== "40")
		bad("E4", `old value 40 gave SP ${m[P("-a") + "skill_sp_mdr"]} and Val ${m[P("-a") + "skill_mdr"]}, expected 40 and 40`);
	if (m.custom_skills_sp_migrated !== "1") bad("E4", "the migration flag was not set");
	if ((parseInt(m.total_skill_points_spent, 10) || 0) !== baseSpent + 40) bad("E4", `Skills Spent is ${m.total_skill_points_spent}, expected ${baseSpent + 40}`);
	if (P("-c") + "skill_sp_mdr" in m) bad("E6", "an empty row was given an SP value");
	if (String(m[P("-c") + "skill_mdr"]) !== "0") bad("E6", `an empty row's Val is ${m[P("-c") + "skill_mdr"]}, expected 0`);

	const n = run({ custom_skills_sp_migrated: "1", [P("-a") + "skill_mdr"]: "40" }, ["-a"]);
	if (P("-a") + "skill_sp_mdr" in n) bad("E5", "with the flag set, an empty SP box was given the old value");
	if (String(n[P("-a") + "skill_mdr"]) !== "0") bad("E5", `with the flag set, Val is ${n[P("-a") + "skill_mdr"]}, expected 0`);
} catch (e) { bad("E", "the calculator threw: " + e.message); }

/* ── W1: the watcher ── */
try {
	EVENTS = [];
	STORE = { showracials: "human" }; IDS = [];
	mod.registerSkillHandler("human");
	const evs = EVENTS.join(" ").split(/\s+/);
	["change:repeating_skillsmdr:skill_sp_mdr", "remove:repeating_skillsmdr"].forEach((e) => {
		if (!evs.includes(e)) bad("W1", `registerSkillHandler does not watch ${e}`);
	});
} catch (e) { bad("W1", "registerSkillHandler threw: " + e.message); }

console.log = realLog;
if (fails.length) { fails.forEach((f) => console.log("FAIL - " + f)); process.exit(1); }
console.log("PASS - custom skill rows: Other row columns, Bs 0, Val = SP (cap " + mod.SKILL_MAX + "), counted in Skills Spent, one-time SP migration, watched");
