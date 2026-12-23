#!/bin/bash
# 整套瀏覽器測試分三組同時跑（不跑完整回歸）：bash browser3.sh <專案> <名字>
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad
export PLAYWRIGHT_CHROMIUM=/opt/pw-browsers/chromium AXE_CORE=$S/a11y/node_modules/axe-core/axe.min.js
cd $1 || exit 1; N=$2; F=(tests/browser/*.test.mjs)
for g in 0 1 2; do L=(); for i in "${!F[@]}"; do [ $((i % 3)) -eq $g ] && L+=("${F[$i]}"); done
    ( node --test --test-concurrency=1 "${L[@]}" > $S/results_run/${N}_$g.txt 2>&1; echo "group $g exit $?" ) & done
wait; grep -h -E "^# (pass|fail)|^not ok" $S/results_run/${N}_[012].txt
