#!/usr/bin/env node
// Documentation/Migrations.md stays in step with the worker.
//  M1  every top-level migrate*, adoptLegacy*, retired*KeyMap and RETIRED_* declaration is named in the doc
//  M2  every stamp initNewCharacterSkills writes (updates.<attr> = ...) is named in the doc
//  M3  every identifier the doc names in backticks exists in the sheet (HTML or CSS)
// Usage: node "Check Scripts/test_migrations_doc.js" [html] [css] [doc]   (needs acorn on NODE_PATH)
// Defaults: ghost_of_arcadia.html, ghost_of_arcadia.css, Documentation/Migrations.md (gate.sh passes the first two).
"use strict";
const fs = require("fs");
const acorn = require("acorn");

const read = (f) => fs.readFileSync(f, "utf8").replace(/\r/g, "");
const html = read(process.argv[2] || "ghost_of_arcadia.html");
const css = read(process.argv[3] || "ghost_of_arcadia.css");
const doc = read(process.argv[4] || "Documentation/Migrations.md");

const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/);
if (!worker) { console.log("FAIL: no sheet worker found"); process.exit(1); }
const ast = acorn.parse(worker[1], { ecmaVersion: 2022 });

const named = new Set();
for (const m of doc.matchAll(/`([^`\n]+)`/g)) named.add(m[1]);

let fail = 0;
const check = (id, ok, msg) => { if (!ok) { fail++; console.log(`FAIL ${id}: ${msg}`); } };

const MIGRATION = /^(migrate[A-Z]\w*|adoptLegacy\w+|retired\w*KeyMap|RETIRED_[A-Z_]+)$/;
const declared = [];
for (const node of ast.body) {
	if (node.type === "FunctionDeclaration") declared.push(node.id.name);
	if (node.type === "VariableDeclaration") for (const d of node.declarations) if (d.id.type === "Identifier") declared.push(d.id.name);
}
const migrations = declared.filter((n) => MIGRATION.test(n));
check("M1", migrations.length > 0, "found no migration declarations; the pattern or the worker changed");
for (const n of migrations) check("M1", named.has(n), `${n} is a migration in the worker but is not in Documentation/Migrations.md`);

const initStart = worker[1].indexOf("const initNewCharacterSkills");
check("M2", initStart >= 0, "initNewCharacterSkills not found");
if (initStart >= 0) {
	const body = worker[1].slice(initStart, worker[1].indexOf("\n};", initStart));
	const stamps = [...body.matchAll(/updates\.(\w+)\s*=[^;]*;\s*\/\/\s*stamp/g)].map((m) => m[1]);
	check("M2", stamps.length > 0, "initNewCharacterSkills writes no commented stamp; the pattern changed");
	for (const s of stamps) check("M2", named.has(s), `stamp ${s} written by initNewCharacterSkills is not in Documentation/Migrations.md`);
}

const sheet = html + "\n" + css;
for (const n of named) {
	if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(n)) continue;
	check("M3", new RegExp(`\\b${n}\\b`).test(sheet), `Documentation/Migrations.md names ${n}, which the sheet no longer has`);
}

console.log(fail ? `test_migrations_doc: ${fail} failure(s)` : `test_migrations_doc: OK (${migrations.length} migrations, all named identifiers present)`);
process.exit(fail ? 1 : 0);
