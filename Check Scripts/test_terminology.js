#!/usr/bin/env node
/* House terminology in the sheet files (Todo 85, 2026-12-21). The skill is spelled Arcanotech; the books print "Archanotech" (author question Q34),
 * and eight strings copied from them carried it into translation.json until 2026-12-21. Fails on any "Archanotech" in the sheet HTML, CSS,
 * translation.json or the API scripts. Add further house terms here as they are ruled.
 * Ancestry, not Racial (Todo 117, Kameron 2026-12-23): no text a player reads (a translation.json value, or the text of an
 * element in the HTML outside comments and the worker) says "Racial" or "Race"; keys and attr names keep their legacy names
 * (racial_traits_skill_summary-u, showracials), per the Legacy Internal Names rule.
 * Guide, not GM (Todo 146, Kameron 2026-12-27): Volume I Revision 1.2 calls the game master the Guide, so no text a player reads on the
 * sheet says GM. The API scripts keep Roll20's own word: "GM only" there is Roll20's role, and they are not sheet text.
 * Usage: node test_terminology.js ghost_of_arcadia.html */
const fs = require("fs");
const path = require("path");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const dir = path.dirname(htmlPath);
const files = [htmlPath, path.join(dir, "ghost_of_arcadia.css"), path.join(dir, "translation.json")];
const api = path.join(dir, "API Scripts");
if (fs.existsSync(api)) fs.readdirSync(api).filter((f) => f.endsWith(".js")).forEach((f) => files.push(path.join(api, f)));
const fails = [];
files.filter((f) => fs.existsSync(f)).forEach((f) => {
	fs.readFileSync(f, "utf8").split(/\r?\n/).forEach((line, i) => {
		if (/archanotech/i.test(line)) fails.push(`${path.basename(f)}:${i + 1} spells it Archanotech; the house spelling is Arcanotech`);
	});
});
/* Ancestry, not Racial: translation values and HTML text only (keys, attr names and the worker keep the legacy names). The
   unused "race-u" key is the one exception until it is removed as an orphan. */
const trPath = path.join(dir, "translation.json");
if (fs.existsSync(trPath)) {
	Object.entries(JSON.parse(fs.readFileSync(trPath, "utf8"))).forEach(([k, v]) => {
		if (k !== "race-u" && /\bRac(e|es|ial)\b/.test(v)) fails.push(`translation.json ${k} reads "${v}"; the house term is Ancestry`);
		if (/\bGMs?\b/.test(v)) fails.push(`translation.json ${k} says GM; the house term is Guide`);
	});
}
const htmlText = fs.readFileSync(htmlPath, "utf8").replace(/<script type="text\/worker">[\s\S]*?<\/script>/, "").replace(/<!--[\s\S]*?-->/g, "");
for (const m of htmlText.matchAll(/>([^<>]*\bRac(?:e|es|ial)\b[^<>]*)</g)) fails.push(`${path.basename(htmlPath)} shows "${m[1].trim()}"; the house term is Ancestry`);
for (const m of htmlText.matchAll(/>([^<>]*\bGMs?\b[^<>]*)</g)) fails.push(`${path.basename(htmlPath)} shows "${m[1].trim()}"; the house term is Guide`);
if (fails.length) { console.log("FAIL (" + fails.length + ")\n  - " + fails.join("\n  - ")); process.exit(1); }
console.log("PASS — no Archanotech in the sheet files (" + files.length + " checked), and no Racial, Race or GM in the text a player reads");
