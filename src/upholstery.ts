import type { Builder, V3 } from './core';
import { L, clamp } from './core';

/** Smooth surfaces for the inside of a car: bent sheets, cushions, tubes. Each is given as a function of two numbers from 0 to 1. */
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const ease = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** `eye` is a point the surface faces, or with `away` the point it surrounds; `loop` tells which of the two directions closes on itself. */
export function sheet(B: Builder, nu: number, nv: number, P: (u: number, v: number) => V3, l: number, c: V3 | ((u: number, v: number) => V3), eye: V3, o: { away?: boolean; loop?: [boolean, boolean]; both?: boolean } = {}) {
  const [lu, lv] = o.loop ?? [false, false], g: V3[][] = Array.from({ length: nu + 1 }, (_, i) => Array.from({ length: nv + 1 }, (_, j) => P(i / nu, j / nv))), at = (i: number, j: number) => g[lu ? (i + nu) % nu : clamp(i, 0, nu)][lv ? (j + nv) % nv : clamp(j, 0, nv)], N: V3[][] = []; let vote = 0;
  for (let i = 0; i <= nu; i++) { N.push([]); for (let j = 0; j <= nv; j++) { const n = cross(sub(at(i + 1, j), at(i - 1, j)), sub(at(i, j + 1), at(i, j - 1))), q = Math.hypot(...n), m: V3 = q > 1e-12 ? [n[0] / q, n[1] / q, n[2] / q] : [0, 0, 0]; N[i].push(m); vote += dot(m, sub(eye, g[i][j])) * Math.min(1, q * 1e4); } }
  const s = (vote < 0 ? -1 : 1) * (o.away ? -1 : 1), put = (k: number) => { const id = g.map((r, i) => r.map((p, j) => { const n = N[i][j], z = n[0] || n[1] || n[2]; return B.vert(p[0], p[1], p[2], z ? n[0] * k : -1, n[1] * k, n[2] * k, j / nv, i / nu, l, typeof c === 'function' ? c(i / nu, j / nv) : c); })); for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = id[i][j], b = id[i + 1][j], d = id[i + 1][j + 1], e = id[i][j + 1]; if (k > 0) B.i.push(a, b, d, a, d, e); else B.i.push(a, d, b, a, e, d); } };
  put(s); if (o.both) put(-s);
}
/** A curve through the points, evenly smooth. */
export function curve(p: [number, number][]) { return (t: number): [number, number] => { const x = clamp(t, 0, 1) * (p.length - 1), i = Math.min(p.length - 2, Math.floor(x)), f = x - i, a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)], q = (k: 0 | 1) => .5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f * f * f); return [q(0), q(1)]; }; }
interface Pad { /** the middle of its beginning */ at: V3; /** along its length, and out of its face */ along: V3; out: V3; len: number; /** half the width at both ends, half the thickness */ w: [number, number]; h: number; /** how far the sides rise over the middle */ side?: number; /** seams across, as shares of the length */ seams?: number[]; c: V3; square?: number; fine?: number }
/** A cushion: rounded all over, with raised sides and seams, lying along the car. */
export function pad(B: Builder, p: Pad) {
  const ln = Math.hypot(...p.along), A = p.along.map(v => v / ln) as V3, n = p.fine ?? 34, rise = p.side ?? 0, sq = p.square ?? .5, f = (s: number, a: number): V3 => {
    const e = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(2 * s - 1), 7)), .36), w = (p.w[0] + (p.w[1] - p.w[0]) * s) * (.72 + .28 * e), c = Math.cos(a), q = Math.sin(a), z = Math.sign(c) * Math.pow(Math.abs(c), sq) * w, k = Math.abs(z) / w; let y = Math.sign(q) * Math.pow(Math.abs(q), sq) * p.h * e;
    if (q > 0) { y += rise * ease(.55, .86, k) * e; for (const m of p.seams ?? []) y -= .009 * Math.exp(-(((s - m) * p.len / .009) ** 2)) * (1 - ease(.5, .62, k)) * e; if (rise) y -= .008 * Math.exp(-(((k - .56) * w / .008) ** 2)) * e; }
    return [p.at[0] + A[0] * p.len * s + p.out[0] * y, p.at[1] + A[1] * p.len * s + p.out[1] * y, p.at[2] + A[2] * p.len * s + z]; };
  const mid: V3 = [p.at[0] + A[0] * p.len / 2, p.at[1] + A[1] * p.len / 2, p.at[2]]; sheet(B, n, 44, (u, v) => f(.5 - .5 * Math.cos(u * Math.PI) * (1 - .12 * Math.sin(u * Math.PI) ** 2), v * Math.PI * 2 + .01), L.cloth, (u, v) => { const q = Math.sin(v * Math.PI * 2), k = q > 0 ? 1 : .55 + .45 * (1 + q); return p.c.map(x => x * k) as V3; }, mid, { away: true, loop: [false, true] });
}
/** A front seat: cushion, back and head rest. `y0` is the floor. */
export function chair(B: Builder, x: number, y0: number, z: number, h: number, c: V3, line?: V3, sport = false) {
  const side = sport ? .055 : .032; pad(B, { at: [x - .2, y0 + .2, z], along: [1, .05, 0], out: [0, 1, 0], len: .53, w: [.24, .25], h: .085, side: side * .8, seams: [.35, .55, .75], c }); pad(B, { at: [x - .17, y0 + .2, z], along: [-.33, .94, 0], out: [.94, .33, 0], len: h - .16, w: [.25, sport ? .19 : .21], h: .06, side, seams: [.3, .46, .62, .78], c });
  const tx = x - .17 - .33 * (h - .16), ty = y0 + .2 + .94 * (h - .16); if (!sport) for (const k of [-1, 1]) B.bar([tx + .01, ty - .05, z + k * .055], [tx - .012, ty + .06, z + k * .055], .0055, L.chrome, [.6, .6, .62], 8); pad(B, { at: [tx - .008, ty + (sport ? -.02 : .025), z], along: [-.1, 1, 0], out: [1, .1, 0], len: .185, w: [.125, .105], h: .042, seams: [.5], c, fine: 20 });
  if (line) for (const k of [-1, 1]) stitch(B, [x - .14, y0 + .287, z + k * .138], [x + .24, y0 + .307, z + k * .142], line);
}
/** A row of stitches. */
export function stitch(B: Builder, a: V3, b: V3, c: V3) { const n = Math.max(1, Math.round(Math.hypot(...sub(b, a)) / .0155)), at = (t: number) => a.map((v, i) => v + (b[i] - v) * t) as V3; for (let i = 0; i < n; i++) B.bar(at((i + .16) / n), at((i + .78) / n), .0014, L.plain, c, 4); }
/** A rounded post from one point to another: half its depth along the car, half its thickness across it. */
export function post(B: Builder, a: V3, b: V3, deep: number, thick: number, l: number, c: V3, deep1 = deep) { const n = 12; sheet(B, n, 18, (u, v) => { const t = v * Math.PI * 2, C = Math.cos(t), S = Math.sin(t), d = deep + (deep1 - deep) * u; return [a[0] + (b[0] - a[0]) * u + Math.sign(C) * Math.pow(Math.abs(C), .7) * d, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u + Math.sign(S) * Math.pow(Math.abs(S), .7) * thick]; }, l, c, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], { away: true, loop: [false, true] }); }
/** The rim of a steering wheel: round, or flat below; thicker where the thumbs rest. */
export function ring(B: Builder, r: number, th: number, flat: number | null, ridges: boolean, l: number, c: (a: number) => V3) {
  const mid = (a: number): [number, number] => { const y = Math.sin(a) * r, z = Math.cos(a) * r; if (flat === null || y > flat + .04) return [y, z]; const k = .02, d = y - flat; return [flat + k * Math.log(1 + Math.exp(d / k)) , z]; };
  sheet(B, 96, 14, (u, v) => { const a = u * Math.PI * 2, [y, z] = mid(a), q = Math.hypot(y, z) || 1, t = v * Math.PI * 2, up = Math.atan2(Math.sin(a), Math.abs(Math.cos(a))), w = th * (1 + (ridges ? .05 * Math.cos(a * 44) : .24 * Math.exp(-(((up - .42) / .16) ** 2)))), e = Math.cos(t) * w * .94; return [-Math.sin(t) * w * 1.08, y + y / q * e, z + z / q * e]; }, l, u => c(u * Math.PI * 2), [0, 0, 0], { away: true, loop: [true, true] });
}
/** What the driver sees of their own body on looking down: the shoulders and the front of the jacket with its zip. `at` is between the shoulder joints. */
export function chest(B: Builder, at: V3, c: V3) {
  const f = (u: number, v: number): V3 => { const a = v * Math.PI * 2, t = u, up = Math.sqrt(Math.max(0, 1 - (1 - Math.min(1, t / .3)) ** 2)), y = .055 - .055 * (1 - Math.cos(Math.min(1, t / .3) * Math.PI / 2)) - .5 * Math.max(0, t - .12), C = Math.cos(a), S = Math.sin(a), fold = 1 + .012 * Math.sin(t * 40 + 3 * C) * ease(.45, .8, t); const z = Math.sign(S) * Math.pow(Math.abs(S), .8) * (.262 - .085 * ease(.2, .7, t)) * up * fold; return [at[0] + .06 * t + Math.sign(C) * Math.pow(Math.abs(C), .85) * (.1 + .045 * ease(.2, .8, t)) * up * fold * (1 - .3 * ease(.12, .25, Math.abs(z)) * (1 - ease(.2, .5, t))), at[1] + y + .012 - .062 * ease(.05, .26, Math.abs(z)) * (1 - ease(.2, .6, t)), at[2] + z]; };
  sheet(B, 34, 40, f, L.cloth, c, [at[0] + .02, at[1] - .2, at[2]], { away: true, loop: [false, true] }); for (let i = 8; i < 33; i++) { const p = f(i / 34, 0), q = f((i + 1) / 34, 0); B.bar([p[0] + .001, p[1], p[2]], [q[0] + .001, q[1], q[2]], .0035, L.metal, [.3, .3, .32], 6); }
}
