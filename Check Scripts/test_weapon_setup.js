#!/usr/bin/env node
/*
 * Ghost of Arcadia — weapon setup and bracing (Todo 7; Volume II, Chapter 10, Setup and Bracing; ruled by Kameron 2026-12-29).
 *
 *   D  weaponDataMap: the Torchwall is a Tripod, the Veilcore Deploy, the MG-7 and ArcLance a Bipod, the Arc Disruptor a Brace and the
 *      Crownbreaker a flat Brace (its unread unbraced_penalty trait folded in); every setup names a weaponSetupDataMap rule or "none",
 *      and every rule has a source stamp
 *   K  markup: weapon1 and both weapon sections hold the setup rule and state inputs before the main row, the Not Set Up / Partial /
 *      Set Up buttons, and a warning card button beside the attacks; the manual row offers None and every manual rule
 *   W  executing the worker:
 *        W0 on open, a Torchwall row and a Torchwall weapon1 stored before setup rules existed get the Tripod rule
 *        W1 a Torchwall picked on a preset row starts not set up, tagged as unable to fire
 *        W2 Partial gives it 2 Penalty Dice; Set Up none
 *        W3 an MG-7 not set up has 1 Penalty Die more than set up, and its Partial button is refused
 *        W4 the Crownbreaker's Braced button works but changes neither the dice nor the hit (the -10% waits on Q42)
 *        W5 a Range change leaves the setup in place; Clear Scene returns every row and weapon1 to not set up
 *        W6 a manual row set to Tripod and Partial, switched to Bipod, goes back to not set up
 *
 * Usage: node test_weapon_setup.js ghost_of_arcadia.html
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
const H = {}; let S = {}; const q = []; let rowSeq = 0;
const sections = { repeating_weaponsmdr: ["-p1", "-p2"], repeating_weaponmanual: ["-m1"] };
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
	getSectionIDs: (s, c) => q.push(() => c((sections[s] || []).slice())), getSectionIDsOrdered: (s, c) => q.push(() => c((sections[s] || []).slice())),
	removeRepeatingRow() {}, generateRowID: () => `-r${++rowSeq}`,
	getTranslationByKey: (k) => TR[k] || false, getTranslationLanguage: () => "en", setTranslation() {},
	startRoll: (t, c) => c && c({ rollId: "r" }), finishRoll() {},
});
let W;
try { W = new Function(js + "\n;return { weaponDataMap, weaponSetupDataMap };")(); }
catch (e) { console.log = quiet.log; console.log("FAIL test_weapon_setup: the worker threw at load: " + e.message); process.exit(1); }
const drain = () => { let n = 0; while (q.length && n < 400000) { q.shift()(); n++; } if (q.length) fails.push(`the callback queue did not drain (${q.length} left)`); };
const fire = (ev, src) => { (H[ev] || []).forEach((h) => h({ sourceAttribute: src, triggerName: ev, sourceType: "player" })); drain(); };
const playerSet = (k, v) => { const prev = S[k]; S[k] = v; dispatch(k, v, prev, "player"); drain(); };

(async () => {
	/* D */
	const WD = W.weaponDataMap, SD = W.weaponSetupDataMap;
	const want = { vaultline_torchwall_hmg: "tripod", veilcore_breach_cannon: "deploy", razorline_mg7_lmg: "bipod", arclance_anti_armor_rifle: "bipod", arc_disruptor_rifle: "brace", crownbreaker_recoil_cannon: "brace_flat" };
	Object.entries(want).forEach(([k, r]) => check(`D1 ${k} has setup ${r}`, (WD[k] || {}).setup === r, (WD[k] || {}).setup));
	check("D2 the Crownbreaker no longer carries unbraced_penalty", !(WD.crownbreaker_recoil_cannon.traits || []).includes("unbraced_penalty"));
	Object.entries(WD).forEach(([k, d]) => check(`D3 ${k}'s setup is a rule or none`, d.setup === undefined || d.setup === "none" || !!SD[d.setup], d.setup));
	Object.entries(SD).forEach(([k, d]) => check(`D4 rule ${k} has a source and a translated name`, !!(d.source && d.source.doc) && !!TR[d.name_key]));

	/* K */
	const fieldset = (sec) => (markup.match(new RegExp(`<fieldset class="${sec}">([\\s\\S]*?)</fieldset>`)) || [])[1] || "";
	const w1 = markup.slice(markup.indexOf('<div class="sheet-weapon-block">'));
	[["weapon1", w1, "weapon1_mdr_setup_rule", "weapon1_mdr_setup_state", "weapon1-setup", "roll_weapon1_setup_warn"],
		["preset rows", fieldset("repeating_weaponsmdr"), "weapon_setup_rule_mdr", "weapon_setup_state_mdr", "weapon-setup", "roll_weapon_setup_warn"],
		["manual rows", fieldset("repeating_weaponmanual"), "weapon_setup_rule_mdr", "weapon_setup_state_mdr", "weapon-setup", "roll_weaponmanual_setup_warn"]].forEach(([n, body, rule, state, act, warn]) => {
		const iRule = body.indexOf(`<input type="hidden" name="attr_${rule}" value="none"/>`), iState = body.indexOf(`<input type="hidden" name="attr_${state}" value="unset"/>`);
		const iRow = body.indexOf('<div class="flex-row">');
		check(`K1 ${n}: the rule and state inputs come before the main row, rule first`, iRule >= 0 && iState > iRule && iRow > iState);
		["un", "pa", "st"].forEach((b) => check(`K2 ${n}: the ${b} button`, body.includes(`name="act_${act}-${b}"`)));
		check(`K3 ${n}: the warning card button`, body.includes(`name="${warn}"`) && /\{\{result=\^\{weapon_setup_cannot_fire_card-u\}\}\}/.test(body));
	});
	const opts = [...(fieldset("repeating_weaponmanual").match(/<select name="attr_weapon_setup_rule_mdr"[^>]*>([\s\S]*?)<\/select>/) || ["", ""])[1].matchAll(/value="([a-z_]*)"/g)].map((m) => m[1]);
	check("K4 the manual row offers None and every manual rule", JSON.stringify(opts) === JSON.stringify(["none", ...Object.keys(SD).filter((k) => SD[k].manual).sort()]), opts.join(", "));

	/* W */
	const P = "repeating_weaponsmdr_-p1_", Q = "repeating_weaponsmdr_-p2_";
	Object.assign(S, { heavy_weapons_mdr: "50", cw_smartlink_installed: "0",
		[Q + "weapon_preset_heavy_mdr"]: "vaultline_torchwall_hmg", [Q + "weaponskill_mdr"]: "@{heavy_weapons_mdr}", weapon1_mdr_weapon_preset_heavy: "vaultline_torchwall_hmg", weapon1_skill_mdr: "@{heavy_weapons_mdr}" });
	(H["sheet:opened"] || []).forEach((h) => h({})); drain(); await new Promise((r) => setTimeout(r, 20)); drain();
	check("W0 on open, a stored Torchwall row gets the Tripod rule", S[Q + "weapon_setup_rule_mdr"] === "tripod", S[Q + "weapon_setup_rule_mdr"]);
	check("W0 and its Active line says it cannot fire at once", (S[Q + "weapon_tags_display_mdr"] || "").includes(TR["weapon_setup_tag_cannot_fire-u"]), S[Q + "weapon_tags_display_mdr"]);
	check("W0 a stored Torchwall weapon1 gets it too", S.weapon1_mdr_setup_rule === "tripod", S.weapon1_mdr_setup_rule);
	const pen = (p) => parseInt(String(S[p + "weapon_penalty_dice_display_mdr"] || "0").replace("−", ""), 10) || 0;
	playerSet(P + "weapon_preset_heavy_mdr", "vaultline_torchwall_hmg");
	check("W1 a Torchwall starts not set up", S[P + "weapon_setup_rule_mdr"] === "tripod" && S[P + "weapon_setup_state_mdr"] === "unset", `${S[P + "weapon_setup_rule_mdr"]}/${S[P + "weapon_setup_state_mdr"]}`);
	check("W1 and its Active line says it cannot fire", (S[P + "weapon_tags_display_mdr"] || "").includes(TR["weapon_setup_tag_cannot_fire-u"]), S[P + "weapon_tags_display_mdr"]);
	const base = pen(P);
	fire("clicked:repeating_weaponsmdr:weapon-setup-pa", P + "weapon-setup-pa");
	check("W2 Partial gives 2 Penalty Dice", S[P + "weapon_setup_state_mdr"] === "partial" && pen(P) === base + 2, `${S[P + "weapon_setup_state_mdr"]}, ${base} -> ${pen(P)}`);
	fire("clicked:repeating_weaponsmdr:weapon-setup-st", P + "weapon-setup-st");
	check("W2 Set Up gives none", S[P + "weapon_setup_state_mdr"] === "set" && pen(P) === base, `${pen(P)}`);

	playerSet(Q + "weapon_preset_heavy_mdr", "razorline_mg7_lmg");
	const mgUnset = pen(Q);
	fire("clicked:repeating_weaponsmdr:weapon-setup-pa", Q + "weapon-setup-pa");
	check("W3 the MG-7 refuses Partial", S[Q + "weapon_setup_state_mdr"] === "unset", S[Q + "weapon_setup_state_mdr"]);
	fire("clicked:repeating_weaponsmdr:weapon-setup-st", Q + "weapon-setup-st");
	check("W3 the MG-7 set up has one Penalty Die fewer", pen(Q) === mgUnset - 1, `${mgUnset} -> ${pen(Q)}`);

	playerSet("weapon1_skill_mdr", "@{heavy_weapons_mdr}");
	playerSet("weapon1_mdr_weapon_preset_heavy", "crownbreaker_recoil_cannon");
	const crHit = S.weapon1_mdr_computed_hit, crPen = S.weapon1_mdr_penalty_dice_display;
	fire("clicked:weapon1-setup-st", "weapon1-setup-st");
	check("W4 the Crownbreaker braces", S.weapon1_mdr_setup_rule === "brace_flat" && S.weapon1_mdr_setup_state === "set", `${S.weapon1_mdr_setup_rule}/${S.weapon1_mdr_setup_state}`);
	check("W4 bracing changes neither its hit nor its dice", S.weapon1_mdr_computed_hit === crHit && S.weapon1_mdr_penalty_dice_display === crPen, `${crHit}/${crPen} -> ${S.weapon1_mdr_computed_hit}/${S.weapon1_mdr_penalty_dice_display}`);

	fire("clicked:repeating_weaponsmdr:weapon-range-md", P + "weapon-range-md");
	check("W5 a Range change leaves the Torchwall set up", S[P + "weapon_range_band_mdr"] === "medium" && S[P + "weapon_setup_state_mdr"] === "set", `${S[P + "weapon_range_band_mdr"]}/${S[P + "weapon_setup_state_mdr"]}`);
	S["repeating_weaponmanual_-m1_weapon_setup_rule_mdr"] = "bipod"; S["repeating_weaponmanual_-m1_weapon_setup_state_mdr"] = "set";
	fire("clicked:clear_scene_uses", "clear_scene_uses");
	check("W5 Clear Scene ends every setup", [P, Q, "repeating_weaponmanual_-m1_"].every((p) => S[p + "weapon_setup_state_mdr"] === "unset") && S.weapon1_mdr_setup_state === "unset",
		[P, Q, "repeating_weaponmanual_-m1_"].map((p) => S[p + "weapon_setup_state_mdr"]).concat(S.weapon1_mdr_setup_state).join(", "));
	check("W5 and the Torchwall's Partial dice are gone with it", (S[P + "weapon_tags_display_mdr"] || "").includes(TR["weapon_setup_tag_cannot_fire-u"]), S[P + "weapon_tags_display_mdr"]);

	const M = "repeating_weaponmanual_-m1_";
	playerSet(M + "weapon_setup_rule_mdr", "tripod");
	fire("clicked:repeating_weaponmanual:weapon-setup-pa", M + "weapon-setup-pa");
	check("W6 a manual Tripod takes Partial", S[M + "weapon_setup_state_mdr"] === "partial", S[M + "weapon_setup_state_mdr"]);
	playerSet(M + "weapon_setup_rule_mdr", "bipod");
	check("W6 switched to Bipod, it goes back to not set up", S[M + "weapon_setup_state_mdr"] === "unset", S[M + "weapon_setup_state_mdr"]);

	console.log = quiet.log; console.warn = quiet.warn;
	if (fails.length) {
		console.log(`FAIL test_weapon_setup: ${fails.length} problem(s)`);
		fails.forEach((f) => console.log("  " + f));
		process.exit(1);
	}
	console.log("PASS test_weapon_setup: setup rules in the data, the Setup buttons and warning card on every weapon row, the dice, Clear Scene and the manual rule");
})();
