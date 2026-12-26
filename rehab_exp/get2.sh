#!/bin/bash
# REHAB26-ViewAngles 的 MediaPipe 骨架（686 MB）、首都體院的影片和動捕（1.1 GB）
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad
get() { for t in 1 2 3 4 5; do curl -s -f --retry 3 -C - -o "$1" "$2" && return 0; sleep 5; done; echo "$1 失敗"; }
cd $S/datasets/rehab26/raw && get mediapipe.zip "https://zenodo.org/records/23018128/files/jointSequences-mediapipe.zip?download=1" &
cd $S/datasets/cupes/raw && get markerless.zip "https://zenodo.org/records/19720803/files/03_markerless_data.zip?download=1" &
cd $S/datasets/cupes/raw && get markers.zip "https://zenodo.org/records/19720803/files/02_markerbased_data.zip?download=1" &
wait
curl -s "https://zenodo.org/api/records/23018128" | /usr/bin/python3 -I -c "import json,sys;print([ (f['key'],f['checksum']) for f in json.load(sys.stdin)['files']])"
md5sum $S/datasets/rehab26/raw/mediapipe.zip $S/datasets/cupes/raw/markerless.zip $S/datasets/cupes/raw/markers.zip
