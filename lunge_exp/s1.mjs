import { maker } from './hip2.mjs';
export async function variants(at, ex) { const mk = (await maker(at))(ex); return [{ site: 1 }, { mode: 'hip', drop: ex === 'lunges' ? .2 : .25, back: .75, scale: .25 }].map(o => ({ name: JSON.stringify(o), make: () => mk(o) })); }
