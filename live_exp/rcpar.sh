#!/bin/bash
# 五份公開資料重算，四份同時跑（recount.sh 的平行版）：bash rcpar.sh <專案> <輸出資料夾>
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad; D=$S/datasets; O=$2; mkdir -p $O; cd $1 || exit 1
Z=$D/zenodo_squat_18859797/data; E=$S/ec3d-data2/ec3d.json
t() { local n=$1; shift; "$@" > $O/$n.log 2>&1; echo "$n exit $?"; }
(t ec3d node tools/ec3d.mjs $E --out $O/ec3d.md; t zenodo node tools/zenodo-squat.mjs $Z --out $O/zenodo.md; t alex node tools/alexgym.mjs $D/alexgym --out $O/alex.md; t knees node tools/knees.mjs $S/pub --out $O/knees.md) &
(t mm_push node tools/mmfit.mjs $D/mmfit/labels $D/mmfit/rec --out $O/mm_push.md) &
(t mm_squat node tools/mmfit.mjs $D/mmfit/labels $D/mmfit/rec2 --exercise squats --out $O/mm_squat.md; t mm_lunge node tools/mmfit.mjs $D/mmfit/labels $D/mmfit/rec2 --exercise lunges --out $O/mm_lunge.md) &
(t mendeley node tools/mendeley.mjs $D/mendeley/rec --out $O/mendeley.md) & wait; for f in $S/drill_exp/rc_fin/*.md; do n=$(basename $f); cmp -s $f $O/$n && echo "$n 一樣" || echo "$n 有差 $(diff $f $O/$n | grep -c '^[<>]') 行"; done
