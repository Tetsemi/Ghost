#!/usr/bin/env python3
"""Per-open cost: once-per-session guards for the three manual registrars, per-character calls out of the
once-only bootstrap, and a trace-gated open timer. Pin-checked, CRLF-safe. Usage: apply_open_perf.py in.html out.html [--init-reset]"""
import sys
src, dst = sys.argv[1], sys.argv[2]
init_reset = "--init-reset" in sys.argv
s = open(src, encoding="utf8", newline="").read()
assert "\r\n" in s and s.count("\n") == s.count("\r\n"), "expected pure CRLF"
def rep(old, new, n=1):
    global s
    old = old.replace("\n", "\r\n"); new = new.replace("\n", "\r\n")
    assert s.count(old) == n, (s.count(old), old[:70])
    s = s.replace(old, new)

# 1. module flags, beside the other once-only guards
rep("let careerWatcherInitialized = false;\n",
    "let careerWatcherInitialized = false;\n"
    "let grenadeManualWatchersRegistered = false;\n"
    "let vehicleManualWatchersRegistered = false;\n"
    "let weaponManualWatchersRegistered = false;\n")
# timer state beside sheetInitComplete
rep("let sheetInitComplete = false;\n",
    "let sheetInitComplete = false;\n"
    "let sheetOpenCount = 0;\n"
    "let sheetOpenStart = 0;\n")

# 2. guards
GUARD = ("\t/* Registers handlers only; nothing here is per-character. The sandbox keeps one worker alive across\n"
         "\t   sheets, so without this every open stacked another copy of every handler below. */\n"
         "\tif (%s) return;\n\t%s = true;\n\n")
for fn, flag, first in (
    ("registerWeaponManualWatchers", "weaponManualWatchersRegistered", "\tconst S = \"repeating_weaponmanual\";\n"),
    ("registerGrenadeManualWatchers", "grenadeManualWatchersRegistered", "\tconst S = \"repeating_grenademanual\";\n"),
    ("registerVehicleManualWatchers", "vehicleManualWatchersRegistered", "\tconst S  = \"repeating_vehiclemanual\";\n")):
    rep("const %s = () => {\n%s" % (fn, first), "const %s = () => {\n%s%s" % (fn, GUARD % (flag, flag), first))

# 3. per-character calls out of the bootstrap, into afterAllSets
rep("\tregisterTrainedSkillsSummaryWatcher();\n  updateTrainedSkillsSummary();\n".replace("\t","  ",1) if False else "  registerTrainedSkillsSummaryWatcher();\n  updateTrainedSkillsSummary();\n",
    "  registerTrainedSkillsSummaryWatcher();\n")
rep("  registerBackgroundLockDropdownWatcher();\n  hydrateCareerPrereqText();\n};\n",
    "  registerBackgroundLockDropdownWatcher();\n};\n")
rep("\t\trefreshCareersOnOpen();",
    "\t\tupdateTrainedSkillsSummary();\t/* per character: the bootstrap runs once per worker session, so only the first character got this */\n"
    "\t\thydrateCareerPrereqText();\t\t/* per character: same, a later character never received its _prereq_text attrs */\n"
    "\t\trefreshCareersOnOpen();")

# 4. open timer, trace-gated
rep("const initializeSheetOnOpen = (eventInfo) => {\n",
    "const initializeSheetOnOpen = (eventInfo) => {\n"
    "  sheetOpenCount++;\n"
    "  sheetOpenStart = Date.now();\n" + ("  sheetInitComplete = false;\t/* each open is its own init cascade */\n" if init_reset else ""))
rep("\t    const afterAllSets = () => {\n".replace("\t    ","    ") if False else "    const afterAllSets = () => {\n",
    "    const afterAllSets = () => {\n"
    "\t\tif (debug_on_trace) console.log(`[perf] open #${sheetOpenCount} afterAllSets reached +${Date.now() - sheetOpenStart}ms`);\n")
rep("\t\t\tif (debug_on_trace) console.log(\"[initializeSheetOnOpen] Done\");\n",
    "\t\t\tif (debug_on_trace) console.log(\"[initializeSheetOnOpen] Done\");\n"
    "\t\t\tif (debug_on_trace) console.log(`[perf] open #${sheetOpenCount} done +${Date.now() - sheetOpenStart}ms`);\n")
open(dst, "w", encoding="utf8", newline="").write(s)
print("ok", dst, "init_reset" if init_reset else "")
