# bash runall.sh <專案> <輸出資料夾>：全部錄影用網站的程式數一次
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad; cd $S/push_exp; mkdir -p $2
for k in 0 1; do node site.mjs $1 $S sets $k 2 $2/sets_$k.json & done; node site.mjs $1 $S rest 0 1 $2/rest_0.json & node site.mjs $1 $S men 0 1 $2/men_0.json & wait; S=$S node sum.mjs $2 $3
