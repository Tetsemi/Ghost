/*
 * Ghost of Arcadia — CSS probe for the Roll20 sandbox. A console snippet, not a Node script and not part of the gate.
 *
 * Why: a stylesheet pasted into the sandbox is not always the one Roll20 serves. On 2026-12-22 the Vehicles collapse
 * failed in the sandbox while every offline check passed; this probe showed Roll20 still serving the previous
 * stylesheet, and a reload fixed it. Run it whenever a CSS change fails in Roll20 but passes offline, before
 * debugging the code.
 *
 * How: open the character sheet in the sandbox, press F12, choose Console, paste everything between the PASTE lines,
 * edit PROBE for the delivery (each delivery's sandbox test gives its own PROBE), and press Enter. It prints:
 *   1. for each entry in PROBE.expect, whether a rule whose selector contains that text is loaded (a rule the
 *      delivery added should say LOADED; one it removed should say absent);
 *   2. for each entry in PROBE.measure, the computed style of the first matching elements, optionally with a
 *      checkbox ticked while measuring (PROBE.measure[].tick), then unticked again. Nothing is saved to the character.
 *
 * Where it looks: the page and every same-origin iframe in it. On 2026-12-24 the sandbox drew the character sheet
 * inside an iframe, so a probe that searched only the page found no sheet element ("none found") while the chat
 * measured fine (Todo 118). Each measured line names the document it came from.
 *
 * Reading it: an added rule shown as absent, or a removed one as LOADED, means Roll20 is serving an older stylesheet:
 * reload the sheet (and the browser tab) and run it again. If the rules are right but the measured style is wrong,
 * the fault is in the CSS, and the selectors and values printed say where.
 */

// ---------------------------------------------------------------- PASTE FROM HERE
(() => {
	const PROBE = {
		/* Text a loaded rule's selector must contain, and whether the delivery expects it present (true) or gone (false). */
		expect: [
			{ text: ".sheet-gear-collapsible .flex-row", present: true },
			{ text: "fieldset[class^=\"repeating_\"]", present: true },
			{ text: ".repeating_clothinggear .flex-row", present: false }
		],
		/* Elements to measure: a CSS selector, the properties to read, how many matches to show, and an optional checkbox
		   selector to tick while measuring. */
		measure: [
			{ sel: ".sheet-gear .sheet-gear-collapsible .repcontainer .flex-row", props: ["display", "height", "flex-wrap"], max: 3 },
			{ sel: ".sheet-vehicles .sheet-gear-collapsible .repcontainer .flex-row", props: ["display", "height", "font-size"], max: 3 },
			{ sel: "fieldset[class^=\"repeating_\"]", props: ["display"], max: 3 }
		]
	};

	/* the page, then every iframe whose document the console may read (the sheet's, in the sandbox) */
	const docs = [["page", document]];
	document.querySelectorAll("iframe").forEach((f, i) => { try { if (f.contentDocument) docs.push([`iframe ${i}`, f.contentDocument]); } catch (e) { /* another origin's frame: skip */ } });

	const rules = [];
	const walk = (list) => {
		for (const r of list || []) {
			if (r.selectorText) rules.push(r.selectorText);
			if (r.cssRules) walk(r.cssRules);
		}
	};
	for (const [, d] of docs) for (const sheet of d.styleSheets) {
		try { walk(sheet.cssRules); } catch (e) { /* another origin's stylesheet: skip */ }
	}

	const out = [`${rules.length} CSS rules readable`, "", "Rules:"];
	if (!rules.length) out.push("  the browser did not let the probe read the stylesheet, so the rule check is skipped; the measurements below still hold");
	else for (const e of PROBE.expect) {
		const hits = rules.filter((s) => s.includes(e.text));
		const ok = (hits.length > 0) === e.present;
		out.push(`  ${ok ? "ok  " : "FAIL"} ${hits.length ? "LOADED" : "absent"} (expected ${e.present ? "loaded" : "absent"}): ${e.text}`);
	}

	out.push("", "Measured:");
	for (const m of PROBE.measure) {
		let found = 0;
		for (const [where, d] of docs) {
			const els = [...d.querySelectorAll(m.sel)].slice(0, m.max || 3);
			if (!els.length) continue;
			found += els.length;
			const box = m.tick ? d.querySelector(m.tick) : null;
			const was = box ? box.checked : null;
			if (box) box.checked = true;
			els.forEach((el, i) => {
				const cs = getComputedStyle(el);
				out.push(`  [${where}] ${m.sel} [${i}]${box ? " (ticked)" : ""}: ${m.props.map((p) => `${p}=${cs.getPropertyValue(p)}`).join("  ")}`);
			});
			if (box) box.checked = was;
		}
		if (!found) out.push(`  none found in the page or its iframes: ${m.sel} (is the character sheet open?)`);
	}
	console.log(out.join("\n"));
})();
// ---------------------------------------------------------------- PASTE TO HERE
