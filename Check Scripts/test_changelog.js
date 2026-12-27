#!/usr/bin/env node
/* test_changelog.js — the Change Log tab.
 *
 * Executes the whole worker under stub Roll20 globals, registers the real change-log watchers into a
 * registry that can dispatch events, and asserts behaviour rather than text:
 *
 *   G  gating        no row before the creation lock; a row after it; a row when the player opts in;
 *                    opts.always bypasses both
 *   T  toggles       acquired / removed rows for career and ancestry talents, perks and flaws, with the
 *                    right area, display name, detail and "By"; no row for no-op or initialisation events;
 *                    every talent attr has a registered event, exactly once
 *   S  selections    ancestry, background (the locked choice, never the tab selector), primary and secondary
 *                    career; secondary career removal reads removedInfo; a career select's group header is no
 *                    career (S10 to S12, Todo 142)
 *   B  background    every control on the Background tab (63 trained-skill checkboxes, starting item,
 *                    contact, locked choice) has exactly one event and logs Added / Changed / Removed
 *   C  cleanup       Clear Inactive Careers writes one summary row per career that had ticked talents,
 *                    leaves active careers alone, and logs nothing the second time
 *   P  pruning       oldest rows by stored timestamp (not by row order) are removed past the cap
 *   W  wiring        the registrar is called from bootstrapGlobalWatchersOnce, the tab is in tabList and in
 *                    the HTML and CSS, every attr the writer produces has an element and the reverse, every
 *                    translation key resolves, column widths sum to 813, declaration order holds
 *
 * Comment-stripped source is used for every call-site assertion. A test that calls a function directly
 * does not prove the function is called, so the call sites are asserted separately.
 *
 * Usage: node test_changelog.js ghost_of_arcadia.html [ghost_of_arcadia.css]
 */
const fs = require("fs");
const nodePath = require("path");
const say = console.log.bind(console);
console.log = () => {}; // the worker traces on every call

const args = process.argv.slice(2);
const htmlPath = args[0] || "ghost_of_arcadia.html";
const cssPath = args[1] || nodePath.join(nodePath.dirname(htmlPath), "ghost_of_arcadia.css");
const transPath = nodePath.join(nodePath.dirname(htmlPath), "translation.json");

const html = fs.readFileSync(htmlPath, "utf8");
const css = fs.readFileSync(cssPath, "utf8");
const TRANS = JSON.parse(fs.readFileSync(transPath, "utf8"));
const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
/* Declared before first use: the stripper is consumed by the wiring checks below. */
const strip = (js) => js.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const code = strip(worker);

const fails = [];
const check = (name, ok, detail) => { if (!ok) fails.push(`${name}${detail ? ` — ${detail}` : ""}`); };
const eq = (name, got, want) => check(name, got === want, `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);

/* ── Roll20 stubs ────────────────────────────────────────────────────── */
let STORE = {};
let CAPTURE = null;
let ROWSEQ = 0;
const HANDLERS = [];
const on = (ev, fn) => { if (CAPTURE) CAPTURE.push({ events: String(ev).split(/\s+/), fn }); };
const getAttrs = (keys, cb) => {
  const out = {};
  keys.forEach((k) => { out[k] = STORE[k] !== undefined ? STORE[k] : ""; });
  cb(out);
};
const setAttrs = (obj, opt, cb) => {
  Object.assign(STORE, obj);
  const done = typeof opt === "function" ? opt : cb;
  if (typeof done === "function") done();
};
const getSectionIDs = (sec, cb) => {
  const ids = new Set();
  const re = new RegExp(`^${sec}_(-[^_]+)_`);
  Object.keys(STORE).forEach((k) => { const m = k.match(re); if (m) ids.add(m[1]); });
  cb([...ids]);
};
const removeRepeatingRow = (prefix) => { Object.keys(STORE).forEach((k) => { if (k.startsWith(prefix + "_")) delete STORE[k]; }); };
const generateRowID = () => `-r${++ROWSEQ}`;
const MISSES = [];
/* a lookup that misses is recorded: the career label once asked for `<career>-u` and silently fell back to the name */
const getTranslationByKey = (k) => { if (TRANS[k] === undefined) MISSES.push(k); return TRANS[k]; };
Object.assign(globalThis, { on, getAttrs, setAttrs, getSectionIDs, removeRepeatingRow, generateRowID, getTranslationByKey });

let W;
try {
  W = new Function(worker + `
return { logChange, pruneChangeLog, registerChangeLogWatchers, changeLogDescribeToggle, cleanupInactiveCareers,
  careerDataMap, ancestryDataMap, perkDataMap, flawDataMap, backgroundDataMap, skillDataMap, tabList, CHANGELOG_MAX_ROWS, careerTalentEvents,
  spellDataMap, spellRowsRemovedBySheet };`)();
} catch (e) {
  say(`FAIL — worker threw at load: ${e.message}`);
  process.exit(1);
}
say("module loaded and evaluated without error");

CAPTURE = HANDLERS;
W.registerChangeLogWatchers();
CAPTURE = null;
const fire = (token, eventInfo) => HANDLERS.filter((h) => h.events.includes(token)).forEach((h) => h.fn(eventInfo));

const reset = (seed) => { STORE = Object.assign({}, seed || {}); };
const rowsOf = () => {
  const out = [];
  getSectionIDs("repeating_changelog", (ids) => ids.forEach((id) => {
    const p = `repeating_changelog_${id}_`;
    const r = {};
    Object.keys(STORE).filter((k) => k.startsWith(p)).forEach((k) => { r[k.slice(p.length)] = STORE[k]; });
    out.push(r);
  }));
  return out.sort((a, b) => (+a.log_time) - (+b.log_time));
};
const tr = (k) => TRANS[k] || k;
const LOCKED = { char_creation_lock: "1" };

/* Real data to drive the handlers */
const careerKey = Object.keys(W.careerDataMap).find((c) => Object.keys(W.careerDataMap[c].talents || {}).length > 3);
const careerTalent = Object.keys(W.careerDataMap[careerKey].talents)[0];
const ct = W.careerDataMap[careerKey].talents[careerTalent];
const raceKey = Object.keys(W.ancestryDataMap).find((r) => Object.keys(W.ancestryDataMap[r].talents || {}).length);
const raceTalent = Object.keys(W.ancestryDataMap[raceKey].talents)[0];
const rt = W.ancestryDataMap[raceKey].talents[raceTalent];
const perkKey = Object.keys(W.perkDataMap)[0];
const flawKey = Object.keys(W.flawDataMap)[0];
const careerAttr = `${careerKey}_${careerTalent}`;
const tick = (attr, prev, next, sourceType) => fire(`change:${attr}`, { sourceAttribute: attr, previousValue: prev, newValue: next, sourceType: sourceType || "player" });

/* ── G. Gating ───────────────────────────────────────────────────────── */
reset({ changelog_log_creation: "0" });
tick(careerAttr, "0", "1");
eq("G1 no row before the creation lock when the player has unticked the option", rowsOf().length, 0);
reset();
tick(careerAttr, "0", "1");
eq("G1b a row before the lock when the option was never touched (checked by default)", rowsOf().length, 1);
reset(LOCKED);
tick(careerAttr, "0", "1");
eq("G2 a row after the creation lock", rowsOf().length, 1);
reset({ changelog_log_creation: "1" });
tick(careerAttr, "0", "1");
eq("G3 a row when the player opts in during creation", rowsOf().length, 1);
reset();
W.logChange([{ by: "sheet", area: "career", change: "cleared", subject: "x", detail: "y" }], { always: true });
eq("G4 opts.always bypasses the gate", rowsOf().length, 1);
reset({ changelog_log_creation: "0" });
W.logChange([{ by: "sheet", area: "career", change: "cleared", subject: "x", detail: "y" }]);
eq("G5 logChange alone does not bypass the gate", rowsOf().length, 0);
check("G6 the option's checkbox is checked by default in the markup", /<input type="checkbox" name="attr_changelog_log_creation" value="1" checked\/>/.test(html));

/* ── T. Toggles ──────────────────────────────────────────────────────── */
reset(LOCKED);
tick(careerAttr, "0", "1");
let r = rowsOf()[0] || {};
eq("T1 career area", r.log_area, tr("changelog_area_career-u"));
eq("T1 career change", r.log_change, tr("changelog_change_acquired-u"));
eq("T1 career subject is the resolved display name", r.log_subject, tr(ct.name_key));
check("T1 career detail names the career, tier and cost",
  (r.log_detail || "").includes(tr(`career_${careerKey}-u`) !== `career_${careerKey}-u` ? tr(`career_${careerKey}-u`) : W.careerDataMap[careerKey].name)
  && (r.log_detail || "").includes(`${tr("changelog_tier-u")} ${ct.tier}`)
  && (r.log_detail || "").includes(`${ct.cost} ${tr("changelog_xp-u")}`), r.log_detail);
check("T1b no translation lookup missed while logging a career acquire", MISSES.length === 0, JSON.stringify(MISSES));
eq("T1 By is Player for a player click", r.log_by, tr("changelog_by_player-u"));
eq("T1 preview equals detail (CSS truncates, JS does not)", r.log_detail_preview, r.log_detail);
check("T1 timestamp and When are written", /^\d{13,}$/.test(r.log_time || "") && /^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(r.log_when || ""), `${r.log_time} / ${r.log_when}`);

reset(LOCKED);
tick(careerAttr, "1", "0");
eq("T2 untick logs Removed", (rowsOf()[0] || {}).log_change, tr("changelog_change_removed-u"));
reset(LOCKED);
tick(careerAttr, "0", "1", "sheetworker");
eq("T3 a sheet-driven tick logs By Sheet", (rowsOf()[0] || {}).log_by, tr("changelog_by_sheet-u"));

reset(LOCKED);
tick(careerAttr, "0", "0"); tick(careerAttr, "", "0"); tick(careerAttr, undefined, "0"); tick(careerAttr, "1", "1");
eq("T4 no-op and initialisation events log nothing", rowsOf().length, 0);

reset(LOCKED);
tick(`${raceKey}_${raceTalent}`, "0", "1");
r = rowsOf()[0] || {};
eq("T5 ancestry area", r.log_area, tr("changelog_area_ancestry-u"));
eq("T5 ancestry subject", r.log_subject, tr(rt.name_key));
reset(LOCKED);
tick(`perk_${perkKey}`, "0", "1");
r = rowsOf()[0] || {};
eq("T6 perk area", r.log_area, tr("changelog_area_perk-u"));
eq("T6 perk subject", r.log_subject, tr(W.perkDataMap[perkKey].name));
reset(LOCKED);
tick(`flaw_${flawKey}`, "0", "1");
r = rowsOf()[0] || {};
eq("T7 flaw area", r.log_area, tr("changelog_area_flaw-u"));
eq("T7 flaw subject", r.log_subject, tr(W.flawDataMap[flawKey].name));
reset(LOCKED);
W.changeLogDescribeToggle("perk_institutional_weight_institution") && fails.push("T8 the institution text attr must not be a logged toggle");
tick("perk_institutional_weight_institution", "0", "1");
tick("not_a_talent_at_all", "0", "1");
eq("T8 unknown attrs log nothing", rowsOf().length, 0);

/* every talent attr has a registered event, exactly once */
const tokens = {};
HANDLERS.forEach((h) => h.events.forEach((e) => { tokens[e] = (tokens[e] || 0) + 1; }));
const want = [];
Object.entries(W.careerDataMap).forEach(([c, d]) => Object.keys(d.talents || {}).forEach((t) => want.push(`change:${c}_${t}`)));
Object.entries(W.ancestryDataMap).forEach(([c, d]) => Object.keys(d.talents || {}).forEach((t) => want.push(`change:${c}_${t}`)));
Object.keys(W.perkDataMap).forEach((k) => want.push(`change:perk_${k}`));
Object.keys(W.flawDataMap).forEach((k) => want.push(`change:flaw_${k}`));
const missing = want.filter((t) => !tokens[t]);
const dup = Object.keys(tokens).filter((t) => tokens[t] > 1);
check("T9 every career, ancestry, perk and flaw talent has a registered event", missing.length === 0, `${missing.length} missing, e.g. ${missing.slice(0, 3)}`);
check("T9 no event token is registered twice", dup.length === 0, dup.slice(0, 3).join(", "));
eq("T9 the registrar makes exactly 6 on() registrations", HANDLERS.length, 6);

/* ── S. Selections ───────────────────────────────────────────────────── */
const sel = (attr, prev, next, sourceType) => fire(`change:${attr.startsWith("repeating_secondarycareer_") ? "repeating_secondarycareer:secondary_career" : attr}`,
  { sourceAttribute: attr, previousValue: prev, newValue: next, sourceType: sourceType || "player" });
const races = Object.keys(W.ancestryDataMap);
reset(LOCKED);
sel("showracials", races[0], races[1]);
r = rowsOf()[0] || {};
eq("S1 ancestry area", r.log_area, tr("changelog_area_ancestry-u"));
eq("S1 ancestry change", r.log_change, tr("changelog_change_changed-u"));
check("S1 detail reads old -> new", /\S+ -> \S+/.test(r.log_detail || ""), r.log_detail);
reset(LOCKED);
sel("showracials", "", races[0]);
eq("S2 first selection logs Added", (rowsOf()[0] || {}).log_change, tr("changelog_change_added-u"));
reset(LOCKED);
sel("showracials", races[0], races[0]);
eq("S3 an unchanged selection logs nothing", rowsOf().length, 0);
const bgs = Object.keys(W.backgroundDataMap);
reset(LOCKED);
sel("background_locked_choice", bgs[0], bgs[1]);
r = rowsOf()[0] || {};
eq("S4 background area", r.log_area, tr("changelog_area_background-u"));
eq("S4 background subject is the new background's name", r.log_subject, tr(W.backgroundDataMap[bgs[1]].name));
const careers = Object.keys(W.careerDataMap);
reset(LOCKED);
sel("primary_career", "", careers[0]);
eq("S5 primary career area", (rowsOf()[0] || {}).log_area, tr("changelog_area_career-u"));
/* A player's pick on a later career row is logged by the buy-in watcher (Todo 154; test_career_refusal.js), so these cases are the sheet's own writes */
reset(LOCKED);
sel("repeating_secondarycareer_-abc_secondary_career", careers[0], careers[1], "sheetworker");
eq("S6 secondary career change logs", rowsOf().length, 1);
reset(LOCKED);
sel("repeating_secondarycareer_-abc_secondary_career", careers[0], careers[1]);
eq("S6b a player's later career pick is left to the buy-in watcher", rowsOf().length, 0);
reset(Object.assign({}, LOCKED, { secondary_career_refused: JSON.stringify({ row: "repeating_secondarycareer_-abc_secondary_career", career: careers[1], cost: 20, available: 5 }) }));
sel("repeating_secondarycareer_-abc_secondary_career", careers[1], "", "sheetworker");
eq("S6c the sheet putting a refused pick back logs nothing", rowsOf().length, 0);
reset(LOCKED);
fire("remove:repeating_secondarycareer", { sourceAttribute: "repeating_secondarycareer_-abc", sourceType: "player",
  removedInfo: { "repeating_secondarycareer_-abc_secondary_career": careers[0] } });
r = rowsOf()[0] || {};
eq("S7 secondary removal logs Removed", r.log_change, tr("changelog_change_removed-u"));
reset(LOCKED);
fire("remove:repeating_secondarycareer", { sourceAttribute: "repeating_secondarycareer_-abc", sourceType: "player", removedInfo: {} });
eq("S8 a removal with no career value logs nothing", rowsOf().length, 0);
/* Todo 142: a career select's group header (1A, 1S, 2A, 2S, 2P) is no career */
reset(LOCKED);
sel("repeating_secondarycareer_-abc_secondary_career", "", "2A");
eq("S10 picking a group header on an empty row logs nothing", rowsOf().length, 0);
reset(LOCKED);
sel("repeating_secondarycareer_-abc_secondary_career", careers[0], "2A", "sheetworker");
r = rowsOf()[0] || {};
check("S11 a career changed to a group header logs Removed, ending '-> -'", r.log_change === tr("changelog_change_removed-u") && / -> -$/.test(r.log_detail || ""), JSON.stringify(r));
reset(LOCKED);
sel("primary_career", "1A", careers[0]);
r = rowsOf()[0] || {};
check("S12 a group header changed to a career logs Added, with no header in the detail", r.log_change === tr("changelog_change_added-u") && !/1A/.test(r.log_detail || ""), JSON.stringify(r));
reset(LOCKED);
fire("remove:repeating_secondarycareer", { sourceAttribute: "repeating_secondarycareer_-abc", sourceType: "player",
  removedInfo: { "repeating_secondarycareer_-abc_secondary_career": "2S" } });
eq("S12 deleting a row left on a group header logs nothing", rowsOf().length, 0);
const tokensAll = HANDLERS.flatMap((h) => h.events);
check("S9 background_choice (the tab-browsing selector) has no handler", !tokensAll.includes("change:background_choice"));
check("S9 no handler listens for the nonexistent bg_<race>_talent attr", !tokensAll.some((t) => /^change:bg_[a-z0-9]+_talent$/.test(t)));
reset(LOCKED);
sel("background_choice", bgs[0], bgs[1]);
eq("S9 a tab click on a background logs nothing", rowsOf().length, 0);

/* ── SP. Spell rows deleted by the player ─────────────────────────────── */
const spSchool = "magic_elemental";
const spKey = Object.keys(W.spellDataMap[spSchool])[0];
const spd = W.spellDataMap[spSchool][spKey];
const spRow = "repeating_spellpreset_-sp1_";
const spRemoved = (info, extra) => fire("remove:repeating_spellpreset", Object.assign({ sourceAttribute: "repeating_spellpreset_-sp1", sourceType: "player", removedInfo: info }, extra));
reset(LOCKED);
spRemoved({ [spRow + "spellpreset_school_key"]: spSchool, [spRow + "spellpreset_spell_key"]: spKey, [spRow + "spellpreset_xp_mdr"]: String(spd.xp), [spRow + "spellpreset_name_display_mdr"]: "stored name" });
r = rowsOf()[0] || {};
eq("SP1 a deleted spell row logs one row", rowsOf().length, 1);
eq("SP1 area and change", `${r.log_area}|${r.log_change}|${r.log_by}`, `${tr("changelog_area_spell-u")}|${tr("changelog_change_removed-u")}|${tr("changelog_by_player-u")}`);
eq("SP1 subject is the spell's display name", r.log_subject, tr(spd.name_key));
eq("SP1 detail names the school and the refunded cost", r.log_detail, `${tr(`${spSchool}-u`)} - ${spd.xp} ${tr("changelog_xp-u")} ${tr("changelog_detail_refunded-u")}`);
reset(LOCKED);
spRemoved({ [spRow + "spellpreset_ac_mdr"]: "", [spRow + "spellpreset_prepared_mdr"]: "0" });
eq("SP2 a row that never held a spell logs nothing", rowsOf().length, 0);
reset(LOCKED);
spRemoved({ [spRow + "spellpreset_spell_elemental"]: `${spSchool}::${spKey}` });
r = rowsOf()[0] || {};
eq("SP3 with only the school select stored the spell is still identified", JSON.stringify([r.log_subject, r.log_detail]), JSON.stringify([tr(spd.name_key), tr(`${spSchool}-u`)]));
reset(LOCKED);
spRemoved({ [spRow + "spellpreset_school_key"]: spSchool, [spRow + "spellpreset_spell_key"]: "zz_gone_spell", [spRow + "spellpreset_name_display_mdr"]: "Stored Gone Name", [spRow + "spellpreset_xp_mdr"]: "7" });
r = rowsOf()[0] || {};
eq("SP4 a spell no longer in the map logs under the name the row stored", JSON.stringify([r.log_subject, r.log_detail]), JSON.stringify(["Stored Gone Name", `${tr(`${spSchool}-u`)} - 7 ${tr("changelog_xp-u")} ${tr("changelog_detail_refunded-u")}`]));
reset(LOCKED);
W.spellRowsRemovedBySheet.add("-sp9");
spRemoved({ [spRow.replace("-sp1", "-sp9") + "spellpreset_school_key"]: spSchool, [spRow.replace("-sp1", "-sp9") + "spellpreset_spell_key"]: spKey }, { sourceAttribute: "repeating_spellpreset_-sp9", sourceType: "sheetworker" });
eq("SP5 a row the reconcile pass deleted is not logged a second time", rowsOf().length, 0);
reset(LOCKED);
spRemoved({ [spRow + "spellpreset_school_key"]: spSchool, [spRow + "spellpreset_spell_key"]: spKey }, { sourceType: "sheetworker" });
eq("SP6 a sheet-sourced removal reads By Sheet", (rowsOf()[0] || {}).log_by, tr("changelog_by_sheet-u"));
spRemoved({});
check("SP7 an empty removal does not throw and the manual spell section is not logged", !HANDLERS.some((h) => h.events.includes("remove:repeating_spellsmdr")));

/* ── B. Background tab: every control is logged ──────────────────────── */
/* The skill choice rows' own boxes (bg_<background>_<family>_choice_mdr_checkbox, Todo 127) are not trained skills: the row's watcher logs the tick it writes (test_skill_choices.js W6). */
const bgSkillAttrs = [...new Set([...html.matchAll(/name="attr_(bg_[a-z0-9_]+_mdr_checkbox)"/g)].map((m) => m[1]))].filter((a) => !/_choice_mdr_checkbox$/.test(a));
const bgItemVals = [...html.matchAll(/name="attr_background_starting_item_choice"[^>]*value="([^"]+)"/g)].map((m) => m[1]);
const bgContactVals = [...html.matchAll(/name="attr_background_contact_choice"[^>]*value="([^"]+)"/g)].map((m) => m[1]);
/* 64 distinct background skill checkboxes since Science (Alchemy) joined the Academic list (Todo 65, 2026-12-23). */
check("B0 the markup scan found the controls", bgSkillAttrs.length === 64 && bgItemVals.length === 39 && bgContactVals.length === 39,
  `${bgSkillAttrs.length}/${bgItemVals.length}/${bgContactVals.length}`);
const regCount = (tok) => tokensAll.filter((t) => t === tok).length;
const bgAttrs = [...bgSkillAttrs, "background_starting_item_choice", "background_contact_choice", "background_locked_choice"];
const badReg = bgAttrs.filter((a) => regCount(`change:${a}`) !== 1);
check("B1 every Background tab attr has exactly one registered event", badReg.length === 0, badReg.slice(0, 4).join(", "));
const skillLabel = (a) => tr(W.skillDataMap[a.replace(/^bg_|_mdr_checkbox$/g, "")].label);
let badSkill = [];
bgSkillAttrs.forEach((a) => {
  reset(Object.assign({ background_locked_choice: bgs[0] }, LOCKED));
  tick(a, "0", "1");
  const x = rowsOf()[0] || {};
  if (rowsOf().length !== 1 || x.log_area !== tr("changelog_area_background-u") || x.log_change !== tr("changelog_change_added-u") ||
      x.log_subject !== skillLabel(a) || !String(x.log_detail).includes(tr("changelog_background_skill-u")) ||
      !String(x.log_detail).includes(tr(W.backgroundDataMap[bgs[0]].name))) badSkill.push(a);
});
check("B2 ticking each trained skill logs Added with the skill and the chosen background", badSkill.length === 0, badSkill.slice(0, 4).join(", "));
reset(LOCKED);
tick(bgSkillAttrs[0], "1", "0");
eq("B3 unticking logs Removed", (rowsOf()[0] || {}).log_change, tr("changelog_change_removed-u"));
reset(LOCKED);
tick(bgSkillAttrs[0], "1", "0", "sheetworker");
eq("B3 a sheet-driven untick is recorded By Sheet", (rowsOf()[0] || {}).log_by, tr("changelog_by_sheet-u"));
reset(LOCKED);
tick(bgSkillAttrs[0], "1", "1");
tick(bgSkillAttrs[0], "0", "0");
tick(bgSkillAttrs[0], undefined, "0");
eq("B4 a no-op skill event logs nothing", rowsOf().length, 0);
reset(Object.assign({ background_choice: bgs[1] }, LOCKED));
tick(bgSkillAttrs[0], "0", "1");
check("B5 with no locked choice the detail names the browsed background", String((rowsOf()[0] || {}).log_detail).includes(tr(W.backgroundDataMap[bgs[1]].name)));
reset(LOCKED);
tick(bgSkillAttrs[0], "0", "1");
check("B5 with neither choice the detail still logs", rowsOf().length === 1 && /- -$/.test(String(rowsOf()[0].log_detail)), (rowsOf()[0] || {}).log_detail);
const itemLabel = (kind, k) => { for (const d of Object.values(W.backgroundDataMap)) if (d[kind] && d[kind][k]) return tr(d[kind][k].name); return null; };
[["background_starting_item_choice", "starting_kit", bgItemVals, "changelog_background_item-u"],
 ["background_contact_choice", "contacts", bgContactVals, "changelog_background_contact-u"]].forEach(([attr, kind, vals, head]) => {
  const unresolved = vals.filter((v) => !itemLabel(kind, v));
  check(`B6 every ${attr} value resolves to a DataMap entry`, unresolved.length === 0, unresolved.slice(0, 3).join(", "));
  reset(LOCKED);
  sel(attr, "", vals[0]);
  let x = rowsOf()[0] || {};
  eq(`B6 ${attr} tick logs Added`, x.log_change, tr("changelog_change_added-u"));
  eq(`B6 ${attr} subject is the item name`, x.log_subject, itemLabel(kind, vals[0]));
  check(`B6 ${attr} detail names the kind`, String(x.log_detail).startsWith(tr(head)), x.log_detail);
  reset(LOCKED);
  sel(attr, vals[0], vals[1]);
  x = rowsOf()[0] || {};
  eq(`B6 ${attr} switching logs Changed`, x.log_change, tr("changelog_change_changed-u"));
  check(`B6 ${attr} switching reads old -> new`, String(x.log_detail).includes(`${itemLabel(kind, vals[0])} -> ${itemLabel(kind, vals[1])}`), x.log_detail);
  reset(LOCKED);
  sel(attr, vals[0], "");
  x = rowsOf()[0] || {};
  eq(`B6 ${attr} untick logs Removed`, x.log_change, tr("changelog_change_removed-u"));
  eq(`B6 ${attr} untick keeps the item as subject`, x.log_subject, itemLabel(kind, vals[0]));
  reset(LOCKED);
  sel(attr, vals[0], vals[0]);
  eq(`B6 ${attr} an unchanged value logs nothing`, rowsOf().length, 0);
  reset(LOCKED);
  sel(attr, "", "not_a_real_key");
  check(`B6 ${attr} an unknown key logs without throwing`, rowsOf().length === 1);
});
reset(LOCKED);
sel("background_starting_item_choice", "", bgItemVals[0]);
sel("background_contact_choice", "", bgContactVals[0]);
eq("B7 the two single-attr groups log independently", rowsOf().length, 2);

/* ── C. Clear Inactive Careers ───────────────────────────────────────── */
const cs = Object.keys(W.careerDataMap).filter((c) => Object.keys(W.careerDataMap[c].talents || {}).length >= 3);
const [inactive, active] = [cs[0], cs[1]];
const tIn = Object.keys(W.careerDataMap[inactive].talents).slice(0, 3);
const tAct = Object.keys(W.careerDataMap[active].talents).slice(0, 2);
const seedClear = (extra) => {
  const s = Object.assign({}, extra);
  Object.keys(W.careerDataMap).forEach((c) => { s[`${c}_ready`] = "0"; });
  s[`${active}_ready`] = "1";
  tIn.forEach((t) => { s[`${inactive}_${t}`] = "1"; });
  tAct.forEach((t) => { s[`${active}_${t}`] = "1"; });
  reset(s);
};
const runClear = () => { try { W.cleanupInactiveCareers(); } catch (e) { fails.push(`C threw: ${e.message}`); } };
seedClear(LOCKED);
runClear();
let rows = rowsOf();
eq("C1 one summary row for the one inactive career that had ticked talents", rows.length, 1);
r = rows[0] || {};
eq("C1 area and change", `${r.log_area}|${r.log_change}`, `${tr("changelog_area_career-u")}|${tr("changelog_change_cleared-u")}`);
check("C1 detail has the count and names every cleared talent",
  (r.log_detail || "").startsWith(`3 ${tr("changelog_detail_talents-u")}`)
  && tIn.every((t) => (r.log_detail || "").includes(tr(W.careerDataMap[inactive].talents[t].name_key))), r.log_detail);
check("C2 the inactive career's talents are cleared", tIn.every((t) => STORE[`${inactive}_${t}`] === "0"));
check("C3 the active career's talents are untouched", tAct.every((t) => STORE[`${active}_${t}`] === "1"));
runClear();
eq("C4 a second clear logs nothing", rowsOf().length, 1);
seedClear({ changelog_log_creation: "0" });
runClear();
eq("C5 before the lock with the option unticked the clear still clears but logs nothing", rowsOf().length, 0);
check("C5 and the talents are still cleared", tIn.every((t) => STORE[`${inactive}_${t}`] === "0"));

/* ── R. Row ids ──────────────────────────────────────────────────────── */
/* Roll20's generateRowID counts up from a random start and then replaces "_" with "Z". "_" follows "Z" in the id alphabet, so a run of
   ids that crosses Y, Z, _ repeats one, and rows written in a single setAttrs under a repeated id overwrite each other. The generator
   below is Roll20's own algorithm with the random start made explicit, so a run can be placed across the boundary. */
const ID_ALPHA = "-0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijklmnopqrstuvwxyz";
const roll20Gen = (start, prefix = "-P8CCUYT") => {
  const d = new Array(12).fill(0); d[11] = start; let first = true;
  return () => {
    if (!first) { let f = 11; for (; f >= 0 && d[f] === 63; f--) d[f] = 0; d[f]++; }
    first = false;
    return (prefix + d.map((i) => ID_ALPHA[i]).join("")).replace(/_/g, "Z");
  };
};
const rowEntries = (n) => Array.from({ length: n }, (_, i) => ({ by: "sheet", area: "career", change: "unticked", subject: "S", detail: `Tier ${i + 1}` }));
const savedGen = globalThis.generateRowID;
const probe = roll20Gen(33), probeIds = Array.from({ length: 7 }, () => probe());
check("R0 the stand-in reproduces Roll20: a run across the boundary repeats an id", new Set(probeIds).size === 6, probeIds.join(" "));
let lostStarts = [];
for (let start = 0; start < 64; start++) {
  globalThis.generateRowID = roll20Gen(start, "-Q" + String(start).padStart(7, "0")); // a fresh millisecond bucket each time
  reset(LOCKED);
  W.logChange(rowEntries(7), { always: true });
  const got = rowsOf().map((r) => r.log_detail).sort().join("|");
  if (got !== rowEntries(7).map((e) => e.detail).sort().join("|")) lostStarts.push(start);
}
check("R1 seven rows are all written wherever the random start falls", lostStarts.length === 0, `lost rows when the start index was ${lostStarts}`);
globalThis.generateRowID = roll20Gen(33);
reset(LOCKED);
W.logChange(rowEntries(7), { always: true });
eq("R2 the run that repeats an id still writes every row", rowsOf().length, 7);
/* Two calls in the same millisecond: Roll20 can hand the second call ids the first already used, and rows are not overwritten across calls either. */
globalThis.generateRowID = roll20Gen(33, "-SAMEMS00");
reset(LOCKED);
W.logChange(rowEntries(3), { always: true });
globalThis.generateRowID = roll20Gen(33, "-SAMEMS00"); // the same run again
W.logChange(rowEntries(3).map((e) => ({ ...e, detail: "second " + e.detail })), { always: true });
eq("R4 a second call in the same millisecond does not overwrite the first call's rows", rowsOf().length, 6);
globalThis.generateRowID = () => "-same";
reset(LOCKED);
let hung = false;
try { W.logChange(rowEntries(3), { always: true }); } catch (e) { hung = true; }
check("R3 a generator that never varies terminates (bounded retries) instead of hanging", !hung);
globalThis.generateRowID = savedGen;

/* ── P. Pruning ──────────────────────────────────────────────────────── */
const cap = W.CHANGELOG_MAX_ROWS;
reset(LOCKED);
const order = Array.from({ length: cap + 5 }, (_, i) => i);
order.sort((a, b) => ((a * 7919) % 101) - ((b * 7919) % 101)); // shuffle row creation order away from time order
order.forEach((i) => { STORE[`repeating_changelog_-p${i}_log_time`] = String(1000 + i); STORE[`repeating_changelog_-p${i}_log_subject`] = `row${i}`; });
W.pruneChangeLog();
rows = rowsOf();
eq("P1 pruned to the cap", rows.length, cap);
check("P2 the oldest five by timestamp were removed, regardless of row order",
  [0, 1, 2, 3, 4].every((i) => !rows.some((x) => x.log_subject === `row${i}`)) && rows.some((x) => x.log_subject === "row5"));
reset(LOCKED);
Array.from({ length: cap }, (_, i) => i).forEach((i) => { STORE[`repeating_changelog_-q${i}_log_time`] = String(1000 + i); });
W.logChange([{ by: "player", area: "perk", change: "acquired", subject: "new", detail: "" }]);
eq("P3 a write past the cap prunes in the same flow", rowsOf().length, cap);

/* ── W. Wiring ───────────────────────────────────────────────────────── */
check("W1 bootstrapGlobalWatchersOnce calls registerChangeLogWatchers",
  /const bootstrapGlobalWatchersOnce\s*=\s*\(\)\s*=>\s*\{[\s\S]{0,2500}?registerChangeLogWatchers\s*\(\s*\)\s*;/.test(code));
check("W2 cleanupInactiveCareers calls logChange",
  /const cleanupInactiveCareers\s*=\s*\(\)\s*=>\s*\{[\s\S]{0,6000}?logChange\s*\(\s*clearedLog\s*\)/.test(code));
check("W3 tabList carries changelog", W.tabList.includes("changelog"));
check("W4 the tab button exists", /<button type="action" name="act_changelog"/.test(html));
check("W5 the tab content div exists", /<div class="sheet-tab-content sheet-changelog">/.test(html));
check("W6 CSS shows the tab", /\[value="changelog"\] ~ \.sheet-changelog\b/.test(css));
check("W7 CSS highlights the tab button", /\[value="changelog"\] ~ \.sheet-tab-buttons button\[name="act_changelog"\]/.test(css));

/* every attr the writer produces has an element in the fieldset, and the reverse */
reset(LOCKED);
W.logChange([{ by: "player", area: "perk", change: "acquired", subject: "s", detail: "d" }]);
const written = new Set(Object.keys(STORE).filter((k) => k.startsWith("repeating_changelog_")).map((k) => k.replace(/^repeating_changelog_-[^_]+_/, "")));
const fs1 = html.match(/<fieldset class="repeating_changelog">([\s\S]*?)<\/fieldset>/);
check("W8 the repeating_changelog fieldset exists", !!fs1);
const declared = new Set([...(fs1 ? fs1[1] : "").matchAll(/name="attr_([a-z_]+)"/g)].map((m) => m[1]));
check("W8 every written attr has an element", [...written].every((a) => declared.has(a)), `missing: ${[...written].filter((a) => !declared.has(a))}`);
/* log_expand is the player-owned per-row expand toggle: declared, deliberately never written (W15 asserts the worker leaves it alone) */
const PLAYER_OWNED = new Set(["log_expand"]);
check("W8 every element has a writer", [...declared].every((a) => written.has(a) || PLAYER_OWNED.has(a)), `unwritten: ${[...declared].filter((a) => !written.has(a) && !PLAYER_OWNED.has(a))}`);

/* translation keys */
const tabBlock = (html.match(/<div class="sheet-tab-content sheet-changelog">([\s\S]*?)<!-- -{5,}|<div class="sheet-tab-content sheet-changelog">[\s\S]{0,6000}/) || [""])[0];
const used = new Set([...tabBlock.matchAll(/data-i18n="([^"]+)"/g)].map((m) => m[1]));
used.add("changelog-u"); // the tab button
["ancestry", "background", "career", "flaw", "perk", "spell"].forEach((a) => used.add(`changelog_area_${a}-u`));
["acquired", "added", "changed", "cleared", "removed", "renamed", "retired", "unticked", "updated"].forEach((c) => used.add(`changelog_change_${c}-u`));
["changelog_by_player-u", "changelog_by_sheet-u", "changelog_xp-u", "changelog_tier-u", "changelog_detail_talents-u",
  "changelog_detail_ac-u", "changelog_detail_net_spell_xp-u", "changelog_detail_net_xp-u", "changelog_detail_refunded-u", "changelog_detail_retired-u",
  "changelog_detail_spell_retired-u", "changelog_detail_unmet-u", "strain-u",
  "changelog_background_contact-u", "changelog_background_item-u", "changelog_background_skill-u"].forEach((k) => used.add(k));
const absent = [...used].filter((k) => !TRANS[k]);
check("W9 every translation key the tab and the writer use exists", absent.length === 0, absent.join(", "));

/* column widths */
const cols = ["when", "by", "area", "change", "subject", "detail", "toggle"].map((c) => {
  const m = css.match(new RegExp(`\\.sheet-changelog \\.changelog-${c}\\s*\\{\\s*flex:\\s*0 0 (\\d+)px`));
  return m ? +m[1] : NaN;
});
eq("W10 column widths sum to 813", cols.reduce((a, b) => a + b, 0), 813);

/* per-row expand: the checkbox precedes the panel as a sibling, the panel is hidden until ticked, and the tooltip bubble is kept */
const clItem = html.match(/<fieldset class="repeating_changelog">([\s\S]*?)<\/fieldset>/);
const clBody = clItem ? clItem[1] : "";
const clBox = clBody.indexOf('name="attr_log_expand"');
const clPanel = clBody.indexOf('sheet-changelog-expanded');
check("W12 expand checkbox is declared once, before the panel, with value 1",
  (clBody.match(/name="attr_log_expand"/g) || []).length === 1 && clBox >= 0 && clBox < clPanel && /name="attr_log_expand" value="1"/.test(clBody));
check("W13 the panel shows the same detail attr as the tooltip, and the tooltip bubble is kept",
  (clBody.match(/name="attr_log_detail"/g) || []).length === 2 && /sheet-tooltip-bubble/.test(clBody));
check("W14 the panel is hidden by default and shown only by the checked sibling rule",
  /\.sheet-changelog-expanded\s*\{[^}]*display:\s*none/.test(css) &&
  /sheet-changelog-expand:checked ~ \.sheet-changelog-expanded\s*\{\s*display:\s*block/.test(css));
check("W15 the worker never writes log_expand (player-owned)", !/log_expand/.test(code));
check("W16 the expand title key exists", !!TRANS["changelog_expand_title-u"]);

/* declaration order: the registrar's inputs precede it */
const at = (re) => { const m = code.search(re); return m < 0 ? Infinity : m; };
check("W11 careerTalentEvents is declared before registerChangeLogWatchers",
  at(/const careerTalentEvents\s*=/) < at(/const registerChangeLogWatchers\s*=/));
check("W11 getCareerKeyFromSourceAttr is declared before changeLogDescribeToggle",
  at(/const getCareerKeyFromSourceAttr\s*=/) < at(/const changeLogDescribeToggle\s*=/));

/* no other handler listens to the log's own attrs */
check("W12 nothing registers a change handler on the log section",
  !/on\(\s*[`"'][^`"']*repeating_changelog/.test(code));

if (fails.length) {
  say(`FAIL — ${fails.length} check(s):`);
  fails.forEach((f) => say("  " + f));
  process.exit(1);
}
say("PASS — the Change Log gates, records, prunes, and is wired into the tab, the CSS and the translations.");
