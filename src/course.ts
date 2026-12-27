import { clamp, wrap } from './core';
import { F, W, groundAt, insideOf, node } from './world';
import type { Track } from './tracks';

/** A race track worked out from the map: its middle, its driving line, its checkpoints and the boards at its corners. All lists hold one value every STEP metres. */
export const STEP = 3, RUN_IN = 45, RUN_OFF = 170;
export interface Gate { i: number; x: number; y: number; z: number; h: number; w: number }
export interface Course { t: Track; loop: boolean; n: number; len: number; x: number[]; y: number[]; z: number[]; w: number[]; lx: number[]; lz: number[]; bend: number[]; start: number; end: number; gates: Gate[]; boards: { x: number; y: number; z: number; h: number; side: number }[] }

// ── the way over the streets
let links: Map<number, [to: number, way: number, cost: number][]> | null = null; const best = new Map<number, number>();
const far = (a: [number, number], b: [number, number]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** Streets with asphalt only. The road is closed for the race, so a one-way street may be taken against its arrow, but only when there is no better way: a roundabout is still driven the right way round. */
function net() {
  if (links) return links; links = new Map(); const add = (a: number, b: number, w: number, c: number) => { (links!.get(a) ?? links!.set(a, []).get(a)!).push([b, w, c]); };
  W.ways.forEach((w, i) => { if (w[0] > 3 || w[3] & F.dirt) return; const k = [1, 1, 1.05, 1.3][w[0]]; for (const n of w[4]) best.set(n, Math.min(best.get(n) ?? 9, w[0])); for (let j = 0; j + 1 < w[4].length; j++) { const [a, b] = [w[4][j], w[4][j + 1]], d = far(node(a), node(b)) * k; add(a, b, i, d); add(b, a, i, w[3] & F.one ? d * 5 : d); } }); return links;
}
function leg(from: number, to: number): [number, number][] {
  const L = net(), D = new Map([[from, 0]]), prev = new Map<number, [number, number]>(), open = new Set([from]);
  while (open.size) { let n = -1, d = 1e18; for (const o of open) { const q = D.get(o)!; if (q < d) { d = q; n = o; } } open.delete(n); if (n === to) break; for (const [m, w, c] of L.get(n) ?? []) if (d + c < (D.get(m) ?? 1e18)) { D.set(m, d + c); prev.set(m, [n, w]); open.add(m); } }
  const r: [number, number][] = []; for (let n = to; n !== from;) { const p = prev.get(n); if (!p) return []; r.push([n, p[1]]); n = p[0]; } return r.reverse();
}
const ways = new Map<string, { p: [number, number][]; w: number[]; one: boolean[] }>();
/** The corners of the whole way, the width of the road before each, and whether it is one-way there. */
export function wayOf(t: Track) {
  let r = ways.get(t.id); if (r) return r; const L = net(), at = t.via.map(v => { let b = -1, bd = 1e18; for (const n of L.keys()) { const d = far(node(n), v) + best.get(n)! * 30; if (d < bd) { bd = d; b = n; } } return b; }), loop = t.loop; if (loop) at.push(at[0]);
  let q: [number, number][] = [[at[0], -1]]; for (let i = 0; i + 1 < at.length; i++) for (const e of leg(at[i], at[i + 1])) if (q.length > 1 && q[q.length - 2][0] === e[0]) q.pop(); else q.push(e); // a spot a little off the way must not send anybody there and back
  while (loop && q.length > 4 && q[1][0] === q[q.length - 2][0]) q = q.slice(1, -1); const by = q.map(e => W.ways[(e[1] < 0 ? q[1] : e)[1]]); r = { p: q.map(e => node(e[0])), w: by.map(w => w[2]), one: by.map(w => !!(w[3] & F.one)) }; ways.set(t.id, r); return r;
}

// ── the track itself
const made = new Map<string, Course>();
export function courseOf(t: Track): Course {
  const old = made.get(t.id); if (old) return old; const loop = t.loop, { p, w } = wayOf(t); let total = 0; for (let i = 1; i < p.length; i++) total += far(p[i - 1], p[i]); const n = Math.floor(total / STEP), ds = total / n, x: number[] = [], z: number[] = [], hw: number[] = [];
  { let i = 1, s = 0, l = far(p[0], p[1]); for (let k = 0; k < n; k++) { const d = k * ds; while (d > s + l && i + 1 < p.length) { s += l; i++; l = far(p[i - 1], p[i]); } const f = l ? clamp((d - s) / l, 0, 1) : 0; x.push(p[i - 1][0] + (p[i][0] - p[i - 1][0]) * f); z.push(p[i - 1][1] + (p[i][1] - p[i - 1][1]) * f); hw.push(w[i] / 2); } }
  const at = (i: number) => loop ? (i % n + n) % n : clamp(i, 0, n - 1);
  // the driving line: a band pulled tight along the road, held within its edges, then eased so that it bends evenly
  const lx = [...x], lz = [...z], hold = (i: number) => { let bd = 1e9, bx = 0, bz = 0, room = 1; for (let k = -7; k <= 7; k++) { const a = at(i + k), b = at(i + k + 1), dx = x[b] - x[a], dz = z[b] - z[a], q = dx * dx + dz * dz || 1, f = clamp(((lx[i] - x[a]) * dx + (lz[i] - z[a]) * dz) / q, 0, 1), px = x[a] + dx * f, pz = z[a] + dz * f, d = Math.hypot(lx[i] - px, lz[i] - pz); if (d < bd) { bd = d; bx = px; bz = pz; room = Math.max(.6, hw[a] - 1.45); } } if (bd > room) { lx[i] = bx + (lx[i] - bx) * room / bd; lz[i] = bz + (lz[i] - bz) * room / bd; } };
  const ends = loop ? 0 : 1; for (let r = 0; r < 160; r++) for (let j = ends; j < n - ends; j++) { const i = r % 2 ? n - 1 - j : j, a = at(i - 1), b = at(i + 1); lx[i] += ((lx[a] + lx[b]) / 2 - lx[i]) * .9; lz[i] += ((lz[a] + lz[b]) / 2 - lz[i]) * .9; if (r % 2 || r > 150) hold(i); }
  for (let r = 0; r < 60; r++) for (let j = 2 * ends; j < n - 2 * ends; j++) { const i = r % 2 ? n - 1 - j : j; for (const l of [lx, lz]) l[i] += .11 * (-l[at(i - 2)] + 4 * l[at(i - 1)] - 6 * l[i] + 4 * l[at(i + 1)] - l[at(i + 2)]); if (r % 3 === 2) hold(i); }
  const y: number[] = []; for (let i = 0; i < n; i++) y.push(groundAt(lx[i], lz[i], (i ? y[i - 1] : groundAt(x[0], z[0])) + .6));
  // how much the line bends: radians a metre, right is positive
  const dir = (i: number) => Math.atan2(lz[at(i + 1)] - lz[at(i)], lx[at(i + 1)] - lx[at(i)]), bend: number[] = []; for (let i = 0; i < n; i++) bend.push(wrap(dir(i + 2) - dir(i - 2)) / (4 * ds)); if (!loop) bend[0] = bend[1] = bend[n - 1] = bend[n - 2] = 0;
  const by = (v: [number, number]) => { let b = 0, bd = 1e18; for (let i = 0; i < n; i++) { const d = far([x[i], z[i]], v); if (d < bd) { bd = d; b = i; } } return b; }, start = loop ? 0 : Math.max(t.line ? by(t.line[0]) : 0, Math.round(RUN_IN / ds)), end = loop ? n : Math.min(t.line ? by(t.line[1]) : n, n - Math.round((t.line ? 120 : RUN_OFF) / ds)), gate = (i: number): Gate => { const a = at(i), b = at(i - 2), c = at(i + 2); return { i, x: x[a], y: y[a], z: z[a], h: Math.atan2(z[c] - z[b], x[c] - x[b]), w: hw[a] }; };
  // checkpoints: a little after every corner, so that none can be cut, and on the long straights between them
  const spots: number[] = []; for (let i = start + 1; i < end; i++) { const k = Math.abs(bend[i]); if (k < .017) continue; let j = i; while (j < end && Math.abs(bend[at(j)]) > .009) j++; spots.push(j + 4); i = j + 3; }
  const rows = [start]; for (const s of [...spots, end]) { if (s > end || s < end && end - s < 40) continue; if (s !== end && s - rows[rows.length - 1] < 40) continue; const a = rows[rows.length - 1], parts = Math.max(1, Math.round((s - a) * ds / 330)); for (let q = 1; q <= parts; q++) rows.push(Math.round(a + (s - a) * q / parts)); }
  const c: Course = { t, loop, n, len: total, x, y, z, w: hw, lx, lz, bend, start, end, gates: rows.map(gate), boards: [] };
  // boards with arrows on the outside of the sharp corners; they are only seen, nobody hits them
  for (let i = start; i < end; i++) { if (Math.abs(bend[i]) < .024) continue; let j = i, top = i, turn = 0; while (j < end && Math.abs(bend[at(j)]) > .012 && Math.sign(bend[at(j)]) === Math.sign(bend[i])) { turn += Math.abs(bend[at(j)]) * ds; if (Math.abs(bend[at(j)]) > Math.abs(bend[at(top)])) top = j; j++; } if (turn > .5) { const side = Math.sign(bend[i]); for (let k = -2; k <= 2; k++) { const m = at(top + k * 3), h = dir(m), out = -side; for (let o = 2; o < 11; o += .5) { const X = lx[m] - Math.sin(h) * o * out, Z = lz[m] + Math.cos(h) * o * out; let clear = 1e9; for (let q = -14; q <= 14; q++) { const g = at(m + q); clear = Math.min(clear, Math.hypot(X - x[g], Z - z[g]) - hw[g]); } if (clear < 1.1) continue; if (insideOf(X, Z) < 0) c.boards.push({ x: X, y: groundAt(X, Z, y[m] + 1), z: Z, h: dir(at(m - 7)), side }); break; } } } i = j; }
  made.set(t.id, c); return c;
}
export const idx = (c: Course, i: number) => c.loop ? (i % c.n + c.n) % c.n : clamp(i, 0, c.n - 1);
export const heading = (c: Course, i: number): number => { const a = idx(c, Math.round(i)), b = idx(c, Math.round(i) + 1); return a === b ? heading(c, i - 1) : Math.atan2(c.lz[b] - c.lz[a], c.lx[b] - c.lx[a]); };
/** A spot on the driving line, `o` metres to its right. `s` counts steps from the first point and may run over the laps. */
export function spotOn(c: Course, s: number, o = 0) { const i = Math.floor(s), f = s - i, a = idx(c, i), b = idx(c, i + 1), h = heading(c, i), h2 = heading(c, i + 1), H = h + wrap(h2 - h) * f; return { x: c.lx[a] + (c.lx[b] - c.lx[a]) * f - Math.sin(H) * o, z: c.lz[a] + (c.lz[b] - c.lz[a]) * f + Math.cos(H) * o, y: c.y[a] + (c.y[b] - c.y[a]) * f, h: H }; }
/** The nearest point of the track between two steps, as a step number with its fraction. */
export function along(c: Course, x: number, z: number, from: number, to: number) { let b = from, bd = 1e18; for (let i = Math.floor(from); i <= to; i++) { const a = idx(c, i), e = idx(c, i + 1), dx = c.x[e] - c.x[a], dz = c.z[e] - c.z[a], f = clamp(((x - c.x[a]) * dx + (z - c.z[a]) * dz) / (dx * dx + dz * dz || 1), 0, 1), d = (x - c.x[a] - dx * f) ** 2 + (z - c.z[a] - dz * f) ** 2; if (d < bd) { bd = d; b = i + f; } } return { s: b, d: Math.sqrt(bd) }; }
/** How fast a car can be at every point: what the bend allows, and what the brakes still manage before the next one. */
export function paceOf(c: Course, side: number, brake: number, top: number) { const v = c.bend.map(k => Math.min(top, Math.sqrt(side / Math.max(1e-4, Math.abs(k))))), ds = c.len / c.n; for (let r = 0; r < (c.loop ? 2 : 1); r++) for (let i = c.n - 1; i >= 0; i--) { const e = c.loop ? v[(i + 1) % c.n] : v[Math.min(c.n - 1, i + 1)]; v[i] = Math.min(v[i], Math.sqrt(e * e + 2 * brake * ds)); } return v; }
