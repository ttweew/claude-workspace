import { maker } from './hip2.mjs';
export async function variants(at, ex) { const mk = (await maker(at))(ex), L = [{ site: 1 }, { ank: .65 }]; for (const ank of [.65, 0]) for (const down of [.8, .84, .88]) for (const up of [.92, .95]) L.push({ ank, down, up }); for (const ank of [.65, 0]) for (const drop of [.1, .13, .16]) for (const back of [.5, .7]) L.push({ mode: 'swing', ank, drop, back });
  return L.map(o => ({ name: JSON.stringify(o), make: () => mk(o) })); }
