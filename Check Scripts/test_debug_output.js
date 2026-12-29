#!/usr/bin/env node
/* The worker's debug output (Todo 163, 2026-12-28; Claude.md, Debug Output).
 * Every debug line goes through the dbg helpers, so the flags are read in one place:
 *   D1 no console.log, console.info or console.debug outside the helper declarations (console.warn and console.error are
 *      warnings, not debug output, and may stand anywhere)
 *   D2 no debug_on flag is read outside the flag declarations and the helpers
 *   D3 every watcher whose handler is written in place starts with dbgWatch(<events>, <its eventInfo parameter>)
 *   D4 every watcher that passes a named function, on(events, recalcX), names one whose first statement is dbgStart("recalcX"),
 *      or a one-line wrapper of a function that starts with its own dbgStart
 *   D5 every function initializeSheetOnOpen calls starts with dbgStart(<its own name>) within its first three statements,
 *      apart from the pure helpers in NOT_ON_OPEN, which compute a value and report nothing
 *   D7 no line is named by a placeholder ("watcher", "worker") where its own name was not found
 *   D6 the helpers obey the flags: the master switch silences every kind but perf, each kind's flag silences only it, and
 *      warnings print with every flag off
 * Usage: node test_debug_output.js ghost_of_arcadia.html   (needs acorn on NODE_PATH) */
const fs = require("fs");
const acorn = require("acorn");
const html = fs.readFileSync(process.argv[2] || "ghost_of_arcadia.html", "utf8").replace(/\r/g, "");
const o = html.indexOf('<script type="text/worker">') + '<script type="text/worker">'.length;
const js = html.slice(o, html.indexOf("</script>", o));
const ast = acorn.parse(js, { ecmaVersion: 2022, locations: true });
const fails = [];
const S = (n) => js.slice(n.start, n.end);
const walk = (n, f, anc = []) => {
	if (!n || typeof n.type !== "string") return;
	f(n, anc);
	const a2 = [...anc, n];
	for (const k in n) {
		const v = n[k];
		if (Array.isArray(v)) v.forEach((c) => c && walk(c, f, a2));
		else if (v && typeof v.type === "string") walk(v, f, a2);
	}
};
const HELPERS = ["dbgWatch", "dbgStart", "dbgTrace", "dbgValue", "dbgValuesOn", "dbgPerf"];
const FLAGS = ["debug_on", "debug_on_trace", "debug_on_values", "debug_on_watcher", "debug_on_perf"];
/* pure helpers called on open: they return a value and log nothing */
const NOT_ON_OPEN = { perfMark: "the open timer itself", buildSheetMetaUpdates: "returns the version attrs", isUnselectedRace: "a predicate" };

/* top-level declarations, and the helper and flag declarators */
const top = {};
const exempt = [];
ast.body.forEach((s) => {
	if (s.type === "FunctionDeclaration") top[s.id.name] = s;
	if (s.type === "VariableDeclaration") s.declarations.forEach((d) => {
		if (d.init && /Function/.test(d.init.type)) top[d.id.name] = d.init;
		if (HELPERS.includes(d.id.name) || FLAGS.includes(d.id.name)) exempt.push([d.start, d.end]);
	});
});
const missing = [...HELPERS, ...FLAGS].filter((n) => !exempt.some(([a, b]) => js.slice(a, b).startsWith(n + " ")));
if (missing.length) fails.push("helpers or flags not declared at top level: " + missing.join(", "));
const inExempt = (n) => exempt.some(([a, b]) => n.start >= a && n.end <= b);

/* D1, D2 */
walk(ast, (n) => {
	if (n.type === "CallExpression" && n.callee.type === "MemberExpression" && n.callee.object.name === "console"
		&& ["log", "info", "debug"].includes(n.callee.property.name) && !inExempt(n))
		fails.push(`D1 line ${n.loc.start.line}: console.${n.callee.property.name} outside the dbg helpers: ${S(n).slice(0, 80)}`);
	if (n.type === "Identifier" && FLAGS.includes(n.name) && !inExempt(n))
		fails.push(`D2 line ${n.loc.start.line}: ${n.name} read outside the dbg helpers`);
});

/* local assignments, so on(events, localFn) can be resolved: name = function / arrow, anywhere */
const assigned = {};
const aliases = {};
walk(ast, (n) => {
	if (n.type === "AssignmentExpression" && n.left.type === "Identifier" && n.right && /Function/.test(n.right.type)) assigned[n.left.name] = n.right;
	if (n.type === "VariableDeclarator" && n.id.type === "Identifier" && n.init && /Function/.test(n.init.type) && !top[n.id.name]) assigned[n.id.name] = n.init;
	/* const calcFn = guarded ? guarded(runCalc) : runCalc: an alias of the functions it names */
	if (n.type === "VariableDeclarator" && n.id.type === "Identifier" && n.init && !/Function/.test(n.init.type) && !top[n.id.name]) {
		const ids = [];
		walk(n.init, (x) => { if (x.type === "Identifier") ids.push(x.name); });
		aliases[n.id.name] = ids;
	}
});
const firstStmts = (f, k) => (f && f.body && f.body.type === "BlockStatement" ? f.body.body.slice(0, k) : []);
const isCallTo = (st, name) => st && st.type === "ExpressionStatement" && st.expression.type === "CallExpression"
	&& st.expression.callee.type === "Identifier" && st.expression.callee.name === name;
const startsWith = (f, name) => firstStmts(f, 3).some((st) => isCallTo(st, "dbgStart") && st.expression.arguments[0]
	&& st.expression.arguments[0].type === "Literal" && st.expression.arguments[0].value === name);

/* D3, D4 */
let inPlace = 0, named = 0;
walk(ast, (n) => {
	if (!(n.type === "CallExpression" && n.callee.type === "Identifier" && n.callee.name === "on")) return;
	const cb = n.arguments[1], line = n.loc.start.line;
	if (!cb) return;
	if (cb.type === "Identifier") {
		named++;
		/* a later assignment replaces a top-level placeholder (let recalcPerkSummary = () => {}) */
		const f = assigned[cb.name] || top[cb.name];
		if (!f && aliases[cb.name]) {
			const targets = aliases[cb.name].filter((a) => assigned[a] || top[a]);
			if (targets.some((a) => startsWith(assigned[a] || top[a], a))) return;
		}
		if (!f) { fails.push(`D4 line ${line}: handler ${cb.name} not found, or a name it stands for does not start with dbgStart`); return; }
		if (startsWith(f, cb.name)) return;
		/* a one-line wrapper: () => inner(...) */
		const b = f.body;
		if (b && b.type === "CallExpression" && b.callee.type === "Identifier" && startsWith(top[b.callee.name], b.callee.name)) return;
		fails.push(`D4 line ${line}: ${cb.name} does not start with dbgStart("${cb.name}")`);
		return;
	}
	if (!/Function/.test(cb.type)) return;
	inPlace++;
	const p0 = cb.params[0] && (cb.params[0].type === "AssignmentPattern" ? cb.params[0].left : cb.params[0]);
	const first = cb.body.type === "BlockStatement" ? cb.body.body[0] : null;
	if (!p0 || !isCallTo(first, "dbgWatch") || first.expression.arguments.length !== 2
		|| first.expression.arguments[1].type !== "Identifier" || first.expression.arguments[1].name !== p0.name)
		fails.push(`D3 line ${line}: the watcher does not start with dbgWatch(<events>, ${p0 ? p0.name : "<no parameter>"})`);
});

/* D7 */
walk(ast, (n) => {
	if (n.type === "CallExpression" && n.callee.type === "Identifier" && ["dbgStart", "dbgTrace", "dbgValue"].includes(n.callee.name)
		&& n.arguments[0] && n.arguments[0].type === "Literal" && ["watcher", "worker", ""].includes(n.arguments[0].value))
		fails.push(`D7 line ${n.loc.start.line}: ${n.callee.name} is named "${n.arguments[0].value}", a placeholder`);
});

/* D5 */
const callees = new Set();
walk(top.initializeSheetOnOpen, (n) => {
	if (n.type === "CallExpression" && n.callee.type === "Identifier" && top[n.callee.name] && !HELPERS.includes(n.callee.name)) callees.add(n.callee.name);
});
let openFns = 0;
for (const name of callees) {
	if (NOT_ON_OPEN[name]) continue;
	openFns++;
	const f = (name === "recalcPerkSummary" || name === "recalcFlawSummary") ? assigned[name] : top[name];
	if (!startsWith(f, name)) fails.push(`D5 ${name} is called on open and does not start with dbgStart("${name}")`);
}

/* D6: run the helper declarations with each flag combination */
const decls = ast.body.filter((s) => s.type === "VariableDeclaration" && s.declarations.some((d) => HELPERS.includes(d.id.name))).map(S).join("\n");
const run = (flags) => {
	const out = [];
	const con = { log: (...a) => out.push("log " + a.join(" ")), warn: (...a) => out.push("warn " + a.join(" ")) };
	new Function("console", ...FLAGS, decls + `
		dbgWatch("change:a change:b", { sourceAttribute: "a" }); dbgStart("f"); dbgTrace("f", "Done"); dbgValue("f", "Updates", 1);
		dbgPerf("open"); console.warn("[w] fault");`)(con, ...FLAGS.map((f) => !!flags[f]));
	return out;
};
const runSafe = (flags) => { try { return run(flags); } catch (e) { return ["threw: " + e.message]; } };
const all = { debug_on: 1, debug_on_trace: 1, debug_on_values: 1, debug_on_watcher: 1, debug_on_perf: 1 };
const eqOut = (got, want, what) => { if (JSON.stringify(got) !== JSON.stringify(want)) fails.push(`D6 ${what}: got ${JSON.stringify(got)}`); };
eqOut(runSafe(all), ["log [change:a …] a", "log [f] Start", "log [f] Done", "log [f] Updates: 1", "log [perf] open", "warn [w] fault"], "every flag on");
eqOut(runSafe({ ...all, debug_on: 0 }), ["log [perf] open", "warn [w] fault"], "master switch off");
eqOut(runSafe({ ...all, debug_on_watcher: 0 }), ["log [f] Start", "log [f] Done", "log [f] Updates: 1", "log [perf] open", "warn [w] fault"], "watcher flag off");
eqOut(runSafe({ ...all, debug_on_trace: 0 }), ["log [change:a …] a", "log [f] Updates: 1", "log [perf] open", "warn [w] fault"], "trace flag off");
eqOut(runSafe({ ...all, debug_on_values: 0 }), ["log [change:a …] a", "log [f] Start", "log [f] Done", "log [perf] open", "warn [w] fault"], "values flag off");
eqOut(runSafe({}), ["warn [w] fault"], "every flag off");

if (fails.length) {
	console.log(`FAIL — ${fails.length}:`);
	fails.slice(0, 40).forEach((f) => console.log("   " + f));
	if (fails.length > 40) console.log(`   … and ${fails.length - 40} more`);
	process.exit(1);
}
console.log(`PASS — debug output: every console line through the dbg helpers, ${inPlace} in-place watchers start with dbgWatch, ${named} named handlers and ${openFns} on-open functions start with dbgStart, and the flags behave`);
