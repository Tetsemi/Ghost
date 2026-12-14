import sys, re, os, shutil
src, outroot = sys.argv[1], sys.argv[2]
raw = open(os.path.join(src, "ghost_of_arcadia.html"), newline="").read()
def block(h, key):
    a = h.index(f"\r\n\t\t\t{key}: {{\r\n", h.index("\r\n\thexbreaker: {\r\n")); b = h.index("\r\n\t\t\t}", a); return a, b
def mut(name, fn):
    h = fn(raw); assert h != raw, name
    d = os.path.join(outroot, name); os.makedirs(d, exist_ok=True)
    for f in ("ghost_of_arcadia.css", "translation.json"): shutil.copy(os.path.join(src, f), d)
    open(os.path.join(d, "ghost_of_arcadia.html"), "w", newline="").write(h)
def edit(key, old, new):
    def f(h):
        a, b = block(h, key); blk = h[a:b]; assert blk.count(old) == 1, (key, old); return h[:a] + blk.replace(old, new) + h[b:]
    return f
mut("disrupting_blow_one_name", edit("disrupting_blow", 'prerequisite: ["false_edge", "veil_temper"]', 'prerequisite: "veil_temper"'))
mut("shared_guard_wrong_gate", edit("shared_guard", 'prerequisite: "close_in_guard"', 'prerequisite: "slipstream_cut"'))
mut("veil_temper_no_counter", edit("veil_temper", 'usage_tracker: "counter",', ''))
mut("charged_temper_strain_filled", edit("charged_temper", 'strain: ""', 'strain: "3"'))
mut("dancing_weapon_scene", edit("dancing_weapon", 'usage_limit: "session"', 'usage_limit: "scene"'))
mut("phantom_flurry_tag_form", edit("phantom_flurry", 'tag: "infuse"', 'tag: "form"'))
mut("close_in_guard_changed", edit("close_in_guard", 'strain: "1"', 'strain: "2"'))
def drop_retired(h):
    a = h.index("\r\n\t\tretired_talents: {\r\n", h.index("\r\n\thexbreaker: {\r\n")); m = re.compile(r"\r\n\t\t\tpress_the_fault: \{[^\r]*\},?").search(h, a); assert m
    return h[:m.start()] + h[m.end():]
mut("retired_missing_press_the_fault", drop_retired)
def old_name(h): return h.replace('\n\t\tname: "Bladeweaver",'.replace("\n","\r\n"), '\r\n\t\tname: "Hexbreaker",', 1)
mut("name_not_renamed", old_name)
print("mutants written")
