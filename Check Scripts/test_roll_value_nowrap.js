// The Value row of the attack card must not wrap, whatever label sits below it.
// Usage: node test_roll_value_nowrap.js <html> <css>
const fs = require("fs");
const html = fs.readFileSync(process.argv[2] || "ghost_of_arcadia.html", "utf8");
const css = fs.readFileSync(process.argv[3] || "ghost_of_arcadia.css", "utf8")
	.replace(/\/\*[\s\S]*?\*\//g, "");
let fail = 0;
const ok = (c, m) => { if (!c) { fail++; console.log("FAIL " + m); } else console.log("ok   " + m); };

const tpl = html.match(/<rolltemplate class="sheet-rolltemplate-coc-attack-1-noimpale">([\s\S]*?)<\/rolltemplate>/);
ok(!!tpl, "N1 noimpale template found");
const body = tpl ? tpl[1] : "";
const firstTr = body.match(/<tr[\s>][\s\S]*?<\/tr>/);
ok(!!firstTr && /data-i18n="value"/.test(firstTr[0]) && /class="template_value"/.test(firstTr[0]),
	"N2 the first <tr> of the card is the Value row, so tr:first-child reaches it");

const rule = css.match(/\.sheet-rolltemplate-coc-attack-1-noimpale\s+tr:first-child\s+td\.sheet-template_value\s*\{([^}]*)\}/);
ok(!!rule, "N3 first-row Value rule exists");
ok(!!rule && /white-space:\s*nowrap/.test(rule[1]), "N4 the rule sets white-space: nowrap");

// Ammo Effect shares the cell class and is long free text, so it must stay wrappable.
const anyNowrap = [...css.matchAll(/([^{}]+)\{([^}]*white-space:\s*nowrap[^}]*)\}/g)]
	.map(m => m[1].trim()).filter(s => /noimpale/.test(s));
ok(anyNowrap.length === 2 && anyNowrap.some(x => /tr:first-child/.test(x)) && anyNowrap.some(x => /td\.sheet-template_label$/.test(x)),
	"N5 the only nowrap rules on this template are the first-row Value cell and the label cells (Ammo Effect, a value cell, still wraps)");
ok(!!firstTr && body.indexOf("{{ammonote}}") > body.indexOf(firstTr[0]) + firstTr[0].length, "N6 Ammo Effect row comes after the first row");


// Labels: never wrap, except the second-damage labels (long), which carry template_label_wrap and may wrap.
const labelRules = [...css.matchAll(/\.sheet-rolltemplate-coc-attack-1-noimpale\s+td\.sheet-template_label\s*\{([^}]*)\}/g)].map(m => m[1]);
ok(labelRules.some(r => /white-space:\s*nowrap/.test(r)), "N7 attack-card labels are nowrap");
const wrapRule = css.match(/\.sheet-rolltemplate-coc-attack-1-noimpale\s+td\.sheet-template_label\.sheet-template_label_wrap\s*\{([^}]*)\}/);
ok(!!wrapRule && /white-space:\s*normal/.test(wrapRule[1]), "N8 the wrap exception sets white-space: normal and outranks the nowrap rule");
const cells = [...body.matchAll(/<td class="(template_label[^"]*)"[^>]*>([\s\S]*?)<\/td>/g)];
const wrapCells = cells.filter(m => /template_label_wrap/.test(m[1]));
// The per-spell roll note (test_spell_roll_note.js) is a label and value row since 2026-12-29 (Todo 170), so it no longer has a wrapping cell. The Remaining Strain label wraps because the fixed
// 45 percent label column (Todo 36) is narrower than that label in a chat of about 240 pixels.
ok(wrapCells.length === 5 && wrapCells.filter(m => /\{\{ammodamagelabel\}\}/.test(m[2])).length === 1 && wrapCells.filter(m => /\{\{damage2label\}\}/.test(m[2])).length === 3 && wrapCells.filter(m => /remaining_strain-u/.test(m[0])).length === 1,
	"N9 exactly the three second-damage label cells, the ammunition extra damage label and the Remaining Strain label carry template_label_wrap");
ok(cells.filter(m => /\{\{damage2label\}\}/.test(m[2])).length === 3, "N10 every second-damage label cell is one of them");

// Weapons use the impale attack template too: both live attack cards must hold the Value row and the labels on one line.
for (const t of ["coc-attack-1-impale", "coc-attack-1-noimpale"]) {
	const tp = html.match(new RegExp('<rolltemplate class="sheet-rolltemplate-' + t + '">([\\s\\S]*?)</rolltemplate>'));
	const ft = tp && tp[1].match(/<tr[\s>][\s\S]*?<\/tr>/);
	ok(!!ft && /data-i18n="value"/.test(ft[0]), "N11 " + t + ": first <tr> is the Value row");
	const esc = t.replace(/-/g, "\\-");
	const fr = css.match(new RegExp("\\.sheet-rolltemplate-" + esc + "\\s+tr:first-child\\s+td\\.sheet-template_value\\s*[,{]"));
	ok(!!fr, "N12 " + t + ": first-row Value selector present");
	const lr = css.match(new RegExp("\\.sheet-rolltemplate-" + esc + "\\s+td\\.sheet-template_label\\s*[,{]"));
	ok(!!lr, "N13 " + t + ": label selector present");
}
const nowrapBlocks = [...css.matchAll(/([^{}]+)\{([^}]*white-space:\s*nowrap[^}]*)\}/g)].map(m => m[1]);
ok(nowrapBlocks.filter(x => /attack-1/.test(x) && /tr:first-child/.test(x) && /attack-1-impale/.test(x) && /attack-1-noimpale/.test(x)).length === 1, "N14 one first-row rule covers both live attack templates");
ok(nowrapBlocks.filter(x => /attack-1-impale\s+td\.sheet-template_label/.test(x) && /attack-1-noimpale\s+td\.sheet-template_label/.test(x)).length === 1, "N15 one label rule covers both live attack templates");

console.log(fail ? "FAIL_COUNT=" + fail : "PASS");
process.exit(fail ? 1 : 0);
