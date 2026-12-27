import * as THREE from 'three';
import { clamp } from './core';
import { GATES, correct } from './facts';
import { FIELDS } from './fields';

export interface Bld { id: number; t: number; l: number; h: number; y: number; y1: number; p: number[]; r: 0 | number[][]; f: number; s: number; n: string; nm: string; rd: number }
export interface Deck { k: 'road' | 'rail' | 'foot'; hw: number; rw: number; pts: number[]; st: number; name: number; c: number; id: number; need: number; open?: [number, number][]; rails?: boolean; end?: boolean; legs?: number[] }
export interface Poi { k: string; x: number; z: number; n: string; ru: string; d: string }
export type Way = [cls: number, name: number, w: number, flags: number, nodes: number[]];
export const F = { one: 1, dirt: 2, bridge: 4, wire: 8, main: 16, cross: 32 };
interface Raw {
  half: number; cell: number; n: number; chunk: number; nch: number; hmin: number; river: number; names: [string, string][]; nodes: number[]; ways: Way[]; blds: Bld[]; pois: Poi[]; signs: [number, number, string, number?][];
  decks: Deck[]; kerb: number[][]; fence: [number, number, number[]][]; power: { k: string; p: number[] }[]; plat: number[][]; streams: { w: number; p: number[] }[]; places: [string, string, number, number, string][];
  zones: [string, number, number, number, number][]; cross: number[][]; parked: number[][]; town: number[]; map: Record<'water' | 'wood' | 'park', number[][]>; bin: Record<string, [string, number, number]>; kx: number; kz: number; lon0: number; lat0: number;
}
export let W: Raw;
let buf: ArrayBuffer, H: Float32Array;
export function arr<T extends 'float32' | 'uint16' | 'uint32' | 'uint8' | 'int16'>(name: string) {
  const [t, o, n] = W.bin[name]; const C = { float32: Float32Array, uint16: Uint16Array, uint32: Uint32Array, uint8: Uint8Array, int16: Int16Array }[t as T]; return new (C as any)(buf, o, n) as InstanceType<typeof Float32Array>;
}
async function fetchBin(url: string, on: (f: number) => void) {
  const r = await fetch(url); if (!r.ok) throw new Error(`could not load ${url}: ${r.status}`);
  const total = 10.6e6, parts: Uint8Array[] = []; let n = 0; const rd = r.body!.getReader();
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; on(Math.min(1, n / total)); }
  const o = new Uint8Array(n); let k = 0; for (const p of parts) { o.set(p, k); k += p.length; } return o.buffer;
}
export async function loadWorld(on: (f: number) => void) {
  const [j, b] = await Promise.all([fetch('world/world.json').then(r => r.json() as Promise<Raw>), fetchBin('world/world.bin', on)]);
  W = j; buf = b; correct(W.blds);
  const d = arr<'int16'>('height'), n = W.n; H = new Float32Array(n * n);
  for (let i = 0; i < n; i++) { let a = 0; for (let k = 0; k < n; k++) { a += d[i * n + k]; H[i * n + k] = (a - 1000) / 50; } }
  stationStairs(); openGates(); index();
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
/** Height of a bridge deck at a place, or -Infinity. */
export function deckAt(x: number, z: number, y: number, slack = 1.1) {
  let best = -Infinity;
  for (const d of W.decks) {
    const b = (d as any).box as number[]; if (x < b[0] || x > b[2] || z < b[1] || z > b[3]) continue;
    const p = d.pts;
    for (let i = 0; i + 5 < p.length; i += 3) {
      const ax = p[i], az = p[i + 2], dx = p[i + 3] - ax, dz = p[i + 5] - az, l = dx * dx + dz * dz || 1, t = clamp(((x - ax) * dx + (z - az) * dz) / l, 0, 1), ex = x - ax - dx * t, ez = z - az - dz * t;
      if (ex * ex + ez * ez < d.hw * d.hw) { const h = p[i + 1] + (p[i + 4] - p[i + 1]) * t; if (h < y + slack && h > best) best = h; }
    }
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
const within = (p: number[][], x: number, z: number) => { let s = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > z !== p[j][1] > z && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) s = !s; return s; };
/** Two pavilions by the crossing of Leninskaya and Sviardlova. The map has older and smaller stalls there; their size follows a photograph. `t` along Sviardlova, `n` away from it. */
const PAVILIONS = [{ id: 48187283, t: 16.6, w: 8.8, n: 7.9, d: 5, h: 3.4 }, { id: 822331039, t: 7, w: 5.5, n: 7.9, d: 4.3, h: 3 }];
export const addWall = (ax: number, az: number, bx: number, bz: number, top: number, base = -1e9) => span(walls, Math.min(ax, bx) - 1, Math.min(az, bz) - 1, Math.max(ax, bx) + 1, Math.max(az, bz) + 1, [ax, az, bx, bz, top, base]);
export const addTrunk = (x: number, z: number, r: number) => { const t = [x, z, r]; span(trunks, x - r, z - r, x + r, z + r, t); return t; };
/** The two circles of each car parked by the map, and the circles of cars that people have left. */
export const parkTrunks: number[][][] = [], solids = new Map<string, number[][]>();
export const node = (i: number): [number, number] => [W.nodes[2 * i] / 100, W.nodes[2 * i + 1] / 100];
function index() {
  W.ways.forEach((w, wi) => { for (let k = 0; k + 1 < w[4].length; k++) { const [ax, az] = node(w[4][k]), [bx, bz] = node(w[4][k + 1]); span(segs, Math.min(ax, bx) - 2, Math.min(az, bz) - 2, Math.max(ax, bx) + 2, Math.max(az, bz) + 2, { w: wi, k, ax, az, bx, bz }); } });
  { const { x, z, a, plan, id } = SCHOOL4, c = Math.cos(a), s = Math.sin(a), at = (u: number, v: number) => [x + c * u - s * v, z + s * u + c * v], p = [...plan].reverse().map(q => at(q[0], q[1])), low = Math.min(...p.map(q => heightAt(q[0], q[1]))), q = at(0, 3); CLEAR.push(p);
    W.blds.push({ id, t: 5, l: 4, h: 13.6, y: low, y1: heightAt(q[0], q[1]) + .45, p: p.flatMap(e => [Math.round(e[0] * 100), Math.round(e[1] * 100)]), r: 0, f: 0, s: 0, n: '', nm: '', rd: 0 }); }
  for (const o of PAVILIONS) { const b = W.blds.find(e => e.id === o.id); if (!b) continue; const at = (t: number, n: number) => [-279 + .781 * t - .625 * n, 96 + .625 * t + .781 * n], q = (m: number) => [at(o.t - o.w / 2 - m, o.n - m), at(o.t + o.w / 2 + m, o.n - m), at(o.t + o.w / 2 + m, o.n + o.d + m), at(o.t - o.w / 2 - m, o.n + o.d + m)], p = q(0), y = p.map(e => heightAt(e[0], e[1])); b.p = p.flatMap(e => [Math.round(e[0] * 100), Math.round(e[1] * 100)]); b.h = o.h; b.y = Math.min(...y); b.y1 = Math.max(y[0], y[1]); CLEAR.push(q(1.6)); }
  // cars before the Mastak shop
  for (const [i, u] of [-2.6, 2.7, 8].entries()) { const a = 2.304, x = -286.4 - Math.cos(a) * u + Math.sin(a) * 10.2, z = 35.3 - Math.sin(a) * u - Math.cos(a) * 10.2; W.parked.push([x, z, a + (i === 1 ? Math.PI : 0), 1234 + i * 811]); }
  for (const b of W.blds) {
    let cx = 0, cz = 0; const n = b.p.length / 2;
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, ax = b.p[2 * i] / 100, az = b.p[2 * i + 1] / 100, bx = b.p[2 * j] / 100, bz = b.p[2 * j + 1] / 100; cx += ax / n; cz += az / n; if (b.t !== 8) addWall(ax, az, bx, bz, b.y + b.h); }
    let r = 0; for (let i = 0; i < n; i++) r = Math.max(r, Math.hypot(b.p[2 * i] / 100 - cx, b.p[2 * i + 1] / 100 - cz)); bcen.push([cx, cz, r]);
  }
  const p = arr<'uint16'>('tree_p'), k = arr<'uint8'>('tree_k'); for (let i = 0; i < k.length / 2; i++) if (FELLED.some(t => Math.hypot(p[3 * i] / 8 - 3840 - t[0], p[3 * i + 1] / 8 - 3840 - t[1]) < 1) || CLEAR.some(q => within(q, p[3 * i] / 8 - 3840, p[3 * i + 1] / 8 - 3840))) k[2 * i + 1] = 0; else if (k[2 * i] !== 7) addTrunk(p[3 * i] / 8 - 3840, p[3 * i + 1] / 8 - 3840, .17 * k[2 * i + 1] / 100).push(i);
  for (const [s, , q] of W.fence) if (s < 8) for (let i = 0; i + 3 < q.length; i += 2) addWall(q[i] / 100, q[i + 1] / 100, q[i + 2] / 100, q[i + 3] / 100, -999);
  W.parked = W.parked.filter(c => !CLEAR.some(q => within(q, c[0], c[1])));
  for (const [x, z, a] of W.parked) parkTrunks.push([-1.15, 1.15].map(d => addTrunk(x + Math.cos(a) * d, z + Math.sin(a) * d, .85)));
  // a low road bridge whose bank could not be raised for the water beside it comes down to the road at that end, instead of standing over it as a step
  for (const d of W.decks) if (d.k === 'road') { const p = d.pts, n = p.length / 3; for (const e of [0, n - 1]) { const g = heightAt(p[e * 3], p[e * 3 + 2]) + .1, gap = p[e * 3 + 1] - g; if (gap < .2 || gap > 1.5) continue; let l = 0; for (let j = 0; j < n; j++) { const i = e ? n - 1 - j : j, q = e ? i + 1 : i - 1; if (j) l += Math.hypot(p[i * 3] - p[q * 3], p[i * 3 + 2] - p[q * 3 + 2]); p[i * 3 + 1] = Math.min(p[i * 3 + 1], g + l * .085); } } }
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
/** Is this spot on any carriageway, or closer than `m` to one? */
export function onRoad(x: number, z: number, m: number) {
  const i0 = Math.floor((x + 3840) / G), j0 = Math.floor((z + 3840) / G);
  for (let j = j0 - 1; j <= j0 + 1; j++) for (let i = i0 - 1; i <= i0 + 1; i++) if (i >= 0 && j >= 0 && i < gn && j < gn) for (const g of segs[j * gn + i] ?? []) {
    const w = W.ways[g.w]; if (w[0] > 4 || w[3] & F.bridge) continue; const dx = g.bx - g.ax, dz = g.bz - g.az, t = clamp(((x - g.ax) * dx + (z - g.az) * dz) / (dx * dx + dz * dz || 1), 0, 1); if (Math.hypot(x - g.ax - dx * t, z - g.az - dz * t) < w[2] / 2 + m) return true; }
  return false;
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
      if (w[4] === -999 ? !fences || y < w[5] - 1.2 : w[4] < y) continue;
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
/** What is underfoot. */
export function surfaceAt(x: number, z: number): Surface {
  let s: Surface = 'grass';
  const n = nearestWay(x, z, 9, w => w[0] <= 4), m = nearestWay(x, z, 4, w => w[0] >= 5 && w[0] <= 8);
  if (n && n.d < n.way[2] / 2 + .2) s = n.way[3] & F.dirt ? 'dirt' : 'asphalt'; else if (m && m.d < m.way[2] / 2 + .3) s = m.way[0] === 5 || m.way[0] === 7 || m.way[3] & F.dirt ? 'dirt' : 'path'; return s === 'grass' && onPaved(x, z) ? 'path' : s;
}
/** A place on the right-hand side of the nearest street, looking along it. */
export function streetSpot(x: number, z: number, toward?: number, r = 900) {
  const n = nearestWay(x, z, 60, w => w[0] <= 4 && !(w[3] & F.bridge)) ?? nearestWay(x, z, r, w => w[0] <= 4 && !(w[3] & F.bridge)); if (!n) return { x, z, h: 0 };
  let s = n.way[3] & F.one ? 1 : toward === undefined ? 1 : Math.cos(toward - Math.atan2(n.uz, n.ux)) < 0 ? -1 : 1; const o = Math.min(2, n.way[2] / 4); return { x: n.x - n.uz * o * s, z: n.z + n.ux * o * s, h: Math.atan2(n.uz * s, n.ux * s) };
}
