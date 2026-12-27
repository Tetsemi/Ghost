#!/usr/bin/env python3
"""Map Source/GoA_Talent_Trees.json onto careerDataMap talent fields.
Usage: python3 -I gen_career_trees.py <trees.json> <careerDataMap.json> <out.json>
Pure mapping, no sheet edits. Fields that need a ruling are emitted as None with a reason in `flags`."""
import json, re, sys
trees = json.load(open(sys.argv[1], encoding="utf8"))
sheet = json.load(open(sys.argv[2], encoding="utf8"))

CAREER_KEY_OVERRIDE = {"bladeweaver": "hexbreaker"}
# (career, key in the file) -> key on the sheet, kept as is. be_havioral_read is deliberate: Roll20 restricts the
# correctly spelled attr name, so the sheet key stays and must not be "corrected" (ruled 2026-12-04).
KEEP_SHEET_KEY = {("pathfinder", "behavioral_read"): "be_havioral_read"}
# (career, retired sheet key) -> key in the file whose talent inherits its ticks (ruled 2026-12-04)
RENAMES = {("mindbender", "unassailable_mind"): "unassailable_minds"}
ECONOMY = {"Action": "action", "Maneuver": "maneuver", "Free Action": "free_action", "No Action": "no_action", "Reaction": "reaction",
           "Passive": "passive"}
# activations that need a new talentTypeMap entry (ruled 2026-11-26); key = snake_case of the label
ODD_ECONOMY = {"1 Minute": "one_minute", "Full Scene": "full_scene", "Passive / Maneuver": "passive_maneuver",
               "Downtime Activity": "downtime_activity"}
# Usage mapping (spec: claude/career_usage_tracking_spec.md). (usage_limit, extras, untracked?)
USAGE = {
    "1/Scene": ("scene", {}), "1/Session": ("session", {}),
    "1/Scene, shared across channels": ("scene", {"usage_group": "channels"}),
    "1/Scene per target": ("scene", {"usage_tracker": "counter"}),
    # an At-will talent whose second effect is limited tracks that effect (Todo 81, ruled 2026-12-21: a tracker wherever the text needs one)
    "At-will; special benefit 1/Session": ("session", {}), "At-will; secondary effect 1/Scene": ("scene", {}),
}
PER_TURN = {"1/Turn", "1/Round", "Once on each of your turns", "Once on your turn", "Once per turn", "At-will / 1/Turn"}
UNTRACKED_FIXED = {"Permanent", "At-will", "While channeling", "One personal construct", "One Workshop Wisp",
                   "Once per entity per Scene"}

def slug(s):
    return re.sub(r"[^a-z0-9]+", "_", s.lower().replace("’", "").replace("'", "")).strip("_")

# Composite Strain costs the rules author ruled storable as a plain amount (answer 1, 2026-12-09): (career key, talent key in the file) -> strain.
# Strain is one pool, so an "additional" cost is charged by the talent's own tracker box and sums with the base action or spell it adds to.
# The three that first needed a storage design are in the table too (2026-12-09): bioforged.tendon_drive (passive free, drag Maneuver 2 per attempt),
# combat_engineer.hijack_protocol (first round free, 1 per extension) and sigilbound.warded_advance (player sets 1-5 by raising the counter, 2 Ward Pool
# per use). Their counter fields are in COUNTER_RULED below. NOT in this table, by design: soul_forger.bonded_construct / workshop_wisp, which cost
# credits in Downtime, not Strain and (ruled 2026-12-09) get no Money Ledger hook. Those stay blank and flagged.
COMPOSITE_RULED = {
    ("codeweaver", "arc_thread_override"): "2",       # "2 Strain plus the spell's normal cost": the spell charges its own cost
    ("codeweaver", "cascade_override"): "2",          # "2 additional Strain"
    ("codeweaver", "command_injection"): "2",         # "2 additional Strain"
    ("dreamshaper", "layered_deception"): "1",        # "1 additional Strain"
    ("dreamshaper", "perfect_mask"): "2",             # "2 additional Strain"
    ("dreamshaper", "persistent_construct"): "2",     # "2 additional Strain"
    ("gravesinger", "corpse_channel"): "2",           # "2 additional Strain"
    ("gravesinger", "deep_siphon"): "2",              # "2 additional Strain"
    ("gravesinger", "lingering_weakness"): "1",       # "1 additional Strain"
    ("investigator", "preemptive_positioning"): "2",  # "2 additional Strain"
    ("investigator", "ready_before_it_breaks"): "1",  # "1 additional Strain"
    ("mindbender", "linked_suggestion"): "2",         # "2 additional Strain"
    ("bioforged", "tendon_drive"): "2",               # passive free; the drag Maneuver costs 2 per attempt, failure included (a per-attempt counter)
    ("combat_engineer", "hijack_protocol"): "1",      # first round free (usage_first_free), 1 per extension at the start of each turn
    ("sigilbound", "warded_advance"): "1",            # 1 per use; the player raises the counter to spend up to 5 (usage_max)
    ("soul_forger", "linked_restoration"): "2",       # "+2 Strain": adds 2 to Resonant Patch (4 total)
    ("spirit_warden", "shared_resolve"): "1d4",       # "1d4 additional Strain", only when upgrading Hold Your Ground; the passive is free
    ("stormweaver", "unbound_power"): "1d6",          # "1d6 additional Strain"
}

# Counter fields ruled 2026-12-09 for the three talents above (the tracker counter charges once per step; see Claude/career_usage_tracking_spec.md):
#   warded_advance: a counter with a ceiling of 5 (usage_max) and a Ward Pool that gains 2 per use (usage_pool), which the player lowers by hand
#   hijack_protocol: a counter whose first use is free (usage_first_free), each further step charging the 1 Strain of an extension
COUNTER_RULED = {
    ("combat_engineer", "hijack_protocol"): {"usage_tracker": "counter", "usage_first_free": True},
    ("sigilbound", "warded_advance"): {"usage_tracker": "counter", "usage_max": 5, "usage_pool": 2},
}

def strain_of(cost):
    """-> (strain string or None, composite flag)"""
    if cost == "None": return "", None
    m = re.fullmatch(r"(\d+) Strain", cost)
    if m: return m.group(1), None
    m = re.fullmatch(r"(\d+d\d+(?: ?\+ ?\d+d\d+| ?\+ ?\d+)?) Strain", cost)
    if m: return m.group(1).replace(" ", ""), None
    return None, cost

def prereq_of(req, tier, ckey_of):
    """-> dict of prerequisite / prerequisiteAll keys (talent keys) and prerequisiteAny, tier-count dropped only when a named talent makes it redundant"""
    out = {"prerequisite": ""}
    named, anys, mins = [], [], []
    for r in req["all"]:
        if "talent_id" in r: named.append(ckey_of(r["talent_id"]))
        elif "any" in r: anys.append([ckey_of(i["talent_id"]) for i in r["any"]])
        elif "minimum_owned_in_tier" in r: mins.append(r["minimum_owned_in_tier"])
        else: raise ValueError(f"unknown requirement {r}")
    if len(anys) > 1: raise ValueError("more than one any-list")
    if anys and named:
        out["prerequisite"] = anys[0]; out["prerequisiteAll"] = named
    elif anys: out["prerequisite"] = anys[0]
    elif len(named) == 1: out["prerequisite"] = named[0]
    elif len(named) > 1: out["prerequisiteAll"] = named
    # A tier count is redundant only when a named talent in the tier below already satisfies it. With nothing
    # named ("Any Tier N Talent") the count IS the prerequisite.
    if not named and not anys and mins:
        m = mins[0]
        out["prerequisiteAny"] = {"tier": m["tier"], "count": m["count"]}
    return out

result = {}
for c in trees["careers"]:
    ck = CAREER_KEY_OVERRIDE.get(slug(c["name"]), slug(c["name"]))
    ckey_of = lambda tid, ck=ck: KEEP_SHEET_KEY.get((ck, tid.split(".")[-1]), tid.split(".")[-1])
    talents = {}
    for tier in c["tiers"]:
        for x in tier["talents"]:
            key = ckey_of(x["id"])
            flags = []
            act = x["activation"]
            eco = ECONOMY.get(act) or ODD_ECONOMY.get(act)
            if act in ODD_ECONOMY: flags.append(f"economy '{act}' needs a talentTypeMap entry")
            strain, comp = strain_of(x["cost"])
            if comp and (ck, key) in COMPOSITE_RULED:
                strain = COMPOSITE_RULED[(ck, key)]
                flags.append(f"composite Strain ruled 2026-12-09: '{comp}' stored as {strain!r}")
                comp = None
            if comp: flags.append(f"composite Strain: {comp}")
            u = x["usage"]; ul, extra = "", {}
            if u in USAGE: ul, extra = USAGE[u]
            elif u in PER_TURN:
                if strain not in ("", None) or comp:
                    ul, extra = "scene", {"usage_tracker": "counter"}
                    flags.append(f"per-turn usage '{u}' with Strain: counter")
                else: flags.append(f"per-turn usage '{u}' without Strain: untracked")
            elif u in UNTRACKED_FIXED:
                if u == "At-will" and (strain not in ("", None) or comp):
                    ul, extra = "scene", {"usage_tracker": "counter"}
                    flags.append("At-will with Strain: counter")
                elif u not in ("At-will", "Permanent"): flags.append(f"usage '{u}': untracked (ruling 1)")
            else: flags.append(f"unmapped usage '{u}'")
            if (ck, key) in COUNTER_RULED:
                extra = {**extra, **COUNTER_RULED[(ck, key)]}
                flags.append(f"counter fields ruled 2026-12-09: {COUNTER_RULED[(ck, key)]}")
            t = {"tier": x["tier"], "cost": x["xp_cost"], "capstone": bool(x["is_capstone"]),
                 "economy": eco, "strain": strain, "usage_limit": ul, **extra,
                 "source_usage": u, "source_cost": x["cost"], "source_activation": act, "source_tags": x["tags"]}
            t.update(prereq_of(x["prerequisites"]["requirements"], x["tier"], ckey_of))
            t["name"] = x["name"]; t["flags"] = flags
            old = [a for (cc, a), b in RENAMES.items() if cc == ck and b == key]
            if old: t["renamed_from"] = old[0]
            talents[key] = t
    result[ck] = {"name": c["name"], "category": c["category"], "talents": talents}
json.dump(result, open(sys.argv[3], "w", encoding="utf8"), indent=1, ensure_ascii=False)
print(sum(len(v["talents"]) for v in result.values()), "talents mapped for", len(result), "careers")
