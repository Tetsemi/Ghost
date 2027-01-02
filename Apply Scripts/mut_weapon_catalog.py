#!/usr/bin/env python3
"""Negative tests for test_weapon_catalog.js (Todo 56: the Volume II weapon catalog, prices, heavy weapons and their card rows): each one-edit
mutant must be caught by the check named beside it.
Usage (repository root): python3 -I "Apply Scripts/mut_weapon_catalog.py" """
import os, shutil, subprocess, sys, tempfile

H, J = "ghost_of_arcadia.html", "translation.json"
T = os.path.abspath("Check Scripts/test_weapon_catalog.js")
MUTANTS = [
	# (name, file, old, new, check that must fail)
	("a rarity the book does not print", H, 'rarity: "permit",\n\t\trevisions: [ { date: "2027-01-02", from: { rarity: "restricted" } } ],\n\t\tsource: { doc: "field_reference-u", version: "3.261221", date: "2026-12-21", section: "melee-u" },\n\t},\n\tarc_katana', 'rarity: "restricted",\n\t\trevisions: [ { date: "2027-01-02", from: { rarity: "restricted" } } ],\n\t\tsource: { doc: "field_reference-u", version: "3.261221", date: "2026-12-21", section: "melee-u" },\n\t},\n\tarc_katana', "A1 arc_blade"),
	("the Whisper keeps its old price", H, '\n\t\tcost: 1400,', '\n\t\tcost: 1800,', "A1 vexmod_whisper_mk2"),
	("the Veilcore needs a P-CELL", H, 'cap: { rating: "tracked_3", pcell: false }', 'cap: { rating: "tracked_3", pcell: true }', "H1 veilcore"),
	("the Riftpiercer has a Malfunction Range", H, 'mr: null,', 'mr: [0, 0],', "H1 riftpiercer"),
	("no Malfunction Range prints 00", H, 'if (mr === null) return "\\u2014";', '', "H1 riftpiercer"),
	("the star is not legacy", H, '\n\t\tlegacy: true,\n\t\tsource: { doc: "gear_loadout-u", version: "2.260327", date: "2026-03-27", section: "melee-u" }', '\n\t\tsource: { doc: "gear_loadout-u", version: "2.260327", date: "2026-03-27", section: "melee-u" }', "S2"),
	("a pick shows no price", H, '\t\t\t\t[p + "weapon_price_mdr"]:                weaponPriceText(entry),\n', '', "P1"),
	("clearing leaves the price", H, '\tprice:                  { def: " ",        both: true  },\n', '', "P2"),
	("weapon1 gets no price on open", H, '\t\t\t\t\tweapon1_mdr_price:             weaponPriceText(entry),\n', '', "P3"),
	("a free weapon costs 0", H, '(entry.cost ? `${gearPriceText(entry)} Cr` : "\\u2014")', '`${gearPriceText(entry)} Cr`', "P4"),
	("the critical against objects is not the maximum", H, '${m[1] * m[2] + Number(m[3] || 0)}', '${m[1]}', "C3"),
	("a note is never sent", H, 'if (entry.card_note_key) parts.push(', 'if (false) parts.push(', "C2"),
	("a card loses the Note row", H, '<td class="template_label" data-i18n="weapon_card_note-u">Note:</td>', '<td class="template_label">Note:</td>', "C6"),
	("a range change misses the maximum", H, 'range: entry.range.join("/"), max_range: entry.range[entry.range.length - 1] }', 'range: entry.range.join("/") }', "O4"),
	("a rarity change never reaches the row", H, '\trarity: (entry) => ({ rarity: tr(rarityAbbrevKey[entry.rarity] || "") }),\n', '', "O5"),
	("the P-CELL stays", H, 'cap_pcell: entry.cap.pcell ? "1" : "0" }),\t/*', '}),\t/*', "O1"),
	("the Flashbang is logged on every open", H, '\t\t[p + "grenade_rev_mdr"]:                gearRevisionLatest(entry),\n', '', "O6"),
	("a machine gun offers SS", H, 'allowed.length ? allowed : (usable.includes("ss") ? ["ss"] : usable.slice(0, 1))', 'allowed.length ? allowed : ["ss"]', "M1"),
	("a pistol short of rounds keeps BF", H, 'allowed.length ? allowed : (usable.includes("ss") ? ["ss"] : usable.slice(0, 1))', 'allowed.length ? allowed : usable.slice(-1)', "M4"),
]
bad = 0
for name, f, old, new, want in MUTANTS:
	d = tempfile.mkdtemp()
	for x in (H, J): shutil.copy(x, d)
	p = os.path.join(d, f)
	s = open(p, encoding="utf-8", newline="").read().replace("\r\n", "\n")
	if s.count(old) < 1 or (s.count(old) > 1 and "weapon_card_note" not in old):
		print("MUTANT DID NOT APPLY:", name, s.count(old)); bad += 1; shutil.rmtree(d); continue
	open(p, "w", encoding="utf-8", newline="").write(s.replace(old, new, 1))
	r = subprocess.run(["node", T, os.path.join(d, H)], capture_output=True, text=True)
	caught = r.returncode != 0 and ("   " + want) in r.stdout
	print("caught " if caught else "MISSED ", name, ("— " + want) if caught else ("— wanted " + want + "; got: " + r.stdout.strip()[:300]))
	bad += 0 if caught else 1
	shutil.rmtree(d)
print("%d mutants, %d not caught" % (len(MUTANTS), bad))
sys.exit(1 if bad else 0)
