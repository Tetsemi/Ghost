#!/usr/bin/env python3
r'''apply_spell_strain.py <in.html> <in.translation.json> <out.html> <out.translation.json>

Spell casts take Strain (2026-12-13). Pin-checked: every replacement asserts its match count and the script aborts
without writing if one differs. CRLF sheet files only.

  buttons   the six spell roll buttons (preset and manual; Uncontested, Targeted, Contested) become action buttons with
            the same classes, so the CSS that shows one by spell type is untouched.
  worker    SPELL_CAST_SCOPES (the attr names of each scope), spellStrainCost, buildSpellCastString, castSpell,
            registerSpellCastWatchers. A click reads the row and the character's Strain, refuses a cost with no Strain
            left (the talents' Cannot Activate card), posts the same card the roll button posted through startRoll, reads
            the Strain that Roll20 rolled, deducts it, floors at 0, applies Exhausted at 0, and passes the new total to
            the card as a computed value.
  cards     coc-dice-roll and coc-attack-1-noimpale print Remaining Strain from {{computed::spellstrain_left}} and a
            strain note, both only when the cast sends them; a spell with no cost sends neither and renders as before.
  strings   remaining_strain-u and spell_strain_unreadable-u.
'''
import re, sys
if len(sys.argv) != 5:
    sys.exit(__doc__)
src_html, src_tr, out_html, out_tr = sys.argv[1:]
rd = lambda p: open(p, "rb").read().decode("utf-8")
h, t = rd(src_html), rd(src_tr)
assert h.count("\n") == h.count("\r\n") and "\r\n" in h, "html must be CRLF"
assert t.count("\n") == t.count("\r\n") and "\r\n" in t, "translation.json must be CRLF"
NL = "\r\n"

def sub(text, old, new, count=1, label=""):
    old, new = old.replace("\n", NL), new.replace("\n", NL)
    n = text.count(old)
    assert n == count, f"pin failed ({label or old[:60]!r}): found {n}, expected {count}"
    return text.replace(old, new)

# ── translation.json: insert each key alphabetically into the raw text ──────────────────────────────────────────────
def add_key(text, key, value):
    line = f'\t"{key}": "{value}",' + NL
    keys = [(m.group(1), m.start()) for m in re.finditer(r'^\t"([^"]+)":', text, re.M)]
    assert key not in [k for k, _ in keys], f"{key} already exists"
    for k, pos in keys:
        if k > key:
            return text[:pos] + line + text[pos:]
    raise AssertionError("no insertion point")
t = add_key(t, "remaining_strain-u", "Remaining Strain:")
t = add_key(t, "spell_strain_unreadable-u", "Strain cost not recognised. Not deducted.")

# ── buttons ─────────────────────────────────────────────────────────────────────────────────────────────────────────
BUTTONS = [
    ("roll_spellpreset_uncontested", "sheet-roll-uncontested", "spellpreset-cast-uncontested"),
    ("roll_spellpreset_targeted",    "sheet-roll-targeted",    "spellpreset-cast-targeted"),
    ("roll_spellpreset_contested",   "sheet-roll-contested",   "spellpreset-cast-contested"),
    ("roll_strain",                  "sheet-roll-uncontested", "spell-cast-uncontested"),
    ("roll_spell_mdr_attack_targeted",  "sheet-roll-targeted",    "spell-cast-targeted"),
    ("roll_spell_mdr_attack_contested", "sheet-roll-contested",   "spell-cast-contested"),
]
for old, cls, new in BUTTONS:
    pat = re.compile(r'<button type="roll" name="' + re.escape(old) + r'" class="' + re.escape(cls) + r'" value="[^"]*"></button>')
    assert len(pat.findall(h)) == 1, f"button {old}: expected 1"
    h = pat.sub(f'<button type="action" name="act_{new}" class="{cls}"></button>', h)

# ── cards ───────────────────────────────────────────────────────────────────────────────────────────────────────────
CARD_ROWS = (
    '\t\t{{#spellstrain_left}}\n'
    '\t\t<tr>\n'
    '\t\t\t<td class="template_label" data-i18n="remaining_strain-u">Remaining Strain:</td>\n'
    '\t\t\t<td class="template_value">{{computed::spellstrain_left}} / {{spellstrain_max}}</td>\n'
    '\t\t</tr>\n'
    '\t\t{{/spellstrain_left}}\n'
    '\t\t{{#strainnote}}\n'
    '\t\t<tr>\n'
    '\t\t\t<td class="template_label" colspan="2">{{strainnote}}</td>\n'
    '\t\t</tr>\n'
    '\t\t{{/strainnote}}\n')
h = sub(h, '\t\t{{/remaining_strain}}\n\t\t{{#result}}\n', '\t\t{{/remaining_strain}}\n' + CARD_ROWS + '\t\t{{#result}}\n', label="coc-dice-roll rows")
s = h.index('<rolltemplate class="sheet-rolltemplate-coc-attack-1-noimpale">'); e = h.index("</rolltemplate>", s)
seg = h[s:e]
a = "        {{/^rollTotal() strain 0}}" + NL + NL + "\t\t{{#bonusbtn}}" + NL
assert seg.count(a) == 1, seg.count(a)
seg = seg.replace(a, "        {{/^rollTotal() strain 0}}" + NL + CARD_ROWS.replace("\n", NL) + NL + "\t\t{{#bonusbtn}}" + NL)
h = h[:s] + seg + h[e:]

# ── worker ──────────────────────────────────────────────────────────────────────────────────────────────────────────
WORKER = r'''/* Spell casts (2026-12-13). The six spell roll buttons are action buttons, so a cast can take its Strain from the
   tracker. The roll is still a real Roll20 roll: startRoll posts the same card the roll button used to, and its
   callback reads the Strain Roll20 rolled, deducts it and hands the new total to the card as a computed value.
   One registrar covers both scopes, so the preset and manual rows cannot drift apart. A spell with no Strain cost
   posts its card exactly as before and touches nothing. */
const SPELL_CAST_SCOPES = {
	manual: {
		section: "repeating_spellsmdr", button: "spell-cast-",
		name: "spell_name_mdr", contested: "spell_contested_mdr", skill: "spell_skill_mdr",
		damage: "spell_damage_mdr", numdice: "damage_numdice", dicesize: "damage_dicesize", bonus: "damage_bonus",
		damage2: "spell_damage2_mdr", numdice2: "damage2_numdice", dicesize2: "damage2_dicesize", bonus2: "damage2_bonus",
		label2: () => "^{spell_damage2-u}",
		strain: "spell_strain_mdr", penalty: "strain_penalty"
	},
	preset: {
		section: "repeating_spellpreset", button: "spellpreset-cast-",
		name: "spellpreset_name_display_mdr", contested: "spellpreset_vs_mdr", skill: "spellpreset_skill_val_mdr",
		damage: "spellpreset_damage_mdr", numdice: "spellpreset_damage_numdice_mdr", dicesize: "spellpreset_damage_dicesize_mdr", bonus: "spellpreset_damage_bonus_mdr",
		damage2: "spellpreset_damage2_mdr", numdice2: "spellpreset_damage2_numdice_mdr", dicesize2: "spellpreset_damage2_dicesize_mdr", bonus2: "spellpreset_damage2_bonus_mdr",
		label2: (p) => `@{${p}spellpreset_damage2_label_mdr}`,
		strain: "spellpreset_strain_mdr", penalty: "spellpreset_strain_penalty_mdr"
	}
};
const SPELL_CAST_KINDS = ["uncontested", "targeted", "contested"];

/* Text from a row goes into a roll string, so braces, brackets and pipes are dropped. */
const spellRollText = (s) => String(s == null ? "" : s).replace(/[{}\[\]|]/g, " ").trim();

/* The Strain a cast costs. A cost is whole numbers and dice joined by +; anything else is unreadable and is never
   guessed at. The off-school penalty is added to the rolled expression, as the roll buttons did. */
const spellStrainCost = (expr, penalty) => {
	const text = String(expr == null ? "" : expr).trim();
	const pen = Math.max(0, parseInt(penalty, 10) || 0);
	const term = "\\d+(?:d\\d+)?";
	const valid = text === "" || new RegExp(`^${term}(?:\\s*\\+\\s*${term})*$`, "i").test(text);
	if (!valid) return { valid: false, hasCost: false, rollExpr: "0" };
	const base = text === "" ? "0" : text.replace(/\s+/g, "");
	const hasCost = pen > 0 || /[1-9]/.test(text);
	return { valid: true, hasCost, rollExpr: hasCost ? `0 + ${base}` + (pen > 0 ? ` + ${pen}` : "") : "0" };
};

/* The roll string for one cast. Row attrs are written out with the row prefix, because startRoll does not resolve
   a bare @{attr} to the row that was clicked. */
const buildSpellCastString = (scopeKey, kind, p, cost, opts) => {
	const sc = SPELL_CAST_SCOPES[scopeKey];
	const ref = (a) => `@{${p}${a}}`;
	const mod = "@{dice_modifier_checkbox}";
	const dmg = `{{damage=[[0 + ${ref(sc.damage)}]]}}`;
	const dmgMax = `{{extremedamage=[[(${ref(sc.numdice)}*${ref(sc.dicesize)})+${ref(sc.bonus)}]]}}`;
	const dmg2 = `{{damage2=[[0 + ${ref(sc.damage2)}]]}}`;
	const dmg2Max = `{{extremedamage2=[[(${ref(sc.numdice2)}*${ref(sc.dicesize2)})+${ref(sc.bonus2)}]]}}`;
	const dmg2Label = `{{damage2label=${sc.label2(p)}}}`;
	const extras = (cost.hasCost ? ` {{spellstrain_left=[[0]]}} {{spellstrain_max=[[${(opts && opts.max) || 0}]]}}` : "")
		+ (cost.valid ? "" : ` {{strainnote=${tr("spell_strain_unreadable-u")}}}`);
	if (kind === "uncontested") {
		return `&{template:coc-dice-roll} {{name=${ref(sc.name)} - Strain}} {{modifier=[[0 + ${mod}]]}} {{diceroll=[[${cost.rollExpr}]]}} ${dmg} ${dmg2} ${dmg2Label}${extras}`;
	}
	const title = kind === "contested" ? `${ref(sc.name)} vs. ${ref(sc.contested)}` : ref(sc.name);
	return `&{template:coc-attack-1-noimpale} {{name=${title}}} {{modifier=[[0 + ${mod}]]}} `
		+ `{{success=[[{1, ${ref(sc.skill)}+${mod}}kh1]]}} {{hard=[[{1, floor((${ref(sc.skill)}+${mod})/2)}kh1]]}} {{extreme=[[{1, floor((${ref(sc.skill)}+${mod})/5)}kh1]]}} `
		+ `{{roll1=[[1d100]]}} {{bonusbtn=[Bonus/Penalty](@{bonuspenalty_link})}} ${dmg} ${dmgMax} ${dmg2} ${dmg2Max} ${dmg2Label} {{strain=[[${cost.rollExpr}]]}}${extras}`;
};

/* Exhausted goes in the first empty status slot; if all four are taken the player is told, as with a talent. */
const spellExhaustedAtZero = (charName) => {
	applyExhaustedStatus(charName, (placed) => {
		if (placed) return;
		const warnMsg = `&{template:coc-dice-roll} {{name=${tr("perk_roll_status_full-u")}}} {{modifier=[[0]]}} {{diceroll=[[0]]}} {{result=${charName} is ${getConditionLabel("exhausted")} — ${tr("perk_roll_status_slot_full-u")}}}`;
		startRoll(warnMsg, (r) => { finishRoll(r.rollId); });
	});
};

const castSpell = (scopeKey, kind, eventInfo) => {
	const sc = SPELL_CAST_SCOPES[scopeKey];
	const src = String((eventInfo && eventInfo.sourceAttribute) || "");
	/* The row id runs up to the button name, so an id that contains an underscore still resolves. */
	const m = src.match(new RegExp(`^(${sc.section}_.+?_)${sc.button}`));
	if (debug_on) console.log("[castSpell] click", scopeKey, kind, src, m ? m[1] : "NO ROW");
	if (!m) return;
	const p = m[1];
	getAttrs([p + sc.name, p + sc.strain, p + sc.penalty, "name", "strain", "strain_max"], (v) => {
		const cost = spellStrainCost(v[p + sc.strain], v[p + sc.penalty]);
		const charName = spellRollText(v.name || "Character");
		const cur = parseInt(v.strain, 10) || 0;
		const max = parseInt(v.strain_max, 10) || 0;
		if (cost.hasCost && cur <= 0) {
			const costLabel = spellRollText(v[p + sc.strain]) || "0";
			startRoll(`&{template:coc-dice-roll} {{name=${tr("perk_roll_cannot_activate-u")}\n${charName} is ${getConditionLabel("exhausted")}\n${tr("strain-u")}: (${costLabel})}} {{modifier=[[0]]}} {{diceroll=[[0]]}} {{result=${spellRollText(v[p + sc.name])} ${tr("perk_roll_not_activated-u")}}}`, (r) => { finishRoll(r.rollId); });
			return;
		}
		const costKey = kind === "uncontested" ? "diceroll" : "strain";
		const castStr = buildSpellCastString(scopeKey, kind, p, cost, { max });
		if (debug_on) console.log("[castSpell] roll", { cost, cur, max }, castStr);
		startRoll(castStr, (r) => {
			if (debug_on) console.log("[castSpell] rolled", r && r.results);
			if (!cost.hasCost) { finishRoll(r.rollId); return; }
			const rolled = parseInt(r.results && r.results[costKey] && r.results[costKey].result, 10);
			const spent = Math.max(0, isNaN(rolled) ? 0 : rolled);
			const left = Math.max(cur - spent, 0);
			setAttrs({ strain: left });
			finishRoll(r.rollId, { spellstrain_left: left });
			if (spent > 0 && left === 0) spellExhaustedAtZero(charName);
		});
	});
};

const registerSpellCastWatchers = () => {
	Object.keys(SPELL_CAST_SCOPES).forEach((scopeKey) => {
		const sc = SPELL_CAST_SCOPES[scopeKey];
		SPELL_CAST_KINDS.forEach((kind) => {
			on(`clicked:${sc.section}:${sc.button}${kind}`, (eventInfo) => castSpell(scopeKey, kind, eventInfo));
		});
	});
};
registerSpellCastWatchers();

'''
anchor = 'on("clicked:repeating_spellsmdr:spelladvanced", function(eventInfo) {\n'
h = sub(h, anchor, WORKER + anchor, label="worker anchor")

open(out_html, "wb").write(h.encode("utf-8"))
open(out_tr, "wb").write(t.encode("utf-8"))
print("ok")
