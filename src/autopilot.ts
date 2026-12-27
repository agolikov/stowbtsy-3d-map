import { F, W, Way, collide, groundAt, nearestWay, node, shut } from './world';
import { clamp, wrap } from './core';
import { now as air } from './sky';
import { ask, driveOf, me } from './player';
import { rides } from './rides';
import { spanOf } from './cars';
import { peers } from './net';
import { barred, meets, movers } from './traffic';
import * as T from './tours';

/** The electric car drives itself: along the tour one is on, to a spot chosen on the map, or wherever the streets lead.
 *  It keeps to its own lane, slows for bends, waits for people, cars and trains, goes round what stands in the way, and gives the wheel back at the first touch. */
type P2 = [number, number]; interface Seg { a: P2; b: P2; w: Way; wi: number; k: number; d: number }
/** The way ahead, a point for every metre: where, how fast at most, how much road there is to the left of the lane. */
interface Path { x: number[]; z: number[]; v: number[]; room: number[]; right: number[]; end: 'open' | 'goal' | 'dead'; raw: P2[] }
export type Why = 'turned' | 'braked' | 'came' | 'toured' | 'stuck' | 'out';
export const pilot = { on: false, /** the way to a spot from the map, for the small map */ goal: null as { x: number; z: number; name: string } | null, way: null as P2[] | null };
export const said = { off: (_w: Why, _name: string) => {}, turning: () => {} };
/** The car that can do it. */
export const able = () => me.mode === 'car' && me.ride?.kind === 'tesla' && !me.leaving;

const STREET = (w: Way) => w[0] <= 4, LIM = [16.6, 15.3, 13.4, 10.5, 8, 5], /** how far to the right of the middle; on a narrow street nearer to it, and aside when somebody comes */ lane = (w: Way) => w[3] & F.one || w[0] > 4 ? 0 : clamp(Math.min(w[2] / 4, w[2] / 2 - 1.3), 0, 1.9);
let aim: ReturnType<typeof T.goalOf> | null = null, segs: Seg[] = [], path: Path | null = null, at = 0, plannedFor: unknown = null, shift = 0, held = 0, rest = 0, turnT = 0, back = false, jam = 0, free = false, wheel0 = 0, crawl = 0, lost = 0, recoil = 0, tries = 0, bias = 0, biasT = 0, backed = 0; const visits = new Map<string, number>();
const key = (wi: number, k: number, d: number) => wi * 8192 + k * 2 + (d > 0 ? 1 : 0), dir = (s: Seg) => Math.atan2(s.b[1] - s.a[1], s.b[0] - s.a[0]);
const segOf = (wi: number, k: number, d: number): Seg => { const w = W.ways[wi], p = node(w[4][k]), q = node(w[4][k + 1]); return d > 0 ? { a: p, b: q, w, wi, k, d } : { a: q, b: p, w, wi, k, d }; };
/** Where one may go on from the end of a stretch, turning back excepted. */
function onward(wi: number, k: number, d: number): [number, number, number][] {
  const w = W.ways[wi], here = w[4][d > 0 ? k + 1 : k], from = w[4][d > 0 ? k : k + 1], h = dir(segOf(wi, k, d)), out: [number, number, number][] = [];
  for (const [q, e] of meets.get(here) ?? []) { const o = W.ways[q]; if (!STREET(o)) continue; for (const s of [1, -1]) { const n = e + s; if (n < 0 || n >= o[4].length || o[4][n] === from || s < 0 && o[3] & F.one) continue; const j = s > 0 ? e : e - 1; if (!shut(q, j) && Math.abs(wrap(dir(segOf(q, j, s)) - h)) < 2.2) out.push([q, j, s]); } } return out;
}
/** The stretches from which one can go on for ever; worked out once. A stroll never leaves them, so it meets no dead end. */
let endless: Set<number> | null = null;
function alive() {
  if (endless) return endless; const next = new Map<number, number>(), prev = new Map<number, number[]>(), dead: number[] = []; endless = new Set();
  W.ways.forEach((w, wi) => { if (!STREET(w)) return; for (let k = 0; k + 1 < w[4].length; k++) for (const d of w[3] & F.one ? [1] : [1, -1]) { const i = key(wi, k, d), o = onward(wi, k, d); endless!.add(i); next.set(i, o.length); if (!o.length) dead.push(i); for (const [a, b, c] of o) { const j = key(a, b, c); (prev.get(j) ?? prev.set(j, []).get(j)!).push(i); } } });
  while (dead.length) { const i = dead.pop()!; endless.delete(i); for (const p of prev.get(i) ?? []) { const n = next.get(p)! - 1; next.set(p, n); if (!n) dead.push(p); } } return endless;
}
/** Adds a stretch to a stroll: rather straight on, rather a larger street, rather where one has not been. */
function wander(): boolean {
  const s = segs[segs.length - 1], all = onward(s.wi, s.k, s.d); if (!all.length) return false; const ok = alive(), good = all.filter(o => ok.has(key(...o))), list = good.length ? good : all, h = dir(s), mark = (o: [number, number, number]) => key(...o).toString(36);
  const p = list.map(o => { const w = W.ways[o[0]], t = Math.abs(wrap(dir(segOf(...o)) - h)); return (1.15 - t / 2.6) * (w[3] & F.dirt ? .15 : w[0] <= 2 ? 1.7 : w[0] === 3 ? 1 : .45) * (o[0] === s.wi ? 1.5 : 1) / (1 + 3 * (visits.get(mark(o)) ?? 0) ** 2); }), sum = p.reduce((a, b) => a + Math.max(.001, b), 0); let r = Math.random() * sum, i = 0; while (i < list.length - 1 && (r -= Math.max(.001, p[i])) > 0) i++;
  const o = list[i]; if (list.length > 1) visits.set(mark(o), (visits.get(mark(o)) ?? 0) + 1); segs.push(segOf(...o)); return true;
}
/** One smooth line along the lane: a corner for every node, set back from the kerb where the turn is sharp, then rounded. */
function draw(end: Path['end']): Path {
  const s = segs.filter((q, i) => i === 0 || i === segs.length - 1 || Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]) > .4), raw: P2[] = [], lim: number[] = [], room: number[] = [], edge: number[] = [], put = (x: number, z: number, w: Way) => { const e = raw[raw.length - 1]; if (e && Math.hypot(x - e[0], z - e[1]) < .3) return; raw.push([x, z]); lim.push(Math.min(w[3] & F.dirt ? 6 : 99, LIM[Math.min(5, w[0])]) * (w[2] < 4.6 && w[0] > 2 ? .85 : 1)); room.push(Math.max(0, w[2] / 2 - 1.05 + lane(w))); edge.push(Math.max(0, w[2] / 2 - .4 - lane(w))); };
  s.forEach((q, i) => {
    const h = dir(q), o = lane(q.w), n: P2 = [-Math.sin(h), Math.cos(h)]; if (!i) put(q.a[0] + n[0] * o, q.a[1] + n[1] * o, q.w); const f = s[i + 1]; if (!f) { put(q.b[0] + n[0] * o, q.b[1] + n[1] * o, q.w); return; }
    const t = wrap(dir(f) - h), g = h + t / 2, O = (o + lane(f.w)) / 2, half = Math.min(q.w[2], f.w[2]) / 2, k = Math.abs(t) < .5 ? 1 / Math.cos(t / 2) : t > 0 ? clamp((half - 2.05) / Math.max(.1, O), 0, 1) * 1.3 : 1.15; put(q.b[0] - Math.sin(g) * O * k, q.b[1] + Math.cos(g) * O * k, Math.abs(t) > .5 ? q.w : f.w);
  });
  let x: number[] = [], z: number[] = []; const V: number[] = [], R: number[] = [], E: number[] = []; for (let i = 0, left = 0; i + 1 < raw.length; i++) { const [a, b] = raw[i], [c, d] = raw[i + 1], l = Math.hypot(c - a, d - b); let u = left; for (; u < l; u += 1) { x.push(a + (c - a) * u / l); z.push(b + (d - b) * u / l); V.push(lim[i + 1]); R.push(Math.min(room[i], room[i + 1])); E.push(Math.min(edge[i], edge[i + 1])); } left = u - l; }
  const N = x.length, soft = (a: number[]) => a.map((_, i) => { const m = Math.min(3, i, N - 1 - i); let q = 0; for (let j = -m; j <= m; j++) q += a[i + j]; return q / (2 * m + 1); }); for (let i = 0; i < 3; i++) { x = soft(x); z = soft(z); }
  // trunks, posts and fences at the very edge push the line aside, for the nose and the tail as well as the middle
  const Y: number[] = []; for (let i = 0, y = me.y; i < N; i++) Y.push(y = groundAt(x[i], z[i], y + .6)); const x0 = [...x], z0 = [...z]; for (let n = 0; n < 6; n++) { let moved = false; for (let i = 1; i + 1 < N; i++) { const l = Math.hypot(x[i + 1] - x[i - 1], z[i + 1] - z[i - 1]) || 1, ux = (x[i + 1] - x[i - 1]) / l, uz = (z[i + 1] - z[i - 1]) / l; for (const f of [0, 1.45, -1.45]) { const a = x[i] + ux * f, b = z[i] + uz * f, p = { x: a, z: b }; if (!collide(p, 1.12, Y[i] + .3).hit) continue; const X = x[i] + p.x - a, Z = z[i] + p.z - b; if (Math.hypot(X - x0[i], Z - z0[i]) < 1.7) { x[i] = X; z[i] = Z; moved = true; } } } if (!moved) break; if (n < 5) { const X = [...x], Z = [...z]; for (let i = 1; i + 1 < N; i++) { x[i] = (X[i - 1] + 2 * X[i] + X[i + 1]) / 4; z[i] = (Z[i - 1] + 2 * Z[i] + Z[i + 1]) / 4; } } }
  for (let i = 0; i < N; i++) { const a = Math.max(0, i - 3), b = Math.min(N - 1, i + 3), h0 = Math.atan2(z[i] - z[a], x[i] - x[a]), h1 = Math.atan2(z[b] - z[i], x[b] - x[i]), bend = a < i && b > i ? Math.abs(wrap(h1 - h0)) / 3 : 0; V[i] = Math.min(V[i], Math.sqrt(2.5 * air.grip / Math.max(.001, bend))); }
  if (N) V[N - 1] = 0; for (let i = N - 2; i >= 0; i--) V[i] = Math.min(V[i], Math.sqrt(V[i + 1] ** 2 + 2 * 1.9)); return { x, z, v: V, room: R, right: E, end, raw };
}
const goalNow = () => pilot.goal && aim ? aim : T.target() ? T.aimed('car') : null;
/** Works out the way from where the car is; false when there is no street under it. */
function plan(around = false): boolean {
  const e = segs[segs.length - 1]; if (around && e) { if (e.w[3] & F.one) return false; const l = Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1]) || 1, u = [(e.b[0] - e.a[0]) / l, (e.b[1] - e.a[1]) / l], t = clamp((me.x - e.a[0]) * u[0] + (me.z - e.a[1]) * u[1], Math.min(l, 1), l); segs = [{ ...segOf(e.wi, e.k, -e.d), a: [e.a[0] + u[0] * t, e.a[1] + u[1] * t] }]; at = 0; return more(); }
  const q = nearestWay(me.x, me.z, 40, w => w[0] <= 5 && (w[0] < 5 || !!goalNow())); if (!q || q.d > q.way[2] / 2 + 5) return false; const g = goalNow(); plannedFor = g; at = 0; segs = []; pilot.way = null;
  if (g) {
    const r = T.wayTo(g, me.x, me.z, me.h); if (!r) return false; for (let i = 0; i + 1 < r.p.length; i++) if (Math.hypot(r.p[i + 1][0] - r.p[i][0], r.p[i + 1][1] - r.p[i][1]) > .05) segs.push({ a: r.p[i], b: r.p[i + 1], w: W.ways[r.w[i]], wi: r.w[i], k: 0, d: 1 }); if (!segs.length) return false; path = draw('goal'); if (pilot.goal) pilot.way = r.p; return path.x.length > 1;
  }
  const along = Math.cos(me.h) * q.ux + Math.sin(me.h) * q.uz > 0, d = q.way[3] & F.one ? 1 : along ? 1 : -1, s = segOf(q.wi, q.k, d); segs = [{ ...s, a: [q.x, q.z] }]; return more();
}
/** A stroll is drawn a few hundred metres ahead and lengthened on the way. */
function more(): boolean {
  let l = segs.reduce((a, s) => a + Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]), 0), open = true; while (l < 420 && (open = wander())) { const s = segs[segs.length - 1]; l += Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]); } path = draw(open ? 'open' : 'dead'); at = 0; let bd = 1e9; path.x.forEach((x, i) => { const j = Math.min(path!.x.length - 1, i + 3), d = Math.hypot(x - me.x, path!.z[i] - me.z) + (Math.cos(Math.atan2(path!.z[j] - path!.z[i], path!.x[j] - x) - me.h) < 0 ? 5 : 0); if (i < 90 && d < bd) { bd = d; at = i; } }); return path.x.length > 1;
}
/** Drops what lies behind and draws the next stretch; the line under the car stays the same. */
function further() { let far = 0; while (segs.length > 2) { const s = segs[0], c = Math.hypot(s.b[0] - me.x, s.b[1] - me.z), f = (s.b[0] - me.x) * Math.cos(me.h) + (s.b[1] - me.z) * Math.sin(me.h); if (f > -25 || c < 25 || far++ > 60) break; segs.shift(); } more(); }

/** For how long the hands have been off the controls, or below nothing on them: the button that chose the way must not count as the brake. */
let still = 0;
export function start(to: { x: number; z: number; name: string } | null = null): boolean {
  if (!able()) return false; pilot.goal = to; aim = to ? T.goalOf('car', to) : null; shift = held = rest = turnT = jam = crawl = lost = recoil = tries = bias = biasT = backed = 0; free = false; still = 0; wheel0 = ask.turn ?? 0; visits.clear(); if (!plan()) { pilot.goal = null; aim = null; return false; } pilot.on = true; return true;
}
export function stop(why: Why) { if (!pilot.on) return; const n = pilot.goal?.name ?? ''; pilot.on = false; pilot.goal = null; pilot.way = null; aim = null; path = null; said.off(why, n); }
/** Everything about, seen from the car: ahead, to the right, how it is turned; for the screen inside. */
export const sight = () => { if (!pilot.on) return []; const C = Math.cos(me.h), S = Math.sin(me.h); return around().map(t => { const x = t.x - me.x, z = t.z - me.z; return { f: x * C + z * S, s: -x * S + z * C, r: t.r, h: t.h === undefined ? null : wrap(t.h - me.h) }; }).filter(t => t.f > -8 && t.f < 45 && Math.abs(t.s) < 11); };
/** Stands a while, as at a sight of the tour. */
export const linger = (s: number) => { if (pilot.on) rest = s; };
/** The tour is over: pulls up and gives the wheel back. */
export const finish = () => { if (!pilot.goal) linger(1e9); };

const steerTo = (a: number) => { ask.turn = clamp(a / .62, -1, 1); ask.x = 0; }, pedal = (v: number) => { const e = v - me.v, D = driveOf(me.ride!.kind); ask.brake = false; if (v < .2 && Math.abs(me.v) < .7) { ask.y = 0; ask.brake = true; } else if (e > 0) ask.y = clamp((Math.min(2.6, e * 1.5) + .35) / Math.min(D.acc, D.pow / Math.max(6, me.v)), 0, 1); else ask.y = e < -.25 ? clamp(e * 1.5 / 8.4, -1, -.02) : 0; };
interface Thing { x: number; z: number; r: number; vx: number; vz: number; /** one may go round it */ round: boolean; /** which way a car looks */ h?: number }
function around(): Thing[] {
  const a: Thing[] = movers(75).map(m => ({ x: m.x, z: m.z, r: m.r, vx: m.vx, vz: m.vz, h: m.h, round: m.small || jam > 3.5 && Math.hypot(m.vx, m.vz) < .3 }));
  for (const r of rides.values()) { if (r === me.ride || Math.abs(r.x - me.x) + Math.abs(r.z - me.z) > 90) continue; if (r.by?.[0] === 'n') continue; const p = spanOf(r.kind), C = Math.cos(r.h), S = Math.sin(r.h); for (const f of [p.x0 + .9, (p.x0 + p.x1) / 2, p.x1 - .9]) a.push({ x: r.x + C * f, z: r.z + S * f, r: p.w / 2, vx: 0, vz: 0, round: true }); }
  for (const p of peers.values()) { if (Math.abs(p.x - me.x) + Math.abs(p.z - me.z) > 90) continue; const C = Math.cos(p.h), S = Math.sin(p.h), car = p.mode === 2; for (const f of car ? [-1.3, 0, 1.3] : [0]) a.push({ x: p.x + C * f, z: p.z + S * f, r: car ? .95 : .4, vx: C * p.v, vz: S * p.v, round: !car || jam > 3.5 && Math.abs(p.v) < .3 }); } return a;
}
/** How fast one may go with the line moved `o` metres aside, given everybody about. */
function clear(all: Thing[], o: number, m = 1.22): { v: number; round: boolean; far: number } {
  const P = path!, n = Math.min(P.x.length - 1, at + 14 + Math.ceil(me.v * 2 + me.v * me.v / 5)), out = { v: 1e9, round: true, far: 1e9 };
  for (const t of all) { const sp = Math.hypot(t.vx, t.vz); let hit = -1, along = 0, side = false;
    for (const w of sp > .4 ? [0, 1] : [0]) for (let j = at; j <= n; j++) { const s = j - at, when = w ? Math.min(3.2, s / Math.max(2.5, me.v)) : 0, k = Math.min(P.x.length - 2, j), ux = P.x[k + 1] - P.x[k], uz = P.z[k + 1] - P.z[k], l = Math.hypot(ux, uz) || 1, dx = t.x + t.vx * when - (P.x[j] - uz / l * o), dz = t.z + t.vz * when - (P.z[j] + ux / l * o), f = (dx * ux + dz * uz) / l, a = Math.abs(-dx * uz + dz * ux) / l; const cross = w && sp > 2 && Math.abs(t.vx * ux + t.vz * uz) / l < .85 * sp; if (cross ? Math.hypot(dx, dz) < t.r + 2.1 : Math.abs(f) < .8 && a < t.r + m) { if (hit < 0 || s < hit) { hit = s; side = !!cross; along = (t.vx * ux + t.vz * uz) / l; } break; } }
    // somebody going across who will be gone by then is no reason to stop
    if (hit < 0 || !side && s0(t) < 0) continue; const gap = hit - 2.5 - t.r - 1.6, fast = Math.max(0, along), v = gap <= 0 ? Math.max(0, fast - .6) * +(fast > 1) : Math.sqrt(fast * fast + 2 * 2.8 * gap); if (v < out.v) { out.v = v; out.round = t.round; out.far = hit; } }
  if (Math.abs(o) > .1) for (let j = at; j <= Math.min(n, at + 26); j += 2) { const k = Math.min(P.x.length - 2, j), ux = P.x[k + 1] - P.x[k], uz = P.z[k + 1] - P.z[k], l = Math.hypot(ux, uz) || 1, p = { x: P.x[j] - uz / l * o, z: P.z[j] + ux / l * o }; if (collide(p, .98, groundAt(p.x, p.z, me.y + .6) + .3).hit) { const v = Math.sqrt(2 * 2.8 * Math.max(0, j - at - 4)); if (v < out.v) { out.v = v; out.round = true; out.far = j - at; } break; } }
  for (const g of barred) for (let j = at; j <= n; j++) if (Math.hypot(P.x[j] - g.x, P.z[j] - g.z) < 3) { const gap = j - at - 10; if (gap > -5) { const v = gap <= 0 ? 0 : Math.sqrt(2 * 2.8 * gap); if (v < out.v) { out.v = v; out.round = false; out.far = j - at; } } break; }
  return out;
}
const s0 = (t: Thing) => (t.x - me.x) * Math.cos(me.h) + (t.z - me.z) * Math.sin(me.h) + 1;

/** One moment at the wheel; what the hands ask for comes in `ask` and goes out changed. */
export function step(dt: number) {
  if (!pilot.on) return; if (!able()) { stop('out'); return; }
  // the hands: a turn of the wheel or the brake takes over, the pedal only hurries it
  const real = ask.turn !== null, steer = real ? Math.abs(ask.turn! - wheel0) > .14 : Math.abs(ask.x) > .25, brake = ask.brake || ask.y < -.15, hurry = ask.y > .1; if (!steer && !brake) { still += dt; if (still > .3) free = true; } else { still = Math.min(0, still) - dt; if (still < -1) free = true; } if ((steer || brake) && free) { stop(brake ? 'braked' : 'turned'); return; }
  if (rest > 1e8) { steerTo(0); pedal(0); if (Math.abs(me.v) < .3) stop('toured'); return; } if (goalNow() !== plannedFor && !plan()) { stop('stuck'); return; }
  const all = around(); if (turnT > 0) { about(dt, all); return; }
  const P = path!; { let bd = 1e9, b = at; for (let j = Math.max(0, at - 2); j < Math.min(P.x.length, at + 14); j++) { const d = Math.hypot(P.x[j] - me.x, P.z[j] - me.z); if (d < bd) { bd = d; b = j; } } at = b; if (bd > 9) { if (lost++ > 4 || !plan()) { stop('stuck'); return; } return; } if (bd < 2.5) lost = 0; }
  const left = P.x.length - 1 - at; if (P.end === 'open' && left < 160) { further(); return; }
  // the way lies behind: turn about first
  const ahead = Math.min(P.x.length - 1, at + 8), way = Math.atan2(P.z[ahead] - P.z[Math.max(0, ahead - 6)], P.x[ahead] - P.x[Math.max(0, ahead - 6)]); if (left > 10 && Math.abs(wrap(way - me.h)) > 1.95) { if (me.v > 1.2) { steerTo(0); pedal(0); return; } turnT = .01; back = false; crawl = 0; said.turning(); return; }
  if (left < 7 && P.end !== 'open' && me.v < 1.2) { if (P.end === 'dead') { if (!plan(true)) stop('stuck'); return; } if (left < 3 || me.v < .4) { if (pilot.goal) { steerTo(0); pedal(0); if (Math.abs(me.v) < .3) stop('came'); return; } } }
  // round whoever stands or walks at the side, when nobody comes the other way
  const base = Math.min(P.v[at], P.v[Math.min(P.x.length - 1, at + 1)]) * (hurry ? 1.35 : 1), now = clear(all, shift), lane0 = clear(all, 0); let want = 0;
  if (lane0.v < base * .75 && lane0.far < 34) {
    const enough = (o: number) => clear(all, o, 1.34).v > Math.max(lane0.v + 1, base * .55); for (const o of [.35, .65, .95, 1.25]) if (!want && o <= P.right[at] && enough(o)) want = o;
    if (!want && lane0.round) { const coming = all.some(t => { const h = t.vx * Math.cos(me.h) + t.vz * Math.sin(me.h); return h < -1.5 && s0(t) > 0 && s0(t) < 26 + me.v * 4; }); for (const o of [.45, .9, 1.5, 2.2, 2.9, 3.4]) { if (o > P.room[at] + (jam > 6 ? 2.7 : 0) || o > .95 && coming) break; if (enough(-o)) { want = -o; break; } } }
    if (!want && Math.abs(shift) > .3 && now.v > lane0.v) want = shift;
  }
  // against something it did not foresee: back a little, then past it on the other side
  if (jam > 2 && now.v > 2 && rest <= 0) { if (tries++ > 5) { stop('stuck'); return; } recoil = 2.4; jam = 0; bias = (tries % 2 ? -1 : 1) * (.5 + .25 * tries); biasT = 9; }
  if (recoil > 0) { recoil -= dt; steerTo(0); ask.brake = false; ask.y = recoil > .6 ? me.v > .2 ? -.8 : me.v > -1.6 ? -.7 : 0 : .5; if (all.some(t => { const f = s0(t) - 1, s = Math.abs(-(t.x - me.x) * Math.sin(me.h) + (t.z - me.z) * Math.cos(me.h)); return f < 0 && f > -5.5 && s < t.r + 1.3; })) recoil = 0; return; }
  if (biasT > 0) { biasT -= dt; if (!want) want = bias; } else if (me.v > 5) tries = 0;
  // nose to nose with somebody coming: back a little and let them by
  if (jam > 1.6 && backed < 4 && lane0.far < 8 && all.some(t => { const f = s0(t) - 1, s = Math.abs(-(t.x - me.x) * Math.sin(me.h) + (t.z - me.z) * Math.cos(me.h)); return t.h !== undefined && Math.hypot(t.vx, t.vz) < .5 && Math.cos(t.h - me.h) < (jam > 4 ? .75 : -.2) && f > 0 && f < 9 && s < 2.4; })) { backed++; recoil = 4.2; rest = 6.5; jam = 0; return; }
  if (jam > 18 && !goalNow() && !barred.length) { const q = nearestWay(me.x, me.z, 12, STREET); if (q && !(q.way[3] & F.one)) { segs = [segOf(q.wi, q.k, Math.cos(me.h) * q.ux + Math.sin(me.h) * q.uz > 0 ? 1 : -1)]; jam = 0; if (plan(true)) return; } }
  // too near to swing round it: back first
  if (want < -1.2 && shift > -.4 && lane0.far < 8 && me.v < 1) { if (backed < 2) { backed++; recoil = 3.4; return; } if (jam < 9) want = 0; } if (me.v > 7) backed = 0;
  shift += clamp(want - shift, -1, 1) * Math.min(1, dt * (me.v > .5 ? 1.5 : 3));
  let v = Math.min(base, now.v); if (Math.abs(want) > .2 || Math.abs(shift) > .5) v = Math.min(v, 5.5); if (rest > 0) { rest -= dt; v = 0; } held = v < .3 ? held + dt : 0; jam = me.v < .4 && rest <= 0 ? jam + dt : me.v > 2 ? 0 : jam; if (jam > 14 && !barred.length && now.far > 4.5) v = Math.max(v, .9); if (jam > 45) { stop('stuck'); return; }
  const L = 3.3 + Math.max(0, me.v) * .3, j = Math.min(P.x.length - 1, Math.round(at + L)), i0 = Math.max(0, j - 2), l0 = Math.hypot(P.x[j] - P.x[i0], P.z[j] - P.z[i0]) || 1, nx = -(P.z[j] - P.z[i0]) / l0, nz = (P.x[j] - P.x[i0]) / l0, dx = P.x[j] + nx * shift - me.x, dz = P.z[j] + nz * shift - me.z, t = wrap(Math.atan2(dz, dx) - me.h), D = driveOf(me.ride!.kind); steerTo(Math.atan(2 * D.wb * Math.sin(t) / Math.max(2.5, Math.hypot(dx, dz)))); if (Math.abs(t) > .7) v = Math.min(v, 3); pedal(v);
}
/** Turning about between the kerbs: ahead with the wheel hard left, back with it hard right, until the way lies ahead. */
function about(dt: number, all: Thing[]) {
  turnT += dt; const P = path!; { let bd = 1e9; for (let j = 0; j < Math.min(P.x.length, 40); j++) { const d = Math.hypot(P.x[j] - me.x, P.z[j] - me.z); if (d < bd) { bd = d; at = j; } } } const ahead = Math.min(P.x.length - 1, at + 8), way = Math.atan2(P.z[ahead] - P.z[Math.max(0, ahead - 6)], P.x[ahead] - P.x[Math.max(0, ahead - 6)]), off = Math.abs(wrap(way - me.h)); if (off < .5) { if (Math.abs(me.v) > .4) { steerTo(0); pedal(0); return; } turnT = 0; if (Math.hypot(P.x[at] - me.x, P.z[at] - me.z) > 5 && !plan()) stop('stuck'); return; } if (turnT > 50) { stop('stuck'); return; }
  const q = nearestWay(me.x, me.z, 30, w => w[0] <= 5), C = Math.cos(me.h), S = Math.sin(me.h), k = back ? -1 : 1, wide = q ? Math.max(3.1, q.way[2] / 2 + .35) : 4, off0 = (f: number) => q ? Math.abs(-(me.x + C * f - q.x) * q.uz + (me.z + S * f - q.z) * q.ux) : 0, end = k * 2.45, out = off0(end) > wide && off0(end) > off0(-end);
  crawl = Math.abs(me.v) < .12 ? crawl + dt : 0; const shut = all.some(t => { const f = ((t.x - me.x) * C + (t.z - me.z) * S) * k, s = Math.abs(-(t.x - me.x) * S + (t.z - me.z) * C); return f > 0 && f < 5.2 + t.r && s < t.r + 1.5; });
  if (out || crawl > (shut ? 6 : 1.6)) { if (Math.abs(me.v) > .3) { steerTo(-k * .6); pedal(0); return; } back = !back; crawl = 0; return; }
  steerTo(-k * .6); if (shut) { pedal(0); return; } ask.brake = false; if (k > 0) pedal(2.3); else { ask.y = me.v > .3 ? -.6 : me.v > -1.9 ? -.9 : 0; }
}
/** For the console: what it thinks now. */
export const inside = () => ({ shift, jam, turnT, end: path?.end, left: path ? path.x.length - 1 - at : 0, off: path ? Math.hypot(path.x[at] - me.x, path.z[at] - me.z) : 0, see: path ? clear(around(), shift) : null, near: around().filter(t => Math.hypot(t.x - me.x, t.z - me.z) < 14).map(t => { const C = Math.cos(me.h), S = Math.sin(me.h), x = t.x - me.x, z = t.z - me.z; return [x * C + z * S, -x * S + z * C, t.r, Math.hypot(t.vx, t.vz), t.h === undefined ? 9 : wrap(t.h - me.h)].map(v => +v.toFixed(1)).join('/'); }) });
