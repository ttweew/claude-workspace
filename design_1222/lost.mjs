import { pathToFileURL } from 'node:url';
import path from 'node:path';
const [root, out] = process.argv.slice(2);
const h = await import(pathToFileURL(path.join(root, 'tests/browser/harness.mjs')).href);
const site = await h.serve(), b = await h.launch();
const { context, page } = await h.open(b, [], { width: 390, height: 844, mobile: true });
await context.route('**/claude-workspace/**', async route => { const p = new URL(route.request().url()).pathname.replace('/claude-workspace/', ''); route.fulfill({ response: await context.request.get(site.base + p) }); });
await page.goto(site.base + '404.html'); await page.waitForTimeout(500); await page.screenshot({ path: out }); await b.close(); await site.close();
