// 模擬的人往內夾幾公分 → 網站量到兩膝是兩腳的百分之幾、判不判內夾、超過門檻多久
const W = process.argv[2];
const { film, hump, PHONES, squat } = await import(W + '/tests/person.mjs');
const { parseRecording, analyzeRecording } = await import(W + '/js/data/replay-core.js');
const { CAVE } = await import(W + '/js/analysis/form.js');
const far = { x: 0, z: 2.6, yaw: 90 }, still = sec => [sec, () => ({ pose: squat(), ...far })];
const rep = cave => [[2.6, u => { const v = hump(u); return { pose: squat({ knee: 174 - 112 * v, cave: cave * v }), ...far }; }], still(0.4)];
console.log('門檻', CAVE);
for (const c of [0, 0.03, 0.04, 0.05, 0.055, 0.06, 0.065, 0.07, 0.08, 0.09]) {
  const shot = film([still(2.5), ...[c, c, c].flatMap(rep), still(1)], PHONES.桌上, { workout: 'squat' });
  for (const every of [1, 2, 3]) {
    const s = { ...shot, frames: shot.frames.filter((_, i) => i % every === 0) };
    const { reps } = await analyzeRecording(parseRecording(JSON.stringify(s)), 480, 640, { workout: 'squat' });
    console.log(`夾 ${c * 100} 公分 每 ${every} 格取 1：`, reps.map(r => `${r.knees}%${r.errors.includes('cave') ? ' 內夾' : ''}（最窄 ${r.peaks?.cave?.toFixed(1)}）`).join('  '));
  }
}
