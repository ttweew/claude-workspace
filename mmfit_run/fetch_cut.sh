#!/bin/bash
# 每一段 MM-Fit 錄影：下載（對 MD5）→ 剪出伏地挺身的每一組（前後各多 2 秒、每一格都是關鍵格）→ 刪掉整段影片
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad
R=$S/mmfit_run; D=$S/datasets/mmfit; UA="Mozilla/5.0 (research data download)"
mkdir -p $D/raw $D/clips
for lab in $(ls $D/labels/w*_labels.csv | sort); do
  w=$(basename $lab _labels.csv)
  [ -f $D/clips/$w.done ] && continue
  rows=$(awk -F, '$4=="pushups"{print $1","$2","$3}' $lab)
  if [ -z "$rows" ]; then touch $D/clips/$w.done; continue; fi
  want=$(awk -v k=${w}_rgb.mp4 '$1==k{print $2}' $R/md5.txt)
  [ -z "$want" ] && { echo "$w: no video on Zenodo"; touch $D/clips/$w.done; continue; }
  v=$D/raw/${w}_rgb.mp4
  for i in 1 2 3 4 5; do
    [ -f $v ] && [ "$(md5sum $v | cut -d' ' -f1)" = "$want" ] && break
    curl -s -L --max-time 3600 -A "$UA" -C - -o $v "https://zenodo.org/records/7672767/files/${w}_rgb.mp4?download=1"
    [ "$(md5sum $v | cut -d' ' -f1)" = "$want" ] || { rm -f $v; sleep 20; }
  done
  [ "$(md5sum $v 2>/dev/null | cut -d' ' -f1)" = "$want" ] || { echo "$w: download failed"; continue; }
  for row in $rows; do
    IFS=, read s e n <<< "$row"
    a=$(python3 -c "print(max(0,($s-60))/30)"); b=$(python3 -c "print(($e+60)/30)")
    ffmpeg -v error -y -ss $a -to $b -i $v -an -c:v libx264 -preset veryfast -crf 18 -g 1 -pix_fmt yuv420p $D/clips/${w}_pushups_${s}.mp4
  done
  echo "$w: $(echo "$rows" | wc -l) clips"
  touch $D/clips/$w.done
  [ $w != w19 ] && rm -f $v
done
echo fetch_cut done
