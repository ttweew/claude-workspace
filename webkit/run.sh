#!/bin/bash
# 在隔離的資料夾（微軟官方的 Playwright 映像檔）裡，用 Safari 核心或 Firefox 跑專案的瀏覽器測試
# run.sh <webkit|firefox|chromium> <工作資料夾> <node 的參數…>；工作資料夾掛在 /work
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad; WK=${WK:-$S/webkit}; R=$WK/root
B=$1; W=$2; shift 2
M=/work_$(basename $W); mkdir -p $R$M; mountpoint -q $R$M || mount --bind $W $R$M
exec chroot $R /usr/bin/env -i PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin HOME=/root LANG=C.UTF-8 LC_ALL=C.UTF-8 \
  NODE_PATH=/opt/node_modules PLAYWRIGHT_BROWSERS_PATH=/ms-playwright AXE_CORE=/opt/node_modules/axe-core/axe.min.js BROWSER=$B SITE_ROOT= \
  FREEZE=$FREEZE AI_FREEZE=$AI_FREEZE SLOW_CPU=$SLOW_CPU /bin/bash -c 'cd "$1" && shift && exec node "$@"' _ "$M" "$@"
