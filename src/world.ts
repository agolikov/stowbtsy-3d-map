import { type Around, type Fence, type Laid, type Trees, setYards } from './yards.ts';
import * as THREE from 'three';
import { clamp, smooth } from './core.ts';
import { BAYS, GATES, ZEBRAS, correct } from './facts.ts';
import { FIELDS } from './fields.ts';
import { pavementOf, setBack } from './setback.ts';

export interface Bld { id: number; t: number; l: number; h: number; y: number; y1: number; p: number[]; r: 0 | number[][]; f: number; s: number; n: string; nm: string; rd: number }
export interface Deck { k: 'road' | 'rail' | 'foot'; hw: number; rw: number; pts: number[]; st: number; name: number; c: number; id: number; need: number; open?: [number, number][]; rails?: boolean; end?: boolean; legs?: number[] }
export interface Poi { k: string; x: number; z: number; n: string; ru: string; d: string }
export type Way = [cls: number, name: number, w: number, flags: number, nodes: number[]];
export const F = { one: 1, dirt: 2, bridge: 4, wire: 8, main: 16, cross: 32 };
interface Raw {
  half: number; cell: number; n: number; chunk: number; nch: number; hmin: number; river: number; names: [string, string][]; nodes: number[]; ways: Way[]; blds: Bld[]; pois: Poi[]; signs: [number, number, string, number?][];
  decks: Deck[]; kerb: number[][]; fence: Fence[]; power: { k: string; p: number[] }[]; plat: number[][]; streams: { w: number; p: number[] }[]; places: [string, string, number, number, string][];
  zones: [string, number, number, number, number][]; cross: number[][]; parked: number[][]; town: number[]; map: Record<'water' | 'wood' | 'park', number[][]>; bin: Record<string, [string, number, number]>; kx: number; kz: number; lon0: number; lat0: number;
}
export let W: Raw;
let buf: ArrayBuffer, H: Float32Array;
/** Lists that are made anew after loading, in place of those in the file. */
const remade = new Map<string, Uint8Array | Uint16Array | Uint32Array>();
export function arr<T extends 'float32' | 'uint16' | 'uint32' | 'uint8' | 'int16'>(name: string) {
  const mine = remade.get(name); if (mine) return mine as unknown as InstanceType<typeof Float32Array>;
  const [t, o, n] = W.bin[name]; const C = { float32: Float32Array, uint16: Uint16Array, uint32: Uint32Array, uint8: Uint8Array, int16: Int16Array }[t as T]; return new (C as any)(buf, o, n) as InstanceType<typeof Float32Array>;
}
async function fetchBin(url: string, on: (f: number) => void) {
  const r = await fetch(url); if (!r.ok) throw new Error(`could not load ${url}: ${r.status}`);
  const total = 10.6e6, parts: Uint8Array[] = []; let n = 0; const rd = r.body!.getReader();
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; on(Math.min(1, n / total)); }
  const o = new Uint8Array(n); let k = 0; for (const p of parts) { o.set(p, k); k += p.length; } return o.buffer;
}
/** Pieces of pavement that houses used to stand on. */
export let patches: [number, number][][] = [];
/** `lay` lays the yards out anew instead of reading them: for `tools/yards.ts` and its test. */
export async function loadWorld(on: (f: number) => void, lay?: (W: Raw, trees: Trees, around: Around) => Laid) {
  const [j, b, yards] = await Promise.all([fetch('world/world.json').then(r => r.json() as Promise<Raw>), fetchBin('world/world.bin', on), lay ? null : fetch('world/yards.json').then(r => r.json() as Promise<Laid>)]);
  W = j; buf = b; correct(W.blds);
  const d = arr<'int16'>('height'), n = W.n; H = new Float32Array(n * n);
  for (let i = 0; i < n; i++) { let a = 0; for (let k = 0; k < n; k++) { a += d[i * n + k]; H[i * n + k] = (a - 1000) / 50; } }
  fitTerrain(); const evened = evenBanks(); footApproaches(); underPlanks(evened); stationStairs(); openGates(); indexSurfaces();
  patches = setBack(W, (x, z) => surfaceAt(x, z) === 'path', heightAt); for (const p of patches) for (let i = 1; i + 1 < p.length; i++) surfaceTriangle('path', ...p[0], ...p[i], ...p[i + 1]);
  index(trees => yards ?? lay!(W, trees, roadsAround));
}
/** Correct the height grid itself so the ground mesh, grass, kerbs and feet agree.
 * Blend the crown back into the bank outside the carriageway. */
function fitTerrain() {
  const grade = (x: number, z: number, dx: number, dz: number, halfWidth: number, target: (along: number) => number) => {
    const length = Math.hypot(dx, dz), ux = dx / length, uz = dz / length, margin = halfWidth + 4;
    const grid = (a: number) => clamp(Math.floor((a + W.half) / W.cell), 0, W.n - 1);
    for (let j = grid(z + Math.min(0,dz) - margin); j <= grid(z + Math.max(0,dz) + margin); j++)
      for (let i = grid(x + Math.min(0,dx) - margin); i <= grid(x + Math.max(0,dx) + margin); i++) {
        const a = i * W.cell - W.half - x, b = j * W.cell - W.half - z, t = a * ux + b * uz;
        if (t <= 0 || t >= length) continue;
        const weight = smooth(margin, halfWidth, Math.abs(b * ux - a * uz)) * smooth(0, 7, Math.min(t, length - t));
        const k = j * W.n + i;
        H[k] += weight * (target(t) - H[k]);
      }
  };
  // The stadium's level pad used to extend across Stadyionnaya and lift a lane by over a metre.
  const x = -446, z = 455.4, dx = -62, dz = -55.4;
  const start = heightAt(x,z), end = heightAt(x+dx,z+dz);
  grade(x,z,dx,dz,4.6,t => start + (end-start) * t / Math.hypot(dx,dz));

  // Ease the step from Mickiewicza into the level street beside the fenced pitch.
  const approach = heightAt(-1019,893), flat = heightAt(-1001,903);
  grade(-1022.3,891,23.5,13.3,3.8, t => approach + (flat-approach) * smooth(2,22,t));

  // West approach of the eastern road bridge. Its deck starts 2.23 m above a flat road.
  const bridge = W.decks.find(d => d.id === 1088983267);
  if (bridge) {
    const [x,y,z] = bridge.pts, dx = x - 1506.24, dz = z + 32.14, l = Math.hypot(dx,dz);
    const ux = dx/l, uz = dz/l, a = x - 52*ux, b = z - 52*uz, low = heightAt(a,b);
    grade(a,b,62*ux,62*uz,6, t => low + (y-low) * smooth(0,52,t));
  }
}

/** The town builder leans every shore towards its water, and a path along the shore leaned with it, in places down to the water itself.
 * Such a stretch is made level from side to side and smooth along; the bank begins beyond its edge.
 * A pavement on the slope of a road or a railway is brought level with that road in the same way. */
function evenBanks() {
  const byWater = (x: number, z: number, ux: number, uz: number) => [3, 6, 10, 14].some(d => waterAt(x + uz * d, z - ux * d) > -1e3 || waterAt(x - uz * d, z + ux * d) > -1e3);
  // most ways are nowhere near water: squares of 32 m with water in or beside them
  const damp = new Set<number>(), sq = (a: number) => Math.floor((a + W.half) / 32) + 1, wa = arr<'float32'>('water');
  for (let i = 0; i < wa.length; i += 9) for (let a = sq(Math.min(wa[i], wa[i + 3], wa[i + 6])) - 1; a <= sq(Math.max(wa[i], wa[i + 3], wa[i + 6])) + 1; a++) for (let b = sq(Math.min(wa[i + 2], wa[i + 5], wa[i + 8])) - 1; b <= sq(Math.max(wa[i + 2], wa[i + 5], wa[i + 8])) + 1; b++) damp.add(a * 1024 + b);
  /** The height of the road or railway beside a path, across from it. */
  const roads = new Map<number, number[][]>(), cellAt = (a: number) => Math.floor((a + W.half) / 32) + 1;
  for (const w of W.ways) if ((w[0] <= 4 || w[0] === 9) && !(w[3] & 4)) for (let i = 0; i + 1 < w[4].length; i++) {
    const a = node(w[4][i]), b = node(w[4][i + 1]), seg = [a[0], a[1], b[0] - a[0], b[1] - a[1], w[2] / 2];
    for (let x = cellAt(Math.min(a[0], b[0]) - 14); x <= cellAt(Math.max(a[0], b[0]) + 14); x++) for (let z = cellAt(Math.min(a[1], b[1]) - 14); z <= cellAt(Math.max(a[1], b[1]) + 14); z++) { const k = x * 1024 + z, l = roads.get(k); if (l) l.push(seg); else roads.set(k, [seg]); }
  }
  const roadside = (x: number, z: number, h: number) => {
    let best = 1e9, y: number | undefined; const here = heightAt(x, z);
    for (const [ax, az, dx, dz, hw] of roads.get(cellAt(x) * 1024 + cellAt(z)) ?? []) {
      const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1), d = Math.hypot(x - ax - dx * t, z - az - dz * t) - hw - h;
      if (d < Math.min(best, 5)) { const g = heightAt(ax + dx * t, az + dz * t); if (Math.abs(g - here) < 1.6) { best = d; y = g; } }
    }
    return y;
  };
  const change = new Map<number, [number, number]>();
  for (const w of W.ways) {
    if (w[0] > 7 || w[3] & 4) continue; const p = w[4].map(node), wet = p.some(([x, z], i) => { const q = p[i + 1] ?? p[i], n = Math.ceil(Math.hypot(q[0] - x, q[1] - z) / 24) || 1; for (let k = 0; k <= n; k++) if (damp.has(sq(x + (q[0] - x) * k / n) * 1024 + sq(z + (q[1] - z) * k / n))) return true; return false; }); if (!wet && w[0] < 5) continue; const h = clamp(w[2] / 2, .95, 3), at: { x: number; z: number; y: number; bad: boolean }[] = [];
    // a quick look first: most ways lie level already
    if (!wet && !p.some(([ax, az], i) => { if (i + 1 >= p.length) return false; const dx = p[i + 1][0] - ax, dz = p[i + 1][1] - az, l = Math.hypot(dx, dz) || 1, ox = dz / l * h, oz = dx / l * h; for (let t = 0; t < l; t += 3) { const x = ax + dx * t / l, z = az + dz * t / l; if (Math.abs(heightAt(x + ox, z - oz) - heightAt(x - ox, z + oz)) > .34 * h) return true; } return false; })) continue;
    for (let i = 0; i + 1 < p.length; i++) {
      const [ax, az] = p[i], dx = p[i + 1][0] - ax, dz = p[i + 1][1] - az, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l;
      for (let t = 0; t < l; t++) {
        const x = ax + ux * t, z = az + uz * t, a = heightAt(x + uz * h, z - ux * h), b = heightAt(x - uz * h, z + ux * h), tilt = Math.abs(a - b), shore = wet && tilt > .24 * h && byWater(x, z, ux, uz), bad = shore || tilt > .34 * h && w[0] >= 5;
        at.push({ x, z, y: shore ? Math.max(a, b, heightAt(x, z)) : bad ? roadside(x, z, h) ?? (a + b) / 2 : heightAt(x, z), bad });
      }
    }
    const n = at.length; if (n < 14) continue;
    // a path that begins or ends at a footbridge is evened out right up to its planks
    const bridged = (q: { x: number; z: number }) => W.decks.some(d => d.k === 'foot' && [0, d.pts.length - 3].some(e => Math.hypot(d.pts[e] - q.x, d.pts[e + 2] - q.z) < 2)), first = bridged(at[0]), end = bridged(at[n - 1]);
    for (let i = 0; i < n; i++) {
      if (!at[i].bad) continue; let last = i; for (let j = i; j < n && j - last < 26; j++) if (at[j].bad) last = j;
      const from = Math.max(0, i - 14), to = Math.min(n - 1, last + 14); i = last; if (last - from < (from === 0 && first || to === n - 1 && end ? 4 : 18)) continue;
      // the height along: the upper side of the path, never close to the water, without the bumps
      const raw = at.slice(from, to + 1).map(q => { let y = q.y; for (const [a, b] of [[0, 0], [5, 0], [-5, 0], [0, 5], [0, -5]]) y = Math.max(y, waterAt(q.x + a, q.z + b) + .7); return y; });
      const y = raw.map((_, k) => { let sum = 0, all = 0; for (let j = Math.max(0, k - 24); j <= Math.min(raw.length - 1, k + 24); j++) { const g = Math.exp(-((j - k) ** 2) / 162); sum += g * raw[j]; all += g; } return sum / all; });
      const near = h + 4.4, far = near + 4.6, R = Math.ceil(far / W.cell), seen = new Map<number, [number, number]>();
      for (let k = 0; k < y.length; k++) {
        const q = at[from + k], gx = Math.round((q.x + W.half) / W.cell), gz = Math.round((q.z + W.half) / W.cell);
        for (let j = Math.max(0, gz - R); j <= Math.min(W.n - 1, gz + R); j++) for (let i = Math.max(0, gx - R); i <= Math.min(W.n - 1, gx + R); i++) {
          const d = Math.hypot(i * W.cell - W.half - q.x, j * W.cell - W.half - q.z), o = j * W.n + i; if (d < far && d < (seen.get(o)?.[0] ?? 1e9)) seen.set(o, [d, k]);
        }
      }
      for (const [o, [d, k]] of seen) { const e = smooth(far, near, d) * (from === 0 && first ? 1 : smooth(0, 12, k)) * (to === n - 1 && end ? 1 : smooth(0, 12, y.length - 1 - k)); if (e > (change.get(o)?.[0] ?? 0)) change.set(o, [e, y[k]]); }
    }
  }
  // away from the water the ground stays as it is at the walls of a house, or its door would be buried
  const dry = [...change.keys()].map(o => [o % W.n * W.cell - W.half, Math.floor(o / W.n) * W.cell - W.half]).filter(([x, z]) => !damp.has(sq(x) * 1024 + sq(z))), about = new Set(dry.map(([x, z]) => sq(x) * 1024 + sq(z)));
  const by = W.blds.filter(b => { const x = sq(b.p[0] / 100), z = sq(b.p[1] / 100); for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) if (about.has((x + i) * 1024 + z + j)) return true; return false; });
  const boxes = by.map(b => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < b.p.length; i += 2) { x0 = Math.min(x0, b.p[i] / 100); x1 = Math.max(x1, b.p[i] / 100); z0 = Math.min(z0, b.p[i + 1] / 100); z1 = Math.max(z1, b.p[i + 1] / 100); } return [x0, x1, z0, z1]; });
  const fromWalls = (x: number, z: number) => { let d = 9; by.forEach((b, k) => { const [x0, x1, z0, z1] = boxes[k]; if (x < x0 - d || x > x1 + d || z < z0 - d || z > z1 + d) return; const n = b.p.length; let within = false; for (let i = 0; i < n; i += 2) { const ax = b.p[i] / 100, az = b.p[i + 1] / 100, dx = b.p[(i + 2) % n] / 100 - ax, dz = b.p[(i + 3) % n] / 100 - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1); d = Math.min(d, Math.hypot(x - ax - dx * t, z - az - dz * t)); if (az > z !== az + dz > z && x < ax + (z - az) / dz * dx) within = !within; } if (within) d = 0; }); return d; };
  for (const [o, [e, y]] of change) { const x = o % W.n * W.cell - W.half, z = Math.floor(o / W.n) * W.cell - W.half; H[o] += e * (damp.has(sq(x) * 1024 + sq(z)) ? 1 : smooth(1, 4.5, fromWalls(x, z))) * (y - H[o]); }
  return [...change.keys()];
}
/** Ground raised for a path at a footbridge stays below the planks, and their two ends lie on it. */
function underPlanks(nodes: number[]) {
  const met = new Set<(typeof W.decks)[number]>();
  for (const o of nodes) {
    const x = o % W.n * W.cell - W.half, z = Math.floor(o / W.n) * W.cell - W.half;
    for (const d of W.decks) {
      if (d.k !== 'foot' || d.st) continue; const p = d.pts, last = p.length - 3; let best = 6, y = 1e9;
      for (let i = 0; i < last; i += 3) {
        const dx = p[i + 3] - p[i], dz = p[i + 5] - p[i + 2], t = clamp(((x - p[i]) * dx + (z - p[i + 2]) * dz) / (dx * dx + dz * dz || 1), 0, 1), q = Math.hypot(x - p[i] - dx * t, z - p[i + 2] - dz * t);
        if (q < best && !(i === 0 && t === 0) && !(i + 3 === last && t === 1)) { best = q; y = p[i + 1] + (p[i + 4] - p[i + 1]) * t; }
      }
      if (y < 1e9) met.add(d); H[o] = Math.min(H[o], y - .12);
    }
  }
  for (const d of met) for (const i of [0, d.pts.length - 3]) { const g = heightAt(d.pts[i], d.pts[i + 2]) + .015; if (Math.abs(d.pts[i + 1] - g) < .4) d.pts[i + 1] = g; }
}

/** Small footbridges used to start a metre above the bank. Extend the visible
 * planks down to dry land. Keep the two low ends over the water above its surface. */
function footApproaches() {
  for (const d of W.decks) {
    if (d.k !== 'foot' || d.st) continue;
    const p = d.pts;
    // The banks of this crossing lie beyond the ends recorded on the map.
    if (d.id === 556541618) {
      const middle = p[3 * Math.floor(p.length/6) + 1];
      for (let i = 0; i < p.length; i += 3) p[i+1] = middle;
      p[1] += .38;
    }
    for (const first of [true, false]) {
      const i = first ? 0 : p.length-3, j = i + (first ? 3 : -3);
      const x = p[i], z = p[i+2], h = p[i+1], dx = x - p[j], dz = z - p[j+2], len = Math.hypot(dx,dz);
      if (len < .01 || h - heightAt(x,z) < .15) continue;
      for (let t = 2; t <= 10; t += .5) {
        const a = x + dx * t / len, b = z + dz * t / len, y = heightAt(a,b);
        if (waterAt(a,b) >= y || (Math.abs(h-y) > .19*t && t < 10) || (d.id === 556541618 && t < 4)) continue;
        if (first) p.unshift(a, y+.015, b);
        else p.push(a, y+.015, b);
        break;
      }
    }
  }
}
/** The way up to the footbridge from the platform of the station, OpenStreetMap way 530869956: a flight beside the bridge and a landing across to it, a metre nearer than on the map, clear of the wooden house. */
function stationStairs() {
  const d = W.decks.find(d => d.id === FOOTBRIDGE); if (!d) return; const S = { x: 490.49, z: 427.99 }, T = { x: 500.71, z: 438.68 }, p = d.pts; let i = 0, best = 1e9; for (let k = 0; k + 5 < p.length; k += 3) { const q = Math.hypot((p[k] + p[k + 3]) / 2 - T.x, (p[k + 2] + p[k + 5]) / 2 - T.z); if (q < best) { best = q; i = k / 3; } }
  const mx = (p[3 * i] + p[3 * i + 3]) / 2, mz = (p[3 * i + 2] + p[3 * i + 5]) / 2, l = Math.hypot(p[3 * i + 3] - p[3 * i], p[3 * i + 5] - p[3 * i + 2]), ux = (p[3 * i + 3] - p[3 * i]) / l, uz = (p[3 * i + 5] - p[3 * i + 2]) / l, off = (T.x - mx) * -uz + (T.z - mz) * ux - 1.05, run = Math.hypot(T.x - S.x, T.z - S.z), top = p[3 * i + 1], w = d.hw;
  const at = (a: number, o: number, y: number) => [mx + ux * a - uz * o, y, mz + uz * a + ux * o], low = at(-run, off, 0), y0 = heightAt(low[0], low[2]) + .02, n = 6, flight: number[] = []; for (let k = 0; k <= n; k++) flight.push(...at(-run + (run - w) * k / n, off, y0 + (top - y0) * k / n)); flight.push(...at(w, off, top));
  const s = Math.sign(off), base = { ...d, open: undefined, need: top }; d.open = [[i, s]];
  W.decks.push({ ...base, pts: flight, open: [[n, -s]], rails: true, end: true, legs: [3, n, n + 1] }, { ...base, pts: [...at(0, off - s * w, top), ...at(0, off / 2, top), ...at(0, s * w, top)], st: 0, rails: true });
}
/** The openings made in the fences: the middle, the way along the fence, half the width. */
export const gates: { x: number; z: number; ux: number; uz: number; w: number }[] = [];
function openGates() {
  for (const [x, z] of GATES) {
    let best = 1.7, at = -1, k = 0, t = 0; W.fence.forEach(([s, , q], i) => { if (s >= 8) return; for (let j = 0; j + 3 < q.length; j += 2) { const ax = q[j] / 100, az = q[j + 1] / 100, dx = q[j + 2] / 100 - ax, dz = q[j + 3] / 100 - az, u = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1), d = Math.hypot(x - ax - dx * u, z - az - dz * u); if (d < best) { best = d; at = i; k = j; t = u; } } }); if (at < 0) continue;
    // cut two metres to each side of the gate, round the corners of the fence too
    const [s, c, q] = W.fence[at], n = q.length / 2, far = [0]; for (let i = 1; i < n; i++) far.push(far[i - 1] + Math.hypot(q[2 * i] - q[2 * i - 2], q[2 * i + 1] - q[2 * i - 1])); const len = far[n - 1], w = Math.min(200, len * .45), m = clamp(far[k / 2] + t * (far[k / 2 + 1] - far[k / 2]), w, len - w);
    const P = (d: number) => { let i = 0; while (i < n - 2 && far[i + 1] < d) i++; const u = clamp((d - far[i]) / (far[i + 1] - far[i] || 1), 0, 1); return [Math.round(q[2 * i] + (q[2 * i + 2] - q[2 * i]) * u), Math.round(q[2 * i + 1] + (q[2 * i + 3] - q[2 * i + 1]) * u)]; }, a = P(m - w), b = P(m + w), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, part = (ok: (d: number) => boolean) => q.filter((_, i) => ok(far[i >> 1]));
    gates.push({ x: (a[0] + b[0]) / 200, z: (a[1] + b[1]) / 200, ux: (b[0] - a[0]) / l, uz: (b[1] - a[1]) / l, w: l / 200 }); W.fence.splice(at, 1, [s, c, [...part(d => d < m - w), ...a]], [s, c, [...b, ...part(d => d > m + w)]]);
  }
}
/** Where the pillars with the name stand at the town limits, on the road from Minsk; OpenStreetMap has them as well. */
export const GATE = { x: 412.5, z: -1919.8 };
export const FOOTBRIDGE = 530869952, heights = () => H;
export function heightAt(x: number, z: number) {
  const n = W.n, fx = clamp((x + W.half) / W.cell, 0, n - 1.001), fz = clamp((z + W.half) / W.cell, 0, n - 1.001), i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, o = j * n + i;
  const a = H[o], b = H[o + 1], c = H[o + n], e = H[o + n + 1];
  return u + v <= 1 ? a + (b - a) * u + (c - a) * v : e + (c - e) * (1 - u) + (b - e) * (1 - v);
}
export function normalAt(x: number, z: number, out = new THREE.Vector3()) {
  const e = 2; return out.set(heightAt(x - e, z) - heightAt(x + e, z), 2 * e, heightAt(x, z - e) - heightAt(x, z + e)).normalize();
}
/** Drop the kerb to road level at each end of the bridge. */
export const walkHeight = (d: Deck, i: number) => i === 0 || i === d.pts.length/3-1 ? .006 : .16;

/** Height of a bridge deck at a place, or -Infinity. */
export function deckAt(x: number, z: number, y: number, slack = 1.1) {
  let best = -Infinity;
  for (const d of W.decks) {
    const b = (d as any).box as number[]; if (x < b[0] || x > b[2] || z < b[1] || z > b[3]) continue;
    const p = d.pts;
    // A deck ends square, not on an invisible semicircle beyond the last plank.
    const n = p.length-3;
    if ((x-p[0])*(p[3]-p[0]) + (z-p[2])*(p[5]-p[2]) < -1e-6 ||
        (x-p[n])*(p[n-3]-p[n]) + (z-p[n+2])*(p[n-1]-p[n+2]) < -1e-6) continue;
    let nearest = d.hw * d.hw, level = -Infinity;
    for (let i = 0; i + 5 < p.length; i += 3) {
      const dx = p[i+3] - p[i], dz = p[i+5] - p[i+2], a = x - p[i], b = z - p[i+2];
      const u = (a*dx + b*dz) / (dx*dx + dz*dz || 1);
      const t = clamp(u,0,1), dist = (a-dx*t)**2 + (b-dz*t)**2;
      if (dist >= nearest) continue;
      nearest = dist;
      const kerb = d.k === 'road' && dist > (d.rw/2)**2
        ? walkHeight(d,i/3)*(1-t) + walkHeight(d,i/3+1)*t : 0;
      level = p[i+1] + (p[i+4]-p[i+1])*t + kerb;
    }
    if (level < y + slack && level > best) best = level;
  }
  return best;
}
/** Steps before a door: the middle of the sill, the way out, half the width, the level of the sill; they fall half a metre per metre. With a length `l` it is a landing or a ramp instead, which falls `f` per metre and ends there. */
export const steps: { x: number; z: number; ux: number; uz: number; w: number; y: number; l?: number; f?: number }[] = [];
function stepAt(x: number, z: number) { let h = -Infinity; for (const s of steps) { const dx = x - s.x, dz = z - s.z, d = dx * s.ux + dz * s.uz; if (s.l) { if (d > -.1 && d < s.l && Math.abs(dz * s.ux - dx * s.uz) < s.w) h = Math.max(h, s.y - d * (s.f ?? 0)); } else if (d > -.4 && d < 3 && Math.abs(dz * s.ux - dx * s.uz) < s.w) h = Math.max(h, s.y - Math.max(0, d - .5) * .5); } return h; }
export const groundAt = (x: number, z: number, y = 1e9) => Math.max(heightAt(x, z), deckAt(x, z, y), stepAt(x, z));

// ── a grid over streets, walls, posts and trunks, for names, traffic and bumping into things
export const G = 40; const gn = 7680 / G;
const key = (x: number, z: number) => clamp((z + 3840) / G | 0, 0, gn - 1) * gn + clamp((x + 3840) / G | 0, 0, gn - 1);
interface Seg { w: number; k: number; ax: number; az: number; bx: number; bz: number }
const segs: Seg[][] = [], walls: number[][][] = [], trunks: number[][][] = [];
export const bcen: [number, number, number][] = [];
function span<T>(g: T[][], x0: number, z0: number, x1: number, z1: number, v: T) {
  const a = clamp((x0 + 3840) / G | 0, 0, gn - 1), b = clamp((x1 + 3840) / G | 0, 0, gn - 1), c = clamp((z0 + 3840) / G | 0, 0, gn - 1), d = clamp((z1 + 3840) / G | 0, 0, gn - 1);
  for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) (g[j * gn + i] ??= []).push(v);
}
/** Trees of the canopy map that would stand inside a landmark: beside the cinema. */
const FELLED = [[-1058.3, 1018.3], [-1068.6, 1037.3]];
/** School No. 4 is not on the map yet, only its grounds are. Its size follows photographs; its place inside the grounds is a guess. u to the west along the front, v to the north. */
export const SCHOOL4 = { id: 4, x: -115.8, z: -817.2, a: 3.0600, plan: [[-53, 0], [-14, 0], [-14, -2.6], [14, -2.6], [14, 0], [53, 0], [53, -20], [9, -20], [9, -40], [36, -40], [36, -56], [-36, -56], [-36, -40], [-9, -40], [-9, -20], [-53, -20]] };
/** Where no tree may stand: the pitch, the track and the stand of the stadium, and that school. */
const CLEAR: number[][][] = [...FIELDS, [[446, -1938], [424, -1959], [400, -1934], [384, -1906], [400, -1888]], [[-749, -537], [-766, -551], [-800, -541], [-798, -512], [-758, -513]], [[-422, 416], [-359, 342], [-354, 330], [-352, 318], [-355, 306], [-362, 295], [-371, 287], [-383, 283], [-395, 283], [-407, 287], [-417, 294], [-440, 308], [-474, 348], [-478, 366], [-484, 377], [-486, 389], [-484, 402], [-478, 413], [-468, 421], [-457, 426], [-444, 427], [-432, 423]]];
export const within = (p: number[][], x: number, z: number) => { let s = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > z !== p[j][1] > z && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) s = !s; return s; };
/** Two pavilions by the crossing of Leninskaya and Sviardlova. The map has older and smaller stalls there; their size follows a photograph. `t` along Sviardlova, `n` away from it. */
const PAVILIONS = [{ id: 48187283, t: 16.6, w: 8.8, n: 7.9, d: 5, h: 3.4 }, { id: 822331039, t: 7, w: 5.5, n: 7.9, d: 4.3, h: 3 }];
export const addWall = (ax: number, az: number, bx: number, bz: number, top: number, base = -1e9) => span(walls, Math.min(ax, bx) - 1, Math.min(az, bz) - 1, Math.max(ax, bx) + 1, Math.max(az, bz) + 1, [ax, az, bx, bz, top, base]);
export const addTrunk = (x: number, z: number, r: number) => { const t = [x, z, r]; span(trunks, x - r, z - r, x + r, z + r, t); return t; };
/** The two circles of each car parked by the map, and the circles of cars that people have left. */
export const parkTrunks: number[][][] = [], solids = new Map<string, number[][]>();
export const node = (i: number): [number, number] => [W.nodes[2 * i] / 100, W.nodes[2 * i + 1] / 100];
function index(yards: (trees: Trees) => Laid) {
  W.ways.forEach((w, wi) => { for (let k = 0; k + 1 < w[4].length; k++) { const [ax, az] = node(w[4][k]), [bx, bz] = node(w[4][k + 1]); span(segs, Math.min(ax, bx) - 2, Math.min(az, bz) - 2, Math.max(ax, bx) + 2, Math.max(az, bz) + 2, { w: wi, k, ax, az, bx, bz }); } });
  { const { x, z, a, plan, id } = SCHOOL4, c = Math.cos(a), s = Math.sin(a), at = (u: number, v: number) => [x + c * u - s * v, z + s * u + c * v], p = [...plan].reverse().map(q => at(q[0], q[1])), low = Math.min(...p.map(q => heightAt(q[0], q[1]))), q = at(0, 3); CLEAR.push(p);
    W.blds.push({ id, t: 5, l: 4, h: 13.6, y: low, y1: heightAt(q[0], q[1]) + .45, p: p.flatMap(e => [Math.round(e[0] * 100), Math.round(e[1] * 100)]), r: 0, f: 0, s: 0, n: '', nm: '', rd: 0 }); }
  for (const o of PAVILIONS) { const b = W.blds.find(e => e.id === o.id); if (!b) continue; const at = (t: number, n: number) => [-279 + .781 * t - .625 * n, 96 + .625 * t + .781 * n], q = (m: number) => [at(o.t - o.w / 2 - m, o.n - m), at(o.t + o.w / 2 + m, o.n - m), at(o.t + o.w / 2 + m, o.n + o.d + m), at(o.t - o.w / 2 - m, o.n + o.d + m)], p = q(0), y = p.map(e => heightAt(e[0], e[1])); b.p = p.flatMap(e => [Math.round(e[0] * 100), Math.round(e[1] * 100)]); b.h = o.h; b.y = Math.min(...y); b.y1 = Math.max(y[0], y[1]); CLEAR.push(q(1.6)); }
  // cars before the Mastak shop
  for (const [i, u] of [-2.6, 2.7, 8].entries()) { const a = 2.304, x = -286.4 - Math.cos(a) * u + Math.sin(a) * 10.2, z = 35.3 - Math.sin(a) * u - Math.cos(a) * 10.2; W.parked.push([x, z, a + (i === 1 ? Math.PI : 0), 1234 + i * 811]); }
  for (const b of BAYS) W.parked.push(...b.cars); W.cross.push(...ZEBRAS);
  for (const b of W.blds) {
    let cx = 0, cz = 0; const n = b.p.length / 2;
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, ax = b.p[2 * i] / 100, az = b.p[2 * i + 1] / 100, bx = b.p[2 * j] / 100, bz = b.p[2 * j + 1] / 100; cx += ax / n; cz += az / n; if (b.t !== 8) addWall(ax, az, bx, bz, b.y + b.h); }
    let r = 0; for (let i = 0; i < n; i++) r = Math.max(r, Math.hypot(b.p[2 * i] / 100 - cx, b.p[2 * i + 1] / 100 - cz)); bcen.push([cx, cz, r]);
  }
  { const as = (n: string) => arr<'uint8'>(n) as unknown, was: Trees = { p: as('tree_p') as Uint16Array, k: as('tree_k') as Uint8Array, s: as('tree_s') as Uint32Array }, t = setYards(W, was, yards(was)); remade.set('tree_p', t.p).set('tree_k', t.k).set('tree_s', t.s); }
  const p = arr<'uint16'>('tree_p'), k = arr<'uint8'>('tree_k'); for (let i = 0; i < k.length / 2; i++) if (FELLED.some(t => Math.hypot(p[3 * i] / 8 - 3840 - t[0], p[3 * i + 1] / 8 - 3840 - t[1]) < 1) || CLEAR.some(q => within(q, p[3 * i] / 8 - 3840, p[3 * i + 1] / 8 - 3840))) k[2 * i + 1] = 0; else if (k[2 * i] !== 7) addTrunk(p[3 * i] / 8 - 3840, p[3 * i + 1] / 8 - 3840, .17 * k[2 * i + 1] / 100).push(i);
  for (const [s, , q] of W.fence) if (s < 8) for (let i = 0; i + 3 < q.length; i += 2) addWall(q[i] / 100, q[i + 1] / 100, q[i + 2] / 100, q[i + 3] / 100, -999);
  W.parked = W.parked.filter(c => !CLEAR.some(q => within(q, c[0], c[1])));
  for (const [x, z, a] of W.parked) parkTrunks.push([-1.15, 1.15].map(d => addTrunk(x + Math.cos(a) * d, z + Math.sin(a) * d, .85)));
  // The mapped footway runs on the Neman bridge, not on a second deck.
  // Leave two 1.9 m walks and a single outer railing on each side.
  const neman = W.decks.find(d => d.id === 675824168);
  if (neman) {
    neman.hw = 5.6;
    neman.rw = 7.4;
    W.decks = W.decks.filter(d => d.id !== 769252548);
  }
  // Meet the approach at the actual end of the asphalt, including low bridges
  // where the bank could not be raised because of the water beside it.
  for (const d of W.decks) if (d.k === 'road') {
    const p = d.pts;
    for (const end of [0,p.length-3]) {
      const x = p[end], z = p[end+2], ground = Math.max(heightAt(x,z)+.015, waterAt(x,z)+.18);
      const gap = p[end+1] - ground;
      if (gap <= 0 || gap > 1.5) continue;
      let distance = 0;
      const step = end ? -3 : 3;
      for (let i = end; i >= 0 && i < p.length; i += step) {
        if (i !== end) distance += Math.hypot(p[i]-p[i-step], p[i+2]-p[i-step+2]);
        p[i+1] = Math.min(p[i+1], ground + distance*.085);
      }
    }
  }
  for (const d of W.decks) { let a = 1e9, b = 1e9, c = -1e9, e = -1e9; for (let i = 0; i < d.pts.length; i += 3) { a = Math.min(a, d.pts[i]); c = Math.max(c, d.pts[i]); b = Math.min(b, d.pts[i + 2]); e = Math.max(e, d.pts[i + 2]); } (d as any).box = [a - d.hw, b - d.hw, c + d.hw, e + d.hw]; }
}
export interface Near { way: Way; wi: number; k: number; d: number; t: number; x: number; z: number; ux: number; uz: number }
/** The nearest way that passes the test, within `r` metres. */
export function nearestWay(x: number, z: number, r: number, ok: (w: Way) => boolean): Near | null {
  let best: Near | null = null, bd = r; const s = Math.ceil(r / G);
  const i0 = Math.floor((x + 3840) / G), j0 = Math.floor((z + 3840) / G);
  for (let j = j0 - s; j <= j0 + s; j++) for (let i = i0 - s; i <= i0 + s; i++) {
    if (i < 0 || j < 0 || i >= gn || j >= gn) continue;
    for (const g of segs[j * gn + i] ?? []) {
      const dx = g.bx - g.ax, dz = g.bz - g.az, l2 = dx * dx + dz * dz || 1, t = clamp(((x - g.ax) * dx + (z - g.az) * dz) / l2, 0, 1), px = g.ax + dx * t, pz = g.az + dz * t, d = Math.hypot(x - px, z - pz);
      if (d < bd && ok(W.ways[g.w])) { const l = Math.sqrt(l2); bd = d; best = { way: W.ways[g.w], wi: g.w, k: g.k, d, t, x: px, z: pz, ux: dx / l, uz: dz / l }; }
    }
  }
  return best;
}
/** Is this spot on any carriageway, or closer than `m` to one? With `top` 3 yards and drives do not count. */
export function onRoad(x: number, z: number, m: number, top = 4) {
  const i0 = Math.floor((x + 3840) / G), j0 = Math.floor((z + 3840) / G);
  for (let j = j0 - 1; j <= j0 + 1; j++) for (let i = i0 - 1; i <= i0 + 1; i++) if (i >= 0 && j >= 0 && i < gn && j < gn) for (const g of segs[j * gn + i] ?? []) {
    const w = W.ways[g.w]; if (w[0] > top || w[3] & F.bridge) continue; const dx = g.bx - g.ax, dz = g.bz - g.az, t = clamp(((x - g.ax) * dx + (z - g.az) * dz) / (dx * dx + dz * dz || 1), 0, 1); if (Math.hypot(x - g.ax - dx * t, z - g.az - dz * t) < w[2] / 2 + m) return true; }
  return false;
}
/** Says of points within `r` of a place whether a street, a drive or paving is closer than `m` (up to 1): looked up once for the place, so that a thousand points cost little. */
function roadsAround(x: number, z: number, r: number) {
  const near = new Set<Seg>(), lines: number[] = [], c = (v: number) => clamp(Math.floor((v + 3840) / G), 0, gn - 1);
  for (let j = c(z - r - G); j <= c(z + r + G); j++) for (let i = c(x - r - G); i <= c(x + r + G); i++) for (const g of segs[j * gn + i] ?? []) near.add(g);
  for (const g of near) { const w = W.ways[g.w], dx = g.bx - g.ax, dz = g.bz - g.az, q = dx * dx + dz * dz || 1, t = clamp(((x - g.ax) * dx + (z - g.az) * dz) / q, 0, 1); if (!(w[3] & F.bridge) && Math.hypot(x - g.ax - dx * t, z - g.az - dz * t) < r + w[2] / 2 + 1) lines.push(g.ax, g.az, dx, dz, q, w[2] / 2); }
  return (px: number, pz: number, m: number) => {
    if (Math.hypot(px - x, pz - z) > r) { if (onRoad(px, pz, m, 99)) return true; }
    else for (let i = 0; i < lines.length; i += 6) { const ex = px - lines[i], ez = pz - lines[i + 1], dx = lines[i + 2], dz = lines[i + 3], t = clamp((ex * dx + ez * dz) / lines[i + 4], 0, 1), a = ex - dx * t, b = ez - dz * t, d = lines[i + 5] + m; if (a * a + b * b < d * d) return true; }
    return hard(px, pz) || hard(px - m, pz) || hard(px + m, pz) || hard(px, pz - m) || hard(px, pz + m);
  };
}
/** The nearest spot beside the road for a post that the map puts on it. */
export function beside(x: number, z: number, m = .5): [number, number] { if (!onRoad(x, z, m)) return [x, z]; for (let r = .5; r < 7; r += .5) for (let k = 0; k < 16; k++) { const a = k / 16 * 6.2832, u = x + Math.cos(a) * r, v = z + Math.sin(a) * r; if (!onRoad(u, v, m)) return [u, v]; } return [x, z]; }
/** Where two sets of ways cross, e.g. rails and roads. */
export function* crossingsOf(a: (w: Way) => boolean, b: (w: Way) => boolean): Generator<{ x: number; z: number; a: Seg; b: Seg }> {
  const seen = new Set<string>();
  for (const c of segs) if (c) for (const p of c) if (a(W.ways[p.w])) for (const q of c) if (b(W.ways[q.w])) {
    const id = `${p.w}.${p.k}.${q.w}.${q.k}`; if (seen.has(id)) continue; seen.add(id);
    const rx = p.bx - p.ax, rz = p.bz - p.az, sx = q.bx - q.ax, sz = q.bz - q.az, k = rx * sz - rz * sx; if (Math.abs(k) < 1e-6) continue;
    const t = ((q.ax - p.ax) * sz - (q.az - p.az) * sx) / k, u = ((q.ax - p.ax) * rz - (q.az - p.az) * rx) / k; if (t < -.01 || t > 1.01 || u < -.01 || u > 1.01) continue;
    yield { x: p.ax + rx * t, z: p.az + rz * t, a: p, b: q };
  }
}
/** Takes away the trees of the map inside a convex outline that something else now stands on. Before `buildTrees`. */
export function fell(q: [number, number][]) {
  const k = arr<'uint8'>('tree_k'), xs = q.map(p => p[0]), zs = q.map(p => p[1]), c = (v: number) => Math.min(gn - 1, Math.max(0, Math.floor((v + 3840) / G)));
  for (let j = c(Math.min(...zs)); j <= c(Math.max(...zs)); j++) for (let i = c(Math.min(...xs)); i <= c(Math.max(...xs)); i++) for (const t of trunks[j * gn + i] ?? []) if (t.length > 3 && t[2] > 0 && within(q, t[0], t[1])) { k[2 * t[3] + 1] = 0; t[2] = -99; }
}
/** In a race with unseen walls the wall alone holds the car, or a post at the kerb of a sharp bend would stop it dead. */
export const posts = { stop: true };
/** Pushes a circle out of walls, fences and trunks. Returns how hard it hit, and the way out. */
export function collide(pos: { x: number; z: number }, r: number, y: number, fences = true) {
  let hit = 0, nx = 0, nz = 0;
  const i0 = Math.floor((pos.x - r + 3840) / G), i1 = Math.floor((pos.x + r + 3840) / G), j0 = Math.floor((pos.z - r + 3840) / G), j1 = Math.floor((pos.z + r + 3840) / G);
  const push = (px: number, pz: number, rr: number) => { const dx = pos.x - px, dz = pos.z - pz, d = Math.hypot(dx, dz); if (d < rr && d > 1e-6) { const m = rr - d; pos.x += dx / d * m; pos.z += dz / d * m; if (m > hit) { hit = m; nx = dx / d; nz = dz / d; } } };
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const c = clamp(j, 0, gn - 1) * gn + clamp(i, 0, gn - 1);
    for (const w of walls[c] ?? []) {
      if (w[4] === -999) {
        if (!fences || y < w[5] - 1.2) continue;
        // A ground fence under the station footbridge must not block the deck.
        // Elevated guardrails carry their own base and still stop the walker.
        if (w[5] === -1e9 && y > heightAt(pos.x,pos.z) + 2.4) continue;
      } else if (w[4] < y) continue;
      const dx = w[2] - w[0], dz = w[3] - w[1], t = clamp(((pos.x - w[0]) * dx + (pos.z - w[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1); push(w[0] + dx * t, w[1] + dz * t, r);
    }
    if (posts.stop) for (const t of trunks[c] ?? []) push(t[0], t[1], r + t[2]);
  }
  for (const s of solids.values()) if (s.length && Math.abs(s[0][0] - pos.x) < 14 && Math.abs(s[0][1] - pos.z) < 14) for (const t of s) push(t[0], t[1], r + t[2]);
  return { hit, nx, nz };
}
/** Does a fence or a wall stand across this stretch of a street, or leave less room than a car needs? A yard with no gate on the map stays shut. */
const across = new Map<number, boolean>();
export function shut(wi: number, k: number): boolean {
  const i = wi * 4096 + k; let v = across.get(i); if (v !== undefined) return v; v = false; const w = W.ways[wi]; if (!(w[3] & F.bridge)) { const [ax, az] = node(w[4][k]), [bx, bz] = node(w[4][k + 1]), n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / .7)); for (let j = 0; j <= n && !v; j++) { const x = ax + (bx - ax) * j / n, z = az + (bz - az) * j / n, y = heightAt(x, z) + .4; for (const c of new Set([-1, 1].flatMap(a => [-1, 1].map(b => clamp(Math.floor((z + b + 3840) / G), 0, gn - 1) * gn + clamp(Math.floor((x + a + 3840) / G), 0, gn - 1))))) for (const q of walls[c] ?? []) { if (q[4] === -999 ? y < q[5] - 1.2 : q[4] < y) continue; const dx = q[2] - q[0], dz = q[3] - q[1], t = clamp(((x - q[0]) * dx + (z - q[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1); if (Math.hypot(q[0] + dx * t - x, q[1] + dz * t - z) < .95) { v = true; break; } } } }
  across.set(i, v); return v;
}
/** Which building a point is in, or -1. */
export function insideOf(x: number, z: number) {
  for (let i = 0; i < W.blds.length; i++) {
    const c = bcen[i]; if (Math.abs(c[0] - x) > c[2] || Math.abs(c[1] - z) > c[2] || W.blds[i].t === 8) continue;
    const p = W.blds[i].p; let s = false; for (let a = 0, b = p.length - 2; a < p.length; b = a, a += 2) { const ax = p[a] / 100, az = p[a + 1] / 100, bx = p[b] / 100, bz = p[b + 1] / 100; if (az > z !== bz > z && x < (bx - ax) * (z - az) / (bz - az) + ax) s = !s; }
    if (s) return i;
  }
  return -1;
}
const waterTris: number[][][] = [];
/** The level of the water covering this place, or -Infinity on land. */
export function waterAt(x: number, z: number) {
  if (!waterTris.length) { const w = arr<'float32'>('water'); waterTris[0] = []; for (let i = 0; i < w.length; i += 9) { const t = Array.from(w.subarray(i, i + 9)); span(waterTris, Math.min(t[0], t[3], t[6]), Math.min(t[2], t[5], t[8]), Math.max(t[0], t[3], t[6]), Math.max(t[2], t[5], t[8]), t); } }
  for (const t of waterTris[key(x, z)] ?? []) {
    const s = (a: number, b: number) => (x - t[b]) * (t[a + 2] - t[b + 2]) - (t[a] - t[b]) * (z - t[b + 2]), p = s(0, 3), q = s(3, 6), r = s(6, 0);
    if (!((p < 0 || q < 0 || r < 0) && (p > 0 || q > 0 || r > 0))) return t[1];
  }
  return -Infinity;
}

/** Squares paved besides the streets of the map; corners in order, convex. */
export const paved: [number, number][][] = [];
export const onPaved = (x: number, z: number) => paved.some(p => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], c = (b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0]); if (s && c * s < 0) return false; s = c || s; } return true; });
export type Surface = 'asphalt' | 'dirt' | 'path' | 'grass' | 'bridge';
// Use the very triangles that buildPaint draws, including the squares and the
// pavements that have no centre line. The priority matches the ground shader.
const materials = ['grass', 'dirt', 'path', 'asphalt'] as const;
const surfaces: number[][][] = [];
export function surfaceTriangle(kind: 'asphalt' | 'path' | 'dirt', ax: number, az: number, bx: number, bz: number, cx: number, cz: number) {
  const u = bx-ax, v = bz-az, w = cx-ax, h = cz-az, det = u*h - v*w;
  if (Math.abs(det) < 1e-8) return;
  span(surfaces, Math.min(ax,bx,cx), Math.min(az,bz,cz), Math.max(ax,bx,cx), Math.max(az,bz,cz),
    [ax, az, h/det, -w/det, -v/det, u/det, materials.indexOf(kind)]);
}
function indexSurfaces() {
  for (const [layer, kind] of [['asph','asphalt'], ['pave','path'], ['dirt','dirt']] as const) {
    const v = arr<'uint16'>(layer), starts = arr<'uint32'>(layer + '_s');
    for (let i = 0; i < starts.length-1; i++) {
      const x = i % W.nch * W.chunk - W.half, z = Math.floor(i / W.nch) * W.chunk - W.half;
      for (let j = starts[i]*2; j < starts[i+1]*2; j += 6)
        surfaceTriangle(kind, x+v[j]/100,z+v[j+1]/100, x+v[j+2]/100,z+v[j+3]/100, x+v[j+4]/100,z+v[j+5]/100);
    }
  }
}
export function surfaceAt(x: number, z: number): Surface {
  let best = 0;
  for (const t of surfaces[key(x,z)] ?? []) {
    if (t[6] <= best) continue;
    const dx = x-t[0], dz = z-t[1], a = dx*t[2] + dz*t[3], b = dx*t[4] + dz*t[5];
    if (a < -1e-8 || b < -1e-8 || a+b > 1.00000001) continue;
    if (t[6] === 3) return 'asphalt';
    best = t[6];
  }
  return materials[best];
}
const hard = (x: number, z: number) => { const s = surfaceAt(x, z); return s === 'path' || s === 'asphalt'; };
/** Is this spot on a street or on the pavement beside it? A square before a building does not count. */
export function inTheWay(x: number, z: number) {
  if (!hard(x, z)) return false; if (onRoad(x, z, 0, 99)) return true;
  const n = nearestWay(x, z, 14, w => w[0] <= 3 && w[1] >= 0 && !(w[3] & F.bridge)); return !!n && n.d < n.way[2] / 2 + pavementOf(n.way[0]) + .15;
}
/** A place on the right-hand side of the nearest street, looking along it. */
export function streetSpot(x: number, z: number, toward?: number, r = 900) {
  const n = nearestWay(x, z, 60, w => w[0] <= 4 && !(w[3] & F.bridge)) ?? nearestWay(x, z, r, w => w[0] <= 4 && !(w[3] & F.bridge)); if (!n) return { x, z, h: 0 };
  let s = n.way[3] & F.one ? 1 : toward === undefined ? 1 : Math.cos(toward - Math.atan2(n.uz, n.ux)) < 0 ? -1 : 1; const o = Math.min(2, n.way[2] / 4); return { x: n.x - n.uz * o * s, z: n.z + n.ux * o * s, h: Math.atan2(n.uz * s, n.ux * s) };
}
