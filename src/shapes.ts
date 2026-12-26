import * as THREE from 'three';
import { Builder, L, V3, hex } from './core';
import { roof } from './buildings';
import { addTrunk, heightAt, onRoad, steps } from './world';
import { lampHeads } from './sky';

/** What the landmarks are built from: a frame of their own, walls with real openings, roofs of any outline. */
export interface Hole { k: string; x: number; y: number; z: number; yaw: number; w: number; h: number; c: V3 }
export type P2 = [number, number];
/** The smallest rectangle around a footprint: centre, half length, half width, and the angle of its length. */
export function boxOf(p: P2[]): [number, number, number, number, number] {
  let best: any = null; const n = p.length;
  for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n], g = Math.atan2(b[1] - a[1], b[0] - a[0]), c = Math.cos(g), s = Math.sin(g); let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (const q of p) { const u = q[0] * c + q[1] * s, v = -q[0] * s + q[1] * c; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); } const A = (u1 - u0) * (v1 - v0); if (!best || A < best[0]) best = [A, u0, u1, v0, v1, g]; }
  let [, u0, u1, v0, v1, g] = best; const c = Math.cos(g), s = Math.sin(g), u = (u0 + u1) / 2, v = (v0 + v1) / 2; let hl = (u1 - u0) / 2, hw = (v1 - v0) / 2; if (hw > hl) { [hl, hw] = [hw, hl]; g += Math.PI / 2; } return [u * c - v * s, u * s + v * c, hl, hw, g];
}
/** Builds in a frame of its own: u along the length, v across, h up, all in metres. */
export function frame(B: Builder, cx: number, cz: number, a: number, y: number) {
  const ux = Math.cos(a), uz = Math.sin(a), P = (u: number, v: number): P2 => [cx + ux * u - uz * v, cz + uz * u + ux * v];
  return { P, a, y, yaw: -a, at: (u: number, h: number, v: number): V3 => { const p = P(u, v); return [p[0], y + h, p[1]]; },
    /** The frame of one face: u to the right as seen from outside, v outwards. `t` 0 faces +v, π faces −v, −π/2 faces +u, π/2 faces −u. */
    face: (u: number, v: number, t: number) => { const p = P(u, v); return frame(B, p[0], p[1], a + t, y); },
    box: (u: number, h: number, v: number, sx: number, sy: number, sz: number, l: number, c: V3, bottom = false) => { const p = P(u, v); B.box(p[0], y + h, p[1], sx, sy, sz, l, c, -a, bottom); },
    lathe: (u: number, h: number, v: number, prof: number[][], n: number, l: number, c: V3) => { const p = P(u, v); B.lathe(p[0], y + h, p[1], prof, n, l, c, a + (n === 4 ? Math.PI / 4 : n === 8 ? Math.PI / 8 : 0)); },
    bar: (p: V3, q: V3, r: number, l: number, c: V3, n = 6) => { const g = (o: V3): V3 => { const e = P(o[0], o[2]); return [e[0], y + o[1], e[1]]; }; B.bar(g(p), g(q), r, l, c, n); },
    roof: (u: number, v: number, hl: number, hw: number, h: number, pitch: number, over: number, l: number, c: V3, gl: number, gc: V3, hip = 0, across = false) => { const p = P(u, v); roof(B, [p[0], p[1], hl, hw, across ? a + Math.PI / 2 : a], y + h, pitch, over, l, c, gl, gc, hip); },
    hole: (o: Hole[], k: string, u: number, h: number, v: number, turn: number, w: number, hh: number, c: V3) => { const p = P(u, v); o.push({ k, x: p[0], y: y + h, z: p[1], yaw: Math.PI / 2 - (a + turn), w, h: hh, c }); } };
}
export type Fr = ReturnType<typeof frame>;
export const GOLD = hex(0xd9a441), WHITE = hex(0xf4f3ee), S2 = Math.SQRT2;
export const rect = (f: Fr, u: number, v: number, a: number, b: number): P2[] => [f.P(u - a, v - b), f.P(u + a, v - b), f.P(u + a, v + b), f.P(u - a, v + b)];

const cross3 = (a: V3, b: V3, c: V3): V3 => { const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], p = c[0] - a[0], q = c[1] - a[1], r = c[2] - a[2]; return [y * r - z * q, z * p - x * r, x * q - y * p]; };
/** A flat outline of any number of corners (convex), turned to look along `n`. */
export function facet(B: Builder, pts: V3[], n: V3, l: number, c: V3, uv?: P2[]) {
  uv ??= pts.map(() => [0, 3] as P2);
  for (let i = 1; i + 1 < pts.length; i++) { const k = cross3(pts[0], pts[i], pts[i + 1]); if (Math.hypot(...k) < 1e-7) continue; const w = k[0] * n[0] + k[1] * n[1] + k[2] * n[2] >= 0 ? [0, i, i + 1] : [0, i + 1, i]; B.tri(pts[w[0]], pts[w[1]], pts[w[2]], l, c, w.flatMap(j => uv![j])); }
}
const area = (r: P2[]) => r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0);
const V = (r: P2[]) => r.map(p => new THREE.Vector2(...p));
/** A wall in a face frame with openings cut through it, `deep` metres to whatever stands behind. Outlines are (u, h). */
export function pierced(B: Builder, f: Fr, v: number, out: P2[], cuts: P2[][], deep: number, l: number, c: V3, inner: V3 = c, v0 = 0) {
  const o = area(out) < 0 ? [...out].reverse() : out, hs = cuts.map(h => area(h) > 0 ? [...h].reverse() : h), all = [...o, ...hs.flat()];
  for (const [a, b, d] of THREE.ShapeUtils.triangulateShape(V(o), hs.map(V))) facet(B, [a, b, d].map(i => f.at(all[i][0], all[i][1], v)), dirOf(f, 0, 1), l, c, [a, b, d].map(i => [all[i][0] + 40, all[i][1] + v0] as P2));
  for (const h of hs) h.forEach((p, i) => { const q = h[(i + 1) % h.length], n = [q[1] - p[1], -(q[0] - p[0])]; facet(B, [f.at(p[0], p[1], v), f.at(q[0], q[1], v), f.at(q[0], q[1], v - deep), f.at(p[0], p[1], v - deep)], dirOf(f, n[0], 0, n[1]), L.plain, inner); });
}
/** A direction of the frame as the world has it. */
export const dirOf = (f: Fr, u: number, v: number, h = 0): V3 => { const c = Math.cos(f.a), s = Math.sin(f.a); return [c * u - s * v, h, s * u + c * v]; };
/** A flat sheet of one outline, e.g. the glass behind an opening. */
export function pane2(B: Builder, f: Fr, v: number, out: P2[], l: number, c: V3) { const o = area(out) < 0 ? [...out].reverse() : out; for (const t of THREE.ShapeUtils.triangulateShape(V(o), [])) facet(B, t.map(i => f.at(o[i][0], o[i][1], v)), dirOf(f, 0, 1), l, c, t.map(i => [o[i][0], o[i][1] + 3] as P2)); }
export const box2 = (u: number, h: number, w: number, hh: number): P2[] => [[u - w / 2, h], [u + w / 2, h], [u + w / 2, h + hh], [u - w / 2, h + hh]];
/** A round-headed opening: middle, foot, width, height to the top of the arch. */
export const arch2 = (u: number, h: number, w: number, hh: number, n = 14): P2[] => { const r = w / 2, q: P2[] = [[u - r, h], [u + r, h]]; for (let i = 0; i <= n; i++) { const t = i / n * Math.PI; q.push([u + Math.cos(t) * r, h + hh - r + Math.sin(t) * r]); } return q; };

const WOOD = hex(0xcd9a66);
export type Along = 'up' | '/' | '\\' | 'flat';
/** How far a point lies across slats that run the given way, then along them. */
const across = (p: P2, w: Along): P2 => { const c = .7627, s = .6468; return w === 'up' ? [p[0], p[1]] : w === 'flat' ? [p[1], p[0]] : w === '/' ? [-p[0] * s + p[1] * c, p[0] * c + p[1] * s] : [p[0] * s + p[1] * c, -p[0] * c + p[1] * s]; };

/** One outline of slats or of anything else, standing at `v` in a face; it looks along ±v. */
export function sheet(B: Builder, g: Fr, v: number, out: P2[], way: Along, l: number = L.slats, c: V3 = WOOD, back = false) {
  const V = out.map(p => new THREE.Vector2(...p)); if (THREE.ShapeUtils.area(V) < 0) { V.reverse(); out = [...out].reverse(); }
  for (const t of THREE.ShapeUtils.triangulateShape(V, [])) facet(B, t.map(i => g.at(out[i][0], out[i][1], v)), dirOf(g, 0, back ? -1 : 1), l, c, t.map(i => { const q = across(out[i], way); return [q[0] + 40, q[1] + 40] as P2; }));
}
/** A squared beam from p to q in a face, `w` wide, from v0 to v1. */
export function beam(B: Builder, g: Fr, p: P2, q: P2, w: number, v0: number, v1: number, l: number, c: V3, top = l, topc = c) {
  const n = Math.hypot(q[0] - p[0], q[1] - p[1]), d = [(q[0] - p[0]) / n, (q[1] - p[1]) / n], m = [-d[1] * w / 2, d[0] * w / 2], a: P2[] = [[p[0] + m[0], p[1] + m[1]], [q[0] + m[0], q[1] + m[1]], [q[0] - m[0], q[1] - m[1]], [p[0] - m[0], p[1] - m[1]]];
  for (const v of [v0, v1]) facet(B, a.map(e => g.at(e[0], e[1], v)), dirOf(g, 0, v === v1 ? 1 : -1), l, c, [[0, 4], [n, 4], [n, 4 + w], [0, 4 + w]]);
  const side = (e: P2, f: P2, x: number, y: number) => facet(B, [g.at(e[0], e[1], v0), g.at(f[0], f[1], v0), g.at(f[0], f[1], v1), g.at(e[0], e[1], v1)], dirOf(g, x, 0, y), y > .3 ? top : l, y > .3 ? topc : c, [[0, 4], [0, 4 + Math.hypot(f[0] - e[0], f[1] - e[1])], [v1 - v0, 4 + Math.hypot(f[0] - e[0], f[1] - e[1])], [v1 - v0, 4]]);
  side(a[0], a[1], m[0], m[1]); side(a[2], a[3], -m[0], -m[1]); side(a[1], a[2], d[0], d[1]); side(a[3], a[0], -d[0], -d[1]);
}
/** A plane that keeps one line of the section and runs along v: roofs and soffits. */
export function run(B: Builder, g: Fr, p: P2, q: P2, v0: number, v1: number, n: P2, l: number, c: V3, flat = false) {
  const d = Math.hypot(q[0] - p[0], q[1] - p[1]); facet(B, [g.at(p[0], p[1], v0), g.at(p[0], p[1], v1), g.at(q[0], q[1], v1), g.at(q[0], q[1], v0)], dirOf(g, n[0], 0, n[1]), l, c, flat ? [[4, v0 + 40], [4, v1 + 40], [4 + d, v1 + 40], [4 + d, v0 + 40]] : [[v0 + 40, 4], [v1 + 40, 4], [v1 + 40, 4 + d], [v0 + 40, 4 + d]]);
}

/** The frame of wall `i` of an outline: its middle, u to the right as seen from outside, v outwards; and its length. */
export function sideOf(B: Builder, p: P2[], i: number, y: number): { g: Fr; len: number } { const a = p[i], q = p[(i + 1) % p.length]; return { g: frame(B, (a[0] + q[0]) / 2, (a[1] + q[1]) / 2, Math.atan2(a[1] - q[1], a[0] - q[0]), y), len: Math.hypot(a[0] - q[0], a[1] - q[1]) }; }
/** A window or another opening in a face: middle, foot, width, height. */
export type Win = [u: number, h: number, w: number, hh: number];
type Field = [u0: number, u1: number, h0: number, h1: number];
/** A blind sheet behind the openings of a wall, so that the sun does not shine through the house. */
const dark = (B: Builder, g: Fr, v: number, [u0, u1, h0, h1]: Field) => facet(B, [g.at(u0 + .1, h0, v), g.at(u1 - .1, h0, v), g.at(u1 - .1, h1, v), g.at(u0 + .1, h1, v)], dirOf(g, 0, 1), L.plain, [.06, .06, .07]);
/** A plain wall with windows sunk into it. */
export function wall(B: Builder, g: Fr, o: Hole[] | null, v: number, [u0, u1, h0, h1]: Field, l: number, c: V3, wins: Win[] = [], deep = .16, fr: V3 = WHITE) {
  pierced(B, g, v, [[u0, h0], [u1, h0], [u1, h1], [u0, h1]], wins.map(w => box2(...w)), deep, l, c, WHITE); if (wins.length) dark(B, g, v - deep - .06, [u0, u1, h0, h1]); if (o) for (const w of wins) g.hole(o, 'window', w[0], w[1], v - deep + .02, Math.PI / 2, w[2], w[3], fr);
}
/** A wall of coloured fields: between the lines `lu` and `lh` every cell takes the colour of its middle; windows are sunk into it. */
export function quilt(B: Builder, g: Fr, o: Hole[] | null, v: number, [u0, u1, h0, h1]: Field, wins: Win[], lu: number[], lh: number[], paint: (u: number, h: number) => [number, V3], deep = .16, fr: V3 = WHITE) {
  const cut = (a: number, b: number, q: number[]) => [...new Set([a, b, ...q].map(x => Math.round(x * 1e3) / 1e3))].filter(x => x >= a - 1e-3 && x <= b + 1e-3).sort((x, y) => x - y);
  const us = cut(u0, u1, [...lu, ...wins.flatMap(w => [w[0] - w[2] / 2, w[0] + w[2] / 2])]), hs = cut(h0, h1, [...lh, ...wins.flatMap(w => [w[1], w[1] + w[3]])]);
  for (let j = 0; j + 1 < hs.length; j++) { const h = (hs[j] + hs[j + 1]) / 2; let s = -1, was: [number, V3] | null = null;
    for (let i = 0; i < us.length; i++) { const u = i + 1 < us.length ? (us[i] + us[i + 1]) / 2 : NaN, now = i + 1 < us.length && !wins.some(w => Math.abs(u - w[0]) < w[2] / 2 && h > w[1] && h < w[1] + w[3]) ? paint(u, h) : null;
      if (was && now && was[0] === now[0] && was[1] === now[1]) continue; if (was) { const a = us[s], b = us[i]; B.quad(g.at(a, hs[j], v), g.at(b, hs[j], v), g.at(b, hs[j + 1], v), g.at(a, hs[j + 1], v), was[0], was[1], [a + 60, hs[j], b + 60, hs[j], b + 60, hs[j + 1], a + 60, hs[j + 1]]); } was = now; s = i; } }
  if (wins.length) dark(B, g, v - deep - .06, [u0, u1, h0, h1]);
  for (const w of wins) { if (deep) box2(...w).forEach((p, i, q) => { const e = q[(i + 1) % 4], n = [-(e[1] - p[1]), e[0] - p[0]]; facet(B, [g.at(p[0], p[1], v), g.at(e[0], e[1], v), g.at(e[0], e[1], v - deep), g.at(p[0], p[1], v - deep)], dirOf(g, n[0], 0, n[1]), L.plain, WHITE); }); if (o) g.hole(o, 'window', w[0], w[1], v - deep + .02, Math.PI / 2, w[2], w[3], fr); }
}
/** Big panes in one frame of bars: warm behind at night. */
export function glazing(B: Builder, g: Fr, v: number, [u0, u1, h0, h1]: Field, nu: number, nh: number, bar: V3, t = .07, glass: V3 = [.12, .155, .2], l: number = L.hall) {
  pane2(B, g, v, [[u0, h0], [u1, h0], [u1, h1], [u0, h1]], l, glass); for (let i = 0; i <= nu; i++) g.box(u0 + (u1 - u0) * i / nu, h0, v + .03, t, h1 - h0, .08, L.paint, bar); for (let i = 0; i <= nh; i++) g.box((u0 + u1) / 2, h0 + (h1 - h0) * i / nh - t / 2, v + .03, u1 - u0, t, .08, L.paint, bar, true);
}
/** Steps down from a door in a face, for the eye and for the feet; `d` is how deep the landing is. */
export function stairs(g: Fr, u: number, v: number, w: number, d: number, l: number, c: V3) {
  const q = g.P(u, v + d + .3), n = Math.max(0, Math.min(14, Math.round((g.y - heightAt(...q)) / .16))), out = dirOf(g, 0, 1), s = g.P(u, v); g.box(u, -n * .16 - .6, v + d / 2, w, n * .16 + .6, d, l, c); for (let i = 1; i <= n; i++) g.box(u, -n * .16 - .6, v + d + i * .15, w, (n - i) * .16 + .6, .3, l, c);
  for (let k = 0; k <= d; k += 1.2) steps.push({ x: s[0] + out[0] * k, z: s[1] + out[2] * k, ux: out[0], uz: out[2], w: w / 2, y: g.y }); return n;
}
/** A lamp post with a white globe. */
export function globe(B: Builder, x: number, z: number, H = 3.4) { if (onRoad(x, z, .5)) return; const y = heightAt(x, z); B.lathe(x, y - .2, z, [[.1, 0], [.1, .5], [.05, .6], [.04, H]], 9, L.metal, [.62, .64, .66]); B.lathe(x, y + H - .22, z, [[.001, 0], [.15, .06], [.21, .21], [.15, .37], [.001, .42]], 12, L.night, [1, .96, .9]); lampHeads.push(x, y + H, z); addTrunk(x, z, .12); }
/** A bench of planks on two feet, looking along +v of the frame it is given. */
export function bench(B: Builder, x: number, z: number, a: number, wood: V3, iron: V3) { const y = heightAt(x, z), f = frame(B, x, z, a, y); for (const v of [-.16, -.02, .12, .26]) f.box(0, .44, v, 1.8, .04, .11, L.planks, wood, true); for (const h of [.58, .72, .86]) f.box(0, h, -.27 - (h - .58) * .25, 1.8, .1, .035, L.planks, wood, true); for (const u of [-.72, .72]) { f.bar([u, 0, .32], [u, .44, .28], .028, L.metal, iron, 6); f.bar([u, 0, -.3], [u, .5, -.2], .028, L.metal, iron, 6); f.bar([u, .5, -.2], [u, .98, -.38], .025, L.metal, iron, 6); f.bar([u, .66, -.28], [u, .66, .3], .022, L.metal, iron, 6); f.bar([u, .66, .3], [u, .44, .28], .022, L.metal, iron, 6); const p = f.P(u * .7, 0); addTrunk(p[0], p[1], .35); } }
/** A thuja clipped by nobody: a dark cone. */
export function thuja(B: Builder, x: number, z: number, H: number, k = .2) { const y = heightAt(x, z), n = 7; for (let i = 0; i < n; i++) { const r = H * k * (1 - i / n) ** .8; B.lathe(x, y + H * i / n * .92, z, [[r * .8, 0], [r, H / n * .5], [r * .55, H / n * 1.25]], 9, L.bark2, i % 2 ? hex(0x2f5230) : hex(0x386038), i * .7, false); } addTrunk(x, z, .3); }

/** Rows of the same window over some floors. */
export const rows = (us: number[], floors: number, F: number, sill: number, w: number, hh: number): Win[] => us.flatMap(u => Array.from({ length: floors }, (_, k) => [u, sill + k * F, w, hh] as Win));
/** Places along a wall, `step` apart, in its middle. */
export const spread = (len: number, step: number, edge = 1.2) => { const n = Math.max(1, Math.floor((len - edge * 2) / step)); return Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * step); };
/** All walls of an outline with sunken windows: what stands in wall `i` and how it is painted is asked of the caller. */
export function shell(B: Builder, p: P2[], y: number, lb: number, o: Hole[], s: { H: number; base: number; foot: [number, V3]; wins: (i: number, len: number, g: Fr) => Win[]; lines?: (i: number, w: Win[], len: number) => [number[], number[]]; paint: (u: number, h: number, i: number, len: number) => [number, V3]; eave?: V3; frame?: V3; sill?: V3 }) {
  p.forEach((_, i) => { const { g, len } = sideOf(B, p, i, y), e = len / 2, w = len > 2.6 ? s.wins(i, len, g) : [], [lu, lh] = s.lines?.(i, w, len) ?? [[], []]; quilt(B, g, o, 0, [-e, e, s.base, s.H], w, lu, lh, (u, h) => s.paint(u, h, i, len), .16, s.frame);
    wall(B, g, null, .06, [-e - .06, e + .06, lb, s.base], s.foot[0], s.foot[1]); g.box(0, s.base - .04, .06, len + .12, .08, .14, L.plaster, s.foot[1], true); if (s.eave) g.box(0, s.H - .3, .14, len + .28, .3, .3, L.plaster, s.eave, true); if (s.sill) for (const q of w) g.box(q[0], q[1] - .1, .05, q[2] + .2, .1, .18, L.plaster, s.sill, true); });
}
/** A flag on a pole. */
export function flag(B: Builder, x: number, z: number, H: number, c: V3[], a = 0) { const y = heightAt(x, z), f = frame(B, x, z, a, y); f.lathe(0, -.2, 0, [[.07, 0], [.045, H], [.001, H + .1]], 8, L.metal, [.82, .82, .82]); c.forEach((q, i) => f.box(.72, H - .15 - .9 * (i + 1) / c.length, 0, 1.36, .9 / c.length, .03, L.cloth, q)); addTrunk(x, z, .1); }
/** A handrail of steel from one place of a face to another. */
export function handrail(g: Fr, p: V3, q: V3, c: V3 = [.72, .73, .75], n = 4) { for (const h of [.5, .95]) g.bar([p[0], p[1] + h, p[2]], [q[0], q[1] + h, q[2]], .026, L.chrome, c); for (let k = 0; k <= n; k++) { const t = k / n, m = p.map((e, i) => e + (q[i] - e) * t); g.bar([m[0], m[1] - .3, m[2]], [m[0], m[1] + .95, m[2]], .022, L.chrome, c); } }
