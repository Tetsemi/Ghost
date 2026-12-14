#!/usr/bin/env python3
"""apply_uncontested_damage.py <in.html> <out.html>

Lets the Strain card (coc-dice-roll) carry damage (2026-12-13). Pin-checked: every replacement asserts its match count
and the script aborts without writing if one differs. Accepts only CRLF sheet files.

  template  coc-dice-roll gains optional Dam and second-Dam rows after Rolled. Each is wrapped in {{#field}} first, so a
            caller that sends no damage (rests, tracker, strain-only spells) renders exactly as before, whatever Roll20
            does with a negated helper on a missing field. A spell or, later, a talent opts in by sending
            {{damage}}, {{damage2}} and {{damage2label}}; a zero is hidden.
  buttons   roll_spellpreset_uncontested and roll_strain (manual) send them. The Strain roll is unchanged.
  attack    coc-attack-1-noimpale's second-damage block gets the same {{#damage2}} outer guard, for the same reason:
            weapons share that card and send no damage2.
"""
import sys
if len(sys.argv) != 3:
    sys.exit(__doc__)
h = open(sys.argv[1], "rb").read().decode("utf-8")
assert h.count("\n") == h.count("\r\n") and "\r\n" in h, "ghost_of_arcadia.html must be CRLF throughout"
NL = "\r\n"

def sub(text, old, new, count=1, label=""):
    old, new = old.replace("\n", NL), new.replace("\n", NL)
    n = text.count(old)
    assert n == count, f"pin failed ({label or old[:60]!r}): found {n}, expected {count}"
    return text.replace(old, new)

# template: Rolled row of coc-dice-roll is the only one followed by remaining_strain
h = sub(h,
        '\t\t\t<td class="template_value">{{diceroll}}</td>\n'
        '\t\t</tr>\n'
        '\t\t{{#remaining_strain}}\n',
        '\t\t\t<td class="template_value">{{diceroll}}</td>\n'
        '\t\t</tr>\n'
        '\t\t<!-- Optional damage, sent by spells (and any future talent) that roll it with their Strain; a 0 is hidden -->\n'
        '\t\t{{#damage}}\n'
        '\t\t{{#^rollTotal() damage 0}}\n'
        '\t\t<tr>\n'
        '\t\t\t<td class="template_label" data-i18n="dam-u">Dam:</td>\n'
        '\t\t\t<td class="template_value">{{damage}}</td>\n'
        '\t\t</tr>\n'
        '\t\t{{/^rollTotal() damage 0}}\n'
        '\t\t{{/damage}}\n'
        '\t\t{{#damage2}}\n'
        '\t\t{{#^rollTotal() damage2 0}}\n'
        '\t\t<tr>\n'
        '\t\t\t<td class="template_label"><span data-i18n="dam-u">Dam:</span> {{damage2label}}</td>\n'
        '\t\t\t<td class="template_value">{{damage2}}</td>\n'
        '\t\t</tr>\n'
        '\t\t{{/^rollTotal() damage2 0}}\n'
        '\t\t{{/damage2}}\n'
        '\t\t{{#remaining_strain}}\n',
        label="coc-dice-roll Rolled row")

# buttons
h = sub(h,
        '{{diceroll=[[0 + @{spellpreset_strain_mdr} + @{spellpreset_strain_penalty_mdr}]]}}"></button>',
        '{{diceroll=[[0 + @{spellpreset_strain_mdr} + @{spellpreset_strain_penalty_mdr}]]}} '
        '{{damage=[[0 + @{spellpreset_damage_mdr}]]}} {{damage2=[[0 + @{spellpreset_damage2_mdr}]]}} '
        '{{damage2label=@{spellpreset_damage2_label_mdr}}}"></button>',
        label="preset uncontested button")
h = sub(h,
        '{{diceroll=[[0 + @{spell_strain_mdr} + @{strain_penalty}]]}}"></button>',
        '{{diceroll=[[0 + @{spell_strain_mdr} + @{strain_penalty}]]}} '
        '{{damage=[[0 + @{spell_damage_mdr}]]}} {{damage2=[[0 + @{spell_damage2_mdr}]]}} '
        '{{damage2label=^{spell_damage2-u}}}"></button>',
        label="manual strain button")

# attack card guard
h = sub(h,
        '\t\t{{#^rollTotal() damage2 0}}\n\t\t{{#rollGreater() roll1 extreme}}\n',
        '\t\t{{#damage2}}\n\t\t{{#^rollTotal() damage2 0}}\n\t\t{{#rollGreater() roll1 extreme}}\n',
        label="attack card second-damage open")
h = sub(h,
        '\t\t{{/rollBetween() roll1 2 extreme}}\n\t\t{{/^rollTotal() damage2 0}}\n',
        '\t\t{{/rollBetween() roll1 2 extreme}}\n\t\t{{/^rollTotal() damage2 0}}\n\t\t{{/damage2}}\n',
        label="attack card second-damage close")

open(sys.argv[2], "wb").write(h.encode("utf-8"))
print("ok")
