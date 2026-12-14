// Every skill-group key used in a DataMap needs a "<key>-u" translation.
// The summary builders resolve tr(`${groupKey}-u`) at runtime, so a missing key
// logs "Translation Error" on every open while the prettify fallback hides it.
// Usage: node test_group_labels.js <html> [css]   (translation.json is read as a sibling of the html)
const fs = require("fs");
const path = require("path");
const htmlPath = process.argv[2];
if (!htmlPath) { console.error("usage: test_group_labels.js <html>"); process.exit(2); }
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const html = strip(fs.readFileSync(htmlPath, "utf8"));
const tr = JSON.parse(fs.readFileSync(path.join(path.dirname(htmlPath), "translation.json"), "utf8"));
const groups = new Set();
for (const m of html.matchAll(/affected_skill_group:\s*"([a-z_]+)"/g)) groups.add(m[1]);
for (const m of html.matchAll(/\r?\n\t\tgroup:\s*\[([^\]]*)\]/g)) for (const g of m[1].matchAll(/"([a-z_]+)"/g)) groups.add(g[1]);
let bad = 0;
for (const g of [...groups].sort()) {
	if (typeof tr[g + "-u"] !== "string" || !tr[g + "-u"].trim()) { console.log(`FAIL missing translation key ${g}-u`); bad++; }
}
if (groups.size < 5) { console.log(`FAIL only ${groups.size} group keys found; extraction broke`); bad++; }
console.log(bad ? `FAIL: ${bad}` : `PASS: ${groups.size} group keys all have -u labels`);
process.exit(bad ? 1 : 0);
