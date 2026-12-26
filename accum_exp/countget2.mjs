import { join } from 'node:path'; import { pathToFileURL } from 'node:url'; const { simRows, VARIED } = await import(pathToFileURL(join(process.argv[2], 'tools/real-activity.mjs')).href);
const v = VARIED.slice(0, +process.argv[3]), r = await simRows({ varied: v, distances: [] }), c = {}; for (const x of r) c[x.l] = (c[x.l] || 0) + 1; console.log(v.at(-1)[0], JSON.stringify(c));
