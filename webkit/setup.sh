#!/bin/bash
# setup.sh [Playwright 版本] [資料夾]：準備 Safari 的核心（WebKit）。這個環境裝不了 WebKit 要的系統套件，
#   改成下載微軟官方的 Playwright 映像檔（mcr.microsoft.com/playwright:v<版本>-noble），解開來用 chroot 跑
#   下載約 950 MB（每一層核對 sha256），解開約 3 GB，全部約 2 分鐘。重跑沒關係：做過的會跳過
#   資料夾預設 $S/webkit；版本要和專案 .github/workflows/test.yml 的 safari-part 一樣
set -e
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad; VER=${1:-1.66.0}; WK=${2:-$S/webkit}; TAG=v$VER-noble
BASE=https://mcr.microsoft.com/v2/playwright; mkdir -p $WK; cd $WK; mkdir -p layers root
[ -s man.json ] || python3 -I - "$BASE" "$TAG" <<'PY'
import json, subprocess, sys
base, tag = sys.argv[1:]
get = lambda ref, kind: subprocess.run(['curl', '-s', '-L', '-H', 'Accept: ' + kind, f'{base}/manifests/{ref}'], capture_output=True, check=True).stdout
index = json.loads(get(tag, 'application/vnd.oci.image.index.v1+json, application/vnd.docker.distribution.manifest.list.v2+json'))
digest = next(m['digest'] for m in index['manifests'] if m['platform']['architecture'] == 'amd64' and m['platform']['os'] == 'linux')
open('man.json', 'wb').write(get(digest, 'application/vnd.oci.image.manifest.v1+json, application/vnd.docker.distribution.manifest.v2+json'))
PY
python3 -I -c "
import json
for i, l in enumerate(json.load(open('man.json'))['layers']): print(i, l['digest'], l['size'])" > layers.txt
if [ ! -d root/ms-playwright ]; then
  while read i d n; do ( [ -s layers/$i.tgz ] || curl -s -L --retry 3 -o layers/$i.tgz "$BASE/blobs/$d" ) & done < layers.txt; wait
  while read i d n; do echo "${d#sha256:}  layers/$i.tgz"; done < layers.txt | sha256sum -c -
  while read i d n; do tar xzf layers/$i.tgz -C root --no-same-owner; done < layers.txt
fi
R=$WK/root
mountpoint -q $R/proc || mount -t proc proc $R/proc
mountpoint -q $R/dev || mount --bind /dev $R/dev
mountpoint -q $R/dev/shm || mount --bind /dev/shm $R/dev/shm
# Playwright 本身要和映像檔裡的瀏覽器同一版（映像檔沒有附）；不讓它另外下載瀏覽器
[ "$(node -p "require('$R/opt/node_modules/playwright/package.json').version" 2>/dev/null)" = "$VER" ] || \
  PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm install --silent --no-save --no-audit --no-fund --prefix $R/opt playwright@$VER axe-core@4.14.0
chroot $R /bin/bash -c 'echo "node $(node --version)，$(ls /ms-playwright | tr "\n" " ")"'
