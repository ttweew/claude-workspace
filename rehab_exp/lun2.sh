#!/bin/bash
# lun2.sh <名字>：環境變數 ANYVIEW LDROP LUP STUCK HOLD；弓箭步（REHAB24-6 側、正、斜、MM-Fit、休息、ALEX）
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad; W=${W:-$S/lun_try}; O=$S/rehab_exp/l2_$1; mkdir -p $O
node $S/rehab_exp/ex5.mjs $W $S/datasets/rehab24 > $O/x.txt & for s in A B; do node $S/lunge_exp/grid.mjs $W lunges all $s $S/lunge_exp/only.mjs d > $O/g$s.txt & node $S/lunge_exp/restgrid.mjs $W lunges $s $S/lunge_exp/only.mjs d > $O/r$s.txt & done; (cd $W && node tools/alexgym.mjs $S/datasets/alexgym 2>/dev/null | grep -m1 "弓箭步 | 106 段" > $O/alex.txt) & wait
echo "== $1：站直 ${LUP:-150} 任何方向 ${ANYVIEW:-否} 往下 ${LDROP:-0.2} 卡住 ${STUCK:-否} 停住 ${HOLD:-否}"; paste -sd' ' $O/x.txt; cut -c1-120 $O/gA.txt $O/gB.txt; cut -c1-26 $O/rA.txt $O/rB.txt | paste -sd' '; cat $O/alex.txt
