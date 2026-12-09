#!/bin/bash
# 第二輪（深蹲、弓箭步）：照順序等每一段剪好，丟進模型對照頁（compare_run.mjs 照檔名選動作）；已經算過的跳過
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad
R=$S/mmfit_run; D=$S/datasets/mmfit
mkdir -p $D/rec2
# 12/9：背景工作最多跑 2 小時，所以可以只做指定的幾段（例如 w09 w10），一批大約 1 小時
for a in "$@"; do [[ $a =~ ^w[0-9]{2}$ ]] || { echo "bad session: $a"; exit 1; }; done
if [ $# -gt 0 ]; then labs=$(for a in "$@"; do echo $D/labels/${a}_labels.csv; done); else labs=$(ls $D/labels/w*_labels.csv | sort); fi
for lab in $labs; do
  w=$(basename $lab _labels.csv)
  # 剪片的程式結束了還沒剪好（下載失敗），就跳過這一段，不要一直等
  for i in $(seq 1 2000); do
    [ -f $D/clips2/$w.done ] && break
    pgrep -f fetch_cut2.sh >/dev/null || { [ -f $D/clips2/$w.done ] || { echo "$w: not cut"; continue 2; }; }
    sleep 30
  done
  todo=()
  for c in $(ls $D/clips2/${w}_*.mp4 2>/dev/null); do
    [ -f $D/rec2/$(basename $c .mp4)_run.json ] || todo+=("$c")
  done
  [ ${#todo[@]} -eq 0 ] && continue
  (cd $R && node compare_run.mjs /home/user/claude-workspace $D/rec2 "${todo[@]}")
done
echo compare_loop2 done
