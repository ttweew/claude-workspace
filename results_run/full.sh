#!/bin/bash
# #185（研究成果頁）：整套瀏覽器測試（三組同時跑，跑 wt_results 的複本），跑完再跑完整回歸（主資料夾，已經切到同一個版本）
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad
export PLAYWRIGHT_CHROMIUM=/opt/pw-browsers/chromium AXE_CORE=$S/a11y/node_modules/axe-core/axe.min.js
cd $S/wt_p0 && git checkout -q --detach ab010d8 || exit 1
F=(tests/browser/*.test.mjs)
for g in 0 1 2; do
    L=(); for i in "${!F[@]}"; do [ $((i % 3)) -eq $g ] && L+=("${F[$i]}"); done
    ( node --test --test-concurrency=1 "${L[@]}" > $S/results_run/full_$g.txt 2>&1; echo "group $g exit $?" ) &
done
wait
grep -h -E "^# (tests|pass|fail)|^not ok" $S/results_run/full_[012].txt
cd $S && bash reg3.sh > reg_185.txt 2>&1; echo "reg exit $?"
