// Zenodo 每一段：網站數到幾下（和原本的比）：node zall.mjs <專案> <輸出>
import { join } from 'node:path'; import { pathToFileURL } from 'node:url'; import { writeFile } from 'node:fs/promises';
const [W, OUT] = process.argv.slice(2), { analyzeFolder } = await import(pathToFileURL(join(W, 'tools/zenodo-squat.mjs')).href); const { results } = await analyzeFolder('/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/datasets/zenodo_squat_18859797/data');
await writeFile(OUT, JSON.stringify(results.map(r => [r.file, r.view, r.items.length, r.items.map(x => (x.front ? 'F' : 'S') + x.start.toFixed(1) + '~' + x.end.toFixed(1)).join(' '), r.hip])));
