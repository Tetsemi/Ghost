import sys, re, os, shutil
src, outroot = sys.argv[1], sys.argv[2]
raw = open(os.path.join(src, "ghost_of_arcadia.html"), newline="").read()
def block(h, key):
    a = h.index(f"\r\n\t\t\t{key}: {{\r\n", h.index("\r\n\tarcane_gunslinger: {\r\n")); b = h.index("\r\n\t\t\t}", a); return a, b
def mut(name, fn):
    h = fn(raw); assert h != raw, name
    d = os.path.join(outroot, name); os.makedirs(d, exist_ok=True)
    for f in ("ghost_of_arcadia.css", "translation.json"): shutil.copy(os.path.join(src, f), d)
    open(os.path.join(d, "ghost_of_arcadia.html"), "w", newline="").write(h)
def edit(key, old, new):
    def f(h):
        a, b = block(h, key); blk = h[a:b]; assert blk.count(old) == 1, (key, old); return h[:a] + blk.replace(old, new) + h[b:]
    return f
mut("chain_prereq_old", edit("chain_shot", 'prerequisite: "disruptive_round"', 'prerequisite: ["disruptive_round", "ward_piercing_round"]'))
mut("anchor_prereq_old", edit("anchor_shot", 'prerequisite: "binding_mark"', 'prerequisite: "phase_pin"'))
mut("flicker_prereq_old", edit("flicker_ward", 'prerequisite: ["sighting_mark", "close_quarters_attunement"]', 'prerequisite: "spellmark"'))
mut("ward_piercing_no_counter", edit("ward_piercing_round", 'usage_tracker: "counter",', ''))
mut("anchor_session", edit("anchor_shot", 'usage_limit: "scene"', 'usage_limit: "session"'))
def drop_retired(h):
    a = h.index("\r\n\t\tretired_talents: {\r\n", h.index("\r\n\tarcane_gunslinger: {\r\n")); m = re.compile(r"\r\n\t\t\tspellmark: \{[^\r]*\},?").search(h, a); assert m
    return h[:m.start()] + h[m.end():]
mut("retired_missing_spellmark", drop_retired)
print("mutants written")
