#!/bin/bash
# 四種做法各跑一次（一次一個程式，不和完整回歸搶）：'' 現在、A 又往下才算、B 等 0.6 秒、C 完全照弓箭步
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad; D=$S/datasets; W=$S/wt_top; O=$S/top_exp/v; mkdir -p $O
for v in base A B C; do export TOPV=$v; [ $v = base ] && export TOPV=
  (cd $W; nice -n 10 node tools/rehab24.mjs $D/rehab24 --out $O/r24_$v.md; nice -n 10 node tools/rehab26.mjs $D/rehab26 --out $O/r26_$v.md) > /dev/null 2>&1
  nice -n 10 node $S/rev231/missed24.mjs $W $D/rehab24 > $O/m24_$v.txt 2>&1
  for k in "mendeley/rec _squat_good_side_A" "mendeley/rec _squat_good_diagonal_A" "mendeley/rec _squat_good_front_A" "mendeley/rec _squat_bad_side_A" "mendeley/rec _squat_bad_diagonal_A" "mendeley/rec _squat_good_side_B" "mendeley/rec _squat_bad_side_B" "mmfit/rec2 _squats_" "mmfit/rec _pushups_\d+_[AB]" "mmfit/rec2 _lunges_" "mmfit_rest/rec ."; do set -- $k; nice -n 10 node $S/rev231/missed.mjs $W $D/$1 "$2" squat; done > $O/n_$v.txt 2>&1
  echo "$v 做完 $(TZ=Asia/Taipei date +%H:%M)"
done
