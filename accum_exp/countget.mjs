import { join } from 'node:path'; import { pathToFileURL } from 'node:url'; const { simRows, VARIED } = await import(pathToFileURL(join(process.argv[2], 'tools/real-activity.mjs')).href);
for (const v of [[['raise', 240]], [['raise', 240], ['getup', 200]], [['getup', 200]], [['getup', 20]]]) { const r = await simRows({ varied: v, distances: [] }); console.log(JSON.stringify(v), r.length); }
