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
ok(anyNowrap.length === 1 && /tr:first-child/.test(anyNowrap[0]),
	"N5 the only nowrap rule on this template is the first-row one (Ammo Effect still wraps)");
ok(!!firstTr && body.indexOf("{{ammonote}}") > body.indexOf(firstTr[0]) + firstTr[0].length, "N6 Ammo Effect row comes after the first row");

console.log(fail ? "FAIL_COUNT=" + fail : "PASS");
process.exit(fail ? 1 : 0);
