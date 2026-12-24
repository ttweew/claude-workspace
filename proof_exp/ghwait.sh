#!/bin/bash
# 等 GitHub 的測試都跑完（或有一個沒過）：ghwait.sh <40 碼 commit>。要有 browser 那一個總結果才算跑完
for i in $(seq 1 120); do
  R=$(gh api "repos/ttweew/claude-workspace/commits/$1/check-runs?per_page=100" --jq '[.check_runs[] | {n: .name, s: .status, c: .conclusion}]' 2>/dev/null) || { sleep 30; continue; }
  BAD=$(echo "$R" | python3 -c "import sys,json; r=json.load(sys.stdin); print('bad' if any(x['c'] not in (None,'success','skipped') for x in r) else 'done' if r and all(x['s']=='completed' for x in r) and any(x['n']=='browser' for x in r) else 'wait')")
  [ "$BAD" != wait ] && { echo "$BAD $(TZ=Asia/Taipei date +%H:%M)"; echo "$R" | python3 -c "import sys,json; [print(x['n'], x['s'], x['c']) for x in json.load(sys.stdin)]"; exit 0; }
  sleep 30
done
echo "等太久"
