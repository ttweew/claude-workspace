# 五份公開資料一次重算（可以同時跑的分開跑）：bash pub.sh <專案> <輸出資料夾>
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad; D=$S/datasets; R=$2; mkdir -p $R; cd $1
node tools/ec3d.mjs $S/ec3d-data2/ec3d.json --out $R/ec3d.md > $R/ec3d.log 2>&1 &
node tools/zenodo-squat.mjs $D/zenodo_squat_18859797/data --out $R/zenodo.md > $R/zenodo.log 2>&1 &
node tools/alexgym.mjs $D/alexgym --out $R/alex.md > $R/alex.log 2>&1 &
node tools/mendeley.mjs $D/mendeley/rec --out $R/mendeley.md > $R/mendeley.log 2>&1 &
wait
node tools/mmfit.mjs $D/mmfit/labels $D/mmfit/rec --out $R/mm_push.md > $R/mm_push.log 2>&1 &
node tools/mmfit.mjs $D/mmfit/labels $D/mmfit/rec2 --exercise squats --out $R/mm_squat.md > $R/mm_squat.log 2>&1 &
node tools/mmfit.mjs $D/mmfit/labels $D/mmfit/rec2 --exercise lunges --out $R/mm_lunge.md > $R/mm_lunge.log 2>&1 &
wait; echo done
