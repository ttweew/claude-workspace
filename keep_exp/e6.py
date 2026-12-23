import re
def edit(p, pairs):
    t=open(p,encoding='utf8').read()
    for a,b in pairs:
        assert t.count(a)==1,(p,t.count(a),a[:80]); t=t.replace(a,b)
    open(p,'w',encoding='utf8').write(t)
p='js/analysis/session.js'; t=open(p,encoding='utf8').read()
a=t.index("// 和上一次同一個動作比較：回傳幾句話"); b=t.index("// 最低幾度。深蹲寫清楚是膝蓋")
s=t[a:b]
s=s.replace("""// 和上一次同一個動作比較：回傳幾句話（例如「比上次多 2 下」），第一次做回傳空陣列
""","""// 和前一次同一個動作比較：回傳幾句話（例如「比上次多 2 下」；幾分鐘前剛做完的寫「比上一組多 2 下」），第一次做回傳空陣列
""")
s=s.replace("""    const out = [];
    const unit""","""    const out = [], word = lastWord(s, previous);
    const unit""",1)
s=s.replace("'，比上次多 '","'，比' + word + '多 '").replace("'，比上次少 ' + -d + ' 秒'","'，比' + word + '少 ' + -d + ' 秒'").replace("'最久撐的秒數和上次一樣'","'最久撐的秒數和' + word + '一樣'")
s=s.replace("'比上次多 ' + d","'比' + word + '多 ' + d").replace("'比上次少 ' + -d + ' ' + unit","'比' + word + '少 ' + -d + ' ' + unit").replace("'次數和上次一樣'","'次數和' + word + '一樣'")
s=s.replace("'，和上次一樣'","'，和' + word + '一樣'").replace("'（上次 ' + p + '%，差距","'（' + word + ' ' + p + '%，差距").replace("'，比上次進步 '","'，比' + word + '進步 '").replace("'，比上次少 ' + (p - r)","'，比' + word + '少 ' + (p - r)").replace("'%（上次 ' + pc","'%（' + word + ' ' + pc")
assert s.count('上次')==2,(s.count('上次'),[m.start() for m in re.finditer('上次',s)])
t=t[:a]+s+t[b:]
assert t.count("import { rateChanged } from './progress.js';\n")==1
t=t.replace("import { rateChanged } from './progress.js';\n","import { rateChanged } from './progress.js';\nimport { lastWord } from './set-number.js';\n")
open(p,'w',encoding='utf8').write(t)
edit('tests/score-card.test.mjs',[
("""    const s = (count, extra = {}) => ({ ...sum(TEN), count, ...extra });
    assert.deepEqual(news(s(10), []),""","""    // 都是改天做的：一筆比一筆晚一天
    let day = 0;
    const s = (count, extra = {}) => ({ ...sum(TEN), count, date: START - 86400000 * (100 - day++), ...extra }), last = (count, extra = {}) => ({ ...sum(TEN), count, date: START, ...extra });
    assert.deepEqual(news(s(10), []),"""),
])
t=open('tests/score-card.test.mjs',encoding='utf8').read()
a=t.index("    assert.equal(news(s(10), [{ ...s(20), workout: 'pushup' }]).trend, 'first');"); b=t.index("test('存在紀錄裡的圓環和分數")
s=t[a:b]
s=s.replace("news(s(10)","news(last(10)").replace("news(s(10, {","news(last(10, {").replace("news(s(7)","news(last(7)")
s=s.replace("""    const plank = best => ({ workout: 'plank', count: 1, best, total: best, clean: 1, errors: {}, date: START });
    assert.equal(news(plank(31), [plank(20), plank(26)]).text, '比上次多撐 5 秒，是目前最久的一次');
});
""","""    const plank = (best, days) => ({ workout: 'plank', count: 1, best, total: best, clean: 1, errors: {}, date: START - days * 86400000 });
    assert.equal(news(plank(31, 0), [plank(20, 2), plank(26, 1)]).text, '比上次多撐 5 秒，是目前最久的一次');
});

test('今天連著做的第幾組（12/24）：幾分鐘前剛做完的叫「上一組」，改天的叫「上次」；中間夾著別的動作也算，隔太久、紀錄壞掉不算', () => {
    const MIN = 60000, at = (min, count = 10, workout = 'squat') => ({ ...sum(TEN), workout, count, date: START + min * MIN, minutes: 1 });
    // 做 1 分鐘、休息 2 分鐘，做三組
    const sets = [at(0), at(3, 9), at(6, 8)];
    assert.deepEqual(sets.map((s, i) => setNumber(s, sets.slice(0, i))), [1, 2, 3]);
    assert.deepEqual([setText(sets[0], []), setText(sets[2], sets.slice(0, 2))], ['', '第 3 組']);
    assert.equal(news(sets[2], sets.slice(0, 2)).text, '比上一組少 1 下');
    assert.deepEqual(compare(sets[2], sets[1])[0], '比上一組少 1 下');
    // 智慧課表輪著做：中間夾著別的動作
    const round = [at(0), at(2, 8, 'pushup'), at(4, 10, 'lunge'), at(7)];
    assert.equal(setNumber(round[3], round.slice(0, 3)), 2);
    // 上一組做完 15 分鐘以內才算；上午一次、下午一次是兩回事
    assert.deepEqual([setNumber(at(16), [at(0)]), setNumber(at(16.1), [at(0)]), setNumber(at(300), [at(0)])], [2, 1, 1]);
    assert.equal(news(at(300, 12), [at(0)]).text, '比上次多 2 下');
    // 手機時間被調過（紀錄比較晚）、紀錄壞掉：當作第一組，不會出錯
    assert.deepEqual([setNumber(at(0), [at(50)]), setNumber(at(0), [null, 'x', { workout: 'squat' }]), setNumber(at(0), null)], [1, 1, 1]);
});
""")
t=t[:a]+s+t[b:]
open('tests/score-card.test.mjs','w',encoding='utf8').write(t)
