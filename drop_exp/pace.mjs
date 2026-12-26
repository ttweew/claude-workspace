import { pathToFileURL } from 'node:url'; import { readFileSync, writeFileSync } from 'node:fs';
const P = process.argv[2]; let t = readFileSync(P + '/tests/front-count.test.mjs', 'utf8'); t = t.replace(/^test\([\s\S]*?^\}\);/gm, '').replace(/from '\.\.\//g, `from '${pathToFileURL(P).href}/`).replace(/from '\.\/helpers/g, `from '${pathToFileURL(P).href}/tests/helpers`);
t += `
const script = [stand(3, 1), ...times(3, () => [walk(3, 1.5, 2), walk(1.5, 3, 2)]), stand(3, 1)], f3 = x => x == null ? '—' : x.toFixed(3);
for (const [where, phone] of Object.entries(PHONES)) for (const fps of [30, 15]) { let seed = 11, tt = 0; const shake = () => ((seed = seed * 16807 % 2147483647) / 2147483647 - 0.5) * 0.006; const c = new FrontCounter(HIP_RULES.squat); const old = c.moved.bind(c);
  c.moved = row => { const r = old(row), l = c.low, from = c.track.find(x => x.t >= l.start); console.log(where, fps, 'start', l.start.toFixed(0), 'bottom', l.bottom.toFixed(0), 'end', row.t.toFixed(0), '往下', f3((l.y - c.top.y) / c.leg), '腿', f3(c.leg), 'seen', l.seen ? f3(l.seen.leg) + '@' + f3(l.seen.y) : '沒看到腳', 'top.leg', f3(c.top.leg), '軀幹 低/始', f3(l.torso / from.torso), '尾/始', f3(row.torso / from.torso), '→', r ? '不算' : '算'); return r; };
  for (const [sec, f] of script) for (let k = 1; k <= Math.round(sec * fps); k++) { const lm = person(f(k / Math.round(sec * fps)), phone); for (const q of lm) { q.x += shake(); q.y += shake(); } const o = c.update(lm, tt += 1000 / fps); if (o.rep) console.log('  數到', JSON.stringify(o.rep)); } }`;
writeFileSync('/tmp/pace_run.mjs', t);
