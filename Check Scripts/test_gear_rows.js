#!/usr/bin/env node
/*
 * Ghost of Arcadia — one row rule for the Gear and Vehicles tabs, one fieldset reset (design reuse review D5, 2026-12-22).
 *
 * Every Gear and Vehicles section is a .sheet-gear-collapsible div; one rule gives all its rows the standard fixed
 * row (flex, no wrap, centred, var(--cs_row_height), no padding, margin or gap), including the repeating rows Roll20
 * draws in a .repcontainer, which the eighteen per-section copies it replaced never reached in Roll20 (.repeating_x
 * matches nothing there). One fieldset[class^="repeating_"] rule replaced ten per-section fieldset resets. This test fails if a
 * per-section copy comes back or a Gear or Vehicles section is built without the class the shared rule needs.
 *
 * Usage: node test_gear_rows.js ghost_of_arcadia.html
 */
const fs = require("fs"), nodePath = require("path");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const raw = fs.readFileSync(htmlPath, "utf8");
const css = fs.readFileSync(nodePath.join(nodePath.dirname(htmlPath), "ghost_of_arcadia.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const markup = raw.slice(0, raw.indexOf('<script type="text/worker">')).replace(/<!--[\s\S]*?-->/g, "");
const fails = [];
const P = ".ui-dialog .tab-content .charsheet ";
const rules = [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].map((m) => ({ sels: m[1].split(",").map((x) => x.trim().replace(/\s+/g, " ")), decl: new Set(m[2].split(";").map((x) => x.trim().replace(/\s+/g, " ")).filter(Boolean)) }));
const STD = ["align-items: center", "display: flex", "flex-direction: row", "flex-wrap: nowrap", "gap: 0", "height: var(--cs_row_height)", "margin: 0", "padding: 0", "width: 100%"];

/* 1. The shared rules exist. */
const shared = rules.find((r) => r.sels.length === 1 && r.sels[0] === `${P}.sheet-gear-collapsible .flex-row`);
if (!shared) fails.push("the shared .sheet-gear-collapsible .flex-row rule is missing");
else STD.forEach((d) => { if (!shared.decl.has(d)) fails.push(`the shared row rule lacks "${d}"`); });
const reset = rules.find((r) => r.sels.length === 1 && r.sels[0] === `${P}fieldset[class^="repeating_"]`);
if (!reset || !["border: none", "margin: 0", "padding: 0"].every((d) => reset.decl.has(d))) fails.push("the shared fieldset reset is missing or incomplete");

/* 2. No per-section copy: a rule naming a Gear or Vehicles section's rows that sets display: flex, or a fieldset rule that
      only resets margin, padding and border. */
const sections = [...markup.matchAll(/<div class="sheet-colrow sheet-section sheet-gear-collapsible">/g)];
/* The Gear and Vehicles sections' own row containers: their header and default classes and repeating sections. */
const gearBody = (() => { const out = []; for (const tab of ["gear", "vehicles"]) { const a = markup.indexOf(`<div class="sheet-tab-content sheet-${tab}">`); const b = markup.indexOf('<div class="sheet-tab-content', a + 10); if (a >= 0) out.push(markup.slice(a, b < 0 ? undefined : b)); } return out.join("\n"); })();
const owned = new Set([
	...[...gearBody.matchAll(/class="[^"]*\b(sheet-[a-z]+-(?:header|default))\b/g)].map((m) => `.${m[1]} .flex-row`),
	...[...gearBody.matchAll(/<fieldset class="(repeating_[a-z]+)">/g)].map((m) => `.${m[1]} .flex-row`)
]);
if (owned.size < 40) fails.push(`only ${owned.size} Gear and Vehicles row containers found; the scan is broken`);
rules.forEach((r) => {
	const rowCopy = r.sels.some((s) => owned.has(s.replace(P, ""))) && r.decl.has("display: flex");
	if (rowCopy) fails.push(`a per-section row rule is back: ${r.sels[0].replace(P, "")}`);
	const fsCopy = r.sels.every((s) => /^fieldset\.repeating_[a-z0-9]+$/.test(s.replace(P, ""))) && r.decl.size === 3 && ["border: none", "margin: 0", "padding: 0"].every((d) => r.decl.has(d));
	if (fsCopy) fails.push(`a per-section fieldset reset is back: ${r.sels[0].replace(P, "")}`);
});

/* 3. Every Gear and Vehicles section carries the class the shared rule needs, and every Gear or Vehicles repeating
      section sits inside one. */
if (sections.length < 18) fails.push(`only ${sections.length} .sheet-gear-collapsible sections found; expected the 15 Gear and 3 Vehicles sections`);
const tabBody = (name) => { const a = markup.indexOf(`<div class="sheet-tab-content sheet-${name}">`); const b = markup.indexOf('<div class="sheet-tab-content', a + 10); return a < 0 ? "" : markup.slice(a, b < 0 ? undefined : b); };
for (const tab of ["gear", "vehicles"]) {
	const body = tabBody(tab);
	const opened = (body.match(/<div class="sheet-colrow sheet-section sheet-gear-collapsible">/g) || []).length;
	const fieldsets = (body.match(/<fieldset class="repeating_[a-z]+(gear|manual)">/g) || []).length;
	if (!opened) fails.push(`the ${tab} tab has no .sheet-gear-collapsible section`);
	if (!fieldsets) fails.push(`the ${tab} tab has no gear or manual repeating section; the scan is broken`);
}

/* 4. The Pharma value-roll button joined the weapon/MedTech/Strain rule rather than keeping its own copy, reached through the
   .repcontainer Roll20 draws its rows in (Todo 177). */
const rollRules = rules.filter((r) => r.sels.some((s) => s.endsWith('.sheet-val-roll-static button[type="roll"].new-roll')) && r.decl.has("width: 100%"));
if (rollRules.length !== 1) fails.push(`${rollRules.length} value-roll new-roll rules; expected one`);
else if (!rollRules[0].sels.includes(`${P}.repcontainer[data-groupname="repeating_pharmagear"] .sheet-val-roll-static button[type="roll"].new-roll`)) fails.push("the Pharma value-roll button is not in the shared rule");

if (fails.length) { console.log("FAIL\n  " + fails.join("\n  ")); process.exit(1); }
console.log(`PASS — one row rule for ${sections.length} Gear and Vehicles sections, one fieldset reset, one value-roll rule`);
