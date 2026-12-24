/* roll_template_probe.js — paste into the browser Console (not the Inspector) of the Roll20 game, after rolling one card of each kind in chat.
 * Not a gate script: only Roll20's own chat shows what Roll20 does to the stylesheet (a headless browser does not). Added 2026-12-18 after the coc-1 card lost
 * its --rt_ variables in chat while every offline test passed.
 * For the newest card of each live template it prints: the root class, whether the --rt_ variables reached the root, the table and caption colors, the Result cell
 * colors and weight, and (attack cards) the white-space of the Value row and a label. A card with surface "" or a transparent tableBg has lost its variables.
 * Expected: surface "#ffffff", tableBg rgb(255, 255, 255), captionBg rgb(0, 0, 0); attack cards: valueNoWrap "nowrap", labelNoWrap "nowrap".
 * A template with no card in chat prints "no card in chat": roll it first (coc-1 any skill, coc-dice-roll a Brief Catch, coc-attack-1-noimpale/impale a weapon or
 * spell cast, coc-vehicleattack, coc-miniondef, coc-body-hit-loc, coc-bp-dice-roll the Bonus/Penalty link). */
(() => {
	const g = (e, k) => (e ? getComputedStyle(e).getPropertyValue(k).trim() : "n/a");
	const out = {};
	for (const name of ["coc-1", "coc-attack-1-noimpale", "coc-attack-1-impale", "coc-dice-roll", "coc-vehicleattack", "coc-miniondef", "coc-body-hit-loc", "coc-bp-dice-roll"]) {
		const t = [...document.querySelectorAll(".message .sheet-rolltemplate-" + name + " table")].pop();
		if (!t) { out[name] = "no card in chat"; continue; }
		const r = t.parentElement;
		const res = t.querySelector("[class*='template_value_']");
		const attack = name.startsWith("coc-attack");
		out[name] = {
			rootClass: r.className,
			surface: g(r, "--rt_surface"),
			tableBg: g(t, "background-color"),
			tableBorder: g(t, "border-top-color"),
			captionBg: g(t.querySelector("caption"), "background-color"),
			result: res ? { cls: res.className, color: g(res, "color"), bg: g(res, "background-color"), weight: g(res, "font-weight") } : "no result row",
			valueNoWrap: attack ? g(t.querySelector("tr:first-child td.sheet-template_value"), "white-space") : "n/a",
			labelNoWrap: attack ? g(t.querySelector("td.sheet-template_label"), "white-space") : "n/a"
		};
	}
	console.log(JSON.stringify(out, null, 1));
})();
