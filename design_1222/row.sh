#!/bin/bash
# row.sh <高度> <輸出> <圖...>：把幾張圖排成一列（中間留 10 像素）
h=$1; out=$2; shift 2; in=(); f=""; n=0
for p in "$@"; do in+=(-i "$p"); f+="[$n]scale=-2:$h,pad=iw+10:ih:0:0:magenta[v$n];"; n=$((n+1)); done
l=""; for ((i=0;i<n;i++)); do l+="[v$i]"; done
ffmpeg -v error -y "${in[@]}" -filter_complex "$f${l}hstack=inputs=$n" "$out"
