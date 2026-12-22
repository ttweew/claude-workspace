import { maker } from './hip2.mjs';
export async function variants(at, ex) { const mk = (await maker(at))(ex); return [{ site: 1 }, { foot: 'low', down: .75, up: .9 }, { mode: 'hip', drop: .25, back: .75, scale: .25 }, { mode: 'hip', drop: .25, back: .75 }, { mode: 'hip', drop: .2, back: .75 }, { mode: 'hip', drop: .15, back: .75 }].map(o => ({ name: JSON.stringify(o), make: () => mk(o) })); }
