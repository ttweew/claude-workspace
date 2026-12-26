#!/bin/bash
# 下載 REHAB24-6（Zenodo 13305826）：影片分 4 段同時抓，抓完接起來、核對 md5
cd "$1" || exit 1; U="https://zenodo.org/records/13305826/files"
part() { for t in 1 2 3 4 5; do curl -s -f --retry 3 -r $2-$3 -o $1.$4 "$U/$1?download=1" && [ $(stat -c %s $1.$4) -eq $(($3-$2+1)) ] && return 0; sleep 5; done; echo "$1 第 $4 段失敗"; return 1; }
whole() { for t in 1 2 3 4 5; do curl -s -f --retry 3 -C - -o $1 "$U/$1?download=1" && return 0; sleep 5; done; echo "$1 失敗"; return 1; }
Z=2651613914; Q=$((Z/4))
part videos.zip 0 $((Q-1)) 0 & part videos.zip $Q $((2*Q-1)) 1 & part videos.zip $((2*Q)) $((3*Q-1)) 2 & part videos.zip $((3*Q)) $((Z-1)) 3 &
whole 3d_joints.zip & whole 2d_joints.zip & wait
cat videos.zip.0 videos.zip.1 videos.zip.2 videos.zip.3 > videos.zip && rm -f videos.zip.0 videos.zip.1 videos.zip.2 videos.zip.3
printf '%s\n' "ed183a245a1b171638e422f7a288e5a8  videos.zip" "c75ae3fc13fcf16d7f4ca36b93849c74  3d_joints.zip" "dbfbc09d3f087482abc3f6c23bcf48bd  2d_joints.zip" > md5.txt; md5sum -c md5.txt
