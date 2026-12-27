#!/bin/bash
# 12/31「可以錄了」的最後檢查：一個指令從頭跑到尾，最後一行寫「可以錄了」，或是哪幾項沒過。約 50 分鐘，放背景跑
#   bash final_check/run.sh [commit]   不寫就是 main 現在的。只看、不改網站；「Live site」會在 GitHub 上多跑一次
#   每一項的完整輸出在 final_check/out_<日期>/
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad
R=repos/ttweew/claude-workspace; REPO=/home/user/claude-workspace; W=$S/wt_final
exec 8>$S/final_check/lock; flock -n 8 || { echo "已經有一個在跑"; exit 1; }
git -C $REPO fetch -q origin main && SHA=$(git -C $REPO rev-parse "${1:-origin/main}") || exit 1
O=$S/final_check/out_$(TZ=Asia/Taipei date +%m%d_%H%M); mkdir -p $O
[ -d $W ] || git -C $REPO worktree add -q --detach $W $SHA; git -C $W checkout -q --detach $SHA || exit 1
export PLAYWRIGHT_CHROMIUM=/opt/pw-browsers/chromium AXE_CORE=$S/a11y/node_modules/axe-core/axe.min.js
now() { TZ=Asia/Taipei date +%H:%M; }
bad=()
item() { # 名字 檔名 指令…
  local name=$1 file=$O/$2.txt; shift 2
  if "$@" > $file 2>&1; then echo "$(now) ✓ $name"; else echo "$(now) ✗ $name（$file）"; bad+=("$name"); fi
  grep -E '^  (✓|✗) |^# (pass|fail) |^和基準一樣|^沒過|^  「' $file | cut -c1-200
}
# GitHub 上這一版的測試（Chrome、Safari 核心、安全規則）：等全部跑完（最多 45 分鐘），全部過才算
github() {
  local list=
  for _ in $(seq 45); do
    list=$(gh api "$R/commits/$SHA/check-runs?per_page=100" --jq '.check_runs[] | [.name, .status, .conclusion // "-"] | @tsv')
    [ "$(echo "$list" | wc -l)" -ge 10 ] && ! echo "$list" | awk -F'\t' '$2!="completed"' | grep -q . && break
    sleep 60
  done
  echo "$list"; [ "$(echo "$list" | wc -l)" -ge 10 ] && ! echo "$list" | awk -F'\t' '$3!="success"' | grep -q .
}
# 正式網站：在 GitHub 的電腦打開真的網站看一次（是不是最新版、AI 檔案有沒有被換掉、真的 AI 認不認得出人）
live() {
  local t; t=$(date -u +%Y-%m-%dT%H:%M:%SZ); gh api -X POST "$R/actions/workflows/live.yml/dispatches" -f ref=main || return 1
  for _ in $(seq 80); do
    sleep 15
    local r; r=$(gh api "$R/actions/workflows/live.yml/runs?event=workflow_dispatch&per_page=1" --jq ".workflow_runs[0] | select(.created_at >= \"$t\") | [.status, .conclusion // \"-\", .html_url] | @tsv" 2>/dev/null)
    case $r in completed*) echo "$r"; [ "$(echo "$r" | cut -f2)" = success ]; return;; esac
  done
  echo "等了 20 分鐘還沒跑完"; return 1
}
npmtest() { (cd $W && npm test); }
cloud() { (cd $W && NODE_USE_ENV_PROXY=1 timeout 300 npm run -s test:live); }
day() { (cd $W && node $S/plan_exp2/rehearse.mjs $W $O/day A B C D && node tools/exam-report.mjs $O/day > $O/day.md && node $S/final_check/verdict.mjs day $W $O/day.md 4); }
plank() { (cd $W && node $S/jan_exp/plank_rehearse.mjs $W $O/plank > $O/plank_truth.txt && node tools/exam-report.mjs $O/plank > $O/plank.md && node $S/final_check/verdict.mjs plank $O/plank.md $O/plank_truth.txt); }
regression() { bash $S/proof_exp/chain.sh reg $SHA final 2>&1 | sed 's/^final //' | tee /dev/stderr | grep -q '和基準一樣'; }
echo "$(now) 檢查的版本：$SHA"
item '真的雲端：存得上去、別人讀不到' cloud cloud
item '程式測試' npm npmtest
item '彩排：四個人從頭走到算出報表' day day
item '彩排：七個人撐棒式' plank plank
item '正式網站現在好好的（Live site）' live live
item '完整回歸' regression regression
item 'GitHub 上的測試都過（Chrome、Safari 核心）' github github
if [ ${#bad[@]} -eq 0 ]; then echo "$(now) 可以錄了：$SHA"; else echo "$(now) 還不行，沒過 ${#bad[@]} 項：${bad[*]}"; exit 1; fi
