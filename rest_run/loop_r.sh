#!/bin/bash
# 用法：loop_r.sh <第幾個> <共幾個>：等片段剪好，丟進模型對照頁；4 個同時跑，各做自己那一份（檔名排序後每 4 個取 1 個）
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad
R=$S/rest_run; D=$S/datasets/mmfit_rest; k=$1; n=$2
names=$(python3 -I -c "
import json,random
c=[x['name'] for x in json.load(open('$R/clips.json'))]; random.Random(1222).shuffle(c)
print(' '.join(c[$k::$n]))")
end=$(( $(date +%s) + 110*60 ))
while :; do
  todo=(); wait=0
  for b in $names; do
    [ -f $D/rec/${b}_run.json ] && continue
    if [ -s $D/clips/$b.mp4 ]; then todo+=("$D/clips/$b.mp4"); else wait=$((wait+1)); fi
  done
  [ ${#todo[@]} -eq 0 ] && [ $wait -eq 0 ] && break
  [ $(date +%s) -gt $end ] && { echo "time up, $wait not cut"; break; }
  if [ ${#todo[@]} -eq 0 ]; then sleep 10; continue; fi
  (cd $S/mmfit_run && DEADLINE=$(( end * 1000 )) node $R/compare_run_r.mjs /tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/rest_run/site $D/rec "${todo[@]}") | cut -c1-260 >> $R/run_$k.log 2>&1
done
echo "loop $k done"
