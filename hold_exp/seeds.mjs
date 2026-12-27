// 換亂數種子重練，棒式的 AI 會不會學歪：每一種組合答對的比例。node seeds.mjs <程式>
const [W] = process.argv.slice(2), m = p => import(W + '/' + p);
const { cartoonRows } = await m('tools/train.mjs'), { trainModel } = await m('js/analysis/forest.js'), J = await m('js/analysis/ai-judge.js'), { SAG, PIKE, bendDegrees } = await m('js/analysis/form.js');
const S = bendDegrees(SAG), K = bendDegrees(PIKE), all = (await cartoonRows('ABCDEFGH'.split(''))).filter(r => r.workout === 'plank');
const exam = model => { let ok = 0, n = 0; for (const holdSway of [null, 0.3, 1, 3, 8]) for (let sag = -40; sag <= 40; sag += 2) for (let pike = -40; pike <= 40; pike += 2) { if ((sag > S && pike > K) || Math.abs(sag - S) < 3 || Math.abs(pike - K) < 3) continue; n++; if (J.voteOf(model, { holdSway, sag, pike }).label === (sag > S ? 'sag' : pike > K ? 'pike' : 'good')) ok++; } return Math.round(ok / n * 100); };
for (const copies of [0, 1, 3]) console.log(copies, '份', Array.from({ length: 10 }, (_, i) => exam(trainModel('plank', all.slice(0, 144 * (1 + copies)).filter((r, k) => k < 144 || (k - 144) % 3 < copies || copies === 3), { seed: i + 1 })) + '%').join(' '));
