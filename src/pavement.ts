import { W, insideOf, onRoad, surfaceAt } from './world.ts';

/** Where people on foot may go: along the pavements and footpaths as they are drawn, and over a street only by a zebra. */
type P2 = [number, number];
export interface Spot { x: number; z: number; to: number[] }
export const spots: Spot[] = [];
const CELL = 12, cells = new Map<string, number[]>();
const zebraCells = new Map<string, number[]>();
const cell = (x: number, z: number) => Math.floor(x / CELL) + ',' + Math.floor(z / CELL);

/** The zebra under this place, or -1. `m` widens it along the street. */
export function zebraAt(x: number, z: number, m = 0): number {
  for (const i of zebraCells.get(cell(x, z)) ?? []) {
    const [cx, cz, a, b, w] = W.cross[i], l = Math.hypot(a, b), dx = x - cx, dz = z - cz;
    if (Math.abs(dx * a + dz * b) / l <= 1.75 + m && Math.abs(-dx * b + dz * a) / l <= w / 2 + 2.4) return i;
  }
  return -1;
}
/** Streets proper; yards and drives (class 4) have no zebras of their own, and a pavement simply runs on across them. */
const street = (x: number, z: number) => onRoad(x, z, .15, 3);
type Ground = 'pavement' | 'zebra' | 'drive' | null;
/** What somebody on foot stands on here; null where they have no business. */
export function footing(x: number, z: number): Ground {
  const s = surfaceAt(x, z);
  if (s === 'path') return insideOf(x, z) < 0 ? 'pavement' : null;
  if (s !== 'asphalt') return null;
  return zebraAt(x, z) >= 0 ? 'zebra' : street(x, z) ? null : 'drive';
}
/** Can one walk straight from a to b? At most `drive` metres of it across a yard's drive, and half a metre of unpaved joints. */
export function walkable(a: P2, b: P2, drive = 9): boolean {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(l / .25)); let on = 0, bare = 0;
  for (let i = 0; i <= n; i++) {
    const x = a[0] + (b[0] - a[0]) * i / n, z = a[1] + (b[1] - a[1]) * i / n, f = footing(x, z);
    if (f === null) { if (surfaceAt(x, z) === 'asphalt' || insideOf(x, z) >= 0 || (bare += l / n) > .5) return false; } else bare = 0;
    if (f === 'drive') { if ((on += l / n) > drive) return false; } else on = 0;
  }
  return true;
}
export function addSpot(x: number, z: number): number { const i = spots.push({ x, z, to: [] }) - 1, c = cell(x, z); (cells.get(c) ?? cells.set(c, []).get(c)!).push(i); return i; }
export function join(a: number, b: number) { if (a !== b && !spots[a].to.includes(b)) { spots[a].to.push(b); spots[b].to.push(a); } }
export function spotsNear(x: number, z: number, r: number): number[] {
  const out: number[] = [], k = Math.ceil(r / CELL), i0 = Math.floor(x / CELL), j0 = Math.floor(z / CELL);
  for (let i = i0 - k; i <= i0 + k; i++) for (let j = j0 - k; j <= j0 + k; j++) for (const s of cells.get(i + ',' + j) ?? []) if (Math.hypot(spots[s].x - x, spots[s].z - z) <= r) out.push(s);
  return out;
}
export function indexZebras() {
  zebraCells.clear(); W.cross.forEach(([x, z, , , w], i) => { const r = w / 2 + 3, seen = new Set<string>(); for (const u of [-r, 0, r]) for (const v of [-r, 0, r]) seen.add(cell(x + u, z + v)); for (const c of seen) (zebraCells.get(c) ?? zebraCells.set(c, []).get(c)!).push(i); });
}
/** Reads the net that tools/pavements.ts has laid: places in centimetres, and which of them are joined. */
export function layPavements(net: { p: number[]; e: number[] }) {
  spots.length = 0; cells.clear(); indexZebras(); for (let i = 0; i < net.p.length; i += 2) addSpot(net.p[i] / 100, net.p[i + 1] / 100); for (let i = 0; i < net.e.length; i += 2) join(net.e[i], net.e[i + 1]);
}
/** The next place for somebody who came from `from` to `at`: mostly straight on, back only at a dead end. */
export function onward(from: number, at: number, R: () => number): number {
  const s = spots[at], b = spots[from], h = Math.atan2(s.z - b.z, s.x - b.x); let best = -1, sum = 0;
  for (const t of s.to) { if (t === from) continue; const q = spots[t], d = Math.abs(Math.atan2(Math.sin(Math.atan2(q.z - s.z, q.x - s.x) - h), Math.cos(Math.atan2(q.z - s.z, q.x - s.x) - h))); if (d > 2.5) continue; const p = 1.05 - d / 2.6; sum += p; if (R() * sum < p) best = t; }
  return best < 0 ? from : best;
}
/** Somebody on foot: between which two places, the points ahead, and how far to the right of the middle they keep. */
export interface Foot { x: number; z: number; h: number; from: number; at: number; path: [number, number][]; lane: number }
/** Chooses the next stretch and adds the point where it begins to the path. */
export function goOn(m: Foot, R: () => number) {
  const s = spots[m.at], b = spots[m.from], n = onward(m.from, m.at, R), q = spots[n], u = Math.hypot(s.x - b.x, s.z - b.z) || 1, v = Math.hypot(q.x - s.x, q.z - s.z) || 1;
  let rx = -((s.z - b.z) / u + (q.z - s.z) / v), rz = (s.x - b.x) / u + (q.x - s.x) / v; const l = Math.hypot(rx, rz); if (l > .2) { rx /= l; rz /= l; } else rx = rz = 0;
  const here = footing(s.x, s.z); let o = m.lane; if (l > .2) { while (o > .1 && footing(s.x + rx * o, s.z + rz * o) !== here) o -= .12; if (o <= .1) o = 0; }
  // not even a corner is cut over the street or the grass
  const last = m.path[m.path.length - 1] ?? [m.x, m.z]; while (o && !walkable(last, [s.x + rx * o, s.z + rz * o], 14)) o = o > .3 ? o / 2 : 0;
  m.path.push([s.x + rx * o, s.z + rz * o]); m.from = m.at; m.at = n;
}
/** Puts somebody on the pavement on the way from one place to the next, `t` of it done. */
export function setOut(m: Foot, from: number, t: number, R: () => number): boolean {
  const s = spots[from]; if (!s?.to.length) return false; const to = s.to[Math.floor(R() * s.to.length)], q = spots[to]; m.x = s.x + (q.x - s.x) * t; m.z = s.z + (q.z - s.z) * t; if (footing(m.x, m.z) === 'zebra') return false;
  m.h = Math.atan2(q.z - s.z, q.x - s.x); m.from = from; m.at = to; m.path = []; goOn(m, R); return true;
}
/** The zebra somebody is on, or about to step on; `on` tells which. */
export function atZebra(m: Foot): { i: number; on: boolean } | null {
  if (zebraAt(m.x, m.z, 1.2) < 0) return null; if (footing(m.x, m.z) === 'zebra') return { i: zebraAt(m.x, m.z), on: true };
  const p = m.path[0]; if (!p) return null; const l = Math.hypot(p[0] - m.x, p[1] - m.z) || 1, x = m.x + (p[0] - m.x) / l * .8, z = m.z + (p[1] - m.z) / l * .8; return footing(x, z) === 'zebra' ? { i: zebraAt(x, z), on: false } : null;
}
