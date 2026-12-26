#!/bin/bash
# full.sh <工作資料夾> <名稱> [環境變數…]：全部瀏覽器測試（Chromium）分三組同時跑
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad; W=$1; N=$2; shift 2; mkdir -p $S/auto_flake/full; cd $W
for k in 1 2 3; do (env "$@" PLAYWRIGHT_CHROMIUM=/opt/pw-browsers/chromium AXE_CORE=$S/a11y/node_modules/axe-core/axe.min.js node --test --test-concurrency=1 --test-timeout=600000 --test-shard=$k/3 --test-reporter=tap tests/browser/*.test.mjs > $S/auto_flake/full/${N}_$k.txt 2>&1
  echo "$N 第 $k 組：過 $(grep -c '^ok' $S/auto_flake/full/${N}_$k.txt) 沒過 $(grep -c '^not ok' $S/auto_flake/full/${N}_$k.txt)"; grep -a '^not ok' $S/auto_flake/full/${N}_$k.txt | cut -c1-160) & done; wait; TZ=Asia/Taipei date +%H:%M
