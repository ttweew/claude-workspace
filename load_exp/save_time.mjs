const [root] = process.argv.slice(2);
const H = await import(root + '/tests/browser/harness.mjs');
const site = await H.serve(), browser = await H.launch();
const { context, page } = await H.open(browser, []);
await page.goto(site.base + 'help.html');
for (const minutes of [0.5, 2, 5]) {
    const r = await page.evaluate(async minutes => {
        const { PoseRecorder: Recorder, buildFile } = await import('./js/data/recorder.js'), { saveRecording } = await import('./js/data/library.js');
        const rec = new Recorder();
        rec.start({ app: 'x', workout: 'squat', videoWidth: 640, videoHeight: 480 }, 1200);
        const pts = () => Array.from({ length: 33 }, () => ({ x: Math.random(), y: Math.random(), z: Math.random(), visibility: Math.random() }));
        const n = Math.round(minutes * 60 * 30);
        for (let i = 0; i < n; i++) rec.add(i * 33.3, pts(), pts(), pts(), pts());
        rec.stop();
        const t0 = performance.now(), blob = await buildFile(rec.jsonChunks(), 'application/json'), t1 = performance.now();
        await saveRecording({ name: 'x' + minutes, meta: rec.meta, seconds: rec.seconds, frames: rec.frameCount, blob });
        return { minutes, frames: rec.frameCount, mb: +(blob.size / 1e6).toFixed(1), build: Math.round(t1 - t0), total: Math.round(performance.now() - t0) };
    }, minutes);
    console.log(JSON.stringify(r));
}
await browser.close(); await site.close();
