import sys, re, os, shutil
src, outroot = sys.argv[1], sys.argv[2]
raw = open(os.path.join(src, "ghost_of_arcadia.html"), newline="").read()
def block(h, key):
    a = h.index(f"\r\n\t\t\t{key}: {{\r\n", h.index("\r\n\tveil_dancer: {\r\n")); b = h.index("\r\n\t\t\t}", a); return a, b
def mut(name, fn):
    h = fn(raw); assert h != raw, name
    d = os.path.join(outroot, name); os.makedirs(d, exist_ok=True)
    for f in ("ghost_of_arcadia.css", "translation.json"): shutil.copy(os.path.join(src, f), d)
    open(os.path.join(d, "ghost_of_arcadia.html"), "w", newline="").write(h)
def edit(key, old, new):
    def f(h):
        a, b = block(h, key); blk = h[a:b]; assert blk.count(old) == 1, (key, old); return h[:a] + blk.replace(old, new) + h[b:]
    return f
mut("impossible_prereq_old", edit("impossible_footing", 'prerequisite: "soft_landing"', 'prerequisite: "turn_the_rush"'))
mut("slip_cost_old", edit("slip_inside_the_strike", "cost: 10", "cost: 5"))
mut("zero_prereq_old", edit("zero_point_mastery", 'prerequisite: "borrowed_horizon"', 'prerequisite: "impossible_footing"'))
mut("reading_no_scene", edit("reading_the_weight", 'usage_limit: "scene"', 'usage_limit: ""'))
def drop_retired(h):
    a = h.index("\r\n\t\tretired_talents: {\r\n", h.index("\r\n\tveil_dancer: {\r\n")); m = re.compile(r"\r\n\t\t\tveilstep: \{[^\r]*\},?").search(h, a); assert m
    return h[:m.start()] + h[m.end():]
mut("retired_missing_veilstep", drop_retired)
print("mutants written")
