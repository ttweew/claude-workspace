#!/bin/bash
# 照順序等每一段剪好，剪好的伏地挺身片段丟進模型對照頁（compare_run.mjs）；已經算過的跳過
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad
R=$S/mmfit_run; D=$S/datasets/mmfit
for lab in $(ls $D/labels/w*_labels.csv | sort); do
  w=$(basename $lab _labels.csv)
  for i in $(seq 1 1000); do [ -f $D/clips/$w.done ] && break; sleep 30; done
  todo=()
  for c in $(ls $D/clips/${w}_pushups_*.mp4 2>/dev/null); do
    [ -f $D/rec/$(basename $c .mp4)_run.json ] || todo+=("$c")
  done
  [ ${#todo[@]} -eq 0 ] && continue
  (cd $R && node compare_run.mjs /home/user/claude-workspace $D/rec "${todo[@]}")
done
echo compare_loop done
