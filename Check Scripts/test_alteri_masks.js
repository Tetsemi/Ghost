#!/usr/bin/env node
/* Alteri Prepared Masks: runs the sheet's own Mask worker against stubbed Roll20 globals.
   usage: node "Check Scripts/test_alteri_masks.js" ghost_of_arcadia.html [ghost_of_arcadia.css] */
const fs = require("fs"), vm = require("vm"), path = require("path");
const file = process.argv[2], cssFile = process.argv[3] || path.join(path.dirname(file), "ghost_of_arcadia.css");
const html = fs.readFileSync(file, "utf8").replace(/\r/g, ""), css = fs.readFileSync(cssFile, "utf8").replace(/\r/g, "");
const tj = JSON.parse(fs.readFileSync(path.join(path.dirname(file), "translation.json"), "utf8"));
const a = html.indexOf("/* ===== Alteri Prepared Masks ====="), b = html.indexOf('on("clicked:repeating_spellpreset:spellpresetadvanced"');
if (a < 0 || b < a) { console.log("FAIL Mask worker block not found"); process.exit(1); }
let attrs = {}, rows = {}, lag = false, snapshot = null, handlers = {}, n = 0;
const clone = (o) => JSON.parse(JSON.stringify(o));
const env = {
	debug_on_trace: false,
	dbgStart: () => {}, dbgTrace: () => {}, dbgValue: () => {}, dbgWatch: () => {}, dbgValuesOn: () => false,
	uniqueRowId: () => `-NewRow${++n}`,
	on: (ev, fn) => ev.split(" ").forEach(e => (handlers[e] = handlers[e] || []).push(fn)),
	getSectionIDs: (s, cb) => cb([...((lag ? snapshot : rows)[s.replace("repeating_", "")] || [])]),
	getAttrs: (keys, cb) => cb(Object.fromEntries(keys.filter(k => k in attrs).map(k => [k, attrs[k]]))),
	setAttrs: (w, o, cb) => {
		for (const [k, v] of Object.entries(w)) {
			const m = k.match(/^repeating_([a-z]+)_([^_]+)_/);
			if (m && !(rows[m[1]] = rows[m[1]] || []).includes(m[2])) rows[m[1]].push(m[2]);
			attrs[k] = v;
		}
		if (cb) cb();
	},
	removeRepeatingRow: (p) => {
		const [, s, id] = p.match(/^repeating_([a-z]+)_([^_]+)$/);
		rows[s] = (rows[s] || []).filter(x => x !== id);
		Object.keys(attrs).filter(k => k.startsWith(p + "_")).forEach(k => delete attrs[k]);
	},
};
vm.createContext(env);
vm.runInContext(html.slice(a, b) + "\nthis.__sync = syncAlteriMasks;", env);
const fire = (ev, info = {}) => (handlers[ev] || []).forEach(f => f(info));
const P = "alterimasks", M = "alterimasksmem";
const add = (s, id, name) => { (rows[s] = rows[s] || []).push(id); Object.assign(attrs, { [`repeating_${s}_${id}_amask_name`]: name, [`repeating_${s}_${id}_amask_notes`]: name + " notes" }); };
const names = (s) => (rows[s] || []).map(id => attrs[`repeating_${s}_${id}_amask_name`]).sort().join(",");
const idOf = (s, name) => rows[s].find(id => attrs[`repeating_${s}_${id}_amask_name`] === name);
/* Roll20 reports a click's source attribute in lowercase; getSectionIDs does not. */
const click = (s, btn, name) => fire(`clicked:repeating_${s}:${btn}`, { sourceAttribute: `repeating_${s}_${idOf(s, name).toLowerCase()}_${btn}` });
const worn = () => (rows[P] || []).filter(id => attrs[`repeating_${P}_${id}_amask_worn`] === "1").map(id => attrs[`repeating_${P}_${id}_amask_name`]).join(",");
let fails = 0, checks = 0;
const eq = (label, got, want) => { checks++; if (String(got) !== String(want)) { fails++; console.log(`FAIL ${label}: got ${got}, want ${want}`); } };
const talents = (...keys) => { ["second_skin", "seamless_transition", "fluid_identity", "many_lives_one_self"].forEach(k => attrs[`alteri_${k}`] = keys.includes(k) ? "1" : "0"); fire("change:alteri_fluid_identity"); };

env.__sync();
eq("open: base capacity", attrs.alteri_mask_cap, 2);
eq("open: empty count", attrs.alteri_mask_count, 0);
eq("open: tier 0", attrs.alteri_mask_tier, 0);
add(M, "-Dock", "Dock"); add(M, "-Sorel", "Sorel");
click(M, "mask-prepare", "Dock"); click(M, "mask-prepare", "Sorel");
eq("prepare under capacity", names(P), "Dock,Sorel");
eq("prepare under capacity: remembered empty", names(M), "");
eq("notes survive a move", attrs[`repeating_${P}_${idOf(P, "Dock")}_amask_notes`], "Dock notes");
/* Kameron, 2026-12-27 (Todo 59): no Generic or Specific type; a move carries only the name and notes, and the markup has no type select */
eq("no type field is carried by a move", attrs[`repeating_${P}_${idOf(P, "Dock")}_amask_type`], undefined);
eq("the Mask rows have no Generic or Specific select", /attr_amask_type|alteri_mask_(generic|specific)-u/.test(html), false);
eq("count 2", attrs.alteri_mask_count, 2);
click(P, "mask-wear", "Dock");
eq("wear", worn(), "Dock");
add(M, "-Vale", "Vale");
click(M, "mask-prepare", "Vale");
eq("at capacity: picking", attrs.alteri_mask_picking, 1);
eq("at capacity: nothing moved", names(P), "Dock,Sorel");
fire("clicked:alteri-mask-cancel");
eq("cancel: picking off", attrs.alteri_mask_picking, 0);
eq("cancel: Vale still remembered", names(M), "Vale");
eq("cancel: Dock still worn", worn(), "Dock");
click(M, "mask-prepare", "Vale"); click(P, "mask-replace", "Dock");
eq("replace: prepared", names(P), "Sorel,Vale");
eq("replace: remembered", names(M), "Dock");
eq("replace: replaced notes intact", attrs[`repeating_${M}_${idOf(M, "Dock")}_amask_notes`], "Dock notes");
eq("replace: nothing worn", worn(), "");
eq("replace: picking off", attrs.alteri_mask_picking, 0);
click(P, "mask-wear", "Sorel"); click(P, "mask-wear", "Vale");
eq("only one worn", worn(), "Vale");
click(P, "mask-drop", "Vale");
eq("drop", worn(), "");
eq("drop keeps it prepared", attrs.alteri_mask_count, 2);
talents("second_skin");
eq("T1 capacity", attrs.alteri_mask_cap, 4); eq("T1 tier", attrs.alteri_mask_tier, 1);
talents("second_skin", "seamless_transition");
eq("T2 capacity", attrs.alteri_mask_cap, 4); eq("T2 tier", attrs.alteri_mask_tier, 2);
talents("second_skin", "seamless_transition", "fluid_identity");
eq("T3 capacity", attrs.alteri_mask_cap, 8); eq("T3 tier", attrs.alteri_mask_tier, 3);
["A", "B", "C"].forEach(x => { add(M, `-${x}`, x); click(M, "mask-prepare", x); });
eq("five prepared", attrs.alteri_mask_count, 5);
talents("second_skin", "seamless_transition");
eq("over capacity flag", attrs.alteri_mask_over, 1);
eq("over capacity: nothing removed", names(P), "A,B,C,Sorel,Vale");
click(M, "mask-prepare", "Dock");
eq("over capacity: prepare blocked", names(M), "Dock");
eq("over capacity: no picker", attrs.alteri_mask_picking, 0);
click(P, "mask-unprepare", "A");
eq("back to 4: red clears", attrs.alteri_mask_over, 0);
eq("back to 4: count", attrs.alteri_mask_count, 4);
click(M, "mask-prepare", "Dock");
eq("back to 4: prepare opens picker", attrs.alteri_mask_picking, 1);
const gone = idOf(M, "Dock");
env.removeRepeatingRow(`repeating_${M}_${gone}`);
fire(`remove:repeating_${M}`, { sourceAttribute: `repeating_${M}_${gone.toLowerCase()}` });
eq("deleting the pending row closes the picker", attrs.alteri_mask_picking, 0);
talents("second_skin", "seamless_transition", "fluid_identity", "many_lives_one_self");
eq("T4 capacity", attrs.alteri_mask_cap, 8); eq("T4 tier", attrs.alteri_mask_tier, 4);
attrs.alteri_mask_tell = "silver fleck"; click(P, "mask-wear", "Vale");
env.__sync();
eq("reopen keeps worn", worn(), "Vale");
eq("reopen keeps tell", attrs.alteri_mask_tell, "silver fleck");
/* Roll20 can keep listing a removed row, and not yet list a new one. */
snapshot = clone(rows); lag = true;
const before = +attrs.alteri_mask_count;
click(P, "mask-unprepare", "B");
eq("lagging getSectionIDs: count is still right", attrs.alteri_mask_count, before - 1);
lag = false;

/* wiring */
const open = html.slice(html.indexOf("const afterAllSets = () => {"));
eq("on-open call site", /^\s*syncAlteriMasks\(\);/m.test(open.slice(0, 6000)), true);
const acts = [...html.matchAll(/name="act_((?:alteri-)?mask-[^"]*)"/g)].map(m => m[1]);
eq("six action buttons", acts.length, 6);
eq("no underscores in button names", acts.some(x => x.includes("_")), false);
acts.forEach(x => eq(`handler for ${x}`, Object.keys(handlers).some(h => h.startsWith("clicked:") && h.endsWith(x)), true));
const p0 = html.indexOf('<div class="sheet-amask-panel">'), markup = html.slice(p0, html.indexOf('<!-- Draevi', p0));
eq("no filter words in panel markup", (markup.match(/data:|eval|cookie|window|parent|\bthis\b|behaviou?r|expression|moz-binding/i) || ["none"])[0], "none");
const rules = css.slice(css.indexOf("/* === Alteri Prepared Masks === */")).split("\n").filter(l => l.includes("sheet-amask"));
const sec = html.slice(html.indexOf('<div class="sheet-racial-traits sheet-amask-section">'), p0);
eq("Masks section has the standard collapsible header", /class="sheet-top-collapse" id="sheet-ancestry-alteri-masks"[\s\S]*<h4 class="sheet-section-head">[\s\S]*for="sheet-ancestry-alteri-masks"[\s\S]*<div class="sheet-section-body">/.test(sec), true);
eq("rules toggle has a closed indicator", css.includes('.sheet-amask-rules summary::after { content: "+";'), true);
eq("rules toggle has an open indicator", css.includes('.sheet-amask-rules[open] summary::after'), true);
const headAt = markup.indexOf('<div class="sheet-amask-head">'), timesAt = markup.indexOf('<div class="sheet-amask-times">');
eq("prep times sit inside the head row", headAt >= 0 && timesAt > headAt && !markup.slice(headAt, timesAt).includes("</div>"), true);
for (let t = 0; t < 5; t++) eq(`prep-time selector for tier ${t} follows the markup`, css.includes(`sheet-amask-tier-flag[value="${t}"] ~ .sheet-amask-head .sheet-amask-times span.sheet-amask-t${t}`), true);
eq("Mask buttons pair the inactive background with the inactive text color", /button\.sheet-amask-btn \{[^}]*color: var\(--cs_btn_inactive_text\); background: var\(--cs_btn_inactive_bg\);/.test(css), true);
/* The rules text follows the talents: one variant of each of paragraphs 1-3 per tier. */
["a", "b", "b", "c", "c"].forEach((v, t) => eq(`rules variant for tier ${t}`, css.includes(`sheet-amask-tier-flag[value="${t}"] ~ .sheet-amask-rules p.sheet-amask-rv.sheet-amask-rv-${v}`), true));
const says = { a: [/maintain two /, /through ten /, /spend ten minutes practicing/], b: [/maintain four /, /through five /, /spend five uninterrupted minutes practicing/], c: [/maintain eight /, /through one uninterrupted minute /, /observation also satisfies the practice/] };
for (const [v, res] of Object.entries(says)) res.forEach((re, i) => eq(`rules paragraph ${i + 1}${v}`, re.test(tj[`alteri_mask_rules_${i + 1}${v}-u`]), true));
const bare = css.replace(/\/\*[\s\S]*?\*\//g, "");
eq("Mask CSS is live, not inside a comment", bare.includes('.sheet-amask-panel input.sheet-amask-picking-flag[value="1"]') && bare.includes(".sheet-amask-panel { display: flex"), true);
eq("no position in Mask CSS", rules.some(l => /[{;]\s*position\s*:/.test(l)), false);
const keys = [...markup.matchAll(/data-i18n(?:-placeholder)?="([^"]+)"/g)].map(m => m[1]);
keys.forEach(k => eq(`translation key ${k}`, k in tj, true));
console.log(fails ? `${fails} of ${checks} checks FAILED` : `test_alteri_masks: all ${checks} checks passed`);
process.exit(fails ? 1 : 0);
