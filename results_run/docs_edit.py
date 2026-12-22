# #38 的文件：索引、每份資料的指路、規則、路線圖、開發日誌（每一段都要剛好找到一次）
def edit(p, pairs):
    t=open(p,encoding='utf-8').read()
    for a,b in pairs:
        assert t.count(a)==1,(p,t.count(a),a[:90]); t=t.replace(a,b)
    open(p,'w',encoding='utf-8').write(t)
edit('docs/architecture.md',[
 ("├── results.html        研究成果（使用說明底下：目前量到的數字整理成一頁，報告時打開；10/28）","├── results.html        研究成果（使用說明底下：目前量到的數字整理成一頁，報告時打開；10/28；12/22 加公開資料的真人，數字的出處在 docs/public-data.md）"),
 ("│                       xlsx.mjs 讀 Excel 檔的第一個工作表（不裝套件，ALEX-GYM-1 的評分表用）","│                       squat-depth.mjs 深蹲要蹲多深才算到位：三份有標深度的公開資料放在一起比、試算門檻（12/22，問老師用，見 public-data.md）、\n│                       xlsx.mjs 讀 Excel 檔的第一個工作表（不裝套件，ALEX-GYM-1 的評分表用）"),
 ("自己訓練：yolo-training.md；公開資料集 EC3D：ec3d.md","自己訓練：yolo-training.md；五份公開資料的總表、研究成果頁的出處：public-data.md；公開資料集 EC3D：ec3d.md"),
 ("| 用公開資料集（EC3D）算網站在真人身上準不準 |","| 五份公開資料全部重算（改了計次、判斷錯誤的規則以後） | 照 [public-data.md](public-data.md)「怎麼重算」，約 1 分半；總表和研究成果頁一起改，`tests/results.test.mjs` 會核對兩邊一樣 |\n| 用公開資料集（EC3D）算網站在真人身上準不準 |"),
])
edit('README.md',[
 ("                      ec3d.md（公開資料集 EC3D：第一次用真人資料算準確率）、","                      public-data.md（五份公開資料的總表：用現在的網站重算，研究成果頁的出處）、\n                      ec3d.md（公開資料集 EC3D：第一次用真人資料算準確率）、"),
])
note="\n> 12/22 用現在的網站把五份資料全部重算過，數字在 [public-data.md](public-data.md)；這一份留著當時的做法、限制、每一次改的前後。\n"
for f,h in [('ec3d','# 公開資料集 EC3D：第一次用真人資料算網站準不準（12/5）'),('mmfit','# 公開資料集 MM-Fit：21 段真人健身錄影裡的伏地挺身、深蹲、弓箭步（12/9）'),('zenodo-squat','# 公開資料集 Zenodo 深蹲：17 位真人的 MediaPipe 骨架（12/8）'),('alexgym','# 公開資料集 ALEX-GYM-1：45 人的深蹲、弓箭步，每一下有教練評分（12/9）'),('mendeley','# 公開資料集 Mendeley 七種健身動作影片：25 人的深蹲、伏地挺身，三支手機同時拍（12/10）')]:
    edit('docs/'+f+'.md',[(h+'\n',h+'\n'+note)])
edit('CLAUDE.md',[
 ("- 同一個數字在畫面、提示、總結要一樣（例如秒數一律無條件捨去）。","- 同一個數字在畫面、提示、總結要一樣（例如秒數一律無條件捨去）。\n- 改了計次、判斷錯誤的規則：五份公開資料要重算（docs/public-data.md「怎麼重算」，約 1 分半），總表和研究成果頁一起改（`tests/results.test.mjs` 會核對）。"),
])
