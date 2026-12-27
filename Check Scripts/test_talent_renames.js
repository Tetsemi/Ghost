#!/usr/bin/env node
/*
 * Ghost of Arcadia — the nine talents Volume I Revision 1.2 renames (Todo 58, 2026-12-27).
 *
 * Kameron ruled the renames are label changes only, as with Ghost Info and Possessions: keys, attrs, trackers and prerequisites stay, so
 * nothing stored moves. Two new names are old keys of other careers (Pathfinder's sure_footing is now Dead Ground, the key Vanguard's
 * Absolute Denial still uses; Spirit Warden's companions_senses is now Shared Senses, Gravesinger's Through Dead Eyes key), which is why.
 *   N  each name key reads the book's name and its talent keeps its key
 *   R  rules texts that mention a renamed talent use the new name
 *   A  the two Ancestry talents carry the book's new rules, and Source/GoA_Ancestries.json matches
 *
 * Usage: node test_talent_renames.js ghost_of_arcadia.html
 */
const fs = require("fs"), path = require("path");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const dir = path.dirname(htmlPath);
const html = fs.readFileSync(htmlPath, "utf8").replace(/\r/g, "");
const TR = JSON.parse(fs.readFileSync(path.join(dir, "translation.json"), "utf8"));
const js = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
Object.assign(globalThis, { on() {}, getAttrs() {}, setAttrs() {}, getSectionIDs() {}, getTranslationByKey: (k) => TR[k] || false, getTranslationLanguage: () => "en", generateRowID: () => "-x" });
const quiet = console.log; console.log = () => {}; console.warn = () => {};
const W = new Function(js + "\n;return { careerDataMap, ancestryDataMap };")();
const fails = [];
const check = (n, ok, d) => { if (!ok) fails.push(`${n}${d ? ` — ${d}` : ""}`); };

const RENAMES = [
	["combat_engineer", "deadzone_entry", "Debris Runner"], ["investigator", "find_the_leverage", "Personal Leverage"],
	["pathfinder", "sure_footing", "Dead Ground"], ["vanguard", "dead_ground", "Absolute Denial"],
	["gravesinger", "shared_senses", "Through Dead Eyes"], ["mindbender", "read_their_priorities", "Beneath the Expression"],
	["spirit_warden", "companions_senses", "Shared Senses"], ["anc:alteri", "shared_resolve", "We Carry One Another"],
	["anc:lyranni", "eye_of_the_storm", "The Untroubled Mind"]
];
RENAMES.forEach(([grp, key, name]) => {
	const t = grp.startsWith("anc:") ? (W.ancestryDataMap[grp.slice(4)].talents || {})[key] : (W.careerDataMap[grp].talents || {})[key];
	check(`N1 ${grp}.${key} keeps its key`, !!t);
	if (t) check(`N2 ${grp}.${key} reads ${name}`, TR[t.name_key] === name, TR[t && t.name_key]);
});
[["career_investigator_crack_the_mask_rules-u", "Personal Leverage", "Find the Leverage"], ["career_investigator_exploit_tension_rules-u", "Personal Leverage", "Find the Leverage"],
	["career_pathfinder_iron_trail_rules-u", "Dead Ground", "Sure Footing"], ["career_gravesinger_corpse_channel_rules-u", "Through Dead Eyes", "Shared Senses"],
	["career_gravesinger_dead_hands_rules-u", "Through Dead Eyes", "Shared Senses"]].forEach(([k, now, was]) =>
	check(`R1 ${k} names ${now}`, TR[k].includes(now) && !TR[k].includes(was), TR[k].slice(0, 120)));
const ANC = JSON.parse(fs.readFileSync(path.join(dir, "Source", "GoA_Ancestries.json"), "utf8"));
[["alteri", "shared_resolve", "We Carry One Another", "Up to three willing characters"], ["lyranni", "eye_of_the_storm", "The Untroubled Mind", "Until Scene end, ignore Shaken"]].forEach(([race, key, name, start]) => {
	const t = W.ancestryDataMap[race].talents[key];
	check(`A1 ${race}.${key} carries the book's rules`, TR[t.rule_text_key].includes(" — " + start), TR[t.rule_text_key].slice(0, 90));
	const src = ANC.ancestries.flatMap((a) => a.talents).find((x) => x.key === key && x.name === name);
	check(`A2 the source file names ${name} with the same text`, !!src && TR[t.rule_text_key].endsWith(" — " + src.description));
});
if (fails.length) { quiet(`FAIL — ${fails.length} problem(s):`); fails.forEach((f) => quiet("   " + f)); process.exit(1); }
quiet("PASS — the nine renamed talents read the book's names on their old keys, and the texts that name them follow");
