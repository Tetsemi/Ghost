#!/usr/bin/env node
/*
 * Ghost of Arcadia — Summary Text and Summary Type merged into one Choice Summary tab (Todo 24 steps b and c, 2026-12-23).
 *
 * The UI restructure ruled (2026-08-17/18) one Summary tab with a Source/Type grouping toggle, the "?" rules drawer kept,
 * and alias CSS rules for the retired stored tab value; the label "Choices Summary" was ruled 2026-12-09 and changed to "Choice Summary" by Kameron on 2026-12-23. Kameron chose
 * the Show prerequisites toggle design for the switch, By Type as the default, and the By Source view as it was
 * (2026-12-23). The tab keeps the summary_text value and class; a character whose selected_tab still holds summary_type
 * must open on it, not on a blank page, because nothing writes that attr back.
 *   B  the tab bar: one summary button, act_summary_text, labelled by summary_text-u; no act_summary_type; the worker's
 *      tabList has summary_text and not summary_type
 *   M  the tab: one .sheet-summary-text tab and no .sheet-summary-type tab; the grouping checkbox is checked by default
 *      (Roll20 takes the checked attribute as the default), sits directly before its toolbar label (the + rule draws the
 *      tick) and before both groups as their sibling (the ~ rules hide one); each group holds its old contents
 *   C  the CSS (comments stripped): summary_type shows the merged tab and lights its button; checked hides By Source,
 *      unchecked hides By Type; no rule still shows the old tab
 *   T  translations: the label, the toggle label, and no orphaned summary_type-u
 *
 * Usage: node test_summary_merge.js ghost_of_arcadia.html [ghost_of_arcadia.css]
 */
const fs = require("fs"), nodePath = require("path");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const cssPath = process.argv[3] || nodePath.join(nodePath.dirname(htmlPath), "ghost_of_arcadia.css");
const html = fs.readFileSync(htmlPath, "utf8").replace(/\r/g, "");
const css = fs.readFileSync(cssPath, "utf8").replace(/\r/g, "").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ");
const TR = JSON.parse(fs.readFileSync(nodePath.join(nodePath.dirname(htmlPath), "translation.json"), "utf8"));
const markup = html.slice(0, html.indexOf('<script type="text/worker">')).replace(/<!--[\s\S]*?-->/g, "");
const js = html.slice(html.indexOf('<script type="text/worker">'));
const fails = [];
const check = (n, ok, d) => { if (!ok) fails.push(`${n}${d ? ` — ${d}` : ""}`); };

/* B */
const buttons = [...markup.matchAll(/<button type="action" name="act_(summary[a-z_]*)" data-i18n="([^"]+)"/g)];
check("B1 one summary tab button, act_summary_text", buttons.length === 1 && buttons[0][1] === "summary_text", buttons.map((b) => b[1]).join(", "));
check("B2 it is labelled by summary_text-u", buttons[0] && buttons[0][2] === "summary_text-u");
const tabList = ((js.match(/const tabList = \[([^\]]*)\]/) || [])[1] || "").match(/"[^"]+"/g) || [];
check("B3 tabList has summary_text", tabList.includes('"summary_text"'));
check("B4 tabList no longer has summary_type", !tabList.includes('"summary_type"'));

/* M */
check("M1 one Choice Summary tab", (markup.match(/class="sheet-tab-content sheet-summary-text"/g) || []).length === 1);
check("M2 no Summary Type tab", !/class="sheet-tab-content sheet-summary-type"/.test(markup));
const start = markup.indexOf('<div class="sheet-tab-content sheet-summary-text">');
const end = markup.indexOf('<div class="sheet-tab-content', start + 10);
const tab = markup.slice(start, end);
const lines = tab.split("\n");
const at = (re) => lines.findIndex((l) => re.test(l));
const iCtrl = at(/name="attr_summary_group_by_type"/), iBar = at(/class="sheet-talent-toolbar"/);
const iSrc = at(/<div class="sheet-summary-by-source">/), iType = at(/<div class="sheet-summary-type">/);
check("M3 the grouping checkbox, toolbar and both groups are in the tab", [iCtrl, iBar, iSrc, iType].every((i) => i > 0));
const ctrl = lines[iCtrl] || "";
check("M4 the checkbox is checked by default with value 1", /type="checkbox"/.test(ctrl) && /value="1"/.test(ctrl) && /\schecked\b/.test(ctrl), ctrl.trim());
check("M5 it carries the Show prerequisites classes and its id", /class="sheet-prereq-toggle sheet-summary-group-toggle"/.test(ctrl) && /id="summary_group_by_type"/.test(ctrl));
/* nesting by counting <div> opens and closes from the tab's own <div>, so 1 means a direct child of the tab */
const nest = (i) => { const before = lines.slice(0, i).join("\n"); return (before.match(/<div\b/g) || []).length - (before.match(/<\/div>/g) || []).length; };
check("M6 checkbox, toolbar and groups are direct children of the tab, in that order", [iCtrl, iBar, iSrc, iType].every((i) => nest(i) === 1) && iCtrl < iBar && iBar < iSrc && iSrc < iType,
	[iCtrl, iBar, iSrc, iType].map(nest).join(","));
check("M7 the toolbar follows the checkbox directly", lines.slice(iCtrl + 1, iBar).every((l) => !l.trim()));
check("M8 the toolbar label targets the checkbox and reads its key", /<label class="sheet-prereq-toggle-label" for="summary_group_by_type">/.test(tab) && tab.includes('data-i18n="summary_group_by_type-u"'));
const src = tab.slice(tab.indexOf('<div class="sheet-summary-by-source">'), tab.indexOf('<div class="sheet-summary-type">'));
const type = tab.slice(tab.indexOf('<div class="sheet-summary-type">'));
["perk_summary", "flaw_summary", "trait_summary", "talent_summary", "primary_career_talent_summary", "secondary_career_talent_summary"].forEach((a) =>
	check(`M9 By Source holds attr_${a}`, src.includes(`name="attr_${a}"`)));
["reaction", "action", "passive", "downtime_activity", "perks_flaws"].forEach((a) =>
	check(`M10 By Type holds attr_summary_type_${a} and its drawer`, type.includes(`name="attr_summary_type_${a}"`) && type.includes(`name="attr_summary_type_${a}_text"`)));

/* C */
const P = ".ui-dialog .tab-content .charsheet ";
check("C1 summary_type shows the merged tab", css.includes(`${P}.sheet-tab-controller[value="summary_type"] ~ .sheet-summary-text`));
check("C2 summary_type lights the Choice Summary button", css.includes(`${P}.sheet-tab-controller[value="summary_type"] ~ .sheet-tab-buttons button[name="act_summary_text"]`));
check("C3 no rule shows the old Summary Type tab or button", !/sheet-tab-controller\[value="summary_type"\] ~ \.sheet-summary-type/.test(css) && !css.includes('act_summary_type'));
const hide = css.match(/([^{}]*)\{ display: none; \}/g) || [];
const hidden = (sel) => hide.some((r) => r.split("{")[0].split(",").map((s) => s.trim()).includes(sel));
check("C4 checked hides By Source", hidden(`${P}.sheet-summary-text .sheet-summary-group-toggle:checked ~ .sheet-summary-by-source`));
check("C5 unchecked hides By Type", hidden(`${P}.sheet-summary-text .sheet-summary-group-toggle:not(:checked) ~ .sheet-summary-type`));

/* T */
check("T1 the tab reads Choice Summary", TR["summary_text-u"] === "Choice Summary");
check("T2 the toggle reads Group by Type", TR["summary_group_by_type-u"] === "Group by Type");
check("T3 summary_type-u is retired with its button", !("summary_type-u" in TR) && !html.includes("summary_type-u"));

if (fails.length) {
	console.log(`FAIL test_summary_merge: ${fails.length} problem(s)`);
	fails.forEach((f) => console.log("  " + f));
	process.exit(1);
}
console.log("PASS test_summary_merge: one Choice Summary tab groups by Type by default, switches to Source, and opens for a stored summary_type");
