// 3D 動作實驗室的操作（12/1）：視角按鈕、拖曳／方向鍵轉、軌跡選單、時間拉桿和播放
// 數學在 js/analysis/motion3d.js、畫圖在 js/ui/lab3d-view.js；接進重播分析（游標、播放共用）在 js/pages/replay.js
import { pointsAt, footFrame, isLying, levelFloor, smoothWorld, sceneOf, presetView, VIEW_IDS, VIEW_NAMES, isView, clampPitch, TRACKS, TRACK_IDS, isTrack, trackFor,
    trackRange, trackPoints, travelOf, travelLine, POINTS } from '../analysis/motion3d.js';
import { drawLab } from './lab3d-view.js';

const DRAG = 0.01;                    // 拖曳：每個像素轉 0.01 弧度（拖 100 像素轉約 57°）
const KEY_STEP = 15 * Math.PI / 180;  // 方向鍵：一下轉 15°
const ANIMATE_MS = 350;               // 按視角按鈕：0.35 秒轉過去（看得出是同一個人轉過去，不是換了一張圖）
// 方向鍵：[左右轉, 上下轉]；←→ 和往左右拖一樣，↑ 從比較上面看、↓ 從比較下面看
const KEYS = new Map([['ArrowLeft', [1, 0]], ['ArrowRight', [-1, 0]], ['ArrowUp', [0, 1]], ['ArrowDown', [0, -1]]]);
const NO_TRACK = 'none';

// els：{ none（沒有 3D 座標時的說明）, body（有 3D 座標時的整塊）, canvas, views（放視角按鈕）, track（軌跡選單）,
//        play（播放按鈕）, time（時間拉桿）, clock（時間）, readout（移動距離那一句）}
// onSeek(i)：時間拉桿拉到第 i 格；onPlay()：按了播放／暫停
// 回傳 { load(analysis), draw(i), setPlaying(on) }
export function setupLab3d(els, { onSeek, onPlay }) {
    const { none, body, canvas, views, track, play, time, clock, readout } = els;
    let data = null;        // { world（再平滑過的 3D 座標）, n, times, reps, rawVis, scene }
    let view = { yaw: 0, pitch: 0 };
    let viewId = 'angle';   // 現在按著的視角按鈕；自己拖過、按過方向鍵是 null
    let cursor = 0;
    let trackId = 'hip';
    let animation = null;
    let cache = null;       // 軌跡：同一段、同一點不用每一格重算 { key, list, travel }

    const buttons = VIEW_IDS.map(id => {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.view = id;
        button.textContent = VIEW_NAMES[id];
        button.addEventListener('click', () => turnTo(id));
        return button;
    });
    views.replaceChildren(...buttons);
    track.replaceChildren(...[[NO_TRACK, '不顯示'], ...TRACK_IDS.map(id => [id, TRACKS[id].name])].map(([value, text]) => {
        const option = document.createElement('option');
        option.value = value;
        option.textContent = text;
        return option;
    }));
    track.addEventListener('change', () => {
        // 選單的值被改過（開發工具）：不是清單裡的就改回原本的
        if (track.value !== NO_TRACK && !isTrack(track.value)) {
            track.value = trackId;
            return;
        }
        trackId = track.value;
        render();
    });
    play.addEventListener('click', () => { if (data) onPlay(); });
    time.addEventListener('input', () => {
        const i = Number(time.value);
        if (data && Number.isInteger(i) && i >= 0 && i < data.n) onSeek(i);
    });

    // 拖曳：滑鼠可以左右、上下轉；手機上下滑是捲動頁面（touch-action: pan-y），左右滑才是轉
    let drag = null;
    canvas.addEventListener('pointerdown', e => {
        if (!data) return;
        stopAnimation();
        drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
        try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* 抓不到也照樣可以拖 */ }
    });
    canvas.addEventListener('pointermove', e => {
        if (!drag || e.pointerId !== drag.id) return;
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        drag.x = e.clientX;
        drag.y = e.clientY;
        if (dx || dy) setView({ yaw: view.yaw - dx * DRAG, pitch: clampPitch(view.pitch + dy * DRAG) }, null);
    });
    const endDrag = e => { if (drag && e.pointerId === drag.id) drag = null; };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);
    canvas.addEventListener('keydown', e => {
        const turn = KEYS.get(e.key);
        if (!data || !turn) return;
        e.preventDefault();
        stopAnimation();
        setView({ yaw: view.yaw + turn[0] * KEY_STEP, pitch: clampPitch(view.pitch + turn[1] * KEY_STEP) }, null);
    });

    function stopAnimation() {
        if (animation) cancelAnimationFrame(animation);
        animation = null;
    }
    function setView(next, id) {
        view = next;
        viewId = id;
        mark();
        render();
    }
    function mark() {
        for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.view === viewId));
        canvas.setAttribute('aria-label', '立體骨架，' + (viewId ? '從' + VIEW_NAMES[viewId] + '看' : '自己轉的角度') + '。拖曳或用方向鍵轉動');
    }
    // 按視角按鈕：轉過去（走比較近的那一邊）；系統設定「減少動態效果」時直接跳過去
    function turnTo(id) {
        if (!data || !isView(id)) return;
        stopAnimation();
        const target = presetView(id, data.scene.axes);
        let reduce = false;
        try { reduce = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (err) { /* 舊瀏覽器：照樣轉 */ }
        if (reduce) {
            setView(target, id);
            return;
        }
        const from = view, start = performance.now();
        const turn = Math.atan2(Math.sin(target.yaw - from.yaw), Math.cos(target.yaw - from.yaw));
        viewId = id;
        mark();
        const tick = now => {
            const u = Math.min(1, (now - start) / ANIMATE_MS);
            const e = u * u * (3 - 2 * u);
            view = { yaw: from.yaw + turn * e, pitch: from.pitch + (target.pitch - from.pitch) * e };
            render();
            animation = u < 1 ? requestAnimationFrame(tick) : null;
        };
        animation = requestAnimationFrame(tick);
    }

    function render() {
        if (!data) return;
        const w = canvas.clientWidth, h = canvas.clientHeight;
        if (!w || !h) return;   // 看不到（頁面還沒排好）時不畫
        const dpr = window.devicePixelRatio || 1;
        const W = Math.round(w * dpr), H = Math.round(h * dpr);
        if (canvas.width !== W || canvas.height !== H) {
            canvas.width = W;
            canvas.height = H;
        }
        const { world, times, reps, rawVis, scene, lying } = data;
        const raw = pointsAt(world, cursor);
        const points = raw && footFrame(raw, lying);
        let list = [], travel = null, rep = null;
        if (trackId !== NO_TRACK) {
            const range = trackRange(times, cursor, reps);
            const key = range.from + '|' + range.to + '|' + trackId;
            if (!cache || cache.key !== key) {
                const found = trackPoints(world, range.from, range.to, trackId, lying);
                cache = { key, list: found, travel: travelOf(found, scene.axes) };
            }
            ({ list, travel } = cache);
            rep = range.rep;
        }
        drawLab(canvas.getContext('2d'), {
            scene, view, points, seen: j => rawVis[cursor * POINTS + j] === 1, track: list, now: cursor, width: w, height: h, dpr
        });
        readout.textContent = !points ? '這一格沒有 3D 座標' : trackId === NO_TRACK ? '' : travelLine(travel, trackId, rep);
    }

    return {
        // analysis：{ world, n, times, reps, rawVis, workout, hasWorld }（replay-core.js 的結果）
        load({ world, n, times, reps, rawVis, workout, hasWorld }) {
            stopAnimation();
            cache = null;
            // 前後一起平均一次（motion3d.js 的 smoothWorld：重播時整段都在手上，深度的抖動可以再少一半）
            // 趴著做的動作：以手為原點、把地板拉平（motion3d.js 的 levelFloor）
            const lying = isLying(workout);
            let smooth = hasWorld && world ? smoothWorld(world, n, times) : null;
            if (smooth && lying) smooth = levelFloor(smooth, n);
            const scene = smooth ? sceneOf(smooth, n, lying) : null;
            none.hidden = !!scene;
            body.hidden = !scene;
            data = scene ? { world: smooth, n, times, reps: Array.isArray(reps) ? reps : [], rawVis, scene, lying } : null;
            if (!data) return;
            trackId = trackFor(workout);
            track.value = trackId;
            time.min = '0';
            time.max = String(n - 1);
            time.step = '1';
            view = presetView('angle', scene.axes);
            viewId = 'angle';
            mark();
        },
        // 重播分析選到第 i 格（點曲線圖、播放、拉時間拉桿）
        draw(i) {
            if (!data) return;
            cursor = Math.min(data.n - 1, Math.max(0, i));
            time.value = String(cursor);
            clock.textContent = data.times[cursor].toFixed(2) + ' 秒';
            render();
        },
        setPlaying(on) {
            play.textContent = on ? '❚❚ 暫停' : '▶ 播放';
        }
    };
}
