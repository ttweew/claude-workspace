// 故意做錯：每種錯 10 下，手機四種高度 × 2／3 公尺 × 正側面、偏 15°、偏 30°：報到幾下（和多報了什麼）
import { run } from './run.mjs'; import * as M from './sim.mjs';
const list = { squat: ['lean', 'heel', 'shallow', 'good'], lunge: ['lean', 'knee', 'good'], pushup: ['sag', 'pike', 'kneel', 'shallow', 'good'] }, only = process.argv[3], yaws = [0, 180, 15, 345, 30, 330];
for (const [w, kinds] of Object.entries(list)) { if (only && !only.split(',').includes(w)) continue; for (const kind of kinds) { console.log('\n' + w + '／' + kind + '  ' + yaws.map(y => (y + '°').padStart(20)).join(''));
    for (const [n, cam] of Object.entries(M.PHONES)) for (const d of [2, 3]) { const row = [];
        for (const yaw of yaws) { const r = await run(w, { d, yaw, n: 6, kind, back: false }, cam), e = {}, dp = {}; for (const x of r.reps) { for (const q of x.errors) e[q] = (e[q] || 0) + 1; dp[x.front ? '只數' : x.depth] = (dp[x.front ? '只數' : x.depth] || 0) + 1; }
            row.push((r.reps.length + ' ' + Object.entries(e).map(([k, v]) => k + v).join(',') + ' ' + Object.entries(dp).map(([k, v]) => ({ good: '位', close: '近', shallow: '淺', 只數: '只' })[k] + v).join('')).padStart(20)); }
        console.log((n + ' ' + d + 'm').padEnd(14), row.join('')); } } }
