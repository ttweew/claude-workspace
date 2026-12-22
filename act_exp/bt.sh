#!/bin/bash
# 一次跑幾個瀏覽器測試檔：bash bt.sh <專案> <名字…>；每一檔的結果放在 $S/act_exp/bt_<名字>.txt
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad
W=$1; shift; cd $W || exit 1
for n in "$@"; do
  t0=$(date +%s)
  PLAYWRIGHT_CHROMIUM=/opt/pw-browsers/chromium AXE_CORE=$S/a11y/node_modules/axe-core/axe.min.js node --test tests/browser/$n.test.mjs > $S/act_exp/bt_$n.txt 2>&1
  echo "$n ok $(grep -c '^ok' $S/act_exp/bt_$n.txt) not ok $(grep -c '^not ok' $S/act_exp/bt_$n.txt) $(( $(date +%s) - t0 ))s"
  grep '^not ok' $S/act_exp/bt_$n.txt | cut -c1-150
done
