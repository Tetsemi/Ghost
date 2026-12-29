#!/usr/bin/env python3
"""Negative tests for test_debug_output.js (Todo 163): each one-edit mutant must be caught.
Usage (repository root): python3 -I "Apply Scripts/mut_debug_output.py" """
import os, shutil, subprocess, sys, tempfile

H = "ghost_of_arcadia.html"
T = os.path.abspath("Check Scripts/test_debug_output.js")
MUTANTS = [
	("a watcher loses its entry line", 'dbgWatch(event, eventInfo);', ''),
	("a watcher's entry line names the wrong parameter", 'dbgWatch(event, eventInfo);', 'dbgWatch(event, info);'),
	("a bare console.log comes back", 'dbgTrace("safeGetAttrs", "Skipped: no active character");', 'console.log("[safeGetAttrs] Skipped: no active character");'),
	("a flag is read outside the helpers", 'dbgTrace("safeGetAttrs", "Skipped: no active character");', 'if (debug_on_trace) dbgTrace("safeGetAttrs", "Skipped: no active character");'),
	("an on-open function loses its Start line", '\tdbgStart("recalcMoneyLedger");\n', ''),
	("a handler passed by name loses its Start line", '\tdbgStart("recalcArmorTotals");\n', ''),
	("an on-open Start line carries another name", 'dbgStart("recalcMoneyLedger");', 'dbgStart("Money Ledger");'),
	("dbgStart ignores the master switch", 'const dbgStart = (name, ...more) => { if (debug_on && debug_on_trace)', 'const dbgStart = (name, ...more) => { if (debug_on_trace)'),
	("dbgValue prints under the trace flag", 'if (debug_on && debug_on_values) console.log(', 'if (debug_on && debug_on_trace) console.log('),
	("the perf timings fall under the master switch", 'const dbgPerf = (text) => { if (debug_on_perf)', 'const dbgPerf = (text) => { if (debug_on && debug_on_perf)'),
	("a line is named by a placeholder", 'dbgValue("selected_tab", "Clicked tab", tab);', 'dbgValue("watcher", "Clicked tab", tab);'),
	("the watcher line prints every event", 'console.log(`[${evs[0]}${evs.length > 1 ? " …" : ""}]`', 'console.log(`[${evs.join(" ")}]`'),
]
bad = 0
for name, old, new in MUTANTS:
	d = tempfile.mkdtemp()
	shutil.copy(H, d)
	p = os.path.join(d, H)
	s = open(p, encoding="utf-8", newline="").read().replace("\r\n", "\n")
	if s.count(old) != 1:
		print("MUTANT DID NOT APPLY:", name); bad += 1; shutil.rmtree(d); continue
	open(p, "w", encoding="utf-8", newline="").write(s.replace(old, new, 1))
	caught = subprocess.run(["node", T, p], capture_output=True, text=True).returncode != 0
	print("caught " if caught else "MISSED ", name)
	bad += 0 if caught else 1
	shutil.rmtree(d)
print("%d mutants, %d not caught" % (len(MUTANTS), bad))
sys.exit(1 if bad else 0)
