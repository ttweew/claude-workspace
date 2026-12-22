# 進度地圖：#189、#190、#191 完成；#192 測試中（或完成）
import sys
src, last = sys.argv[1], sys.argv[2]; t = open(src, encoding='utf-8').read()
doing, done = '<span class="chip doing">測試中</span>', lambda n: f'<span class="chip done">#{n} 完成</span>'
i = t.index('當下的提示：該說的才說</strong>'); s = t.rfind('<tr>', 0, i); e = t.index('</tr>', i) + 5
row = t[s:e]; assert row.count(doing) == 1
ol = lambda items: '<ol style="margin:4px 0;padding-left:1.2em">' + ''.join(f'<li>{x}</li>' for x in items) + '</ol>'
def add(when, what, minutes, steps, report, chip):
    return f'\n          <tr><td class="stage">{when}</td><td>{what}</td><td><strong>怎麼試</strong>（約 {minutes} 分鐘）：{ol(steps)}回報：{report}</td><td>{chip}</td></tr>'
new = row.replace(doing, done(189))
new += add('12/23（三）清晨', '<strong>AI 評分照真人改：做對的要高分</strong>：成績單上最大的數字一直只用火柴人試過。拿真人的影片量，做對的深蹲一半的人只有 66 分、弓箭步 53 分，而且蹲得越深分數越低。原因有三個：比示範蹲得深也被扣分；真人的腳跟會抖，AI 再有把握也只有八成多；弓箭步的 AI 沒看過真人。改完再拿 AI 沒看過的人量：做對的深蹲 66 → <strong>97</strong>、弓箭步 53 → <strong>93</strong>、伏地挺身 89 → <strong>95</strong>，做錯的弓箭步（膝蓋超過腳尖）還是只有 5 分。選 YOLO 時也有自己的一組 AI',
    4, ['選「深蹲」，側面做 5 下標準的，按「結束」看成績單的 AI 評分：應該 85 分以上', '再做 5 下，故意上身往前倒：分數應該很低'], '哪一次的分數和你覺得的好壞對不起來', done(190))
new += add('12/23（三）清晨', '<strong>AI 全自動：真人也認得了</strong>：不用選動作，AI 認出你在做什麼就自己開始數。第一次拿真人的錄影考，深蹲 64 組、弓箭步 62 組，以前<strong>一組都不會自己開始數</strong>。用公開資料的真人重新訓練，考沒看過的人：深蹲 <strong>63／64 組</strong>、弓箭步 <strong>62／62 組</strong>、伏地挺身 <strong>65／65 組</strong>會自己開始數；組間休息自己換成別的動作從 35 段變成 4 段。棒式還沒有真人的資料可以訓練，有時認不出來',
    4, ['「設定」打開「AI 全自動」，回首頁按開始，走到 3 公尺外', '不用選動作：深蹲 5 下、休息一下、弓箭步 6 下', '按「結束」：成績單最上面列出兩個動作、各幾下'], '做幾秒才開始數、有沒有認錯。<strong>有空錄幾段棒式</strong>（這個最缺）', done(191))
new += add('12/23（三）早上', '<strong>重播分析、實測報表：打開檔案，第一眼就是結論</strong>：以前選了檔案先看到檔案資訊和曲線，「做了幾下、對不對」排在第四段。現在最上面是和首頁同一張成績單：圓環、分數、下次先改哪一件事；點哪一下，就看那一下的骨架，曲線也跟著跳過去。實測報表最上面三個大數字（次數剛好、做錯的有抓到、做對的沒被說錯）。「AI 全自動」打開時首頁多一顆「直接開始」。使用說明多一張<strong>「先自己試 5 分鐘」</strong>。順便修好：手機上的數字表整欄被擠成直的',
    3, ['打開重播分析，把 10/20 或 11/10 的錄製檔放進去：不用往下滑就看得到做了幾下、分數', '點任何一條長條：骨架和曲線跟著換', '打開使用說明最上面的「先自己試 5 分鐘」，照著六件事做'], '第一眼看不看得懂；六件事裡哪一件和寫的不一樣', done(192) if last == 'done' else doing)
assert t.count(row) == 1; t = t.replace(row, new)
open(src, 'w', encoding='utf-8').write(t); print('ok', len(new) - len(row))
