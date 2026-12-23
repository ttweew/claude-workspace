import { session, film, PHONES } from '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/wt_knee/tests/person.mjs';
import { parseRecording, analyzeRecording } from '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/wt_knee/js/data/replay-core.js';
for (const mistake of [null, 'cave']) for (const yaw of [90, 75, 60, 45, 30, 0]) { const out = [];
  for (const [p, phone] of Object.entries(PHONES)) for (const d of [2, 3, 4]) { const rec = parseRecording(JSON.stringify(film(session('squat', { d, yaw, mistake }), phone, { workout: 'squat' })));
    const { reps } = await analyzeRecording(rec, 480, 640, { workout: 'squat' }); out.push(reps.length + ':' + reps.map(r => (r.front ? (r.knees ?? '-') : 's') + (r.errors.length ? '!' + r.errors.join('+') : '')).join(' ')); }
  console.log(mistake || '正常', yaw, '|', out.join(' | ')); }
