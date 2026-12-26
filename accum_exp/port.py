p='/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/wt_split/tools/real-activity.mjs'
s=open(p,encoding='utf-8').read()
def rep(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a[:80]); s=s.replace(a,b)
rep("export const KINDS = ['set', 'rest', 'hold', 'sim', 'split'];","export const KINDS = ['set', 'rest', 'hold', 'sim', 'split', 'arms'];")
rep("//   split、和模擬的分腿蹲、手撐桌子、抬腿、走路、深蹲一起「弄亂」（messy）：左右腳偶爾認反、一隻手臂亂跳，像真的骨架\n",
"//   split、和模擬的分腿蹲、手撐桌子、抬腿、走路、深蹲一起「弄亂」（messy）：左右腳偶爾認反、一隻手臂亂跳，像真的骨架\n//   arms 真人的深蹲、弓箭步，手換個位置（12/27）：垂著、叉腰、抱胸輪流，身體和腿不動\n")
rep("async function readRecording(path) {",'''// 真人的深蹲、弓箭步，手換個位置（12/27）：手放哪裡不影響是哪個動作，可是公開資料的人大多把手往前伸，手垂著蹲的人就常常認不出來（MM-Fit w17）
//   身體、腿、AI 的雜訊都是真人的，只有手肘、手腕照肩膀和屁股重放，再加一點晃動。單位是這份錄影最長的軀幹（前傾時在畫面上會變短，不能用當下的）
//   看得到兩邊肩膀（面對手機）時手肘往外；側面時叉腰的手肘往後、抱胸的手往前
export const ARMS = ['垂著', '叉腰', '抱胸'];
export function rearm(frames, how, aspect, rnd) {
    const mid = (r, name) => { const a = r[P['LEFT_' + name]], b = r[P['RIGHT_' + name]]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
    const seen = frames.filter(f => f.raw), middle = list => list.sort((a, b) => a - b)[list.length >> 1];
    if (!seen.length) return null;
    const torsos = seen.map(({ raw }) => { const s = mid(raw, 'SHOULDER'), h = mid(raw, 'HIP'); return Math.hypot((s.x - h.x) * aspect, s.y - h.y); }).sort((a, b) => a - b);
    const T = torsos[Math.floor(torsos.length * 0.95)], ahead = middle(seen.map(({ raw }) => mid(raw, 'FOOT_INDEX').x - mid(raw, 'HEEL').x)) >= 0 ? 1 : -1;
    const normal = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd()), size = 0.02 + 0.06 * rnd();
    const drift = { LEFT: [0, 0, 0, 0], RIGHT: [0, 0, 0, 0] }, tilt = { LEFT: 0.12 * rnd() - 0.04, RIGHT: 0.12 * rnd() - 0.04 };
    // 手肘、手腕離肩膀多遠 [往右, 往下]：out 這邊的肩膀離中間多遠、hip 這邊的屁股離肩膀多遠、mine 兩邊屁股中間離肩膀中間多遠
    const place = {
        垂著: ({ out, lean }) => [[out * 0.15 + lean * 0.6 * T, 0.56 * T], [out * 0.2 + lean * 1.1 * T, 1.06 * T]],
        叉腰: ({ out, hip }) => { const away = Math.abs(out) > 0.12 * T ? Math.sign(out) : -ahead; return [[hip[0] / 2 + away * 0.34 * T, hip[1] / 2], [hip[0] + away * 0.06 * T, hip[1] - 0.08 * T]]; },
        抱胸: ({ out, mine }) => { const front = Math.abs(out) > 0.12 * T ? 0 : ahead * T; return [[out * 0.2 + mine[0] * 0.55 + front * 0.12, mine[1] * 0.6], [-out * 0.9 + mine[0] * 0.35 + front * 0.2, mine[1] * 0.35]]; }
    }[how];
    return frames.map(f => {
        if (!f.raw) return f;
        const raw = f.raw.map(q => ({ ...q })), s0 = mid(raw, 'SHOULDER'), h0 = mid(raw, 'HIP');
        for (const side of ['LEFT', 'RIGHT']) {
            const s = raw[P[side + '_SHOULDER']], h = raw[P[side + '_HIP']], w = drift[side];
            w.forEach((v, i) => { w[i] = v * 0.9 + 0.44 * size * normal(); });
            const at = place({ out: (s.x - s0.x) * aspect, hip: [(h.x - s.x) * aspect, h.y - s.y], mine: [(h0.x - s0.x) * aspect, h0.y - s0.y], lean: tilt[side] });
            ['_ELBOW', '_WRIST'].forEach((k, i) => { const q = raw[P[side + k]]; raw[P[side + k]] = { ...q, x: s.x + (at[i][0] + w[2 * i] * T) / aspect, y: s.y + at[i][1] + w[2 * i + 1] * T, visibility: Math.max(q.visibility, 0.7) }; });
        }
        return { ...f, raw };
    });
}

async function readRecording(path) {''')
rep("        if (j.l === 'lunge') for (const how of SPLITS) {","""        // 手換位置的只取一半（每 2 段取 1 段）：全部都用的話，深蹲會比別的動作多太多
        const again = j.k === 'set' && j.l !== 'pushup' ? rearm(p.frames, ARMS[rows.length % ARMS.length], W / H, random(rows.length + 7)) : null;
        if (again) add('arms', j.l, within(windowsOfFrames(again, W, H), from, to, every * 2));
        if (j.l === 'lunge') for (const how of SPLITS) {""")
rep("['plank', 300], ['hands', 300]","['plank', 440], ['hands', 440]")
rep("//     desk 手撐在桌子、椅子上的伏地挺身、raise 站著抬腿（不是四個動作，答案是休息：不加的話，練過分腿蹲的 AI 會把抬腿認成弓箭步）\n",
"//     desk 手撐在桌子、椅子上的伏地挺身、raise 站著抬腿（不是四個動作，答案是休息：不加的話，練過分腿蹲的 AI 會把抬腿認成弓箭步）\n//   棒式（plank 手肘撐、hands 手撐直）300 → 440 份：別的題目補多了，棒式的比例被稀釋，真人的棒式就比較認不出來\n")
open(p,'w',encoding='utf-8').write(s)
