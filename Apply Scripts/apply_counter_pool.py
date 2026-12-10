#!/usr/bin/env python3
"""Store the three talents that needed a counter design (2026-12-09): Hijack Protocol, Tendon Drive and Warded Advance. Pin-checked, CRLF-safe.
usage: python3 -I apply_counter_pool.py <in_dir> <out_dir>
Writes ghost_of_arcadia.html to <out_dir> with ONLY these changes (the worker change that reads the new fields is a plain diff, not done here, so the pin
is the html AFTER that worker change):
  - combat_engineer.hijack_protocol: strain "1", usage_tracker "counter", usage_first_free true (first round free, 1 per extension);
  - bioforged.tendon_drive: strain "2" (it was already a counter);
  - sigilbound.warded_advance: strain "1", usage_tracker "counter", usage_max 5, usage_pool 2;
  - their three Tracker rows gain the counter input (Hijack, Warded) and the pool label and input (Warded), and the header and INDEX lines say counter;
  - the three careers' `source:` stamps become 3.261209 / 2026-12-09 (a nested edit stamped at the parent with the ruling date).
Every replacement asserts its match count; each target must currently hold a blank strain, so a file this was not written against aborts."""
import hashlib, os, re, sys

IN, OUT = sys.argv[1:3]
PIN = "6eb4ce8a6f99856a"
OLD_SOURCE = 'source: { doc: "careers-u", version: "3.261101", date: "2026-11-01", section: "careers-u" }'
NEW_SOURCE = 'source: { doc: "careers-u", version: "3.261209", date: "2026-12-09", section: "careers-u" }'
# (career, talent): (strain, extra fields written after usage_limit/usage_tracker in FIELD_ORDER, cadence, xp cost, display name)
DATA = {
    ("combat_engineer", "hijack_protocol"): ("1", ['usage_tracker: "counter"', "usage_first_free: true"], "session", 20, "Hijack Protocol", False),
    ("bioforged", "tendon_drive"):          ("2", [], "scene", 30, "Tendon Drive", False),
    ("sigilbound", "warded_advance"):       ("1", ['usage_tracker: "counter"', "usage_max: 5", "usage_pool: 2"], "scene", 10, "Warded Advance", True),
}

raw = open(os.path.join(IN, "ghost_of_arcadia.html"), "r", encoding="utf8", newline="").read()
crlf = "\r\n" in raw
assert (raw.count("\r\n") == raw.count("\n")) if crlf else ("\r" not in raw), "mixed line endings"
html = raw.replace("\r\n", "\n")
assert hashlib.sha256(html.encode()).hexdigest().startswith(PIN), "html pin"

start = html.index("const careerDataMap = {")
end = html.index("\n};\n", start)
cdm = html[start:end]

def career_span(ck, text):
    m = re.search(r"\n\t%s: \{\n" % re.escape(ck), text)
    assert m, f"career {ck} not found"
    nxt = re.search(r"\n\t[a-z_]+: \{\n", text[m.end():])
    return m.start(), m.end() + (nxt.start() if nxt else len(text) - m.end())

new = cdm
for ck in sorted({c for c, _ in DATA}):
    a, b = career_span(ck, new)
    blk = new[a:b]
    for (c, tk), (strain, extra, cad, xp, name, pool) in DATA.items():
        if c != ck: continue
        ms = list(re.finditer(r"\n\t\t\t%s: \{\n" % re.escape(tk), blk)); assert len(ms) == 1, f"{tk}: {len(ms)} entries"
        ta = ms[0].start(); tb = blk.index("\n\t\t\t}", ms[0].end())
        t = blk[ta:tb]
        assert t.count('\n\t\t\t\tstrain: ""') == 1, f"{ck}.{tk}: strain is not blank"
        t = t.replace('\n\t\t\t\tstrain: ""', f'\n\t\t\t\tstrain: "{strain}"')
        m = re.search(r'\n\t\t\t\tusage_limit: "%s",' % cad, t); assert m, f"{ck}.{tk}: usage_limit"
        has_tracker = '\n\t\t\t\tusage_tracker: "counter",' in t
        add = [e for e in extra if not (e.startswith("usage_tracker") and has_tracker)]
        if add: t = t[:m.end()] + "".join(f"\n\t\t\t\t{e}," for e in add) + t[m.end():]
        blk = blk[:ta] + t + blk[tb:]
    assert blk.count(OLD_SOURCE) == 1, f"{ck}: source line"
    blk = blk.replace(OLD_SOURCE, NEW_SOURCE)
    new = new[:a] + blk + new[b:]
out = html[:start] + new + html[end:]

def sub(text, old, newtxt):
    assert text.count(old) == 1, f"tracker edit target found {text.count(old)}x: {old[:90]}"
    return text.replace(old, newtxt)

T = "\t\t\t\t\t\t\t"
for (ck, tk), (strain, extra, cad, xp, name, pool) in DATA.items():
    c = f"career_{ck}_{tk}"
    # Tracker INDEX line and the row's header
    if tk != "tendon_drive":
        idx_old = f"\n{T}<!-- - {c} ({xp} XP, {cad}) -->\n"
        # the tracker INDEX is the one indented at the tracker depth (the talent list indents deeper)
        assert out.count(idx_old) == 1, f"{c}: tracker INDEX line found {out.count(idx_old)}x"
        out = out.replace(idx_old, f"\n{T}<!-- - {c} ({xp} XP, {cad}, counter) -->\n")
        hdr_old = f"cost: {xp} XP | cadence: {cad} | attrs: attr_show_{ck}_{tk}, attr_used_{cad}_{ck}_{tk} | i18n: {c}-u -->"
        out = sub(out, hdr_old, f"cost: {xp} XP | cadence: {cad} | tracker: counter | attrs: attr_show_{ck}_{tk}, attr_used_{cad}_{ck}_{tk} | i18n: {c}-u -->")
        label = f'{T}\t<span class="sheet-tracker-label" data-i18n="{c}-u"></span>\n{T}</div>'
        rows = f'{T}\t<span class="sheet-tracker-label" data-i18n="{c}-u"></span>\n{T}\t<input type="number" name="attr_used_{cad}_{ck}_{tk}_uses" class="sheet-tracker-counter" value="0" min="1" step="1"/>\n'
        if pool:
            rows += f'{T}\t<span class="sheet-tracker-pool-label" data-i18n="tracker_pool-u"></span>\n{T}\t<input type="number" name="attr_used_{cad}_{ck}_{tk}_pool" class="sheet-tracker-counter sheet-tracker-pool" value="0" min="0" step="1"/>\n'
        out = sub(out, label, rows + f"{T}</div>")

print(f"ok: {len(DATA)} talents set; line delta {len(out.split(chr(10))) - len(html.split(chr(10)))}")
os.makedirs(OUT, exist_ok=True)
open(os.path.join(OUT, "ghost_of_arcadia.html"), "w", encoding="utf8", newline="").write(out.replace("\n", "\r\n") if crlf else out)
