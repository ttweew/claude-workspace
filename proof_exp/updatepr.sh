#!/bin/bash
# 改已經開的 PR：updatepr.sh <編號> <工作資料夾>；工作資料夾要先提交好（內容用 act_exp/msg_<編號>.txt 當訊息），接在最新的 main 上，一個 PR 一個 commit
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad
cd $S/$2 || exit 1
[ -z "$(git status --porcelain)" ] || { echo 還沒提交; exit 1; }
OLD=$(cat $S/act_exp/sha_$1.txt); git fetch -q origin main
N=$(git commit-tree 'HEAD^{tree}' -p origin/main -F $S/act_exp/msg_$1.txt) || exit 1
git push -q --force-with-lease=claude/zealous-hawking-73oirr:$OLD origin $N:refs/heads/claude/zealous-hawking-73oirr || exit 1
echo $N > $S/act_exp/sha_$1.txt; echo "#$1 → $N"
