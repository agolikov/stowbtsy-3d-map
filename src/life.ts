import { clamp, lerp } from './core';
import { collide, heightAt, insideOf, nearestWay, onRoad, surfaceAt } from './world';

/** Where the town's own people are: the squares and the main street are lively, the outskirts nearly empty, and at night almost everybody is at home. */
export interface Plaza { x: number; z: number; r: number; w: number }
/** The squares, with how far people spread over each and how lively it is: Lenin Square, Immortality Square, before the Neman, before the culture house, the council, Tsentralnaya, the heart, the stations, the parks. */
export const PLAZAS: Plaza[] = [
  { x: -1172, z: 1040, r: 46, w: 1 }, { x: -542, z: 750, r: 26, w: .75 }, { x: -207, z: -99, r: 24, w: .9 }, { x: -880, z: 803, r: 28, w: .7 }, { x: -775, z: 583, r: 30, w: .65 }, { x: -553, z: -388, r: 38, w: 1 }, { x: -785, z: -540, r: 30, w: .8 },
  { x: 375, z: 362, r: 30, w: .85 }, { x: 512, z: 392, r: 30, w: .85 }, { x: -305, z: 205, r: 55, w: .6 }, { x: -1050, z: -245, r: 34, w: .45 }, { x: -1076, z: 1010, r: 20, w: .6 }, { x: -272, z: 104, r: 14, w: .5 },
];
/** The main street from the old square to the new quarters. */
const AXIS: [number, number][] = [[-1172, 1040], [-775, 620], [-546, 356], [-300, 77], [-207, -99], [-553, -388], [-785, -540]];
/** How lively a street is at a place, 0 to 1. */
export function lively(x: number, z: number): number {
  let d = 1e9; for (let i = 0; i + 1 < AXIS.length; i++) { const [a, b] = AXIS[i], [p, q] = AXIS[i + 1], u = p - a, v = q - b, t = clamp(((x - a) * u + (z - b) * v) / (u * u + v * v), 0, 1); d = Math.min(d, Math.hypot(x - a - u * t, z - b - v * t)); }
  let best = Math.max(.6 * clamp(1.35 - d / 330, 0, 1), d < 1500 ? .14 : .05); for (const p of PLAZAS) best = Math.max(best, p.w * clamp(1.5 - Math.hypot(x - p.x, z - p.z) / (p.r + 90), 0, 1)); return best;
}
const DAY: [number, number][] = [[0, .04], [1, .015], [4.5, .015], [6, .12], [7, .45], [8, .8], [10, 1], [18.5, 1], [20, .65], [21.5, .35], [22.5, .18], [23.3, .07], [24, .04]];
/** How many of the day's people are out at this hour and in this weather. */
export function outside(hour: number, rain: number, temp: number): number { const i = Math.max(1, DAY.findIndex(q => q[0] >= hour)), [a, b] = [DAY[i - 1], DAY[i]]; return lerp(a[1], b[1], (hour - a[0]) / (b[0] - a[0])) * (1 - .55 * clamp(rain, 0, 1)) * (temp < -14 ? .55 : temp < -5 ? .8 : 1); }

/** Paved ground apart from carriageways, rails and houses. */
export const firm = (x: number, z: number) => { const s = surfaceAt(x, z); return (s === 'path' || s === 'asphalt') && !onRoad(x, z, .5) && !nearestWay(x, z, 3.2, w => w[0] === 9) && insideOf(x, z) < 0; };
/** The paving of a square, metre by metre: 1 where one can stand, 2 in the largest piece of it. */
interface Floor { n: number; at: Uint8Array; next: number; main: number[] }
const floors: Floor[] = [];
/** Looks over the paving of a square, all of it `now` or a little every frame. How many people it has room for. */
export function room(k: number, now: boolean): number {
  const p = PLAZAS[k], n = 2 * p.r + 1, f = floors[k] ??= { n, at: new Uint8Array(n * n), next: 0, main: [] };
  for (let i = 0; f.next < n * n && (now || i < 150); i++) { const c = f.next++, u = c % n - p.r, v = Math.floor(c / n) - p.r, x = p.x + u, z = p.z + v; if (Math.hypot(u, v) < p.r && firm(x, z) && !collide({ x, z }, .4, heightAt(x, z)).hit) f.at[c] = 1; if (f.next === n * n) biggest(f); }
  return Math.floor(f.main.length / 9);
}
const near8 = (n: number) => [1, -1, n, -n, n + 1, n - 1, 1 - n, -n - 1];
function biggest(f: Floor) {
  const seen = new Uint8Array(f.at.length), d = near8(f.n); f.at.forEach((a, c) => { if (!a || seen[c]) return; const all = [c]; seen[c] = 1; for (const q of all) for (const e of d) if (f.at[q + e] && !seen[q + e]) { seen[q + e] = 1; all.push(q + e); } if (all.length > f.main.length) f.main = all; }); for (const c of f.main) f.at[c] = 2;
}
const place = (k: number, c: number): [number, number] => { const p = PLAZAS[k], n = floors[k].n; return [p.x + c % n - p.r, p.z + Math.floor(c / n) - p.r]; };
/** A place on the paving of a square where one can stand, or null. */
export function standOn(k: number, R: () => number, now = false): [number, number] | null { if (!room(k, now)) return null; const m = floors[k].main; return place(k, m[Math.floor(R() * m.length)]); }
/** The way across a square that stays on its paving; empty if there is none. */
export function wayOn(k: number, from: { x: number; z: number }, to: [number, number]): [number, number][] {
  const p = PLAZAS[k], f = floors[k], n = f.n, cell = (x: number, z: number) => Math.round(z - p.z + p.r) * n + Math.round(x - p.x + p.r), good = (x: number, z: number) => Math.hypot(x - p.x, z - p.z) <= p.r && f.at[cell(x, z)] === 2, d = near8(n), came = new Int32Array(n * n).fill(-1), end = cell(...to);
  let start = cell(from.x, from.z); if (!good(from.x, from.z)) { let b = 9; for (const c of f.main) { const q = place(k, c), l = Math.hypot(q[0] - from.x, q[1] - from.z); if (l < b) { b = l; start = c; } } if (b === 9) return []; }
  const todo = [start]; came[start] = start; for (const c of todo) { if (c === end) break; for (const e of d) if (f.at[c + e] === 2 && came[c + e] < 0) { came[c + e] = c; todo.push(c + e); } } if (came[end] < 0) return [];
  const way: [number, number][] = []; for (let c = end; c !== start; c = came[c]) way.unshift(place(k, c)); way.unshift(place(k, start));
  const clear = (a: [number, number], b: [number, number]) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let s = .4; s < l; s += .4) if (!good(a[0] + (b[0] - a[0]) * s / l, a[1] + (b[1] - a[1]) * s / l)) return false; return true; };
  const out = [way[0]]; for (let i = 0; i < way.length - 1;) { let j = way.length - 1; while (j > i + 1 && !clear(way[i], way[j])) j--; out.push(way[j]); i = j; } return out;
}
