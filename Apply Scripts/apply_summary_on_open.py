#!/usr/bin/env python3
"""Commit 4: the Career Talents Skill Summary and the Racial Talents summaries are recomputed on every sheet open.

usage: python3 -I apply_summary_on_open.py <in_dir> <out_dir>

Pin-checked on the commit 3 build. The two summary builders were anonymous handlers passed straight to on(), so only a
talent change could run them. Each is now assigned to a module-level variable (careerTalentSummaryRecalc,
talentSummaryRecalc) and registered from it, and afterAllSets calls both. No new named function: the handler bodies are
unchanged. CRLF-safe; every replacement asserts its occurrence count."""
import hashlib, os, sys
PIN = "28dea5aa148f686b"
def die(m): print("ABORT:", m); sys.exit(1)
inp, out = sys.argv[1:3]
raw = open(os.path.join(inp, "ghost_of_arcadia.html"), "rb").read()
if hashlib.sha256(raw).hexdigest()[:16] != PIN: die("input is not the pinned commit 3 build")
s = raw.decode("utf-8")
def rep(old, new, n=1):
    global s
    c = s.count(old)
    if c != n: die(f"expected {n} of {old[:70]!r}, found {c}")
    s = s.replace(old, new)
CR = "\r\n"
# career summary
rep("const registerCareerTalentSummaryWatcher = () => {",
    "let careerTalentSummaryRecalc = null;\t/* the career summary handler; afterAllSets calls it so a stored character is current on open */" + CR + CR + "const registerCareerTalentSummaryWatcher = () => {")
rep('  on(allChangeEvents.join(" "), function () {' + CR + '    getAttrs(["primary_career"], function (values) {',
    '  careerTalentSummaryRecalc = function () {' + CR + '    getAttrs(["primary_career"], function (values) {')
rep("            career_skill_summary: careerSkillSummary" + CR + "          });" + CR + "        });" + CR + "      });" + CR + "    });" + CR + "  });" + CR + "};",
    "            career_skill_summary: careerSkillSummary" + CR + "          });" + CR + "        });" + CR + "      });" + CR + "    });" + CR + "  };" + CR + '  on(allChangeEvents.join(" "), careerTalentSummaryRecalc);' + CR + "};")
# racial summary
rep("function registerTalentSummaryWatcher(race) {",
    "let talentSummaryRecalc = null;\t/* the racial talent summary handler; afterAllSets calls it so a stored character is current on open */" + CR + CR + "function registerTalentSummaryWatcher(race) {")
rep('  on(allChangeEvents.join(" "), function () {' + CR + '    getAttrs(["showracials"], function (values) {',
    '  talentSummaryRecalc = function () {' + CR + '    getAttrs(["showracials"], function (values) {')
rep("          racial_skill_summary: racialSkillSummary," + CR + "        });" + CR + "      });" + CR + "    });" + CR + "  });" + CR + CR + "  talentSummaryRegistered.add(race);",
    "          racial_skill_summary: racialSkillSummary," + CR + "        });" + CR + "      });" + CR + "    });" + CR + "  };" + CR + '  on(allChangeEvents.join(" "), talentSummaryRecalc);' + CR + CR + "  talentSummaryRegistered.add(race);")
# afterAllSets
rep("\t\trecalcFlawSummary();" + CR,
    "\t\trecalcFlawSummary();" + CR +
    "\t\tif (careerTalentSummaryRecalc) careerTalentSummaryRecalc();\t/* on-open refresh: career_skill_summary is written only by the talent change handler, so a stored" + CR +
    "\t\t\t\t\t\t\t\t\t\t\t\t\t   character kept an out-of-date summary until a talent was toggled (seen 2026-12-07 after the affected_skill fix) */" + CR +
    "\t\tif (talentSummaryRecalc) talentSummaryRecalc();\t\t\t\t/* same for talent_summary and racial_skill_summary */" + CR)
os.makedirs(out, exist_ok=True)
for f in os.listdir(inp):
    if f != "ghost_of_arcadia.html": open(os.path.join(out, f), "wb").write(open(os.path.join(inp, f), "rb").read())
open(os.path.join(out, "ghost_of_arcadia.html"), "wb").write(s.encode("utf-8"))
print("OK", hashlib.sha256(s.encode()).hexdigest()[:16])
