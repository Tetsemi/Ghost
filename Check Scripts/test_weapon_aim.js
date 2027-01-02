#!/usr/bin/env node
/* Quick and Focused Aim (Todo 47, ruled 2026-12-21; Volume II, Combat): the two do not stack, and Focused Aim cannot be used with Burst Fire or
 * Full Auto. Executes the worker and fires the real click handlers for the fixed first weapon and a repeating weapon row:
 *  - clicking one aim turns the other off; clicking the lit one turns it off; nothing writes "both";
 *  - Focused is refused while the weapon is in BF or FA, and switching to BF or FA turns Focused off (Quick stays);
 *  - effectiveAim reads an old "both" as Focused and Focused in BF or FA as no aim, and the hit and dice figures follow it.
 * Usage: node test_weapon_aim.js ghost_of_arcadia.html */
const fs = require("fs");
const html = fs.readFileSync(process.argv[2] || "ghost_of_arcadia.html", "utf8");
const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const say = console.log.bind(console); console.log = () => {};
const H = {};
let S = {};
Object.assign(globalThis, {
	on: (evs, fn) => String(evs).split(/\s+/).filter(Boolean).forEach((e) => { (H[e] = H[e] || []).push(fn); }),
	getAttrs: (ks, cb) => cb(Object.fromEntries(ks.map((k) => [k, S[k] !== undefined ? S[k] : ""]))),
	setAttrs: (o, a, b) => { for (const k in o) S[k] = String(o[k]); const done = typeof a === "function" ? a : b; if (done) done(); },
	getSectionIDs: (s, cb) => cb([]), getSectionIDsOrdered: (s, cb) => cb([]), removeRepeatingRow() {}, generateRowID: () => "-x",
	getTranslationByKey: (k) => k, getTranslationLanguage: () => "en", setTranslation() {}, startRoll() {}, finishRoll() {},
});
let m;
try { m = new Function(worker + "\nreturn { effectiveAim, computeWeaponHit, computeWeaponDice, weaponToggleFamilies };")(); }
catch (e) { say("FAIL — worker threw at load:\n  " + e.message); process.exit(1); }
const fails = [];
const eq = (g, w, what) => { if (JSON.stringify(g) !== JSON.stringify(w)) fails.push(`${what}: got ${JSON.stringify(g)} want ${JSON.stringify(w)}`); };
const click = (ev, src) => { const hs = H[ev] || []; if (!hs.length) fails.push(`no handler for ${ev}`); hs.forEach((h) => h({ sourceAttribute: src || "" })); };

eq(m.weaponToggleFamilies.aim.kind, "exclusive", "the aim buttons are exclusive");
eq([["", "ss"], ["quick", "fa"], ["focused", "sa"], ["focused", "bf"], ["focused", "fa"], ["both", "ss"], ["both", "fa"], ["junk", "ss"]].map(([a, mo]) => m.effectiveAim(a, mo)),
	["", "quick", "focused", "", "", "focused", "", ""], "effectiveAim: one aim at a time, no Focused in BF or FA");
eq(m.computeWeaponHit({ range: "medium", aim: "quick" }).bonus, 10, "Quick Aim gives +10%");
eq(m.computeWeaponHit({ range: "medium", aim: "focused" }).bonus, 10, "Focused Aim gives +10%");
eq(m.computeWeaponHit({ range: "medium", aim: m.effectiveAim("both", "ss") }).bonus, 10, "an old stored both no longer gives +20%");

const scopes = [
	{ name: "weapon1", aim: "weapon1_mdr_aim", mode: "weapon1_mdr_mode", avail: "weapon1_mdr_modes_available", ev: (f, b) => `clicked:weapon1-${f}-${b}`, src: "" },
	{ name: "repeating", aim: "repeating_weaponsmdr_-r_weapon_aim_mdr", mode: "repeating_weaponsmdr_-r_weapon_mode_mdr", avail: "repeating_weaponsmdr_-r_weapon_modes_available_mdr",
		ev: (f, b) => `clicked:repeating_weaponsmdr:weapon-${f}-${b}`, src: "repeating_weaponsmdr_-r_weapon-x" },
];
scopes.forEach((sc) => {
	const aim = () => S[sc.aim] || "";
	S = { [sc.mode]: "ss", [sc.avail]: "ss sa bf fa" };
	click(sc.ev("aim", "quick"), sc.src); eq(aim(), "quick", `${sc.name}: Quick turns on`);
	click(sc.ev("aim", "focused"), sc.src); eq(aim(), "focused", `${sc.name}: Focused replaces Quick`);
	click(sc.ev("aim", "quick"), sc.src); eq(aim(), "quick", `${sc.name}: Quick replaces Focused`);
	click(sc.ev("aim", "quick"), sc.src); eq(aim(), "", `${sc.name}: clicking the lit one turns it off`);
	S[sc.aim] = "both"; click(sc.ev("aim", "quick"), sc.src); eq(aim(), "quick", `${sc.name}: an old both becomes the one clicked`);
	S[sc.aim] = ""; S[sc.mode] = "fa";
	click(sc.ev("aim", "focused"), sc.src); eq(aim(), "", `${sc.name}: Focused is refused in FA`);
	click(sc.ev("aim", "quick"), sc.src); eq(aim(), "quick", `${sc.name}: Quick is allowed in FA`);
	S[sc.mode] = "ss"; S[sc.aim] = "focused";
	click(sc.ev("mode", "bf"), sc.src); eq([S[sc.mode], aim()], ["bf", ""], `${sc.name}: switching to BF turns Focused off`);
	S[sc.mode] = "ss"; S[sc.aim] = "quick";
	click(sc.ev("mode", "fa"), sc.src); eq([S[sc.mode], aim()], ["fa", "quick"], `${sc.name}: switching to FA keeps Quick`);
	S[sc.mode] = "ss"; S[sc.aim] = "focused";
	click(sc.ev("mode", "sa"), sc.src); eq([S[sc.mode], aim()], ["sa", "focused"], `${sc.name}: switching to SA keeps Focused`);
	eq(Object.values(S).includes("both"), false, `${sc.name}: nothing writes both`);
});
if (/value="both"\]\s*~ \.sheet-weapon-aim-btns \.aim-quick/.test(fs.readFileSync(require("path").join(require("path").dirname(process.argv[2] || "ghost_of_arcadia.html"), "ghost_of_arcadia.css"), "utf8")))
	fails.push("the CSS still lights Quick for an old both");

if (fails.length) { say("FAIL (" + fails.length + ")\n  - " + fails.join("\n  - ")); process.exit(1); }
say("PASS — Quick and Focused Aim are exclusive, Focused is refused in BF or FA and switching to BF or FA turns it off (weapon1 and repeating)");
