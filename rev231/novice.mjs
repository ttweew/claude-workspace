// 新手第 1 組有 5 下蹲得太淺（膝蓋只到 142°，網站不算一下），第 3 組 10 下都做對：現在的報表怎麼說
const root = process.argv[2];
const { film, FRAME, hump, PHONES, squat } = await import(root + '/tests/person.mjs');
const { PoseRecorder } = await import(root + '/js/data/recorder.js');
const { testMeta } = await import(root + '/js/data/test-mode.js');
const { analyzeOne } = await import(root + '/js/data/report-core.js');
const { markRedos, setResult } = await import(root + '/js/data/test-report.js');
const { trialSummary, trialPeople } = await import(root + '/js/data/trial-report.js');
export function setOf(subject, condition, knees, { coach = false, minute = 0 } = {}) {
    const at = { x: 0, z: 2.6, yaw: 0 }, still = sec => [sec, () => ({ pose: squat(), ...at })];
    const script = [still(2.5), ...knees.flatMap(k => [[2.4, u => ({ pose: squat({ knee: 174 - (174 - k) * hump(u) }), ...at })], still(0.3)]), still(1.5)];
    const shot = film(script, PHONES.桌上, { frame: FRAME, seed: 7 + minute }), rec = new PoseRecorder();
    rec.start({ videoWidth: FRAME.w, videoHeight: FRAME.h, workout: 'squat', test: testMeta(subject, condition, 'squat', coach), synthetic: true });
    for (const f of shot.frames) rec.add(f.t, f.landmarks.map(([x, y, z, visibility]) => ({ x, y, z, visibility })), null);
    rec.stop();
    rec.meta.startedAt = new Date(Date.UTC(2026, 11, 27, 1, minute)).toISOString();
    return { name: subject + condition + '.json', text: rec.toJSON() };
}
const rows = [];
for (const [name, knees] of [['都做對', Array(10).fill(58)], ['5 下只到 142°', [...Array(5).fill(142), ...Array(5).fill(58)]], ['5 下只到 130°', [...Array(5).fill(130), ...Array(5).fill(58)]]]) {
    const r = await analyzeOne(setOf('A', 'try1', knees).text), row = setResult(r.info, r.items, r.kind, r.startedAt, name, r.model, r.more);
    const p = trialPeople([row])[0].sets[0];
    console.log(name, '網站數到', row.counted, 'marks', row.marks, '→ 做對', p.right + '／' + p.judged, 'share', p.share);
}
