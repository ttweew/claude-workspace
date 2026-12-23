#!/bin/bash
# 小數誤差的修正會不會動到公開資料的結果、AI 的三個資料表（結果都要一樣）：bash recheck.sh <專案> <輸出資料夾> <上一次重算的資料夾>
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad; D=$S/datasets; P=$1; O=$2; B=$3; mkdir -p $O
( bash $S/knee_exp/recount.sh $P $O/pub > $O/recount.log 2>&1; for f in $B/*.md; do cmp -s $f $O/pub/$(basename $f) && echo "一樣 $(basename $f)" || { echo "不一樣 $(basename $f)"; diff $f $O/pub/$(basename $f) | head -6 | cut -c1-200; }; done; grep -v "exit 0\|done" $O/recount.log ) &
cd $P
( node tools/real-mix.mjs $D/mendeley/rec --rows $O/mendeley-rows.json > $O/r1.log 2>&1; cmp $O/mendeley-rows.json tools/data/mendeley-rows.json && echo "資料表 mendeley 一樣" ) &
( node tools/real-mix.mjs --mmfit $D/mmfit/rec,$D/mmfit/rec2 --rows $O/mmfit-rows.json > $O/r2.log 2>&1; cmp $O/mmfit-rows.json tools/data/mmfit-rows.json && echo "資料表 mmfit 一樣" ) &
wait
node tools/real-mix.mjs $D/mendeley/rec --mmfit $D/mmfit/rec,$D/mmfit/rec2 --yolo --rows $O/yolo-rows.json > $O/r3.log 2>&1; cmp $O/yolo-rows.json tools/data/yolo-rows.json && echo "資料表 yolo 一樣"
echo done
