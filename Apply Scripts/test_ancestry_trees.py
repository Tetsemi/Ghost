#!/usr/bin/env python3
"""Check every migrated ancestry's four layers against Source/GoA_Ancestries.json.

Usage: python3 -I "Apply Scripts/test_ancestry_trees.py" <html> <css> <translation.json> <GoA_Ancestries.json>

An ancestry is migrated when its DataMap entry has retired_talents. For each one: talent keys, tier, XP, capstone,
prerequisite and action type match the source; a Strain figure matches the source cost; a talent with a limited use has
a tracker cadence, and a 1/Downtime talent none; the talent rows, tracker rows, reveal selectors and translation keys
match the data one for one; retired talents keep a name and nothing else.
"""
import json, re, sys

html, css, tr, doc = (open(p, encoding="utf-8").read().replace("\r\n", "\n") for p in sys.argv[1:5])
tr, doc = json.loads(tr), json.loads(doc)
TYPES = {"Action": "action", "Maneuver": "maneuver", "Free Action": "free_action", "Passive": "passive", "Downtime": "downtime_activity", "Reaction": "reaction"}
fails, seen = [], []
# Figures the author ruled where the chapter's cost line is not the amount one tracker box charges
RULED_STRAIN = {("human", "ive_run_worse_odds"): "4", ("khadra", "temper_of_the_soul"): "2",   # 2 of its own and the 2 a Push costs, ruled 2026-12-14
	("veyra", "a_third_anchor"): "2", ("veyra", "function_before_form"): "2"}   # "None / 2 Strain": the 2 is the Scene use's cost

def economy(t):
	parts = [TYPES[x.strip()] for x in t.split("/")]
	return "[ " + ", ".join('"%s"' % x for x in parts) + " ]" if len(parts) > 1 else '"%s"' % parts[0]

def check(name, ok, detail=""):
	if not ok:
		fails.append("%s — %s" % (name, detail))

def block(text, start):
	depth, i = 0, text.index("{", start)
	while True:
		c = text[i]
		if c == '"':
			i = i + 1
			while text[i] != '"':
				i += 2 if text[i] == "\\" else 1
		elif c == "{":
			depth += 1
		elif c == "}":
			depth -= 1
			if not depth:
				return text[start:i + 1]
		i += 1

def entries(body, name, depth="\t\t\t"):
	m = re.search(r"^\t\t%s: \{" % name, body, re.M)
	if not m:
		return {}
	inner = block(body, m.start())
	return {e.group(1): block(inner, e.start()) for e in re.finditer(r"^%s([a-z0-9_]+): \{" % depth, inner, re.M)}

def val(body, name):
	m = re.search(r'\b%s:\s*("([^"]*)"|true|false|[0-9]+|\[[^\]]*\])' % name, body)
	if not m:
		return None
	return m.group(2) if m.group(2) is not None else m.group(1)

data_at = html.index("const ancestryDataMap = {")
for src in doc["ancestries"]:
	race = src["id"]
	m = re.compile(r"^\t%s: \{" % race, re.M).search(html, data_at)
	body = block(html, m.start())
	if "retired_talents:" not in body:
		continue
	seen.append(race)
	talents, traits, retired = entries(body, "talents"), entries(body, "traits"), entries(body, "retired_talents")
	source = {t["key"]: t for t in src["talents"]}
	check(race + " T1 talent keys", set(talents) == set(source), "%s" % (set(talents) ^ set(source)))
	counters = {k for k, b in traits.items() if val(b, "tracker_only") == "true"}
	check(race + " T2 trait keys", set(traits) - counters == {t["key"] for t in src["features"] + [src["inherent_trait"]]}, str(set(traits)))
	check(race + " T3 no key is both live and retired", not set(talents) & set(retired), str(set(talents) & set(retired)))
	# 3.261226: the paths list (Todo 101) is the entry's last nested edit; the talents are still the 2026-12-13 chapter's, as T1 and D1 check
	check(race + " T4 source stamp", 'version: "3.261226", date: "2026-12-26"' in body)
	rows = set(re.findall(r'<input type="checkbox" name="attr_%s_([a-z0-9_]+)" value="1" class="sheet-talent-checkbox' % race, html))
	check(race + " H1 talent rows match the data", rows == set(talents), str(rows ^ set(talents)))
	tracker = dict((k, c) for c, k in re.findall(r'<input type="checkbox" name="attr_used_(scene|session)_%s_([a-z0-9_]+)"' % race, html) if k not in traits)
	# a talent with extra_use has a second tracker box, shown by the talent's own reveal selector
	extras = {k: re.search(r'extra_use: \{ key: "(\w+)", strain: "([^"]*)"(, shared: true)? \}', b) for k, b in talents.items()}
	extras = {k: m.groups() for k, m in extras.items() if m}
	for k, (suffix, strain, shared) in extras.items():
		# a shared second box is the other way to spend the one use ("None or 2 Strain"); otherwise it is an added cost
		word = "or" if shared else "additional"
		check(race + " " + k + " E1 the second box charges the other cost", ("%s %s Strain" % (word, strain)) in source[k]["cost"], source[k]["cost"])
		check(race + " " + k + " E2 and it is on the Tracker with a label", tracker.pop("%s_%s" % (k, suffix), None) == val(talents[k], "usage_limit") and bool(tr.get("talent_%s_%s_%s-u" % (race, k, suffix))))
	shows = set(re.findall(r'input\[name="attr_show_%s_([a-z0-9_]+)"\]\[value="1"\]' % race, css))
	limited = {k: val(b, "usage_limit") for k, b in talents.items() if val(b, "usage_limit")}
	check(race + " H2 tracker rows match the usage limits", tracker == limited, "tracker %s data %s" % (tracker, limited))
	check(race + " H3 reveal selectors match the tracker rows", shows == set(tracker), str(shows ^ set(tracker)))
	trait_rows = {(k, c) for c, k in re.findall(r'<input type="checkbox" name="attr_used_(scene|session)_%s_([a-z0-9_]+)"' % race, html) if k in traits}
	trait_limited = {(k, c) for k, b in traits.items() for c in re.findall(r"scene|session", val(b, "usage_limit") or "")}
	check(race + " H6 trait tracker rows match the usage limits", trait_rows == trait_limited, "tracker %s data %s" % (trait_rows, trait_limited))
	upgraded = {k: re.search(r'scene_when: \{ talent: "(\w+)"', b) for k, b in traits.items()}
	upgraded = {k: m.group(1) for k, m in upgraded.items() if m}
	gate = r'input\[name="attr_showracials"\]\[value="%s"\] ~ \.sheet-tracker-section ' % race
	revealed = set(x.replace("-", "_") for x in re.findall(gate + r'\.sheet-%s-([a-z0-9-]+)' % race, css))
	want = {k for k, c in trait_rows if not (k in upgraded and c == "scene")}
	check(race + " H7 trait reveal selectors match the trait rows", revealed == want, str(revealed ^ want))
	for k, talent in upgraded.items():
		for row, shown in ((k, "none"), (k + "-upgraded", "flex")):
			sel = r'input\[name="attr_show_%s_%s"\]\[value="1"\] ~ \.sheet-%s-%s \{\s*display: %s;' % (race, talent, race, row.replace("_", "-"), shown)
			check("%s %s U1 %s holding %s sets the row to %s" % (race, k, row, talent, shown), bool(re.search(gate + sel, css)))
	for k in counters:
		b, parent = traits[k], val(traits[k], "tracker_of")
		check(race + " " + k + " C1 a tracker counter belongs to a trait and charges Strain", parent in traits and parent not in counters and val(b, "usage_tracker") == "counter" and bool(val(b, "strain")))
		check(race + " " + k + " C2 and has a label and a counter input", bool(tr.get("racial_%s_%s-u" % (race, k))) and ('name="attr_used_scene_%s_%s_uses"' % (race, k)) in html)
	for k, t in source.items():
		b = talents.get(k)
		if b is None:
			continue
		n = "%s %s" % (race, k)
		check(n + " D1 tier/xp/capstone", (val(b, "tier"), val(b, "cost"), val(b, "capstone")) == (str(t["tier"]), str(t["xp"]), "true" if t["capstone"] else "false"))
		pre = re.findall(r'"([a-z0-9_]+)"', val(b, "prerequisite") or "")
		check(n + " D2 prerequisite", pre == ([t["prerequisite"]] if t["prerequisite"] else []), "%s != %s" % (pre, t["prerequisite"]))
		check(n + " D3 type", ("type: { economy: %s }" % economy(t["type"])) in b)
		strain = re.match(r"^(\d+d\d+|\d+) Strain(?:$| for |;| \(replaces)", t["cost"])
		want_strain = RULED_STRAIN.get((race, k), strain.group(1) if strain else "")
		check(n + " D4 strain", (re.search(r'\bstrain: "([^"]*)",\n\t{4}usage_limit', b) or [None, None])[1] == want_strain, "%r vs %r" % (val(b, "strain"), t["cost"]))
		per = re.search(r"1/(Scene|Session)", t["usage"])
		want = per.group(1).lower() if per else ("scene" if t["usage"] == "At-will" and strain else "")
		check(n + " D5 cadence", val(b, "usage_limit") == want, "%r, usage %r" % (val(b, "usage_limit"), t["usage"]))
		repeats = t["usage"] == "At-will" or "1/Round" in t["usage"]
		raised = re.search(r'raises_usage_max: \{ talent: "%s", max: \d+(?:, owned: true)? \}' % k, body)
		check(n + " D6 counter only for a repeatable talent with a Strain cost, or one another talent repeats", (val(b, "usage_tracker") == "counter") == (repeats and bool(strain) or bool(raised)))
		if raised:
			check(n + " D8 a raised counter has its normal ceiling", val(b, "usage_max") == "1")
		key = "talent_%s_%s" % (race, k)
		check(n + " I1 name", tr.get(key + "-u") == t["name"], repr(tr.get(key + "-u")))
		check(n + " I2 rules text", tr.get(key + "_rules-u", "").endswith(t["description"]))
		row = re.search(r'<div class="sheet-talent-row(?: sheet-path-[1-5])?">(?:(?!</div>).)*?name="attr_%s_%s" value="1"(?:(?!</div>).)*?</div>' % (race, k), html, re.S)   # the path class: Todo 101
		pres = re.findall(r'class="sheet-talent-prereq" data-i18n="talent_%s_([a-z0-9_]+)-u"' % race, row.group(0)) if row else []
		check(n + " H4 the row names its prerequisite", pres == ([t["prerequisite"]] if t["prerequisite"] else []), str(pres))
		picks = re.search(r"skill_picks: \{ count: (\d+)", b)
		have = len(re.findall(r'<select name="attr_%s_%s_pick\d+_cat"' % (race, k), html))
		check(n + " H8 pick selects match skill_picks", have == (int(picks.group(1)) if picks else 0), "%d" % have)
		check(n + " H5 enabled flag only above tier 1", row is not None and (('name="attr_%s_%s_enabled"' % (race, k)) in row.group(0)) == (t["tier"] > 1))
	for k, b in traits.items():
		picks = re.search(r"skill_picks: \{ count: (\d+)", b)
		have = len(re.findall(r'<select name="attr_%s_%s_pick\d+_cat"' % (race, k), html))
		check(race + " " + k + " H9 trait pick selects match skill_picks", have == (int(picks.group(1)) if picks else 0), "%d" % have)
		if picks:
			rule = re.search(r"\.sheet-racial-trait-row \.sheet-skill-picker \{([^}]*)\}", css)
			check(race + " " + k + " H10 the trait row shows its picker", bool(rule) and "display: flex" in rule.group(1))
	for t in src["features"] + [src["inherent_trait"]]:
		key = "racial_%s_%s" % (race, t["key"])
		if "economy" in traits.get(t["key"], ""):
			check(key + " D7 trait type", ("type: { economy: %s }" % economy(t["type"])) in traits[t["key"]])
		check(key + " I3 trait text", tr.get(key + "-u") == t["name"] and tr.get(key + "_rules-u", "").endswith(t["description"]))
	for k, b in retired.items():
		key = "talent_%s_%s" % (race, k)
		check(race + " " + k + " R1 retired talent keeps tier, cost and name", bool(val(b, "tier") and val(b, "cost") and tr.get(key + "-u")))
		check(race + " " + k + " R2 and nothing else", key + "_rules-u" not in tr and ('name="attr_%s_%s"' % (race, k)) not in html and k not in shows)
	stray = [k for k in tr if re.match(r"talent_%s_[a-z0-9_]+_scene-u$" % race, k)]
	check(race + " I4 no leftover scene labels", not stray, str(stray))

check("T0 at least one ancestry is migrated", bool(seen))
if fails:
	print("FAIL\n  " + "\n  ".join(fails))
	sys.exit(1)
print("PASS — ancestry layers match the source (%s)" % ", ".join(seen))
