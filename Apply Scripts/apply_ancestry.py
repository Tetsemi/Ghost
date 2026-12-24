#!/usr/bin/env python3
"""Migrate one ancestry to Ancestry 3.0 from Source/GoA_Ancestries.json.

Usage (from the repository root): python3 -I "Apply Scripts/apply_ancestry.py" <ancestry> [root]

Writes all four layers: the ancestryDataMap entry (traits, talents, retired_talents), the talent and tracker markup,
translation.json, and the tracker reveal selectors in the CSS. The chapter gives no skill list, Strain figure or
tracker for a talent, so those are listed per ancestry in CONFIG below. The script is pinned to the DataMap entry it
was written against and aborts, writing nothing, if that entry has changed.

APPLIED 2026-12-15 for all eight ancestries (one "Migrate <Ancestry> to the 3.0 ancestry talents" commit each). Each pin describes
the entry before its commit, so on today's sheet the script stops with "already migrated". To check the script, run it on the files of
the commit before that ancestry's migration; it then reproduces the generated layers (Veyra: the stylesheet byte for byte, the DataMap and
markup apart from the worker and translation lines the same commit added by hand for the Scene cap).
"""
import hashlib, json, os, re, sys

SKILL_PICK_EXCLUDE = ["combat", "magic"]
# A picker option whose ordinary label would be ambiguous outside its own skill row
SKILL_PICK_LABELS = {"language_own": "skill_pick_language_native-u"}
TYPES = {"Action": "action", "Maneuver": "maneuver", "Free Action": "free_action", "Passive": "passive",
         "Downtime": "downtime_activity", "Reaction": "reaction"}
DRAEVI_MARKS = ["anthropology", "bureaucracy", "history", "investigation"]
DRAEVI_SURVIVAL = ["survival_urban", "survival_veil_touched", "survival_wilderness"]
CONFIG = {
	"alteri": {
		"pin": "8ccef54ab385098b",
		"section": 1,
		"talents": {
			"attentive_senses":     ("",    "scene",   ["insight", "perception"], None, False),
			"deliberate_motion":    ("",    "scene",   ["coordination", "stealth"], None, False),
			"living_memory":        ("",    "session", [], None, False),
			"second_skin":          ("",    "",        [], None, False),
			"versatile_expression": ("",    "",        ["charm", "deception", "intimidate"], ["etiquette", "perform"], False),
			"measured_breath":      ("",    "scene",   [], None, False),
			"practiced_cooperation": ("",   "scene",   [], None, False),
			"seamless_transition":  ("",    "",        [], None, False),
			"second_look":          ("2",   "scene",   ["insight", "perception"], None, False),
			"shared_understanding": ("",    "",        [], None, False),
			"familiar_refrain":     ("2",   "scene",   [], None, False),
			"fluid_identity":       ("",    "",        [], None, False),
			"read_ahead":           ("2",   "scene",   ["dodge", "insight"], None, True),
			"self_possession":      ("2",   "scene",   [], None, False),
			"versatile_presence":   ("2",   "scene",   ["charm", "deception", "intimidate"], ["etiquette", "perform"], False),
			"command_of_self":      ("1d6", "session", [], None, False),
			"many_lives_one_self":  ("",    "",        ["perform_impersonation"], None, False),
			"nothing_overlooked":   ("1d6", "session", ["insight", "perception"], None, False),
			"shared_resolve":       ("1d6", "session", [], None, False),
			"unshaken_presence":    ("1d6", "session", ["charm", "deception", "intimidate"], ["etiquette", "perform"], False),
		},
		"traits": {
			"adaptive_rapport": ("scene", ["charm"], ["etiquette", "perform"]),
			"fixed_tell":       ("",      [], None),
			"living_tradition": ("scene", [], None),
			"shifting_form":    ("",      [], None),
		},
		# Tracker counters that belong to a trait with more than one Strain cost: key: (trait, strain, label)
		"trackers": {
			"minor_shift":           ("shifting_form", "1", "Shifting Form: Minor Shift"),
			"unprepared_appearance": ("shifting_form", "2", "Shifting Form: Unprepared Appearance"),
		},
		# talent: number of Skills the player picks on acquiring it
		"skill_picks": {"living_memory": 2},
	},
	"draevi": {
		"pin": "e53456243e3089ce",
		"section": 2,
		"talents": {
			"deep_reserves":           ("",    "session", [], None, False),
			"many_hands":              ("",    "scene",   [], None, False),
			"marks_of_the_road":       ("",    "scene",   DRAEVI_MARKS, None, False),
			"read_the_ground":         ("",    "scene",   ["navigate"] + DRAEVI_SURVIVAL, None, False),
			"weathered_constitution":  ("",    "scene",   [], None, False),
			"body_like_the_road":      ("",    "scene",   [], None, False),
			"eyes_of_the_pathkeeper":  ("",    "scene",   ["listen", "perception"], None, False),
			"in_step":                 ("",    "scene",   [], None, False),
			"lessons_carved_in_flesh": ("2",   "scene",   DRAEVI_MARKS, None, False),
			"measured_pace":           ("",    "scene",   [], None, False),
			"a_place_at_the_fire":     ("",    "session", [], None, False),
			"hardened_by_experience":  ("2",   "session", [], None, False),
			"knowledge_made_practice": ("2",   "scene",   DRAEVI_MARKS, None, False),
			"second_wind":             ("",    "session", [], None, False),
			"warning_in_time":         ("2",   "scene",   [], None, False),
			"keeper_of_the_last_fire": ("",    "",        [], None, False),
			"still_standing":          ("1d6", "session", [], None, False),
			"the_record_endures":      ("1d6", "session", DRAEVI_MARKS, None, False),
			"the_road_goes_on":        ("",    "",        [], None, False),
			"unbroken_path":           ("1d6", "session", ["athletics", "coordination", "dodge", "navigate"] + DRAEVI_SURVIVAL, None, False),
		},
		"traits": {
			"economical_motion":       ("scene",   [], None),
			"environmental_intuition": ("session", ["listen", "perception"], None),
			"horned_physiology":       ("",        [], None),
			"inured_to_hardship":      ("session", [], None),
		},
		# DataMap fields only some talents and traits carry; the worker reads them
		"fields": {
			"deep_reserves":     ["strain_discount: 2"],
			"second_wind":       ['strain_recovery: { dice: "1d6+2", upgraded_by: "the_road_goes_on", upgraded_dice: "2d6+3" }'],
			"economical_motion": ['strain: "2"', "min_strain: 3"],
		},
		# one Skill from Technical, Science or Knowledge, not one Marks of the Road already covers, and only a trained one
		"skill_picks": {"knowledge_made_practice": {"count": 1, "categories": ["knowledge", "science", "techcyber"],
		                                             "exclude_skills": DRAEVI_MARKS, "trained": True}},
		# attrs of the old Marks of the Road single-skill choice
		"dropped_attrs": ["attr_marks_of_the_road_choices", "attr_show_marks_of_the_road_bonus"],
	},
	"feran": {
		"pin": "f8d4eeadf8e4d431",
		"section": 3,
		"talents": {
			"sensory_discrimination":  ("",    "scene",   ["listen", "perception", "track"], None, True),
			"clean_footing":           ("",    "scene",   ["athletics", "coordination"], None, False),
			"lightning_reflexes":      ("2",   "scene",   ["coordination", "dodge"], None, False),
			"watchful_companion":      ("",    "scene",   [], None, False),
			"own_counsel":             ("",    "scene",   ["insight", "investigation"], None, False),
			"scent_memory":            ("",    "scene",   ["perception", "track"], None, False),
			"controlled_descent":      ("2",   "scene",   [], None, False),
			"reflexive_recovery":      ("",    "scene",   [], None, False),
			"in_your_footsteps":       ("",    "scene",   [], None, False),
			"self_directed_practice":  ("",    "",        [], None, False),
			"beyond_sight":            ("",    "scene",   ["coordination", "listen", "navigate"], None, False),
			"fluid_movement":          ("",    "scene",   [], None, False),
			"evasive_instinct":        ("2",   "scene",   ["dodge"], None, False),
			"never_leave_them_behind": ("2",   "scene",   [], None, False),
			"break_free":              ("2",   "scene",   ["coordination"], None, False),
			"world_of_echoes":         ("1d6", "session", ["listen", "perception", "track"], None, False),
			"unbroken_grace":          ("1d6", "session", ["athletics", "coordination"], None, False),
			"untouchable":             ("1d6", "session", ["dodge"], None, False),
			"ive_got_you":             ("1d6", "session", [], None, False),
			"my_life_my_choice":       ("1d6", "session", ["coordination"], None, False),
		},
		"traits": {
			"feline_physiology": ("",        [], None),
			"keen_senses":       ("scene",   ["listen", "perception"], None),
			"reactive_instinct": ("session", ["dodge"], None),
			"spatial_grace":     ("session", ["coordination"], None),
		},
		"fields": {
			# one use, 1 normally and 4 while World of Echoes is in force (ruled 2026-12-14)
			"sensory_discrimination": ["usage_max: 1"],
			"world_of_echoes":        ['raises_usage_max: { talent: "sensory_discrimination", max: 4 }'],
			# two boxes, one use: the free stand and the 2 Strain stay-standing; neither while Exhausted (ruled 2026-12-14)
			"reflexive_recovery":     ["min_strain: 1", 'extra_use: { key: "stay_standing", strain: "2", shared: true }'],
		},
		"extra_uses": {"reflexive_recovery": "Reflexive Recovery (Stay Standing)"},
		# boxes of 2.0 traits that are gone or changed cadence, cleared from the character
		"retired_trackers": ["used_scene_feran_spatial_grace", "used_session_feran_pack_intuition", "used_session_feran_reactive_momentum"],
	},
	"khadra": {
		"pin": "942359e750a43e5a",
		"section": 5,
		"talents": {
			"weight_of_stone": ("", "", [], None, False),
			"steady_resolve": ("", "scene", [], None, False),
			"sheltering_presence": ("", "scene", [], None, False),
			"structural_eye": ("", "scene", ["investigation", "perception"], None, False),
			"speak_plainly": ("", "scene", ["insight", "law", "persuade"], ["etiquette"], False),
			"hold_fast": ("2", "scene", [], None, False),
			"beyond_the_pain": ("1", "scene", [], None, False),
			"interpose": ("2", "scene", [], None, True),
			"salvage_the_pieces": ("", "", [], None, False),
			"terms_of_understanding": ("2", "scene", ["persuade"], ["etiquette"], False),
			"resilient_structure": ("2", "scene", [], None, False),
			"temper_of_the_soul": ("2", "scene", [], None, False),
			"carry_the_fallen": ("2", "scene", ["athletics"], None, False),
			"back_in_service": ("", "scene", [], None, False),
			"i_will_answer_for_them": ("1", "scene", ["persuade"], ["etiquette"], False),
			"the_mountain_stands": ("1d6", "session", [], None, False),
			"endure_the_long_night": ("1d6", "session", [], None, False),
			"the_line_is_here": ("1d6", "session", [], None, False),
			"nothing_beyond_saving": ("1d6", "session", [], None, False),
			"the_weight_of_my_words": ("1d6", "session", ["persuade"], ["etiquette"], False),
		},
		"traits": {
			"dense_physiology": ("",                   [], None),
			"the_work_remains": (["scene", "session"], [], None),
			"unyielding_frame": ("scene",              ["athletics"], None),
			"weather_the_storm": (["scene", "session"], [], None),
		},
		# trait: the talent that moves its Tracker row from Session to Scene
		"upgrades": {"the_work_remains": "back_in_service", "weather_the_storm": "temper_of_the_soul"},
		# talent: (suffix, label) for a Tracker row named after the ability it uses
		"tracker_labels": {"temper_of_the_soul": ("end_condition", "Temper of the Soul (End Condition)")},
		"fields": {
			# a Tier 4 upgrade spends the base ability's use, and is refused when that is already spent (ruled 2026-12-14)
			"the_mountain_stands":    ['spends_use: "resilient_structure"'],
			"endure_the_long_night":  ['spends_use: "beyond_the_pain"'],
			"the_line_is_here":       ['spends_use: "interpose"', 'raises_usage_max: { talent: "interpose", max: 3 }'],
			"nothing_beyond_saving":  ['spends_use: "the_work_remains"'],
			"the_weight_of_my_words": ['spends_use: "terms_of_understanding"'],
			"interpose":              ["usage_max: 1"],
			# End Condition and Weather the Storm share the one Scene use (ruled 2026-12-14)
			"temper_of_the_soul":     ['shares_use: "weather_the_storm"', 'tracker_name_key: "talent_khadra_temper_of_the_soul_end_condition-u"'],
			"the_work_remains":       ['scene_when: { talent: "back_in_service" }'],
			"weather_the_storm":      ['scene_when: { talent: "temper_of_the_soul", strain_after_first: "2" }'],
		},
		# boxes of 2.0 traits that are gone or changed cadence, cleared from the character
		"retired_trackers": ["used_scene_khadra_stone_set_discipline", "used_session_khadra_oathbound_bearing", "used_session_khadra_unyielding_frame"],
	},
	"human": {
		"pin": "237bef9845a860b4",
		"section": 4,
		"talents": {
			"bad_idea_lets_go":        ("",    "scene",   [], None, False),
			"know_the_system":         ("",    "scene",   ["bureaucracy", "law", "streetwise"], ["etiquette"], False),
			"practical_ingenuity":     ("",    "scene",   [], None, False),
			"quick_on_the_uptake":     ("2",   "scene",   [], None, False),
			"quick_study":             ("",    "",        [], None, False),
			"hold_my_beer":            ("2",   "scene",   [], None, False),
			"ill_handle_it":           ("2",   "scene",   [], None, False),
			"its_who_you_know":        ("",    "",        [], None, False),
			"make_every_second_count": ("2",   "scene",   [], None, False),
			"no_time_to_waste":        ("2",   "scene",   [], None, False),
			"better_terms":            ("",    "",        [], None, False),
			# 2 of its own and the 2 a Push costs (ruled 2026-12-14)
			"ive_run_worse_odds":      ("4",   "session", [], None, False),
			"make_it_work":            ("2",   "session", [], None, False),
			"seize_the_opening":       ("2",   "session", [], None, False),
			"transferable_experience": ("2",   "scene",   [], None, False),
			"breakthrough":            ("1d6", "session", [], None, False),
			"in_the_nick_of_time":     ("1d6", "session", [], None, False),
			"never_tell_me_the_odds":  ("1d6", "session", [], None, False),
			"opportunity_knocks":      ("",    "",        [], None, False),
			"renaissance_mind":        ("1d6", "session", [], None, False),
		},
		"traits": {
			"broad_aptitude":    ("",        [], None),
			"fail_forward":      ("session", [], None),
			"stubborn_vitality": ("session", [], None),
			"the_first_word":    ("session", [], None),
		},
		"fields": {
			"fail_forward":            ['strain: "1d4"'],
			"stubborn_vitality":       ['strain: "2"'],
			# rolled first: it takes nothing unless at least 1 Strain is left, so below 2 it cannot succeed at all
			"in_the_nick_of_time":     ["min_strain: 2", "keep_strain: 1"],
			"make_every_second_count": ["min_strain: 3"],
			"hold_my_beer":            ['extra_use: { key: "failure", strain: "1d6" }'],
		},
		# talent: label of its second Tracker box
		"extra_uses": {"hold_my_beer": "Hold My Beer (Failure)"},
		"skill_picks": {"broad_aptitude": {"count": 1, "grant": True},
		                "practical_ingenuity": {"count": 3, "trained": True},
		                "quick_study": {"count": 2, "grant": True}},
	},
	"kitsu": {
		"pin": "897e23f53eda8d7e",
		"section": 6,
		"talents": {
			"soundweaver": ("", "scene", ["deception"], ["perform"], False),
			"cultivated_bonds": ("", "", [], None, False),
			"selective_disclosure": ("", "scene", ["deception", "disguise", "sleight_of_hand"], None, False),
			"read_the_pattern": ("", "scene", ["insight", "investigation", "perception"], None, False),
			"hands_of_experience": ("", "scene", [], None, False),
			"layered_address": ("", "scene", ["listen"], ["perform"], False),
			"a_favor_remembered": ("", "scene", [], None, False),
			"look_elsewhere": ("2", "scene", ["deception", "sleight_of_hand", "stealth"], ["perform"], False),
			"choose_your_moment": ("", "scene", [], None, False),
			"make_do_make_well": ("2", "scene", [], None, False),
			"borrowed_voice": ("2", "scene", ["deception"], ["perform"], False),
			"an_introduction": ("", "", [], None, False),
			"maintain_the_veneer": ("2", "scene", ["deception", "disguise", "sleight_of_hand"], None, False),
			"a_plan_in_reserve": ("", "", [], None, False),
			"the_artisans_touch": ("2", "scene", [], None, False),
			"the_living_chorus": ("1d6", "session", ["charm", "deception", "persuade"], ["perform"], False),
			"the_ties_that_bind": ("1d6", "session", [], None, False),
			"nothing_out_of_place": ("1d6", "session", ["deception", "disguise", "sleight_of_hand"], None, False),
			"three_moves_ahead": ("1d6", "session", [], None, False),
			"master_of_the_living_craft": ("1d6", "session", [], None, False),
		},
		"traits": {
			"a_different_approach": ("session", [], None),
			"between_the_words":    ("session", ["insight"], ["etiquette"]),
			"harmonic_undertone":   ("",        [], None),
			"harmonic_voice":       ("scene",   ["charm", "persuade"], ["perform"]),
		},
		# A Different Approach is a counter of one, raised to two while A Plan in Reserve is owned (ruled 2026-12-15)
		"counter_traits": ["a_different_approach"],
		"fields": {
			"a_different_approach":       ['usage_tracker: "counter"', 'usage_max: 1', 'strain: "2"'],
			"a_plan_in_reserve":          ['raises_usage_max: { talent: "a_different_approach", max: 2, owned: true }'],
			# ticking it in the Tracker readies ONE free Make Do, Make Well, which does not spend that talent's use (ruled 2026-12-15)
			"master_of_the_living_craft": ['arms_free_use: "make_do_make_well"'],
		},
		# two trained Technical (not Slicing), Tradecraft or Performance Skills
		"skill_picks": {"hands_of_experience": {"count": 2, "categories": ["knowledge", "perform", "techcyber"],
		                                         "exclude_skills": ["slicing", "arcana", "architecture", "forbidden_lore", "history", "investigation", "law", "medicine", "natural_world", "occult_lore", "spirit_lore", "veil_lore"], "trained": True}},
		"retired_trackers": ["used_session_kitsu_cyber_spirit_awareness", "used_session_kitsu_foxfire_reflex", "used_session_kitsu_sacred_misdirection"],
	},
	"veyra": {
		"pin": "9eb547052b89b9ac",
		"section": 8,
		"talents": {
			"echo_signature": ("", "scene", ["listen"], None, False),
			"through_the_gaps": ("", "scene", ["athletics", "coordination"], None, False),
			"trace_the_connections": ("", "scene", ["bureaucracy", "investigation"], None, False),
			"second_purpose": ("", "scene", [], None, False),
			"shared_vocabulary": ("", "scene", [], None, False),
			"resonant_survey": ("1", "scene", ["perception"], None, False),
			"a_third_anchor": ("2", "scene", ["coordination"], None, False),
			"cross_disciplinary_thinking": ("2", "scene", [], None, False),
			"borrowed_function": ("", "scene", [], None, False),
			"distributed_expertise": ("1", "scene", [], None, False),
			"acoustic_horizon": ("", "scene", ["listen", "perception"], None, False),
			"between_the_footsteps": ("2", "scene", ["stealth"], None, False),
			"critical_dependency": ("2", "scene", [], None, False),
			"function_before_form": ("2", "scene", [], None, False),
			"the_missing_perspective": ("2", "scene", [], None, False),
			"the_shape_of_silence": ("1d6", "session", ["listen", "perception"], None, False),
			"neither_door_nor_road": ("1d6", "session", ["athletics", "coordination", "stealth"], None, False),
			"nothing_works_alone": ("1d6", "session", [], None, False),
			"purpose_rewritten": ("1d6", "session", [], None, False),
			"many_voices_one_purpose": ("1d6", "session", [], None, False),
		},
		"traits": {
			"an_overlooked_possibility": ("session", [], None),
			"light_sensitivity":         ("",        ["perception"], None),
			"prehensile_tail":           ("scene",   ["athletics", "coordination"], None),
			"ultrasonic_awareness":      ("",        [], None),
		},
		# An Overlooked Possibility is a counter of one, raised to two while Function Before Form is owned, and it can be
		# used once per Scene (ruled 2026-12-15)
		"counter_traits": ["an_overlooked_possibility"],
		"fields": {
			"an_overlooked_possibility": ['usage_tracker: "counter"', "usage_max: 1", "scene_cap: 1"],
			"function_before_form":      ['raises_usage_max: { talent: "an_overlooked_possibility", max: 2, owned: true }'],
			# a Tier 4 talent is the stronger form of its base ability: it spends that use and pays its own dice (ruled 2026-12-15)
			"the_shape_of_silence":      ['spends_use: "resonant_survey"'],
			"neither_door_nor_road":     ['spends_use: "between_the_footsteps"'],
			"nothing_works_alone":       ['spends_use: "critical_dependency"'],
			# Purpose Rewritten expends one use of the counter: refused with none left or the Scene's use gone
			"purpose_rewritten":         ['spends_use: "an_overlooked_possibility"'],
			# Many Voices spends Distributed Expertise and readies one Missing Perspective that costs no Strain but spends its use
			"many_voices_one_purpose":   ['spends_use: "distributed_expertise"', 'arms_free_use: "the_missing_perspective"', "free_use_spends: true"],
		},
		"retired_trackers": ["used_scene_veyra_mechanical_intuition"],
	},
	"lyranni": {
		"pin": "740b6f8b9c54db76",
		"section": 7,
		# key: (strain, usage_limit, affected_skill, affected_skill_group, counter)
		"talents": {
			"veilsight":              ("2",   "scene",   ["perception"], None, True),
			"centered_mind":          ("",    "session", [], None, False),
			"scholarly_foundations":  ("",    "scene",   [], ["knowledge", "science"], False),
			"measured_words":         ("",    "scene",   ["insight", "persuade"], ["etiquette"], False),
			"deliberate_preparation": ("",    "scene",   [], None, False),
			"echoes_in_the_veil":     ("",    "scene",   ["arcana", "spirit_lore", "veil_lore"], None, False),
			"clarity_amid_chaos":     ("2",   "scene",   [], None, False),
			"rigorous_study":         ("",    "",        [], None, False),
			"subtle_leverage":        ("2",   "session", ["insight", "persuade"], ["etiquette"], False),
			"refined_technique":      ("2",   "session", [], None, False),
			"true_veilsight":         ("",    "",        ["perception"], None, False),
			"unbroken_resolve":       ("2",   "scene",   [], None, False),
			"peer_review":            ("2",   "scene",   [], None, False),
			"considered_reply":       ("2",   "session", ["insight", "persuade"], ["etiquette"], False),
			"instinctive_precision":  ("",    "",        [], None, False),
			"beyond_the_veil":        ("",    "session", ["arcana", "perception", "spirit_lore", "veil_lore"], None, False),
			"eye_of_the_storm":       ("1d6", "session", [], None, False),
			"masterclass":            ("",    "",        [], None, False),
			"the_decisive_word":      ("1d6", "session", ["insight", "persuade"], ["etiquette"], False),
			"mastery_of_the_moment":  ("1d6", "session", [], None, False),
		},
		# key: (usage_limit, affected_skill, affected_skill_group)
		"traits": {
			"calculated_composure": ("session", ["charm", "deception", "insight", "persuade"], ["etiquette", "perform"]),
			"legacy_logic":         ("session", [], ["knowledge", "science"]),
			"veil_intuition":       ("session", [], None),
			"veil_sensitivity":     ("",        [], None),
		},
	},
}
NEW_I18N = {
	"tracker_use_spent-u": "use already spent","changelog_detail_net_ancestry_xp-u": "Ancestry talent XP", "changelog_detail_skill_pick-u": "Skill pick", "skill_pick_untrained-u": "is not trained, so it cannot be picked. Tick its T box first.",
            "perk_roll_needs_strain-u": "Strain needed", "strain_discount_note-u": "Cost reduced by 2 (minimum 1)", "strain_recovered-u": "Strain recovered",
            "science-u": "Science",
            "skill_pick_category-u": "Skill Category", "skill_pick_trained-u": "is already trained, so it cannot be picked.", "skill_pick_language_native-u": "Language (Native)", "skill_pick_skill-u": "Skill"}

def die(msg):
	sys.exit("ABORT: " + msg)

def rd(p):
	with open(p, encoding="utf-8", newline="") as f:
		return f.read()

def q(s):
	return json.dumps(s, ensure_ascii=False)

def block_end(text, start, open_ch="{", close_ch="}"):
	depth = 0
	i = text.index(open_ch, start)
	in_str = None
	while i < len(text):
		c = text[i]
		if in_str:
			if c == "\\":
				i += 1
			elif c == in_str:
				in_str = None
		elif c in "\"'`":
			in_str = c
		elif c == open_ch:
			depth += 1
		elif c == close_ch:
			depth -= 1
			if not depth:
				return i + 1
		i += 1
	die("unbalanced block")

def entry_span(html, race):
	m = re.search(r"^const ancestryDataMap = \{", html, re.M)
	s = re.compile(r"^\t%s: \{\n" % race, re.M).search(html, m.end())
	if not s:
		die("no DataMap entry for " + race)
	return s.start(), block_end(html, s.start())

def old_entries(body, name):
	"""key -> body for each two-tab entry of a talents:/traits: block."""
	m = re.search(r"^\t\t%s: \{\n" % name, body, re.M)
	if not m:
		return {}
	inner = body[m.end():block_end(body, m.start()) - 1]
	out = {}
	for e in re.finditer(r"^\t\t\t([a-z0-9_]+): \{", inner, re.M):
		out[e.group(1)] = inner[e.start():block_end(inner, e.start())]
	return out

def field(body, name):
	m = re.search(r'\b%s:\s*("([^"]*)"|[0-9]+|\[[^\]]*\])' % name, body)
	if not m:
		return None
	return m.group(2) if m.group(2) is not None else m.group(1)

def jslist(v):
	return "[ " + ", ".join(q(x) for x in v) + " ]" if v else "[]"

def economy(t):
	"""A combined type ("Reaction / Free Action") is stored as a list so every consumer can show each part."""
	parts = [TYPES[x.strip()] for x in t.split("/")]
	return jslist(parts) if len(parts) > 1 else q(parts[0])

def skill_categories(html, tr):
	"""category -> [(skill key, label key, English label)] for every skill a pick may choose."""
	names = json.loads(tr)
	m = re.search(r"^const skillDataMap = \{", html, re.M)
	body = html[m.start():block_end(html, m.start())]
	out = {}
	for e in re.finditer(r"^\t([a-z0-9_]+):\s*\{", body, re.M):
		entry = body[e.start():block_end(body, e.start())]
		label = field(entry, "label")
		g = re.search(r'\bgroup:\s*(\[[^\]]*\]|"[^"]*")', entry)
		if not g:
			continue
		groups = re.findall(r'"([a-z_]+)"', g.group(1))
		if set(groups) & set(SKILL_PICK_EXCLUDE):
			continue
		cat = "etiquette" if "etiquette" in groups else ("knowledge" if groups[0] == "lore" else groups[0])
		key = e.group(1)
		lk = SKILL_PICK_LABELS.get(key, label)
		out.setdefault(cat, []).append((key, lk, names.get(lk) or NEW_I18N.get(lk) or die("no label for skill " + key)))
	return out

def pick_config(v):
	"""A skill pick is a count, or a dict when it narrows which skills may be chosen."""
	return v if isinstance(v, dict) else {"count": v}

def picker_markup(attr, pick, cats, indent):
	pick = pick_config(pick)
	count, skip = pick["count"], set(pick.get("exclude_skills", []))
	cats = {c: [x for x in v if x[0] not in skip] for c, v in cats.items() if c in pick.get("categories", cats)}
	order = sorted(cats)
	L = []
	a = lambda depth, s: L.append(indent + "\t" * depth + s)
	a(0, '<div class="sheet-skill-picker">')
	a(1, '<input type="hidden" name="%s_picks_lockflag" value="0" class="sheet-pick-lock"/>' % attr)
	for n in range(1, count + 1):
		a(1, '<div class="sheet-skill-pick">')
		a(2, '<input type="hidden" name="%s_pick%d_cat" class="sheet-pick-cat"/>' % (attr, n))
		a(2, '<select name="%s_pick%d_cat" class="sheet-pick-category">' % (attr, n))
		a(3, '<option value="" data-i18n="skill_pick_category-u">Skill Category</option>')
		for c in order:
			a(3, '<option value="%s" data-i18n="%s-u">%s</option>' % (c, c, c.title()))
		a(2, "</select>")
		for c in order:
			a(2, '<select name="%s_pick%d_%s" class="sheet-pick-skill sheet-pick-%s">' % (attr, n, c, c))
			a(3, '<option value="" data-i18n="skill_pick_skill-u">Skill</option>')
			for key, lk, text in sorted(cats[c], key=lambda s: s[2]):
				a(3, '<option value="%s" data-i18n="%s">%s</option>' % (key, lk, text))
			a(2, "</select>")
		a(1, "</div>")
	a(0, "</div>")
	return L

def picks_field(v):
	pick = pick_config(v)
	extra = "".join(", %s: %s" % (n, jslist(pick[n])) for n in ("categories", "exclude_skills") if pick.get(n))
	extra += "".join(", %s: true" % n for n in ("trained", "grant") if pick.get(n))
	return "skill_picks: { count: %d, exclude: %s%s }," % (pick["count"], jslist(SKILL_PICK_EXCLUDE), extra)

def datamap(race, src, cfg, head, retired, moved):
	L = [head.rstrip("\n")]
	L.append("\t\ttraits: {")
	traits = {t["key"]: t for t in src["features"] + [src["inherent_trait"]]}
	trackers = cfg.get("trackers", {})
	keys = sorted(set(traits) | set(trackers))
	for i, key in enumerate(keys):
		L.append("\t\t\t%s: {" % key)
		if key in trackers:
			parent, strain, _ = trackers[key]
			L.append('\t\t\t\tname_key: "racial_%s_%s-u",' % (race, key))
			L.append('\t\t\t\ttracker_only: true,')
			L.append('\t\t\t\ttracker_of: "%s",' % parent)
			L.append('\t\t\t\ttype: { economy: %s },' % economy(traits[parent]["type"]))
			L.append('\t\t\t\tstrain: "%s",' % strain)
			L.append('\t\t\t\tusage_limit: "scene",')
			L.append('\t\t\t\tusage_tracker: "counter"')
			L.append("\t\t\t}" + ("," if i < len(keys) - 1 else ""))
			continue
		limit, skills, groups = cfg["traits"][key]
		L.append('\t\t\t\tname_key: "racial_%s_%s-u",' % (race, key))
		L.append('\t\t\t\trule_text_key: "racial_%s_%s_rules-u",' % (race, key))
		L.append('\t\t\t\ttype: { economy: %s },' % economy(traits[key]["type"]))
		L += ["\t\t\t\t%s," % f for f in cfg.get("fields", {}).get(key, [])]
		if key in cfg.get("skill_picks", {}):
			L.append("\t\t\t\t" + picks_field(cfg["skill_picks"][key]))
		if skills:
			L.append("\t\t\t\taffected_skill: %s," % jslist(skills))
		if groups:
			L.append("\t\t\t\taffected_skill_group: %s," % jslist(groups))
		L.append('\t\t\t\tusage_limit: %s' % (jslist(limit) if isinstance(limit, list) else '"%s"' % limit))
		L.append("\t\t\t}" + ("," if i < len(keys) - 1 else ""))
	L.append("\t\t},")
	L.append("\t\ttalents: {")
	for t in sorted(src["talents"], key=lambda t: (t["tier"], t["key"])):
		key = t["key"]
		strain, limit, skills, groups, counter = cfg["talents"][key]
		L.append("\t\t\t%s: {" % key)
		L.append("\t\t\t\ttier: %d," % t["tier"])
		L.append("\t\t\t\tcost: %d," % t["xp"])
		L.append("\t\t\t\tcapstone: %s," % ("true" if t["capstone"] else "false"))
		L.append('\t\t\t\tname_key: "talent_%s_%s-u",' % (race, key))
		L.append('\t\t\t\trule_text_key: "talent_%s_%s_rules-u",' % (race, key))
		L.append('\t\t\t\ttype: { economy: %s },' % economy(t["type"]))
		L.append('\t\t\t\tstrain: "%s",' % strain)
		L.append('\t\t\t\tusage_limit: "%s",' % limit)
		if counter:
			L.append('\t\t\t\tusage_tracker: "counter",')
		L += ["\t\t\t\t%s," % f for f in cfg.get("fields", {}).get(key, [])]
		if key in moved:
			L.append("\t\t\t\twas: { tier: %s, cost: %s }," % (moved[key]["tier"], moved[key]["cost"]))
		if key in cfg.get("skill_picks", {}):
			L.append("\t\t\t\t" + picks_field(cfg["skill_picks"][key]))
		L.append("\t\t\t\taffected_skill: %s," % jslist(skills))
		if groups:
			L.append("\t\t\t\taffected_skill_group: %s," % jslist(groups))
		pre = t["prerequisite"]
		L.append("\t\t\t\tprerequisite: %s" % (jslist([pre]) if pre else '""'))
		L.append("\t\t\t},")
	L.append("\t\t},")
	L.append("\t\t// Talents the 3.0 chapter removed: kept only so a character holding one is cleared, logged and refunded")
	L.append("\t\tretired_talents: {")
	for i, (key, r) in enumerate(sorted(retired.items(), key=lambda kv: (int(kv[1]["tier"]), kv[0]))):
		L.append('\t\t\t%s: { tier: %s, cost: %s, name_key: "talent_%s_%s-u", usage_limit: "%s" }%s'
		         % (key, r["tier"], r["cost"], race, key, r["usage_limit"], "," if i < len(retired) - 1 else ""))
	L.append("\t\t},")
	if cfg.get("retired_trackers"):
		L.append("\t\t// Tracker boxes the 3.0 chapter removed: cleared so no stored tick is left behind")
		L.append("\t\tretired_trackers: %s," % jslist(cfg["retired_trackers"]))
	L.append('\t\tsource: { doc: "%s-u", version: "3.261213", date: "2026-12-13", section: "ancestry-u" }' % race)
	L.append("\t}")
	return "\n".join(L)

def talent_markup(race, src, cfg, cats):
	up = race.upper()
	out = []
	names = {t["key"]: t["name"] for t in src["talents"]}
	for tier in (1, 2, 3, 4):
		ts = sorted((t for t in src["talents"] if t["tier"] == tier), key=lambda t: t["key"])
		title = "Tier %d Talents (%d XP%s)" % (tier, tier * 10, " - Capstone" if tier == 4 else "")
		cid = "ancestry_%s_tier%d_collapse" % (race, tier)
		a = out.append
		a('\t\t\t\t<div class="sheet-talent-tier sheet-ancestry-tier-collapsible" data-tier="%d">' % tier)
		a('\t\t\t\t\t<input type="checkbox" class="sheet-top-collapse" id="%s" name="attr_%s" value="1"/>' % (cid, cid))
		a('\t\t\t\t\t<h4 class="sheet-section-head sheet-talent-tier-header">')
		a('\t\t\t\t\t\t<span data-i18n="tier%d_talents-u">%s</span>' % (tier, title))
		a('\t\t\t\t\t\t<label class="sheet-top-collapse-hit" for="%s" title="Toggle section"></label>' % cid)
		a('\t\t\t\t\t</h4>')
		a('')
		a('\t\t\t\t\t<div class="sheet-section-body">')
		a('')
		a('\t\t\t\t\t\t<!-- ================== %s TALENTS: INDEX (Tier %d) (key | cost) ================== -->' % (up, tier))
		for t in ts:
			a('\t\t\t\t\t\t<!-- - talent_%s_%s (%d XP) -->' % (race, t["key"], t["xp"]))
		a('\t\t\t\t\t\t<!-- ============================================================================================================== -->')
		a('')
		indent = "\t\t\t\t\t\t"
		if tier > 1:
			pid = "show_%s_talent_prereqs_t%d" % (race, tier)
			a('\t\t\t\t\t\t<!-- Toggle -->')
			a('\t\t\t\t\t\t<!-- controller (stays before .sheet-ancestry) -->')
			a('\t\t\t\t\t\t<input type="checkbox" id="%s" class="sheet-prereq-toggle" name="attr_%s" value="1"/>' % (pid, pid))
			a('')
			a('\t\t\t\t\t\t<!-- visual control -->')
			a('\t\t\t\t\t\t<div class="sheet-talent-toolbar">')
			a('\t\t\t\t\t\t\t<label class="sheet-prereq-toggle-label" for="%s">' % pid)
			a('\t\t\t\t\t\t\t\t<span data-i18n="show_prereqs-u">Show prerequisites</span>')
			a('\t\t\t\t\t\t\t</label>')
			a('\t\t\t\t\t\t</div>')
			a('')
			a('\t\t\t\t\t\t<div class="sheet-ancestry">')
			a('')
			indent = "\t\t\t\t\t\t\t"
		for t in ts:
			key, attr = t["key"], "attr_%s_%s" % (race, t["key"])
			a(indent + '<!-- Ancestry Talent: %s | key: %s | cost: %d XP | attrs: %s, %s_lockflag -->' % (t["name"], key, t["xp"], attr, attr))
			a(indent + '<div class="sheet-talent-row">')
			if tier > 1:
				a(indent + '\t<input type="hidden" name="%s_enabled" value="0"/>' % attr)
			a(indent + '\t<input type="hidden" name="%s_lockflag" value="0"/>' % attr)
			a(indent + '\t<input type="checkbox" name="%s" value="1" class="sheet-talent-checkbox%s"/>' % (attr, " sheet-tier4-checkbox" if tier == 4 else ""))
			a(indent + '\t<label class="sheet-talent-label"><span data-i18n="talent_%s_%s-u"></span></label>' % (race, key))
			a(indent + '\t<span class="sheet-talent-description" data-i18n="talent_%s_%s_rules-u"></span>' % (race, key))
			if t["prerequisite"]:
				a(indent + '\t<span class="sheet-talent-prereq" data-i18n="talent_%s_%s-u"></span>' % (race, t["prerequisite"]))
			if key in cfg.get("skill_picks", {}):
				out.extend(picker_markup(attr, cfg["skill_picks"][key], cats, indent + "\t"))
			a(indent + '</div>')
			a('')
		if tier > 1:
			a('\t\t\t\t\t\t</div>')
			a('')
		a('\t\t\t\t\t</div>')
		a('\t\t\t\t</div>')
		if tier < 4:
			a('')
	return "\n".join(out) + "\n"

def tracker_markup(race, src, cfg, cadence):
	T = "\t\t\t\t\t\t\t"
	ts = sorted((t for t in src["talents"] if cfg["talents"][t["key"]][1] == cadence), key=lambda t: t["key"])
	L = [T + "<!-- ================== TRACKER %s TALENTS: INDEX (%s) (key | cost) ================== -->" % (race.upper(), cadence)]
	L += [T + "<!-- - talent_%s_%s (%d XP) -->" % (race, t["key"], t["xp"]) for t in ts]
	L += [T + "<!-- ============================================================================================================== -->", ""]
	for t in ts:
		key, counter = t["key"], cfg["talents"][t["key"]][4]
		used = "attr_used_%s_%s_%s" % (cadence, race, key)
		L.append(T + "<!-- Tracker Ancestry Talent: %s | key: %s | cost: %d XP | cadence: %s%s | attrs: attr_show_%s_%s, %s -->"
		         % (t["name"], key, t["xp"], cadence, " | tracker: counter" if counter else "", race, key, used))
		L.append(T + '<input type="hidden" name="attr_show_%s_%s"/>' % (race, key))
		L.append(T + '<div class="sheet-tracker-item sheet-tracker-%s sheet-%s-%s">' % (cadence, race, key.replace("_", "-")))
		L.append(T + '\t<input type="checkbox" name="%s" class="sheet-tracker-checkbox"/>' % used)
		label = cfg.get("tracker_labels", {}).get(key)
		L.append(T + '\t<span class="sheet-tracker-label" data-i18n="talent_%s_%s-u"></span>' % (race, key + ("_" + label[0] if label else "")))
		if counter:
			L.append(T + '\t<input type="number" name="%s_uses" class="sheet-tracker-counter" value="0" min="0" step="1"/>' % used)
		L.append(T + "</div>")
		L.append("")
		if key in cfg.get("extra_uses", {}):
			# Shares the talent's show_ controller and row class, so the one reveal selector shows both rows
			suffix = re.search(r'key: "(\w+)"', next(f for f in cfg["fields"][key] if f.startswith("extra_use"))).group(1)
			L.append(T + "<!-- Tracker Ancestry Talent: %s | key: %s | cost: %d XP | cadence: %s | attrs: %s_%s -->"
			         % (cfg["extra_uses"][key], key, t["xp"], cadence, used, suffix))
			L.append(T + '<div class="sheet-tracker-item sheet-tracker-%s sheet-%s-%s">' % (cadence, race, key.replace("_", "-")))
			L.append(T + '\t<input type="checkbox" name="%s_%s" class="sheet-tracker-checkbox"/>' % (used, suffix))
			L.append(T + '\t<span class="sheet-tracker-label" data-i18n="talent_%s_%s_%s-u"></span>' % (race, key, suffix))
			L.append(T + "</div>")
			L.append("")
	return "\n".join(L) + "\n"

ATTR_NAME = re.compile(r'name="(attr_[\w-]+)"')
TRACKER_ROW = re.compile(r'^\t{7}<!-- Tracker Ancestry Talent: [^\n]*\n(?:\t{7}<input type="hidden"[^\n]*\n)?'
                         r'\t{7}<div [^\n]*\n\t{8}<input type="checkbox" name="attr_used_(?:scene|session|long_rest)_(?P<race>[a-z]+)_(?P<key>\w+)"[^\n]*\n'
                         r'(?:\t{8}[^\n]*\n)*?\t{7}</div>\n\n?', re.M)

def relocate_row(html, race, key, cadence, row):
	"""Put a talent tracker row into its own ancestry's block, in key order, and list it in that block's index."""
	start = re.search(r"^\t+<!-- =+ TRACKER %s TALENTS: INDEX \(%s\)[^\n]*\n" % (race.upper(), cadence), html, re.M)
	if not start:
		die("no %s %s tracker block for the displaced row %s" % (race, cadence, key))
	nxt = re.compile(r"^\t+<!-- =+ TRACKER [A-Z]+ TALENTS: INDEX \(%s\)" % cadence, re.M).search(html, start.end())
	block = html[start.start():nxt.start() if nxt else len(html)]
	size = len(block)
	rows = list(TRACKER_ROW.finditer(block))
	if not rows:
		die("empty %s %s tracker block" % (race, cadence))
	at = next((m.start() for m in rows if m.group("key") > key), rows[-1].end())
	block = block[:at] + row.rstrip("\n") + "\n\n" + block[at:]
	cost = re.search(r"cost: (\d+) XP", row).group(1)
	line = "\t" * 7 + "<!-- - talent_%s_%s (%s XP) -->\n" % (race, key, cost)
	index = list(re.finditer(r"^\t+<!-- - talent_%s_(\w+) [^\n]*\n" % race, block, re.M))
	i = next((m.start() for m in index if m.group(1) > key), index[-1].end())
	block = block[:i] + line + block[i:]
	return html[:start.start()] + block + html[start.start() + size:]

def trait_markup(html, race, src, cfg, cats):
	"""Replace the trait rows of the ancestry tab."""
	T = "\t" * 9
	traits = sorted(src["features"] + [src["inherent_trait"]], key=lambda t: t["key"])
	start = re.search(r"^\t+<!-- =+ %s ANCESTRY TRAITS: INDEX [^\n]*\n" % race.upper(), html, re.M)
	if not start:
		die("trait list not found")
	end = re.compile(r"^\t{8}</div>\n", re.M).search(html, start.end())
	L = [T + "<!-- ================== %s ANCESTRY TRAITS: INDEX (key | cost | cadence) ================== -->" % race.upper()]
	for t in traits:
		per = re.search(r"1/(Scene|Session)", t["usage"])
		L.append(T + "<!-- - racial_%s_%s (0 XP, %s) -->" % (race, t["key"], per.group(1).lower() if per else "none"))
	L += [T + "<!-- ======================================================================= -->", ""]
	for t in traits:
		key = "racial_%s_%s" % (race, t["key"])
		L.append(T + "<!-- Ancestry Trait: %s | key: %s | cost: 0 XP | i18n: %s-u | %s_rules-u -->" % (t["name"], key, key, key))
		L.append(T + '<div class="sheet-racial-trait-row sheet-%s-%s">' % (race, t["key"].replace("_", "-")))
		L.append(T + '\t<div class="sheet-racial-trait-name" data-i18n="%s-u">%s</div>' % (key, t["name"]))
		L.append(T + '\t<div class="sheet-racial-trait-text" data-i18n="%s_rules-u">rule text</div>' % key)
		if t["key"] in cfg.get("skill_picks", {}):
			L.extend(picker_markup("attr_%s_%s" % (race, t["key"]), cfg["skill_picks"][t["key"]], cats, T + "\t"))
		L.append(T + "</div>")
		L.append("")
	return html[:start.start()] + "\n".join(L) + "\n" + html[end.start():]

def tracker_traits(cfg, cadence):
	"""(key, is counter) for every trait row the Tracker needs at this cadence."""
	rows = [(k, k in cfg.get("counter_traits", [])) for k, v in cfg["traits"].items() if cadence == v[0] or (isinstance(v[0], list) and cadence in v[0])]
	if cadence == "scene":
		rows += [(k, True) for k in cfg.get("trackers", {})]
	return sorted(rows)

def trait_tracker(html, race, src, cfg, cadence):
	T = "\t" * 7
	rows = tracker_traits(cfg, cadence)
	names = {t["key"]: t["name"] for t in src["features"] + [src["inherent_trait"]]}
	names.update({k: v[2] for k, v in cfg.get("trackers", {}).items()})
	blocks = [(m.start(), m.group(1)) for m in re.finditer(r"^\t+<!-- =+ TRACKER ([A-Z]+) TRAITS: INDEX \(%s\)[^\n]*\n" % cadence, html, re.M)]
	mine = [at for at, r in blocks if r == race.upper()]
	if not rows and not mine:
		return html
	L = []
	if rows:
		L.append(T + "<!-- ================== TRACKER %s TRAITS: INDEX (%s) (key | cost) ================== -->" % (race.upper(), cadence))
		L += [T + "<!-- - ancestry_%s_%s (0 XP, %s) -->" % (race, k, cadence) for k, _ in rows]
		L += [T + "<!-- ============================================================================================================== -->", ""]
	for key, counter in rows:
		used = "attr_used_%s_%s_%s" % (cadence, race, key)
		L.append(T + "<!-- Tracker Ancestry Trait: %s | key: %s | cost: 0 XP | cadence: %s%s | attrs: %s | i18n: racial_%s_%s-u -->"
		         % (names[key], key, cadence, " | tracker: counter" if counter else "", used, race, key))
		upgrade = cfg.get("upgrades", {}).get(key)
		if upgrade:
			# The upgrading talent's controller: it hides the Session row and reveals the Scene row
			L.append(T + '<input type="hidden" name="attr_show_%s_%s"/>' % (race, upgrade))
		row = key.replace("_", "-") + ("-upgraded" if upgrade and cadence == "scene" else "")
		L.append(T + '<div class="sheet-tracker-item sheet-tracker-%s sheet-%s-%s">' % (cadence, race, row))
		L.append(T + '\t<input type="checkbox" name="%s" class="sheet-tracker-checkbox"/>' % used)
		L.append(T + '\t<span class="sheet-tracker-label" data-i18n="racial_%s_%s-u">%s</span>' % (race, key, names[key]))
		if counter:
			L.append(T + '\t<input type="number" name="%s_uses" class="sheet-tracker-counter" value="0" min="0" step="1"/>' % used)
		L.append(T + "</div>")
		L.append("")
	text = "\n".join(L) + "\n" if L else ""
	if mine:
		end = re.compile(r"^\t{6}</div>\n|^\t+<!-- =+ TRACKER [A-Z]+ TRAITS: INDEX", re.M).search(html, html.index("\n", mine[0]) + 1)
		return html[:mine[0]] + text + html[end.start():]
	after = [at for at, r in blocks if r > race.upper()]
	if not after:
		# the last ancestry alphabetically (Veyra): its block goes after the last block, before the group closes
		if not blocks:
			die("no place for the %s trait tracker block" % cadence)
		close = re.compile(r"^\t{6}</div>\n", re.M).search(html, html.index("\n", blocks[-1][0]) + 1)
		return html[:close.start()] + text + html[close.start():]
	return html[:after[0]] + text + html[after[0]:]

def trait_css(css, race, src, cfg):
	"""Reveal selectors for the trait rows, and one style stub per trait."""
	for cadence, title in (("scene", "Scene"), ("session", "Session")):
		head = "/* Racial Trait Tracker - %s */\n" % title
		at = css.index(head) + len(head)
		end = css.find("\n/*", at)
		section = css[at:end]
		rule = re.compile(r'(?:^\.ui-dialog [^\n]*input\[name="attr_showracials"\]\[value="%s"\][^\n]*,\n)*^\.ui-dialog [^\n]*input\[name="attr_showracials"\]\[value="%s"\][^\n]*\{\n\tdisplay: flex;\n\}\n\n?' % (race, race), re.M)
		upgrades = cfg.get("upgrades", {})
		rows = [(k, c) for k, c in tracker_traits(cfg, cadence) if not (cadence == "scene" and k in upgrades)]
		sel = ['.ui-dialog .tab-content .charsheet .sheet-tab-content.sheet-tracker input[name="attr_showracials"][value="%s"] ~ .sheet-tracker-section .sheet-%s-%s' % (race, race, k.replace("_", "-")) for k, _ in rows]
		block = ",\n".join(sel) + " {\n\tdisplay: flex;\n}\n\n" if sel else ""
		section = rule.sub("", section)
		for k, _ in tracker_traits(cfg, cadence):
			if k not in upgrades:
				continue
			# An upgraded trait moves to the Scene block once its talent is held
			row = k.replace("_", "-") + ("-upgraded" if cadence == "scene" else "")
			block += ('.ui-dialog .tab-content .charsheet .sheet-tab-content.sheet-tracker input[name="attr_showracials"][value="%s"] ~ .sheet-tracker-section'
			          ' input[name="attr_show_%s_%s"][value="1"] ~ .sheet-%s-%s {\n\tdisplay: %s;\n}\n\n' % (race, race, upgrades[k], race, row, "flex" if cadence == "scene" else "none"))
		css = css[:at] + block + section + css[end:]
	stub = ".ui-dialog .tab-content .charsheet .sheet-tab-content.sheet-ancestry .sheet-talent-racials .sheet-%s-" % race
	old = re.compile(r"(?:^%s[a-z0-9-]+ \{ \}\n)+" % re.escape(stub), re.M)
	if not old.search(css):
		die("trait style stubs not found")
	keys = sorted(t["key"] for t in src["features"] + [src["inherent_trait"]])
	return old.sub("".join("%s%s { }\n" % (stub, k.replace("_", "-")) for k in keys), css, 1)

def drop_long_rest(html, css, race, cfg):
	"""3.0 has no long-rest talents: take out an ancestry's long-rest tracker rows and their reveal rule."""
	if any(v[1] == "long_rest" for v in cfg["talents"].values()):
		die("long-rest talents are not supported")
	head = re.search(r"^\t+<!-- =+ TRACKER %s TALENTS: INDEX \(long_rest\)[^\n]*\n" % race.upper(), html, re.M)
	if head:
		end = re.compile(r"^\t{6}</div>\n|^\t+<!-- =+ TRACKER [A-Z]+ TALENTS: INDEX", re.M).search(html, head.end())
		block = html[head.start():end.start()]
		if [m for m in TRACKER_ROW.finditer(block) if m.group("race") != race]:
			die("another feature's row is inside the %s long-rest block" % race)
		html = html[:head.start()] + html[end.start():]
	rule = re.compile(r"^/\* Racial Talent Tracker - %s - Long Rest \*/\n(?:\.ui-dialog [^\n]*\n)+\tdisplay: flex;\n\}\n\n" % race.title(), re.M)
	return html, rule.sub("", css)

def css_selectors(css, race, src, cfg):
	"""Replace the ancestry's tracker reveal lines in each of the scene and session selector lists."""
	pat = re.compile(r'^\.ui-dialog \.tab-content \.charsheet input\[name="attr_show_%s_[a-z0-9_]+"\]\[value="1"\] ~ \.sheet-%s-[a-z0-9-]+( ?[,{])\n' % (race, race), re.M)
	runs = []
	for m in pat.finditer(css):
		if runs and runs[-1][1] == m.start():
			runs[-1][1] = m.end(); runs[-1][2] = m.group(1)
		else:
			runs.append([m.start(), m.end(), m.group(1)])
	if len(runs) != 2:
		die("expected 2 CSS selector runs for %s, found %d" % (race, len(runs)))
	for run, cadence in zip(reversed(runs), ("session", "scene")):
		keys = sorted(k for k, v in cfg["talents"].items() if v[1] == cadence)
		lines = ['.ui-dialog .tab-content .charsheet input[name="attr_show_%s_%s"][value="1"] ~ .sheet-%s-%s,' % (race, k, race, k.replace("_", "-")) for k in keys]
		lines[-1] = lines[-1][:-1] + run[2]
		css = css[:run[0]] + "\n".join(lines) + "\n" + css[run[1]:]
	return css

def rules_text(e):
	cost = "—" if e["cost"] == "None" else e["cost"].replace("None; ", "— (") + (")" if e["cost"].startswith("None; ") else "")
	return "Type: %s • Cost: %s • Usage: %s — %s" % (e["type"], cost, e["usage"], e["description"])

def translations(text, race, src, cfg, retired, old_traits):
	lines = text.split("\n")
	entry = re.compile(r'^\t("(?:[^"\\]|\\.)*"): ')
	def key_of(line):
		m = entry.match(line)
		return json.loads(m.group(1)) if m else None
	new = dict(NEW_I18N)
	for t in src["features"] + [src["inherent_trait"]]:
		new["racial_%s_%s-u" % (race, t["key"])] = t["name"]
		new["racial_%s_%s_rules-u" % (race, t["key"])] = rules_text(t)
	for t in src["talents"]:
		new["talent_%s_%s-u" % (race, t["key"])] = t["name"]
		new["talent_%s_%s_rules-u" % (race, t["key"])] = rules_text(t)
	for k, v in cfg.get("trackers", {}).items():
		new["racial_%s_%s-u" % (race, k)] = v[2]
	for k, (suffix, label) in cfg.get("tracker_labels", {}).items():
		new["talent_%s_%s_%s-u" % (race, k, suffix)] = label
	for k, label in cfg.get("extra_uses", {}).items():
		suffix = re.search(r'key: "(\w+)"', next(f for f in cfg["fields"][k] if f.startswith("extra_use"))).group(1)
		new["talent_%s_%s_%s-u" % (race, k, suffix)] = label
	drop = {"talent_%s_%s_rules-u" % (race, k) for k in retired}
	for k in set(old_traits) - set(cfg["traits"]) - set(cfg.get("trackers", {})):
		drop |= {"racial_%s_%s-u" % (race, k), "racial_%s_%s_rules-u" % (race, k)}
	drop |= {k for k in (key_of(l) for l in lines) if k and re.match(r"talent_%s_[a-z0-9_]+_scene-u$" % race, k)}
	out = [l for l in lines if key_of(l) not in drop]
	for k in sorted(new):
		line = "\t%s: %s," % (q(k), q(new[k]))
		idx = [i for i, l in enumerate(out) if key_of(l) == k]
		if idx:
			out[idx[0]] = line if out[idx[0]].rstrip().endswith(",") else line[:-1]
			continue
		at = next((i for i, l in enumerate(out) if key_of(l) is not None and key_of(l) > k), None)
		if at is None:
			die("no insertion point for " + k)
		out.insert(at, line)
	text = "\n".join(out)
	json.loads(text)
	return text

def main():
	race = sys.argv[1]
	root = sys.argv[2] if len(sys.argv) > 2 else "."
	cfg = CONFIG.get(race) or die("no configuration for " + race)
	p = lambda n: os.path.join(root, n)
	html, css, tr = rd(p("ghost_of_arcadia.html")), rd(p("ghost_of_arcadia.css")), rd(p("translation.json"))
	crlf = "\r\n" in html
	html, css, tr = (x.replace("\r\n", "\n") for x in (html, css, tr))
	original = html
	doc = json.loads(rd(p("Source/GoA_Ancestries.json")))
	src = next(a for a in doc["ancestries"] if a["id"] == race)
	if set(cfg["talents"]) != {t["key"] for t in src["talents"]}:
		die("CONFIG talents do not match the source")

	s, e = entry_span(html, race)
	body = html[s:e]
	if "retired_talents" in body:
		die("%s is already migrated to the 3.0 talents (it has retired_talents); the pin describes the entry before its migration commit" % race)
	got = hashlib.sha256(body.encode()).hexdigest()[:16]
	if got != cfg["pin"]:
		die("%s DataMap entry hash is %s, pinned %s" % (race, got, cfg["pin"]))
	old = old_entries(body, "talents")
	# A talent that keeps its key but changed tier or cost: what an old tick paid, for the refund row
	tiers = {t["key"]: (str(t["tier"]), str(t["xp"])) for t in src["talents"]}
	moved = {k: {"tier": field(b, "tier"), "cost": field(b, "cost")} for k, b in old.items()
	         if k in tiers and (field(b, "tier"), field(b, "cost")) != tiers[k]}
	retired = {}
	for k, b in old.items():
		if k not in cfg["talents"]:
			retired[k] = {"tier": field(b, "tier"), "cost": field(b, "cost"), "usage_limit": field(b, "usage_limit") or ""}
	head = body[:body.index("\t\ttraits: {")]
	html = html[:s] + datamap(race, src, cfg, head, retired, moved) + html[e:]

	# talent markup: everything between the ancestry's container and the next one
	n = cfg["section"]
	m = re.search(r'^\t\t\t<div class="sheet-racials%d">\n\n(?=\t\t\t\t<div class="sheet-talent-tier[^\n]*\n\t+<input[^\n]*id="ancestry_%s_tier1)' % (n, race), html, re.M)
	if not m:
		die("talent container not found")
	# the next ancestry's comment follows its container, except after the last one (Veyra), which the tab's own closing tags follow
	end = re.compile(r"\n\t\t\t</div>\n(?:\t\t\t<!-- |\t\t</div>\n)").search(html, m.end()).start()
	html = html[:m.end()] + talent_markup(race, src, cfg, skill_categories(html, tr)) + html[end + 1:]
	html = trait_markup(html, race, src, cfg, skill_categories(html, tr))
	for cadence in ("scene", "session"):
		html = trait_tracker(html, race, src, cfg, cadence)

	for cadence in ("scene", "session"):
		start = re.search(r"^\t+<!-- =+ TRACKER %s TALENTS: INDEX \(%s\)[^\n]*\n" % (race.upper(), cadence), html, re.M)
		if not start:
			die("tracker block not found: " + cadence)
		# the last ancestry (Veyra) has no block after it: its rows end where the group body closes
		nxt = re.compile(r"^\t+<!-- =+ TRACKER [A-Z]+ TALENTS: INDEX \(%s\)|^\t{6}</div>\n" % cadence, re.M).search(html, start.end())
		foreign = [m for m in TRACKER_ROW.finditer(html[start.start():nxt.start()]) if m.group("race") != race]
		html = html[:start.start()] + tracker_markup(race, src, cfg, cadence) + html[nxt.start():]
		for m in foreign:
			html = relocate_row(html, m.group("race"), m.group("key"), cadence, m.group(0))

	html, css = drop_long_rest(html, css, race, cfg)

	lost = sorted(n for n in set(ATTR_NAME.findall(original)) - set(ATTR_NAME.findall(html)) if "_%s_" % race not in n and n not in cfg.get("dropped_attrs", []))
	if lost:
		die("attrs of other features were removed: " + ", ".join(lost))

	css = css_selectors(css, race, src, cfg)
	css = trait_css(css, race, src, cfg)
	tr = translations(tr, race, src, cfg, retired, old_entries(body, "traits"))
	for name, text in (("ghost_of_arcadia.html", html), ("ghost_of_arcadia.css", css), ("translation.json", tr)):
		with open(p(name), "w", encoding="utf-8", newline="") as f:
			f.write(text.replace("\n", "\r\n") if crlf else text)
	print("%s applied: %d talents, %d retired (%s)" % (race, len(src["talents"]), len(retired), ", ".join(sorted(retired))))

if __name__ == "__main__":
	main()
