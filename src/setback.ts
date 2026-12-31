import type { Bld, Way } from './world.ts';

/** Keeps the houses off the pavements. The town builder moves a house only half a metre clear of the kerb and cuts the pavement out round it,
 *  so that it seems to stand in the way of whoever walks there. Here such a house steps back behind the pavement, together with what is built on to it,
 *  and the pavement gets its missing piece. */
type P = [number, number];
/** The two pavilions by the crossing of Leninskaya are placed by hand. */
const STAY = new Set([48187283, 822331039]);
/** How wide the town builder lays a pavement beside a street of this class. */
export const pavementOf = (cls: number) => cls === 3 ? 1.55 : 2.1;
/** What is left between a pavement and a wall, for the eaves. */
const FREE = .55, STEP = .5;

const corners = (b: Bld): P[] => { const o: P[] = []; for (let i = 0; i < b.p.length; i += 2) o.push([b.p[i] / 100, b.p[i + 1] / 100]); return o; };
/** Points along the walls, half a metre apart. */
function along(q: P[]) { const o: P[] = []; q.forEach((a, i) => { const b = q[(i + 1) % q.length], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / STEP)); for (let k = 0; k < n; k++) o.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); }); return o; }
/** How far a point is from an outline; below zero inside it. */
function gap(q: P[], x: number, z: number) {
  let best = 1e9, inside = false;
  for (let i = 0; i < q.length; i++) { const [ax, az] = q[i], [bx, bz] = q[(i + 1) % q.length], dx = bx - ax, dz = bz - az, t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t)); if (az > z !== bz > z && x < ax + (z - az) / (bz - az) * dx) inside = !inside; }
  return inside ? -best : best;
}
const apart = (a: P[], b: P[]) => Math.min(...along(a).map(q => gap(b, ...q)), ...along(b).map(q => gap(a, ...q)));

interface Town { nodes: number[]; ways: Way[]; blds: Bld[] }
interface Strip { a: P; u: P; len: number; edge: number; need: number; fill: boolean }

/** Moves the houses; gives back the missing pieces of pavement. `path` tells whether a spot is paved for the feet, `ground` how high it lies. */
export function setBack(W: Town, path: (x: number, z: number) => boolean, ground: (x: number, z: number) => number): P[][] {
  const CELL = 40, key = (x: number, z: number) => Math.floor(x / CELL) * 1000 + Math.floor(z / CELL), strips = new Map<number, Strip[]>(), homes = new Map<number, Bld[]>(), pieces: P[][] = [];
  const put = <T>(m: Map<number, T[]>, k: number, v: T) => { const l = m.get(k); if (l) l.push(v); else m.set(k, [v]); };
  for (const [cls, name, w, flags, nodes] of W.ways) {
    const street = cls <= 3 && name >= 0, foot = cls === 6; if (!street && !foot || flags & 6) continue;
    for (let i = 0; i + 1 < nodes.length; i++) {
      const [ax, az, bx, bz] = [2 * nodes[i], 2 * nodes[i] + 1, 2 * nodes[i + 1], 2 * nodes[i + 1] + 1].map(k => W.nodes[k] / 100), len = Math.hypot(bx - ax, bz - az); if (len < .1) continue;
      const wide = street ? pavementOf(cls) : .15, s: Strip = { a: [ax, az], u: [(bx - ax) / len, (bz - az) / len], len, edge: w / 2, need: w / 2 + wide, fill: street };
      for (let x = Math.floor(Math.min(ax, bx) / CELL) - 1; x <= Math.floor(Math.max(ax, bx) / CELL) + 1; x++) for (let z = Math.floor(Math.min(az, bz) / CELL) - 1; z <= Math.floor(Math.max(az, bz) / CELL) + 1; z++) put(strips, x * 1000 + z, s);
    }
  }
  for (const b of W.blds) put(homes, key(b.p[0] / 100, b.p[1] / 100), b);
  const around = (b: Bld) => { const o: Bld[] = [], x = Math.floor(b.p[0] / 100 / CELL), z = Math.floor(b.p[1] / 100 / CELL); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const e of homes.get((x + i) * 1000 + z + j) ?? []) if (e !== b) o.push(e); return o; };
  /** What this outline takes of the pavements: how far it has to go, and where the paving is missing. */
  const bites = (q: P[], look: boolean) => {
    const pts = along(q), out: { n: P; by: number }[] = [];
    for (const s of strips.get(key(...q[0])) ?? []) {
      let u0 = 1e9, u1 = -1e9, v0 = 1e9, left = 0, right = 0;
      for (const [x, z] of pts) { const dx = x - s.a[0], dz = z - s.a[1], u = dx * s.u[0] + dz * s.u[1], v = dz * s.u[0] - dx * s.u[1]; if (u < -.5 || u > s.len + .5 || Math.abs(v) > s.need + FREE) continue; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, Math.abs(v)); if (v > 0) left++; else right++; }
      if (v0 > 1e8 || left && right) continue;       // a way through the house is not a pavement beside it
      const side = left ? 1 : -1, at = (u: number, v: number): P => [s.a[0] + s.u[0] * u - s.u[1] * v * side, s.a[1] + s.u[1] * u + s.u[0] * v * side], mid = (s.edge + s.need) / 2;
      if (s.fill && ![1, 2.5, 4].some(e => path(...at(u0 - e, mid)) || path(...at(u1 + e, mid)))) continue;
      if (look && s.fill && v0 < s.need + .3) pieces.push([at(u0 - .6, s.edge - .05), at(u1 + .6, s.edge - .05), at(u1 + .6, s.need), at(u0 - .6, s.need)]);
      if (v0 < s.need + FREE - .02) out.push({ n: [-s.u[1] * side, s.u[0] * side], by: s.need + FREE - v0 });
    }
    return out;
  };
  const done = new Set<Bld>();
  for (const b of W.blds) {
    if (done.has(b) || b.t === 8 || STAY.has(b.id)) continue; const q = corners(b); if (!bites(q, false).length) continue;
    // with all that is built on to it
    const group = [b]; for (const e of group) if (group.length < 8) for (const o of around(e)) if (!group.includes(o) && !STAY.has(o.id) && o.t !== 8 && apart(corners(e), corners(o)) < .25) group.push(o);
    const was = group.map(corners), others = [...new Set(group.flatMap(around))].filter(o => !group.includes(o)).map(corners); group.forEach(e => done.add(e)); was.forEach(e => bites(e, true));
    let dx = 0, dz = 0; const moved = (k = 1) => was.map(e => e.map(([x, z]): P => [x + dx * k, z + dz * k]));
    for (let n = 0; n < 6; n++) { const worst = moved().flatMap(e => bites(e, false)).sort((e, f) => f.by - e.by)[0]; if (!worst) break; dx += worst.n[0] * worst.by; dz += worst.n[1] * worst.by; }
    const far = Math.hypot(dx, dz); if (far > 4) { dx *= 4 / far; dz *= 4 / far; }
    // as far as the neighbours let it
    const before = Math.min(.3, ...others.map(o => Math.min(...was.map(e => apart(e, o))))), k = [1, .8, .6, .4, .2, 0].find(k => { const now = moved(k); return others.every(o => now.every(e => apart(e, o) >= before - .01)); }) ?? 0;
    const now = moved(k);
    group.forEach((e, i) => {
      const mid = (l: P[]) => l.reduce((s, c) => [s[0] + c[0] / l.length, s[1] + c[1] / l.length] as P, [0, 0] as P), lift = ground(...mid(now[i])) - ground(...mid(was[i]));
      if (e.r) e.r = e.r.map(r => [r[0] + dx * k, r[1] + dz * k, ...r.slice(2)]); e.y += lift; e.y1 += lift; let p = now[i];
      // where there is no room behind, the front wall itself draws back
      if (k < 1) for (let n = 0; n < 3; n++) for (const { n: v } of bites(p, false)) { const d = p.map(c => c[0] * v[0] + c[1] * v[1]), low = Math.min(...d), high = Math.max(...d), by = Math.max(...bites(p, false).filter(o => o.n === v || o.n[0] * v[0] + o.n[1] * v[1] > .9).map(o => o.by), 0); if (high - low - by > 3.5) p = p.map((c, j): P => { const t = Math.max(0, low + by - d[j]); return [c[0] + v[0] * t, c[1] + v[1] * t]; }); }
      if (p !== now[i] && e.r) e.r = e.r.map(([, , , , a]) => { const c = Math.cos(a), s = Math.sin(a), us = p.map(o => o[0] * c + o[1] * s), vs = p.map(o => o[1] * c - o[0] * s), [u0, u1, v0, v1] = [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)], u = (u0 + u1) / 2, v = (v0 + v1) / 2; return [u * c - v * s, u * s + v * c, (u1 - u0) / 2, (v1 - v0) / 2, a]; }).slice(0, 1);
      e.p = p.flatMap(c => [Math.round(c[0] * 100), Math.round(c[1] * 100)]);
    });
  }
  return pieces;
}
