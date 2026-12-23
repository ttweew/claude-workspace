#!/bin/bash
# 單元測試分三組同時跑：units.sh <專案資料夾> <名字>
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad
cd "$1" || exit 1
for k in 0 1 2; do
  ( ls tests/*.test.mjs | awk -v k=$k 'NR%3==k' | xargs node --test > $S/results_run/u_$2_$k.txt 2>&1 ) &
done
wait
for k in 0 1 2; do grep -a -E "^not ok" $S/results_run/u_$2_$k.txt; done
cat $S/results_run/u_$2_{0,1,2}.txt | awk '/^# tests/{t+=$3} /^# pass/{p+=$3} /^# fail/{f+=$3} END{print "tests " t " pass " p " fail " f}'
