#!/bin/bash
# usage: ./gate.sh [dir holding ghost_of_arcadia.html/.css and translation.json]   (default: the repository root)
# Runs every script in "Check Scripts/" plus the career-tree test against the sheet files in <dir>. The repository
# stores LF and a working copy may be CRLF; the checks accept both. acorn must resolve: export NODE_PATH=<dir>/node_modules
# if "node_modules" is not beside this file. The one-off two-sheet difftests were archived 2026-12-21 (Documentation/Archive/Check Scripts/).
R=$(cd "$(dirname "$0")" && pwd); D=$(cd "${1:-$R}" && pwd); cd "$R" || exit 2
H=$D/ghost_of_arcadia.html; C=$D/ghost_of_arcadia.css; fail=0
run(){ out=$("$@" 2>&1); rc=$?; echo "$rc $(basename "$2") $(echo "$out" | tail -1 | cut -c1-90)"; [ $rc -ne 0 ] && fail=1; }
for s in "Check Scripts"/difftest_*.js "Check Scripts"/test_*.js; do
  case $(basename "$s") in
    difftest_barrel.js) run node "$s" "$H" --check "Check Scripts/barrel_baseline.json";;
    difftest_gear_presets.js) run node "$s" "$H" --check "Check Scripts/gear_preset_baseline.json";;
    test_sheet_workers_doc.js) run node "$s" "$H" "Documentation/Sheet Workers.md";;
    test_dead_code_removal.js) run node "$s" "$H" "$C" --phase post;;
    *) run node "$s" "$H" "$C";;
  esac
done
cd "$D" && run python3 "$R/Check Scripts/validate_presets.py" ghost_of_arcadia.html; cd "$R"
run python3 "Apply Scripts/test_career_trees.py" "$H" "$D/translation.json" "Source/GoA_Talent_Trees.json" "Apply Scripts/gen_career_trees.py" "Check Scripts/dump_cdm.js"
run python3 "Apply Scripts/test_ancestry_trees.py" "$H" "$D/ghost_of_arcadia.css" "$D/translation.json" "Source/GoA_Ancestries.json"
echo "GATE_FAIL=$fail"; exit $fail
