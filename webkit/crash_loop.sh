#!/bin/bash
# crash_loop.sh <工作資料夾> <第幾個> <幾次> <測試檔> [測試名字]：同一個測試一直重跑，記下瀏覽器有沒有自己關掉
#   DEBUG=pw:browser：Playwright 把瀏覽器說的話、結束代號（exitCode、signal）寫出來
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad; WK=${WK:-$S/webkit}; R=$WK/root
W=$1; K=$2; N=$3; F=$4; NAME=${5:-.}; M=/work_$(basename $W); mkdir -p $R$M; mountpoint -q $R$M || mount --bind $W $R$M
O=${OUT:-$S/webkit/crash}; mkdir -p $O; ok=0; bad=0
for i in $(seq 1 $N); do
  t0=$(date +%s)
  ulimit -c 4000000; chroot $R /usr/bin/env -i PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin HOME=/root LANG=C.UTF-8 LC_ALL=C.UTF-8 \
    NODE_PATH=/opt/node_modules PLAYWRIGHT_BROWSERS_PATH=/ms-playwright AXE_CORE=/opt/node_modules/axe-core/axe.min.js BROWSER=webkit SITE_ROOT= DEBUG=pw:browser \
    /bin/bash -c 'cd "$1" && shift && exec node "$@"' _ "$M" --test --test-timeout=200000 --test-reporter=tap --test-name-pattern="$NAME" $F > $O/$K.txt 2>&1
  c=$?; t1=$(date +%s); x=$(grep -a -o "process did exit: [^>]*" $O/$K.txt | tail -1)
  if [ $c = 0 ]; then ok=$((ok+1)); else bad=$((bad+1)); cp $O/$K.txt $O/bad_${K}_$i.txt; fi
  echo "$(date +%H:%M:%S) 第 $K 個 第 $i 次 $((t1-t0)) 秒 結果 $c $x" >> $O/log.txt
done
echo "第 $K 個：過 $ok 沒過 $bad" >> $O/log.txt
