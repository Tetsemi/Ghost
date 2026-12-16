#!/usr/bin/env node
/* Current Vitality is POW minus the Vitality used by cybertech, and Arcane Capacity follows it, so the field must not be
 * typed into: a typed value raised Arcane Capacity until the next open. Checks the field is read-only and that opening
 * the sheet computes it, whatever value was stored.
 * Usage: node test_vitality_computed.js ghost_of_arcadia.html */
const html = require("fs").readFileSync(process.argv[2] || "ghost_of_arcadia.html", "utf8");
const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const say = console.log.bind(console);
console.log = () => {}; console.warn = () => {};
let S = {}; const H = {};
const fire = (e, i) => (H[e] || []).slice().forEach((h) => h(i || {}));
const ROW = /^(repeating_[a-z-]+)_(-[^_]+)_(.+)$/;
Object.assign(globalThis, {
	on: (e, f) => String(e).trim().split(/\s+/).forEach((k) => (H[k] = H[k] || []).push(f)),
	getAttrs: (ks, cb) => cb(Object.fromEntries(ks.map((k) => [k, S[k] !== undefined ? S[k] : ""]))),
	setAttrs: (o, a, b) => {
		const done = typeof a === "function" ? a : b, changed = [];
		for (const k in o) { const v = String(o[k]); if (S[k] !== v) { changed.push([k, v]); S[k] = v; } }
		if (!(a && a.silent)) changed.forEach(([k, v]) => {
			const info = { sourceAttribute: k, newValue: v, sourceType: "sheetworker" }, m = k.match(ROW);
			if (m) fire(`change:${m[1]}:${m[3]}`, info);
			fire(`change:${k}`, info);
		});
		if (done) done();
	},
	getSectionIDs: (s, cb) => cb([...new Set(Object.keys(S).map((k) => k.match(new RegExp(`^${s}_(-[^_]+)_`))).filter(Boolean).map((m) => m[1]))]),
	removeRepeatingRow() {}, generateRowID: () => "-x", getTranslationByKey: (k) => k, getTranslationLanguage: () => "en",
	setTranslation() {}, startRoll() {}, finishRoll() {},
});
new Function(worker)();
const fails = [], check = (name, ok, got) => { if (!ok) fails.push(`${name} (got ${got})`); };
const tags = html.match(/<input[^>]*name="attr_vitality"[^>]*>/g) || [];
check("V1 there is a current Vitality input", tags.length > 0, tags.length);
tags.forEach((t) => check("V2 every current Vitality input is read-only", /\sreadonly[\s/>]/.test(t) && !/edit-toggle-field/.test(t), t));
const open = (stored, load) => {
	S = { showracials: "draevi", new_character_flag: "0", char_creation_lock: "1", awakened: "1", pow: "60", con: "50", siz: "50", str: "50", dex: "50", vitality: stored, "repeating_ct_-a_ct_vitality": load };
	fire("sheet:opened", {});
};
open("60", "52");
check("V3 a stored 60 opens as POW minus load", S.vitality === "8", S.vitality);
check("V4 Arcane Capacity follows the computed value", S.ac === "8", S.ac);
open("3", "75");
check("V5 load above POW floors at 0", S.vitality === "0", S.vitality);
if (fails.length) { say(`FAIL — ${fails.length}:`); fails.forEach((f) => say("   " + f)); process.exit(1); }
say("PASS — current Vitality is computed and read-only");
