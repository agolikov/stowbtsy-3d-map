import * as THREE from 'three';
import { Builder, FRESH, L, TINT, V3, built, calm, clamp, ctx, hex, material, rng } from './core';
import { Bld, W, bcen, heightAt, inTheWay, insideOf, node } from './world';
import { CellOut, READY, READY_GLSL, addKind, cellOf, onCell } from './cells';
import { landmark } from './landmarks';
import { FACTS, Looks } from './facts';

const pick = <T,>(a: readonly T[], r: number) => a[Math.min(a.length - 1, r * a.length | 0)];
/** A window, door or gate in a wall: middle of its foot, the wall's outward turn, size, kind and colour. */
interface Hole { k: string; x: number; y: number; z: number; yaw: number; w: number; h: number; c: V3 }
const holes: Hole[][] = [];

const HOUSE: { l: number; c: number }[] = [{ l: L.white, c: 0xf1eee6 }, { l: L.white, c: 0xe9e4d8 }, { l: L.brick, c: 0xc98a68 }, { l: L.plaster, c: 0xe8d9ae }, { l: L.plaster, c: 0xd9e0cd }, { l: L.plaster, c: 0xf0ece2 }, { l: L.plaster, c: 0xe6c9a4 }, { l: L.plaster, c: 0xbfd2dd },
  { l: L.siding, c: 0xd8b25a }, { l: L.siding, c: 0x7fa58a }, { l: L.siding, c: 0x8fb0c4 }, { l: L.siding, c: 0xa8603c }, { l: L.siding, c: 0x9a7a55 }, { l: L.siding, c: 0xc9c2ae }, { l: L.siding, c: 0x6d8a5c }, { l: L.siding, c: 0xe2c987 }];
const ROOF: { l: number; c: number }[] = [{ l: L.wave, c: 0xb9b9b4 }, { l: L.wave, c: 0xa9aaa6 }, { l: L.wave, c: 0xc4c3bb }, { l: L.wave, c: 0xa8a29a }, { l: L.tile, c: 0x7b3a2c }, { l: L.tile, c: 0x5e2f26 }, { l: L.tile, c: 0x3f5a44 }, { l: L.sheet, c: 0x6d3a30 }, { l: L.sheet, c: 0x4a4e52 }, { l: L.sheet, c: 0x8a4a38 }, { l: L.sheet, c: 0x47624f }];

/** Outline moved outwards by d with mitred corners. */
export function outset(p: [number, number][], d: number): [number, number][] {
  const n = p.length; return p.map((q, i) => { const a = p[(i + n - 1) % n], b = p[(i + 1) % n]; const l1 = Math.hypot(q[0] - a[0], q[1] - a[1]) || 1, l2 = Math.hypot(b[0] - q[0], b[1] - q[1]) || 1; const n1 = [(q[1] - a[1]) / l1, -(q[0] - a[0]) / l1], n2 = [(b[1] - q[1]) / l2, -(b[0] - q[0]) / l2]; const k = Math.max(.35, 1 + n1[0] * n2[0] + n1[1] * n2[1]); return [q[0] + (n1[0] + n2[0]) / k * d, q[1] + (n1[1] + n2[1]) / k * d]; });
}
export function outline(b: Bld): [number, number][] {       // counter-clockwise in (x, z) maths, so that walls face out
  const p: [number, number][] = []; for (let i = 0; i < b.p.length; i += 2) p.push([b.p[i] / 100, b.p[i + 1] / 100]); return p;
}
export function band(B: Builder, p: [number, number][], y0: number, y1: number, l: number, c: V3, v0 = 0) {
  for (let i = 0, n = p.length; i < n; i++) { const a = p[i], b = p[(i + 1) % n], w = Math.hypot(b[0] - a[0], b[1] - a[1]); B.quad([b[0], y0, b[1]], [a[0], y0, a[1]], [a[0], y1, a[1]], [b[0], y1, b[1]], l, c, [0, v0, w, v0, w, v0 + y1 - y0, 0, v0 + y1 - y0]); }
}
export function cap(B: Builder, p: [number, number][], y: number, l: number, c: V3, yard: [number, number][] = []) {
  const V = (r: [number, number][]) => r.map(q => new THREE.Vector2(...q)), t = THREE.ShapeUtils.triangulateShape(V(p), yard.length ? [V(yard)] : []); p = [...p, ...yard]; for (const [a, b, d] of t) { const P = (k: number): V3 => [p[k][0], y, p[k][1]]; const cr = (p[b][0] - p[a][0]) * (p[d][1] - p[a][1]) - (p[b][1] - p[a][1]) * (p[d][0] - p[a][0]); const o = cr > 0 ? [a, d, b] : [a, b, d]; B.tri(P(o[0]), P(o[1]), P(o[2]), l, c, o.flatMap(k => p[k])); }
}
/** A roof with slopes to all sides over any outline: as steep as `t`, with a flat top where the slopes do not meet. */
export function hipped(B: Builder, p: [number, number][], y: number, t: number, l: number, c: V3, over = .5, most = 9, trim: V3 = [.9, .9, .88]) {
  const n = p.length, turn = (i: number) => { const a = p[(i + n - 1) % n], q = p[i % n], b = p[(i + 1) % n]; return (q[0] - a[0]) * (b[1] - q[1]) - (q[1] - a[1]) * (b[0] - q[0]) > 0; }; let d = most; for (let i = 0; i < n; i++) if (turn(i) && turn(i + 1)) d = Math.min(d, Math.hypot(p[(i + 1) % n][0] - p[i][0], p[(i + 1) % n][1] - p[i][1]) / 2 - .12); d = Math.max(.4, d);
  const e = outset(p, over), q = outset(p, -d), y0 = y - over * t + .1, y1 = y + d * t + .1, sl = Math.hypot(d + over, y1 - y0); for (let i = 0; i < n; i++) { const j = (i + 1) % n, w = Math.hypot(e[j][0] - e[i][0], e[j][1] - e[i][1]), k = (w - Math.hypot(q[j][0] - q[i][0], q[j][1] - q[i][1])) / 2; B.quad([e[j][0], y0, e[j][1]], [e[i][0], y0, e[i][1]], [q[i][0], y1, q[i][1]], [q[j][0], y1, q[j][1]], l, c, [0, 0, w, 0, w - k, sl, k, sl]); B.quad([e[i][0], y0 - .16, e[i][1]], [e[j][0], y0 - .16, e[j][1]], [p[j][0], y - .05, p[j][1]], [p[i][0], y - .05, p[i][1]], L.plain, [.5, .47, .42]); }
  band(B, e, y0 - .16, y0, L.plain, trim); cap(B, q, y1, l, c); return d * t;
}
/** A pitched roof over a rectangle; `hip` 0 for gables to 1 for a full hip, below 0 for a broken slope: steep at the foot and flat at the ridge. */
export function roof(B: Builder, r: number[], y: number, pitch: number, over: number, l: number, c: V3, gl: number, gc: V3, hip = 0, trim: V3 = [.9, .9, .88]) {
  const [cx, cz, hl, hw, a] = r, ux = Math.cos(a), uz = Math.sin(a), t = Math.tan(pitch), H = hw * t, P = (u: number, v: number, h: number): V3 => [cx + ux * u - uz * v, y + h, cz + uz * u + ux * v];
  const drop = over * t, W2 = hw + over, sl = W2 / Math.cos(pitch), U = hl + over, inset = hip * Math.min(hl, hw), up = .1;
  if (hip < 0) {
    const v1 = hw * .6, h1 = H * .7, k = h1 / (hw - v1), eave = -over * k * .5, W3 = hw + over * .5, lo = .16, low = Math.hypot(W3 - v1, h1 - eave), high = Math.hypot(v1, H - h1);
    for (const s of [1, -1]) {
      const at = (e: number, v: number, h: number) => P(e * U * s, v * s, h + up), line: [number, number][] = [[W3, eave], [v1, h1], [0, H]];
      B.quad(at(-1, W3, eave), at(1, W3, eave), at(1, v1, h1), at(-1, v1, h1), l, c, [0, 0, 2 * U, 0, 2 * U, low, 0, low]); B.quad(at(-1, v1, h1), at(1, v1, h1), at(1, 0, H), at(-1, 0, H), l, c, [0, low, 2 * U, low, 2 * U, low + high, 0, low + high]);
      B.quad(at(-1, W3, eave - lo), at(1, W3, eave - lo), at(1, W3, eave), at(-1, W3, eave), L.plain, trim);
      for (const [a, b] of [[line[0], line[1]], [line[1], line[2]]]) { B.quad(at(1, a[0], a[1] - lo), at(-1, a[0], a[1] - lo), at(-1, b[0], b[1] - lo), at(1, b[0], b[1] - lo), L.planks, [.62, .58, .5]); B.quad(at(1, a[0], a[1] - lo), at(1, b[0], b[1] - lo), at(1, b[0], b[1]), at(1, a[0], a[1]), L.plain, trim); B.quad(at(-1, b[0], b[1] - lo), at(-1, a[0], a[1] - lo), at(-1, a[0], a[1]), at(-1, b[0], b[1]), L.plain, trim); }
      B.quad(P(hl * s, hw * s, 0), P(hl * s, -hw * s, 0), P(hl * s, -v1 * s, h1), P(hl * s, v1 * s, h1), gl, gc, [0, 3, 2 * hw, 3, hw + v1, 3 + h1, hw - v1, 3 + h1]); B.tri(P(hl * s, v1 * s, h1), P(hl * s, -v1 * s, h1), P(hl * s, 0, H), gl, gc, [hw - v1, 3 + h1, hw + v1, 3 + h1, hw, 3 + H]);
    }
  } else if (hip < .05) {
    for (const s of [1, -1]) {
      const A = P(-U * s, W2 * s, -drop + up), C = P(U * s, W2 * s, -drop + up), D = P(U * s, 0, H + up), E = P(-U * s, 0, H + up); B.quad(A, C, D, E, l, c, [0, 0, 2 * U, 0, 2 * U, sl, 0, sl]);
      const lo = .16; B.quad(P(-U * s, W2 * s, -drop + up - lo), P(U * s, W2 * s, -drop + up - lo), C, A, L.plain, trim); B.quad(P(U * s, W2 * s, -drop + up - lo), P(-U * s, W2 * s, -drop + up - lo), P(-U * s, 0, H + up - lo), P(U * s, 0, H + up - lo), L.planks, [.62, .58, .5]);
      // edge boards on both gables
      B.quad(P(U * s, W2 * s, -drop + up - lo), P(U * s, 0, H + up - lo), D, C, L.plain, trim); B.quad(P(-U * s, 0, H + up - lo), P(-U * s, W2 * s, -drop + up - lo), A, E, L.plain, trim);
      B.tri(P(hl * s, hw * s, 0), P(hl * s, -hw * s, 0), P(hl * s, 0, H), gl, gc, [0, 3, 2 * hw, 3, hw, 3 + H]);
    }
  } else {
    const R = Math.max(0, hl - inset), hh = hip >= .95 ? 0 : H * (1 - hip); // the hipped end starts at hh
    for (const s of [1, -1]) {
      const v = hip >= .95 ? W2 : (H - hh) / t, e = hip >= .95 ? -drop : hh; 
      if (hip >= .95) B.quad(P(-U * s, W2 * s, -drop + up), P(U * s, W2 * s, -drop + up), P(R * s, 0, H + up), P(-R * s, 0, H + up), l, c, [0, 0, 2 * U, 0, U + R, sl, U - R, sl]);
      else { const q = Math.hypot(v, H - hh); B.quad(P(-U * s, W2 * s, -drop + up), P(U * s, W2 * s, -drop + up), P(U * s, v * s, e + up), P(-U * s, v * s, e + up), l, c, [0, 0, 2 * U, 0, 2 * U, sl - q, 0, sl - q]); B.quad(P(-U * s, v * s, e + up), P(U * s, v * s, e + up), P(R * s, 0, H + up), P(-R * s, 0, H + up), l, c, [0, sl - q, 2 * U, sl - q, U + R, sl, U - R, sl]);
        B.quad(P(hl * s, hw * s, 0), P(hl * s, -hw * s, 0), P(hl * s, -v * s, hh), P(hl * s, v * s, hh), gl, gc, [0, 3, 2 * hw, 3, hw + v, 3 + hh, hw - v, 3 + hh]); }
      B.tri(P(U * s, v * s, e + up), P(U * s, -v * s, e + up), P(R * s, 0, H + up), l, c, [0, 0, 2 * v, 0, v, Math.hypot(U - R, H - e)]);
      B.quad(P(-U * s, W2 * s, -drop + up - .16), P(U * s, W2 * s, -drop + up - .16), P(U * s, W2 * s, -drop + up), P(-U * s, W2 * s, -drop + up), L.plain, trim);
      if (hip >= .95) B.quad(P(U * s, W2 * s, -drop + up - .16), P(U * s, -W2 * s, -drop + up - .16), P(U * s, -W2 * s, -drop + up), P(U * s, W2 * s, -drop + up), L.plain, trim);
      B.quad(P(U * s, W2 * s, -drop + up - .16), P(-U * s, W2 * s, -drop + up - .16), P(-U * s, hw * s, -.05), P(U * s, hw * s, -.05), L.plain, [.5, .47, .42]);
    }
  }
  return H;
}
/** How a block of flats looks: from photographs where there are any, else like its neighbours: grey panels in the middle of the town, white walls and crimson roofs in the north, plaster with a brown roof where it is low. */
function looksOf(b: Bld): Looks {
  const f = FACTS[b.id]?.looks; if (f) return { ...f, wall: f.wall ?? 0xb7b0a3 }; const x = b.p[0] / 100, z = b.p[1] / 100, k = b.id * 7 % 11;
  if (b.l === 2) return { wall: k % 3 ? 0xe6b98f : 0xecdcae, end: 0xf0e7cf, roof: 0x5b4238, balcony: 0xf0e7cf };
  if (b.l === 3) return { wall: k % 2 ? 0xdedad0 : 0xe8e0cc, roof: k % 2 ? 0x7d3338 : 0xa0532f, balcony: 0xf0ece2 };
  if (z < -480 && x > -420) return { wall: [0xf3efe6, 0xf0dcd0, 0xf2e8cf][k % 3], tiers: [[0, [0xd9a58f, 0xc98a86, 0xe0c08a][k % 3]], [1, [0xf3efe6, 0xf0dcd0, 0xf2e8cf][k % 3]]], roof: k % 4 ? 0x7d2f38 : 0x743a30, balcony: k % 2 ? 0xd9a58f : 0xf6f3ea };
  return { wall: [0xb9b3a7, 0xc4beb2, 0xada699, 0xc9c0ad][k % 4], pylon: [0x8f867a, 0xd9b469, 0x9a9184, 0xb08f6a, 0x857c70][k % 5], balcony: [0xd8d4c9, 0xa8b8bf, 0xcfc6b2][k % 3] };
}
/** The bays of a front that hold the staircases: the known ones, else every fifth. */
const stairBays = (b: Bld, c: number): number[] => { const s = FACTS[b.id]?.looks?.stairs; if (s) return s.map(q => Math.max(0, Math.min(c - 1, Math.round(q * c - .5)))); const o: number[] = []; for (let k = 2; k < c; k += 5) o.push(k); return o; };
/** The staircases of a block, along the side where its doors are. */
const stairsOf = (b: Bld, p: [number, number][]) => { const a = p[b.f], q = p[(b.f + 1) % p.length], len = Math.hypot(q[0] - a[0], q[1] - a[1]), c = Math.max(1, Math.round(len / 3.05)), g = len / c; return stairBays(b, c).map(k => (k + .5) * g); };
/** Where the door of a small house stands along a wall, counted in its windows. */
const doorBay = (b: Bld, len: number) => { const c = Math.max(1, Math.floor((len - .5) / 2.5)); return { c, g: len / c, k: b.t === 4 ? (c - 1) / 2 : b.id % 2 ? 0 : c - 1 }; };
/** Is there room before a wall for a step of this depth and half width, or would it lie on a pavement, a street or in the next house? */
const stepRoom = (a: [number, number], q: [number, number], s: number, deep: number, half: number) => { const len = Math.hypot(q[0] - a[0], q[1] - a[1]), ux = (q[0] - a[0]) / len, uz = (q[1] - a[1]) / len; return [-half, 0, half].every(e => [deep / 2, deep].every(d => { const x = a[0] + ux * (s + e) + uz * d, z = a[1] + uz * (s + e) - ux * d; return !inTheWay(x, z) && insideOf(x, z) < 0; })); };
/** The wall with the door: the front, or where its step would lie on the pavement the nearest wall with room before it, or none. */
function doorWall(b: Bld, p: [number, number][]) {
  const n = p.length, len = (i: number) => Math.hypot(p[(i + 1) % n][0] - p[i][0], p[(i + 1) % n][1] - p[i][1]), ok = (i: number) => { const { g, k } = doorBay(b, len(i)); return stepRoom(p[i], p[(i + 1) % n], (k + .5) * g, .85, .75); };
  if (ok(b.f)) return b.f; for (let d = 1; d < n; d++) for (const i of [(b.f + d) % n, (b.f - d + n) % n]) if (len(i) > 2.4 && ok(i)) return i; return -1;
}
/** Where drives of the map go in or out through the wall from `a` to `q`: metres from `a`. A car wash or a workshop has its gates there. */
function driveIns(a: [number, number], q: [number, number]) {
  const dx = q[0] - a[0], dz = q[1] - a[1], len = Math.hypot(dx, dz), out: number[] = [];
  for (const w of W.ways) {
    if (w[0] !== 4 || w[3] & 4) continue;
    for (let i = 0; i + 1 < w[4].length; i++) {
      const [bx, bz] = node(w[4][i]), [cx, cz] = node(w[4][i + 1]), ex = cx - bx, ez = cz - bz, v = dx * ez - dz * ex; if (Math.abs(v) < .3 * len * Math.hypot(ex, ez)) continue;
      const s = ((bx - a[0]) * ez - (bz - a[1]) * ex) / v, t = ((bx - a[0]) * dz - (bz - a[1]) * dx) / v;
      if (s >= 0 && s <= 1 && t >= 0 && t <= 1 && !out.some(o => Math.abs(o - s * len) < 3.7)) out.push(s * len);
    }
  }
  return out;
}
/** Openings along each wall. */
function openings(bi: number, b: Bld, p: [number, number][], r: () => number) {
  const out: Hole[] = [], n = p.length, t = b.t;
  const old = !FACTS[b.id]?.home && HOUSE[(b.id * 7) % HOUSE.length].l === L.siding, frame = pick([hex(0xffffff), hex(0xf2f5f2), hex(0xdfe9f0), hex(0xffffff), hex(0x6f4a34)], r()), door = pick([hex(0x5b4636), hex(0x6a3f31), hex(0x3f4c55), hex(0x7a5a3c), hex(0x486152)], r());
  const dw = t === 0 || t === 4 ? doorWall(b, p) : -1;
  for (let i = 0; i < n; i++) {
    const a = p[i], q = p[(i + 1) % n], len = Math.hypot(q[0] - a[0], q[1] - a[1]); if (len < 1.7) continue;
    const ux = (q[0] - a[0]) / len, uz = (q[1] - a[1]) / len, nx = uz, nz = -ux, yaw = Math.atan2(nx, nz);
    const at = (s: number, y: number, k: string, w: number, h: number, c: V3 = frame, d = .01) => out.push({ k, x: a[0] + ux * s + nx * d, y, z: a[1] + uz * s + nz * d, yaw, w, h, c });
    const front = i === b.f, y0 = b.y1, ins = t === 3 ? driveIns(a, q) : [], first = out.length;
    if (t === 0) {
      const c = Math.max(1, Math.floor((len - .5) / 2.5)), g = len / c, dk = i === dw && (c > 1 || !front) ? doorBay(b, len).k : -1;
      for (let l = 0; l < b.l; l++) for (let k = 0; k < c; k++) { if (l === 0 && k === dk) { at((k + .5) * g, y0 + .4, 'door', 1, 2.05, door); continue; } if (!front && r() < .28) continue; at((k + .5) * g, y0 + 1.05 + l * 2.85, old && b.l === 1 ? 'casing' : 'window', old ? .95 : 1.25, old ? 1.25 : 1.3); }
      if (front && c === 1 && len > 2) { /* a narrow front keeps its one window; the door is at the side */ }
    } else if (t === 1) {
      const c = Math.max(1, Math.round(len / 3.05)), g = len / c, lk = looksOf(b), blank = len < (lk.stairs ? 16 : 14.5) && n < 9, pyl = lk.pylon !== undefined && b.l > 3, sb = stairBays(b, c), mid = lk.stairs && sb.length > 1 ? Math.floor((sb[0] + sb[1]) / 2) : -1; if (blank && b.l > 2 && (lk.end !== undefined || r() < .75)) continue;
      for (let k = 0; k < c; k++) { const stair = front && sb.includes(k), bal = !stair && !blank && !lk.flush && c > 3 && (mid >= 0 && front ? k === 0 || k === c - 1 || k === mid : k % 5 === 1 || k % 5 === 3); for (let l = 0; l < b.l; l++) { const y = y0 + 1.75 + l * 2.85; if (stair && pyl) { if (l === 0) at((k + .5) * g, y0 + .15, 'entry', 1.5, 2.15, door, .92); else if (lk.shield) at((k + .5) * g, y - 1.5, 'shield', 1.75, 1.55, hex(lk.pylon!), .92); else for (const e of [-.55, .55]) at((k + .5) * g + e, y - 1.6, 'window', .42, 1.25, frame, .92); continue; } if (stair) { if (l === 0) at((k + .5) * g, y0 + .15, stepRoom(a, q, (k + .5) * g, 1.7, .9) ? 'entry' : 'flat', 1.5, 2.15, door); else at((k + .5) * g, y - 1.35, 'window', 1.1, 1.1, frame); continue; } if (bal && l > 0) at((k + .5) * g, y - .8, 'balcony', Math.min(2.9, g * .95), 2.55, hex(lk.balcony ?? 0xe6e2d8)); at((k + .5) * g, y, 'window', bal ? 1.9 : 1.45, 1.45); } }
    } else if (t === 2) { if (front || len > 14) { const c = Math.max(1, Math.floor(len / 3.4)), g = len / c; for (let k = 0; k < c; k++) at((k + .5) * g, y0 + .03, 'gate', 2.55, 2.2, pick([hex(0x5c6a5a), hex(0x7a4636), hex(0x50606e), hex(0x6b6660), hex(0x4c5a4a)], r())); } }
    else if (t === 4) { if (i === dw) at(len / 2, y0 + .05, 'door', .95, 1.85, pick([hex(0x6d5a44), hex(0x5a4a3a), hex(0x7a6a52)], r())); }
    else if (t === 3) { const c = Math.max(1, Math.floor(len / 6)), g = len / c; for (let k = 0; k < c; k++) { if (front && k % 3 === 1) at((k + .5) * g, y0 + .03, 'gate', 3.6, 3.7, hex(0x56636e)); else if (r() < .8) at((k + .5) * g, y0 + b.h - 2.1, 'window', 3.2, 1.2, hex(0xd9dcd9)); } }
    else if (t === 5 || t === 7) { const shop = t === 7, c = Math.max(1, Math.floor(len / (shop ? 3.4 : 2.9))), g = len / c, dk = front ? Math.floor(c / 2) : -1, fh = shop ? 3.9 : 3.4;
      for (let l = 0; l < b.l; l++) for (let k = 0; k < c; k++) { if (l === 0 && k === dk) at((k + .5) * g, y0 + .12, stepRoom(a, q, (k + .5) * g, 1.7, .9) ? 'entry' : 'flat', 1.7, 2.3, hex(0xe8ebea)); else if (front || r() < .85) at((k + .5) * g, y0 + (shop && front ? .75 : 1.15) + l * fh, 'window', shop && front ? 2.6 : 1.7, shop && front ? 1.95 : 1.75); } }
    else if (t === 9) { const c = Math.floor(len / 3), g = len / c; for (let l = 0; l < Math.max(2, b.l); l++) for (let k = 0; k < c; k++) at((k + .5) * g, y0 + .9 + l * 3.1, 'void', 1.6, 1.5); }
    if (ins.length) { for (let k = out.length - 1; k >= first; k--) { const o = out[k], s = (o.x - a[0]) * ux + (o.z - a[1]) * uz; if (ins.some(e => Math.abs(e - s) < (o.w + 3.4) / 2 + .1)) out.splice(k, 1); } for (const s of ins) at(clamp(s, 1.9, Math.max(1.9, len - 1.9)), y0 + .03, 'gate', 3.4, Math.min(3.7, b.h - .6), hex(0x56636e)); }
  }
  holes[bi] = out;
}
function plain(B: Builder, b: Bld, bi: number) {
  const r = rng(b.id), p = outline(b), y0 = b.y - .6, top = b.y1 + b.h; let hs = HOUSE[(b.id * 7) % HOUSE.length]; let wall: number = hs.l, col = hex(hs.c); const rf = pick(ROOF, r()); let rl: number = rf.l, rc = hex(rf.c), gl: number = r() < .5 ? L.siding : wall, gc = gl === wall ? col : pick([hex(0xb9a06e), hex(0x9c6b48), hex(0xc9c4b4), hex(0x86a08e)], r()), pitch = .5 + r() * .22, over = .45, hip = r() < .2 ? 1 : r() < .2 ? .4 : 0;
  const v = .92 + r() * .13; let accent = hex(0xefe9dc);
  const lk = b.t === 1 ? looksOf(b) : null; if (lk) { wall = b.l > 3 ? L.panel + FRESH : L.plaster + FRESH; col = hex(lk.wall!); rl = L.sheet; rc = hex(lk.roof ?? 0x9da0a0); gl = wall; gc = col; pitch = .42; hip = 1; }
  else if (b.t === 2) { wall = pick([L.white, L.brick, L.panel, L.pbrick], r()); col = pick([hex(0xe0dbd0), hex(0xc99a80), hex(0xcfcbc0)], r()); pitch = .18; rl = L.wave; rc = hex(0x9d9b95); hip = 0; }
  else if (b.t === 3) { const k = r(); wall = k < .4 ? L.panel : k < .75 ? L.sheet : L.white; col = wall === L.sheet ? pick([hex(0xd6dade), hex(0x9fb3c6), hex(0xc9c7bd)], r()) : pick([hex(0xd8d4c8), hex(0xe4dfd2)], r()); }
  else if (b.t === 4) { wall = r() < .7 ? L.planks : L.white; col = wall === L.white ? hex(0xd9d4c8) : pick([hex(0xa08a6c), hex(0x8d8478), hex(0xb59a74), hex(0x7e6a55)], r()); pitch = .3 + r() * .25; rl = L.wave; rc = hex(0xa19f98); gl = wall; gc = col; over = .25; hip = 0; }
  else if (b.t === 5) { wall = pick([L.plaster, L.white, L.plaster], r()); col = pick([hex(0xf0e4c4), hex(0xeee9de), hex(0xe5cdb0), hex(0xc9d8df), hex(0xe9d3a0)], r()); accent = hex(0xffffff); gl = wall; gc = col; hip = 1; pitch = .4; }
  else if (b.t === 7) { wall = pick([L.plaster, L.panel, L.sheet], r()); col = pick([hex(0xf1eee6), hex(0xe6c58e), hex(0xd7dcdf), hex(0xe9b48c)], r()); accent = pick([hex(0x3f7a56), hex(0xb0402f), hex(0x2f5f94)], r()); gl = wall; gc = col; hip = 1; pitch = .35; }
  else if (b.t === 9) { wall = L.white; col = hex(0xe8dccb); }
  const hm = b.t === 0 || b.t === 3 || b.t === 5 || b.t === 7 ? FACTS[b.id]?.home : undefined; if (hm) { [wall, rl] = [hm.wall[0] + FRESH, hm.roof[0]]; col = calm(hm.wall[1]); rc = hex(hm.roof[1]); [gl, gc] = hm.gable ? [hm.gable[0], calm(hm.gable[1])] : [wall, col]; pitch = hm.pitch ?? pitch; hip = hm.hip ?? (b.t ? hip : 0); if (hm.flat) accent = rc; }
  col = col.map(c => Math.min(1, c * v)) as V3;
  if (b.t === 8) { const q = outset(p, .1); cap(B, q, top, L.sheet, hex(0xb8bcc0)); band(B, q, top - .45, top, L.plain, pick([hex(0x2f7a4a), hex(0x355f94), hex(0xd8d8d4)], r())); const s = [...q].reverse(); for (const [a, bb, c] of THREE.ShapeUtils.triangulateShape(q.map(k => new THREE.Vector2(...k)), [])) { const P = (k: number): V3 => [q[k][0], top - .45, q[k][1]]; const cr = (q[bb][0] - q[a][0]) * (q[c][1] - q[a][1]) - (q[bb][1] - q[a][1]) * (q[c][0] - q[a][0]); cr > 0 ? B.tri(P(a), P(bb), P(c), L.plain, [.85, .85, .83], [0, 0, 0, 0, 0, 0]) : B.tri(P(a), P(c), P(bb), L.plain, [.85, .85, .83], [0, 0, 0, 0, 0, 0]); } void s; for (const q of outset(p, -.5)) B.bar([q[0], b.y - .3, q[1]], [q[0], top - .3, q[1]], .11, L.plain, [.8, .8, .78], 8); return; }
  const plinth = b.t === 0 ? .45 : b.t === 1 ? 1.1 : .35;
  if (b.t !== 4) band(B, outset(p, .05), y0, b.y1 + plinth, L.panel, b.t === 1 ? [.6, .58, .55] : [.66, .64, .6]);
  if (lk) { // storeys in their colours, blind ends in theirs, and the shafts of the staircases before the wall
    const T: [number, number][] = lk.tiers ?? [[0, lk.wall!]], yo = (k: number) => k ? b.y1 + 1 + k * 2.85 : y0; for (let i = 0, n = p.length; i < n; i++) { const q = [p[i], p[(i + 1) % n]], w = Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]), end = lk.end !== undefined && w < (lk.stairs ? 16 : 14.5) && w > 9 && n < 13; (end ? [[0, lk.end!] as [number, number]] : T).forEach(([k, c], j, a) => { const h0 = yo(k), h1 = j + 1 < a.length ? yo(a[j + 1][0]) : top; B.quad([q[1][0], h0, q[1][1]], [q[0][0], h0, q[0][1]], [q[0][0], h1, q[0][1]], [q[1][0], h1, q[1][1]], wall, hex(c).map(e => Math.min(1, e * v)) as V3, [0, h0 - b.y1, w, h0 - b.y1, w, h1 - b.y1, 0, h1 - b.y1]); }); }
    if (lk.pylon !== undefined && b.l > 3) { const a = p[b.f], q = p[(b.f + 1) % p.length], len = Math.hypot(q[0] - a[0], q[1] - a[1]), ux = (q[0] - a[0]) / len, uz = (q[1] - a[1]) / len, yaw = -Math.atan2(uz, ux), c = hex(lk.pylon); for (const s of stairsOf(b, p)) { const x = a[0] + ux * s, z = a[1] + uz * s; B.box(x + uz * .45, y0, z - ux * .45, 2.7, top + 1.3 - y0, .9, wall, c, yaw); B.box(x + uz * .45, top + 1.3, z - ux * .45, 2.9, .14, 1.1, L.panel, [.5, .5, .5], yaw); for (const e of [-1.25, 0, 1.25]) B.box(x + ux * e + uz * 1.0, b.y1 + 3.1, z + uz * e - ux * 1.0, .16, top + 1.2 - b.y1 - 3.1, .2, wall, c, yaw, true); } }
  } else band(B, p, y0, top, wall, col, y0 - b.y1 - plinth);
  if (b.r && b.t !== 9) {
    b.r.forEach((q, i) => { const H = roof(B, q, top, i ? pitch * .94 : pitch, over, rl, rc, gl, gc, i ? 0 : hip, b.t === 4 ? [.5, .45, .38] : [.93, .93, .9]);
      if (!i && (b.t === 0 || (b.t === 5 && r() < .5))) { const s = (r() - .5) * q[2], w = (r() < .5 ? 1 : -1) * q[3] * .22, x = q[0] + Math.cos(q[4]) * s - Math.sin(q[4]) * w, z = q[1] + Math.sin(q[4]) * s + Math.cos(q[4]) * w; B.box(x, top + H * .5, z, .55, H * .5 + .75, .55, L.brick, hex(0xd0886a), -q[4]); B.box(x, top + H + .75, z, .68, .1, .68, L.panel, [.6, .58, .55], -q[4]); }
      if (!i && b.t === 0 && q[2] > 3.4 && hip < .5 && r() < .75) { for (const s of [1, -1]) { const yaw = Math.atan2(Math.cos(q[4]) * s, Math.sin(q[4]) * s); extra(bi, { k: 'window', x: q[0] + Math.cos(q[4]) * (q[2] + .02) * s, y: top + .35, z: q[1] + Math.sin(q[4]) * (q[2] + .02) * s, yaw, w: .85, h: .85, c: [1, 1, 1] }); } } });
  } else if (lk?.roof !== undefined) { hipped(B, p, top, .5, L.sheet, rc, .55); for (const s of stairsOf(b, p)) { const a = p[b.f], q = p[(b.f + 1) % p.length], len = Math.hypot(q[0] - a[0], q[1] - a[1]), ux = (q[0] - a[0]) / len, uz = (q[1] - a[1]) / len; B.box(a[0] + ux * s - uz * 4, top + 1, a[1] + uz * s + ux * 4, 1.6, 2.4, .8, L.brick, hex(0xb9836a), -Math.atan2(uz, ux)); }
  } else {
    cap(B, p, top, L.bitumen, [.62, .62, .64]); band(B, outset(p, .14), top - .28, top + .3, b.t === 1 || b.t === 5 ? L.plain : L.panel, b.t === 7 ? accent : b.t === 1 ? [.82, .8, .76] : [.72, .7, .67]);
    const q = outset(p, .14); for (let i = 0, n = p.length; i < n; i++) { const a = p[i], c = p[(i + 1) % n], d = q[i], e = q[(i + 1) % n]; B.quad([e[0], top + .3, e[1]], [d[0], top + .3, d[1]], [a[0], top + .3, a[1]], [c[0], top + .3, c[1]], L.metal, [.55, .56, .57]); B.quad([a[0], top, a[1]], [c[0], top, c[1]], [c[0], top + .3, c[1]], [a[0], top + .3, a[1]], L.panel, [.6, .6, .58]); }
    if (b.t === 1) { const a = p[b.f], q = p[(b.f + 1) % p.length], len = Math.hypot(q[0] - a[0], q[1] - a[1]), ux = (q[0] - a[0]) / len, uz = (q[1] - a[1]) / len; const lift = FACTS[b.id]?.looks?.cap; for (const s of stairsOf(b, p)) lift === undefined ? B.box(a[0] + ux * s - uz * 5, top, a[1] + uz * s + ux * 5, 2.2, 1.5, 1.2, L.brick, hex(0xb9a08c), -Math.atan2(uz, ux)) : B.box(a[0] + ux * s - uz * 3.4, top, a[1] + uz * s + ux * 3.4, 4.4, 2.3, 5, L.panel + FRESH, hex(lift), -Math.atan2(uz, ux)); }
  }
  openings(bi, b, p, r); (extras.get(bi) ?? []).forEach(h => holes[bi].push(h)); extras.delete(bi);
}
const extras = new Map<number, Hole[]>(); const extra = (bi: number, h: Hole) => { const a = extras.get(bi); a ? a.push(h) : extras.set(bi, [h]); };

// ── the openings as shapes, one metre by one metre, stretched to size
function openingShapes() {
  const T = TINT + L.plain, dark: V3 = [.1, .12, .15], one: V3 = [1, 1, 1];
  const frame = (B: Builder, w: number, z0: number, z1: number, l: number, c: V3, x0 = -.5, x1 = .5, y0 = 0, y1 = 1, wy = w) => { const bx = (a: number, b: number, e: number, f: number) => B.box((a + b) / 2, e, (z0 + z1) / 2, b - a, f - e, z1 - z0, l, c, 0, true); bx(x0, x1, y0, y0 + wy); bx(x0, x1, y1 - wy, y1); bx(x0, x0 + w, y0 + wy, y1 - wy); bx(x1 - w, x1, y0 + wy, y1 - wy); };
  let B = new Builder(); B.quad([-.5, 0, .012], [.5, 0, .012], [.5, 1, .012], [-.5, 1, .012], L.win, dark); frame(B, .06, 0, .05, T, one); B.box(.12, .06, .025, .05, .88, .045, T, one); B.box(0, -.045, .07, 1.08, .045, .16, L.metal, [.8, .8, .8], 0, true); addKind('window', B.geometry());
  B = new Builder(); B.quad([-.5, 0, .012], [.5, 0, .012], [.5, 1, .012], [-.5, 1, .012], L.win, dark); frame(B, .06, 0, .045, L.plain, [.95, .95, .93]); B.box(0, .06, .02, .045, .88, .04, L.plain, [.95, .95, .93]); B.box(0, .66, .022, .9, .045, .04, L.plain, [.95, .95, .93]); frame(B, .14, 0, .07, T, one, -.66, .66, -.13, 1.13, .13);
  B.box(0, 1.13, .06, 1.5, .06, .16, T, one, 0, true); B.tri([-.6, 1.19, .06], [.6, 1.19, .06], [0, 1.4, .06], T, one, [0, 0, 0, 0, 0, 0]); B.box(0, -.18, .06, 1.42, .05, .15, T, one, 0, true); addKind('casing', B.geometry());
  B = new Builder(); B.box(0, 0, .02, 1, 1, .06, TINT + L.planks, one); frame(B, .06, 0, .09, L.plain, [.85, .83, .78], -.56, .56, 0, 1.04, .04); B.box(.36, .46, .07, .05, .07, .06, L.metal, [.7, .7, .7]); B.box(0, 1.12, .35, 1.5, .03, .75, L.sheet, [.5, .3, .25], 0, true); B.box(0, -.16, .35, 1.5, .14, .8, L.panel, [.65, .63, .6]); addKind('door', B.geometry(), true);
  B = new Builder(); B.box(0, 0, .02, 1, 1, .06, TINT + L.sheet, one); B.box(0, 0, .055, .02, 1, .02, L.plain, [.12, .12, .12]); frame(B, .03, 0, .08, L.metal, [.5, .5, .5]); addKind('gate', B.geometry());
  // a glazed door level with the pavement, with neither a step nor a roof
  B = new Builder(); B.box(0, 0, .01, 1, 1, .05, L.win, dark); frame(B, .05, 0, .09, T, one); B.box(0, 0, .05, .05, 1, .07, T, one); B.box(0, -.12, .06, 1.1, .11, .14, L.panel, [.68, .66, .62]); addKind('flat', B.geometry(), true);
  B = new Builder(); B.box(0, 0, .01, 1, 1, .05, L.win, dark); frame(B, .05, 0, .09, T, one); B.box(0, 0, .05, .05, 1, .07, T, one); B.box(0, 1.08, .8, 1.7, .07, 1.7, L.panel, [.75, .74, .7], 0, true); B.box(0, -.12, .8, 1.8, .11, 1.8, L.panel, [.68, .66, .62]); B.bar([-.78, 0, 1.55], [-.78, 1.08, 1.55], .025, L.metal, [.6, .6, .6]); B.bar([.78, 0, 1.55], [.78, 1.08, 1.55], .025, L.metal, [.6, .6, .6]); addKind('entry', B.geometry(), true);
  B = new Builder(); B.box(0, -.05, .55, 1, .05, 1.1, L.panel, [.75, .73, .7], 0, true); B.box(0, 0, 1.08, 1, .4, .04, TINT + L.sheet, one, 0, true); for (const s of [-1, 1]) B.box(s * .485, 0, .55, .03, .4, 1.1, TINT + L.sheet, one); B.quad([-.5, .4, 1.09], [.5, .4, 1.09], [.5, .96, 1.09], [-.5, .96, 1.09], L.win, dark); for (const x of [-.5, -.17, .17, .5]) B.box(x * .98, .4, 1.09, .03, .56, .05, L.plain, one); B.box(0, .96, .55, 1.02, .03, 1.14, L.panel, [.75, .73, .7], 0, true); for (const s of [-1, 1]) B.quad([s * .5, .4, s > 0 ? 1.09 : 0], [s * .5, .4, s > 0 ? 0 : 1.09], [s * .5, .96, s > 0 ? 0 : 1.09], [s * .5, .96, s > 0 ? 1.09 : 0], L.win, dark); addKind('balcony', B.geometry(), true);
  B = new Builder(); B.quad([-.5, 0, .012], [.5, 0, .012], [.5, 1, .012], [-.5, 1, .012], L.plain, [.05, .05, .055]); addKind('void', B.geometry());
  // two openings side by side, each with a rounded outer corner below: together a shield
  B = new Builder(); for (const s of [-1, 1]) { const o: [number, number][] = [[.09, 1], [.09, 0], [.24, .03], [.37, .13], [.46, .3], [.5, .5], [.5, 1]]; for (let i = 1; i + 1 < o.length; i++) { const t = [o[0], o[i], o[i + 1]].map(q => [q[0] * s, q[1], .012] as V3); if (s < 0) t.reverse(); B.tri(t[0], t[1], t[2], L.plain, [.06, .06, .07], [0, 0, 0, 0, 0, 0]); } } addKind('shield', B.geometry());
}
/** From afar an opening is one flat picture. */
function farPictures() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d')!;
  const win = (x: number, d: string) => { g.fillStyle = '#fff'; g.fillRect(x, 0, 128, 128); g.fillStyle = d; g.fillRect(x + 11, 11, 56, 106); g.fillRect(x + 74, 11, 43, 106); }; win(0, '#33414f'); g.fillStyle = '#fff'; g.fillRect(128, 0, 128, 128); g.fillStyle = '#e8e8e4'; g.fillRect(256, 0, 128, 128); g.fillStyle = 'rgba(0,0,0,.12)'; for (let i = 0; i < 128; i += 10) { g.fillRect(256 + i, 0, 3, 128); }
  g.fillStyle = '#fff'; g.fillRect(384, 60, 128, 68); g.fillStyle = '#3d4c5a'; g.fillRect(384, 4, 128, 56); g.fillStyle = '#eee'; for (const x of [0, 40, 84, 124]) g.fillRect(384 + x, 0, 5, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const KX: Record<string, number> = { window: 0, casing: 0, door: 1, entry: 0, gate: 2, balcony: 3, void: 0, shield: 0 };
export function buildBuildings(on: (f: number) => void) {
  openingShapes(); const B: (Builder | undefined)[] = [];
  const names = new Map<number, number>(); W.blds.forEach((b, i) => names.set(b.id, i));
  W.blds.forEach((b, i) => { const c = bcen[i], k = Math.floor((c[1] + 3840) / 480) * 16 + Math.floor((c[0] + 3840) / 480), q = B[k] ??= new Builder(); holes[i] = []; const h = landmark(b, q); if (h) { holes[i] = h; return; } plain(q, b, i); });
  on(.5);
  B.forEach(b => { if (!b) return; const m = new THREE.Mesh(b.geometry(), built); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; ctx.scene.add(m); });
  const byCell = new Map<number, number[]>(); bcen.forEach((c, i) => { const k = cellOf(c[0], c[1]); (byCell.get(k) ?? byCell.set(k, []).get(k)!).push(i); });
  // far pictures belong to the building's own square, so that near shape and far picture swap together
  const mat = material({ map: farPictures(), roughness: .35, envMapIntensity: .7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }, 'farwin', s => {
    Object.assign(s.uniforms, READY);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 iA, iB; attribute vec3 iC; uniform vec3 uEye; varying vec3 vC; flat varying float vWin; float wq(vec3 p){ p=fract(floor(p*4.+.5)*vec3(.1031,.1030,.0973)); p+=dot(p,p.yzx+33.33); return fract((p.x+p.y)*p.z); } ${READY_GLSL}`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(sin(iB.x), 0., cos(iB.x));')
      .replace('#include <begin_vertex>', `float hid = cellReady(iA.xz + fract(vec2(iA.w))*0.) > .5 ? 0. : 1.; vC = pow(iC, vec3(2.2)); vWin = iB.w < .5 || iB.w > 2.5 ? wq(iA.xyz) : .99; vec2 d = vec2(cos(iB.x), -sin(iB.x));
        vec3 transformed = vec3(iA.x + d.x*position.x*iB.y, iA.y + position.y*iB.z, iA.z + d.y*position.x*iB.y) + objectNormal*.06; transformed = mix(vec3(iA.x,-900.,iA.z), transformed, hid); vMapUv = vec2((uv.x + iB.w)*.25, uv.y);`)
      .replace('#include <project_vertex>', '#include <project_vertex>\ngl_Position.z -= .00006*gl_Position.w + .02;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vC; flat varying float vWin;').replace('#include <emissivemap_fragment>', 'if (vWin < uW.w) totalEmissiveRadiance = mix(vec3(1.,.62,.27), vec3(1.,.86,.62), fract(vWin*91.))*(.45+.6*fract(vWin*37.))*smoothstep(.4,.2,dkK);').replace('#include <map_fragment>', '#include <map_fragment>\nfloat dkK = diffuseColor.r;\ndiffuseColor.rgb *= mix(vec3(1.), vC, smoothstep(.45,.75,diffuseColor.r));');
  }, { snow: '0.', wet: '0.' });
  const per: number[][] = [];
  W.blds.forEach((_, i) => { const c = bcen[i], k = Math.floor((c[1] + 3840) / 480) * 16 + Math.floor((c[0] + 3840) / 480), a = per[k] ??= []; for (const h of holes[i]) a.push(h.x, h.y, h.z, 0, h.yaw, h.w, h.h, KX[h.k] ?? 0, ...h.c); });
  per.forEach((a, k) => {
    if (!a?.length) return; const n = a.length / 11, q = new THREE.InstancedBufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, .5, 1, 0, -.5, 1, 0], 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); q.setIndex([0, 1, 2, 0, 2, 3]);
    const A = new Float32Array(n * 4), C = new Float32Array(n * 4), D = new Float32Array(n * 3); for (let i = 0; i < n; i++) { for (let j = 0; j < 4; j++) { A[i * 4 + j] = a[i * 11 + j]; C[i * 4 + j] = a[i * 11 + 4 + j]; } for (let j = 0; j < 3; j++) D[i * 3 + j] = a[i * 11 + 8 + j]; }
    q.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); q.setAttribute('iB', new THREE.InstancedBufferAttribute(C, 4)); q.setAttribute('iC', new THREE.InstancedBufferAttribute(D, 3)); q.instanceCount = n;
    q.boundingSphere = new THREE.Sphere(new THREE.Vector3((k % 16 + .5) * 480 - 3840, 20, (Math.floor(k / 16) + .5) * 480 - 3840), 400); const m = new THREE.Mesh(q, mat); m.receiveShadow = true; m.matrixAutoUpdate = false; ctx.scene.add(m);
  });
  const own = new Map<number, Hole[]>(); holes.forEach(hs => hs.forEach(h => { const k = cellOf(h.x, h.z); (own.get(k) ?? own.set(k, []).get(k)!).push(h); }));
  onCell((c, o: CellOut) => { for (const h of own.get(c) ?? []) { const s = h.k === 'balcony' ? 1 : 1; o.put(h.k, h.x, h.y, h.z, h.yaw, h.w, h.h, h.k === 'entry' || h.k === 'flat' || h.k === 'door' ? 1 : s, h.c); } });
  on(1); void heightAt;
}
