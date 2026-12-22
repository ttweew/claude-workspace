import { maker } from './hip2.mjs';
export async function variants(at, ex) { const mk = (await maker(at))(ex), L = [{ site: 1 }, { mode: 'swing', ank: .5, drop: .12, back: .75, hips: .1 }]; return L.map(o => ({ name: JSON.stringify(o), make: () => mk(o) })); }
