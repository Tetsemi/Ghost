#!/usr/bin/env node
/*
 * Ghost of Arcadia — one collapse rule for every tab (design reuse review D6, 2026-12-22).
 *
 * A collapsible section is a .sheet-top-collapse checkbox, an h4 holding a .sheet-top-collapse-hit label, and a
 * .sheet-section-body, all siblings. One pair of rules hides the body and turns the control to "+" when the box is
 * ticked. It replaced eight tab-scoped copies, which had missed the Vehicles tab. This test fails if a tab-scoped copy
 * comes back, if a collapse checkbox is built in a shape the shared rule does not reach, or if another rule would beat
 * the shared one on a section body (the ancestry and career tiers give their bodies display: flex).
 *
 * Usage: node test_collapse.js ghost_of_arcadia.html
 */
const fs = require("fs"), nodePath = require("path");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const raw = fs.readFileSync(htmlPath, "utf8");
const css = fs.readFileSync(nodePath.join(nodePath.dirname(htmlPath), "ghost_of_arcadia.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const markup = raw.slice(0, raw.indexOf('<script type="text/worker">')).replace(/<!--[\s\S]*?-->/g, "");
const fails = [];
const rules = [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].map((m) => ({ sels: m[1].split(",").map((x) => x.trim().replace(/\s+/g, " ")), body: m[2] }));

/* 1. The shared pair exists, and no other rule collapses a .sheet-top-collapse except the top two-column block. */
const BODY = ".ui-dialog .tab-content .charsheet .sheet-tab-content input.sheet-top-collapse:checked ~ .sheet-section-body";
const HIT  = ".ui-dialog .tab-content .charsheet .sheet-tab-content input.sheet-top-collapse:checked ~ h4 .sheet-top-collapse-hit::after";
if (!rules.some((r) => r.sels.includes(BODY) && /display:\s*none/.test(r.body))) fails.push("the shared rule that hides a ticked section's body is missing");
if (!rules.some((r) => r.sels.includes(HIT) && /content:\s*"\+"/.test(r.body))) fails.push("the shared rule that shows + on a ticked section is missing");
rules.forEach((r) => r.sels.forEach((sel) => {
	if (!/input\.sheet-top-collapse:checked/.test(sel) || sel === BODY || sel === HIT || /\.sheet-top-2col /.test(sel)) return;
	fails.push(`a separate collapse rule: ${sel.slice(-110)}`);
}));

/* 2. Every collapse checkbox has the shape the shared rule reaches: inside a tab, with a sibling h4 holding the
      control and a sibling .sheet-section-body. The top two-column block is the one exception. */
const boxes = [...markup.matchAll(/<input type="checkbox" class="sheet-top-collapse[^"]*"[^>]*name="(attr_[^"]+)"[^>]*\/?>/g)];
if (boxes.length < 200) fails.push(`only ${boxes.length} collapse checkboxes found; the markup scan is broken`);
for (const b of boxes) {
	if (b[1] === "attr_top_collapse") continue;
	const after = markup.slice(b.index + b[0].length, b.index + b[0].length + 1500);
	if (!/^\s*<h4\b[^>]*>[\s\S]*?<label class="sheet-top-collapse-hit"[\s\S]*?<\/h4>\s*<div class="sheet-section-body\b/.test(after)) fails.push(`${b[1]}: not followed by its h4 control and .sheet-section-body`);
	const before = markup.slice(0, b.index);
	if (before.lastIndexOf('<div class="sheet-tab-content') < 0) fails.push(`${b[1]}: not inside a .sheet-tab-content`);
}

/* 3. No rule that sets display on a .sheet-section-body is as specific as the shared one. */
const spec = (sel) => {
	const s = sel.replace(/::[\w-]+/g, "");
	const ids = (s.match(/#[\w-]+/g) || []).length;
	const cls = (s.match(/\.[\w-]+|\[[^\]]+\]|:(?!:)[\w-]+(?:\([^)]*\))?/g) || []).length;
	const el  = (s.match(/(?:^|[\s>+~])([a-z][a-z0-9]*)/g) || []).length;
	return ids * 10000 + cls * 100 + el;
};
const shared = spec(BODY);
rules.forEach((r) => r.sels.forEach((sel) => {
	/* The Ancestry tab's Path view (Todo 101) lays every tier body out as contents, so a collapsed tier's rows still show under
	   their paths; tier collapse applies to the tier view only, and paths have their own collapse boxes. */
	if (sel === BODY || !/\.sheet-section-body$/.test(sel) || !/\bdisplay\s*:/.test(r.body) || /sheet-summary-toggle|\.sheet-top-2col |sheet-ancestry-path-toggle:checked/.test(sel)) return;
	if (spec(sel) >= shared) fails.push(`${sel.slice(-100)} would override the shared collapse rule`);
}));

if (fails.length) { console.log("FAIL\n  " + fails.join("\n  ")); process.exit(1); }
console.log(`PASS — one collapse rule reaches all ${boxes.length - 1} tab sections`);
