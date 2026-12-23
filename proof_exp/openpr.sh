#!/bin/bash
# 開 PR：openpr.sh <編號> <工作資料夾> <上一個 PR 的分支頭（40 碼）> <標題>；內容用 act_exp/msg_<編號>.txt、pr_<編號>.md
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad
cd $S/$2 || exit 1
[ -z "$(git status --porcelain)" ] || { echo 還沒提交; exit 1; }
git fetch -q origin main
N=$(git commit-tree 'HEAD^{tree}' -p origin/main -F $S/act_exp/msg_$1.txt) || exit 1
git push -q --force-with-lease=claude/zealous-hawking-73oirr:$3 origin $N:refs/heads/claude/zealous-hawking-73oirr || exit 1
echo $N > $S/act_exp/sha_$1.txt
gh api repos/ttweew/claude-workspace/pulls -f title="$4" -f head=claude/zealous-hawking-73oirr -f base=main -F body=@$S/act_exp/pr_$1.md --jq '[.number, .html_url, .head.sha] | @tsv'
