#!/usr/bin/env node
/*
 * Ghost of Arcadia — Mundane bonus trained Skill (Todo 76; Volume I, Chapter 4, Step 3; placement agreed 2026-12-22).
 *
 * A Mundane character gets one additional trained Skill that is not a Magic Skill or a forbidden Skill. The sheet
 * offers it on the Ledger tab below the Character Creation Lock, for Mundane characters only. The pick is a grant
 * source for the T box mirror; the lock fixes it; an Awakened character holds none.
 *
 * Executes the worker and fires the real change:mundane_bonus_skill, change:char_creation_lock and change:awakened
 * watchers, so the T box and the trained skills summary are what Roll20 would write.
 *
 * Usage: node test_mundane_bonus.js ghost_of_arcadia.html
 */
const fs = require("fs"), nodePath = require("path");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const dir = nodePath.dirname(htmlPath);
const raw = fs.readFileSync(htmlPath, "utf8");
const js = raw.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const TRANS = JSON.parse(fs.readFileSync(nodePath.join(dir, "translation.json"), "utf8"));
const css = fs.readFileSync(nodePath.join(dir, "ghost_of_arcadia.css"), "utf8");

let STORE = {};
const HANDLERS = {};
const on = (ev, fn) => String(ev).split(/\s+/).forEach((e) => { (HANDLERS[e] = HANDLERS[e] || []).push(fn); });
const getAttrs = (keys, cb) => { const o = {}; keys.forEach((k) => { o[k] = STORE[k] !== undefined ? STORE[k] : ""; }); cb(o); };
const setAttrs = (obj, opt, cb) => { Object.assign(STORE, obj); const d = typeof opt === "function" ? opt : cb; if (typeof d === "function") d(); };
Object.assign(globalThis, { on, getAttrs, setAttrs, getSectionIDs: (s, cb) => cb([]), getTranslationByKey: (k) => TRANS[k] || false,
	generateRowID: () => "-r", removeRepeatingRow: () => {}, startRoll: (s, cb) => cb({ rollId: "r", results: {} }), finishRoll: () => {} });

const fails = [];
const eq = (g, w, what) => { if (JSON.stringify(g) !== JSON.stringify(w)) fails.push(`${what}: got ${JSON.stringify(g)} want ${JSON.stringify(w)}`); };

const _log = console.log; console.log = () => {};
let mod;
try { mod = new Function(js + "\nreturn { skillDataMap, syncMundaneBonus: typeof syncMundaneBonus === 'function' ? syncMundaneBonus : null };")(); }
catch (e) { console.log = _log; console.log("FAIL — worker threw at load:\n  " + e.message); process.exit(1); }

const fire = (attr, value, sourceType = "player") => {
	if (value !== undefined) STORE[attr] = value;
	(HANDLERS[`change:${attr}`] || []).forEach((h) => h({ sourceAttribute: attr, newValue: value, sourceType }));
};
const T = (k) => STORE[`${k}_mdr_checkbox`] || "0";
const state = () => [STORE.mundane_bonus_skill || "", STORE.mundane_bonus_fixed_skill || "", STORE.mundane_bonus_lockflag || "0"];

eq(!!mod.syncMundaneBonus, true, "syncMundaneBonus exists");
eq((HANDLERS["change:mundane_bonus_skill"] || []).length, 1, "one change:mundane_bonus_skill watcher");

/* A new Mundane character, before the lock. */
STORE = { awakened: "0", char_creation_lock: "0" };
fire("mundane_bonus_skill", "intimidate");
eq(T("intimidate"), "1", "picking Intimidate ticks its T box");
eq(/Intimidate/.test(STORE.trained_skills_summary || ""), true, "Intimidate appears in the trained skills summary");
eq(state(), ["intimidate", "", "0"], "before the lock nothing is fixed");
fire("mundane_bonus_skill", "stealth");
eq([T("intimidate"), T("stealth")], ["0", "1"], "changing the pick moves the T box from Intimidate to Stealth");
for (const bad of ["magic_illusion", "magic_universal", "forbidden_lore", "language_own", "not_a_skill"]) {
	fire("mundane_bonus_skill", bad);
	eq(STORE.mundane_bonus_skill, "", `${bad} is refused and the pick emptied`);
}
eq(T("stealth"), "0", "an emptied pick leaves no T box ticked");

/* The lock fixes the pick. */
fire("mundane_bonus_skill", "stealth");
fire("char_creation_lock", "1");
eq(state(), ["stealth", "stealth", "1"], "the lock fixes Stealth and sets the CSS lock flag");
fire("mundane_bonus_skill", "charm");
eq([STORE.mundane_bonus_skill, T("stealth"), T("charm")], ["stealth", "1", "0"], "after the lock an edit is put back");
fire("char_creation_lock", "0");
eq(state(), ["stealth", "", "0"], "clearing the lock frees the pick again");

/* A character locked before this existed may pick once. */
STORE = { awakened: "0", char_creation_lock: "1" };
fire("mundane_bonus_skill", "charm");
eq(state(), ["charm", "charm", "1"], "a locked character with no pick may choose once, and that choice is fixed");

/* Awakened characters hold none. */
STORE = { awakened: "0", char_creation_lock: "0" };
fire("mundane_bonus_skill", "listen");
fire("awakened", "1");
eq([STORE.mundane_bonus_skill, T("listen")], ["", "0"], "turning Awakened clears the pick and its T box");
STORE.awakened = "1";
fire("mundane_bonus_skill", "listen");
eq(STORE.mundane_bonus_skill, "", "an Awakened character cannot pick");

/* On open the flag is rewritten from the stored pick. */
STORE = { awakened: "0", char_creation_lock: "1", mundane_bonus_skill: "track", mundane_bonus_fixed_skill: "track", mundane_bonus_lockflag: "0" };
mod.syncMundaneBonus && mod.syncMundaneBonus(false);
eq(STORE.mundane_bonus_lockflag, "1", "on open, a fixed pick sets the lock flag");
eq(/syncMundaneBonus\(false\);/.test(js.slice(js.indexOf("const afterAllSets"), js.indexOf("const afterAllSets") + 12000)), true, "afterAllSets calls syncMundaneBonus");

/* Markup. */
const stripped = raw.replace(/<!--[\s\S]*?-->/g, "");
const sel = stripped.match(/<select name="attr_mundane_bonus_skill">[\s\S]*?<\/select>/)?.[0] || "";
const vals = [...sel.matchAll(/<option value="([^"]*)"/g)].map((m) => m[1]);
const want = Object.keys(mod.skillDataMap).filter((k) => !["forbidden_lore", "language_own"].includes(k) && ![].concat(mod.skillDataMap[k].group || []).includes("magic"));
eq(vals[0], "", "the first option is empty");
eq(vals.slice(1).slice().sort(), want.slice().sort(), "the options are every skill but the Magic Skills, Forbidden Lore and Language (Own)");
const labels = vals.slice(1).map((k) => (TRANS[mod.skillDataMap[k].label] || "").toLowerCase());
eq(labels, labels.slice().sort(), "the options are alphabetical by skill name");
eq(/<input type="hidden" name="attr_mundane_bonus_lockflag" value="0"\/>\s*<select name="attr_mundane_bonus_skill">/.test(stripped), true, "the lock flag sits immediately before the select");
const ledger = stripped.slice(stripped.indexOf('<div class="sheet-tab-content sheet-ledger">'));
eq(ledger.indexOf('name="attr_char_creation_lock"') < ledger.indexOf('class="sheet-mundane-bonus"') && ledger.indexOf('class="sheet-mundane-bonus"') < ledger.indexOf("skill_point_tracker-u"), true, "the row sits below the lock, inside the lock section");
eq(/\.sheet-awakened-controller\[value="1"\] ~ \.sheet-tab-content \.sheet-mundane-bonus \{\s*display: none;/.test(css), true, "the row is hidden for Awakened characters");
eq(/input\[name="attr_mundane_bonus_lockflag"\]\[value="1"\] \+ select \{[^}]*pointer-events: none;/.test(css), true, "a fixed pick cannot be edited");
for (const k of ["mundane_bonus_skill-u", "mundane_bonus_skill_none-u", "mundane_bonus_skill_title-u"]) eq(!!TRANS[k], true, `${k} exists in translation.json`);

console.log = _log;
if (fails.length) { console.log("FAIL\n  " + fails.join("\n  ")); process.exit(1); }
console.log("PASS — Mundane bonus Skill: one non-magical, non-forbidden pick, trained, fixed by the lock, Mundane only");
