import sys
W=sys.argv[1]
def sub(p, pairs):
    f=W+'/'+p; t=open(f,encoding='utf-8').read()
    for a,b in pairs:
        assert t.count(a)==1, (p, t.count(a), a[:80])
        t=t.replace(a,b)
    open(f,'w',encoding='utf-8').write(t); print('ok', p, len(pairs))
sub('results.html', [
 ('<span class="stat-value">90.6%</span><span class="stat-label">做對的動作，沒被說做錯</span><span class="stat-of">841／928 下</span>','<span class="stat-value">90.2%</span><span class="stat-label">做對的動作，沒被說做錯</span><span class="stat-of">788／874 下</span>'),
 ('<td>25 位、294 段深蹲和伏地挺身，標了做對或做錯。三支手機同時拍</td>','<td>25 位、281 段深蹲和伏地挺身，標了做對或做錯。三支手機同時拍。另外 13 段是作者放錯的（重複，或同一段又標做對又標做錯），比對檔案找出來，沒有用</td>'),
 ('<span class="ratio">228／268 下</span><span class="bar" aria-hidden="true"><span style="--v:85.1">','<span class="ratio">197／236 下</span><span class="bar" aria-hidden="true"><span style="--v:83.5">'),
 ('<span class="ratio">266／267 下</span><span class="bar" aria-hidden="true"><span style="--v:99.6">','<span class="ratio">244／245 下</span><span class="bar" aria-hidden="true"><span style="--v:99.6">'),
 ('Mendeley 268 下裡有 22 下（8%）。</li>','Mendeley 236 下裡有 22 下（9%）。看截圖，有一半上身真的倒得很低；門檻放寬的話，真的做錯的就抓不到，所以沒改。</li>'),
 ('<small>Mendeley 做對的 241 下（YOLO），數到的</small>','<small>Mendeley 做對的 206 下（YOLO），數到的</small>'),
 ('<span style="--v:80.9"></span></span><span class="ratio">195 下</span>','<span style="--v:81.1"></span></span><span class="ratio">167 下</span>'),
 ('<span style="--v:94.6"></span></span><span class="ratio">228 下</span>','<span style="--v:94.7"></span></span><span class="ratio">195 下</span>'),
 ('<small>Mendeley 268 下，AI 說做對的</small>','<small>Mendeley 236 下，AI 說做對的</small>'),
 ('<span style="--v:63.1"></span></span><span class="ratio">169 下</span>','<span style="--v:63.6"></span></span><span class="ratio">150 下</span>'),
 ('<span style="--v:82.1"></span></span><span class="ratio">220 下</span>','<span style="--v:79.7"></span></span><span class="ratio">188 下</span>'),
 ('<th scope="row">深蹲</th><td>69%</td><td><strong>79%</strong></td><td>78%</td>','<th scope="row">深蹲</th><td>69%</td><td><strong>76%</strong></td><td>76%</td>'),
])
sub('docs/public-data.md', [
 ('| Mendeley | 25 位 | 294 段：深蹲 150、伏地挺身 144，三支手機同時拍 |','| Mendeley | 25 位 | 281 段：深蹲 143、伏地挺身 138，三支手機同時拍（原本 294 段，13 段是資料集放錯的，不用） |'),
 ('| 深蹲 | Mendeley | 228／268 下 | 上身前傾 22、腳跟離地 19（有一下兩個都報） |','| 深蹲 | Mendeley | 197／236 下 | 上身前傾 22、腳跟離地 18（有一下兩個都報） |'),
 ('| 伏地挺身 | Mendeley | 266／267 下 | 屁股太高 1 |','| 伏地挺身 | Mendeley | 244／245 下 | 屁股太高 1 |'),
 ('| **合計** | | **841／928（90.6%）** | |','| **合計** | | **788／874（90.2%）** | |'),
 ('再把門檻從 14% 改成 12%（[alexgym.md](alexgym.md)）。\n','再把門檻從 14% 改成 12%（[alexgym.md](alexgym.md)）。\n- **Mendeley 的兩列 12/23 拿掉資料集自己放錯的影片**（294 段裡 9 對是同一個檔案，有的還又標做對又標做錯，見 [mendeley.md](mendeley.md)）。拿掉之前是深蹲 228／268、伏地挺身 266／267、合計 841／928（90.6%）。\n'),
 ('| 深蹲站直 160° → 150° | Mendeley 做對的側面 22 段（YOLO），和看屁股的高度比 | 195／241 下 | 228／241 下 | #181 |','| 深蹲站直 160° → 150° | Mendeley 做對的側面 20 段（YOLO），和看屁股的高度比 | 167／206 下 | 195／206 下 | #181 |'),
 ('| 169／268 下 | 220／268 下 | #179、#180、#190 |','| 150／236 下 | 188／236 下 | #179、#180、#190 |'),
 ('- AI 那一列是 12/23 用現在的計次重新比的（[real-mix.md](real-mix.md)），考的都是沒看過的人。猜對的比例，只看過火柴人 → 加上真人：深蹲 557／805（69%）→ 634／805（79%）、規則 631／805（78%）；伏地挺身 1593／1729（92%）→ 1663／1729（96%）、規則 1596／1729（92%）；','- AI 那一列是 12/23 用現在的計次、清掉放錯的影片以後重新比的（[real-mix.md](real-mix.md)），考的都是沒看過的人。猜對的比例，只看過火柴人 → 加上真人：深蹲 486／709（69%）→ 541／709（76%）、規則 540／709（76%）；伏地挺身 1530／1663（92%）→ 1603／1663（96%）、規則 1536／1663（92%）；'),
])
sub('docs/final-report.md', [
 ('做對的動作有 90.6% 沒有被說錯。用真人資料重新訓練之後，AI 判斷每一下是做對還是哪一種錯，猜對的比例深蹲 79%、伏地挺身 96%、弓箭步 96%，都比我們自己訂的規則高。','做對的動作有 90.2% 沒有被說錯。用真人資料重新訓練之後，AI 判斷每一下是做對還是哪一種錯，猜對的比例伏地挺身 96%、弓箭步 96%，比我們自己訂的規則高；深蹲 76%，和規則一樣。'),
 ('猜對的比例深蹲 79%、伏地挺身 96%、弓箭步 96%；','猜對的比例深蹲 76%、伏地挺身 96%、弓箭步 96%；'),
 ('| 深蹲 | 69% | 79% | 78% |','| 深蹲 | 69% | 76% | 76% |'),
])
