def edit(p, pairs):
    t=open(p,encoding='utf8').read()
    for a,b in pairs:
        assert t.count(a)==1,(p,t.count(a),a[:90]); t=t.replace(a,b)
    open(p,'w',encoding='utf8').write(t)
edit('js/analysis/plan.js',[("""        this.each = once.length;
""","""        this.once = once;        // 一輪的項目（做完再做一次同一套用）
        this.each = once.length;
""")])
edit('js/analysis/week.js',[
("""//   同一天做第二組時不再說；本來就超過目標的也不說
export function weekNews(history, goal, now = Date.now()) {
    const w = weekOf(history, goal, now), today = key(new Date(now));
    return w.n === goal && dated(history).filter(s => key(new Date(s.date)) === today).length === 1 ? '最近 7 天運動 ' + w.n + ' 天，做到每週的目標' : '';
}""","""//   run：這次開鏡頭存了幾筆（智慧課表一次好幾筆）。今天已經做過的不再說；本來就超過目標的也不說
export function weekNews(history, goal, run = 1, now = Date.now()) {
    const w = weekOf(history, goal, now), today = key(new Date(now));
    return w.n === goal && dated(history).filter(s => key(new Date(s.date)) === today).length <= run ? '最近 7 天運動 ' + w.n + ' 天，做到每週的目標' : '';
}"""),
])
edit('js/cloud/ai-coach.js',[("""    data[f.kind === 'hold' ? '下次撐幾秒' : '下次做幾下'] = f.next.goal;
""","""    if (f.next) data[f.kind === 'hold' ? '下次撐幾秒' : '下次做幾下'] = f.next.goal;
""")])
edit('js/pages/main.js',[
("""week: old || fromDemo ? '' : weekNews(loadHistory(), weekGoal) });""","""week: old || fromDemo ? '' : weekNews(loadHistory(), weekGoal, runSessions.length) });"""),
("""    rsAgain.hidden = fromDemo;
""","""    rsAgain.hidden = fromDemo;
    rsAgain.textContent = '再做一組';
    againPlan = null;      // 課表做完的由 closeCamera 再放上來
"""),
("""// 還能再做幾下（12/24）：答案記進這次開鏡頭做的每一筆""","""let againPlan = null;      // 課表做完了：「再做一組」換成「再做一次課表」{ steps, rounds }（12/24；以前會變成自由模式，不計次）
// 還能再做幾下（12/24）：答案記進這次開鏡頭做的每一筆"""),
("""    // 智慧課表到關鏡頭為止（做到一半按「結束」：做完的幾項已經各存成一次運動）
    plan = null;
""","""    // 智慧課表到關鏡頭為止（做到一半按「結束」：做完的幾項已經各存成一次運動）
    if (plan && plan.finished) {
        againPlan = { steps: plan.once, rounds: plan.rounds };
        rsAgain.textContent = '再做一次課表';
    }
    plan = null;
"""),
("""        resultAgain = true;
        setGoal = nextSetRow.target();
        showGoal(null);
        startBtn.click();
""","""        resultAgain = true;
        if (againPlan) {
            startPlan(againPlan.steps, againPlan.rounds);
            return;
        }
        // 做成績單上這個動作：課表做到一半結束、點開以前的紀錄時，現在選的可能是別的動作（12/24）
        const next = nextSetRow.target(), id = shownSummary ? shownSummary.s.workout : workout.id;
        if (id !== workout.id) setWorkout(id);
        setGoal = next;
        showGoal(null);
        startBtn.click();
"""),
])
t=open('tests/week.test.mjs',encoding='utf8').read()
t=t.replace("weekNews([at(20), at(24)], 2, now)","weekNews([at(20), at(24)], 2, 1, now)").replace("weekNews([at(20), at(24), at(24, 10)], 2, now)","weekNews([at(20), at(24), at(24, 10)], 2, 1, now)").replace("weekNews([at(18), at(20), at(24)], 2, now)","weekNews([at(18), at(20), at(24)], 2, 1, now)").replace("weekNews([at(24)], 2, now)","weekNews([at(24)], 2, 1, now)").replace("weekNews([at(17), at(20), at(24)], 2, now)","weekNews([at(17), at(20), at(24)], 2, 1, now)").replace("weekNews(bad, 2, now)","weekNews(bad, 2, 1, now)")
a="""    // 7 天以前的不算"""
assert t.count(a)==1
t=t.replace(a,"""    // 智慧課表一次存好幾筆：都是這次做的，要說；今天早上已經做過就不說
    assert.equal(weekNews([at(20), at(24, 9), at(24, 9), at(24, 9)], 2, 3, now), '最近 7 天運動 2 天，做到每週的目標');
    assert.equal(weekNews([at(20), at(24, 7), at(24, 9), at(24, 9), at(24, 9)], 2, 3, now), '');
"""+a)
open('tests/week.test.mjs','w',encoding='utf8').write(t)
# 瀏覽器測試：課表做完再做一次；點開以前的別的動作再做一組
edit('tests/browser/sets.test.mjs',[
("""    assert.deepEqual((await records(page)).map(s => [s.count, s.effort]), [[2, 'hard'], [2, 'hard']]);
""","""    assert.deepEqual((await records(page)).map(s => [s.count, s.effort]), [[2, 'hard'], [2, 'hard']]);
    // 再做一次同一套（以前做完課表按「再做一組」會變成自由模式，不計次）
    assert.equal(await text(page, 'rsAgain'), '再做一次課表');
    await page.click('#rsAgain');
    await page.waitForFunction(() => /^第 1 輪第 1／1 項：深蹲 2 下/.test(document.getElementById('activityText').textContent), null, { timeout: 20000 });
    assert.equal(await text(page, 'hudRepsName'), '目標 2');
    await page.click('#stopBtn');
"""),
("""    // 收起來再打開（以前的紀錄）：不再問
    await page.reload();
    await page.click('#lastCard');
    assert.equal(await page.isHidden('#rsNext'), true);
""","""    // 收起來再打開（以前的紀錄）：不再問；選了別的動作，再做一組還是做成績單上這個
    await page.reload();
    await page.evaluate(() => localStorage.setItem('workout', 'plank'));
    await page.reload();
    await page.click('#lastCard');
    assert.equal(await page.isHidden('#rsNext'), true);
    await page.click('#rsAgain');
    await page.waitForFunction(() => !document.getElementById('stage').hidden, null, { timeout: 20000 });
    assert.equal(await text(page, 'hudRepsName'), '深蹲');
"""),
])
