#!/usr/bin/env node
/* The Fumble range uses the raw rating (Todo 44, ruled 2026-12-21; Volume I, Core Rules): a rating of 50 or more fumbles only on 100, a
 * lower one on 96 to 100, whatever modifiers apply to the roll. Kameron's reading: the rating is the skill's value (Bs + SP), not the
 * target after the +/-10 or +/-20 modifier, condition penalties, weapon range or aim.
 *  - The four templates with a Fumble line (coc-1, coc-attack-1-impale, coc-attack-1-noimpale, coc-vehicleattack) pick the range from
 *    {{rating}}, never from {{success}}.
 *  - Every roll string for those templates, in the markup, the worker and the two initiative API scripts, passes {{rating}}, and the
 *    rating is the success target without its modifiers. A card without it would show neither Fumble nor Fail.
 * Usage: node test_fumble_rating.js ghost_of_arcadia.html */
const fs = require("fs");
const path = require("path");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const html = fs.readFileSync(htmlPath, "utf8");
const fails = [];
const FUMBLE = ["coc-1", "coc-attack-1-impale", "coc-attack-1-noimpale", "coc-vehicleattack"];

const templates = {};
html.replace(/<rolltemplate class="sheet-rolltemplate-([a-z0-9-]+)">([\s\S]*?)<\/rolltemplate>/g, (m, name, body) => { templates[name] = body; return m; });
Object.entries(templates).forEach(([name, body]) => {
	const hasFumble = /template_value_fumble/.test(body);
	if (hasFumble !== FUMBLE.includes(name)) fails.push(`${name}: the list of templates with a Fumble line is out of date`);
	if (/roll(Greater|Less)\(\) success (49|50)/.test(body)) fails.push(`${name}: picks the Fumble range from the modified success target`);
	if (hasFumble && !(/\{\{#rollGreater\(\) rating 49\}\}/.test(body) && /\{\{#rollLess\(\) rating 50\}\}/.test(body))) fails.push(`${name}: does not pick the Fumble range from {{rating}}`);
});

/* roll strings: from each &{template:...} to the end of its attribute value or template literal */
let checked = 0;
const strings = (text, where) => {
	const out = [];
	const re = /&\{template:([a-z0-9-]+)\}/g;
	let m;
	while ((m = re.exec(text))) {
		if (!FUMBLE.includes(m[1])) continue;
		const rest = text.slice(m.index);
		if (/^&\{template:[a-z0-9-]+\} -{3}/.test(rest)) continue;	// the template's own usage comment
		const ends = [rest.indexOf('"'), rest.indexOf("`;"), rest.indexOf("\n\n")].filter((i) => i > 0);
		out.push({ where: `${where}:${text.slice(0, m.index).split("\n").length}`, body: rest.slice(0, Math.min(...ends, 4000)) });
	}
	return out;
};
const sources = [[html, path.basename(htmlPath)]];
["dexInitiative.js", "dexInitiativeNPC.js"].forEach((f) => {
	const p = path.join(path.dirname(htmlPath), "API Scripts", f);
	if (fs.existsSync(p)) sources.push([fs.readFileSync(p, "utf8"), f]);
	else fails.push(`API Scripts/${f} not found beside the sheet`);
});
sources.forEach(([text, where]) => strings(text, where).forEach(({ where: at, body }) => {
	if (/\{\{name=Test\}\}/.test(body)) return;	// the template's sample line in an HTML comment
	if (!/\{\{roll1=/.test(body)) return;	// a card that rolls no d100 never reaches the Fumble rows (the vehicle Crash card, Todo 68)
	checked++;
	const rating = body.match(/\{\{rating=\[\[(.*?)\]\]\}\}/);
	if (!rating) { fails.push(`${at}: a Fumble-template card with no {{rating}}`); return; }
	const success = body.match(/\{\{success=\[\[(?:\{0, )?(.*?)\+/);
	if (success && success[1] !== rating[1]) fails.push(`${at}: {{rating}} is ${rating[1]} but the success target starts from ${success[1]}`);
	if (/dice_modifier|computed_hit|mode_penalty|\$\{mod\}/.test(rating[1])) fails.push(`${at}: {{rating}} carries a modifier: ${rating[1]}`);
}));
if (checked < 170) fails.push(`only ${checked} Fumble-template roll strings found; expected at least 170`);

/* the initiative scripts decide the Fumble from raw DEX too */
sources.slice(1).forEach(([text, where]) => {
	if (/effectiveDex < 50|effectiveDex >= 50/.test(text)) fails.push(`${where}: the Fumble range still uses the modified DEX`);
	if (!/dex < 50 && roll >= 96\) \|\| \(dex >= 50 && roll === 100/.test(text)) fails.push(`${where}: no raw-DEX Fumble rule found`);
});

if (fails.length) { console.log("FAIL (" + fails.length + ")\n  - " + fails.slice(0, 30).join("\n  - ")); process.exit(1); }
console.log(`PASS — the Fumble range comes from the unmodified rating on every card (${checked} roll strings, ${FUMBLE.length} templates, both initiative scripts)`);
