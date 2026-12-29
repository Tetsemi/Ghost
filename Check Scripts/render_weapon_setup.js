#!/usr/bin/env node
/* render_weapon_setup.js — the weapon Setup buttons (Todo 7) as Chrome draws them. Not in the gate: it needs puppeteer (or puppeteer-core)
 * and Google Chrome; test_weapon_setup.js is the gate test.
 *
 * Renders the sheet's markup and stylesheet (workers and roll templates stripped) in headless Chrome and, for weapon1, a preset weapon row
 * and a manual weapon row, sets the setup rule and state the worker would write and reads the computed style:
 *   the Setup block shows for a weapon with a rule and hides for "none" (a manual row always shows its rule select, and its buttons only
 *   for a rule); Partial shows only for a Tripod; a Brace reads Unbraced and Braced; the button of the stored state is lit; and a Tripod
 *   or Deploy weapon not set up hides both attack buttons and shows the warning card button, which a set-up weapon hides again.
 *
 * Usage: node render_weapon_setup.js ghost_of_arcadia.html   (the css is read from the same folder; CHROME=/path overrides
 *        /usr/bin/google-chrome; NODE_PATH must resolve puppeteer or puppeteer-core). Exit 1 on any mismatch.
 */
const fs = require("fs");
let puppeteer; try { puppeteer = require("puppeteer"); } catch (e) { puppeteer = require("puppeteer-core"); }
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const D = htmlPath.replace(/[^\/\\]*$/, "");
const html = fs.readFileSync(htmlPath, "utf8").replace(/<script[\s\S]*?<\/script>/g, "").replace(/<rolltemplate[\s\S]*?<\/rolltemplate>/g, "");
const css = fs.readFileSync(D + "ghost_of_arcadia.css", "utf8");
const scopes = [
	{ name: "weapon1", root: ".sheet-weapon-block", rule: "attr_weapon1_mdr_setup_rule", state: "attr_weapon1_mdr_setup_state", attack: "roll_weapon1_mdr_attack_noimpale", warn: "roll_weapon1_setup_warn", manual: false },
	{ name: "preset row", root: ".repeating_weaponsmdr .sheet-weaponblock-grid-row", rule: "attr_weapon_setup_rule_mdr", state: "attr_weapon_setup_state_mdr", attack: "roll_weaponskill_mdr_check_noimpale", warn: "roll_weapon_setup_warn", manual: false },
	{ name: "manual row", root: ".repeating_weaponmanual .sheet-weaponblock-grid-row", rule: "attr_weapon_setup_rule_mdr", state: "attr_weapon_setup_state_mdr", attack: "roll_weaponmanual_noimpale", warn: "roll_weaponmanual_setup_warn", manual: true },
];
const cases = [
	["none", "unset", { block: false, partial: false, brace: false, lit: null, blocked: false }],
	["bipod", "unset", { block: true, partial: false, brace: false, lit: "unset", blocked: false }],
	["bipod", "set", { block: true, partial: false, brace: false, lit: "set", blocked: false }],
	["brace", "unset", { block: true, partial: false, brace: true, lit: "unset", blocked: false }],
	["tripod", "unset", { block: true, partial: true, brace: false, lit: "unset", blocked: true }],
	["tripod", "partial", { block: true, partial: true, brace: false, lit: "partial", blocked: false }],
	["deploy", "unset", { block: true, partial: false, brace: false, lit: "unset", blocked: true }],
	["deploy", "set", { block: true, partial: false, brace: false, lit: "set", blocked: false }],
];
(async () => {
	const br = await puppeteer.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome", args: ["--no-sandbox"] });
	const p = await br.newPage(); await p.setViewport({ width: 900, height: 900 });
	await p.setContent(`<style>${css}</style><style>*{transition:none!important}</style><div class="ui-dialog"><div class="tab-content"><div class="charsheet" style="width:840px">${html}</div></div></div>`, { timeout: 120000 });
	let bad = 0;
	for (const sc of scopes) {
		for (const [rule, state, want] of cases) {
			if (sc.manual && rule === "brace_flat") continue;
			const r = await p.evaluate((sc, rule, state) => {
				const root = document.querySelector(sc.root);
				if (!root) return { missing: sc.root };
				root.querySelectorAll(`input[type="hidden"][name="${sc.rule}"]`).forEach((e) => e.setAttribute("value", rule));
				root.querySelectorAll(`input[type="hidden"][name="${sc.state}"]`).forEach((e) => e.setAttribute("value", state));
				root.querySelectorAll('input[name="attr_show_weapon_advanced"]').forEach((e) => e.setAttribute("value", "1"));
				const shown = (el) => !!el && getComputedStyle(el).display !== "none" && (!el.parentElement || el.closest("*") && [...ancestors(el)].every((a) => getComputedStyle(a).display !== "none"));
				function* ancestors(el) { let a = el.parentElement; while (a && a !== root) { yield a; a = a.parentElement; } }
				const block = root.querySelector(".sheet-weapon-setup");
				const grid = root.querySelector(".sheet-weapon-setup-grid");
				const btn = (c) => root.querySelector(`.sheet-weapon-setup-grid .${c}`);
				const lit = ["unset", "partial", "set"].find((s) => shown(btn(`setup-${s}`)) && getComputedStyle(btn(`setup-${s}`)).backgroundColor !== getComputedStyle(btn("setup-set") === btn(`setup-${s}`) ? btn("setup-unset") : btn("setup-set")).backgroundColor && s === state) || null;
				return {
					block: shown(block) && shown(grid),
					select: sc.manual ? shown(root.querySelector(".sheet-weapon-setup-rule")) : null,
					partial: shown(btn("setup-partial")),
					brace: shown(root.querySelector(".setup-unset .sheet-setup-brace")) && !shown(root.querySelector(".setup-unset .sheet-setup-plain")),
					lit,
					attack: getComputedStyle(root.querySelector(`[name="${sc.attack}"]`)).display !== "none",
					warn: getComputedStyle(root.querySelector(`[name="${sc.warn}"]`)).display !== "none",
				};
			}, sc, rule, state);
			if (r.missing) { bad++; console.log(`BAD ${sc.name}: no ${r.missing}`); break; }
			const okLit = want.lit === null ? true : r.lit === want.lit;
			const ok = r.block === want.block && r.partial === want.partial && r.brace === want.brace && okLit
				&& r.attack === !want.blocked && r.warn === want.blocked && (r.select === null || r.select === true);
			if (!ok) bad++;
			console.log(`${ok ? "ok " : "BAD"} ${sc.name} ${rule}/${state}: ${JSON.stringify(r)} want ${JSON.stringify(want)}`);
		}
	}
	await br.close(); process.exit(bad ? 1 : 0);
})();
