#!/usr/bin/env python3
"""Finer [perf] marks inside the pre-afterAllSets window of initializeSheetOnOpen (trace-gated, no behaviour change).
Usage: apply_open_marks.py in.html out.html"""
import sys
s = open(sys.argv[1], encoding="utf8", newline="").read()
assert s.count("\n") == s.count("\r\n")
def rep(old, new):
    global s
    old = old.replace("\n", "\r\n"); new = new.replace("\n", "\r\n")
    assert s.count(old) == 1, (s.count(old), old[:70]); s = s.replace(old, new)
rep("let sheetOpenStart = 0;\n",
    "let sheetOpenStart = 0;\n"
    "const perfMark = (label) => { if (debug_on_trace) console.log(`[perf] open #${sheetOpenCount} ${label} +${Date.now() - sheetOpenStart}ms`); };\n")
rep("\t\tif (debug_on_trace) console.log(`[perf] open #${sheetOpenCount} afterAllSets reached +${Date.now() - sheetOpenStart}ms`);\n",
    "\t\tperfMark(\"afterAllSets reached\");\n")
rep("\t\t\tif (debug_on_trace) console.log(`[perf] open #${sheetOpenCount} done +${Date.now() - sheetOpenStart}ms`);\n",
    "\t\t\tperfMark(\"done\");\n")
rep("  bootstrapGlobalWatchersOnce();\n\n  // Read the minimal “open context”\n  getAttrs([\"showracials\"",
    "  bootstrapGlobalWatchersOnce();\n  perfMark(\"bootstrap returned\");\n\n  // Read the minimal “open context”\n  getAttrs([\"showracials\"")
rep("\"background_choice\", \"awakened\"], (values) => {\n",
    "\"background_choice\", \"awakened\"], (values) => {\n    perfMark(\"open-context getAttrs returned\");\n")
rep("      setAttrs(silentInit, { silent: true }, () => {\n        if (hasNormal) setAttrs(normalUpdates, afterAllSets);\n",
    "      setAttrs(silentInit, { silent: true }, () => {\n        perfMark(\"silent setAttrs committed\");\n        if (hasNormal) setAttrs(normalUpdates, () => { perfMark(\"normal setAttrs committed\"); afterAllSets(); });\n")
open(sys.argv[2], "w", encoding="utf8", newline="").write(s); print("ok")
