#!/bin/bash
# 完整測試一個接一個（同一個程式裡照順序跑，不會同時跑兩個）：chain.sh [reg|full] <commit> <名字> …
#   reg：只跑完整回歸（瀏覽器測試已經過了）；full：瀏覽器測試＋完整回歸
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad
exec 9>$S/proof_exp/chain.lock; flock -n 9 || { echo "已經有一個在跑"; exit 1; }
while [ $# -ge 3 ]; do
  how=$1 c=$2 n=$3; shift 3
  echo "== $n 開始 $(TZ=Asia/Taipei date +%H:%M)"
  if [ $how = full ]; then bash $S/results_run/fulltest.sh $c $n
  else git -C /home/user/claude-workspace checkout -q --detach $c && cd $S && bash reg3.sh > reg_$n.txt 2>&1; echo "回歸跑完（$?）"; fi
  P='ALL PASS|ALLOK|ALL OK|SOME|^FAIL|通過 \|'
  diff <(grep -a -E "$P" $S/reg_r22.txt) <(grep -a -E "$P" $S/reg_$n.txt) >/dev/null && echo "$n 摘要行相同" || echo "$n 摘要行不同"
  diff <(grep -a "^===" $S/reg_r22.txt) <(grep -a "^===" $S/reg_$n.txt) >/dev/null && echo "$n 段落相同" || echo "$n 段落不同"
  echo "$n PASS $(grep -a -c '^PASS' $S/reg_$n.txt) FAIL $(grep -a -c '^FAIL' $S/reg_$n.txt) md5 $(awk '/^5,6c5,6/,/擋鬼點評估差異如上/' $S/reg_$n.txt | md5sum | cut -c1-32) $(TZ=Asia/Taipei date +%H:%M)"
done
echo "全部跑完"
