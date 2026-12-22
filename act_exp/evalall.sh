# 訓練四份＋全部，考全部：bash evalall.sh <專案> <資料表> <代號>（DEPTH、LEAF、TREES 可改）
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad; cd $S/act_exp; W=$1; R=$2; T=$3
(for k in 0 1 2; do node folds.mjs $W $R $k $S/act_exp/${T}_$k.json & done; wait; for k in 3 all; do node folds.mjs $W $R $k $S/act_exp/${T}_$k.json & done; wait) | tail -1 | cut -c1-170
(for i in 0 1 2 3; do node auto.mjs $W $S/act_exp/auto_${T}_$i.json $i 4 $S/act_exp/${T}_ & done; wait) > /dev/null 2>&1; python3 -I auto.py auto_$T
(node ext.mjs $W $S/act_exp/${T}_all.json > e_$T.txt & node lead.mjs $W $S/act_exp/${T}_ > l_$T.txt & wait); cat e_$T.txt; cut -c1-90 l_$T.txt
