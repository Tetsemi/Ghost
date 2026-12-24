#!/usr/bin/env node
/* Keeps Documentation/Sheet Workers.md in step with the sheet worker.

   Usage:  node test_sheet_workers_doc.js <html> [<doc>] [--rows]

   Fails (exit 1) when
     - a named top-level function in the worker has no row in section 5 of the doc,
     - a section 5 row names a function the worker no longer declares,
     - the summary's "N named functions" or "N `on()` call sites" disagrees with the worker,
     - section 6 does not hold one W### row per `on()` call site, numbered 1..N,
     - a section 5 row does not have exactly four cells,
     - a Called by cell names a watcher ID (W###), or its watcher entries differ from the worker's:
       every top-level `on()` whose callback uses the function must appear as `on <first event>`
       (" …" when the watcher listens for more), no label may name a watcher that does not use it,
       and every named function that registers a watcher using it must be named (Todo 109, 2026-12-24).
   The doc deliberately carries no line numbers: they go stale with every edit; names and counts do not.

   --rows prints draft section 5 rows (purpose left as TODO) for every function the
   doc is missing, so a regeneration is mechanical rather than from memory.
   --called-by prints, for every row that fails the Called by check, the watcher entries it should hold.

   Requires `acorn` (npm install acorn), the same dependency as find_orphans.js.
   Do not "fix" a failure by editing this script; regenerate the doc. The doc is the
   thing that goes stale, which is the point of the check. */
const fs = require("fs");
const acorn = require("acorn");

const args = process.argv.slice(2).filter(a => !a.startsWith("--"));
const wantRows = process.argv.includes("--rows");
const wantCalledBy = process.argv.includes("--called-by");
const htmlPath = args[0] || "ghost_of_arcadia.html";
const docCandidates = args[1] ? [args[1]] : ["Documentation/Sheet Workers.md", "Documentation/Sheet_Workers.md"];
const docPath = docCandidates.find(p => fs.existsSync(p));
if (!docPath) { console.log("FAIL - no Sheet Workers doc found; tried: " + docCandidates.join(", ")); process.exit(1); }

const raw = fs.readFileSync(htmlPath, "utf8").replace(/\r/g, "");
const open = raw.indexOf('<script type="text/worker">');
if (open < 0) { console.log("FAIL - no worker block in " + htmlPath); process.exit(1); }
const bodyStart = open + '<script type="text/worker">'.length;
const js = raw.slice(bodyStart, raw.indexOf("</script>", bodyStart));
const ast = acorn.parse(js, { ecmaVersion: 2022 });


/* --- what the worker declares ---------------------------------------- */
const fns = new Set();
const add = (name) => fns.add(name);
for (const st of ast.body) {
	if (st.type === "FunctionDeclaration" && st.id) add(st.id.name);
	else if (st.type === "VariableDeclaration")
		for (const d of st.declarations)
			if (d.id.type === "Identifier" && d.init && /^(Arrow)?FunctionExpression$/.test(d.init.type)) add(d.id.name);
}
let onSites = 0;
(function visit(n) {
	if (!n || typeof n.type !== "string") return;
	if (n.type === "CallExpression" && n.callee.type === "Identifier" && n.callee.name === "on") onSites++;
	for (const k of Object.keys(n)) {
		const c = n[k];
		if (Array.isArray(c)) c.forEach(visit); else if (c && typeof c.type === "string") visit(c);
	}
})(ast);

/* --- which functions each watcher uses ---------------------------------
   A watcher uses a function when its callback names it (called or passed), resolved by name
   against the top-level functions; a property key or a non-computed member name does not count.
   A watcher inside a named top-level function is credited to that function; a top-level watcher
   is labelled by its first event. */
const refsIn = (node) => {
	const out = new Set();
	(function r(m, p, k) {
		if (!m || typeof m.type !== "string") return;
		if (m.type === "Identifier") {
			const skip = (p && p.type === "MemberExpression" && k === "property" && !p.computed) || (p && p.type === "Property" && k === "key" && !p.computed);
			if (!skip && fns.has(m.name)) out.add(m.name);
			return;
		}
		for (const kk of Object.keys(m)) {
			const c = m[kk];
			if (Array.isArray(c)) c.forEach((x) => r(x, m, kk)); else if (c && typeof c.type === "string") r(c, m, kk);
		}
	})(node, null, null);
	return out;
};
const watcherLabel = (node) => {
	const src = (n) => js.slice(n.start, n.end);
	const text = (n) => {
		if (!n) return null;
		if (n.type === "Literal" && typeof n.value === "string") return n.value;
		if (n.type === "TemplateLiteral") return n.quasis.map((q, i) => q.value.cooked + (n.expressions[i] ? "${" + src(n.expressions[i]) + "}" : "")).join("");
		if (n.type === "BinaryExpression" && n.operator === "+") { const l = text(n.left); return l === null ? null : l + " +"; }
		if (n.type === "ArrayExpression") { const l = text(n.elements[0]); return l === null ? null : l + (n.elements.length > 1 ? " +" : ""); }
		if (n.type === "CallExpression" && n.callee.type === "MemberExpression" && !n.callee.computed && n.callee.property.name === "join" && n.callee.object.type === "ArrayExpression") return text(n.callee.object);
		return null;
	};
	const t = text(node);
	if (t !== null) { const parts = t.trim().split(/\s+/); return `on ${parts[0]}${parts.length > 1 ? " …" : ""}`; }
	const s = src(node).replace(/\s+/g, " ").replace(/, /g, ",");
	return `on ${s.length > 60 ? s.slice(0, 59) + "…" : s}`;
};
const sites = [];
for (const st of ast.body) {
	let owner = null;
	if (st.type === "FunctionDeclaration" && st.id) owner = st.id.name;
	else if (st.type === "VariableDeclaration" && st.declarations.length === 1) {
		const d = st.declarations[0];
		if (d.id.type === "Identifier" && d.init && /^(Arrow)?FunctionExpression$/.test(d.init.type)) owner = d.id.name;
	}
	(function w(n) {
		if (!n || typeof n.type !== "string") return;
		if (n.type === "CallExpression" && n.callee.type === "Identifier" && n.callee.name === "on")
			sites.push({ owner, label: owner ? null : watcherLabel(n.arguments[0]), refs: refsIn(n.arguments[1] || {}) });
		for (const k of Object.keys(n)) {
			const c = n[k];
			if (Array.isArray(c)) c.forEach(w); else if (c && typeof c.type === "string") w(c);
		}
	})(st);
}

/* --- what the doc claims --------------------------------------------- */
const doc = fs.readFileSync(docPath, "utf8").replace(/\r/g, "");
const s5 = doc.indexOf("## 5."), s6 = doc.indexOf("## 6."), s7 = doc.indexOf("## 7.");
if (s5 < 0 || s6 < 0 || s7 < 0) { console.log("FAIL - doc is missing section 5, 6 or 7 headings"); process.exit(1); }
const docFns = new Set();
for (const m of doc.slice(s5, s6).matchAll(/^\| `([A-Za-z0-9_$]+)`(?: \*\*[^*|]+\*\*)? \|/gm))
	docFns.add(m[1]);
const rowCells = [];
for (const line of doc.slice(s5, s6).split("\n")) {
	const m = line.match(/^\| `([A-Za-z0-9_$]+)`(?: \*\*[^*|]+\*\*)? \|/);
	if (m) rowCells.push({ name: m[1], cells: line.split(" | ") });
}
const watcherIds = [...doc.slice(s6, s7).matchAll(/^\| W(\d+) \|/gm)].map(m => +m[1]);
const claimFns = +(doc.match(/\*\*(\d+) named functions\*\*/) || [])[1];
const claimOn = +(doc.match(/\*\*(\d+) `on\(\)` call sites\*\*/) || [])[1];

/* --- compare ----------------------------------------------------------- */
const fails = [], bad = m => fails.push(m);
const missing = [...fns.keys()].filter(k => !docFns.has(k));
const extra = [...docFns.keys()].filter(k => !fns.has(k));
if (missing.length) bad(`${missing.length} function(s) in the worker with no row in section 5: ${missing.join(", ")}`);
if (extra.length) bad(`${extra.length} section 5 row(s) naming a function the worker no longer declares: ${extra.join(", ")}`);
if (claimFns !== fns.size) bad(`summary says ${claimFns} named functions; the worker declares ${fns.size}`);
if (claimOn !== onSites) bad(`summary says ${claimOn} on() call sites; the worker has ${onSites}`);
if (watcherIds.length !== onSites) bad(`section 6 holds ${watcherIds.length} W### rows; the worker has ${onSites} on() call sites`);
else if (watcherIds.some((v, i) => v !== i + 1)) bad("section 6 W### numbering is not 1..N in order");

const cbFails = [];
for (const { name, cells } of rowCells) {
	if (cells.length !== 4) { bad(`section 5 row \`${name}\` has ${cells.length} cells, not 4`); continue; }
	const cell = cells[3].replace(/ \|$/, "");
	const entries = cell.split(", ").map((e) => e.trim());
	if (entries.some((e) => /^W\d+$/.test(e))) cbFails.push(`\`${name}\` names a watcher ID`);
	const docLabels = new Set(entries.filter((e) => /^`{1,2} ?on /.test(e)).map((e) => e.replace(/^`{1,2} ?/, "").replace(/ ?`{1,2}$/, "")));
	const docNames = new Set(entries.filter((e) => /^`[A-Za-z0-9_$]+`$/.test(e)).map((e) => e.slice(1, -1)));
	const want = new Set(), owners = new Set(), allLabels = new Set();
	for (const s of sites) {
		if (s.label) allLabels.add(s.label);
		if (!s.refs.has(name)) continue;
		if (s.owner) { if (s.owner !== name) owners.add(s.owner); } else want.add(s.label);
	}
	const missing = [...want].filter((l) => !docLabels.has(l)), stray = [...docLabels].filter((l) => !want.has(l));
	const missingOwners = [...owners].filter((o) => !docNames.has(o));
	if (missing.length || stray.length || missingOwners.length)
		cbFails.push(`\`${name}\`: ` + [missing.length && `missing ${missing.join("; ")}`, stray.length && `stray ${stray.join("; ")}`, missingOwners.length && `registrar(s) not named ${missingOwners.join(", ")}`].filter(Boolean).join("; "));
	if (wantCalledBy && (missing.length || stray.length || missingOwners.length))
		console.log(`${name}: ${[...want].sort().map((l) => (l.includes("`") ? `\`\` ${l} \`\`` : `\`${l}\``)).join(", ")}${owners.size ? " + " + [...owners].sort().join(", ") : ""}`);
}
if (cbFails.length) bad(`${cbFails.length} Called by cell(s) out of step with the worker (run with --called-by):\n      ${cbFails.slice(0, 12).join("\n      ")}${cbFails.length > 12 ? `\n      … and ${cbFails.length - 12} more` : ""}`);

console.log(`worker: ${fns.size} named functions, ${onSites} on() call sites   doc: ${docFns.size} rows, ${watcherIds.length} watcher rows   (${docPath})`);
if (wantRows)
	for (const k of missing) console.log(`| \`${k}\` | TODO | TODO | TODO |`);
if (fails.length) { console.log(`\nFAIL - ${fails.length}:`); fails.forEach(f => console.log("   " + f)); process.exit(1); }
console.log("\nPASS - function names, watcher counts and Called by watcher entries in the doc match the worker.");
