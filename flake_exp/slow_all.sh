#!/bin/bash
# 全部瀏覽器測試，把網頁調慢幾倍跑一次：bash slow_all.sh <專案> <慢幾倍> <名字>（三組同時跑，約 25 分鐘）
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad
export PLAYWRIGHT_CHROMIUM=/opt/pw-browsers/chromium AXE_CORE=$S/a11y/node_modules/axe-core/axe.min.js SLOW_CPU=$2
cd $1 || exit 1; F=(tests/browser/*.test.mjs)
for g in 0 1 2; do
    L=(); for i in "${!F[@]}"; do [ $((i % 3)) -eq $g ] && L+=("${F[$i]}"); done
    ( node --test --test-concurrency=1 "${L[@]}" > $S/flake_exp/${3}_$g.txt 2>&1 ) &
done
wait
grep -h -E "^# (tests|pass|fail)|^not ok" $S/flake_exp/${3}_[012].txt
