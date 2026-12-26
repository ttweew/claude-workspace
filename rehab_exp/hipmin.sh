#!/bin/bash
# hipmin.sh <門檻>：角度數到的那幾下，屁股沒有往下這麼多就不算 → 每一份資料
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad; export HIPMIN=$1; W=$S/hip_try; R=$S/rehab_exp/hm_$1; mkdir -p $R
echo "######## 屁股至少往下 $1"; W=$W bash $S/rehab_exp/lun2.sh hm$1 | tail -n +2 | cut -c1-140; W=$W bash $S/drop_exp/hold.sh hm$1 | tail -n +2 | cut -c1-230; for w in 4; do node $S/rehab_exp/false4.mjs $W $S/datasets/rehab24 $w | grep hip_try; done
(cd $W && node tools/ec3d.mjs $S/ec3d-data2/ec3d.json 2>/dev/null | grep -m4 -E "^\| (深蹲|弓箭步) \|" | cut -c1-120 & cd $W && node tools/alexgym.mjs $S/datasets/alexgym 2>/dev/null | grep -m2 -E "^\| (深蹲|弓箭步) \| [0-9]+ (下|段)" & wait)
