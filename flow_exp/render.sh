# 兩個一起慢慢做（nice 19，不影響正在跑的測試）
split -n l/2 -d cam_cmds.txt /tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/flow_exp/part_
for p in part_00 part_01; do bash $p & done; wait; echo "rendered $(ls /tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/datasets/mmfit_cam/clips | wc -l)"
