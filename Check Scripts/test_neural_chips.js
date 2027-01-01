#!/usr/bin/env node
/* test_neural_chips.js — Neural Imprint chips on the Entertainment rows (Todo 67, ruled by Kameron 2026-12-31; Volume II Chapter 13).
 *
 * Executes the whole worker under stub Roll20 globals.
 *
 *   D  data      the five chips carry their kind, Skill Rig level, bonus or Language rating and 3 uses, under the book's names; the cost,
 *                rarity and uses changes carry their revisions
 *   T  term      a chip's term stops the Skill at 60% and adds nothing to a Skill at or above it; the summary parses
 *   S  skills    calculateAndUpdateSkillValues adds the term to the Skill's value and sets its marker, and nothing without a chip
 *   U  use       (a repeating click's row id matched without regard to case; every chip row an added row, Todo 190) a Use spends one use,
 *                switches the chip on and posts the bonus card; a second Use of an active chip, a chip with no Skill picked, a chip with
 *                none left, a Skill Rig below the chip's Level or without its Neural Link and Chip Socket, and a chip past the Skill Rig's
 *                limit (1, or 2 at Level 2) or the Chip Socket's Level post why and spend nothing; a Lang-Chip's card names its rating;
 *                the best chip per Skill counts, not the sum
 *   E  ends      Clear Scene, Clear Session and Full Rest switch every chip off; a new item picked on the row ends its chip
 *   R  rig       recalcCtVitalityTotal writes the fitted Skill Rig, the one that works (it needs a Neural Link and a Chip Socket) and the
 *                Socket's Level
 *   M  markup    the chip row holds its flags, no fixed chip row or static branch is left, the Use button (no underscore after act_) and the skill pick pair; the Skills tab holds a
 *                marker before every skill value; the on-open init calls recalcChipBonuses
 *
 * Usage: node test_neural_chips.js ghost_of_arcadia.html
 */
const fs = require("fs");
const nodePath = require("path");
const say = console.log.bind(console);
console.log = () => {};
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const dir = nodePath.dirname(htmlPath);
const html = fs.readFileSync(htmlPath, "utf8").replace(/\r/g, "");
const css = fs.readFileSync(nodePath.join(dir, "ghost_of_arcadia.css"), "utf8").replace(/\r/g, "");
const TRANS = JSON.parse(fs.readFileSync(nodePath.join(dir, "translation.json"), "utf8"));
const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const markup = html.slice(0, html.indexOf('<script type="text/worker">')).replace(/<!--[\s\S]*?-->/g, "");
const fails = [];
const check = (name, ok, detail) => { if (!ok) fails.push(`${name}${detail ? ` — ${detail}` : ""}`); };
const eq = (name, got, want) => check(name, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);

let SECTIONS = {};
let STORE = {}, CAPTURE = null, ROLLS = [];
const HANDLERS = [];
const on = (ev, fn) => { if (CAPTURE) CAPTURE.push({ events: String(ev).split(/\s+/), fn }); };
const fire = (token, info) => { try { fireRaw(token, info); } catch (e) { fails.push(`${token} threw: ${e.message}`); } };
const fireRaw = (token, info) => HANDLERS.filter((h) => h.events.includes(token)).forEach((h) => h.fn(Object.assign({ sourceAttribute: token.replace(/^[a-z]+:/, "") }, info || {})));
const getAttrs = (keys, cb) => { const out = {}; keys.forEach((k) => { out[k] = STORE[k] !== undefined ? STORE[k] : ""; }); cb(out); };
const setAttrs = (obj, opt, cb) => {
	Object.keys(obj).forEach((k) => { STORE[k] = String(obj[k]); });
	const done = typeof opt === "function" ? opt : cb; if (typeof done === "function") done();
};
const startRoll = (str, cb) => { ROLLS.push(str); cb({ rollId: `r${ROLLS.length}`, results: {} }); };
Object.assign(globalThis, { on, getAttrs, setAttrs, getSectionIDs: (s, cb) => cb(SECTIONS[s] || []), removeRepeatingRow() {}, generateRowID: () => "-new", getTranslationByKey: (k) => TRANS[k], startRoll, finishRoll() {} });
let W;
try {
	CAPTURE = HANDLERS;
	W = new Function(worker + "\nreturn { entertainmentDataMap, chipSkillTerm, parseChipBonuses, calculateAndUpdateSkillValues, recalcCtVitalityTotal, neuralwareDataMap };")();
} catch (e) { say(`FAIL — worker threw at load: ${e.message}`); process.exit(1); }
CAPTURE = null;

/* ── D. data ── */
const E = W.entertainmentDataMap;
const pick = (k) => { const e = E[k]; return [ e.chip, e.skill_rig_level, e.skill_bonus_pct || 0, e.lang_rating || 0, e.uses, TRANS[e.name_key] ]; };
eq("D1 SkillChip Tier I", pick("skillchip_tier1"), [ "skill", 1, 10, 0, 3, "SkillChip Tier I" ]);
eq("D2 SkillChip Tier II", pick("skillchip_tier2"), [ "skill", 2, 20, 0, 3, "SkillChip Tier II" ]);
eq("D3 Combat Sim Chip", pick("combat_sim_chip"), [ "combat", 2, 20, 0, 3, "Combat Sim Chip" ]);
eq("D4 Lang-Chip: Basic", pick("lang_chip_comprehension"), [ "lang", 1, 0, 25, 3, "Lang-Chip: Basic" ]);
eq("D5 Lang-Chip: Fluency", pick("lang_chip_fluency"), [ "lang", 2, 0, 50, 3, "Lang-Chip: Fluency" ]);
eq("D6 revisions", [ "black_echo_chip", "combat_sim_chip", "luxury_dreamfeed", "lang_chip_comprehension", "lang_chip_fluency" ].map((k) => [ E[k].revisions[0].from, k === "luxury_dreamfeed" ? E[k].rarity : E[k].cost ]),
	[ [ { cost: 1200 }, 2000 ], [ { cost: 4500 }, 6000 ], [ { rarity: "permit" }, "common" ], [ { uses: null }, 800 ], [ { uses: null }, 1500 ] ]);
check("D7 no other entry is a chip", Object.keys(E).filter((k) => E[k].chip).sort().join() === "combat_sim_chip,lang_chip_comprehension,lang_chip_fluency,skillchip_tier1,skillchip_tier2");

/* ── T. term ── */
eq("T1 the term stops at 60", [ 30, 45, 55, 60, 75 ].map((t) => W.chipSkillTerm(t, 20)), [ 20, 15, 5, 0, 0 ]);
eq("T2 summary parses", W.parseChipBonuses("biology:10|firearms_handgun:20"), { biology: 10, firearms_handgun: 20 });
eq("T3 empty summary", W.parseChipBonuses(""), {});

/* ── S. skills ── */
STORE = {};
W.calculateAndUpdateSkillValues("human", { biology_sp_mdr: "45", firearms_handgun_sp_mdr: "50", chip_skill_bonuses: "biology:20|firearms_handgun:20" });
check("S1 Biology raised, never above 60", toN(STORE.biology_mdr) <= 60 && toN(STORE.biology_mdr) > toN(STORE.biology_skill_mdr), `biology ${STORE.biology_mdr} from ${STORE.biology_skill_mdr}`);
eq("S2 markers", [ STORE.biology_chip, STORE.firearms_handgun_chip, STORE.chemistry_chip ], [ "1", "1", "0" ]);
const raised = toN(STORE.firearms_handgun_mdr), basic = toN(STORE.firearms_handgun_skill_mdr);
eq("S3 the chip term is min(total + 20, 60) - total", raised, Math.max(basic, Math.min(basic + 20, 60)));
STORE = {};
W.calculateAndUpdateSkillValues("human", { biology_sp_mdr: "45", chip_skill_bonuses: "" });
eq("S4 no chip, no term", [ STORE.biology_mdr, STORE.biology_chip ], [ STORE.biology_skill_mdr, "0" ]);
eq("S5 the points spent do not change", STORE.biology_sp_mdr, undefined);
function toN(x) { return parseInt(x, 10) || 0; }

/* ── U. use ── */
/* a repeating click keeps the row id's case in Roll20 (sandbox 2026-12-31) and change events lowercase it, so the test sends R's id
   lowercased to hold the case-insensitive match. Every chip row is an added row since Todo 190 (2027-01-01): the first row, R1, was the
   fixed first row before. */
const R = "repeating_entertainmentgear_-Rx1Ab_entertainment_";
const R1 = "repeating_entertainmentgear_-sx2cd_entertainment_";
const reset = (extra) => {
	SECTIONS = { repeating_entertainmentgear: [ "-sx2cd", "-Rx1Ab" ] };
	ROLLS = [];
	STORE = Object.assign({
		[R1 + "preset"]: "skillchip_tier2", [R1 + "qty"]: "1", [R1 + "chip_cat"]: "science", [R1 + "chip_skill_science"]: "biology",
		[R + "preset"]: "combat_sim_chip", [R + "qty"]: "1", [R + "chip_skill_combat"]: "firearms_handgun",
		skill_rig_level: "2", skill_rig_installed: "2", chip_socket_level: "3", name: "Ghost",
	}, extra || {});
};
const use1 = () => fire("clicked:repeating_entertainmentgear:ent-use", { sourceAttribute: "repeating_entertainmentgear_-sx2cd_ent-use", triggerName: "clicked:repeating_entertainmentgear:ent-use" });
const useR = () => fire("clicked:repeating_entertainmentgear:ent-use", { sourceAttribute: "repeating_entertainmentgear_-rx1ab_ent-use", triggerName: "clicked:repeating_entertainmentgear:ent-use" });
reset();
use1();
eq("U1 a Use switches the chip on and spends one use", [ STORE[R1 + "chip_on"], STORE[R1 + "used_mdr"], STORE[R1 + "qty"] ], [ "1", "1", "1" ]);
eq("U2 the summary", STORE.chip_skill_bonuses, "biology:20");
check("U3 the card names the bonus", /\+20% to Science \(Biology\)|\+20% to .*Biology/.test(ROLLS[0] || ""), (ROLLS[0] || "").slice(0, 300));
eq("U4 the row's label", STORE[R1 + "use_label"], TRANS["ent_chip_active-u"]);
use1();
check("U5 a second Use is refused", /Already active/.test(ROLLS[1] || "") && STORE[R1 + "used_mdr"] === "1");
useR();
eq("U6 two chips at Level 2", [ STORE[R + "chip_on"], STORE.chip_skill_bonuses ], [ "1", "biology:20|firearms_handgun:20" ]);
reset({ skill_rig_level: "1", skill_rig_installed: "1", [R1 + "preset"]: "skillchip_tier1", [R + "preset"]: "lang_chip_comprehension" });
use1(); useR();
check("U7 one chip at Level 1: the second is refused", STORE[R1 + "chip_on"] === "1" && STORE[R + "chip_on"] !== "1" && /runs 1 active/.test(ROLLS[1] || ""), ROLLS[1]);
reset({ [R1 + "chip_skill_science"]: "" });
use1();
check("U8 no Skill picked: refused", STORE[R1 + "chip_on"] !== "1" && /Pick the Skill/.test(ROLLS[0] || ""));
reset({ [R1 + "qty"]: "0" });
use1();
check("U9 none left: refused", STORE[R1 + "chip_on"] !== "1" && (STORE[R1 + "used_mdr"] || "") === "");
reset({ skill_rig_level: "1", skill_rig_installed: "1" });
use1();
check("U10 a Skill Rig below the chip's Level refuses", STORE[R1 + "chip_on"] !== "1" && (STORE[R1 + "used_mdr"] || "") === "" && /needs Skill Rig Level 2/.test(ROLLS[0] || ""), ROLLS[0]);
reset({ skill_rig_level: "0", skill_rig_installed: "2" });
use1();
check("U14 a Skill Rig without its Neural Link or Chip Socket refuses", STORE[R1 + "chip_on"] !== "1" && /Neural Link and a Chip Socket/.test(ROLLS[0] || ""), ROLLS[0]);
reset({ chip_socket_level: "1" });
use1(); useR();
check("U15 the Chip Socket's Level limits the active chips", STORE[R1 + "chip_on"] === "1" && STORE[R + "chip_on"] !== "1" && /Chip Socket holds 1/.test(ROLLS[1] || ""), ROLLS[1]);
reset({ [R1 + "preset"]: "lang_chip_fluency" });
use1();
check("U11 a Lang-Chip names its rating and raises no Skill", STORE[R1 + "chip_on"] === "1" && /50%/.test(ROLLS[0] || "") && STORE.chip_skill_bonuses === undefined);
reset({ [R1 + "preset"]: "skillchip_tier1", [R + "preset"]: "skillchip_tier2", [R + "chip_cat"]: "science", [R + "chip_skill_science"]: "biology" });
use1(); useR();
eq("U12 the best chip per Skill", STORE.chip_skill_bonuses, "biology:20");
reset({ [R1 + "used_mdr"]: "2" });
use1();
eq("U13 the last use takes the Qty", [ STORE[R1 + "qty"], STORE[R1 + "used_mdr"], STORE[R1 + "chip_on"] ], [ "0", "0", "1" ]);

/* ── E. ends ── */
for (const ev of [ "clicked:clear_scene_uses", "clicked:clear_session_uses", "clicked:strain_full_rest" ]) {
	reset(); use1(); useR();
	fire(ev);
	eq(`E1 ${ev} ends every chip`, [ STORE[R1 + "chip_on"], STORE[R + "chip_on"], STORE.chip_skill_bonuses ], [ "0", "0", "" ]);
}
reset(); use1();
fire("change:repeating_entertainmentgear:entertainment_preset", { sourceAttribute: R1 + "preset", sourceType: "player" });
eq("E2 a new item ends its chip", [ STORE[R1 + "chip_on"], STORE[R1 + "used_mdr"], STORE.chip_skill_bonuses ], [ "0", "0", "" ]);
reset(); use1();
fire("change:repeating_entertainmentgear:entertainment_preset", { sourceAttribute: R1 + "preset", sourceType: "sheetworker" });
eq("E3 the on-open re-apply keeps it", STORE[R1 + "chip_on"], "1");

/* ── R. rig ── */
eq("R1 the Skill Rig presets", Object.keys(W.neuralwareDataMap).filter((k) => /^skill_rig_level_\d$/.test(k)), [ "skill_rig_level_1", "skill_rig_level_2" ]);
for (const [ rows, want ] of [
	[ [], [ "0", "0", "0" ] ],
	[ [ "skill_rig_level_1" ], [ "1", "0", "0" ] ],
	[ [ "neural_link", "skill_rig_level_2" ], [ "2", "0", "0" ] ],
	[ [ "neural_link", "chip_socket_level_2", "skill_rig_level_1", "skill_rig_level_2" ], [ "2", "2", "2" ] ],
	[ [ "chip_socket_level_3", "skill_rig_level_2" ], [ "2", "0", "0" ] ],
]) {
	SECTIONS = { repeating_neuralware: rows.map((_, i) => `-n${i}`) };
	STORE = { pow: "50" };
	rows.forEach((k, i) => { STORE[`repeating_neuralware_-n${i}_neu_preset`] = k; });
	W.recalcCtVitalityTotal();
	eq(`R2 ${rows.join("+") || "none"}: installed, working, socket`, [ STORE.skill_rig_installed, STORE.skill_rig_level, STORE.chip_socket_level ], want);
}

/* ── M. markup ── */
for (const [ name, act ] of [ [ "entertainment_", "ent-use" ] ]) {
	for (const f of [ "chip", "rig_need", "chip_on", "used_mdr", "use_label", "chip_cat", "chip_skill_combat", "chip_skill_knowledge", "chip_skill_science", "chip_skill_techcyber" ])
		check(`M1 ${name}${f}`, markup.includes(`name="attr_${name}${f}"`));
	check(`M2 act_${act}`, markup.includes(`name="act_${act}"`));
}
check("M3 no underscore after act_ on a chip button", !/name="act_ent[^"]*_/.test(markup));
check("M4 skill_rig_level sits before the rows", markup.indexOf('name="attr_skill_rig_level"') > -1 && markup.indexOf('name="attr_skill_rig_level"') < markup.indexOf('name="attr_entertainment_chip"'));
check("M9 no fixed chip row or its Use button is left (Todo 190)", !/name="(attr_entertainment[12]_|act_ent[12]-use)/.test(markup));
check("M10 no static branch in the chip code", !/entertainment\$\{row\.n\}|row\.n\b|clicked:ent[12]-use/.test(worker));
const markers = (markup.match(/class="sheet-chip-flag" name="attr_([a-z0-9_]+)_chip"/g) || []).length;
check("M5 a marker before every skill value", markers >= 103, `${markers} markers`);
check("M6 the marker rule", /input\.sheet-chip-flag\[value="1"\] \+ input\.sheet-skill-input/.test(css));
check("M7 the on-open init calls recalcChipBonuses", /recalcChipBonuses\(\);/.test(worker.slice(worker.indexOf("initNeuralwarePresets();"), worker.indexOf("initNeuralwarePresets();") + 400)));
check("M8 the Rig warnings", /input\.sheet-rig-level\[value="0"\] ~ \* input\.sheet-rig-need\[value="2"\] ~ \.sheet-ent-chip-row \.sheet-rig-warn-2/.test(css));

if (fails.length) { say(`FAIL - ${fails.length}:`); fails.forEach((f) => say(`   ${f}`)); process.exit(1); }
say("PASS — Neural Imprint chips: data, the 60% term, the Skills tab value and marker, Use with its refusals and the Skill Rig limit, the ends, and the markup");
