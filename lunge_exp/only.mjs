import { maker } from './hip2.mjs';
export async function variants(at, ex) { const mk = (await maker(at))(ex); return [{ site: 1 }].map(o => ({ name: JSON.stringify(o), make: () => mk(o) })); }
