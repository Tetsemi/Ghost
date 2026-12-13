#!/usr/bin/env python3
"""Negative test for the spell-pick refund line (2026-12-13) in test_spell_migration.js (checks P2, P4, P9-P13, W7b).
Each mutant is ONE edit to the fixed sheet; the test must fail on it, and the failure must name an expected check.
Usage: python3 mut_spell_pick_refund.py <dir holding ghost_of_arcadia.html, ghost_of_arcadia.css, translation.json and Check Scripts/>"""
import os, re, shutil, subprocess, sys, tempfile
root = sys.argv[1] if len(sys.argv) > 1 else "."
html = open(os.path.join(root, "ghost_of_arcadia.html"), newline="").read()
TEST = os.path.join(root, "Check Scripts", "test_spell_migration.js")

M = [
 ("the watcher stops fetching the stored cost", ', prefix + "spellpreset_name_display_mdr", prefix + "spellpreset_xp_mdr"], (vals)', ', prefix + "spellpreset_name_display_mdr"], (vals)', "P9"),
 ("the watcher stops handing the cost on", ', parts[0], parts[1], vals[prefix + "spellpreset_xp_mdr"] || "");', ', parts[0], parts[1]);', "P9"),
 ("the refund is valued at the new catalog price", 'const refund = oldKey ? parseInt(oldXp, 10) : NaN;', 'const refund = oldKey ? parseInt(d.xp, 10) : NaN;', "P9"),
 ("a first pick can log a refund", 'const refund = oldKey ? parseInt(oldXp, 10) : NaN;', 'const refund = parseInt(oldXp, 10);', "P12"),
 ("a stored cost of 0 logs a refund", 'const refundText = refund > 0 ?', 'const refundText = refund >= 0 ?', "P11"),
 ("the refund is never logged", 'const refundText = refund > 0 ?', 'const refundText = false ?', "P9"),
 ("the word refunded is dropped", ' ${tr("changelog_detail_refunded-u")}${netText})`', '${netText})`', "P9"),
 ("the net is left out", 'const netText = isNaN(net) ? "" :', 'const netText = true ? "" :', "P9"),
 ("the net is worked out backwards", 'const net = parseInt(d.xp, 10) - refund;', 'const net = refund - parseInt(d.xp, 10);', "P9"),
 ("the net loses its plus sign", '${net > 0 ? "+" : ""}${net}', '${net}', "P9"),
 ("a net of 0 is printed with a plus", '${net > 0 ? "+" : ""}${net}', '${net >= 0 ? "+" : ""}${net}', "P14"),
 ("the word net is not looked up", '${tr("changelog_detail_net-u")} ${net', 'net ${net', "P14"),
 ("the refund comes before the new cost", '${changeLogCostText(d.xp)}${refundText}`', '${refundText}${changeLogCostText(d.xp)}`', "P9"),
 ("an unreadable or blank cost is read as 1", 'const refund = oldKey ? parseInt(oldXp, 10) : NaN;', 'const refund = oldKey ? (parseInt(oldXp, 10) || 1) : NaN;', "P11"),
]
def run(h, label, expect):
    d = tempfile.mkdtemp(); os.makedirs(os.path.join(d, "Check Scripts"))
    open(os.path.join(d, "ghost_of_arcadia.html"), "w", newline="").write(h)
    for f in ("translation.json", "ghost_of_arcadia.css"): shutil.copy(os.path.join(root, f), os.path.join(d, f))
    shutil.copy(TEST, os.path.join(d, "Check Scripts", "test_spell_migration.js"))
    r = subprocess.run(["node", os.path.join(d, "Check Scripts", "test_spell_migration.js"), os.path.join(d, "ghost_of_arcadia.html"), os.path.join(d, "ghost_of_arcadia.css")], capture_output=True, text=True)
    shutil.rmtree(d); out = r.stdout + r.stderr
    ok = r.returncode != 0 and re.search(r"^\s+" + re.escape(expect), out, re.M) is not None
    print(("CAUGHT " if ok else "MISSED ") + label + ("" if ok else "\n" + out[:500])); return ok
res = []
for name, pat, rep, exp in M:
    assert html.count(pat) == 1, (name, html.count(pat))
    res.append(run(html.replace(pat, rep), name, exp))
print("%d of %d mutants caught" % (sum(res), len(res))); sys.exit(0 if all(res) else 1)
