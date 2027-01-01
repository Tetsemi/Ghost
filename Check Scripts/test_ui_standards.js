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
console.log("PASS — UI standards: the Cybertech checkboxes at the 13px box in their 24px column, the vehicle weapon bubble on the sheet, the vehicle weapon row at the sheet's text size with labels and details");
