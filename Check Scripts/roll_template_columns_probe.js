/* roll_template_columns_probe.js — paste into the browser Console (not the Inspector) of the Roll20 game, after rolling one card of each kind in chat.
 * Not a gate script: only Roll20's own chat shows how wide the label and value columns really are (Todo 36; the headless measure_card_columns.js is an estimate).
 * For the newest card of each live template it prints: the table width, the left edge of the value column in pixels from the table's left edge (valueLeft), the
 * label and value widths, the Result cell width, and any cell whose text is wider than the cell (clipped). Read it by comparing cards: after the uniform-column
 * change every card with a label/value row must show the same valueLeft at the same chat width, and clipped must be empty.
 * Roll one of each kind (coc-1 any skill, coc-dice-roll a Brief Catch, coc-attack-1-noimpale/impale a weapon or spell cast, coc-vehicleattack, coc-miniondef,
 * coc-bp-dice-roll the Bonus/Penalty link); a template with no card in chat prints "no card in chat". */
(() => {
	const out = {};
	for (const name of ["coc-1", "coc-attack-1-noimpale", "coc-attack-1-impale", "coc-dice-roll", "coc-vehicleattack", "coc-miniondef", "coc-bp-dice-roll"]) {
		const t = [...document.querySelectorAll(".message .sheet-rolltemplate-" + name + " table")].pop();
		if (!t) { out[name] = "no card in chat"; continue; }
		const tb = t.getBoundingClientRect();
		const rows = [...t.querySelectorAll("tr")].filter(tr => tr.children.length === 2);
		const first = rows[0];
		const res = t.querySelector("tr.sheet-template_row_background td:nth-child(2)");
		out[name] = {
			name: (t.querySelector("caption") || {}).textContent,
			table: Math.round(tb.width),
			valueLeft: first ? Math.round(first.children[1].getBoundingClientRect().left - tb.left) : "n/a",
			labelW: first ? Math.round(first.children[0].getBoundingClientRect().width) : "n/a",
			valueW: first ? Math.round(first.children[1].getBoundingClientRect().width) : "n/a",
			resultW: res ? Math.round(res.getBoundingClientRect().width) : "n/a",
			rowsDiffer: new Set(rows.map(tr => Math.round(tr.children[1].getBoundingClientRect().left - tb.left))).size > 1,
			clipped: [...t.querySelectorAll("td")].filter(td => td.scrollWidth > td.clientWidth + 1).map(td => td.textContent.trim().slice(0, 16))
		};
	}
	console.log(JSON.stringify(out, null, 1));
})();
