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
  # 12/28 起改用 reg_cmp.py：每一段的行數、錯誤訊息也比。以前只比摘要行、段落、PASS 數、md5，labels_test 每次都逾時，跑到第 48 次才看到
  echo "$n $(python3 -I $S/reg_cmp.py $S/reg_r22.txt $S/reg_$n.txt) $(TZ=Asia/Taipei date +%H:%M)"
done
echo "全部跑完"
