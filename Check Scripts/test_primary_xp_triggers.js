#!/usr/bin/env node
/* The primary career XP watcher no longer runs on every stat edit (2026-12-18). Only EDU, the one stat a primary skill pool formula reads, triggers it, and
 * a stat edit on a locked character returns before any work, because the talent XP does not read stats and the pool is written only while unlocked.
 * Executes the worker and fires the real handlers. Usage: node test_primary_xp_triggers.js ghost_of_arcadia.html */
const fs = require("fs");
const raw = fs.readFileSync(process.argv[2] || "ghost_of_arcadia.html", "utf8");
const js = raw.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
let STORE = {}, WRITES = {}, GETS = 0;
const HANDLERS = {};
Object.assign(globalThis, {
	on: (ev, fn) => String(ev).split(/\s+/).forEach((e) => { (HANDLERS[e] = HANDLERS[e] || []).push(fn); }),
	getAttrs: (keys, cb) => { GETS++; const o = {}; keys.forEach((k) => { o[k] = STORE[k] !== undefined ? STORE[k] : ""; }); cb(o); },
	setAttrs: (obj, opt, cb) => { Object.assign(STORE, obj); Object.assign(WRITES, obj); const d = typeof opt === "function" ? opt : cb; if (typeof d === "function") d(); },
	getSectionIDs: (s, cb) => cb([]), getTranslationByKey: (k) => k, generateRowID: () => "-r", removeRepeatingRow() {},
});
const log = console.log; console.log = () => {};
let mod;
try { mod = new Function(js + "\nreturn { registerPrimaryCareerXPWatcher, careerDataMap, skillPoolRulesV2 };")(); }
catch (e) { console.log = log; log("FAIL — worker threw at load:\n  " + e.message); process.exit(1); }
const fails = [];
const eq = (g, w, what) => { if (JSON.stringify(g) !== JSON.stringify(w)) fails.push(`${what}: got ${JSON.stringify(g)} want ${JSON.stringify(w)}`); };

const STATS = ["str", "dex", "pow", "con", "app", "edu", "siz", "int"];
/* Run the registrar on a clean registry so only its own handlers are examined */
Object.keys(HANDLERS).forEach((k) => delete HANDLERS[k]);
mod.registerPrimaryCareerXPWatcher();
const mine = {}; Object.keys(HANDLERS).forEach((k) => { mine[k] = HANDLERS[k].slice(); });

eq(STATS.filter((s) => mine["change:" + s]), ["edu"], "stats that trigger the primary XP watcher");
["change:primary_career", "change:char_creation_lock", "change:showracials", "change:xpledger_recalc_tick"].forEach((e) => { if (!mine[e]) fails.push(e + " no longer triggers the watcher"); });
const talent = Object.keys(mod.careerDataMap.codeweaver.talents)[0];
if (!mine[`change:codeweaver_${talent}`]) fails.push("a career talent no longer triggers the watcher");

const fire = (ev, src) => { WRITES = {}; (mine[ev] || []).forEach((f) => f({ sourceAttribute: src })); return WRITES; };
const base = (lock) => ({ primary_career: "codeweaver", edu: "65", char_creation_lock: String(lock), showracials: "alteri", skill_pool_rules: "3" });

STORE = base(1);
let w = fire("change:edu", "edu");
eq(Object.keys(w), [], "EDU edit on a locked character does nothing");
STORE = base(0);
w = fire("change:edu", "edu");
eq(w.primary_career_skill_points, 80 + 65 * 3, "EDU edit before lock rewrites the pool");
if (w.primary_career_xp_spent === undefined) fails.push("EDU edit before lock did not refresh the talent XP");
STORE = base(1);
w = fire(`change:codeweaver_${talent}`, `codeweaver_${talent}`);
if (w.primary_career_xp_spent === undefined) fails.push("a talent change on a locked character no longer totals the XP");
if (w.primary_career_skill_points !== undefined) fails.push("a talent change on a locked character rewrote the pool");
STORE = base(0);
w = fire("change:char_creation_lock", "char_creation_lock");
eq(w.primary_career_skill_points, 80 + 65 * 3, "unlocked pool follows the lock event");

console.log = log;
if (fails.length) { log(`FAIL — ${fails.length}:`); fails.forEach((f) => log("   " + f)); process.exit(1); }
log("PASS — only EDU triggers the primary XP watcher, a locked character's stat edit is ignored, talent and lock events still total");
