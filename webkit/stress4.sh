#!/bin/bash
# stress4.sh <webkit 的資料夾> <plain|wrf> <幾秒> [bitmap]：canvas_stress.mjs 四個同時跑
R=$1/root; cp /tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/webkit/canvas_stress.mjs $R/opt/
ulimit -c 0
for k in 1 2 3 4; do chroot $R /usr/bin/env -i PATH=/usr/local/bin:/usr/bin:/bin HOME=/root LANG=C.UTF-8 PLAYWRIGHT_BROWSERS_PATH=/ms-playwright node /opt/canvas_stress.mjs $2 $3 $4 2>&1 | grep 當掉 & done; wait
