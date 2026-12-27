# AI 全自動：像、也真的數得到才開始（12/27，#224）

- 起因：模擬的人弓箭步拉筋停住、坐下再站起來會自己開始數；真人（REHAB24-6、Mendeley）有些組 AI 只有五成多的把握，一直不開始。
- 試的規則（用 wt_conf：#223 的程式加環境變數 CONFIRM、UNSURE、MINP）：
  - c0：現在的（有把握就換）；c1：有把握＋真的做完 1 下；c2：做完 2 下（REHAB24-6 斜 45° 深蹲 188 → 174、桌邊側面 91 → 76，不用）
  - u2：c1＋沒把握時照最像的數得到 2 下（採用）；u2p4：最像的至少四成（桌邊側面少 6 下，不用）；u3：數得到 3 下（多救回來的沒了，不用）；UNSURE=1：休息時亂開始 12 → 28 段，不用
- 怎麼跑：`bash run.sh <CONFIRM> <專案> <代號> [UNSURE] [MINP]`（約 1 分半：MM-Fit、休息、Mendeley、REHAB24-6、日常動作），`python3 -I cmp.py c0 u2` 看成績；`node restfree.mjs <專案>` 是休息片段從還沒開始數放。
- 一組一組看：`node dbg.mjs <專案> <錄製檔> <模型> <動作>`。就是看 subject_002_squat_bad_diagonal_A 才想到 u2。
- 計數器會不會亂數（做 X 選 Y）：`node cross.mjs <專案> <第幾份> 4`；躺著、手撐地上的門檻：`lie.mjs`、`lie2.mjs`；真的蹲被擋掉的是哪一條：`why21.mjs`；模擬的人：`simfloor2.mjs`、`getupfind.mjs`。
- 「一直認不出來」的 8 秒：`stuck_full.mjs`（四份一起跑約 40 秒）；照提示側身有沒有用：`../stuck_exp/turn.mjs`。
- 多花多少時間：`cost.mjs`（每格 +0.02 毫秒）。
