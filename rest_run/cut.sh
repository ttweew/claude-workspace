#!/bin/bash
# 用法：cut.sh <同時幾段> <w05 w06…（不給就全部）>：照 clips.json 剪片，每一格都是完整的畫面
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad
R=$S/rest_run; OUT=$S/datasets/mmfit_rest/clips; n=$1; shift
one() {
  w=$1
  python3 -I -c "
import json,sys
for c in json.load(open('$R/clips.json')):
    if c['session']=='$w': print(c['name'],c['a'],c['b'])" | while read name a b; do
    [ -s $OUT/$name.mp4 ] && continue
    ok=0
    for k in 1 2 3; do
      ffmpeg -nostdin -v error -y -ss $a -to $b -i http://127.0.0.1:8791/$w -an -c:v libx264 -preset veryfast -crf 18 -g 1 -pix_fmt yuv420p -threads 2 $OUT/.$name.mp4 2>>$R/cut_err.txt && ok=1 && break
      sleep 5
    done
    [ $ok = 1 ] && mv $OUT/.$name.mp4 $OUT/$name.mp4 || echo "$name failed"
  done
  echo "$w cut"
}
export -f one; export S R OUT
list="$*"; [ -z "$list" ] && list=$(python3 -I -c "import json; print(' '.join(sorted({c['session'] for c in json.load(open('$R/clips.json'))})))")
printf '%s\n' $list | xargs -P $n -I{} bash -c 'one {}'
echo "clips: $(ls $OUT/*.mp4 | wc -l)"
