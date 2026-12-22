#!/usr/bin/env python3
"""Store the 15 composite Strain costs the rules author ruled storable (answer 1, 2026-12-09). Pin-checked, CRLF-safe.
usage: python3 -I apply_composite_strain.py <in_dir> <out_dir>
Reads ghost_of_arcadia.html from <in_dir>, writes it to <out_dir> with ONLY these changes:
  - each of the 15 talents' `strain: ""` becomes its ruled amount (the table below, which gen_career_trees.COMPOSITE_RULED must equal);
  - the `source:` line of each of the 8 careers that hold one of them becomes version 3.261209 / date 2026-12-09. The edit is to a nested talent, so
    the parent career's stamp carries it, and it is a direct author ruling, so the stamp takes the ruling date with the major version unchanged.
Not touched, on purpose: combat_engineer.hijack_protocol, bioforged.tendon_drive and sigilbound.warded_advance (a storage design the author has not been
asked about yet) and soul_forger.bonded_construct / workshop_wisp (credits in Downtime, not Strain). They stay blank.
Pin = sha256 of the LF-normalised html, so the script accepts an LF or CRLF working copy and writes back the line endings it read. Every replacement
asserts its match count, and each target talent must currently hold a blank strain, so a file this script was not written against aborts instead of being
rewritten."""
import hashlib, os, re, sys

IN, OUT = sys.argv[1:3]
PIN = "4e8589bb9664dafe"
OLD_SOURCE = 'source: { doc: "careers-u", version: "3.261101", date: "2026-11-01", section: "careers-u" }'
NEW_SOURCE = 'source: { doc: "careers-u", version: "3.261209", date: "2026-12-09", section: "careers-u" }'
RULED = {
    ("codeweaver", "arc_thread_override"): "2",
    ("codeweaver", "cascade_override"): "2",
    ("codeweaver", "command_injection"): "2",
    ("dreamshaper", "layered_deception"): "1",
    ("dreamshaper", "perfect_mask"): "2",
    ("dreamshaper", "persistent_construct"): "2",
    ("gravesinger", "corpse_channel"): "2",
    ("gravesinger", "deep_siphon"): "2",
    ("gravesinger", "lingering_weakness"): "1",
    ("investigator", "preemptive_positioning"): "2",
    ("investigator", "ready_before_it_breaks"): "1",
    ("mindbender", "linked_suggestion"): "2",
    ("soul_forger", "linked_restoration"): "2",
    ("spirit_warden", "shared_resolve"): "1d4",
    ("stormweaver", "unbound_power"): "1d6",
}
HELD = [("combat_engineer", "hijack_protocol"), ("bioforged", "tendon_drive"), ("sigilbound", "warded_advance"),
        ("soul_forger", "bonded_construct"), ("soul_forger", "workshop_wisp")]

raw = open(os.path.join(IN, "ghost_of_arcadia.html"), "r", encoding="utf8", newline="").read()
crlf = "\r\n" in raw
assert (raw.count("\r\n") == raw.count("\n")) if crlf else ("\r" not in raw), "mixed line endings"
html = raw.replace("\r\n", "\n")
assert hashlib.sha256(html.encode()).hexdigest().startswith(PIN), "html pin"

start = html.index("const careerDataMap = {")
end = html.index("\n};\n", start)
cdm = html[start:end]

def career_span(ck, text=None):
    text = cdm if text is None else text          # spans are re-measured on the CURRENT text: earlier edits change lengths
    m = re.search(r"\n\t%s: \{\n" % re.escape(ck), text)
    assert m, f"career {ck} not found"
    nxt = re.search(r"\n\t[a-z_]+: \{\n", text[m.end():])
    return m.start(), m.end() + (nxt.start() if nxt else len(text) - m.end())

def talent_span(block, tk):
    ms = list(re.finditer(r"\n\t\t\t%s: \{\n" % re.escape(tk), block))
    assert len(ms) == 1, f"talent {tk}: {len(ms)} entries"
    close = block.index("\n\t\t\t}", ms[0].end())
    return ms[0].start(), close

def strain_line(block):
    return re.search(r'\n\t\t\t\tstrain: "([^"]*)",', block)

# the held talents are asserted to still be blank BEFORE anything is changed, so a drift in them is caught here
for ck, tk in HELD:
    a, b = career_span(ck); blk = cdm[a:b]; ta, tb = talent_span(blk, tk)
    m = strain_line(blk[ta:tb]); assert m and m.group(1) == "", f"held talent {ck}.{tk} is not blank: {m and m.group(1)!r}"

new = cdm
for ck in sorted({c for c, _ in RULED}):
    a, b = career_span(ck, new)
    blk = new[a:b]
    for (c, tk), val in RULED.items():
        if c != ck: continue
        ta, tb = talent_span(blk, tk)
        tblk = blk[ta:tb]
        m = strain_line(tblk)
        assert m, f"{ck}.{tk}: no strain line"
        assert m.group(1) == "", f"{ck}.{tk}: strain is already {m.group(1)!r}"
        tblk = tblk[:m.start()] + f'\n\t\t\t\tstrain: "{val}",' + tblk[m.end():]
        blk = blk[:ta] + tblk + blk[tb:]
    assert blk.count(OLD_SOURCE) == 1, f"{ck}: source line not found exactly once"
    blk = blk.replace(OLD_SOURCE, NEW_SOURCE)
    new = new[:a] + blk + new[b:]

out = html[:start] + new + html[end:]
assert out.count('strain: "') == html.count('strain: "'), "strain line count changed"
changed = [(i, l) for i, l in enumerate(zip(html.split("\n"), out.split("\n"))) if l[0] != l[1]]
assert len(out.split("\n")) == len(html.split("\n")), "line count changed"
assert len(changed) == len(RULED) + len({c for c, _ in RULED}), f"unexpected number of changed lines: {len(changed)}"
os.makedirs(OUT, exist_ok=True)
open(os.path.join(OUT, "ghost_of_arcadia.html"), "w", encoding="utf8", newline="").write(out.replace("\n", "\r\n") if crlf else out)
print(f"ok: {len(RULED)} strain values set in {len({c for c, _ in RULED})} careers; {len(changed)} lines changed; held and untouched: {len(HELD)}")
