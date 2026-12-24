#!/usr/bin/env node
/*
 * Ghost of Arcadia — the main tab bar: six across, three deep, grouped by type (Todo 24 step e, 2026-12-24).
 *
 * Kameron ruled the bar on 2026-12-23, replacing the 2026-12-09 row set: Play, Character, then Assets and records, with
 * Spells last in the Play row so the Mundane hide only shortens it. Each row is its own .sheet-tab-buttons, and the
 * width rule is scoped to .sheet-tab-row, because the career and tracker sub-tab bars share .sheet-tab-buttons.
 *   R  the rows: three .sheet-tab-row bars holding exactly the ruled buttons in the ruled order, each a later sibling of
 *      the tab and Awakened controllers (so their ~ rules reach it; the theme controller sits above the layout and
 *      reaches the bar as a descendant)
 *   L  every tabList entry has one button and every button is in tabList; every button has a rule that lights it
 *   C  the CSS (comments stripped): a .sheet-tab-row button is at most a sixth of its row; the shared button rule keeps
 *      104.75px for the bars that use it; the Spells button still hides for a Mundane character
 *
 * Usage: node test_tab_bar.js ghost_of_arcadia.html [ghost_of_arcadia.css]
 */
const fs = require("fs"), nodePath = require("path");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const cssPath = process.argv[3] || nodePath.join(nodePath.dirname(htmlPath), "ghost_of_arcadia.css");
const html = fs.readFileSync(htmlPath, "utf8").replace(/\r/g, "");
const css = fs.readFileSync(cssPath, "utf8").replace(/\r/g, "").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ");
const js = html.slice(html.indexOf('<script type="text/worker">'));
const markup = html.slice(0, html.indexOf('<script type="text/worker">')).replace(/<!--[\s\S]*?-->/g, "");
const fails = [];
const check = (n, ok, d) => { if (!ok) fails.push(`${n}${d ? ` — ${d}` : ""}`); };

const RULED = [
	["skills", "tracker", "combat", "gear", "vehicles", "spells"],
	["summary_text", "ancestry", "background", "careers", "perks", "backstory"],
	["ledger", "lifestyle", "inventory", "cybertech", "npcs", "changelog"],
];

/* R */
const rowRe = /<div class="sheet-tab-buttons sheet-tab-row">([\s\S]*?)<\/div>/g;
const rows = [...markup.matchAll(rowRe)];
check("R1 three main tab rows", rows.length === 3, String(rows.length));
rows.forEach((r, i) => {
	const names = [...r[1].matchAll(/<button type="action" name="act_([a-z_]+)"/g)].map((m) => m[1]);
	check(`R2 row ${i + 1} holds the ruled buttons in order`, JSON.stringify(names) === JSON.stringify(RULED[i] || []), names.join(", "));
});
const depthAt = (pos) => { const s = markup.slice(0, pos); return (s.match(/<div\b/g) || []).length - (s.match(/<\/div>/g) || []).length; };
const minDepthBetween = (a, b) => { let d = depthAt(a), m = d; const re = /<div\b|<\/div>/g; re.lastIndex = a; let x; while ((x = re.exec(markup)) && x.index < b) { d += x[0] === "</div>" ? -1 : 1; m = Math.min(m, d); } return m; };
["sheet-tab-controller", "sheet-awakened-controller"].forEach((c) => {
	const at = markup.search(new RegExp(`<input type="hidden" class="${c}"`));
	check(`R3 the ${c} was found`, at > -1);
	rows.forEach((r, i) => {
		const d = depthAt(at);
		check(`R4 row ${i + 1} is a later sibling of the ${c}`, at < r.index && depthAt(r.index) === d && minDepthBetween(at, r.index) >= d, `depth ${d} vs ${depthAt(r.index)}`);
	});
});
const extra = [...markup.matchAll(/<div class="sheet-tab-buttons">\s*<button type="action" name="act_(skills|summary_text|ledger|perks)"/g)];
check("R5 no main tab row outside .sheet-tab-row", !extra.length);

/* L */
const tabList = (((js.match(/const tabList = \[([^\]]*)\]/) || [])[1] || "").match(/"([^"]+)"/g) || []).map((s) => s.slice(1, -1));
const all = RULED.flat();
check("L1 every tabList entry has a button in the bar", tabList.every((t) => all.includes(t)), tabList.filter((t) => !all.includes(t)).join(", "));
check("L2 every button is in tabList", all.every((t) => tabList.includes(t)), all.filter((t) => !tabList.includes(t)).join(", "));
const P = ".ui-dialog .tab-content .charsheet ";
all.forEach((t) => check(`L3 act_${t} has a rule that lights it`, css.includes(`.sheet-tab-controller[value="${t}"] ~ .sheet-tab-buttons button[name="act_${t}"]`)));

/* C */
const rule = (sel) => { const m = css.match(new RegExp(`(?:^|\\})\\s*${sel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\{([^}]*)\\}`)); return m ? m[1] : ""; };
check("C1 a main tab button is at most a sixth of its row", /max-width: calc\(100% \/ 6\);/.test(rule(`${P}.sheet-tab-row button`)), rule(`${P}.sheet-tab-row button`));
check("C2 the shared tab button rule keeps 104.75px for the sub-tab bars", /max-width: 104\.75px;/.test(rule(`${P}.sheet-tab-buttons button`)));
check("C3 the row rule comes after the shared rule, so it wins", css.indexOf(`${P}.sheet-tab-row button {`) > css.indexOf(`${P}.sheet-tab-buttons button {`));
check("C4 Spells still hides for a Mundane character", /display: none;/.test(rule(`${P}input[name="attr_awakened_css"][value="0"] ~ .sheet-tab-buttons button[name="act_spells"]`)));

if (fails.length) {
	console.log(`FAIL test_tab_bar: ${fails.length} problem(s)`);
	fails.forEach((f) => console.log("  " + f));
	process.exit(1);
}
console.log("PASS test_tab_bar: three rows of six in the ruled order, each a sixth wide, every tab reachable and lit, Spells hiding for Mundane characters");
