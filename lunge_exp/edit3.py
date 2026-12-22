import sys
W=sys.argv[1]
def edit(f, pairs):
    p=W+'/'+f; t=open(p,encoding='utf-8').read()
    for a,b,*c in pairs:
        n=c[0] if c else 1
        assert t.count(a)==n,(f,t.count(a),a[:90]); t=t.replace(a,b)
    open(p,'w',encoding='utf-8').write(t); print(f, len(pairs))
edit('results.html',[('<span class="ratio">223／226 段</span><span class="bar" aria-hidden="true"><span style="--v:98.7"></span></span>','<span class="ratio">224／226 段</span><span class="bar" aria-hidden="true"><span style="--v:99.1"></span></span>'),
 ('<span style="--v:98.7"></span></span><span class="ratio">223 下</span>','<span style="--v:99.1"></span></span><span class="ratio">224 下</span>')])
edit('docs/public-data.md',[('| 223／226 段 |','| 224／226 段 |'),('| 223／226 下 |','| 224／226 下 |'),('後來那 27 下是看過這份為什麼數不到才改的','後來那 28 下是看過這份為什麼數不到才改的')])
edit('docs/mmfit.md',[('**223 下**','**224 下**')])
edit('docs/zenodo-squat.md',[('| 標準 | 193 | 166 | **191** | 0 |','| 標準 | 193 | 166 | **192** | 0 |'),('196 → **223 下**','196 → **224 下**'),('多出來的 27 下幾乎都是','多出來的 28 下幾乎都是'),('所以 223 下不能當成','所以 224 下不能當成'),
 ('- 還數不到的 3 下：太淺的 1 下（往下不到腿長的四分之一）；標準的 2 下（一下在半蹲的地方停很久、一下腳踝幾乎都看不到）。\n','- 還數不到的 2 下：太淺的 1 下（往下不到腿長的四分之一）、標準的 1 下（兩隻腳踝幾乎都看不到）。\n')])
edit('js/analysis/front-count.js',[('Zenodo 226 下：196 → 223 下','Zenodo 226 下：196 → 224 下')])
edit('tests/mmfit.test.mjs',[("'低於 0.75 算蹲下、回到 0.9 以上算一下（只數次數）'","'12/22 起看屁股往下多少', '低於 0.75 算蹲下、回到 0.9 以上算一下'"),("正面看屁股的高度、只數次數，12/14 起'","正面看屁股、只數次數，12/14 起'")])
edit('tests/zenodo-squat.test.mjs',[("'12/14 起改看屁股的高度、只數次數'","'12/14 起改看屁股、只數次數'"),("'低於 0.75 算蹲下、回到 0.9 以上算一下。網站 12/14 起'","'網站：正面拍時看屁股往下多少', '低於 0.75 算蹲下、回到 0.9 以上算一下'")])
