// 把每個圖的幾個時間點的座標印成 JSON，交給 figs.py 畫成圖，用眼睛看對不對（不用開瀏覽器）
const root = process.argv[2];
globalThis.window = {};
const { FIGURES } = await import(root + '/js/ui/figures.js');
const out = {};
for (const [id, fig] of Object.entries(FIGURES)) {
    const at = fig.hold ? [0] : fig.loop ? [0, 0.25, 0.5, 0.75] : [0, 0.5, 1];
    out[id] = { props: fig.props || '', cells: at.map(d => { const { lines, joints, head } = fig.pose(d); return { lines, joints, head }; }) };
}
console.log(JSON.stringify(out));
