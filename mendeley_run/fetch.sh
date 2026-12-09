#!/bin/bash
# 12/9：組員放在 Google 雲端硬碟（知道連結的任何人）的 Mendeley「Dataset Exercise-wise.zip」→ 下載（斷了接著下載）→ 對大小和 SHA-256
# 原本的檔案在 https://data.mendeley.com/datasets/kgbb3yn47p/3（CC BY 4.0）；大小、SHA-256 是 Mendeley 的檔案清單寫的
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad
OUT=$S/datasets/mendeley/raw/exercise-wise.zip
ID=${1:?雲端硬碟的檔案 ID（組員分享的連結裡 /d/ 後面那一段）}
SIZE=3113452092
SHA=6d927246dbd2ed8a314b41201c94ebdcbd1b4abec0851d1ca39f82afda8a5eed
for i in 1 2 3 4 5 6; do
  have=$(stat -c %s $OUT 2>/dev/null || echo 0)
  [ "$have" -ge $SIZE ] && break
  curl -s -L --max-time 3600 -C - -o $OUT "https://drive.usercontent.google.com/download?id=$ID&export=download&confirm=t"
  echo "try $i: $(stat -c %s $OUT 2>/dev/null) bytes"
  sleep 10
done
have=$(stat -c %s $OUT 2>/dev/null || echo 0)
[ "$have" -eq $SIZE ] || { echo "size wrong: $have"; exit 1; }
got=$(sha256sum $OUT | cut -d' ' -f1)
[ "$got" = "$SHA" ] && echo "SHA-256 OK" || { echo "SHA-256 wrong: $got"; exit 1; }
