#!/bin/bash
# run.sh <專案> <名稱> [環境變數…]：只跑 auto.test.mjs（Chromium）
W=$1; N=$2; shift 2
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad
cd $W && env "$@" PLAYWRIGHT_CHROMIUM=/opt/pw-browsers/chromium AXE_CORE=$S/a11y/node_modules/axe-core/axe.min.js node --test --test-reporter=tap tests/browser/auto.test.mjs > $S/auto_flake/run_$N.txt 2>&1
grep -E "^(not )?ok|電腦停住過" $S/auto_flake/run_$N.txt | cut -c1-150; grep -a -A12 "^not ok" $S/auto_flake/run_$N.txt | grep -a -E "error:|expected|actual|message" | head
echo "$N 結束"
