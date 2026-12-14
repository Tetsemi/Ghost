import sys, re, os, shutil
src, outroot = sys.argv[1], sys.argv[2]
rd = lambda f: open(os.path.join(src, f), newline="").read()
raw, css = rd("ghost_of_arcadia.html"), rd("ghost_of_arcadia.css")
def block(h, key):
    a = h.index(f"\r\n\t\t\t{key}: {{\r\n", h.index("\r\n\tsoul_forger: {\r\n")); b = h.index("\r\n\t\t\t}", a); return a, b
def mut(name, fn=None, cfn=None):
    h = fn(raw) if fn else raw; c = cfn(css) if cfn else css
    assert (h != raw) or (c != css), name
    d = os.path.join(outroot, name); os.makedirs(d, exist_ok=True)
    shutil.copy(os.path.join(src, "translation.json"), d)
    open(os.path.join(d, "ghost_of_arcadia.html"), "w", newline="").write(h); open(os.path.join(d, "ghost_of_arcadia.css"), "w", newline="").write(c)
def edit(key, old, new):
    def f(h):
        a, b = block(h, key); blk = h[a:b]; assert blk.count(old) == 1, (key, old); return h[:a] + blk.replace(old, new) + h[b:]
    return f
mut("borrowed_hands_as_or", edit("borrowed_hands", "prerequisiteAll:", "prerequisite:"))
mut("crew_signals_no_counter", edit("crew_signals", 'usage_tracker: "counter",', ''))
mut("battlefield_old_gate", edit("battlefield_reclamation", 'prerequisite: "emergency_restart"', 'prerequisite: "soulstitch"'))
mut("cathedral_old_strain", edit("cathedral_of_scrap", 'strain: "5"', 'strain: "1d8+2"'))
mut("wisp_still_action", edit("workshop_wisp", 'economy: "downtime_activity"', 'economy: "action"'))
mut("second_current_one_name", edit("second_current", 'prerequisite: ["wake_the_mechanism", "brace_the_frame"]', 'prerequisite: "wake_the_mechanism"'))
mut("linked_restoration_strain_filled", edit("linked_restoration", 'strain: ""', 'strain: "2"'))
mut("instinctive_partnership_scene", edit("instinctive_partnership", 'usage_limit: ""', 'usage_limit: "scene"'))
mut("masterwork_bond_scene", edit("masterwork_bond", 'usage_limit: "session"', 'usage_limit: "scene"'))
def drop_retired(h):
    a = h.index("\r\n\t\tretired_talents: {\r\n", h.index("\r\n\tsoul_forger: {\r\n")); m = re.compile(r"\r\n\t\t\tspirit_static: \{[^\r]*\},?").search(h, a); assert m
    return h[:m.start()] + h[m.end():]
mut("retired_missing_spirit_static", drop_retired)
def and_as_or(h):
    i = h.index("key: career_soul_forger_borrowed_hands |"); j = h.index('<span data-i18n="career_talent_and-u">and</span>', i)
    return h[:j] + '<span data-i18n="career_talent_or-u">or</span>' + h[j + len('<span data-i18n="career_talent_and-u">and</span>'):]
mut("and_span_shows_or", and_as_or)
def drop_uses(h):
    m = re.compile(r'\t+<input type="number" name="attr_used_scene_soul_forger_resonant_patch_uses"[^\r]*\r\n').search(h); assert m
    return h[:m.start()] + h[m.end():]
mut("tracker_counter_input_dropped", drop_uses)
def drop_css(c):
    m = re.compile(r'[^\r\n]*attr_show_soul_forger_crew_signals"\][^\r\n]*,\r\n').search(c); assert m
    return c[:m.start()] + c[m.end():]
mut("css_reveal_dropped", cfn=drop_css)
def old_tracker_header(h):
    return h.replace("<!-- Tracker Career Talent INDEX (scene) -->\r\n\t\t\t\t\t\t\t<!-- - career_soul_forger_", "<!-- Tracker INDEX: Soul Forger (scene) -->\r\n\t\t\t\t\t\t\t<!-- - career_soul_forger_", 1)
mut("tracker_header_old_style", old_tracker_header)
print("mutants written")
