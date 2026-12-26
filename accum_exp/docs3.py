W='/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/wt_split/'
def edit(name, pairs):
    p=W+name; s=open(p,encoding='utf-8').read()
    for a,b in pairs:
        assert s.count(a)==1,(name,s.count(a),a[:70]); s=s.replace(a,b)
    open(p,'w',encoding='utf-8').write(s)
edit('docs/public-data.md',[("| 手撐在桌子上的伏地挺身 | REHAB24-6 側面，剛好數到 | 41／107 下 | 95／107 下 | #223 |\n","| 手撐在桌子上的伏地挺身 | REHAB24-6 側面，剛好數到 | 41／107 下 | 95／107 下 | #223 |\n| AI 全自動認得分腿蹲 | REHAB24-6 側面，AI 自己數到 | 32／88 下 | 82／88 下 | #223 |\n")])
edit('results.html',[("門檻只看一半的人訂，另一半沒看過的 46 下數對 43 下。</p>\n                    </li>\n","""門檻只看一半的人訂，另一半沒看過的 46 下數對 43 下。</p>
                    </li>
                    <li class="ba">
                        <h3>打開 AI 全自動，兩腳一直前後分開的弓箭步也認得<small>REHAB24-6 側面的弓箭步 88 下，AI 自己數到的</small></h3>
                        <p class="ba-row was"><span class="ba-when">以前</span><span class="bar" aria-hidden="true"><span style="--v:36.4"></span></span><span class="ratio">32 下</span></p>
                        <p class="ba-row"><span class="ba-when">現在</span><span class="bar" aria-hidden="true"><span style="--v:93.2"></span></span><span class="ratio">82 下</span></p>
                        <p class="ba-why">AI 練習時只看過每一下都站回來的弓箭步。補了練習題，還讓題目像真的骨架一樣會把左右腳認反，它才認得真人。手撐桌子的伏地挺身也從 9 下變成 90 下（共 107 下）。</p>
                    </li>
""")])
edit('tests/results.test.mjs',[("    assert.equal(cards.length, 16);","    assert.equal(cards.length, 17);")])
edit('tests/browser/results.test.mjs',[("「改了什麼」以前和現在 30 條","「改了什麼」以前和現在 34 條"),("11 + 7 + 4 + 6 + 7 + 32","11 + 7 + 4 + 6 + 7 + 34")])
p=W+'docs/roadmap.md'; s=open(p,encoding='utf-8').read(); i=s.index("| 152 | 手撐在桌子上的伏地挺身也數得到"); j=s.index("\n",i)+1
s=s[:j]+"| 153 | AI 全自動認得分腿蹲、手撐桌子 | 沒看過的考題考出來的：兩腳一直前後分開的弓箭步，側面拍只有 38.6% 的時間認得；手撐桌子的伏地挺身只有 15.6% | 完成（12/27，#223，[activity.md](activity.md)「分腿蹲、手撐桌子」）：只補練習題，看的數字、門檻都沒改。AI 自己數到的，分腿蹲側面 32 → 82／88 下、手撐桌子側面 9 → 90／107 下；抬腿還是一下都不數。面對手機還是認不出來 |\n"+s[j:]
open(p,'w',encoding='utf-8').write(s)
