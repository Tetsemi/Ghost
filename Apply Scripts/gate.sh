#!/bin/bash
# usage: gate.sh <dir with html/css/translation.json>
D=$1; export NODE_PATH=/home/claude/work/nm/node_modules; cd /home/claude/work
H=$D/ghost_of_arcadia.html; C=$D/ghost_of_arcadia.css; fail=0
run(){ out=$("$@" 2>&1); rc=$?; echo "$rc $(basename $2) $(echo "$out" | tail -1 | cut -c1-90)"; [ $rc -ne 0 ] && fail=1; }
for s in CS/difftest_*.js CS/test_*.js; do
  b=$(basename $s)
  case $b in
    difftest_barrel.js) run node $s $H --check CS/barrel_baseline.json;;
    test_sheet_workers_doc.js) run node $s $H SheetWorkers.md;;
    test_dead_code_removal.js) run node $s $H $C --phase post;;
    *) run node $s $H $C;;
  esac
done
(cd $D && run python3 /home/claude/work/CS/validate_presets.py ghost_of_arcadia.html)
echo "GATE_FAIL=$fail"
