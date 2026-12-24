#!/usr/bin/env node
/*
 * Ghost of Arcadia — the offline measuring scripts render text at Roll20's size (Todo 118, 2026-12-24).
 *
 * A bare headless page has none of Roll20's styles, so text the sheet and the cards do not size themselves came out at
 * Chrome's 16px. roll20_base.js holds Roll20's base text as read in the sandbox; this test holds the scripts to it.
 *   B  roll20_base.js loads and gives the sandbox values: the sheet 13px with line height 18.5667px, a roll message
 *      13.65px with line height 17.0667px, the chat 13px with 18px, and CSS strings that carry them
 *   S  measure_card_columns.js and compare_roll_templates.js put CHAT_BASE_CSS, and measure_cybertech_columns.js
 *      SHEET_BASE_CSS, into every page they load (each setContent call), and none sets a base font of its own
 *
 * Usage: node test_roll20_base.js [ghost_of_arcadia.html]   (the html is ignored; the scripts are read from this folder)
 */
const fs = require("fs"), nodePath = require("path");
const dir = __dirname;
const fails = [];
const check = (name, ok, detail) => { if (!ok) fails.push(`${name}${detail !== undefined ? ` — ${detail}` : ""}`); };

/* B */
let base = null;
try { base = require(nodePath.join(dir, "roll20_base.js")); } catch (e) { fails.push(`B0 roll20_base.js does not load: ${e.message}`); }
if (base) {
	check("B1 the sheet's base is 13px, line height 18.5667px", base.SHEET.fontSize === "13px" && base.SHEET.lineHeight === "18.5667px", JSON.stringify(base.SHEET));
	check("B2 a roll message is 13.65px, line height 17.0667px", base.CARD.fontSize === "13.65px" && base.CARD.lineHeight === "17.0667px", JSON.stringify(base.CARD));
	check("B3 the chat is 13px, line height 18px", base.CHAT.fontSize === "13px" && base.CHAT.lineHeight === "18px", JSON.stringify(base.CHAT));
	check("B4 SHEET_BASE_CSS sizes .charsheet", /\.charsheet\{font-size:13px;line-height:18\.5667px;font-family:/.test(base.SHEET_BASE_CSS), base.SHEET_BASE_CSS);
	check("B5 CHAT_BASE_CSS sizes the body and each .message", /body\{font-size:13px;line-height:18px;font-family:"Proxima Nova"/.test(base.CHAT_BASE_CSS) && /\.message\{font-size:13\.65px;line-height:17\.0667px\}/.test(base.CHAT_BASE_CSS), base.CHAT_BASE_CSS);
}

/* S */
const SCRIPTS = { "measure_card_columns.js": "CHAT_BASE_CSS", "compare_roll_templates.js": "CHAT_BASE_CSS", "measure_cybertech_columns.js": "SHEET_BASE_CSS" };
for (const [f, want] of Object.entries(SCRIPTS)) {
	const src = fs.readFileSync(nodePath.join(dir, f), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
	check(`S1 ${f} takes ${want} from roll20_base.js`, new RegExp(`\\b${want}\\b[^=]*=\\s*require\\(["']\\./roll20_base\\.js["']\\)`).test(src));
	const loads = [...src.matchAll(/setContent\(`([^`]*)`/g)].map((m) => m[1]);
	check(`S2 ${f} puts ${want} into every page it loads`, loads.length > 0 && loads.every((h) => h.includes("${" + want + "}")), `${loads.filter((h) => !h.includes("${" + want + "}")).length} of ${loads.length} without it`);
	check(`S3 ${f} sets no base font of its own`, !/font:\s*\d|font-size:\s*\d+px/.test(loads.join("\n")), loads.join("\n").match(/font:\s*[^;}]+|font-size:\s*\d+px/));
}

if (fails.length) {
	console.log(`FAIL test_roll20_base: ${fails.length} problem(s)`);
	fails.forEach((f) => console.log("  " + f));
	process.exit(1);
}
console.log("PASS test_roll20_base: the three measuring scripts render text at Roll20's sandbox size (sheet 13px, roll message 13.65px), from roll20_base.js");
