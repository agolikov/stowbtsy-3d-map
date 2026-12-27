import * as THREE from 'three';
import { clamp, ctx, wrap } from './core';
import type { V3 } from './core';
import { groundAt } from './world';
import { crowd, me } from './player';
import { Course, heading, spotOn, wayOf } from './course';
import { TRACKS, Track, other } from './tracks';
import { VAN, drawVehicle } from './fleet';
import { carColour } from './props';
import { heardPassing, honk } from './traffic';

/** The cars that are on the track besides the racers. Each goes by the clock of the race alone, so that friends meet the same cars at the same spot, and a run can be compared with those before it. Only when somebody stands in its way does a car fall behind its time; it catches up afterwards. A racer coming fast from either side makes it pull over to the kerb. */
const STEP = 3, EVERY = [0, 20, 6.5], LONG: Record<string, number> = { bus: 11.9, truck: 8.6, van: 5.5 };
/** One way over the track: `t` is the time from its beginning to every step, `s` and `o` where that step lies on the race's own line. */
interface Road { n: number; loop: boolean; x: number[]; y: number[]; z: number[]; t: number[]; v: number[]; s: number[]; /** how far the car can still pull over to the kerb */ room: number[]; sum: number }
export interface Auto { road: Road; ahead: Auto | null; at: number; late: number; rate: number; kind: string; len: number; tint: V3; x: number; y: number; z: number; h: number; v: number; roll: number; steer: number; pitch: number; horn: number; aside: number; wait: number; off: number; on: boolean; /** the step of the race it is at, and whether it goes the race's way */ s: number; along: number }
export interface Rush { cars: Auto[]; level: number }

const far = (a: [number, number], b: [number, number]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
function roadOf(t: Track, c: Course): Road {
  const { p, w, one } = wayOf(t), loop = t.loop, cum = [0]; for (let i = 1; i < p.length; i++) cum.push(cum[i - 1] + far(p[i - 1], p[i])); const total = cum[p.length - 1], n = Math.floor(total / STEP), ds = total / n, x: number[] = [], z: number[] = [], o: number[] = [], top: number[] = [], room: number[] = []; let i = 1;
  for (let k = 0; k < n; k++) { const d = k * ds; while (d > cum[i] && i + 1 < p.length) i++; const f = clamp((d - cum[i - 1]) / (cum[i] - cum[i - 1] || 1), 0, 1); x.push(p[i - 1][0] + (p[i][0] - p[i - 1][0]) * f); z.push(p[i - 1][1] + (p[i][1] - p[i - 1][1]) * f); o.push(clamp(w[i] / 4, .95, one[i] ? 2.1 : 1.9)); room.push(clamp(w[i] / 2 - o[k] - .98, 0, 1)); top.push(w[i] >= 8 && one[i] ? 19 : w[i] < 5 ? 10 : 14); }
  const at = (k: number) => loop ? (k % n + n) % n : clamp(k, 0, n - 1), even = (a: number[], r: number) => { for (let q = 0; q < r; q++) { const b = [...a]; for (let k = loop ? 0 : 1; k < n - (loop ? 0 : 1); k++) a[k] = (b[at(k - 1)] + 2 * b[k] + b[at(k + 1)]) / 4; } };
  even(o, 12); even(room, 12); even(x, 4); even(z, 4); { const X = [...x], Z = [...z]; for (let k = 0; k < n; k++) { const h = Math.atan2(Z[at(k + 1)] - Z[at(k - 1)], X[at(k + 1)] - X[at(k - 1)]); x[k] -= Math.sin(h) * o[k]; z[k] += Math.cos(h) * o[k]; } } even(x, 3); even(z, 3);
  const dir = (k: number) => Math.atan2(z[at(k + 1)] - z[at(k)], x[at(k + 1)] - x[at(k)]), v = x.map((_, k) => { const a = loop ? k : clamp(k, 2, n - 4), b = Math.abs(wrap(dir(a + 2) - dir(a - 2))) / (4 * ds); return clamp(Math.sqrt(2.4 / Math.max(1e-4, b)), 3.2, top[k]); });
  for (let r = 0; r < 2; r++) { for (let k = n - 1; k >= 0; k--) v[k] = Math.min(v[k], Math.sqrt(v[at(k + 1)] ** 2 + 2 * 2.2 * ds)); for (let k = 0; k < n; k++) v[k] = Math.min(v[k], Math.sqrt(v[at(k - 1)] ** 2 + 2 * 1.4 * ds)); }
  const y: number[] = [], T = [0]; for (let k = 0; k < n; k++) { y.push(groundAt(x[k], z[k], (k ? y[k - 1] : groundAt(x[0], z[0])) + .6)); T.push(T[k] + far([x[k], z[k]], [x[at(k + 1)], z[at(k + 1)]]) / v[k]); }
  // where each step lies on the course: the nearest of every fourth, then of those beside it
  const s = x.map((X, k) => { let b = 0, bd = 1e18; const look = (j: number) => { const d = (c.x[j] - X) ** 2 + (c.z[j] - z[k]) ** 2; if (d < bd) { bd = d; b = j; } }; for (let j = 0; j < c.n; j += 4) look(j); for (let j = Math.max(0, b - 3), e = Math.min(c.n - 1, b + 3); j <= e; j++) look(j); return bd < 81 ? b : -1; });
  return { n, loop, x, y, z, t: T, v, s, room, sum: T[loop ? n : n - 1] };
}
/** The step with its fraction where one is after this many seconds. */
function stepAt(r: Road, t: number) { let a = 0, b = r.loop ? r.n : r.n - 1; while (b - a > 1) { const m = (a + b) >> 1; if (r.t[m] <= t) a = m; else b = m; } return a + clamp((t - r.t[a]) / (r.t[a + 1] - r.t[a] || 1), 0, 1); }
const roads = new Map<string, [Road, Road]>(), noise = (i: number, k: number) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };
/** Puts the cars on both sides of the track, evenly but not quite, and none where the racers line up. */
export function rushOf(t: Track, c: Course, level: number): Rush | null {
  if (!EVERY[level]) return null; let pair = roads.get(t.id); if (!pair) roads.set(t.id, pair = [roadOf(t, c), roadOf(other(t), c)]); const cars: Auto[] = [], big = Math.min(...c.w) * 2 > 6.5, no = TRACKS.findIndex(q => q.id === t.id.replace('~', ''));
  pair.forEach((road, d) => { const n = Math.floor(road.sum / EVERY[level]), slot = road.sum / n, mine: Auto[] = []; for (let i = 0; i < n; i++) { const k = no * 1000 + d * 500 + i, q = noise(k, 1), kind = big && q > .94 ? 'bus' : big && q > .86 ? 'truck' : q > .78 ? 'van' : ['sedan', 'sedan2', 'hatch', 'suv', 'wagon'][Math.floor(q / .78 * 5)]; const a: Auto = { road, ahead: null, at: (i + noise(k, 2) * .5) * slot, late: 0, rate: 1, kind, len: LONG[kind] ?? 4.4, tint: kind === 'van' ? VAN[k % 4] : carColour(Math.floor(noise(k, 3) * 97)), x: 0, y: 0, z: 0, h: 0, v: 0, roll: 0, steer: 0, pitch: 0, horn: 0, aside: 0, wait: 0, off: 0, on: true, s: 0, along: d ? -1 : 1 }; mine.push(a); } mine.forEach((a, i) => { a.ahead = mine[(i + 1) % n]; });
    cars.push(...mine.filter(a => { const g = spotOn(c, c.start - 5); for (let s = -7; s <= 5; s += .4) { place(a, s); if (Math.hypot(a.x - g.x, a.z - g.z) < 34) return a.on = false; } return true; })); });
  return { cars, level };
}
function place(a: Auto, sec: number) {
  const r = a.road, t = ((sec + a.at - a.late) % r.sum + r.sum) % r.sum, k = stepAt(r, t), i = Math.floor(k), f = k - i, e = r.loop ? (i + 1) % r.n : Math.min(r.n - 1, i + 1), i2 = r.loop ? (e + 1) % r.n : Math.min(r.n - 1, e + 1), h = Math.atan2(r.z[e] - r.z[i], r.x[e] - r.x[i]), h2 = i2 === e ? h : Math.atan2(r.z[i2] - r.z[e], r.x[i2] - r.x[e]);
  a.x = r.x[i] + (r.x[e] - r.x[i]) * f; a.y = r.y[i] + (r.y[e] - r.y[i]) * f; a.z = r.z[i] + (r.z[e] - r.z[i]) * f; a.h = wrap(h + wrap(h2 - h) * f); const pull = a.aside * r.room[i]; a.x -= Math.sin(a.h) * pull; a.z += Math.cos(a.h) * pull; a.pitch = Math.atan2(r.y[e] - r.y[i], STEP); a.steer = clamp(wrap(h2 - h) * 1.1, -.5, .5); a.v = r.v[i] * a.rate; a.s = r.s[i] < 0 ? -1 : r.s[i] + f * a.along;
}
/** One moment of the traffic; `others` are the rivals, whom a car behind them respects as it does the player. */
export function flowOn(r: Rush, dt: number, ms: number, others: { x: number; z: number; h: number; v: number }[]) {
  const sec = ms / 1000; for (const a of r.cars) {
    place(a, sec); const d = Math.hypot(a.x - me.x, a.z - me.z); if (a.off > 0) { a.off -= dt; a.late = a.aside = a.wait = 0; a.rate = 1; if (a.off <= 0 && (d < 220 || others.some(o => Math.hypot(o.x - a.x, o.z - a.z) < 60))) a.off = 1; if (!(a.on = a.off <= 0)) { a.s = -1; continue; } } let stop = false, give = false; const C = Math.cos(a.h), S = Math.sin(a.h), reach = a.len / 2 + 3.2 + a.v * 1.05, block = (x: number, z: number, v: number) => { const dx = x - a.x, dz = z - a.z, f = dx * C + dz * S; return f > 0 && f < reach + 2 && v < a.v + .5 && Math.abs(-dx * S + dz * C) < 1.75; };
    const fast = (x: number, z: number, v: number) => { const dx = x - a.x, dz = z - a.z, f = dx * C + dz * S; return Math.abs(-dx * S + dz * C) < 4 && (f > -4 && f < 75 && v < a.v - 3 || f < 4 && f > -45 && v > a.v + 3); };
    if (d < 80) give = fast(me.x, me.z, me.v * Math.cos(me.h - a.h)); for (const o of others) if (!give && Math.abs(o.x - a.x) + Math.abs(o.z - a.z) < 80) give = fast(o.x, o.z, o.v * Math.cos(o.h - a.h)); a.aside = clamp(a.aside + ((give ? 1 : 0) - a.aside > 0 ? 1.1 : -.5) * Math.min(1, a.v / 5) * dt, 0, 1);
    if (d < 45) { stop = block(me.x, me.z, me.v * Math.cos(me.h - a.h)); a.horn -= dt; if (stop && a.horn <= 0) { honk.f(a.x, a.z); a.horn = 7; } } for (const o of others) if (!stop && a.wait < 5 && Math.abs(o.x - a.x) + Math.abs(o.z - a.z) < 45) stop = block(o.x, o.z, o.v * Math.cos(o.h - a.h));
    // the one in front has been held up
    const b = a.ahead; if (b && b !== a && b.on) { const gap = ((b.at - b.late - a.at + a.late) % a.road.sum + a.road.sum) % a.road.sum; if (b.late > 0 && gap < 2.2 + (a.len + b.len) / 22) stop = true; }
    a.rate = clamp(a.rate + clamp((stop ? 0 : a.late > 0 ? 1.12 : 1) - a.rate, -dt * 7.5 / Math.max(3, a.v), dt * .3), 0, 1.12); a.late = Math.max(0, a.late + (1 - a.rate) * dt); a.wait = a.rate < .05 ? a.wait + dt : a.wait > 5 ? (a.wait < 8 ? a.wait + dt : 0) : 0; if (a.wait > 4 && d > 150) { a.off = 30; a.on = false; a.s = -1; } // a jam nobody sees is not left standing: the car has turned off, and comes back later if (a.late === 0 && a.rate > 1) a.rate = 1; a.roll += a.v * dt;
  }
}
const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e4 = new THREE.Euler(), v4 = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
/** Draws them and tells the player's bumper; called once the town's own traffic has begun its lists. */
export function showRush(r: Rush) {
  const eye = ctx.camera.position; for (const a of r.cars) { const d = Math.hypot(a.x - eye.x, a.z - eye.z); if (d > 430 || !a.on) continue; drawVehicle(a.kind, m4.compose(v4.set(a.x, a.y, a.z), q4.setFromEuler(e4.set(0, -a.h, a.pitch, 'YZX')), one), a.tint, d, a.roll, a.steer, true, -16); if (d < 62) heardPassing(d, a.x, a.z, a.v); if (d < 30) { const C = Math.cos(a.h), S = Math.sin(a.h), along = a.v * Math.cos(a.h - me.h); for (const o of a.len > 8 ? [-a.len * .36, 0, a.len * .36] : [-a.len * .27, a.len * .27]) crowd.push([a.x + C * o, a.z + S * o, a.len > 5 ? 1.2 : .95, along]); } }
}
/** The way past the cars for somebody at step `s`, `o` metres to the right of the driving line and going `v`: the nearest free line to `want`, and the speed that still holds behind a car there is no way past. */
export function weave(r: Rush, c: Course, s: number, o: number, v: number, want: number, lo: number, hi: number, brake: number, slide = 2.6): { o: number; v: number } {
  const k = c.len / c.n, near: { d: number; lo: number; hi: number; o: number; v: number; half: number }[] = []; for (const a of r.cars) { if (a.s < 0) continue; let ds = a.s - (c.loop ? (s % c.n + c.n) % c.n : s); if (c.loop) ds = ((ds + c.n / 2) % c.n + c.n) % c.n - c.n / 2; const d = ds * k; if (d < -9 || d > 260) continue; const h = heading(c, a.s), i = clamp(Math.round(a.s), 0, c.n - 1); const at = -(a.x - c.lx[i]) * Math.sin(h) + (a.z - c.lz[i]) * Math.cos(h), rest = at + (1 - a.aside) * .9 * a.along * (a.v > 1 ? 1 : 0); near.push({ d, o: at, lo: Math.min(at, rest), hi: Math.max(at, rest), v: a.v * Math.cos(a.h - h), half: a.len / 2 + 2.6 }); }
  if (!near.length) return { o: want, v: 1e9 }; let best = want, cost = 1e9, slow = 1e9; const go = v + 3, drift = slide * Math.min(1, go / 6), tries = [clamp(want, lo, hi)]; for (let q = lo; q <= hi + .01; q += Math.max(.2, (hi - lo) / 10)) tries.push(q);
  // `go` is a little more than the speed now, so that a car behind another still sees what it would meet when passing
  for (const q of tries) { let hit = 1e9, lim = 1e9, face = false; for (const a of near) { const u = go - a.v, spot = (t: number) => o + clamp(q - o, -drift * t, drift * t); let t0: number, t1: number; if (Math.abs(a.d) < a.half) { if (q < o && q <= a.lo - 2.1 && o < a.o || q > o && q >= a.hi + 2.1 && o > a.o) continue; t0 = 0; t1 = u > .5 ? (a.d + a.half) / u : 1; } else { if (a.d < 0 || u < .5) continue; t0 = (a.d - a.half) / u; t1 = (a.d + a.half) / u; } if (t0 > (a.v < 0 ? 6 : 4.5)) continue; const p0 = spot(t0), p1 = spot(t1), low = Math.min(p0, p1), high = Math.max(p0, p1); if (a.hi <= low - 2.2 || a.lo >= high + 2.2) continue; hit = Math.min(hit, t0); const d = Math.max(0, a.d - a.half - 1); if (a.v >= 0) lim = Math.min(lim, Math.sqrt(a.v * a.v + 2 * brake * .7 * Math.max(0, d - clamp(8 - a.v * 1.5, 0, 6)))); else { face = true; lim = Math.min(lim, Math.sqrt(2 * brake * .5 * Math.max(0, a.d * go / u - a.half)) + 1); } }
    if (face) for (const a of near) if (a.v > 1 && a.d > -a.half && a.d < 22) lim = Math.min(lim, Math.max(2, a.v - 5)); // somebody comes the other way: back behind the one beside
    const w = Math.abs(q - want) + .35 * Math.abs(q - o) + (hit < 1e9 ? 60 - hit * 8 - (near.some(a => a.d > -a.half && a.d < 40 && a.hi > q - 2.2 && a.lo < q + 2.2) ? 0 : 12) : 0); if (w < cost - 1e-6) { cost = w; best = q; slow = hit < 1e9 && !near.some(a => a.d > -a.half && a.d < a.half + 1 && Math.abs(a.o - o) < 1.9) ? Math.max(lim, 1.2) : lim; } }
  return { o: best, v: slow };
}
