#!/bin/bash
# 試驗「真的做完幾下才開始數」：run.sh <CONFIRM> ；四份同時跑（真人：MM-Fit、休息、Mendeley），再跑 REHAB24-6、日常動作
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad; W=${2:-$S/wt_conf}; T=${3:-c$1}
export CONFIRM=$1 UNSURE=${4:-0} MINP=${5:-0}; O=$S/conf_exp/$T; mkdir -p $O
for p in 0 1 2 3; do nice -n 5 node $S/act_exp/auto.mjs $W $O/auto_$p.json $p 4 $S/act_exp/fin3_s1_ > $O/auto_$p.log 2>&1 & done; wait
( for ex in 5 3; do nice -n 5 node $S/split_exp/auto24.mjs $W $ex all > $O/r24_$ex.txt 2>&1; done ) & ( nice -n 5 node $S/split_exp/auto24.mjs $W 6 all > $O/r24_6.txt 2>&1 ) & ( for ex in 1 2 4; do nice -n 5 node $S/split_exp/auto24.mjs $W $ex all > $O/r24_$ex.txt 2>&1; done ) & ( nice -n 5 node $S/accum_exp/daily.mjs $W $S/act_exp/off2_all.json > $O/daily.txt 2>&1 ) & wait
echo "$T 做完"
