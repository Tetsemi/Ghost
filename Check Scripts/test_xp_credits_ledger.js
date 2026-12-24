#!/usr/bin/env node
/* XP -> Credits writes a Money Ledger Transfer In row (Todo 16, ruled 2026-12-18: 1 XP per 500 credits).
 * Each XP Ledger row set to XP -> Credits with an XP amount owns one Money Ledger `transfer_in` row, found by its `money_xp_source`. The sync adds the
 * row, rewrites the credit when the XP changes, and removes it when the XP row is deleted, changed to another option or emptied. Rows the player adds
 * by hand are never touched, and XP -> Credits rows that predate the sync are marked legacy on open and never synced (their credits were entered by
 * hand). After the creation lock (ruled 2026-12-18) the option cannot be picked on a new row (refused and put back), and a row that is already XP -> Credits
 * is flagged ledger_credits_lock for the CSS and stays; deleting it still removes its Money Ledger row. Executes the worker with a repeating-section store, change dispatch and the real ledger handler.
 * Usage: node test_xp_credits_ledger.js ghost_of_arcadia.html   (translation.json is read from the same folder) */
const fs = require("fs");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const trPath = htmlPath.replace(/[^\/\\]*$/, "translation.json");	/* the gate passes the css as the second argument, so the translation file is found beside the sheet */
const html = fs.readFileSync(htmlPath, "utf8");
const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const translation = JSON.parse(fs.readFileSync(trPath, "utf8"));
const say = console.log.bind(console); console.log = () => {};
const fails = [];
const eq = (g, w, what) => { if (JSON.stringify(g) !== JSON.stringify(w)) fails.push(`${what}: got ${JSON.stringify(g)} want ${JSON.stringify(w)}`); };

let S = {}; const H = {}; let seq = 0;
const fire = (e, i) => (H[e] || []).slice().forEach((h) => h(i || {}));
const rowsOf = (section) => { const set = new Set(); Object.keys(S).forEach((k) => { const m = k.match(new RegExp(`^repeating_${section}_(.+?)_[a-z_]+$`)); if (m) set.add(m[1]); }); return [...set]; };
const money = () => rowsOf("moneyledger").map((id) => ({ id, choice: S[`repeating_moneyledger_${id}_money_choice`], credit: S[`repeating_moneyledger_${id}_money_credit`], src: S[`repeating_moneyledger_${id}_money_xp_source`], desc: S[`repeating_moneyledger_${id}_money_description`] }));
Object.assign(globalThis, {
	on: (e, f) => String(e).trim().split(/\s+/).forEach((k) => (H[k] = H[k] || []).push(f)),
	getAttrs: (ks, cb) => cb(Object.fromEntries(ks.map((k) => [k, S[k] !== undefined ? S[k] : ""]))),
	setAttrs: (o, a, b) => {
		const done = typeof a === "function" ? a : b, ev = [];
		for (const k in o) { const v = String(o[k]); if (S[k] !== v) { S[k] = v; const g = k.match(/^repeating_ledger_.+?_(ledger_[a-z_]+)$/); if (g) ev.push([g[1], k]); } }
		if (!(a && a.silent)) ev.forEach(([attr, k]) => fire(`change:repeating_ledger:${attr}`, { sourceAttribute: k }));
		if (done) done();
	},
	getSectionIDs: (s, cb) => cb(rowsOf(s.replace("repeating_", ""))),
	removeRepeatingRow: (p) => { Object.keys(S).forEach((k) => { if (k.startsWith(p + "_")) delete S[k]; }); },
	generateRowID: () => "-Row" + (++seq), getTranslationByKey: (k) => translation[k] || k, getTranslationLanguage: () => "en", setTranslation() {}, startRoll() {}, finishRoll() {},
});
let m;
try { m = new Function(worker + "\nreturn { syncXpCreditRows, adoptLegacyXpCreditRows, syncLedgerCreditLocks, XP_CREDITS_PER_XP };")(); }
catch (e) { say("FAIL — worker threw at load:\n  " + e.message); process.exit(1); }
const ledger = (id, choice, xp) => { S[`repeating_ledger_${id}_ledger_choice`] = choice; S[`repeating_ledger_${id}_ledger_choice_value`] = String(xp); };
const edit = (id, attr, v) => { S[`repeating_ledger_${id}_${attr}`] = String(v); fire(`change:repeating_ledger:${attr}`, { sourceAttribute: `repeating_ledger_${id}_${attr}`, newValue: String(v) }); };

if (!translation["xp_credits_grant_description-u"]) fails.push("translation key xp_credits_grant_description-u is missing");
eq(m.XP_CREDITS_PER_XP, 500, "credits per XP");
/* The on-open calls sit in afterAllSets. The ledger handler also calls syncLedgerCreditLocks, so a match anywhere in the worker would hide a removed on-open
 * call; the body is found by the function's own indentation, so a re-indent of the worker cannot move it out of reach. */
const aasM = worker.match(/\n(\t*)const afterAllSets = \(\) => \{([\s\S]*?)\n\1\};/);
const aasBody = aasM ? aasM[2] : "";
if (!aasM) fails.push("afterAllSets was not found");
if (!/\n\t*syncLedgerCreditLocks\(\);/.test(aasBody)) fails.push("syncLedgerCreditLocks is not called on open");
if (!/\n\t*adoptLegacyXpCreditRows\(\);/.test(aasBody)) fails.push("adoptLegacyXpCreditRows is not called on open");

/* 1. a new XP -> Credits row writes one Transfer In row at 500 per XP, and an edit rewrites it */
S = { xp_credits_sync_stamp: "1" };
ledger("-x1", "xp_credits", 3); fire("change:repeating_ledger:ledger_choice");
let r = money();
eq(r.length, 1, "one Money Ledger row is written");
eq([r[0] && r[0].choice, r[0] && r[0].credit, r[0] && r[0].src], ["transfer_in", "1500", "-x1"], "row is a Transfer In of 1500 sourced from the XP row");
eq(r[0] && r[0].desc, translation["xp_credits_grant_description-u"], "row description");
const first = r[0] && r[0].id;
edit("-x1", "ledger_choice_value", 5);
r = money();
eq([r.length, r[0] && r[0].id, r[0] && r[0].credit], [1, first, "2500"], "XP edit rewrites the same row");
edit("-x1", "ledger_choice_value", 5);
eq(money().length, 1, "a repeated event adds no second row");

/* 2. a hand-made row is left alone; a second XP row gets its own */
S["repeating_moneyledger_-hand_money_choice"] = "income"; S["repeating_moneyledger_-hand_money_credit"] = "700";
ledger("-x2", "xp_credits", 2); fire("change:repeating_ledger:ledger_choice");
eq(money().map((x) => x.src || "-").sort(), ["-", "-x1", "-x2"], "manual row untouched, two sourced rows");
eq(S["repeating_moneyledger_-hand_money_credit"], "700", "manual row credit unchanged");

/* 3. changing the option, emptying the amount and deleting the row each remove its Money Ledger row */
edit("-x2", "ledger_choice", "xp_skill");
eq(money().map((x) => x.src || "-").sort(), ["-", "-x1"], "changing the option removes the row");
edit("-x1", "ledger_choice_value", "");
eq(money().map((x) => x.src || "-"), ["-"], "an emptied amount removes the row");
edit("-x1", "ledger_choice_value", 4);
eq(money().filter((x) => x.src).map((x) => x.credit), ["2000"], "a restored amount writes it again");
Object.keys(S).forEach((k) => { if (k.startsWith("repeating_ledger_-x1_")) delete S[k]; });
fire("remove:repeating_ledger");
eq(money().map((x) => x.src || "-"), ["-"], "deleting the XP row removes its Money Ledger row");

/* 4. two quick edits that each created a row are reduced to one */
ledger("-x3", "xp_credits", 1);
["-dupA", "-dupB"].forEach((id) => { S[`repeating_moneyledger_${id}_money_xp_source`] = "-x3"; S[`repeating_moneyledger_${id}_money_credit`] = "500"; S[`repeating_moneyledger_${id}_money_choice`] = "transfer_in"; });
fire("change:repeating_ledger:ledger_choice");
eq(money().filter((x) => x.src === "-x3").length, 1, "duplicate rows for one XP row are reduced to one");

/* 5. legacy rows: marked on open, never synced, and the mark is written once */
S = {};
ledger("-old", "xp_credits", 6); ledger("-oth", "xp_skill", 2);
S["repeating_moneyledger_-by-hand_money_choice"] = "transfer_in"; S["repeating_moneyledger_-by-hand_money_credit"] = "3000";
m.adoptLegacyXpCreditRows();
eq([S["xp_credits_sync_stamp"], S["repeating_ledger_-old_ledger_credit_legacy"], S["repeating_ledger_-oth_ledger_credit_legacy"]], ["1", "1", undefined], "on open: stamp set, XP -> Credits row marked, other rows not");
edit("-old", "ledger_choice_value", 8);
eq(money().length, 1, "editing a legacy row adds no Money Ledger row");
ledger("-new", "xp_credits", 1); fire("change:repeating_ledger:ledger_choice");
eq(money().filter((x) => x.src).map((x) => [x.src, x.credit]), [["-new", "500"]], "a row added after the update syncs as usual");
S["repeating_ledger_-late_ledger_choice"] = "xp_credits"; m.adoptLegacyXpCreditRows();
eq(S["repeating_ledger_-late_ledger_credit_legacy"], undefined, "a later open does not mark new rows legacy");
/* 6. creation lock: XP -> Credits cannot be picked on a row, an existing row stays but is flagged locked, deleting still works */
const flag = (id) => S[`repeating_ledger_${id}_ledger_credits_lock`];
S = { xp_credits_sync_stamp: "1" };
ledger("-c1", "xp_credits", 2); fire("change:repeating_ledger:ledger_choice");
ledger("-s1", "xp_skill", 1); fire("change:repeating_ledger:ledger_choice");
eq([flag("-c1"), flag("-s1")], [undefined, undefined], "unlocked sheet: no row is flagged");
S.char_creation_lock = "1"; fire("change:char_creation_lock");
eq([flag("-c1"), flag("-s1")], ["1", undefined], "lock set: the XP -> Credits row is flagged, other rows are not");
eq(money().filter((x) => x.src).map((x) => x.credit), ["1000"], "lock set: the existing Money Ledger row is kept");
ledger("-n1", "0", 0); S["repeating_ledger_-n1_ledger_choice_value"] = "3";
edit("-n1", "ledger_choice", "xp_credits");
eq(S["repeating_ledger_-n1_ledger_choice"], "0", "locked: picking XP -> Credits on a new row is refused and put back");
eq(money().filter((x) => x.src === "-n1").length, 0, "locked: a refused pick writes no Money Ledger row");
edit("-n1", "ledger_choice", "xp_spells");
eq(S["repeating_ledger_-n1_ledger_choice"], "xp_spells", "locked: other choices are not refused");
Object.keys(S).forEach((k) => { if (k.startsWith("repeating_ledger_-c1_")) delete S[k]; });
fire("remove:repeating_ledger");
eq(money().filter((x) => x.src).length, 0, "locked: deleting the row still removes its Money Ledger row");
ledger("-c2", "xp_credits", 1); S.char_creation_lock = "0"; fire("change:char_creation_lock");
S.char_creation_lock = "1"; delete S["repeating_ledger_-c2_ledger_credits_lock"]; m.syncLedgerCreditLocks();
eq(flag("-c2"), "1", "on open: a row that was XP -> Credits at the lock is flagged");
S.char_creation_lock = "0"; fire("change:char_creation_lock");
eq(flag("-c2"), "0", "unlock: the flag is cleared");
S.char_creation_lock = "1"; fire("change:char_creation_lock");
edit("-c2", "ledger_choice", "xp_credits");
eq(S["repeating_ledger_-c2_ledger_choice"], "xp_credits", "locked: a flagged row's own value is not refused");
S.char_creation_lock = "0"; edit("-n1", "ledger_choice", "xp_credits");
eq(S["repeating_ledger_-n1_ledger_choice"], "xp_credits", "unlocked: XP -> Credits can be picked");

if (fails.length) { say(`FAIL — ${fails.length}:`); fails.forEach((f) => say("   " + f)); process.exit(1); }
say("PASS — XP -> Credits writes, updates and removes its Transfer In row at 500 per XP; manual and legacy rows are left alone");
