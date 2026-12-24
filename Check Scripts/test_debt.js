#!/usr/bin/env node
/*
 * Ghost of Arcadia — Debt (Core Rules Step 11) proof.
 *
 * One optional Debt, chosen at character creation. The tier writes ONE `debt`
 * Money Ledger row (the credit grant); repayments are `debt_repayment` rows;
 * Blood Debt is mutually exclusive with it; the tier freezes at the creation
 * lock. The harness EXECUTES the whole worker and dispatches change: and
 * remove: events from setAttrs (honouring { silent: true }), because the grant
 * works through the ledger's own watcher and a harness that does not dispatch
 * would pass a build whose watchers are never wired.
 *
 * Usage: node test_debt.js ghost_of_arcadia.html [css] [translation.json]
 */
const fs = require("fs");
const path = require("path");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const cssPath = process.argv[3] || htmlPath.replace(/\.html$/, ".css");
const trPath = process.argv[4] || path.join(path.dirname(htmlPath), "translation.json");
const raw = fs.readFileSync(htmlPath, "utf8");
const css = fs.readFileSync(cssPath, "utf8");
const TR = JSON.parse(fs.readFileSync(trPath, "utf8"));
const js = raw.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const stripped = js.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const REAL_LOG = console.log;
console.log = () => {};   /* the worker traces under debug_on; the verdict below uses REAL_LOG */
const fails = [];
const bad = (m) => fails.push(m);
const eq = (got, want, what) => { if (got !== want) bad(`${what}: got ${JSON.stringify(got)} want ${JSON.stringify(want)}`); };

/* ── Roll20 stubs with event dispatch ────────────────────────────────── */
let STORE = {};
const H = {};
let ROWSEQ = 0;
const SEC = "repeating_moneyledger_";
const patToRe = (ev) => new RegExp("^" + ev.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\\:/g, ":") + "$");
const rowIds = () => [...new Set(Object.keys(STORE).filter((k) => k.startsWith(SEC)).map((k) => k.slice(SEC.length).split("_")[0]))];
const fire = (ev, attr) => {
  Object.keys(H).forEach((e) => {
    let hit = e === ev;
    if (!hit && /^change:repeating_moneyledger:/.test(e) && /^change:repeating_moneyledger_/.test(ev)) {
      const col = e.split(":")[2];
      hit = ev.endsWith("_" + col);
    }
    if (hit) H[e].slice().forEach((f) => f({ sourceAttribute: attr || "" }));
  });
};
const on = (ev, fn) => String(ev).split(/\s+/).forEach((e) => (H[e] = H[e] || []).push(fn));
const getAttrs = (keys, cb) => { const o = {}; keys.forEach((k) => { const lk = k.toLowerCase(); o[k] = STORE[lk] !== undefined ? STORE[lk] : ""; }); cb(o); };
const setAttrs = (obj, opt, cb) => {
  const silent = opt && typeof opt === "object" && opt.silent;
  const done = typeof opt === "function" ? opt : cb;
  const changed = [];
  Object.keys(obj).forEach((raw) => { const k = raw.toLowerCase(); if (STORE[k] !== obj[raw]) changed.push(k); STORE[k] = obj[raw]; });
  if (!silent) changed.forEach((k) => fire(`change:${k}`, k));
  if (typeof done === "function") done();
};
const getSectionIDs = (sec, cb) => cb(sec === "moneyledger" ? rowIds() : []);
const removeRepeatingRow = (name) => {
  name = name.toLowerCase();
  Object.keys(STORE).filter((k) => k.startsWith(name + "_")).forEach((k) => delete STORE[k]);
  fire("remove:" + name.replace(/_[^_]+$/, ""), name);
};
const generateRowID = () => "-Row" + (++ROWSEQ);
Object.assign(globalThis, { on, getAttrs, setAttrs, getSectionIDs, removeRepeatingRow, generateRowID,
  getTranslationByKey: (k) => TR[k] !== undefined ? TR[k] : k });

let mod;
try {
  mod = new Function(js + "\nregisterFlawSummaryWatcher();\nreturn { debtTierDataMap, debtTierKey, applyDebtTier, recalcDebt, recalcMoneyLedger, recalcFlawSummary };")();
} catch (e) { REAL_LOG("FAIL — worker threw at load:\n  " + e.message); process.exit(1); }

/* a player edit: write the attr and dispatch its change event */
const user = (obj) => setAttrs(obj);
const fresh = (extra) => { STORE = { ...(extra || {}) }; ROWSEQ = 0; };
const addRow = (id, choice, credit, debit) => user({
  [`${SEC}${id}_money_choice`]: choice,
  [`${SEC}${id}_money_credit`]: credit === undefined ? "" : String(credit),
  [`${SEC}${id}_money_debit`]: debit === undefined ? "" : String(debit),
});
const ledgerRows = () => rowIds().map((id) => ({ id, choice: STORE[`${SEC}${id}_money_choice`], credit: STORE[`${SEC}${id}_money_credit`], desc: STORE[`${SEC}${id}_money_description`] }));

/* ── 1. Static: data, order, call sites, single registration ─────────── */
{
  const D = mod.debtTierDataMap;
  eq(JSON.stringify(Object.keys(D)), JSON.stringify(["major", "minor", "moderate"]), "tiers are alphabetical");
  eq(D.minor.credits, 5000, "Minor credits"); eq(D.moderate.credits, 15000, "Moderate credits"); eq(D.major.credits, 30000, "Major credits");
  Object.keys(D).forEach((k) => {
    if (!D[k].source || !D[k].source.version || !D[k].source.date) bad(`debtTierDataMap.${k} has no source`);
    if (!TR[D[k].label]) bad(`label ${D[k].label} missing from translation.json`);
  });
  const declLine = (n) => { const i = js.indexOf("const " + n); return i < 0 ? Infinity : js.slice(0, i).split(/\r?\n/).length; };
  [["debtTierDataMap", "debtTierKey"], ["debtTierKey", "applyDebtTier"], ["debtTierDataMap", "recalcDebt"], ["toNum", "recalcDebt"],
   ["applyDebtTier", "afterAllSets"], ["recalcDebt", "afterAllSets"], ["recalcMoneyLedger", "applyDebtTier"]].forEach(([a, b]) => {
    if (declLine(a) >= declLine(b)) bad(`declaration order: ${a} (${declLine(a)}) must precede ${b} (${declLine(b)})`);
  });
  if (!/afterAllSets\s*=\s*\(\)\s*=>\s*\{[\s\S]{0,6000}?recalcDebt\s*\(\s*\)\s*;/.test(stripped))
    bad("recalcDebt() is not called from afterAllSets — the summary will not heal on open");
  eq((H["change:debt_tier"] || []).length, 1, "handlers on change:debt_tier");
  eq((H["change:debt_tier_applied"] || []).filter((f) => f === mod.recalcDebt).length, 1, "recalcDebt registered once on change:debt_tier_applied");
  eq((H["change:debt_tier_applied"] || []).filter((f) => f === mod.recalcFlawSummary).length, 1, "recalcFlawSummary re-runs when the applied tier changes");
  ["change:debt_settled", "change:repeating_moneyledger:money_choice", "change:repeating_moneyledger:money_debit", "remove:repeating_moneyledger"].forEach((e) => {
    if (!(H[e] || []).includes(mod.recalcDebt)) bad(`recalcDebt is not registered on ${e}`);
  });
  eq((H["change:repeating_moneyledger:money_credit"] || []).filter((f) => f === mod.recalcMoneyLedger).length, 1, "ledger recalc still registered once on credit");
}

/* ── 2. Pick Moderate: one debt row, 15,000, balance follows ─────────── */
fresh();
user({ debt_tier: "moderate" });
{
  const rows = ledgerRows();
  eq(rows.length, 1, "one ledger row after picking a tier");
  eq(rows[0] && rows[0].choice, "debt", "grant row choice");
  eq(rows[0] && rows[0].credit, "15000", "grant row credit");
  eq(rows[0] && rows[0].desc, TR["debt_grant_description-u"], "grant row description is the translated string");
  eq(STORE.debt_grant_row, "-Row1", "grant row id is stored exactly as generated (mixed case; Roll20 sorts rows by it)");
  eq(rows[0] && rows[0].id, "-row1", "the harness, like Roll20, reports the id lowercased");
  eq(STORE.debt_tier_applied, "moderate", "applied tier");
  eq(STORE.money_balance, "15000", "ledger balance includes the grant");
  eq(STORE.debt_granted, "15000", "granted"); eq(STORE.debt_repaid, "0", "repaid"); eq(STORE.debt_outstanding, "15000", "outstanding");
  eq(STORE.debt_status_display, TR["debt_status_outstanding-u"], "status Outstanding");
}
/* ── 3. Change tier: same row edited, never a second row ─────────────── */
const grantId = (STORE.debt_grant_row || "").toLowerCase();
user({ debt_tier: "minor" });
{
  const rows = ledgerRows();
  eq(rows.length, 1, "still one row after changing tier");
  eq(rows[0] && rows[0].id, grantId, "same row reused");
  eq(rows[0] && rows[0].credit, "5000", "credit updated to Minor");
  eq(STORE.money_balance, "5000", "balance follows the new tier");
  eq(STORE.debt_outstanding, "5000", "outstanding follows the new tier");
}
/* ── 4. Repayment rows: only debt_repayment counts ───────────────────── */
addRow("-x1", "expense", undefined, 900);
eq(STORE.debt_repaid, "0", "an ordinary expense is not a repayment");
addRow("-r1", "debt_repayment", undefined, 2000);
eq(STORE.debt_repaid, "2000", "repaid after one repayment row");
eq(STORE.debt_outstanding, "3000", "outstanding after 2,000 repaid");
eq(STORE.debt_status_display, TR["debt_status_outstanding-u"], "still Outstanding");
addRow("-r2", "debt_repayment", undefined, 3500);
eq(STORE.debt_repaid, "5500", "repaid sums every repayment row");
eq(STORE.debt_outstanding, "0", "outstanding floors at zero when overpaid");
eq(STORE.debt_status_display, TR["debt_status_paid-u"], "Paid once nothing is outstanding");
/* the repayment is still a debit: the balance is cash on hand */
eq(STORE.money_balance, String(5000 - 900 - 2000 - 3500), "balance treats repayments as debits");
/* a repayment row retagged away stops counting */
user({ [`${SEC}-r2_money_choice`]: "expense" });
eq(STORE.debt_repaid, "2000", "retagging a repayment row removes it from the total");
eq(STORE.debt_status_display, TR["debt_status_outstanding-u"], "status flips back to Outstanding");
/* deleting a repayment row */
removeRepeatingRow(`${SEC}-r1`);
eq(STORE.debt_repaid, "0", "deleting the repayment row removes it from the total");

/* ── 5. Settled another way ───────────────────────────────────────────── */
user({ debt_settled: "1" });
eq(STORE.debt_status_display, TR["debt_status_paid-u"], "settled-another-way marks Paid with money outstanding");
eq(STORE.debt_outstanding, "0", "settled another way shows nothing outstanding");
eq(STORE.debt_repaid, "0", "settling does not invent a repayment");
user({ debt_settled: "0" });
eq(STORE.debt_status_display, TR["debt_status_outstanding-u"], "unticking settled restores Outstanding");
eq(STORE.debt_outstanding, "5000", "unticking settled restores the real outstanding figure");

/* ── 6. Clear the tier: the grant row goes, repayments stay ──────────── */
user({ debt_tier: "none" });
{
  const rows = ledgerRows();
  eq(rows.some((r) => r.id === grantId), false, "grant row removed when the tier is cleared");
  eq(STORE.debt_grant_row, "", "grant row id cleared");
  eq(STORE.debt_tier_applied, "", "applied tier cleared");
  eq(STORE.debt_status_display, TR["debt_status_none-u"], "status says No Debt");
  eq(STORE.debt_granted, "0", "granted back to zero");
  eq(rows.some((r) => r.choice === "expense"), true, "unrelated ledger rows are untouched");
}

/* ── 7. Blood Debt blocks the tier (hard block) ──────────────────────── */
fresh({ flaw_blood_debt: "1" });
user({ debt_tier: "major" });
eq(ledgerRows().length, 0, "no grant row is written while Blood Debt is taken");
eq(STORE.debt_tier, "none", "the select is written back to None");
eq(STORE.debt_tier_applied || "", "", "tier not applied");
/* and the controller that hides the select */
mod.recalcFlawSummary();
eq(STORE.debt_blocked_css, "1", "debt_blocked_css is 1 while Blood Debt is taken before the lock");
/* ── 8. A Debt tier locks Blood Debt ─────────────────────────────────── */
fresh();
user({ debt_tier: "minor" });
mod.recalcFlawSummary();
eq(STORE.flaw_blood_debt_lockflag, "1", "Blood Debt is locked out while a tier is in force");
eq(STORE.debt_blocked_css, "0", "the select is not blocked when Blood Debt is not taken");
user({ debt_tier: "none" });
mod.recalcFlawSummary();
eq(STORE.flaw_blood_debt_lockflag, "0", "Blood Debt unlocks again when the tier is cleared");
/* the lock only applies at creation: a Flaw acquired in play is a consequence, not a selection */
fresh({ debt_tier_applied: "minor", char_creation_lock: "1" });
mod.recalcFlawSummary();
eq(STORE.flaw_blood_debt_lockflag, "0", "after the creation lock Blood Debt is never locked out");
eq(STORE.debt_blocked_css, "0", "after the creation lock the controller is off");

/* ── 9. Creation lock freezes the tier ───────────────────────────────── */
fresh();
user({ debt_tier: "moderate" });
user({ char_creation_lock: "1" });
user({ debt_tier: "major" });
eq(STORE.debt_tier, "moderate", "a tier change after the lock is written back");
eq(STORE.debt_tier_applied, "moderate", "applied tier unchanged after the lock");
eq(ledgerRows().filter((r) => r.choice === "debt").length, 1, "no second grant after the lock");
eq((ledgerRows()[0] || {}).credit, "15000", "grant unchanged after the lock");
user({ debt_tier: "none" });
eq(STORE.debt_tier, "moderate", "clearing the tier after the lock is refused too");
eq(ledgerRows().length, 1, "grant row survives a refused clear");

/* ── 10. A deleted grant row is not resurrected on open ──────────────── */
fresh();
user({ debt_tier: "moderate" });
removeRepeatingRow(`${SEC}${STORE.debt_grant_row}`);   /* stored case, as the worker passes it */
mod.recalcDebt();
eq(ledgerRows().length, 0, "recalcDebt never recreates a deleted grant row");
eq(STORE.debt_granted, "15000", "granted still follows the tier (the obligation is on the feature, not the row)");
user({ debt_tier: "major" });
eq(ledgerRows().length, 1, "re-picking a tier writes a fresh grant row");
eq((ledgerRows()[0] || {}).credit, "30000", "fresh grant at the new tier");

/* ── 11. On open: nothing touched, nothing recomputed by a handler ───── */
fresh({ debt_tier_applied: "moderate", [`${SEC}-a_money_choice`]: "debt", [`${SEC}-a_money_credit`]: "15000",
  [`${SEC}-b_money_choice`]: "debt_repayment", [`${SEC}-b_money_debit`]: "4000" });
mod.recalcDebt();
eq(STORE.debt_granted, "15000", "on open: granted");
eq(STORE.debt_repaid, "4000", "on open: repaid");
eq(STORE.debt_outstanding, "11000", "on open: outstanding");
eq(STORE.debt_status_display, TR["debt_status_outstanding-u"], "on open: status");
/* an unknown stored tier reads as none and never throws */
fresh({ debt_tier_applied: "gone" });
try { mod.recalcDebt(); } catch (e) { bad("recalcDebt threw on an unknown stored tier: " + e.message); }
eq(STORE.debt_status_display, TR["debt_status_none-u"], "unknown tier reads as No Debt");
eq(mod.debtTierKey("none"), "", "debtTierKey('none')"); eq(mod.debtTierKey(undefined), "", "debtTierKey(undefined)"); eq(mod.debtTierKey("minor"), "minor", "debtTierKey('minor')");

/* ── 12. Markup, CSS and translations ────────────────────────────────── */
{
  const attrs = ["debt_tier", "debt_status_display", "debt_granted", "debt_repaid", "debt_outstanding", "debt_holder", "debt_reason", "debt_leverage", "debt_settled",
    "debt_tier_applied", "debt_grant_row", "debt_blocked_css", "debt_collapse"];
  attrs.forEach((a) => {
    const n = (raw.match(new RegExp(`name="attr_${a}"`, "g")) || []).length;
    if (n !== 1) bad(`attr_${a} must be declared exactly once, found ${n}`);
  });
  ["none", "minor", "moderate", "major"].forEach((v) => { if (!new RegExp(`<option value="${v}" data-i18n="debt_tier_${v}-u"`).test(raw)) bad(`tier option ${v} missing or without data-i18n`); });
  if (!/<option value="debt_repayment" data-i18n="money_debt_repayment-u"/.test(raw)) bad("the debt_repayment choice is missing from the Money Ledger select");
  /* Lifestyle tab order (ruled 2026-12-09): Debt, Money Ledger, Primary Residence */
  const lifeTab = raw.indexOf('class="sheet-tab-content sheet-lifestyle"');
  const nextTab = raw.indexOf('class="sheet-tab-content sheet-vehicles"');
  const debtAt = raw.indexOf("sheet-debt-section");
  const moneyAt = raw.indexOf('name="attr_inventory_money_ledger_collapse"');
  const primaryAt = raw.indexOf("lifestyle_primary_collapse");
  if (!(lifeTab > 0 && debtAt > lifeTab && debtAt < nextTab)) bad("the Debt block is not inside the Lifestyle tab");
  if (!(moneyAt > debtAt && moneyAt < nextTab)) bad("the Money Ledger must follow the Debt block inside the Lifestyle tab");
  if (!(primaryAt > moneyAt && primaryAt < nextTab)) bad("Primary Residence must follow the Money Ledger");
  const invTab = raw.indexOf('class="sheet-tab-content sheet-inventory"');
  const bsTab = raw.indexOf('class="sheet-tab-content sheet-backstory"');
  if (raw.slice(invTab, bsTab).includes("repeating_moneyledger")) bad("the Money Ledger is still on the Possessions tab");
  const ledTab = raw.indexOf('class="sheet-tab-content sheet-ledger"');
  const sumTab = raw.indexOf('class="sheet-tab-content sheet-summary-text"');
  if (raw.slice(ledTab, sumTab).includes("sheet-debt-section")) bad("the Debt block is still on the Ledger tab");
  eq((raw.match(/<fieldset class="repeating_moneyledger">/g) || []).length, 1, "one repeating_moneyledger fieldset");
  /* the Money Ledger's own CSS moved with it: inside the Lifestyle block of the stylesheet */
  const lsStart = css.indexOf("Lifestyle - Start"), lsEnd = css.indexOf("Lifestyle - End");
  const moneyCss = css.indexOf('.repcontainer[data-groupname="repeating_moneyledger"]');
  if (!(moneyCss > lsStart && moneyCss < lsEnd)) bad("the Money Ledger CSS is not inside the Lifestyle section of the stylesheet");
  /* collapsible, using the Lifestyle tab's pattern: a .sheet-lifestyle-collapsible wrapper holding the checkbox, the collapsible heading and the body */
  if (!/<div class="sheet-colrow sheet-lifestyle-collapsible">\s*<input type="checkbox" class="sheet-top-collapse" id="debt_collapse" name="attr_debt_collapse" value="1"\/>\s*<h4 class="sheet-section-head-collapsible">[\s\S]*?for="debt_collapse"[\s\S]*?<div class="sheet-section-body">/.test(raw)) bad("the Debt block is not a Lifestyle collapsible section (wrapper, checkbox, collapsible heading, section body)");
  if (!/<div class="sheet-colrow sheet-lifestyle-collapsible">\s*<input type="checkbox" class="sheet-top-collapse" id="inventory_money_ledger_collapse"/.test(raw)) bad("the Money Ledger is not a Lifestyle collapsible section");
  /* One shared collapse rule since 2026-12-22 (design reuse review D6); test_collapse.js checks that it reaches every section. */
  if (!/\.sheet-tab-content input\.sheet-top-collapse:checked ~ \.sheet-section-body\s*\{\s*display:\s*none/.test(css)) bad("the shared collapse rule hiding the body is missing");
  /* controllers precede the grid: the CSS ~ only reaches later siblings */
  if (!(raw.indexOf('name="attr_debt_blocked_css"') < raw.indexOf('class="sheet-debt-grid"'))) bad("debt_blocked_css must precede .sheet-debt-grid");
  if (!/input\[name="attr_debt_blocked_css"\]\[value="1"\]\s*~\s*\.sheet-debt-grid\s+\.sheet-debt-tier-select/.test(css)) bad("CSS rule dimming the tier select for Blood Debt is missing");
  if (!/input\[name="attr_debt_blocked_css"\]\[value="1"\]\s*~\s*\.sheet-debt-grid\s+\.sheet-debt-note/.test(css)) bad("CSS rule revealing the Blood Debt note is missing");
  if (!/sheet-char-creation-lock-controller[^{]*\[value="1"\]:checked\s*~\s*\.sheet-tab-content\s+\.sheet-debt-tier-select/.test(css)) bad("CSS rule dimming the tier select after the creation lock is missing");
  /* every data-i18n the Debt block and its worker strings use resolves */
  const block = raw.slice(debtAt, raw.indexOf("<!-- Ledger Repeating -->"));
  const keys = new Set([...block.matchAll(/data-i18n="([^"]+)"/g)].map((m) => m[1]));
  ["debt_grant_description-u", "debt_status_none-u", "debt_status_outstanding-u", "debt_status_paid-u", "money_debt_repayment-u", "debt_section-u"].forEach((k) => keys.add(k));
  keys.forEach((k) => { if (!TR[k]) bad(`translation key ${k} is missing`); });
  /* no worker string is hard-coded: status and description go through tr() */
  if (/debt_status_display\s*:\s*"/.test(stripped)) bad("debt_status_display is assigned a literal string instead of tr(key)");
}

if (fails.length) { REAL_LOG("FAIL —\n  " + fails.join("\n  ")); process.exit(1); }
REAL_LOG("PASS — Debt: the tier writes one grant row and edits it in place, repayments are the only rows that reduce Outstanding, status is derived, Blood Debt and the creation lock block the tier, and the summary heals on open.");
