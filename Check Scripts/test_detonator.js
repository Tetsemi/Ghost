#!/usr/bin/env node
/*
 * Ghost of Arcadia — a detonator on a charge row (Todo 8, Option A, ruled by Kameron 2026-12-29; Volume II, Chapter 10).
 *
 *   D  only the charges that need one say requires_detonator (Breaching Charge, Plastic Explosives); the ArcShock Pulse Mine, which
 *      Volume II triggers when a target enters Engaged range, does not
 *   K  markup: the needs flag and the detonator input sit before the main row; the Effect cell carries the warning; the Detonator group
 *      offers a placeholder and every detonatorDataMap entry, sorted by name, the linked-charges input and the Detonate button
 *   W  executing the worker:
 *        W1 a Breaching Charge sets the needs flag and warns on its Active line; a grenade clears it
 *        W2 choosing the Standard Wired Detonator names it on the Active line and fills the readout
 *        W3 Detonate posts the charge, its damage and the detonator, and takes one charge off the Qty
 *        W4 with no detonator, or no charge left, Detonate posts a notice and spends nothing
 *        W5 a Timer Module is cleared from the row once fired
 *        W6 the OmniLink chip shows the linked count (held to 1 up to 4); three linked Plastic Explosives blocks fire together
 *           as 5d10+4d10, and three Breaching Charges roll their damage separately; Qty drops by three
 *   P  a charge placed by hand (Todo 167, Kameron 2026-12-29):
 *        P1 a preset placed charge (use_action maneuver_place) takes Delivery Placed and rolls Demolitions; a grenade picked
 *           after it goes back to Throw
 *        P2 markup: each charge section has an attack roll and a placement check titled Place: <title>, with no damage; the
 *           manual section offers Placed beside Throw and M-32 and carries the needs flag, the detonator input and a Detonator group
 *        P3 a manual row opened with Delivery Placed and a detonator sets the needs flag and names the detonator on its Active line
 *        P4 Placed on a manual row rolls Demolitions, sets the needs flag and warns; Throw clears the flag
 *        P5 Detonate on a manual placed row posts its own damage, with no damage type, and spends a charge
 *
 * Usage: node test_detonator.js ghost_of_arcadia.html
 */
const fs = require("fs"), nodePath = require("path");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const html = fs.readFileSync(htmlPath, "utf8").replace(/\r/g, "");
const TR = JSON.parse(fs.readFileSync(nodePath.join(nodePath.dirname(htmlPath), "translation.json"), "utf8"));
const js = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const markup = html.slice(0, html.indexOf('<script type="text/worker">')).replace(/<!--[\s\S]*?-->/g, "");
const fails = [];
const check = (n, ok, d) => { if (!ok) fails.push(`${n}${d !== undefined ? ` — ${d}` : ""}`); };

const quiet = { log: console.log, warn: console.warn };
console.log = () => {}; console.warn = () => {};
const H = {}; let S = {}; const q = []; const rolls = [];
const dispatch = (k, v, prev, type) => {
	const m = k.match(/^(repeating_[a-z0-9]+)_([^_]+)_(.+)$/);
	const evs = m ? [`change:${m[1]}:${m[3]}`, `change:${m[1]}`] : [`change:${k}`];
	evs.forEach((e) => (H[e] || []).forEach((h) => h({ sourceAttribute: k, newValue: v, previousValue: prev, sourceType: type || "sheetworker", triggerName: e })));
};
Object.assign(globalThis, {
	on: (e, f) => String(e).split(/\s+/).filter(Boolean).forEach((x) => (H[x] = H[x] || []).push(f)),
	getAttrs: (k, c) => q.push(() => c(Object.fromEntries(k.map((x) => [x, S[x] !== undefined ? S[x] : ""])))),
	setAttrs: (o, a, b) => {
		const done = typeof a === "function" ? a : b;
		const silent = a && typeof a === "object" && a.silent;
		q.push(() => {
			const changed = Object.keys(o).filter((k) => String(S[k] === undefined ? "" : S[k]) !== String(o[k]));
			const prev = Object.fromEntries(changed.map((k) => [k, S[k]]));
			Object.assign(S, o);
			if (!silent) changed.forEach((k) => dispatch(k, o[k], prev[k]));
			if (done) done();
		});
	},
	getSectionIDs: (s, c) => q.push(() => c(s === "repeating_grenadesmdr" ? ["-g1"] : s === "repeating_grenademanual" ? ["-m1"] : [])), getSectionIDsOrdered: (s, c) => globalThis.getSectionIDs(s, c),
	removeRepeatingRow() {}, generateRowID: () => "-r1",
	getTranslationByKey: (k) => TR[k] || false, getTranslationLanguage: () => "en", setTranslation() {},
	startRoll: (t, c) => { rolls.push(t); q.push(() => c && c({ rollId: "r" + rolls.length })); }, finishRoll() {},
});
let W;
try { W = new Function(js + "\n;return { explosivesDataMap, detonatorDataMap };")(); }
catch (e) { console.log = quiet.log; console.log("FAIL test_detonator: the worker threw at load: " + e.message); process.exit(1); }
const drain = () => { let n = 0; while (q.length && n < 400000) { q.shift()(); n++; } if (q.length) fails.push(`the callback queue did not drain (${q.length} left)`); };
const P = "repeating_grenadesmdr_-g1_";
const set = (k, v) => { const prev = S[k]; S[k] = v; dispatch(k, v, prev, "player"); drain(); };
const M = "repeating_grenademanual_-m1_";
const fire = (sec, row, btn) => { rolls.length = 0; (H[`clicked:${sec}:${btn}`] || []).forEach((h) => h({ sourceAttribute: `${row}${btn}`, sourceType: "player" })); drain(); return rolls.join("\n"); };
const detonate = () => fire("repeating_grenadesmdr", P, "grenade-detonate");

/* D */
const ED = W.explosivesDataMap, DD = W.detonatorDataMap;
const needing = Object.keys(ED).filter((k) => ED[k].requires_detonator).sort();
check("D1 only the Breaching Charge and Plastic Explosives need a detonator", JSON.stringify(needing) === JSON.stringify(["breaching_charge", "plastic_explosives"]), needing.join(", "));

/* K */
const fs1 = (markup.match(/<fieldset class="repeating_grenadesmdr">([\s\S]*?)<\/fieldset>/) || [])[1] || "";
const iNeeds = fs1.indexOf('<input type="hidden" name="attr_grenade_needs_detonator_mdr" value="0"/>');
const iDet = fs1.indexOf('<input type="hidden" name="attr_grenade_detonator_mdr" value=""/>');
check("K1 the needs flag and the detonator input come before the main row", iNeeds >= 0 && iDet > iNeeds && fs1.indexOf('<div class="flex-row">') > iDet);
check("K2 the Effect cell carries the warning", /class="flex-cell grenade-effect">\s*<span class="sheet-grenade-needs-det" data-i18n="grenade_needs_detonator_warn-u">/.test(fs1));
const opts = [...((fs1.match(/<select name="attr_grenade_detonator_mdr"[^>]*>([\s\S]*?)<\/select>/) || ["", ""])[1]).matchAll(/<option value="([a-z_]*)" data-i18n="([^"]+)"/g)];
const labels = opts.slice(1).map((o) => TR[o[2]]);
check("K3 the select offers a placeholder and every detonator, sorted by name", opts[0] && opts[0][1] === "" && opts.length === Object.keys(DD).length + 1
	&& Object.keys(DD).every((k) => opts.some((o) => o[1] === k)) && JSON.stringify(labels) === JSON.stringify([...labels].sort()), labels.join(", "));
check("K4 the linked input and the Detonate button", fs1.includes('name="attr_grenade_detonator_linked_mdr"') && fs1.includes('name="act_grenade-detonate"'));

/* P2 */
for (const [sec, roll, place] of [["repeating_grenadesmdr", "roll_grenade_mdr", "roll_grenade_place_mdr"], ["repeating_grenademanual", "roll_grenademanual_mdr", "roll_grenademanual_place_mdr"]]) {
	const body = (markup.match(new RegExp(`<fieldset class="${sec}">([\\s\\S]*?)</fieldset>`)) || [])[1] || "";
	const btn = (n) => (body.match(new RegExp(`<button\\b[^>]*name="${n}"[^>]*>`)) || [""])[0];
	check(`P2 ${sec}: the attack roll is marked as the attack`, /class="[^"]*\bsheet-roll-grenade-attack\b/.test(btn(roll)));
	const pl = btn(place);
	check(`P2 ${sec}: a placement check titled Place: <title>, with no damage`, /class="[^"]*\bsheet-roll-grenade-place\b/.test(pl) && pl.includes("{{name=^{grenade_place-u}: @{grenade_roll_title_mdr}}}") && /template:coc-1\}/.test(pl) && !/\{\{damage=/.test(pl), pl.slice(0, 200));
	check(`P2 ${sec}: a Placed delivery button`, /name="act_grenade-delivery-placed"/.test(body));
}
const fsm = (markup.match(/<fieldset class="repeating_grenademanual">([\s\S]*?)<\/fieldset>/) || [])[1] || "";
const mFlag = fsm.indexOf('name="attr_grenade_needs_detonator_mdr"'), mDet = fsm.indexOf('<input type="hidden" name="attr_grenade_detonator_mdr"');
check("P2 the manual section has the needs flag and detonator input before its main row, and a Detonator group",
	mFlag >= 0 && mDet > mFlag && fsm.indexOf('<div class="flex-row">') > mDet && /<select name="attr_grenade_detonator_mdr"/.test(fsm) && fsm.includes('name="act_grenade-detonate"') && /sheet-grenade-delivery-grid-manual/.test(fsm));
check("P1 the Breaching Charge is placed by hand", W.explosivesDataMap.breaching_charge.use_action === "maneuver_place");

/* W */
Object.assign(S, { [M + "grenade_delivery_mdr"]: "placed", [M + "grenade_detonator_mdr"]: "standard_wired_detonator", [M + "grenade_name_mdr"]: "Satchel" });
(H["sheet:opened"] || []).forEach((h) => h({})); drain();
check("P3 a manual placed row opened with a detonator sets the needs flag", S[M + "grenade_needs_detonator_mdr"] === "1", S[M + "grenade_needs_detonator_mdr"]);
check("P3 and names the detonator on its Active line", (S[M + "grenade_tags_display_mdr"] || "").includes(TR["detonator_standard_wired_detonator-u"]), S[M + "grenade_tags_display_mdr"]);
fire("repeating_grenademanual", M, "grenade-delivery-throw");
check("P4 Throw clears the manual needs flag", S[M + "grenade_needs_detonator_mdr"] === "0" && S[M + "grenade_skill_mdr"] === "@{throw_mdr}", `${S[M + "grenade_needs_detonator_mdr"]} / ${S[M + "grenade_skill_mdr"]}`);
set(M + "grenade_detonator_mdr", "");
fire("repeating_grenademanual", M, "grenade-delivery-placed");
check("P4 Placed on a manual row rolls Demolitions and sets the needs flag", S[M + "grenade_delivery_mdr"] === "placed" && S[M + "grenade_skill_mdr"] === "@{demolitions_mdr}" && S[M + "grenade_needs_detonator_mdr"] === "1",
	`${S[M + "grenade_delivery_mdr"]} / ${S[M + "grenade_skill_mdr"]} / ${S[M + "grenade_needs_detonator_mdr"]}`);
check("P4 and warns on its Active line", (S[M + "grenade_tags_display_mdr"] || "").includes(TR["grenade_needs_detonator_warn-u"]), S[M + "grenade_tags_display_mdr"]);
set(M + "grenade_detonator_mdr", "standard_wired_detonator");
check("P4 choosing a detonator fills the manual readout", S[M + "grenade_detonator_range_mdr"] === TR["range_short-u"], S[M + "grenade_detonator_range_mdr"]);
Object.assign(S, { [M + "grenade_damage_numdice_mdr"]: "2", [M + "grenade_damage_dicesize_mdr"]: "6", [M + "grenade_damage_bonus_mdr"]: "", [M + "grenade_qty_current_mdr"]: "2" });
let mcard = fire("repeating_grenademanual", M, "grenade-detonate");
check("P5 Detonate on a manual placed row posts its own damage, with no damage type", /\{\{damage=\[\[2d6\]\]\}\}/.test(mcard) && !/damagetype/.test(mcard) && mcard.includes("Satchel"), mcard);
check("P5 and spends a charge", S[M + "grenade_qty_current_mdr"] === "1", S[M + "grenade_qty_current_mdr"]);
set(M + "grenade_name_mdr", "");
check("P4 an unnamed manual placed charge is titled Charge (Placed)", S[M + "grenade_roll_title_mdr"] === TR["grenade_roll_title_placed-u"] && TR["grenade_roll_title_placed-u"] === "Charge (Placed)", S[M + "grenade_roll_title_mdr"]);

set(P + "grenade_preset_mdr", "breaching_charge");
check("P1 a preset placed charge takes Delivery Placed and rolls Demolitions", S[P + "grenade_delivery_mdr"] === "placed" && S[P + "grenade_skill_mdr"] === "@{demolitions_mdr}", `${S[P + "grenade_delivery_mdr"]} / ${S[P + "grenade_skill_mdr"]}`);
set(P + "grenade_preset_mdr", "");
set(P + "grenade_preset_mdr", "breaching_charge");
check("W1 a Breaching Charge sets the needs flag", S[P + "grenade_needs_detonator_mdr"] === "1");
check("W1 and warns on its Active line", (S[P + "grenade_tags_display_mdr"] || "").includes(TR["grenade_needs_detonator_warn-u"]), S[P + "grenade_tags_display_mdr"]);
set(P + "grenade_qty_current_mdr", "0");
let card = detonate();
check("W4 with no detonator Detonate posts a notice and spends nothing", card.includes(TR["grenade_detonate_no_detonator-u"]) && !card.includes("{{damage="), card);
set(P + "grenade_detonator_mdr", "standard_wired_detonator");
check("W2 the Active line names the detonator", (S[P + "grenade_tags_display_mdr"] || "").includes(TR["detonator_standard_wired_detonator-u"]), S[P + "grenade_tags_display_mdr"]);
check("W2 the readout fills", S[P + "grenade_detonator_range_mdr"] === TR["range_short-u"] && /150 Cr/.test(S[P + "grenade_detonator_cost_mdr"] || "") && (S[P + "grenade_detonator_effect_mdr"] || "") === TR["detonator_standard_wired_detonator_effect-u"],
	`${S[P + "grenade_detonator_range_mdr"]} / ${S[P + "grenade_detonator_cost_mdr"]}`);
card = detonate();
check("W4 with no charge left Detonate posts a notice", card.includes(TR["grenade_detonate_no_charges-u"]) && S[P + "grenade_qty_current_mdr"] === "0", card);
set(P + "grenade_qty_current_mdr", "2");
card = detonate();
check("W3 Detonate posts the damage and the detonator", /\{\{damage=\[\[3d10\]\]\}\}/.test(card) && card.includes(TR["detonator_standard_wired_detonator-u"]), card);
check("W3 and takes one charge off", S[P + "grenade_qty_current_mdr"] === "1", S[P + "grenade_qty_current_mdr"]);
check("W3 a reusable detonator stays", S[P + "grenade_detonator_mdr"] === "standard_wired_detonator");
set(P + "grenade_detonator_mdr", "timer_module");
detonate();
check("W5 a Timer Module is cleared once fired", S[P + "grenade_detonator_mdr"] === "" && S[P + "grenade_qty_current_mdr"] === "0", `${S[P + "grenade_detonator_mdr"]} / ${S[P + "grenade_qty_current_mdr"]}`);
check("W5 and the Active line warns again", (S[P + "grenade_tags_display_mdr"] || "").includes(TR["grenade_needs_detonator_warn-u"]), S[P + "grenade_tags_display_mdr"]);

set(P + "grenade_detonator_mdr", "omnilink_detonator_chip");
check("W6 the OmniLink chip shows the linked count", S[P + "grenade_detonator_multi_mdr"] === "1");
set(P + "grenade_detonator_linked_mdr", "9");
check("W6 the linked count is held to 4", S[P + "grenade_detonator_linked_mdr"] === "4", S[P + "grenade_detonator_linked_mdr"]);
set(P + "grenade_detonator_linked_mdr", "3");
set(P + "grenade_qty_current_mdr", "5");
card = detonate();
check("W6 three Breaching Charges roll their damage separately", /\{\{damage=\[\[3d10\]\] \/ \[\[3d10\]\] \/ \[\[3d10\]\]\}\}/.test(card), card);
check("W6 and Qty drops by three", S[P + "grenade_qty_current_mdr"] === "2", S[P + "grenade_qty_current_mdr"]);
set(P + "grenade_preset_mdr", "plastic_explosives");
set(P + "grenade_qty_current_mdr", "3");
card = detonate();
check("W6 three linked Plastic Explosives blocks fire as 5d10+4d10", /\{\{damage=\[\[5d10\+4d10\]\]\}\}/.test(card), card);
set(P + "grenade_preset_mdr", "fragmentation_grenade");
check("P1 a grenade picked after a placed charge goes back to Throw", S[P + "grenade_delivery_mdr"] === "throw" && S[P + "grenade_skill_mdr"] === "@{throw_mdr}", `${S[P + "grenade_delivery_mdr"]} / ${S[P + "grenade_skill_mdr"]}`);
check("W1 a grenade clears the needs flag and the detonator", S[P + "grenade_needs_detonator_mdr"] === "0" && S[P + "grenade_detonator_mdr"] === "", `${S[P + "grenade_needs_detonator_mdr"]} / ${S[P + "grenade_detonator_mdr"]}`);

console.log = quiet.log; console.warn = quiet.warn;
if (fails.length) {
	console.log(`FAIL test_detonator: ${fails.length} problem(s)`);
	fails.forEach((f) => console.log("  " + f));
	process.exit(1);
}
console.log("PASS test_detonator: the charges that need a detonator, the Detonator group, the readout, the Active line and Detonate, single use and linked charges included");
