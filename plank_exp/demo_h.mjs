import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const W = process.argv[2], imp = p => import(pathToFileURL(join(W, p)).href), { propHeight } = await imp('js/analysis/prop.js'), { demoLandmarks } = await imp('js/data/synth.js').then(m => (m.demoLandmarks ? m : import(pathToFileURL(join(W, 'tests/helpers.mjs')).href))).catch(() => ({}));
console.log(typeof demoLandmarks);
