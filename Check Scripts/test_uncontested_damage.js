// Strain card damage (2026-12-13). Usage: node test_uncontested_damage.js <html>
// Static checks of the two Uncontested buttons and both templates, plus a small renderer for the template constructs in
// play. The renderer assumes the WORST case for a missing field (a negated helper such as {{#^rollTotal() x 0}} is TRUE
// when x is absent), so a pass proves the {{#field}} guard keeps callers without damage unchanged, rather than relying
// on Roll20's behaviour.
const fs = require("fs");
const html = fs.readFileSync(process.argv[2] || "ghost_of_arcadia.html", "utf8").replace(/\r\n/g, "\n");
let fail = 0;
const ok = (c, m) => { if (!c) { fail++; console.log("FAIL " + m); } else console.log("ok   " + m); };

const tplOf = (cls) => { const m = html.match(new RegExp('<rolltemplate class="sheet-rolltemplate-' + cls + '">([\\s\\S]*?)</rolltemplate>')); return m ? m[1] : ""; };
const dice = tplOf("coc-dice-roll"), atk = tplOf("coc-attack-1-noimpale");
ok(!!dice && !!atk, "T0 both templates found");

// ---- casts ----
// The spell casts are built by the worker since 2026-12-13 (spell casts take Strain), so the strings come from buildSpellCastString.
const vm = require("vm");
const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const noop = () => {};
const W = new Function("on", "getAttrs", "setAttrs", "getSectionIDs", "removeRepeatingRow", "generateRowID", "getTranslationByKey", "startRoll", "finishRoll",
	worker + "\nreturn { buildSpellCastString, spellStrainCost, SPELL_CAST_SCOPES };")(noop, noop, noop, noop, noop, () => "-gen", (k) => k, noop, noop);
const cast = (scope, kind) => { const pre = W.SPELL_CAST_SCOPES[scope].section + "_-r1_"; return W.buildSpellCastString(scope, kind, pre, W.spellStrainCost("", "0"), { max: 0 }).split(pre).join(""); };
const btn = (name) => ({ roll_spellpreset_uncontested: cast("preset", "uncontested"), roll_strain: cast("manual", "uncontested"),
	roll_spellpreset_contested: cast("preset", "contested"), roll_spell_mdr_attack_contested: cast("manual", "contested") })[name] || "";
const pre = btn("roll_spellpreset_uncontested"), man = btn("roll_strain");
ok(/template:coc-dice-roll/.test(pre) && /\{\{diceroll=\[\[0\]\]\}\}/.test(pre) && !/spellstrain/.test(pre), "B1 preset Uncontested still rolls its Strain (no cost: 0, no Remaining Strain fields)");
ok(/\{\{damage=\[\[0 \+ @\{spellpreset_damage_mdr\}\]\]\}\}/.test(pre) && /\{\{damage2=\[\[0 \+ @\{spellpreset_damage2_mdr\}\]\]\}\}/.test(pre) && /\{\{damage2label=@\{spellpreset_damage2_label_mdr\}\}\}/.test(pre), "B2 preset Uncontested sends damage, damage2 and damage2label");
ok(/template:coc-dice-roll/.test(man) && /\{\{diceroll=\[\[0\]\]\}\}/.test(man) && !/spellstrain/.test(man), "B3 manual Uncontested still rolls its Strain (no cost: 0, no Remaining Strain fields)");
ok(/\{\{damage=\[\[0 \+ @\{spell_damage_mdr\}\]\]\}\}/.test(man) && /\{\{damage2=\[\[0 \+ @\{spell_damage2_mdr\}\]\]\}\}/.test(man) && /\{\{damage2label=\^\{spell_damage2-u\}\}\}/.test(man), "B4 manual Uncontested sends damage, damage2 and the translated label");
// no other coc-dice-roll caller was touched: none writes a literal {{damage=, and the one builder sends it
const callers = [...html.matchAll(/template:coc-dice-roll\}[^"`]*/g)].map(m => m[0]);
ok(callers.filter(c => /\{\{damage=/.test(c)).length === 0 && callers.filter(c => /\$\{dmg\}/.test(c)).length === 1, "B5 exactly one coc-dice-roll caller (the spell cast builder) sends damage");
// guards
ok(/\{\{#damage\}\}\s*\{\{#\^rollTotal\(\) damage 0\}\}[\s\S]*?\{\{\/\^rollTotal\(\) damage 0\}\}\s*\{\{\/damage\}\}/.test(dice), "G1 the first-damage row sits inside {{#damage}} and {{#^rollTotal() damage 0}}");
ok(/\{\{#damage2\}\}\s*\{\{#\^rollTotal\(\) damage2 0\}\}[\s\S]*?\{\{\/\^rollTotal\(\) damage2 0\}\}\s*\{\{\/damage2\}\}/.test(dice), "G2 the second-damage row sits inside {{#damage2}} and {{#^rollTotal() damage2 0}}");
ok(/\{\{#damage2\}\}\s*\{\{#\^rollTotal\(\) damage2 0\}\}/.test(atk) && /\{\{\/\^rollTotal\(\) damage2 0\}\}\s*\{\{\/damage2\}\}/.test(atk), "G3 the attack card's second-damage block has the {{#damage2}} outer guard");
// the contested/targeted preset buttons still carry theirs
ok(["roll_spellpreset_contested", "roll_spell_mdr_attack_contested"].every(n => /\{\{damage2=/.test(btn(n))), "B6 the Contested buttons still carry damage2");

// ---- renderer: handles {{#f}}, {{^f}}, {{#^rollTotal() f 0}}, {{/..}}, {{field}}; everything else passes through ----
function render0(tpl, fields) {
	const tokens = tpl.split(/(\{\{[^}]*\}\})/);
	const out = []; const stack = [];
	const live = () => stack.every(s => s.on);
	for (const t of tokens) {
		let m;
		if ((m = t.match(/^\{\{#\^rollTotal\(\) (\w+) (\d+)\}\}$/))) {
			// worst case: absent field -> helper false -> negation true
			const present = fields[m[1]] !== undefined;
			stack.push({ name: "^" + m[1], on: present ? Number(fields[m[1]]) !== Number(m[2]) : true });
		} else if ((m = t.match(/^\{\{#(\w+)\}\}$/))) {
			stack.push({ name: m[1], on: fields[m[1]] !== undefined && fields[m[1]] !== "" });
		} else if ((m = t.match(/^\{\{\^(\w+)\}\}$/))) {
			stack.push({ name: m[1], on: fields[m[1]] === undefined || fields[m[1]] === "" });
		} else if ((m = t.match(/^\{\{\/\^rollTotal\(\) (\w+) (\d+)\}\}$/))) {
			const top = stack.pop(); if (!top || top.name !== "^" + m[1]) throw new Error("unbalanced " + t);
		} else if ((m = t.match(/^\{\{\/(\w+)\}\}$/))) {
			const top = stack.pop(); if (!top || top.name !== m[1]) throw new Error("unbalanced " + t);
		} else if (/^\{\{[#\/]/.test(t)) {
			// helpers this renderer does not model (rollGreater() ...): treat as always-on and keep balance by name
			if (t[2] === "#") stack.push({ name: t, on: true }); else stack.pop();
		} else if ((m = t.match(/^\{\{(\w+)\}\}$/))) {
			if (live()) out.push(fields[m[1]] === undefined ? "" : String(fields[m[1]]));
		} else if (live()) out.push(t);
	}
	if (stack.length) throw new Error("unbalanced at end");
	return out.join("");
}
const render = (tpl, fields) => { try { return render0(tpl, fields); } catch (e) { fail++; console.log("FAIL R0 template does not parse: " + e.message); return ""; } };
const rows = (s) => (s.match(/<tr>/g) || []).length;
const base = { name: "X - Strain", modifier: 0, diceroll: 2 };
const r0 = render(dice, base);
ok(rows(r0) === 1 && !/Dam/.test(r0), "R1 a caller that sends no damage renders only the Rolled row (unchanged)");
const rZero = render(dice, { ...base, damage: 0, damage2: 0, damage2label: "" });
ok(rows(rZero) === 1 && !/Dam/.test(rZero), "R2 damage 0 and damage2 0 are both hidden");
const r1 = render(dice, { ...base, damage: 5, damage2: 0, damage2label: "x" });
ok(rows(r1) === 2 && /Dam:<\/span><\/td>\s*<td class="template_value">5</.test(r1), "R3 one damage shows one extra row");
const r2 = render(dice, { ...base, damage: 5, damage2: 9, damage2label: "Second damage" });
ok(rows(r2) === 3 && /Dam:<\/span> Second damage<\/td>\s*<td class="template_value">9</.test(r2), "R4 two damages show two extra rows, the second labelled");
const r3 = render(dice, { ...base, damage: 0, damage2: 9, damage2label: "Second damage" });
ok(rows(r3) === 2, "R5 a spell with only a second damage still shows it");
// weapons send no damage2 to the attack card: its second-damage block must stay out
const wf = { name: "W", success: 50, hard: 25, extreme: 10, roll1: 5, damage: 4, extremedamage: 8, strain: 0 };
const blk = atk.slice(atk.indexOf("<!-- Second damage"), atk.indexOf("{{#^rollTotal() strain 0}}"));
ok(blk.length > 200 && rows(render(blk, wf)) === 0, "R6 the attack card's second-damage block renders no row for a weapon with no damage2 field");
ok(rows(render(blk, { ...wf, damage2: 9, damage2label: "S" })) === 3, "R7 ...and renders its three cases when damage2 is sent");

console.log(fail ? "FAIL_COUNT=" + fail : "PASS");
process.exit(fail ? 1 : 0);
