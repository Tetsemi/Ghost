#!/usr/bin/env node
/* House terminology in the sheet files (Todo 85, 2026-12-21). The skill is spelled Arcanotech; the books print "Archanotech" (author question Q34),
 * and eight strings copied from them carried it into translation.json until 2026-12-21. Fails on any "Archanotech" in the sheet HTML, CSS,
 * translation.json or the API scripts. Add further house terms here as they are ruled.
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
if (fails.length) { console.log("FAIL (" + fails.length + ")\n  - " + fails.join("\n  - ")); process.exit(1); }
console.log("PASS — no Archanotech in the sheet files (" + files.length + " checked)");
