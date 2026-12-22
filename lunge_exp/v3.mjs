import { maker } from './hip2.mjs';
export async function variants(at, ex) { const mk = (await maker(at))(ex), L = [{ site: 1 }, { ank: 0 }, { ank: .65, down: .88 }, { ank: 0, down: .88 }]; for (const ank of [.65, 0]) for (const drop of [.1, .13, .16]) for (const hips of [0, .05, .08]) L.push({ mode: 'swing', ank, drop, back: .7, hips }); for (const hips of [.05, .08]) L.push({ ank: 0, down: .84, hips }, { ank: 0, down: .88, hips });
  return L.map(o => ({ name: JSON.stringify(o), make: () => mk(o) })); }
