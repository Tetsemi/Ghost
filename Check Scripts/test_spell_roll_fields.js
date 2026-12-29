#!/usr/bin/env node
/* A spell cast prints the row's damage type, second damage type and Soak Ignore, on preset and custom rows, and prints
 * nothing for the ones left blank. Runs castSpell from the worker with stubbed Roll20 calls.
 * Usage: node test_spell_roll_fields.js ghost_of_arcadia.html */
const html = require("fs").readFileSync(process.argv[2] || "ghost_of_arcadia.html", "utf8");
const src = html.slice(html.indexOf("const SPELL_CAST_SCOPES = {"), html.indexOf("const registerSpellCastWatchers"));
let store = {}, rolled = "";
const cast = new Function("getAttrs", "startRoll", `
	const debug_on = false, dbgStart = () => {}, dbgTrace = () => {}, dbgValue = () => {}, dbgWatch = () => {}, tr = (k) => k, strainDiscountAttrs = () => [], strainDiscountReady = () => null, applyStrainDiscount = (d, n) => n;
	const finishRoll = () => {}, setAttrs = () => {}, spendStrain = () => ({}), useStrainDiscount = () => {};
	${src}
	return castSpell;`)((keys, cb) => cb(Object.fromEntries(keys.filter((k) => k in store).map((k) => [k, store[k]]))), (s) => { rolled = s; });
const fails = [], has = (name, needle) => { if (!rolled.includes(needle)) fails.push(`${name}: expected ${needle}`); },
	not = (name, needle) => { if (rolled.includes(needle)) fails.push(`${name}: did not expect ${needle}`); };
const run = (scope, kind, attrs) => {
	const sec = scope === "manual" ? "repeating_spellsmdr" : "repeating_spellpreset", p = `${sec}_-abc_`;
	store = Object.fromEntries(Object.entries(attrs).map(([k, x]) => [p + k, x])); rolled = "";
	cast(scope, kind, { sourceAttribute: p + (scope === "manual" ? "spell-cast-" : "spellpreset-cast-") + kind });
};
for (const kind of ["uncontested", "targeted", "contested"]) {
	let n = `custom ${kind}`;
	run("manual", kind, { spell_element_mdr: "Fire", spell_element2_mdr: "Cold", spell_soak_ignore_mdr: "2 Physical" });
	has(n, "{{damagetype=(Fire)}}"); has(n, "{{damage2label=^{spell_damage2-u} (Cold)}}"); has(n, "{{soakignore=2 Physical}}");
	run("manual", kind, { spell_element_mdr: "  " });
	not(n + " blank", "damagetype"); not(n + " blank", "soakignore"); has(n + " blank", "{{damage2label=^{spell_damage2-u}}}");
	run("manual", kind, { spell_soak_ignore_mdr: "1}} {{evil=x" });
	not(n + " braces", "{{evil");
	n = `preset ${kind}`;
	run("preset", kind, { spellpreset_element_mdr: "Arcane", spellpreset_soak_ignore_mdr: "All Physical" });
	has(n, "{{damagetype=(Arcane)}}"); has(n, "{{soakignore=All Physical}}");
	run("preset", kind, { spellpreset_element_mdr: "", spellpreset_soak_ignore_mdr: "" });
	not(n + " blank", "damagetype"); not(n + " blank", "soakignore");
}
for (const t of ["coc-dice-roll", "coc-attack-1-noimpale"]) {
	const a = html.indexOf(`<rolltemplate class="sheet-rolltemplate-${t}"`), body = html.slice(a, html.indexOf("</rolltemplate>", a));
	for (const k of ["{{#damagetype}}", "{{#soakignore}}"]) if (!body.includes(k)) fails.push(`${t} has no ${k} section`);
}
if (fails.length) { console.log(`FAIL — ${fails.length}:`); fails.forEach((f) => console.log("   " + f)); process.exit(1); }
console.log("PASS — spell roll fields");
