// 模擬的人：同樣的蹲法，手機放不同高度、不同距離、人站歪一點（轉 0～30°），「還差幾度」會差多少；兩個方向都看
const W = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/wt_power/';
const { film, FRAME, hump, PHONES, squat } = await import(W + 'tests/person.mjs'), { PoseRecorder } = await import(W + 'js/data/recorder.js'), { testMeta } = await import(W + 'js/data/test-mode.js'), { analyzeOne } = await import(W + 'js/data/report-core.js');
async function short(knee, phone, { yaw = 0, d = 2.6, roll = 0 } = {}) {
    const at = { x: 0, z: d, yaw }, still = s => [s, () => ({ pose: squat(), ...at })], rep = [2.4, u => ({ pose: squat({ knee: 174 - (174 - knee) * hump(u) }), ...at })];
    const shot = film([still(2), ...Array.from({ length: 6 }, () => [rep, still(0.3)]).flat(), still(1)], phone, { frame: FRAME, seed: 3 }), rec = new PoseRecorder();
    rec.start({ videoWidth: FRAME.w, videoHeight: FRAME.h, workout: 'squat', test: testMeta('A', 'try1', 'squat', false), synthetic: true });
    const r = roll * Math.PI / 180, turn = ([x, y, z, v]) => { const X = (x - 0.5) * FRAME.w, Y = (y - 0.5) * FRAME.h; return { x: 0.5 + (X * Math.cos(r) - Y * Math.sin(r)) / FRAME.w, y: 0.5 + (X * Math.sin(r) + Y * Math.cos(r)) / FRAME.h, z, visibility: v }; };
    for (const f of shot.frames) rec.add(f.t, f.landmarks.map(turn), null); rec.stop(); rec.meta.startedAt = '2027-01-02T01:00:00Z';
    const a = await analyzeOne(rec.toJSON()); return a.more.short === null ? '算不出' : a.more.short.toFixed(1) + (a.items.length === 6 ? '' : '（數到 ' + a.items.length + '）');
}
for (const knee of [70, 90]) {
    console.log('膝蓋 ' + knee + '°：手機高度', (await Promise.all(Object.entries(PHONES).map(async ([n, p]) => n + ' ' + await short(knee, p)))).join('｜'));
    console.log('  站的距離', (await Promise.all([2, 2.6, 3.2].map(async d => d + ' 公尺 ' + await short(knee, PHONES.桌上, { d })))).join('｜'));
    console.log('  人轉幾度', (await Promise.all([-20, -10, 0, 10, 20, 30, 170, 180, 190].map(async yaw => yaw + '° ' + await short(knee, PHONES.桌上, { yaw })))).join('｜'));
    console.log('  手機左右歪', (await Promise.all([-4, -2, 0, 2, 4].map(async roll => roll + '°：' + await short(knee, PHONES.桌上, { roll }) + '，轉過來站 ' + await short(knee, PHONES.桌上, { roll, yaw: 180 })))).join('｜'));
}
