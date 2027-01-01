#!/usr/bin/env python3
"""Negative tests for test_gear_use.js (Todo 69, the gear Use buttons): each one-edit mutant, to the sheet or translation.json, must be caught by the
check named beside it.
Usage (repository root): python3 -I "Apply Scripts/mut_gear_use.py" """
import os, shutil, subprocess, sys, tempfile

H, J, C = "ghost_of_arcadia.html", "translation.json", "ghost_of_arcadia.css"
T = os.path.abspath("Check Scripts/test_gear_use.js")
MUTANTS = [
	# (name, file, old, new, check that must fail)
	("a Fumble range from the modified value", H, '\treturn (rating >= 50 ? roll === 100 : roll >= 96) ? "fumble" : "failure";', '\treturn (value >= 50 ? roll === 100 : roll >= 96) ? "fumble" : "failure";', "D3"),
	("the Scene limit is ignored", H, 'const over   = count + doses > STRAIN_DOSE_LIMIT || v.strain_dose_scene === "1";', 'const over   = count + doses > STRAIN_DOSE_LIMIT;', "S3"),
	("the dose limit is four", H, 'const STRAIN_DOSE_LIMIT = 3;', 'const STRAIN_DOSE_LIMIT = 4;', "S9"),
	("a Failure rounds up", H, 'gain = amount > 0 ? Math.max(1, Math.floor(amount / 2)) : 0;', 'gain = amount > 0 ? Math.max(1, Math.ceil(amount / 2)) : 0;', "S6"),
	("a Fumble still restores", H, 'if (level === "fumble")       { gain = 0; damage = amount;', 'if (level === "fumble")       { gain = amount; damage = 0;', "S7"),
	("CryoChill counts one dose", H, 'const doses   = manual ? Math.max(1, toNum(v[p + "strain_daily_mdr"]) || 1) : (entry.dose_count || 1);', 'const doses   = manual ? Math.max(1, toNum(v[p + "strain_daily_mdr"]) || 1) : 1;', "S10"),
	("Other counts a dose", H, '\t\tif (isOther) {\n\t\t\tconst note = (all ?', '\t\tif (false) {\n\t\t\tconst note = (all ?', "S12"),
	("Qty 0 is not refused", H, '\t\tif (toNum(v[p + "strain_qty"]) <= 0) {', '\t\tif (false) {', "S13"),
	("the pips fire their watcher", H, '\t\t\tconst updates = Object.assign({}, spend, strainDoseMeter(newCount), { strain_dose_scene: "1" });\n\t\t\tsetAttrs(updates, { silent: true }, () => {', '\t\t\tconst updates = Object.assign({}, spend, strainDoseMeter(newCount), { strain_dose_scene: "1" });\n\t\t\tsetAttrs(updates, {}, () => {', "S15"),
	("a StimPax heals past maximum", H, 'const gain   = repeat || full ? 0 : Math.max(0, Math.min(r.results.diceroll.result, hpMax - hp));', 'const gain   = repeat || full ? 0 : r.results.diceroll.result;', "M1"),
	("a repeat StimPax still heals", H, '\t\t\tconst repeat = v.stimpax_scene === "1";', '\t\t\tconst repeat = false;', "M4"),
	("a full track still heals", H, '\t\t\tconst full   = marked >= HEAL_SAT_KEYS.length;\n\t\t\t/* why no HP', '\t\t\tconst full   = false;\n\t\t\t/* why no HP', "M5"),
	("no Saturation box", H, '\t\t\t\tif (gain > 0) Object.assign(updates, healSatFill(v));\n', '', "M1"),
	("the Advanced StimPax restores Strain above 0", H, 'if (strain === 0) { strain = 1; notes.push(tr("gear_adv_strain_done-u")); }', 'if (true) { strain = 1; notes.push(tr("gear_adv_strain_done-u")); }', "M8"),
	("Stunned is not cleared", H, 'STATUS_SLOT_KEYS.forEach((k) => { if ((vals[k] || "").trim() === label) updates[k] = ""; });', 'STATUS_SLOT_KEYS.forEach((k) => { });', "M9"),
	("Field Treatment ignores the level", H, 'const bonus = { regular: 0, hard: 2, extreme: 4, critical: 6 }[level];', 'const bonus = { regular: 0, hard: 0, extreme: 0, critical: 0, failure: 0 }[level];', "M10"),
	("a Field Treatment Fumble costs nothing", H, 'setAttrs({ hp: String(Math.max(0, hp - 1)) });', 'setAttrs({});', "M14"),
	("a First Aid kit heals as Field Treatment", H, '\t\teffect_key:        "gear_quickpatch_effect-u",', '\t\tfield_treatment:   true,\n\t\teffect_key:        "gear_quickpatch_effect-u",', "M16"),
	("the last Use keeps the Qty", H, 'return used >= uses ? { [p + prefix + "_qty"]: String(Math.max(0, qty - 1)), [p + prefix + "_used_mdr"]: "0" } : { [p + prefix + "_used_mdr"]: String(used) };', 'return { [p + prefix + "_used_mdr"]: String(used) };', "M12"),
	("Clear Scene keeps the flags", H, '\t\tObject.assign(updates, { strain_dose_scene: "0", stimpax_scene: "0", field_treatment_scene: "0" });\n', '', "R1"),
	("a player's pip leaves the count", H, '\t\tsetAttrs({ strain_dose_count: String(count), strain_dose_over: "" }, { silent: true });', '', "R2"),
	("the Use button is positioned", C, '.ui-dialog .tab-content .charsheet .sheet-gear-use {\n\tdisplay: block;\n}', '.ui-dialog .tab-content .charsheet .sheet-gear-use {\n\tdisplay: block;\n\tposition: relative;\n}', "U4"),
	("the badge shows while empty", C, '.ui-dialog .tab-content .charsheet .sheet-strain-dose-over:empty {\n\tdisplay: none;\n}', '', "U8"),
	("the Strain card sends a note row it may leave empty", H, '{{gearhp=[[0]]}}${spent}${pre ? ` {{result=${pre}}}` : ""}`), (r) => {\n\t\t\tconst strain', '{{gearhp=[[0]]}}${spent} {{gearnote=[[0]]}}${pre ? ` {{result=${pre}}}` : ""}`), (r) => {\n\t\t\tconst strain', "G1"),
	("every StimPax sends the benefit row", H, 'const benefitRow = advanced && !repeat ? " {{gearnote=[[0]]}}" : "";', 'const benefitRow = " {{gearnote=[[0]]}}";', "G1"),
	("the roll uses the stored skill value", H, 'const val = Math.max(0, toNum(sv[skillAttr]) + (entry.skill_bonus_pct || 0));', 'const val = Math.max(0, toNum(v[p + "medtech_skill_val_mdr"]));', "M20"),
	("any pip event resets the count", H, 'if (!eventInfo || eventInfo.sourceType !== "player") return;', 'if (eventInfo && eventInfo.sourceType === "sheetworker") return;', "R4"),
	("the card leaves out the Uses row", H, '\t\tusesRow = ` {{gearuses=', '\t\tusesRow = ` {{gearzzz=', "Q1"),
	("the Qty row never shows the fall", H, "const qtyText = after !== undefined && after !== String(qty) ? `${qty} → ${after}` : String(qty);", "const qtyText = String(qty);", "Q2"),
	("a reusable kit says its Qty", H, '\tif (uses === null || uses === undefined) return "";\n\tconst qty', '\tif (false) return "";\n\tconst qty', "Q4"),
	("the Strain card says nothing spent", H, '{{gearhp=[[0]]}}${spent}${pre ?', '{{gearhp=[[0]]}}${pre ?', "Q6"),
	("the skill card has no Qty row", H, '\t\t{{/bonusbtn}}\n\t\t<!-- Gear Use (Todo 69, 2026-12-31): what the Use spent, Uses on a kit with several and Qty, sent only when something is spent -->\n\t\t{{#gearuses}}\n\t\t\t<tr>\n\t\t\t\t<td class="template_label" data-i18n="gear_card_uses-u">Uses:</td>\n\t\t\t\t<td class="template_value">{{gearuses}}</td>\n\t\t\t</tr>\n\t\t{{/gearuses}}\n\t\t{{#gearqty}}\n\t\t\t<tr>\n\t\t\t\t<td class="template_label" data-i18n="gear_card_qty-u">Qty:</td>\n\t\t\t\t<td class="template_value">{{gearqty}}</td>\n\t\t\t</tr>\n\t\t{{/gearqty}}\n', '\t\t{{/bonusbtn}}\n', "Q8"),
	("the BioKnit patch loses its marker", H, '\t\tmajor_wound_bonus: true,\n', '', "B0"),
	("a single wound still asks", H, 'const query = open.length > 1 ?', 'const query = open.length > 0 ?', "B1"),
	("a marked wound is offered again", H, '.filter((id) => w[`repeating_majorwounds_${id}_mw_bioknit`] !== "1")', '.filter((id) => true)', "B2"),
	("the query's labels keep their commas", H, '.replace(/[|,{}]/g, " ")', '.replace(/[|{}]/g, " ")', "B3"),
	("the first wound is always marked", H, 'const pick = open[at];', 'const pick = open[0];', "B4"),
	("no wound still spends", H, "startRoll(gearUseCard(name, `{{norolled=1}} {{result=${tr(why)}}}`), (r) => finishRoll(r.rollId));", "startRoll(gearUseCard(name, `{{norolled=1}} {{result=${tr(why)}}}`), (r) => { finishRoll(r.rollId); setAttrs(spend); });", "B6"),
	("Other marks a wound", H, 'if (entry.major_wound_bonus && !isOther) {', 'if (entry.major_wound_bonus) {', "B7"),
	("the Recovery text has no bonus die", H, '(bioknit === "1" ? tr("mw_bioknit_prefix-u") + " " : "") + tr(sev.recovery)', 'tr(sev.recovery)', "B8"),
	("the B box is not in the row", H, '\t\t\t\t\t\t\t<div class="flex-cell mw-bioknit"><input type="checkbox" name="attr_mw_bioknit" value="1"/></div>\n', '', "B9"),
	("the recalc does not read the box", H, '[ "mw_roll", "mw_location", "mw_bioknit", "mw_type", "mw_protected", "mw_protected_set" ].map(', '[ "mw_roll", "mw_location", "mw_type", "mw_protected", "mw_protected_set" ].map(', "B11"),
	("the B header's bubble opens rightward", C, '.ui-dialog .tab-content .charsheet .sheet-mw-header .mw-bioknit .sheet-tooltip-bubble,\n', '', "B12"),
]
bad = 0
for name, f, old, new, want in MUTANTS:
	d = tempfile.mkdtemp()
	for x in (H, J, C): shutil.copy(x, d)
	p = os.path.join(d, f)
	s = open(p, encoding="utf-8", newline="").read().replace("\r\n", "\n")
	# Clear Scene and Clear Session share the flag reset: that mutant edits the first, Clear Scene's
	if s.count(old) < 1 or (s.count(old) > 1 and want not in ("R1",)):
		print("MUTANT DID NOT APPLY:", name, s.count(old)); bad += 1; shutil.rmtree(d); continue
	open(p, "w", encoding="utf-8", newline="").write(s.replace(old, new, 1))
	r = subprocess.run(["node", T, os.path.join(d, H)], capture_output=True, text=True)
	caught = r.returncode != 0 and want in r.stdout
	print("caught " if caught else "MISSED ", name, ("— " + want) if caught else ("— wanted " + want + "; got: " + r.stdout.strip()[:200]))
	bad += 0 if caught else 1
	shutil.rmtree(d)
print("%d mutants, %d not caught" % (len(MUTANTS), bad))
sys.exit(1 if bad else 0)
