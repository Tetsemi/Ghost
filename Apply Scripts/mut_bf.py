import sys, re, os, shutil
src, outroot = sys.argv[1], sys.argv[2]
raw = open(os.path.join(src, "ghost_of_arcadia.html"), newline="").read()
def block(h, key):
    a = h.index(f"\r\n\t\t\t{key}: {{\r\n", h.index("\r\n\tbioforged: {\r\n")); b = h.index("\r\n\t\t\t}", a); return a, b
def mut(name, fn):
    h = fn(raw); assert h != raw, name
    d = os.path.join(outroot, name); os.makedirs(d, exist_ok=True)
    for f in ("ghost_of_arcadia.css", "translation.json"): shutil.copy(os.path.join(src, f), d)
    open(os.path.join(d, "ghost_of_arcadia.html"), "w", newline="").write(h)
def edit(key, old, new):
    def f(h):
        a, b = block(h, key); blk = h[a:b]; assert blk.count(old) == 1, (key, old); return h[:a] + blk.replace(old, new) + h[b:]
    return f
mut("perfected_gate_old", edit("perfected_fleshcraft", 'prerequisite: "wounding_shapes"', 'prerequisite: "fleshcraft_blades"'))
mut("anchor_response_wrong_gate", edit("anchor_response", 'prerequisite: "load_bearing_frame"', 'prerequisite: "folding_frame"'))
mut("wounding_no_counter", edit("wounding_shapes", 'usage_tracker: "counter",', ''))
mut("tendon_strain_filled", edit("tendon_drive", 'strain: ""', 'strain: "2"'))
mut("bulwark_session", edit("living_bulwark", 'usage_limit: "scene"', 'usage_limit: "session"'))
mut("tendon_economy_plain", edit("tendon_drive", 'economy: "passive_maneuver"', 'economy: "maneuver"'))
def drop_retired(h):
    a = h.index("\r\n\t\tretired_talents: {\r\n", h.index("\r\n\tbioforged: {\r\n")); m = re.compile(r"\r\n\t\t\tadaptive_apex: \{[^\r]*\},?").search(h, a); assert m
    return h[:m.start()] + h[m.end():]
mut("retired_missing_adaptive_apex", drop_retired)
print("mutants written")
