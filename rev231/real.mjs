// 真人的影片當成「第 1 組」走完整條路：網站數到幾下、另外找到幾下太淺、看得到腿的時間、做對的比例（舊、新）
import { readFile } from 'node:fs/promises';
const root = process.argv[2], dir = process.argv[3];
const { analyzeOne } = await import(root + '/js/data/report-core.js');
const { setResult } = await import(root + '/js/data/test-report.js');
const { trialPeople } = await import(root + '/js/data/trial-report.js');
for (const f of process.argv.slice(4)) {
    const j = JSON.parse(await readFile(dir + '/' + f + '.json', 'utf8'));
    j.meta.test = { subject: 'A', condition: 'try1', reps: 10 };
    const r = await analyzeOne(JSON.stringify(j)), row = setResult(r.info, r.items, r.kind, r.startedAt, f, r.model, r.more), s = trialPeople([row])[0].sets[0];
    console.log(f.replace(/_squat|_side_A/g, ''), '數到', row.counted, 'marks', row.marks, '太淺沒算', row.reps.filter(x => x.mark === null).length, '看得到腿', row.seen.toFixed(2), '｜以前', s.right + '／' + s.judged, '現在', s.share === null ? '不算（拍不清楚）' : s.right + '／' + s.total);
}
