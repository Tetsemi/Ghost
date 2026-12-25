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
try { mod = new Function(js + "\nreturn { skillDataMap, skillPickCategory, syncMundaneBonus: typeof syncMundaneBonus === 'function' ? syncMundaneBonus : null };")(); }
catch (e) { console.log = _log; console.log("FAIL — worker threw at load:\n  " + e.message); process.exit(1); }

const pick = (cat, skill) => { fire("mundane_bonus_cat", cat); if (skill !== undefined) fire(`mundane_bonus_${cat}`, skill); };
const fire = (attr, value, sourceType = "player") => {
	if (value !== undefined) STORE[attr] = value;
	(HANDLERS[`change:${attr}`] || []).forEach((h) => h({ sourceAttribute: attr, newValue: value, sourceType }));
};
const T = (k) => STORE[`${k}_mdr_checkbox`] || "0";
const state = () => [STORE.mundane_bonus_skill || "", STORE.mundane_bonus_fixed_skill || "", STORE.mundane_bonus_lockflag || "0"];

eq(!!mod.syncMundaneBonus, true, "syncMundaneBonus exists");
const CATS = ["combat", "etiquette", "knowledge", "language", "perform", "physical", "pilot", "science", "social", "survival", "techcyber"];
for (const a of ["mundane_bonus_cat", ...CATS.map((c) => `mundane_bonus_${c}`), "char_creation_lock"]) eq((HANDLERS[`change:${a}`] || []).length >= 1, true, `change:${a} is watched`);

/* A new Mundane character, before the lock. */
STORE = { awakened: "0", char_creation_lock: "0" };
pick("social", "intimidate");
eq(T("intimidate"), "1", "picking Intimidate ticks its T box");
eq(/Intimidate/.test(STORE.trained_skills_summary || ""), true, "Intimidate appears in the trained skills summary");
eq(state(), ["intimidate", "", "0"], "before the lock nothing is fixed");
pick("survival", "stealth");
eq([T("intimidate"), T("stealth")], ["0", "1"], "changing the pick moves the T box from Intimidate to Stealth");
for (const [cat, bad] of [["knowledge", "forbidden_lore"], ["language", "language_own"], ["survival", "magic_illusion"], ["survival", "not_a_skill"], ["social", "stealth"]]) {
	pick(cat, bad);
	eq([STORE.mundane_bonus_skill, STORE[`mundane_bonus_${cat}`]], ["", ""], `${bad} under ${cat} is refused and emptied`);
}
pick("combat", "firearms_handgun");
eq([STORE.mundane_bonus_skill, T("firearms_handgun")], ["firearms_handgun", "1"], "a Combat skill can be picked");
pick("knowledge");
eq([STORE.mundane_bonus_skill, T("firearms_handgun")], ["", "0"], "switching category with no skill chosen there empties the pick");
eq(T("stealth"), "0", "an emptied pick leaves no T box ticked");

/* The lock fixes the pick. */
pick("survival", "stealth");
fire("char_creation_lock", "1");
eq(state(), ["stealth", "stealth", "1"], "the lock fixes Stealth and sets the CSS lock flag");
pick("social", "charm");
eq([STORE.mundane_bonus_skill, STORE.mundane_bonus_cat, STORE.mundane_bonus_survival, T("stealth"), T("charm")], ["stealth", "survival", "stealth", "1", "0"], "after the lock an edit is put back, category and skill");
fire("char_creation_lock", "0");
eq(state(), ["stealth", "", "0"], "clearing the lock frees the pick again");

/* A character locked before this existed may pick once. */
STORE = { awakened: "0", char_creation_lock: "1" };
pick("social", "charm");
eq(state(), ["charm", "charm", "1"], "a locked character with no pick may choose once, and that choice is fixed");

/* Awakened characters hold none. */
STORE = { awakened: "0", char_creation_lock: "0" };
pick("survival", "listen");
fire("awakened", "1");
eq([STORE.mundane_bonus_skill, STORE.mundane_bonus_cat, STORE.mundane_bonus_survival, T("listen")], ["", "", "", "0"], "turning Awakened clears the selects, the pick and its T box");
STORE.awakened = "1";
pick("survival", "listen");
eq(STORE.mundane_bonus_skill, "", "an Awakened character cannot pick");

/* On open the flag is rewritten from the stored pick. */
STORE = { awakened: "0", char_creation_lock: "1", mundane_bonus_skill: "track", mundane_bonus_fixed_skill: "track", mundane_bonus_lockflag: "0" };
mod.syncMundaneBonus && mod.syncMundaneBonus(false);
eq(STORE.mundane_bonus_lockflag, "1", "on open, a fixed pick sets the lock flag");
eq(/syncMundaneBonus\(false\);/.test(js.slice(js.indexOf("const afterAllSets"), js.indexOf("const afterAllSets") + 12000)), true, "afterAllSets calls syncMundaneBonus");

/* Markup: the sheet's skill pick pattern, a category select and one skill select per category, shown by CSS. */
const stripped = raw.replace(/<!--[\s\S]*?-->/g, "");
const block = stripped.match(/<div class="sheet-mundane-bonus">[\s\S]*?name="attr_mundane_bonus_fixed_skill"/)?.[0] || "";
const catSel = block.match(/<select name="attr_mundane_bonus_cat" class="sheet-pick-category">[\s\S]*?<\/select>/)?.[0] || "";
eq([...catSel.matchAll(/<option value="([^"]*)"/g)].map((m) => m[1]), ["", ...CATS], "the category select offers Combat and the ten skill pick categories, alphabetical");
eq(/<input type="hidden" name="attr_mundane_bonus_cat" class="sheet-pick-cat"\/>\s*<select name="attr_mundane_bonus_cat"/.test(block), true, "a hidden copy of the category drives the CSS");
const offered = [];
for (const c of CATS) {
	const sel = block.match(new RegExp(`<select name="attr_mundane_bonus_${c}" class="sheet-pick-skill sheet-pick-${c}">([\\s\\S]*?)</select>`))?.[1] || "";
	const vals = [...sel.matchAll(/<option value="([^"]*)"/g)].map((m) => m[1]);
	if (vals[0] !== "") fails.push(`${c}: the first option is not empty`);
	/* label order with a family's catch-all last (Etiquette (Other), Magic (Universal)), the rule test_list_order.js holds */
	const orderKey = (k) => { const l = (TRANS[mod.skillDataMap[k]?.label] || "").toLowerCase(); return `${l.split(" (")[0]}\u0000${["etiquette_other", "magic_universal"].includes(k) ? 1 : 0}${l}`; };
	const keyed = vals.slice(1).map(orderKey);
	if (JSON.stringify(keyed) !== JSON.stringify(keyed.slice().sort())) fails.push(`${c}: options not in label order`);
	vals.slice(1).forEach((k) => { offered.push(k); if (mod.skillPickCategory(k) !== c) fails.push(`${k} is offered under ${c} but belongs to ${mod.skillPickCategory(k)}`); });
}
const want = Object.keys(mod.skillDataMap).filter((k) => !["forbidden_lore", "language_own"].includes(k) && ![].concat(mod.skillDataMap[k].group || []).includes("magic") && mod.skillDataMap[k].pickable !== false);	/* pickable false: only its own source trains it (Language (Linguist), Todo 129) */
eq(offered.slice().sort(), want.slice().sort(), "across the categories, every skill but the Magic Skills, Forbidden Lore and Language (Own), once each");
eq(/<input type="hidden" name="attr_mundane_bonus_lockflag" value="0" class="sheet-pick-lock"\/>\s*<div class="sheet-skill-pick">/.test(block), true, "the lock flag precedes the pick, so the skill pick lock rule applies");
const ledger = stripped.slice(stripped.indexOf('<div class="sheet-tab-content sheet-ledger">'));
eq(ledger.indexOf('name="attr_char_creation_lock"') < ledger.indexOf('class="sheet-mundane-bonus"') && ledger.indexOf('class="sheet-mundane-bonus"') < ledger.indexOf("skill_point_tracker-u"), true, "the row sits below the lock, inside the lock section");
const stripCopy = (html) => (html.match(/<div class="sheet-trained-skills-strip">[\s\S]*?attr_trained_skills_duplicates_summary[\s\S]*?<\/div>\s*<\/div>\s*<\/div>/)?.[0] || "").replace(/\s+/g, " ");
const mundaneBlock = stripped.match(/<div class="sheet-mundane-bonus">[\s\S]*?attr_trained_skills_duplicates_summary[\s\S]*?<\/div>\s*<\/div>\s*<\/div>/)?.[0] || "";
eq(stripCopy(mundaneBlock) !== "" && stripCopy(mundaneBlock) === stripCopy(stripped), true, "the Mundane row repeats the Background and Career Trained Skills strip, markup for markup");
eq(mundaneBlock.indexOf('class="sheet-skill-pick"') < mundaneBlock.indexOf('class="sheet-trained-skills-strip"'), true, "the strip sits below the dropdowns");
eq(/\.sheet-awakened-controller\[value="1"\] ~ \.sheet-tab-content \.sheet-mundane-bonus \{\s*display: none;/.test(css), true, "the row is hidden for Awakened characters");
eq(/input\.sheet-pick-cat\[value="combat"\] ~ select\.sheet-pick-combat,/.test(css), true, "CSS shows the Combat skill select");
eq(/input\.sheet-pick-lock\[value="1"\] ~ \.sheet-skill-pick select \{[^}]*pointer-events: none;/.test(css), true, "the skill pick lock rule disables a fixed pick");
for (const k of ["mundane_bonus_skill-u", "mundane_bonus_skill_title-u", "combat-u", "skill_pick_category-u", "skill_pick_skill-u"]) eq(!!TRANS[k], true, `${k} exists in translation.json`);

console.log = _log;
if (fails.length) { console.log("FAIL\n  " + fails.join("\n  ")); process.exit(1); }
console.log("PASS — Mundane bonus Skill: one non-magical, non-forbidden pick by category and skill, trained, fixed by the lock, Mundane only");
