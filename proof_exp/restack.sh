#!/bin/bash
# 疊在上面的工作跟著搬：restack.sh <改好的那一層> <改之前的 commit> <上面的層…>（每一層都要已經提交）
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad
new=$(git -C $S/$1 rev-parse HEAD); old=$2; shift 2
for w in "$@"; do
  cd $S/$w || exit 1
  [ -z "$(git status --porcelain)" ] || { echo "$w 還沒提交"; exit 1; }
  was=$(git rev-parse HEAD)
  git merge-base --is-ancestor $old HEAD || { echo "$w 不在 $old 上面"; exit 1; }
  git rebase -q --onto $new $old || { echo "$w 有衝突"; exit 1; }
  old=$was; new=$(git rev-parse HEAD); echo "$w → $(git log --oneline -1 | cut -c1-70)"
done
