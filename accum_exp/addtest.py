p='/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/wt_split/tests/real-activity.test.mjs'
s=open(p,encoding='utf-8').read()
s=s.replace("import { holdFrames, messy, plantedFrames, readRowsTable,","import { ARMS, holdFrames, messy, plantedFrames, readRowsTable, rearm,",1)
mark="test('模擬的分腿蹲、手撐桌子、抬腿（12/27）"
assert s.count(mark)==1
new='''test('真人的深蹲，手換個位置再練一次（12/27）：只動手肘、手腕；垂著、叉腰、抱胸擺在對的地方；換了還是認得出深蹲', () => {
    const aspect = FRAME.w / FRAME.h, random = seed => { let r = seed; return () => (r = (r * 16807) % 2147483647) / 2147483647; }, middle = list => list.sort((a, b) => a - b)[list.length >> 1];
    const moving = new Set(['LEFT_ELBOW', 'RIGHT_ELBOW', 'LEFT_WRIST', 'RIGHT_WRIST'].map(k => P[k]));
    // yaw 0 是側面、90 面對手機
    for (const yaw of [0, 45, 90]) for (const how of ARMS) {
        const script = Array.from({ length: 5 }, () => [2.4, u => ({ pose: squat({ knee: 174 - 90 * hump(u) }), x: 0, z: 2.5, yaw })]);
        const before = framesOf(film(script, PHONES.桌上, { workout: 'squat', seed: 5 })), copy = structuredClone(before), after = rearm(before, how, aspect, random(77)), name = how + ' ' + yaw + '°';
        assert.deepEqual(before, copy, '不改到原本的');
        assert.deepEqual(after, rearm(before, how, aspect, random(77)), '一樣的種子一樣的結果');
        assert.ok(after.every((f, i) => f.t === before[i].t && f.raw.every((q, k) => moving.has(k) || JSON.stringify(q) === JSON.stringify(before[i].raw[k]))), name + '：身體和腿不動');
        const at = (f, k) => ({ x: f.raw[P[k]].x * aspect, y: f.raw[P[k]].y }), T = Math.max(...after.map(f => Math.hypot(at(f, 'LEFT_SHOULDER').x - at(f, 'LEFT_HIP').x, at(f, 'LEFT_SHOULDER').y - at(f, 'LEFT_HIP').y)));
        const typical = measure => middle(after.flatMap(f => ['LEFT', 'RIGHT'].map(side => measure(side, k => at(f, side + '_' + k), (at(f, 'LEFT_SHOULDER').x + at(f, 'RIGHT_SHOULDER').x) / 2) / T)));
        const below = typical((_, p) => p('WRIST').y - p('SHOULDER').y), fromHip = typical((_, p) => Math.hypot(p('WRIST').x - p('HIP').x, p('WRIST').y - p('HIP').y));
        if (how === '垂著') assert.ok(below > 0.95 && below < 1.15 && typical((_, p) => Math.abs(p('WRIST').x - p('SHOULDER').x)) < 0.3, name + '：手在肩膀正下方 ' + below);
        if (how === '叉腰') assert.ok(fromHip < 0.25, name + '：手在屁股旁邊 ' + fromHip);
        if (how === '抱胸') assert.ok(below > 0.15 && below < 0.5, name + '：手在胸前 ' + below);
        if (how === '叉腰' && yaw === 90) assert.ok(typical((_, p, mid) => Math.abs(p('ELBOW').x - mid) - Math.abs(p('SHOULDER').x - mid)) > 0.15, '面對手機叉腰，手肘在肩膀外面');
        const guesses = windowsOfFrames(after, FRAME.w, FRAME.h).map(w => guessActivity(w.x));
        assert.ok(guesses.filter(g => g.label === 'squat').length >= guesses.length * 0.8, name + '：' + guesses.map(g => g.label));
    }
    assert.equal(rearm([{ t: 0, raw: null }], '垂著', aspect, random(5)), null, '整份都看不到人');
});

'''
s=s.replace(mark,new+mark); open(p,'w',encoding='utf-8').write(s)
