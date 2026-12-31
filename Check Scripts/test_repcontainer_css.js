#!/usr/bin/env node
/*
 * Ghost of Arcadia — repeating rows and gear headers are styled where Roll20 draws them (Todo 177, 2026-12-30).
 *
 * Roll20 keeps a repeating section's <fieldset class="repeating_x"> in the page as a hidden template and draws its rows in
 * a .repcontainer[data-groupname="repeating_x"], so a selector through .repeating_x styles nothing on screen. Todo 177
 * found twenty such selectors: the Med-Tech, strain compound and pharmaceutical Use buttons stayed 24px wide over a 41px
 * box, and the Lifestyle rows never took the Residence row's cell colour. This test holds what that item built:
 *
 *   H  every header inside a Gear tab section (.sheet-gear-collapsible), and the Weapons, Armor, OmniDeck,
 *      Programs and Inventory headers and the vehicle stat panel's header row, is in the house header rule and its
 *      .flex-cell rule, so it draws bold, centred and in the header colours; the Inventory header keeps its Scene and
 *      Session column colours; the Entertainment Price label is reset to the header size; the six Cybertech section
 *      header rows take the header colour on the row itself, so a row whose columns stop short still fills the width
 *   U  the five Use buttons are full-size overlays through their .repcontainer
 *   L  the Safehouse, Lifestyle Feature and Amenity cells take the input colours, and the Feature and Amenity readouts
 *      0.85em, through their .repcontainer
 *   D  no selector reaches through a .repeating_ class: the fieldset itself is styled only by the shared
 *      fieldset[class^="repeating_"] reset, and rows through their .repcontainer
 *
 * Usage: node test_repcontainer_css.js ghost_of_arcadia.html
 */
const fs = require("fs"), nodePath = require("path");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const raw = fs.readFileSync(htmlPath, "utf8");
const css = fs.readFileSync(nodePath.join(nodePath.dirname(htmlPath), "ghost_of_arcadia.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const markup = raw.slice(0, raw.indexOf('<script type="text/worker">')).replace(/<!--[\s\S]*?-->/g, "");
const P = ".ui-dialog .tab-content .charsheet ";
const rules = [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].map((m) => ({ sels: m[1].split(",").map((x) => x.trim().replace(/\s+/g, " ")), decl: new Set(m[2].split(";").map((x) => x.trim().replace(/\s+/g, " ")).filter(Boolean)) }));
const fails = [];
const check = (name, ok) => { if (!ok) fails.push(name); };
const ruleWith = (sel) => rules.filter((r) => r.sels.includes(sel));

/* H. Headers. */
const gearHeaders = new Set();
{
	const re = /<(\/?)div\b([^>]*)>/g, stack = [];
	let m;
	while ((m = re.exec(markup))) {
		if (m[1]) { stack.pop(); continue; }
		const cls = (m[2].match(/class="([^"]*)"/) || [])[1] || "";
		const h = cls.match(/\bsheet-[a-z-]+-header\b/);
		if (h && stack.some((c) => /\bsheet-gear-collapsible\b/.test(c))) gearHeaders.add(h[0]);
		if (!/\/\s*$/.test(m[2])) stack.push(cls);
	}
}
check("H0 the markup has gear headers inside .sheet-gear-collapsible sections", gearHeaders.size >= 18);
const houseHeaders = [ ...gearHeaders, "sheet-weapon-header", "sheet-armor-header", "sheet-omnideck-header", "sheet-program-header", "sheet-inventory-item-header", "sheet-inventory-item-appl-header", "sheet-vehicle-stat-head" ];
const headRule = rules.find((r) => r.sels.includes(`${P}.sheet-weapon-header`) && r.decl.has("font-weight: bold"));
const cellRule = rules.find((r) => r.sels.includes(`${P}.sheet-weapon-header .flex-cell`) && r.decl.has("text-align: center"));
check("H1 the house header rule (bold, header colours) and its .flex-cell rule (centred) exist", !!headRule && !!cellRule && headRule.decl.has("background-color: var(--cs_btn_inactive_bg)") && cellRule.decl.has("background-color: var(--cs_btn_inactive_bg)"));
houseHeaders.forEach((h) => {
	check(`H2 .${h} is in the house header rule`, !!headRule && headRule.sels.includes(`${P}.${h}`));
	check(`H3 .${h} .flex-cell is in the house header cell rule`, !!cellRule && cellRule.sels.includes(`${P}.${h} .flex-cell`));
});
[ [ "scene", "active" ], [ "session", "session" ] ].forEach(([ k, v ]) => {
	const r = ruleWith(`${P}.sheet-inventory-item-appl-header .item-appl-uses-${k}`);
	check(`H4 the Inventory header keeps its ${k} column colours`, r.length === 1 && r[0].sels.includes(`${P}.sheet-inventory-item-appl-header .item-appl-used-${k}`) && r[0].decl.has(`background-color: var(--cs_btn_${v}_bg)`));
});
check("H5 the Entertainment header cells are reset to the header size", ruleWith(`${P}.sheet-entertainment-header .flex-cell`).some((r) => r.decl.has("font-size: inherit")));
[ "cos", "int", "limb", "neu", "opt", "aud" ].forEach((h) => {
	check(`H6 the Cybertech .sheet-cw-${h}-header row takes the header colour across its width`, ruleWith(`${P}.sheet-cybertech .sheet-cw-${h}-header`).some((r) => r.decl.has("background-color: var(--cs_section_head_bg_color)")));
});

/* U. Use buttons. */
const useSel = (s) => `${P}.repcontainer[data-groupname="repeating_${s}"] .sheet-val-roll-static button[type="roll"].new-roll`;
/* The Med-Tech gear and both Strain Compound sections took an action button over a label in Todo 69 (2026-12-31); test_gear_use.js holds that layout. */
[ "medtechmanual", "pharmagear" ].forEach((s) => {
	const r = ruleWith(useSel(s));
	check(`U1 the ${s} Use button is a full-size overlay through its .repcontainer`, r.some((x) => [ "width: 100%", "height: 100%", "position: absolute", "top: 0", "left: 0" ].every((d) => x.decl.has(d))));
});

/* L. Lifestyle rows. */
[ "lifestylefeatures", "lifestyleamenities", "safehouses" ].forEach((s) => {
	const r = ruleWith(`${P}.repcontainer[data-groupname="repeating_${s}"] .flex-cell`);
	check(`L1 the ${s} cells take the input colours through their .repcontainer`, r.some((x) => x.decl.has("background-color: var(--cs_input_bg)") && x.decl.has("color: var(--cs_input_text)") && x.sels.includes(`${P}.sheet-ls-residence-row .flex-cell`)));
});
[ "lifestylefeatures", "lifestyleamenities" ].forEach((s) => {
	const r = ruleWith(`${P}.repcontainer[data-groupname="repeating_${s}"] .flex-cell span`);
	check(`L2 the ${s} readouts are 0.85em through their .repcontainer`, r.some((x) => x.decl.has("font-size: 0.85em")));
});

/* D. No selector through the hidden fieldset. */
const dead = [];
rules.forEach((r) => r.sels.forEach((s) => { if (/\.repeating_[a-z0-9_-]/i.test(s)) dead.push(s.replace(P, "")); }));
check(`D1 no selector reaches through a .repeating_ class, which matches only the hidden fieldset template (point it at the .repcontainer): ${dead.slice(0, 4).join("; ")}`, dead.length === 0);

if (fails.length) { console.log(`FAIL test_repcontainer_css (${fails.length})`); fails.forEach((f) => console.log("  " + f)); process.exit(1); }
console.log("PASS test_repcontainer_css");
