import os, shutil, subprocess, sys
W = "/home/claude/work/build"
raw = open(f"{W}/ghost_of_arcadia.html", newline="").read()
MUTS = {
 "ceiling_removed": ("if (ceiling > 0 && next > ceiling) {", "if (false) {"),
 "pool_add_not_multiplied": ("poolAdd: perUse * (next - prev)", "poolAdd: perUse"),
 "free_flag_dropped": ("tickedTalent.usage_first_free === true ? { free: true } : {}", "{}"),
 "free_ignored_in_handler": ("|| freeUse) {", ") {"),
 "pool_cap_removed": ("if (next > prev && next > granted) {", "if (false) {"),
 "pool_not_reset_on_tick": ('resets[`${source}_pool`] = "0"; resets[`${source}_pool_granted`] = "0";', 'resets[`${source}_pool_granted`] = "0";'),
 "granted_not_reset_on_tick": ('resets[`${source}_pool_granted`] = "0";', ''),
 "pool_off_the_event_list": (", ...trackerPoolAttrs.map(a => `${a}_pool`)]", "]"),
 "ceiling_writes_wrong_value": ("setAttrs({ [source]: String(prev) }, { silent: true });\n      return;\n    }\n    const perUse", "setAttrs({ [source]: String(next) }, { silent: true });\n      return;\n    }\n    const perUse"),
 "pool_added_when_blocked": ("      if (poolAttr && poolAdd > 0) {\n        // `<pool>_granted`", "      if (false) {\n        // `<pool>_granted`"),
 "unticked_pool_kept": ('if (perUse > 0) { resets[`${source}_pool`] = "0";', 'if (perUse > 0 && ticked) { resets[`${source}_pool`] = "0";'),
 "granted_not_added": ("[`${poolAttr}_granted`]: String((parseInt(pv[`${poolAttr}_granted`], 10) || 0) + poolAdd),", "[`${poolAttr}_granted`]: String(parseInt(pv[`${poolAttr}_granted`], 10) || 0),"),
}
ok = True
for name, (a, b) in MUTS.items():
    assert raw.count(a) == 1, (name, raw.count(a))
    d = f"/tmp/mp_{name}"; shutil.rmtree(d, ignore_errors=True); os.makedirs(d)
    open(f"{d}/ghost_of_arcadia.html", "w", newline="").write(raw.replace(a, b))
    for f in ("ghost_of_arcadia.css", "translation.json"): shutil.copy(f"{W}/{f}", d)
    assert open(f"{d}/ghost_of_arcadia.html", newline="").read() != raw, "mutation took no effect"
    r = subprocess.run(["node", f"{W}/Check Scripts/test_counter_pool.js", f"{d}/ghost_of_arcadia.html"], capture_output=True, text=True)
    caught = r.returncode == 1 and "FAIL" in r.stdout
    print(("caught  " if caught else "MISSED  ") + name + ("" if caught else "  <<<<"), "|", (r.stdout.strip().splitlines() + [""])[1][:110] if caught else r.stdout[:100])
    ok &= caught
sys.exit(0 if ok else 1)
