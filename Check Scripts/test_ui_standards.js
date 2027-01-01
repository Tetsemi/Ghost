#!/usr/bin/env node
/* test_ui_standards.js — UI elements held to the sheet's standard sizes and placements (Todo 195, 2027-01-01; item 196 is the wider review).
 *
 *   C  checkbox  the Cybertech checkboxes (the mod rows' E boxes, the Tech/Cyber Show Mod boxes) are the sheet's 13px box, with margins that
 *                keep their 24px column, and the rule sets them after, and more specifically than, the 24px column rules
 *   B  bubble    a bubble in a row's last cell opens from the cell's right edge (the vehicle weapon Traits cell, Todo 194)
 *   V  vehicle   the Vehicle-Mounted Weapons row (Todo 194 sandbox, Kameron 2027-01-01): its cells at the sheet's text size (no x-small), its
 *      weapons   values shown as labels (the traits through traitLabelMap, every target, mount, shots note and fitting vehicle through a
 *                translation key), and its Traits / Effect bubble holding the weapon's details, never its name. Runs the apply function.
 *                A cell that can cut its text with an ellipsis opens its own bubble with the full text: the Target cell holds the targets,
 *                and no CSS rule cuts that bubble to one line (Kameron, 2027-01-01). The bubble shows no mod slots: no mod fits a vehicle
 *                weapon, and Volume II gives mounted weapons Hardpoints instead (Kameron, 2027-01-01, item 63).
 *   E  effect    a Gear Effect cell shows a short summary and its bubble the full text (Kameron, 2027-01-01, Todo 193): every entry of the
 *      cells     15 Gear sections with an Effect cell has an effect_short_key that resolves, differs from its full text and is shorter; the
 *                preset fields write the summary to the cell's attr and the full text to the bubble's; every preview span names the summary
 *                attr and every bubble the full one. measure_effect_summaries.js checks in Chrome that each summary fits its cell.
 *
 * Static: it reads the CSS text. measure_tooltip_bubbles.js and the checkbox render of Todo 195 check the drawn sizes in Chrome, outside
 * the gate.
 *
 * Usage: node test_ui_standards.js ghost_of_arcadia.html
 */
const fs = require("fs");
const nodePath = require("path");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const css = fs.readFileSync(nodePath.join(nodePath.dirname(htmlPath), "ghost_of_arcadia.css"), "utf8").replace(/\r/g, "").replace(/\/\*[\s\S]*?\*\//g, "");
const html = fs.readFileSync(htmlPath, "utf8");
const TR = JSON.parse(fs.readFileSync(nodePath.join(nodePath.dirname(htmlPath), "translation.json"), "utf8"));
const fails = [];
const check = (name, ok, detail) => { if (!ok) fails.push(`${name}${detail ? ` — ${detail}` : ""}`); };
const rule = (sel) => { const i = css.indexOf(sel); if (i < 0) return null; const a = css.indexOf("{", i), b = css.indexOf("}", a); return { at: i, body: css.slice(a + 1, b) }; };

/* ── C. checkboxes ── */
const box = rule(".sheet-cybertech input.cw-mod-toggle,\n.ui-dialog .tab-content .charsheet .sheet-cybertech input.ct-mod-checkbox {");
check("C1 the Cybertech checkbox rule", !!box);
if (box) {
	for (const d of [ "flex: 0 0 13px;", "height: 13px;", "width: 13px;", "margin: 0 5.5px;" ]) check(`C2 it sets ${d}`, box.body.includes(d));
	const col = css.indexOf(".sheet-cybertech .cw-mod-toggle       { flex: 0 0 24px;");
	const ctcol = css.indexOf(".sheet-cybertech .ct-mod-checkbox { flex: 0 0 24px; }");
	check("C3 the 24px columns stay", col > 0 && ctcol > 0);
}
check("C4 no other Cybertech checkbox size", !/\.sheet-cybertech input\.ct-mod-checkbox \{\s*height: 14px;/.test(css));

/* ── B. bubbles ── */
const vw = rule(".vweapon-traits .sheet-tooltip-bubble {");
check("B1 the vehicle weapon bubble opens from the right edge", vw && /left: auto;/.test(vw.body) && /right: 0;/.test(vw.body));

/* ── E. Gear Effect cells: a summary in the cell, the full text in the bubble ── */
{
	const SECTIONS = [ "arcanesupply", "bots", "bypass", "clothing", "comms", "disguise", "drones", "entertainment", "medtech", "omnidevice", "pharma", "strain", "surveillance", "survival", "utility" ];
	const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
	Object.assign(globalThis, { on() {}, getAttrs: (k, cb) => cb({}), setAttrs: () => {}, getSectionIDs: (s, cb) => cb([]), getTranslationByKey: (k) => TR[k] });
	const log = console.log; console.log = () => {};
	let G = null;
	try { G = new Function(worker + "\nreturn { gearPresetSections };")().gearPresetSections; } finally { console.log = log; }
	const attrOf = (s, kind) => (s === "medtech" || s === "strain" || s === "pharma")
		? (kind === "preview" ? `${s}_effect_preview_mdr` : (s === "pharma" ? "pharma_effect_full_mdr" : `${s}_effect_mdr`))
		: (kind === "preview" ? `${s}_effect_preview` : `${s}_effect`);
	for (const s of SECTIONS) {
		const g = G && G[s];
		check(`E1 ${s} is a Gear preset section`, !!g);
		if (!g) continue;
		for (const [k, e] of Object.entries(g.map)) {
			const full = TR[e.effect_key], short = TR[e.effect_short_key];
			check(`E1 ${s} ${k}: a summary (effect_short_key) in translation.json`, !!short, e.effect_short_key);
			if (!short) continue;
			check(`E1 ${s} ${k}: the summary is not the full text and is shorter`, short !== full && short.length < full.length, short);
			const f = g.fields(e);
			check(`E2 ${s} ${k}: the cell gets the summary`, f[attrOf(s, "preview")] === short, f[attrOf(s, "preview")]);
			check(`E2 ${s} ${k}: the bubble gets the full text`, f[attrOf(s, "full")] === full, f[attrOf(s, "full")]);
		}
		const empty = g.fields(null);
		check(`E2 ${s}: a cleared row blanks the cell`, empty[attrOf(s, "preview")] === " ");
		const cells = [ ...html.matchAll(new RegExp(`<div class="${s}-effect-preview"><span name="attr_([a-z0-9_]+)"></span></div>`, "g")) ].map((m) => m[1]);
		check(`E3 ${s}: every Effect preview shows the summary`, cells.length > 0 && cells.every((a) => /_effect_preview(_mdr)?$/.test(a)), cells.join(", "));
		const bubbles = [ ...html.matchAll(new RegExp(`<div class="${s}-effect-preview">[\\s\\S]*?<div class="sheet-tooltip-bubble">([\\s\\S]*?)</div>\\s*</div>`, "g")) ]
			.map((m) => (m[1].match(/<span name="attr_([a-z0-9_]+)">/) || [])[1]);
		check(`E4 ${s}: every Effect bubble shows the full text`, bubbles.length === cells.length && bubbles.every((a) => a && !/_preview/.test(a) && a.replace(/[0-9]/, "") === attrOf(s, "full")), bubbles.join(", "));
	}
}

/* ── V. the vehicle weapon row ── */
{
	const row = html.slice(html.indexOf('<fieldset class="repeating_vehicleweapongear">'));
	const cell = row.slice(row.indexOf('<div class="flex-cell vweapon-target">'), row.indexOf('<div class="flex-cell vweapon-traits">'));
	check("V8 the Target cell is a help bubble cell", /sheet-skill-tooltip has-notes/.test(cell) && /sheet-tooltip-bubble"><span name="attr_vweapon_target_full_mdr">/.test(cell), cell.trim().slice(0, 160));
	check("V8 no rule cuts the Target bubble to one line", !/\.vweapon-target span\[name\]/.test(css));
}
for (const c of [ "mode", "mount", "shots", "target", "traits", "damage", "skill" ]) {
	const r = rule(`.charsheet .vweapon-${c} `) || rule(`.charsheet .vweapon-${c}{`);
	check(`V1 the ${c} cell at the sheet's text size`, r && !/font-size/.test(r.body), r ? r.body.trim() : "no rule");
}
{
	const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
	let store = {};
	Object.assign(globalThis, { on() {}, getAttrs: (k, cb) => cb({}), setAttrs: (o) => Object.assign(store, o), getSectionIDs: (s, cb) => cb([]), getTranslationByKey: (k) => TR[k] });
	const log = console.log; console.log = () => {};
	let W = null;
	try { W = new Function(worker + "\nreturn { applyVehicleWeaponPreset, vehicleWeaponsDataMap, traitLabelMap };")(); } finally { console.log = log; }
	check("V2 the worker runs", !!W);
	if (W) {
		for (const [k, d] of Object.entries(W.vehicleWeaponsDataMap)) {
			for (const t of d.traits || []) check(`V3 ${k}: trait ${t} has a label`, !!W.traitLabelMap[t]);
			const need = [ ...(d.target_class || []).map((x) => `vweapon_target_${x}-u`), `vweapon_mount_${d.mount}-u`, ...(d.vehicle_class || []).map((x) => `vweapon_fits_${x}-u`) ];
			if (d.shots_note) need.push(`vweapon_shots_note_${d.shots_note}-u`);
			for (const n of need) check(`V4 ${k}: ${n} in translation.json`, TR[n] !== undefined);
			store = {};
			W.applyVehicleWeaponPreset("", k);
			const shown = [ store.vweapon_mount_display_mdr, store.vweapon_target_display_mdr, store.vweapon_traits_display_mdr, store.vweapon_shots_display_mdr ].join(" ");
			check(`V5 ${k}: no data key shown`, !/_|undefined|-u\b/.test(shown) && !/\b[a-z]{3,}\b/.test(shown.replace(/\band\b|\bvehicle\b/g, "")), shown);
			const eff = store.vweapon_effect_mdr || "";
			check(`V6 ${k}: the bubble holds the details, not the name`, eff !== TR[d.name_key] && eff.includes("Traits:") && eff.includes("Fits:") && !/[{}]/.test(eff), eff);
			check(`V9 ${k}: the bubble shows no mod slots, which no mod can use (item 63)`, !/Mod slots/i.test(eff), eff);
			const tf = store.vweapon_target_full_mdr || "";
			const full = (d.target_class || []).map((x) => TR[`vweapon_target_${x}-u`]).join(", ");
			check(`V7 ${k}: the Target bubble holds the full targets`, tf.includes(full) && !/[{}]/.test(tf), tf);
			check(`V7 ${k}: the targets are in their own bubble, not the Traits one`, !eff.includes("Targets:"), eff);
		}
	}
}

if (fails.length) { console.log(`FAIL - ${fails.length}:`); fails.forEach((f) => console.log(`   ${f}`)); process.exit(1); }
console.log("PASS — UI standards: the Cybertech checkboxes at the 13px box in their 24px column, the vehicle weapon bubble on the sheet, the vehicle weapon row at the sheet's text size with labels and details, every Gear Effect cell a summary with the full text in its bubble");
