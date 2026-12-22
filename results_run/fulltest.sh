#!/bin/bash
# 整套瀏覽器測試（三組同時跑）→ 完整回歸：bash fulltest.sh <commit> <名字>；主資料夾會切到這個 commit（測試工具讀主資料夾）
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad
export PLAYWRIGHT_CHROMIUM=/opt/pw-browsers/chromium AXE_CORE=$S/a11y/node_modules/axe-core/axe.min.js
C=$1; N=$2; [ -z "$(git -C /home/user/claude-workspace status --porcelain)" ] || { echo "主資料夾有沒存的東西"; exit 1; }
git -C /home/user/claude-workspace checkout -q --detach $C && cd $S/wt_p0 && git checkout -q --detach $C || exit 1
F=(tests/browser/*.test.mjs)
for g in 0 1 2; do
    L=(); for i in "${!F[@]}"; do [ $((i % 3)) -eq $g ] && L+=("${F[$i]}"); done
    ( node --test --test-concurrency=1 "${L[@]}" > $S/results_run/${N}_$g.txt 2>&1; echo "group $g exit $?" ) &
done
wait
grep -h -E "^# (tests|pass|fail)|^not ok" $S/results_run/${N}_[012].txt; echo "browser done"
cd $S && bash reg3.sh > reg_$N.txt 2>&1; echo "reg exit $?"
