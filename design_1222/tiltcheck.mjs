import { createRequire } from 'node:module';
const { chromium } = createRequire('/home/user/claude-workspace/package.json')('playwright');
import { createServer } from 'node:http';
const s = createServer((q, r) => { r.writeHead(200, { 'Content-Type': 'text/html' }).end('<button id=b>x</button>'); });
await new Promise(d => s.listen(0, '127.0.0.1', d));
const b = await chromium.launch();
const c = await b.newContext(), p = await c.newPage();
await p.goto('http://127.0.0.1:' + s.address().port + '/');
console.log(b.version(), await p.evaluate(async () => {
  const out = { fn: typeof DeviceOrientationEvent.requestPermission, ev: [] };
  addEventListener('deviceorientation', e => out.ev.push([e.beta, e.gamma]));
  await new Promise(d => setTimeout(d, 400));
  try { out.noGesture = await DeviceOrientationEvent.requestPermission(); } catch (e) { out.noGesture = String(e); }
  return out;
}));
await p.evaluate(() => { document.getElementById('b').onclick = async () => { try { window.r = await DeviceOrientationEvent.requestPermission(); } catch (e) { window.r = String(e); } }; });
await p.click('#b'); await p.waitForTimeout(300);
console.log(await p.evaluate(() => window.r));
const cdp = await c.newCDPSession(p);
await cdp.send('DeviceOrientation.setDeviceOrientationOverride', { alpha: 0, beta: 70, gamma: 0 });
await p.waitForTimeout(300);
console.log(await p.evaluate(() => new Promise(d => { const l = []; addEventListener('deviceorientation', e => l.push([e.beta, e.gamma])); setTimeout(() => d(l.slice(0, 3)), 300); })));
await b.close(); s.close();
