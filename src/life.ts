import { clamp, lerp } from './core';
import { collide, heightAt, insideOf, nearestWay, onRoad } from './world';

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

/** A place on a square where one can stand, or null; `from` has to see it across open ground. */
export function standOn(p: Plaza, R: () => number, from?: { x: number; z: number }): [number, number] | null {
  for (let t = 0; t < 9; t++) { const a = R() * 6.2832, r = Math.sqrt(R()) * p.r, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r; if (!open(x, z)) continue; if (!from) return [x, z]; const d = Math.hypot(x - from.x, z - from.z); if (d < 5) continue; let ok = true; for (let s = 1.2; s < d && ok; s += 1.2) ok = open(from.x + (x - from.x) * s / d, from.z + (z - from.z) * s / d); if (ok) return [x, z]; } return null;
}
/** No carriageway, no rails, no house, no wall, post or trunk here. */
const open = (x: number, z: number) => !onRoad(x, z, .7) && !nearestWay(x, z, 3.2, w => w[0] === 9) && insideOf(x, z) < 0 && !collide({ x, z }, .45, heightAt(x, z)).hit;
