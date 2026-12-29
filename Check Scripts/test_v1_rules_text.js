#!/usr/bin/env node
/* Perk, Flaw and Background text from the First Edition (Todo 64; Volume I, Chapter 4 Perks and Flaws, Chapter 6 Backgrounds; ruled by Kameron
 * 2026-12-24: follow the book's wording, "GM" or "Guide" as the book prints it).
 *   T1  eight Perk and Flaw descriptions carry the book's lines and no longer the older wording (Linguist waits for Todo 129)
 *   T2  the Media, Streetborn and Survivor Features carry the book's names under their old keys; Laborer's Work Through It the book's text
 *   T3  each changed entry's source stamp names Volume I: 3.261221, or 3.261226 for the Backgrounds, which follow Revision 1.2
 *       since 2026-12-29 (Todo 145, test_background_rev12.js)
 * Usage: node test_v1_rules_text.js ghost_of_arcadia.html */
const fs = require("fs");
const path = require("path");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const html = fs.readFileSync(htmlPath, "utf8").replace(/\r/g, "");
const TR = JSON.parse(fs.readFileSync(path.join(path.dirname(htmlPath), "translation.json"), "utf8"));
const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const say = console.log.bind(console); console.log = () => {};
const fails = [];
const has = (key, phrases, gone) => {
	const v = TR[key] || "";
	phrases.forEach((p) => { if (!v.includes(p)) fails.push(`T: ${key} lacks the book's "${p}"`); });
	(gone || []).forEach((p) => { if (v.includes(p)) fails.push(`T: ${key} still says "${p}"`); });
};

/* ── T1 ── */
has("perk_combat_veteran_description-u", ["second Reaction of the Round", "waive the 3 Strain for that second Reaction"], ["in a turn without paying its Strain cost"]);
has("perk_final_stand_description-u", ["would now make you Unconscious", "retain Final Stand"]);
has("perk_last_clear_thought_description-u", ["before consequences resolve", "Excludes Fumbles", "checks already rerolled by an ability", "reroll limits in Chapter 9"]);
has("perk_resilient_frame_description-u", ["after Soak and before It’s Only a Scratch or Temporary HP", "minimum 0", "explicit stacking exception"]);
has("perk_tactical_instinct_description-u", ["declare before Initiative", "take their turns first in Initiative order", "It grants no extra turn."], ["Normal initiative resumes after your action"]);
has("flaw_addiction_major_description-u", ["start at 5 points for Major or 3 for Minor", "Escalation grants no extra XP", "Behavioral vices"]);
has("flaw_addiction_minor_description-u", ["This loss is involuntary. Apply normal overflow."]);
has("flaw_compulsive_gambler_description-u", ["This loss is involuntary. Apply normal overflow."]);

/* ── T2 ── */
const names = { "control_the_narrative-u": "Shape the Story", "read_the_room-u": "Streetwise Instinct", "keep_moving-u": "Against All Hardship" };
Object.entries(names).forEach(([k, v]) => { if (TR[k] !== v) fails.push(`T2: ${k} reads ${JSON.stringify(TR[k])}, want ${JSON.stringify(v)}`); });
["career_faceman_control_the_narrative-u", "career_investigator_read_the_room-u", "career_vanguard_keep_moving-u"].forEach((k) => {
	if (Object.values(names).includes(TR[k])) fails.push(`T2: the career talent ${k} took the Background Feature's new name`);
});
has("work_through_it_desc-u", ["the Guide may let you complete the job", "outcome conversion under Chapter 9", "cannot undo a Fumble"], ["at the GM’s discretion"]);

/* ── T3 ── */
let m;
try { global.on = () => {}; m = new Function(worker + "\nreturn { perkDataMap, flawDataMap, backgroundDataMap };")(); }
catch (e) { say("FAIL — worker threw at load:\n  " + e.message); process.exit(1); }
const stamp = (map, key, section, version = "3.261221", date = "2026-12-21") => {
	const s = (map[key] || {}).source || {};
	const got = [s.doc, s.version, s.date, s.section].join(" ");
	const want = ["characters_and_city-u", version, date, section].join(" ");
	if (got !== want) fails.push(`T3: ${key} source is "${got}", want "${want}"`);
};
["combat_veteran", "final_stand", "last_clear_thought", "resilient_frame", "tactical_instinct"].forEach((k) => stamp(m.perkDataMap, k, "perks_and_flaws-u"));
["addiction_major", "addiction_minor", "compulsive_gambler"].forEach((k) => stamp(m.flawDataMap, k, "perks_and_flaws-u"));
["laborer", "media", "streetborn", "survivor"].forEach((k) => stamp(m.backgroundDataMap, k, "backgrounds-u", "3.261226", "2026-12-26"));

if (fails.length) { say("FAIL (" + fails.length + ")\n  - " + fails.join("\n  - ")); process.exit(1); }
say("PASS — Perk, Flaw and Background text follows the First Edition: 8 descriptions, 3 Feature names, Laborer's Feature, 12 source stamps");
