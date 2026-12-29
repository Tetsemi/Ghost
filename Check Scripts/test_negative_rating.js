#!/usr/bin/env node
/*
 * Ghost of Arcadia — a negative effective rating reads 00% (Todo 147; Volume I Revision 1.2, 9.2 Success Tiers:
 * "If a modifier calculation would produce a negative effective rating, display and resolve that rating as 00%",
 * with natural Critical and Fumble precedence and the raw rating unchanged).
 *
 *   F1  every success, hard and extreme target in the sheet (roll buttons and the worker's roll strings) is floored at 0
 *       with {0, …}kh1, and none at 1
 *   F2  the Luck roll is floored at 0 the same way (it had no floor and could show a negative target)
 *   F3  every template a floored roll uses reads a natural 01 as Critical before comparing with the target, and counts
 *       a success only from 02 to the target, so at 00% a 01 is still a Critical and anything else fails
 *   F4  !initdex and !initdexnpc, executed with stubs, post a 00 target (and 00 Hard and Extreme) for DEX 20 at -30, keep
 *       the raw DEX as the rating, and still read a natural 01 as Critical
 *
 * Usage: node test_negative_rating.js ghost_of_arcadia.html
 */
const fs = require("fs"), nodePath = require("path");
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const root = nodePath.dirname(htmlPath);
const html = fs.readFileSync(htmlPath, "utf8").replace(/\r/g, "");
const fails = [];
const check = (n, ok, d) => { if (!ok) fails.push(`${n}${d ? ` — ${d}` : ""}`); };
/* the commented example card in the roll template block is not a roll */
const live = html.replace(/<!--[\s\S]*?-->/g, "");

/* F1 */
const targets = [...live.matchAll(/\{\{(success|hard|extreme)=\[\[([^\]]*)\]\]\}\}/g)].map((m) => ({ tier: m[1], expr: m[2] }));
const fixed = (e) => /^\$\{[a-z]+\}$|^[0-9]+$|^floor\([0-9]+\/[25]\)$/.test(e);
const roll = targets.filter((t) => !fixed(t.expr));
check("F1 the sheet has floored roll targets", roll.length >= 500, `${roll.length} found`);
const unfloored = roll.filter((t) => !/^\{0, /.test(t.expr));
check("F1 every success, hard and extreme target is floored at 0", !unfloored.length, unfloored.slice(0, 3).map((t) => `${t.tier}=${t.expr}`).join("; "));
check("F1 no target is floored at 1", !/\[\[\{1, /.test(live));

/* F2 */
const luck = (live.match(/name="roll_luck_check" value="([^"]*)"/) || [])[1] || "";
["success", "hard", "extreme"].forEach((t) => check(`F2 the Luck roll's ${t} is floored at 0`, new RegExp(`\\{\\{${t}=\\[\\[\\{0, `).test(luck)));

/* F3 */
const used = new Set([...live.matchAll(/&\{template:([a-z0-9-]+)\}[^"`]*?\{\{success=\[\[\{0, /g)].map((m) => m[1]));
check("F3 the floored rolls use templates", used.size > 0);
used.forEach((t) => {
	const body = (html.match(new RegExp(`<rolltemplate class="sheet-rolltemplate-${t}">([\\s\\S]*?)</rolltemplate>`)) || [])[1] || "";
	const crit = body.indexOf("{{#rollTotal() roll1 1}}");
	const succ = body.indexOf("{{#rollBetween() roll1 2 success}}");
	check(`F3 ${t} reads 01 as Critical before the target`, crit >= 0 && succ > crit);
	check(`F3 ${t} fails anything above the target`, body.includes("{{#rollGreater() roll1 success}}"));
});

/* F4 */
const runApi = (file, content, dex, mod, rolled) => {
	const src = fs.readFileSync(nodePath.join(root, "API Scripts", file), "utf8");
	const handlers = []; const chats = [];
	const attr = (v) => ({ get: () => String(v) });
	const env = {
		on: (e, f) => handlers.push(f),
		findObjs: (q) => q._type === "character" ? [{ id: "c1", get: () => "Ghost" }] : q.name === "dex" ? [attr(dex)] : q.name === "dice_modifier_checkbox" ? [attr(mod)] : [],
		sendChat: (who, text) => chats.push(text),
		randomInteger: () => rolled,
		Campaign: () => ({ get: () => "[]", set() {} }),
		log() {},
	};
	new Function(...Object.keys(env), "var debug_on;\n" + src)(...Object.values(env));
	handlers.forEach((h) => h({ type: "api", content, who: "Ghost" }));
	return chats.find((c) => c.includes("{{success=")) || "";
};
const val = (card, k) => (card.match(new RegExp(`\\{\\{${k}=\\[\\[(-?\\d+)\\]\\]\\}\\}`)) || [])[1];
[["dexInitiative.js", "!initdex"], ["dexInitiativeNPC.js", "!initdexnpc Ghost 20 -30"]].forEach(([file, cmd]) => {
	let card;
	try { card = runApi(file, cmd, 20, -30, 50); } catch (e) { fails.push(`F4 ${file} threw: ${e.message}`); return; }
	check(`F4 ${file} posts a 00 target at DEX 20 and -30`, val(card, "success") === "0", `success ${val(card, "success")}`);
	check(`F4 ${file} posts 00 Hard and Extreme`, val(card, "hard") === "0" && val(card, "extreme") === "0", `${val(card, "hard")}/${val(card, "extreme")}`);
	check(`F4 ${file} keeps the raw DEX as the rating`, val(card, "rating") === "20", `rating ${val(card, "rating")}`);
});

if (fails.length) {
	console.log(`FAIL test_negative_rating: ${fails.length} problem(s)`);
	fails.forEach((f) => console.log("  " + f));
	process.exit(1);
}
console.log(`PASS test_negative_rating: ${roll.length} roll targets and the Luck roll floor at 00%, the templates keep 01 Critical, and both initiative scripts post 00`);
