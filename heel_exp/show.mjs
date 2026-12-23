import { readFileSync } from 'node:fs'; const med = l => [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)];
const reps = JSON.parse(readFileSync(process.argv[2])), all = process.argv[3] === 'all';
for (const r of reps) { const hot = r.rows.filter(x => x.up > 0.14); if (!all && !r.errors.includes('heel')) continue; if (!hot.length) continue;
    const c = f => med(hot.map(f)).toFixed(2);
    console.log(r.clip.replace('subject_0', 's').replace('_squat', '').padEnd(14), String(r.n).padStart(2), '格', String(hot.length).padStart(2), '| 腳跟像', c(x => x.h[0]), '原地', c(x => x.h[3]), '升', c(x => -x.h[2]), '| 腳尖像', c(x => x.o[0]), '升', c(x => -x.o[2]), '| 相對', c(x => x.o[2] - x.h[2]), '紋理', c(x => x.h[4]), c(x => x.o[4]), '| AI說', c(x => x.up)); }
