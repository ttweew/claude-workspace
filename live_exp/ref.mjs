// 側面數到幾下：原始大小、縮成 480 寬；同一次動作正面那支手機數到幾下當參考
import { readFile } from 'node:fs/promises'; import { existsSync } from 'node:fs'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const [W, REC, SM] = process.argv.slice(2), { analyzeFile } = await import(pathToFileURL(join(W, 'tools/mendeley.mjs')).href); const n = async (d, f, ex) => existsSync(join(d, f)) ? (await analyzeFile(await readFile(join(d, f), 'utf8'), ex)).items?.length ?? -1 : null;
const names = (await readFile('list.txt', 'utf8')).trim().split('\n'); let s = { big: 0, small: 0, both: 0 }, tot = [0, 0, 0];
for (const x of names) { const ex = /squat/.test(x) ? 'squat' : 'push_up'; const [f, d, a, b] = await Promise.all([n(REC, x.replace('_side', '_front') + '_A.json', ex), n(REC, x.replace('_side', '_diagonal') + '_A.json', ex), n(REC, x + '_A.json', ex), n(SM, x + '_A.json', ex)]);
  tot = [tot[0] + f, tot[1] + a, tot[2] + b]; if (a !== b) { const da = Math.abs(a - f), db = Math.abs(b - f); s[da < db ? 'big' : db < da ? 'small' : 'both']++; console.log(x.replace('subject_', 's'), '正面', f, '斜', d, '｜側面 原始', a, '縮小', b, da < db ? '原始比較近' : db < da ? '縮小比較近' : '一樣'); } }
console.log('次數不一樣的裡面，比較接近正面的：', s, '合計 正面、原始、縮小', tot);
