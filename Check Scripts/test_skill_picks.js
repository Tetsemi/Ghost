#!/usr/bin/env node
/* test_skill_picks.js — a talent with skill_picks (Alteri Living Memory, Draevi Knowledge Made Practice) asks for Skills
 * by category, then skill.
 *
 * Executes the whole worker with queued reads and writes; change events are delivered even for silent writes.
 *
 *   M  markup   each pick has one category select and one skill select per category, matching skillDataMap; the
 *               CSS shows the matching one; no Combat or Magic skill is offered
 *   P  picking  a pick resolves, is logged and reaches the skill summary; category change and duplicate clear
 *   U  untick   the picks are emptied without a log row of their own
 *   L  lock     after creation is locked a complete set is put back; an incomplete one can still be finished
 *   I  idle     a second pass writes nothing
 *   K  trained  Knowledge Made Practice offers only its own categories, refuses an untrained Skill and says so
 *
 * Usage: node test_skill_picks.js ghost_of_arcadia.html [ghost_of_arcadia.css]
 */
const fs = require("fs"), nodePath = require("path");
const say = console.log.bind(console);
console.log = () => {}; console.warn = () => {};
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const html = fs.readFileSync(htmlPath, "utf8").replace(/\r\n/g, "\n");
const css = fs.readFileSync(process.argv[3] || nodePath.join(nodePath.dirname(htmlPath), "ghost_of_arcadia.css"), "utf8").replace(/\r\n/g, "\n");
const TRANS = JSON.parse(fs.readFileSync(nodePath.join(nodePath.dirname(htmlPath), "translation.json"), "utf8"));
const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const fails = [];
const check = (n, ok, d) => { if (!ok) fails.push(`${n}${d ? ` — ${d}` : ""}`); };
const eq = (n, g, w) => check(n, JSON.stringify(g) === JSON.stringify(w), `got ${JSON.stringify(g)} want ${JSON.stringify(w)}`);

const ROLLS = []; let STORE = {}, ROWSEQ = 0, WRITES = 0; const H = {}; const ERRORS = []; let QUEUE = [];
const on = (ev, fn) => String(ev).trim().split(/\s+/).forEach((k) => (H[k] = H[k] || []).push(fn));
const fire = (ev, info) => (H[ev] || []).slice().forEach((h) => { try { h(info || {}); } catch (e) { ERRORS.push(`${ev}: ${e.message}`); } });
const getAttrs = (keys, cb) => QUEUE.push(() => { const o = {}; keys.forEach((k) => { o[k] = STORE[k] !== undefined ? STORE[k] : ""; }); cb(o); });
const setAttrs = (obj, opt, cb, type) => {
  const done = typeof opt === "function" ? opt : cb;
  QUEUE.push(() => {
    const changed = [];
    Object.keys(obj).forEach((k) => { const nv = String(obj[k]); if ((STORE[k] || "") !== nv) changed.push([k, STORE[k], nv]); STORE[k] = nv; });
    WRITES += changed.length;
    changed.forEach(([k, pv, nv]) => fire(`change:${k}`, { sourceAttribute: k, previousValue: pv, newValue: nv, sourceType: type || "sheetworker" }));
    if (typeof done === "function") done();
  });
};
const getSectionIDs = (sec, cb) => QUEUE.push(() => { const ids = new Set(); const re = new RegExp(`^${sec}_(-[^_]+)_`); Object.keys(STORE).forEach((k) => { const m = k.match(re); if (m) ids.add(m[1]); }); cb([...ids]); });
const drain = () => { let n = 0; while (QUEUE.length) { const f = QUEUE.shift(); try { f(); } catch (e) { ERRORS.push(e.message); } if (++n > 200000) { ERRORS.push("queue did not settle"); QUEUE = []; } } };
Object.assign(globalThis, {
  on, getAttrs, setAttrs, getSectionIDs,
  removeRepeatingRow: () => {}, generateRowID: () => `-r${++ROWSEQ}`,
  getTranslationByKey: (k) => TRANS[k], getTranslationLanguage: () => "en", setTranslation: () => {},
  startRoll: (str) => ROLLS.push(str), finishRoll: () => {},
});
globalThis.setTimeout = (fn) => { QUEUE.push(fn); return 0; };
let W;
try { W = new Function(worker + `\nreturn { skillDataMap, skillPickTalents, skillPickCategory, SKILL_PICK_CATEGORIES, syncSkillPicks, registerSkillPickWatchers, registerChangeLogWatchers, registerTalentSummaryWatcher };`)(); }
catch (e) { say(`FAIL — worker threw at load: ${e.message}`); process.exit(1); }

const B = "alteri_living_memory";
/* M */
const talents = W.skillPickTalents();
eq("M0 the talents with picks", talents.map((t) => t.base).sort(), [B, "draevi_knowledge_made_practice", "human_broad_aptitude", "human_practical_ingenuity", "human_quick_study", "kitsu_hands_of_experience"]);
const eligible = Object.entries(W.skillDataMap).filter(([, d]) => { const g = [].concat(d.group || []); return g.length && !g.includes("combat") && !g.includes("magic") && d.pickable !== false; }).map(([k]) => k).sort();	/* pickable false: Language (Linguist), Todo 129 */
for (let n = 1; n <= 2; n++) {
  const select = (name) => [...html.matchAll(new RegExp(`<select name="attr_${B}_pick${n}_${name}"[^>]*>([\\s\\S]*?)</select>`, "g"))];
  const values = (body) => [...body.matchAll(/<option value="([^"]+)"/g)].map((m) => m[1]);
  eq(`M1 pick ${n}: one category select listing every category`, select("cat").map((m) => values(m[1])), [W.SKILL_PICK_CATEGORIES]);
  const offered = [];
  W.SKILL_PICK_CATEGORIES.forEach((c) => {
    const s = select(c);
    check(`M2 pick ${n}: one ${c} select`, s.length === 1, `${s.length}`);
    (s[0] ? values(s[0][1]) : []).forEach((k) => { offered.push(k); check(`M3 ${k} is listed under its category`, W.skillPickCategory(k) === c, `${W.skillPickCategory(k)} != ${c}`); });
  });
  eq(`M4 pick ${n}: every non-Combat, non-Magic skill is offered once`, offered.sort(), eligible);
  eq(`M5 pick ${n}: the hidden controller precedes the selects`, new RegExp(`<input type="hidden" name="attr_${B}_pick${n}_cat" class="sheet-pick-cat"/>\\s*<select name="attr_${B}_pick${n}_cat"`).test(html), true);
}
W.SKILL_PICK_CATEGORIES.forEach((c) => check(`M6 CSS shows the ${c} select`, new RegExp(`input\\.sheet-pick-cat\\[value="${c}"\\] ~ select\\.sheet-pick-${c}(,| \\{)`).test(css)));
check("M7 the picker is hidden until the talent is ticked", /\.sheet-skill-picker \{[^}]*display: none/.test(css) && /sheet-talent-checkbox:checked ~ \.sheet-skill-picker \{ display: flex; \}/.test(css));

W.registerSkillPickWatchers(); W.registerChangeLogWatchers(); W.registerTalentSummaryWatcher("alteri");
const set = (k, v) => { setAttrs({ [k]: v }, {}, undefined, "player"); drain(); };
const pick = (n, cat, skill) => { set(`${B}_pick${n}_cat`, cat); set(`${B}_pick${n}_${cat}`, skill); };
const rows = () => Object.keys(STORE).filter((k) => /^repeating_changelog_.*_log_detail$/.test(k)).map((k) => STORE[k]).filter((d) => d.startsWith(TRANS["changelog_detail_skill_pick-u"]));
const resolved = () => [STORE[`${B}_pick1`] || "", STORE[`${B}_pick2`] || ""];

/* P */
STORE = { showracials: "alteri", changelog_log_creation: "1" };
set(B, "1");
eq("P0 ticking alone picks nothing and logs no pick", [resolved(), rows().length], [["", ""], 0]);
pick(1, "social", "charm");
pick(2, "knowledge", "arcana");
eq("P1 both picks resolve", resolved(), ["charm", "arcana"]);
eq("P2 each is logged once", rows().sort(), ["Skill pick 1: - -> Charm", "Skill pick 2: - -> Arcana"]);
check("P3 the skill summary lists the talent under both", /Arcana\n\tLiving Memory[\s\S]*Charm\n\tLiving Memory/.test(STORE.racial_skill_summary || ""), JSON.stringify(STORE.racial_skill_summary));
set(`${B}_pick1_cat`, "physical");
eq("P4 changing category clears that pick only", [resolved(), STORE[`${B}_pick1_social`]], [["", "arcana"], ""]);
check("P5 and it leaves the summary", !/Charm/.test(STORE.racial_skill_summary || ""), STORE.racial_skill_summary);
pick(1, "knowledge", "arcana");
eq("P6 the same skill twice clears the second pick", resolved(), ["arcana", ""]);
eq("P7 and empties its select", STORE[`${B}_pick2_knowledge`], "");
pick(2, "language", "language_own");
eq("P8 the native language is named as such", rows().some((r) => r.endsWith("Language (Native)")), true);

/* I */
const before = WRITES; W.syncSkillPicks(); W.syncSkillPicks(); drain();
eq("I1 a settled sheet is not written again", WRITES, before);

/* U */
const n = rows().length;
set(B, "0");
eq("U1 unticking empties both picks", [resolved(), STORE[`${B}_pick1_cat`], STORE[`${B}_pick2_cat`]], [["", ""], "", ""]);
eq("U2 with no pick rows of their own", rows().length, n);

/* L */
set(B, "1"); set("char_creation_lock", "1");
pick(1, "social", "charm");
eq("L1 an incomplete set can still be finished after the lock", [resolved(), STORE[`${B}_picks_lockflag`]], [["charm", ""], "0"]);
pick(2, "physical", "athletics");
eq("L2 a complete one is flagged fixed", [resolved(), STORE[`${B}_picks_lockflag`]], [["charm", "athletics"], "1"]);
const m = rows().length;
set(`${B}_pick1_social`, "persuade");
eq("L3 changing the skill is put back", [resolved()[0], STORE[`${B}_pick1_social`]], ["charm", "charm"]);
set(`${B}_pick2_cat`, "pilot");
eq("L4 changing the category is put back", [resolved()[1], STORE[`${B}_pick2_cat`], STORE[`${B}_pick2_physical`]], ["athletics", "physical", "athletics"]);
eq("L5 neither is logged", rows().length, m);
set("char_creation_lock", "0");
eq("L6 unlocking frees the picks", STORE[`${B}_picks_lockflag`], "0");

/* K */
const K = "draevi_knowledge_made_practice";
const kSelect = (name) => [...html.matchAll(new RegExp(`<select name="attr_${K}_pick1_${name}"[^>]*>([\\s\\S]*?)</select>`, "g"))];
const kValues = (s) => s.length ? [...s[0][1].matchAll(/<option value="([^"]+)"/g)].map((x) => x[1]) : [];
const KCATS = ["knowledge", "science", "techcyber"], MARKS = ["anthropology", "bureaucracy", "history", "investigation"];
eq("K1 the category select lists Technical, Science and Knowledge only", kValues(kSelect("cat")), KCATS);
eq("K2 every such skill that Marks of the Road does not cover is offered", KCATS.flatMap((c) => kValues(kSelect(c))).sort(),
  eligible.filter((k) => KCATS.includes(W.skillPickCategory(k)) && !MARKS.includes(k)).sort());
eq("K3 and no other category has a select", W.SKILL_PICK_CATEGORIES.filter((c) => !KCATS.includes(c) && kSelect(c).length), []);
STORE = { showracials: "draevi", changelog_log_creation: "1", medicine_mdr_checkbox: "1", slicing_mdr_checkbox: "1" }; ROLLS.length = 0;
const kp = () => STORE[`${K}_pick1`] || "";
set(K, "1");
set(`${K}_pick1_cat`, "knowledge"); set(`${K}_pick1_knowledge`, "arcana");
eq("K4 an untrained skill is not picked", [kp(), STORE[`${K}_pick1_knowledge`], STORE[`${K}_pick1_cat`]], ["", "", "knowledge"]);
check("K5 and the chat says why", ROLLS.length === 1 && ROLLS[0].includes("Arcana " + TRANS["skill_pick_untrained-u"]), JSON.stringify(ROLLS));
set(`${K}_pick1_knowledge`, "medicine");
eq("K6 a trained one is", [kp(), ROLLS.length], ["medicine", 1]);
set(`${K}_pick1_knowledge`, "arcana");
eq("K7 changing to an untrained skill keeps the earlier pick", [kp(), STORE[`${K}_pick1_knowledge`]], ["medicine", "medicine"]);
set("medicine_mdr_checkbox", "0"); W.syncSkillPicks(); drain();
eq("K8 unticking T later does not take the pick back", kp(), "medicine");
set(`${K}_pick1_cat`, "techcyber"); set(`${K}_pick1_techcyber`, "slicing");
eq("K9 a trained Technical skill replaces it", kp(), "slicing");
/* Living Memory asks nothing about training */
ROLLS.length = 0; STORE = { showracials: "alteri", changelog_log_creation: "1" }; set(B, "1"); pick(1, "social", "charm");
eq("K10 a talent without the rule takes an untrained skill", [resolved()[0], ROLLS.length], ["charm", 0]);

/* H: Kitsu Hands of Experience takes two trained Technical (not Slicing), Tradecraft or Performance Skills */
{
	const HX = "kitsu_hands_of_experience";
	const sel = (n, name) => [...html.matchAll(new RegExp(`<select name="attr_${HX}_pick${n}_${name}"[^>]*>([\\s\\S]*?)</select>`, "g"))];
	const vals = (x) => x.length ? [...x[0][1].matchAll(/<option value="([^"]+)"/g)].map((m) => m[1]) : [];
	eq("H1 two pickers, each offering Technical, Tradecraft or Performance", [vals(sel(1, "cat")), vals(sel(2, "cat")), sel(3, "cat").length], [["knowledge", "perform", "techcyber"], ["knowledge", "perform", "techcyber"], 0]);
	eq("H2 the Knowledge list holds the Tradecraft skills only", vals(sel(1, "knowledge")), ["tradecraft_creative", "tradecraft_labor", "tradecraft_media"]);
	check("H3 Slicing is not offered but the other Technical skills are", !vals(sel(1, "techcyber")).includes("slicing") && vals(sel(1, "techcyber")).includes("electronics"));
	STORE = { showracials: "kitsu", changelog_log_creation: "1", electronics_mdr_checkbox: "1", perform_vocal_mdr_checkbox: "1" }; ROLLS.length = 0;
	set(HX, "1");
	set(`${HX}_pick1_cat`, "techcyber"); set(`${HX}_pick1_techcyber`, "electronics");
	set(`${HX}_pick2_cat`, "perform"); set(`${HX}_pick2_perform`, "perform_vocal");
	eq("H4 two trained skills are picked", [STORE[`${HX}_pick1`], STORE[`${HX}_pick2`]], ["electronics", "perform_vocal"]);
	set(`${HX}_pick2_perform`, "perform_acting");
	eq("H5 an untrained skill is refused and the earlier pick stays", STORE[`${HX}_pick2`], "perform_vocal");
}

/* R: the bootstrap the sheet itself runs has to register the picker; calling it from a test proves nothing about that */
check("R1 the bootstrap registers the skill picks beside the Change Log watchers", /\n\s*registerChangeLogWatchers\(\);\n\s*registerSkillPickWatchers\(\);/.test(worker));
check("R2 and opening the sheet refreshes them", /\n\s*syncSkillPicks\(\);[^\n]*on-open/.test(worker));

check("Z no handler threw", !ERRORS.length, ERRORS.slice(0, 3).join(" | "));
if (fails.length) { say("FAIL"); fails.forEach((f) => say("  " + f)); process.exit(1); }
say("PASS — skill picks");
