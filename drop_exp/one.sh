#!/bin/bash
# one.sh <門檻>：MM-Fit 深蹲、休息、Zenodo、走路、REHAB26
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad; export DROP=$1 PLANTED=$2 UPRIGHT=$3; O=$S/drop_exp/o_$1_$2_$3; mkdir -p $O; cd $S/lunge_exp; W=$S/wt_drop
nice -n 5 node grid.mjs $W squats all A $S/lunge_exp/only.mjs d > $O/A.txt 2>&1 & nice -n 5 node grid.mjs $W squats all B $S/lunge_exp/only.mjs d > $O/B.txt 2>&1 &
nice -n 5 node restgrid.mjs $W squats A $S/lunge_exp/only.mjs d > $O/rA.txt 2>&1 & nice -n 5 node restgrid.mjs $W squats B $S/lunge_exp/only.mjs d > $O/rB.txt 2>&1 & wait
nice -n 5 node zall.mjs $W $O/z.json > /dev/null 2>&1 & nice -n 5 node $S/drop_exp/r26count.mjs $W $S/datasets/rehab26 > $O/r26.txt 2>&1 & nice -n 5 node walk.mjs $W > $O/walk.txt 2>&1 & wait
echo "== $1 腳$2 立著$3"; cut -c1-150 $O/A.txt $O/B.txt; cut -c1-330 $O/rA.txt $O/rB.txt; node -e "const r=JSON.parse(require('fs').readFileSync('$O/z.json'));console.log('Zenodo 剛好',r.filter(x=>x[2]===1).length,'多',r.filter(x=>x[2]>1).length,'漏',r.filter(x=>x[2]===0).length)"; cat $O/r26.txt; grep -v "0/5/0  0/5/0  0/5/0  0/5/0  0/5/0  0/5/0  0/5/0  0/5/0" $O/walk.txt | head -4
