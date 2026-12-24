#!/usr/bin/env node
/* Indentation of the sheet files (Todo 19, 2026-12-18). Two rules, both on ghost_of_arcadia.html and ghost_of_arcadia.css:
 *   1. Tabs only. No line of markup, worker code or CSS has a space in its leading whitespace. The exempt text is the body of a block comment,
 *      of an HTML comment, of a template literal and of a multi-line string, because that text is not indentation.
 *   2. Nesting is right. A line sits one tab deeper than the bracket, tag, Handlebars block or CSS rule that contains it.
 *        Worker:  depth from the bracket structure (acorn); a continuation line (a chained .method, a wrapped condition) is one deeper.
 *        Markup:  depth from the tag stack and {{#x}} ... {{/x}} blocks, rolltemplates included.
 *        CSS:     depth from { }. Exempt: custom-property lines (--x), which the theme blocks nest one level under their section comment,
 *                 and a line that continues a selector list or a value that has not ended.
 * 3. No control character (other than tab and CR) anywhere, and no backslash standing in the indentation: two such strays sat in the career markup until Todo 34.
 * Comment-only lines are not measured for nesting.
 * The rendered sheet is unchanged by indentation: the markup is read with whitespace collapsed. This guards the layout of the SOURCE.
 * Usage: node test_indentation.js ghost_of_arcadia.html [ghost_of_arcadia.css]   (acorn must resolve) */
const fs = require("fs");
const acorn = require("acorn");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const cssPath = process.argv[3] || htmlPath.replace(/[^\/\\]*$/, "ghost_of_arcadia.css");
const html = fs.readFileSync(htmlPath, "utf8").replace(/\r/g, "");
const css = fs.readFileSync(cssPath, "utf8").replace(/\r/g, "");
const say = console.log.bind(console);
const problems = { stray: [], space: [], worker: [], markup: [], css: [] };
const add = (kind, line, text) => problems[kind].push(`${line}: ${text.replace(/\t/g, "→").slice(0, 80)}`);
const lineIndex = (text) => { const st = []; let o = 0; for (const l of text.split("\n")) { st.push(o); o += l.length + 1; } return st; };
const bsearch = (st, off) => { let lo = 0, hi = st.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (st[m] <= off) lo = m; else hi = m - 1; } return lo; };
const tabs = (l) => l.match(/^\t*/)[0].length;
const hasSpaceIndent = (l) => { const w = l.match(/^[\t ]*/)[0]; return w.includes(" ") && w.length < l.length; };

/* ---------------- rule 3: no stray control character, and no backslash standing in the indentation (Todo 34) ---------------- */
for (const [text, label] of [[html, "html"], [css, "css"]]) {
	text.split("\n").forEach((l, i) => { if (/[\x00-\x08\x0b-\x1f\x7f]/.test(l) || /^\t*\\\t/.test(l)) add("stray", i + 1, label + " " + l.replace(/[\x00-\x08\x0b-\x1f\x7f]/g, "^")); });
}

/* ---------------- split the sheet: markup, worker, tail ---------------- */
const wOpen = html.indexOf('<script type="text/worker">\n');
const wStart = wOpen + '<script type="text/worker">\n'.length;
const wEnd = html.indexOf("</script>", wStart);
if (wOpen < 0 || wEnd < 0) { say("FAIL — the worker <script> was not found"); process.exit(1); }
const markup = html.slice(0, wOpen);
const worker = html.slice(wStart, wEnd);
const workerFirstLine = html.slice(0, wStart).split("\n").length; // file line of worker line 0

/* ---------------- rule 1 and 2 for the markup ---------------- */
{
	const L = markup.split("\n"), st = lineIndex(markup);
	const interior = new Set();
	for (const m of markup.matchAll(/<!--[\s\S]*?-->/g)) { const a = bsearch(st, m.index), b = bsearch(st, m.index + m[0].length - 1); for (let i = a + 1; i <= b; i++) interior.add(i); }
	L.forEach((l, i) => { if (!interior.has(i) && hasSpaceIndent(l)) add("space", i + 1, l); });
	// nesting: tag and Handlebars stack
	const VOID = new Set(["input", "br", "img", "hr", "meta", "link", "col", "area", "base", "source", "track", "wbr"]);
	const TOK = /(<!--[\s\S]*?-->)|(\{\{[#^][^}]*\}\})|(\{\{\/[^}]*\}\})|(\{\{[^}]*\}\})|(<\/\s*([a-zA-Z][\w-]*)\s*>)|(<([a-zA-Z][\w-]*)(?:"[^"]*"|'[^']*'|\{\{[\s\S]*?\}\}|[^>"'])*>)/g;
	const ev = [];
	for (const m of markup.matchAll(TOK)) {
		const kind = m[1] ? "comment" : m[2] ? "hbopen" : m[3] ? "hbclose" : m[4] ? "hbvar" : m[5] ? "close" : "open";
		ev.push({ s: m.index, e: m.index + m[0].length, kind, name: (m[6] || m[8] || "").toLowerCase(), text: m[0] });
	}
	const tagInterior = new Map(); // line -> line where its tag starts
	for (const x of ev) if (x.kind === "open" || x.kind === "close") { const a = bsearch(st, x.s), b = bsearch(st, x.e - 1); for (let i = a + 1; i <= b; i++) if (st[i] < x.e) tagInterior.set(i, a); }
	const stack = []; let ei = 0; const final = new Array(L.length).fill(null); let anomalies = 0;
	const findOpen = (type, key) => { for (let i = stack.length - 1; i >= 0; i--) if (stack[i].t === type && stack[i].k === key) return i; return -1; };
	for (let i = 0; i < L.length; i++) {
		const evs = []; while (ei < ev.length && ev[ei].s < st[i + 1]) evs.push(ev[ei++]);
		const ds = stack.length; const line = L[i]; const lead = line.match(/^[\t ]*/)[0];
		let pos = st[i] + lead.length, real = 0; const tmp = stack.map((x) => x);
		for (const x of evs) { if (x.s !== pos || (x.kind !== "close" && x.kind !== "hbclose")) { if (x.s >= pos) break; else continue; }
			const key = x.kind === "close" ? x.name : x.text.slice(3, -2).trim(), type = x.kind === "close" ? "t" : "h";
			let idx = -1; for (let j = tmp.length - 1; j >= 0; j--) if (tmp[j].t === type && tmp[j].k === key) { idx = j; break; }
			if (idx >= 0) { tmp.length = idx; real++; } pos = x.e; }
		const n = Math.max(0, ds - real);
		for (const x of evs) {
			if (x.kind === "open") { if (!VOID.has(x.name) && !/\/>$/.test(x.text.trimEnd())) stack.push({ t: "t", k: x.name }); }
			else if (x.kind === "close") { const idx = findOpen("t", x.name); if (idx < 0) anomalies++; else stack.length = idx; }
			else if (x.kind === "hbopen") stack.push({ t: "h", k: x.text.slice(3, -2).trim() });
			else if (x.kind === "hbclose") { const idx = findOpen("h", x.text.slice(3, -2).trim()); if (idx < 0) anomalies++; else stack.length = idx; }
		}
		if (line.trim() === "") continue;
		const content = line.slice(lead.length);
		if (content[0] === "\\" || content.charCodeAt(0) < 32) { final[i] = tabs(line); continue; }
		if (interior.has(i)) { final[i] = tabs(line); continue; }
		const want = tagInterior.has(i) ? (final[tagInterior.get(i)] ?? 0) + 1 : n;
		final[i] = tabs(line);
		if (!/ /.test(lead) && tabs(line) !== want) add("markup", i + 1, `has ${tabs(line)} tab(s), the nesting wants ${want}: ${line.trim()}`);
	}
	if (anomalies) add("markup", 0, `${anomalies} unmatched closing tag(s) or {{/block}}: the nesting check cannot be trusted`);
	if (stack.length) add("markup", 0, `${stack.length} tag or block left open at the end of the markup`);
}

/* ---------------- rule 1 and 2 for the worker ---------------- */
{
	const comments = [], tokens = [];
	const ast = acorn.parse(worker, { ecmaVersion: "latest", onComment: comments, onToken: tokens, allowHashBang: true, sourceType: "script" });
	const L = worker.split("\n"), st = lineIndex(worker);
	const prot = new Set(), S = new Set(), extra = new Map();
	const mark = (a, b) => { for (let i = bsearch(st, a) + 1; i <= bsearch(st, Math.max(a, b - 1)); i++) if (st[i] > a && st[i] < b) prot.add(i); };
	comments.forEach((c) => { if (c.type === "Block") mark(c.start, c.end); });
	const addS = (n) => { if (n) S.add(n.start); };
	const bump = (k) => extra.set(k, (extra.get(k) || 0) + 1);
	(function walk(n) {
		if (!n || typeof n.type !== "string") return;
		if (n.type === "TemplateLiteral") mark(n.start, n.end);
		if (n.type === "Literal" && typeof n.value === "string" && /\n/.test(worker.slice(n.start, n.end))) mark(n.start, n.end);
		if (/Statement$|Declaration$/.test(n.type) || ["SwitchCase", "Property", "MethodDefinition", "PropertyDefinition", "VariableDeclarator", "SpreadElement", "StaticBlock"].includes(n.type)) S.add(n.start);
		if (n.type === "ArrayExpression" || n.type === "ArrayPattern") n.elements.forEach(addS);
		if (n.type === "CallExpression" || n.type === "NewExpression") n.arguments.forEach(addS);
		if (/Function/.test(n.type)) (n.params || []).forEach(addS);
		if (n.type === "SwitchCase") n.consequent.forEach((c) => bump(c.start));
		if (/^(If|For|ForIn|ForOf|While|DoWhile|Labeled|With)Statement$/.test(n.type)) {
			(n.type === "IfStatement" ? [n.consequent, n.alternate] : [n.body]).forEach((k) => { if (k && k.type !== "BlockStatement" && !(n.type === "IfStatement" && k === n.alternate && k.type === "IfStatement")) bump(k.start); });
		}
		for (const k in n) { if (k === "type" || k === "start" || k === "end") continue; const v = n[k]; if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v.type === "string") walk(v); }
	})(ast);
	const open = new Set(["{", "(", "[", "${"]), close = new Set(["}", ")", "]"]);
	const byLine = new Map(); tokens.forEach((t) => { const i = bsearch(st, t.start); if (!byLine.has(i)) byLine.set(i, []); byLine.get(i).push(t); });
	const stack = [], info = [];
	for (let i = 0; i < L.length; i++) {
		const ts = byLine.get(i) || []; const first = ts.find((t) => t.start >= st[i]) || null; const rec = { inner: stack.length ? stack[stack.length - 1] : -1, first, closerOpener: -1 };
		for (const t of ts) { const lb = t.type.label; if (open.has(lb)) stack.push(i); else if (close.has(lb)) { const o = stack.pop(); if (t === first) rec.closerOpener = o; } }
		info.push(rec);
	}
	const commentLine = new Set(); comments.forEach((c) => { const i = bsearch(st, c.start); if (/^[ \t]*$/.test(L[i].slice(0, c.start - st[i]))) commentLine.add(i); });
	const d = L.map((l) => tabs(l));
	L.forEach((l, i) => {
		if (l.trim() === "" || prot.has(i)) return;
		if (hasSpaceIndent(l)) { add("space", workerFirstLine + i, l); return; }
		if (commentLine.has(i) || /^\s*\/\//.test(l)) return;
		const f = info[i].first; let want;
		if (f && close.has(f.type.label)) want = info[i].closerOpener >= 0 ? d[info[i].closerOpener] : null;
		else { want = info[i].inner >= 0 ? d[info[i].inner] + 1 : 0;
			if (f) { const ok = S.has(f.start) || ["else", "catch", "finally"].includes(f.type.keyword); if (!ok) want += 1; want += extra.get(f.start) || 0; } }
		if (want !== null && want !== d[i]) add("worker", workerFirstLine + i, `has ${d[i]} tab(s), the nesting wants ${want}: ${l.trim()}`);
	});
}

/* ---------------- rule 1 and 2 for the CSS ---------------- */
{
	const L = css.split("\n"); let depth = 0, inC = false, inS = null; const prevSig = [];
	const stripC = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").trim();
	L.forEach((l, i) => {
		const startDepth = depth, wasC = inC; let lead = 0, seen = false;
		for (let j = 0; j < l.length; j++) {
			const ch = l[j];
			if (inC) { if (l.startsWith("*/", j)) { inC = false; j++; } continue; }
			if (inS) { if (ch === "\\") { j++; continue; } if (ch === inS) inS = null; continue; }
			if (l.startsWith("/*", j)) { inC = true; seen = true; j++; continue; }
			if (ch === '"' || ch === "'") { inS = ch; seen = true; continue; }
			if (ch === "{") { depth++; seen = true; continue; }
			if (ch === "}") { depth--; if (!seen) lead++; continue; }
			if (!/\s/.test(ch)) seen = true;
		}
		if (wasC || l.trim() === "") return;
		if (hasSpaceIndent(l)) { add("space", i + 1, l); return; }
		const t = l.trim(); if (t.startsWith("/*")) return;
		const want = Math.max(0, startDepth - lead);
		const code = stripC(t); const last = prevSig.length ? prevSig[prevSig.length - 1] : "";
		const selectorList = /,$/.test(last) && /[,{]$/.test(code);
		const continues = last !== "" && !/[{};]$/.test(last) && !selectorList;
		if (code !== "") prevSig.push(code);
		if (tabs(l) === want || /^--/.test(code) || continues) return;
		add("css", i + 1, `has ${tabs(l)} tab(s), the nesting wants ${want}: ${t}`);
	});
}

const names = { stray: "stray control character or backslash in the source", space: "space in the leading whitespace", worker: "worker code out of nesting", markup: "markup out of nesting", css: "CSS out of nesting" };
let bad = 0;
for (const k of Object.keys(problems)) { if (!problems[k].length) continue; bad += problems[k].length; say(`FAIL — ${problems[k].length} × ${names[k]}`); problems[k].slice(0, 12).forEach((x) => say("   " + x)); if (problems[k].length > 12) say(`   … and ${problems[k].length - 12} more`); }
if (bad) process.exit(1);
say("PASS — tabs only (comment text aside), and the worker, markup and CSS nest correctly");
