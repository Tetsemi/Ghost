#!/usr/bin/env node
/* test_talent_tags.js — career talents store type.tags (a list); every display reads it through workerTagLabels.
 *
 * Executes the whole worker under stub Roll20 globals, then drives the two places a player sees a tag: the Summary
 * Type builder (buildTalentTypeSummary) and the tracker roll (handleTrackerStrainDeduction). Careers are injected
 * so the test does not depend on which careers have migrated.
 *
 *   TG1  workerTagLabels: a list joins in the file's order with ", "; none gives ""; a legacy single type.tag
 *        (ancestries, backgrounds) still works; an unknown tag falls back to Title Case
 *   TG2  careerTagMap labels come out exactly as the file writes them: AoE, V, Close-Cast, Active element
 *   TG3  careerTagMap wins over talentTagMap when both know a tag, and talentTagMap still serves old tags
 *   TG4  Summary Type: label and drawer text carry the whole list, "(Spell, Subtle)"; no talent gets empty parentheses
 *   TG5  tracker roll: the header reads "Maneuver — Spell, Subtle"; a talent with no tag has no dash
 *   TG6  an injected ancestry talent with a single type.tag is unchanged in both displays
 *   TG7  wiring (comment-stripped source): both displays call workerTagLabels, and nothing else reads type.tag
 *   TG8  every careerTagMap entry resolves to a label that is not its key, and careerTagMap has the trees file's 19 tags plus the 3 spell-only tags
 *   TG9  every tag stored on a career talent, ancestry talent or trait, or background feature has an entry in one of the
 *        two tag maps and a translated label, so no tag reaches a player through the Title Case fallback
 * Usage: node test_talent_tags.js ghost_of_arcadia.html
 */
"use strict";
const fs = require("fs");
const nodePath = require("path");
const say = console.log.bind(console);
console.log = () => {};
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const html = fs.readFileSync(htmlPath, "utf8");
const TRANS = JSON.parse(fs.readFileSync(nodePath.join(nodePath.dirname(htmlPath), "translation.json"), "utf8"));
const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const strip = (js) => js.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const code = strip(worker);
const fails = [];
const check = (n, ok, d) => { if (!ok) fails.push(`${n}${d ? ` — ${d}` : ""}`); };
const eq = (n, g, w) => check(n, JSON.stringify(g) === JSON.stringify(w), `got ${JSON.stringify(g)} want ${JSON.stringify(w)}`);

let STORE = {}, WRITES = [], ROLLS = [];
const on = () => {};
const getAttrs = (keys, cb) => { const o = {}; keys.forEach(k => { o[k] = STORE[k] !== undefined ? STORE[k] : ""; }); cb(o); };
const setAttrs = (obj, opt, cb) => { WRITES.push(obj); Object.assign(STORE, obj); const done = typeof opt === "function" ? opt : cb; if (typeof done === "function") done(); };
const getSectionIDs = (sec, cb) => cb([]);
const getTranslationByKey = (k) => TRANS[k];
const startRoll = (msg, cb) => { ROLLS.push(String(msg)); };
const finishRoll = () => {};
Object.assign(globalThis, { on, getAttrs, setAttrs, getSectionIDs, getTranslationByKey, startRoll, finishRoll,
  generateRowID: () => "-r1", removeRepeatingRow: () => {} });

let W;
try {
  W = new Function(worker + `
return { workerPrettyTag, workerTagLabels, buildTalentTypeSummary, handleTrackerStrainDeduction, careerDataMap, careerTagMap, talentTagMap, ancestryDataMap, backgroundDataMap };`)();
} catch (e) { say(`FAIL — worker threw at load: ${e.message}`); process.exit(1); }
say("module loaded and evaluated without error");

/* ── TG1 ─────────────────────────────────────────────────────────────── */
const L = (t) => W.workerTagLabels(t);
eq("TG1a a list joins in order", L({ type: { economy: "maneuver", tags: ["spell", "subtle"] } }), "Spell, Subtle");
eq("TG1b four tags keep the file's order", L({ type: { tags: ["spell", "hardened", "v", "loud"] } }), "Spell, Hardened, V, Loud");
eq("TG1c an empty list is empty", L({ type: { tags: [] } }), "");
eq("TG1d no type is empty", L({}), "");
eq("TG1e a legacy single tag still works", L({ type: { economy: "action", tag: "assess" } }), "Assess");
eq("TG1f a blank legacy tag is empty", L({ type: { economy: "action", tag: "" } }), "");
eq("TG1g an unknown tag falls back to Title Case", L({ type: { tags: ["network_field"] } }), "Network Field");
eq("TG1h tags wins when both shapes are present", L({ type: { tags: ["spell"], tag: "assess" } }), "Spell");
eq("TG1i blanks inside a list are skipped", L({ type: { tags: ["", "spell"] } }), "Spell");

/* ── TG2/TG3 ─────────────────────────────────────────────────────────── */
const P = (t) => W.workerPrettyTag(t);
eq("TG2a aoe", P("aoe"), "AoE"); eq("TG2b v", P("v"), "V"); eq("TG2c close_cast", P("close_cast"), "Close-Cast");
eq("TG2d active_element", P("active_element"), "Active element");
eq("TG3a an old tag still resolves through talentTagMap", P("assess"), "Assess");
{
  const had = W.careerTagMap.zz_both;
  W.careerTagMap.zz_both = { label_key: "tag_spell-u" }; W.talentTagMap.zz_both = { label_key: "tag_assess-u" };
  eq("TG3b careerTagMap is consulted before talentTagMap", P("zz_both"), "Spell");
  delete W.careerTagMap.zz_both; delete W.talentTagMap.zz_both;
  eq("TG3c and talentTagMap serves the tag once the career entry is gone", P("zz_both"), "Zz Both");
  /* Every label in talentTagMap today equals the Title Case of its key, so a lookup that skipped the map would still
     look right for real tags. A key whose label differs from its Title Case is the only way to see the map consulted. */
  W.talentTagMap.zz_old = { label_key: "tag_assess-u" };
  eq("TG3d an old-vocabulary tag is labelled from talentTagMap, not just Title Cased", P("zz_old"), "Assess");
  delete W.talentTagMap.zz_old;
}

/* ── TG4..TG6: the two displays, on injected talents ─────────────────── */
const mk = (tier, economy, tags, extra) => Object.assign({ tier, cost: 10, capstone: false, name_key: "zz_n-u", rule_text_key: "zz_r-u", type: { economy, tags }, strain: "2", usage_limit: "", affected_skill: [], prerequisite: "" }, extra || {});
TRANS["zz_n-u"] = "Zed"; TRANS["zz_r-u"] = "Rules text.";
const TAL = {
  no_tag: mk(1, "maneuver", []),
  one_tag: mk(1, "action", ["spell"]),
  two_tags: mk(1, "maneuver", ["spell", "subtle"]),
  four_tags: mk(1, "action", ["spell", "hardened", "v", "loud"]),
  element: mk(1, "free_action", ["active_element"]),
};
W.careerDataMap.zz_tags = { name: "zz", talents: TAL };
const nameOf = (k) => `Zed${k}`;
Object.keys(TAL).forEach(k => { TRANS[`zz_n_${k}-u`] = `N_${k}`; TAL[k].name_key = `zz_n_${k}-u`; TAL[k].rule_text_key = `zz_r_${k}-u`; TRANS[`zz_r_${k}-u`] = `Rules ${k}.`; });
const summary = (seed) => { STORE = Object.assign({ primary_career: "zz_tags" }, seed || {}); WRITES = []; W.buildTalentTypeSummary(); return Object.assign({}, ...WRITES); };
const out = summary(Object.fromEntries(Object.keys(TAL).map(k => [`zz_tags_${k}`, "1"])));
const flat = Object.values(out).join("\n");
check("TG4a the summary was written", WRITES.length > 0 && flat.length > 5, `writes ${WRITES.length}`);
check("TG4b two tags: label", flat.includes("• N_two_tags (Spell, Subtle)"), flat.slice(0, 400));
check("TG4c four tags: label", flat.includes("• N_four_tags (Spell, Hardened, V, Loud)"), flat.slice(0, 400));
check("TG4d one tag: label", flat.includes("• N_one_tag (Spell)"), flat.slice(0, 400));
check("TG4e element tag: label", flat.includes("• N_element (Active element)"), flat.slice(0, 400));
check("TG4f no tag: no parentheses, no dash", /• N_no_tag\n/.test(flat + "\n") && !/N_no_tag \(/.test(flat), flat.slice(0, 400));
check("TG4g the drawer text carries the same label", flat.includes("• N_two_tags (Spell, Subtle)\nRules two_tags."), flat.slice(0, 400));
check("TG4h no talent gets empty parentheses", !/\(\)/.test(flat), flat.slice(0, 400));
check("TG4i talents land under their economy", String(out.summary_type_maneuver || "").includes("N_two_tags") && String(out.summary_type_action || "").includes("N_four_tags"));

const roll = (attr) => { ROLLS = []; STORE = { strain: "10", strain_max: "10", name: "Tester" }; W.handleTrackerStrainDeduction(attr); return ROLLS.join("\n"); };
const rTwo = roll("used_scene_zz_tags_two_tags");
check("TG5a tracker roll header: Maneuver — Spell, Subtle", rTwo.includes("(Maneuver — Spell, Subtle)"), rTwo.slice(0, 300));
const rFour = roll("used_scene_zz_tags_four_tags");
check("TG5b four tags", rFour.includes("(Action — Spell, Hardened, V, Loud)"), rFour.slice(0, 300));
const rNone = roll("used_scene_zz_tags_no_tag");
check("TG5c no tag: the header is the bare economy", rNone.includes("(Maneuver)") && !rNone.includes("Maneuver —"), rNone.slice(0, 300));

W.ancestryDataMap.zz_race = { talents: { old_one: { tier: 1, cost: 5, name_key: "zz_n_one_tag-u", rule_text_key: "zz_r_one_tag-u", type: { economy: "action", tag: "assess" }, strain: "2", prerequisite: "" } } };
const rOld = roll("used_scene_zz_race_old_one");
check("TG6a an ancestry talent with a single type.tag still rolls with it", rOld.includes("(Action — Assess)"), rOld.slice(0, 300));
STORE = { showracials: "zz_race", zz_race_old_one: "1" }; WRITES = []; W.buildTalentTypeSummary();
check("TG6b and in the Summary Type", Object.values(Object.assign({}, ...WRITES)).join("\n").includes("• N_one_tag (Assess)"));

/* ── TG7 wiring ──────────────────────────────────────────────────────── */
const fnBody = (name) => { const i = code.indexOf(`function ${name}(`); let d = 0, j = code.indexOf("{", i); const s = j; for (; j < code.length; j++) { if (code[j] === "{") d++; else if (code[j] === "}") { d--; if (!d) break; } } return code.slice(s, j + 1); };
const tagReads = [...code.matchAll(/type\??\.tag\b/g)].length;
const inLabels = [...fnBody("workerTagLabels").matchAll(/type\??\.tag\b/g)].length;
check("TG7a the only reader of a single type.tag is workerTagLabels", inLabels > 0 && tagReads === inLabels, `reads: ${tagReads}, inside workerTagLabels: ${inLabels}`);
check("TG7b the Summary Type builder calls workerTagLabels", /const buildTalentTypeSummary[\s\S]*?workerTagLabels\(t\)/.test(code));
check("TG7c the tracker roll calls workerTagLabels", /workerTagLabels\(talentData\?\.talent\)/.test(fnBody("handleTrackerStrainDeduction")));
check("TG7d the Summary Type builder no longer carries its own prettyTag", !/const prettyTag\b/.test(code));
check("TG7e workerPrettyTag consults careerTagMap", /careerTagMap\?\.\[tag\]/.test(fnBody("workerPrettyTag")));

/* ── TG8 ─────────────────────────────────────────────────────────────── */
const TREE_TAGS = ["active_element", "adaptation", "air", "aoe", "brand", "close_cast", "concentration", "earth", "fire", "form", "geometry", "hardened", "infuse", "inherited_spell_tags", "loud", "spell", "subtle", "v", "water"];
// Tags that only the Guide to the Arcane spell file uses (Source/GoA_Spells.json, 3.261101). P is the Physical-damage tag, as V is Veil.
const SPELL_ONLY_TAGS = ["p", "ritual", "targeted"];
const FILE_TAGS = [...TREE_TAGS, ...SPELL_ONLY_TAGS].sort();
eq("TG8a careerTagMap holds the trees file's 19 tags and the 3 spell-only tags", Object.keys(W.careerTagMap), FILE_TAGS);
const raw = Object.keys(W.careerTagMap).filter(k => { const l = TRANS[W.careerTagMap[k].label_key]; return !l || l === k; });
eq("TG8b every entry resolves to a real label", raw, []);
eq("TG8c the entries and labels as the file spells them", Object.fromEntries(Object.keys(W.careerTagMap).map(k => [k, TRANS[W.careerTagMap[k].label_key]])),
  { active_element: "Active element", adaptation: "Adaptation", air: "Air", aoe: "AoE", brand: "Brand", close_cast: "Close-Cast", concentration: "Concentration", earth: "Earth", fire: "Fire", form: "Form", geometry: "Geometry", hardened: "Hardened", infuse: "Infuse", inherited_spell_tags: "Inherited spell tags", loud: "Loud", p: "P", ritual: "Ritual", spell: "Spell", subtle: "Subtle", targeted: "Targeted", v: "V", water: "Water" });
const careerShape = Object.entries(W.careerDataMap).filter(([k]) => k !== "zz_tags").flatMap(([c, d]) => Object.entries(d.talents || {}).filter(([, t]) => t.type && (!Array.isArray(t.type.tags) || "tag" in t.type)).map(([k]) => `${c}.${k}`));
eq("TG8d every career talent that has a type stores tags and no tag", careerShape, []);

/* ── TG9 ─────────────────────────────────────────────────────────────── */
const unmapped = new Set();
let tagged = 0;
const seeTags = (t) => [].concat(t?.type?.tag || [], t?.type?.tags || []).filter(Boolean).forEach((g) => {
  tagged++;
  const e = W.careerTagMap[g] || W.talentTagMap[g];
  if (!e || !TRANS[e.label_key]) unmapped.add(g);
});
Object.entries(W.careerDataMap).filter(([k]) => k !== "zz_tags").forEach(([, c]) => Object.values(c.talents || {}).forEach(seeTags));
Object.values(W.ancestryDataMap).forEach((a) => [a.talents, a.traits].forEach((m) => Object.values(m || {}).forEach(seeTags)));
Object.values(W.backgroundDataMap).forEach((b) => seeTags(b.feature));
check("TG9a the scan found tags to check", tagged > 100, String(tagged));
eq("TG9b every stored tag has a map entry and a label", [...unmapped].sort(), []);

if (fails.length) { say(`FAIL (${fails.length})`); fails.forEach(f => say("  - " + f.slice(0, 300))); process.exit(1); }
say("PASS — talent tags: lists join in order, careerTagMap labels match the file, both displays read workerTagLabels, and single-tag entries are unchanged.");
