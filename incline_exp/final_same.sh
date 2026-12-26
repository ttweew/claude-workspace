# 手撐桌子的規則定案以後，用最後的程式重跑「不能變差」：趴在地上的、組間休息的、Mendeley 的、做別的動作的（全部的人）。node 三個一起跑
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad; I=$S/incline_exp
run() { node $I/same.mjs $S/wt_rehab $S/wt_split "$1" "$2" $3 pushup > $I/final_$4_${3%%/*}.txt 2>&1; }
export -f run; export S I
{
for k in 0/3 1/3 2/3; do
printf '%s\0%s\0%s\0%s\0' $S/datasets/mmfit/rec '_[AB]\.json$' $k mm
printf '%s\0%s\0%s\0%s\0' $S/datasets/mmfit_rest/rec '_[AB]\.json$' $k rest
printf '%s\0%s\0%s\0%s\0' $S/datasets/mendeley/rec 'push_up.*_[AB]\.json$' $k men
printf '%s\0%s\0%s\0%s\0' $S/datasets/rehab24/rec '^(PM_000|PM_001|PM_002|PM_003|PM_004|PM_005|PM_006|PM_008|PM_012|PM_013|PM_014|PM_016|PM_018|PM_020|PM_021|PM_022|PM_023|PM_024|PM_025|PM_026|PM_027|PM_028|PM_029|PM_032|PM_033|PM_034|PM_035|PM_037|PM_038|PM_039|PM_040|PM_041|PM_042|PM_043|PM_101|PM_102|PM_103|PM_104|PM_105|PM_109|PM_110|PM_111|PM_112|PM_113|PM_114|PM_115|PM_116|PM_117a|PM_117b|PM_118|PM_122|PM_123|PM_124|PM_125|PM_126)_.*\.json$' $k neg
done
} | xargs -0 -n4 -P3 bash -c 'run "$@"' _
