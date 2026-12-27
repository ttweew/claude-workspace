// AI 全自動：練習卡的每一種做法，不選動作，認不認得、數到幾下。node auto_all.mjs <專案> [名字裡有]
import { pathToFileURL } from 'node:url';
import { film, PHONES, FRAME } from './person_x.mjs';
import { MOVES, HOLDS } from './moves.mjs';
const wt = process.argv[2], only = process.argv[3], at = p => import(pathToFileURL(`${wt}/${p}`));
const { PosePipeline } = await at('js/skeleton/pipeline.js'), { AutoSegmenter } = await at('js/analysis/auto-segments.js'), { parseRecording } = await at('js/data/replay-core.js');
let seed = 500;
for (const [name, m] of [...Object.entries(MOVES), ...Object.entries(HOLDS)]) {
    if (only && !name.includes(only)) continue;
    const cells = [];
    for (const [view, yaws] of Object.entries({ 側面: [0, 180], 斜: [45, 135], 正面: [90] })) {
        let ok = 0, n = 0, right = 0; const as = {};
        for (const phone of Object.values(PHONES)) for (const yaw of yaws) {
            const rec = parseRecording(JSON.stringify(film(m.script(yaw), phone, { seed: seed++, workout: 'free' }))), pipe = new PosePipeline(), seg = new AutoSegmenter();
            for (const f of rec.frames) seg.update(pipe.process(f.raw, f.t, FRAME.w, FRAME.h), f.t);
            const got = seg.done(); n++;
            const mine = got.filter(g => g.workout === m.workout), c = m.n ? mine.reduce((a, g) => a + g.items.length, 0) : mine.reduce((a, g) => a + g.items.reduce((x, h) => x + h.seconds, 0), 0);
            for (const g of got) as[g.workout] = (as[g.workout] || 0) + 1; if (!got.length) as['沒認出來'] = (as['沒認出來'] || 0) + 1;
            if (m.n ? c === m.n : c > m.sec * 0.7) ok++; if (mine.length && got.length === mine.length) right++;
        }
        cells.push(`${view} 全對 ${ok}/${n} ${Object.entries(as).map(([k, v]) => k + v).join(' ')}`);
    }
    console.log(name + '｜' + cells.join('｜'));
}
