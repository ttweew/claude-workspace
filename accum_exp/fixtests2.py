W='/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/wt_split/'
def edit(name, pairs):
    p=W+name; s=open(p,encoding='utf-8').read()
    for a,b in pairs:
        assert s.count(a)==1,(name,s.count(a),a[:70]); s=s.replace(a,b)
    open(p,'w',encoding='utf-8').write(s)
edit('tests/workouts.test.mjs',[("""    // 把伏地挺身的骨架轉 90°（變成站著）
    let t = 0, prompt = null;
    const upright = depth => demoLandmarks('pushup', depth).map(p => ({ ...p, x: 0.5 + (p.y - 0.5) * 0.75, y: 0.5 - (p.x - 0.5) * 1.333 }));
""","""    // 把伏地挺身的骨架轉 90°，再把身體扶正（變成站直了彎手肘）
    // 只轉不扶正的話，身體還斜著 15～23°、手撐在胸前的高度，那是推牆壁（12/27 起，斜著撐在東西上算撐好了：incline.js）
    let t = 0, prompt = null;
    const upright = depth => {
        const turned = demoLandmarks('pushup', depth).map(p => ({ ...p, x: 0.5 + (p.y - 0.5) * 0.75, y: 0.5 - (p.x - 0.5) * 1.333 }));
        const foot = turned[P.LEFT_ANKLE], neck = turned[P.LEFT_SHOULDER], slope = (neck.x - foot.x) / (neck.y - foot.y);
        return turned.map(p => ({ ...p, x: p.x - (p.y - foot.y) * slope }));
    };
""")])
edit('tests/auto-mode.test.mjs',[
("    return tracker.items.length;\n}\n\ntest('自由模式開始","    return tracker.items;\n}\n\ntest('自由模式開始"),
("""        // 大約 5 秒認出來；那時已經做了一下，是重算出來的
        assert.ok(r.switches[0].at < 7000, subject + ' ' + id + ' ' + r.switches[0].at);
        assert.equal(r.switches[0].backfilled, 1, subject + ' ' + id);
        assert.deepEqual(r.counts, [[id, full(set, id)]], subject + ' ' + id);
        assert.equal(full(set, id), 10);
""","""        // 4～6 秒認出來；那時已經做完的（0 或 1 下）是重算出來的，正在做的那一下接著數（12/27 起快的 4.6 秒就認出來，第 1 下還沒做完）
        const items = full(set, id), at = r.switches[0].at;
        assert.ok(at < 7000, subject + ' ' + id + ' ' + at);
        assert.equal(r.switches[0].backfilled, items.filter(it => it.end * 1000 <= at).length, subject + ' ' + id);
        assert.deepEqual(r.counts, [[id, items.length]], subject + ' ' + id);
        assert.equal(items.length, 10);
""")])
