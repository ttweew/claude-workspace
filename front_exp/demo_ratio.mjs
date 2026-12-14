import { demoLandmarks } from '../wt_front_b/tests/helpers.mjs';
import { hipHeight } from '../wt_front_b/js/analysis/front-count.js';
for (const id of ['squat', 'lunge']) {
  const h0 = hipHeight(demoLandmarks(id, 0, { yaw: 1 }));
  const out = [0, 0.5, 0.8, 1].map(d => (hipHeight(demoLandmarks(id, d, { yaw: 1 })) / h0).toFixed(3));
  console.log(id, 'h0', h0.toFixed(4), 'ratios', out.join(' '));
}
