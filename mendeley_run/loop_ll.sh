#!/bin/bash
# Mendeley：每一段先無損重新編碼成「每一格都是完整的畫面」（畫素和原檔一模一樣）再算，算完刪掉（一段約 140 MB）
# 為什麼：原檔是手機錄的（有 B 幀），模型對照頁跳到 k/15 秒時，三次有一次瀏覽器給的是前一格（12/9 用 ffmpeg 解的畫面對過）；
#   每一格都是完整畫面的檔跳格都對。1 小時 40 分鐘後不開始新的一段（背景工作最多 2 小時），沒做完的下一批接著做
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad
M=$S/mendeley_run; OUT=$S/datasets/mendeley/rec; TMP=$S/datasets/mendeley/ll_$2
mkdir -p $OUT $TMP
end=$(( $(date +%s) + 100*60 ))
for v in $(cat $1); do
  b=$(basename $v .mp4)
  [ -f $OUT/${b}_run.json ] && continue
  [ $(date +%s) -gt $end ] && { echo "time up before $b"; break; }
  ffmpeg -v error -y -i $S/datasets/mendeley/videos/$b.mp4 -an -c:v libx264 -preset ultrafast -qp 0 -g 1 -pix_fmt yuv420p -threads 2 $TMP/$b.mp4 || { echo "encode failed $b"; rm -f $TMP/$b.mp4; continue; }
  (cd $S/mmfit_run && DEADLINE=$(( $(date +%s%3N) + 3600000 )) node $M/compare_run_m.mjs /home/user/claude-workspace $OUT $TMP/$b.mp4 | cut -c1-300)
  rm -f $TMP/$b.mp4
done
echo "loop $2 done: $(ls $OUT | grep -c '_run\.json$') analyzed"
