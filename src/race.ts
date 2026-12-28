import * as THREE from 'three';
import { clamp, ctx, damp, hex, wrap } from './core';
import { groundAt, posts } from './world';
import { now as air } from './sky';
import { ask, crowd, driveOf, events, holdOf, look, me, place, tuning } from './player';
import { Ride, drop, newRide, rides, settle } from './rides';
import { CARCS } from './look';
import { Garb, garbOf } from './folk';
import { asLook } from './look';
import { spanOf } from './cars';
import { goesBy } from './audio';
import type { Peer } from './net';
import type { Track } from './tracks';
import { COUNTDOWN, RACERS } from './tracks';
import { Course, along, courseOf, heading, idx, paceOf, spotOn } from './course';
import { Rush, flowOn, rushOf, showRush, weave } from './rush';

/** One race from the grid to the finish: the clock, the checkpoints, the rivals, and what of it stands on the road. The screens are in racing.ts. */
export interface Foe { no: number; ride: Ride; garb: Garb; s: number; v: number; o: number; lane: number; skill: number; done: number; roll: number }
/** A friend in the same race; `done` comes from the server, below zero for one who gave up. */
export interface Mate { peer: Peer | null; id: number; name: string; s: number; done: number }
export interface Best { ms: number; marks: number[] }
export interface Run { t: Track; c: Course; kind: string; /** how well everybody here holds the road */ hold: number; net: boolean; ms: number; s: number; goal: number; next: number; of: number; marks: number[]; best: Best | null; done: number; over: number; missed: boolean; wrong: number; slot: number; foes: Foe[]; mates: Mate[]; pace: number[]; laps: number[]; /** how far from the middle of the road the unseen walls stand, at every step; null without them */ wall: number[] | null; /** the cars on the track besides the racers */ rush: Rush | null }
export let run: Run | null = null;
export const on = { tick: (_n: number) => {}, mark: (_ahead: number | null, _lap: number) => {}, missed: () => {}, end: () => {} };

const ds = (c: Course) => c.len / c.n, SIDE = 7.4, STOP = 8.4, HOLD = .74;
/** Where the k-th checkpoint of the race stands, counted from the first line over all laps, in steps. */
export const markAt = (r: Run, k: number) => { const m = r.c.gates.length - 1; return k <= 0 ? r.c.start : r.c.gates[(k - 1) % m + 1].i + Math.floor((k - 1) / m) * r.c.n; };
export const lapOf = (r: Run) => Math.min(r.t.laps, Math.floor((Math.max(1, r.next) - 1) / (r.c.gates.length - 1)) + 1);
/** Two and two behind the line. */
function grid(c: Course, k: number) { const s = c.start - (7 + (k >> 1) * 8.5 + (k & 1) * 3) / ds(c), i = idx(c, Math.round(s)), h = heading(c, i), o = Math.min(1.75, c.w[i] - 1.3) * (k & 1 ? -1 : 1); return { s, x: c.x[i] - Math.sin(h) * o, z: c.z[i] + Math.cos(h) * o, y: c.y[i], h, o }; }
const put = (x: number, y: number, z: number, h: number) => { place(x, z, h, 'car'); me.y = groundAt(x, z, y + 1.2); };

/** Lines everybody up. `many` of the town's own drivers take part, `rivals` is how good they are, 1 to 3; `mates` are the others of a common race, `slot` the own place on the grid. */
export function line(t: Track, kind: string, best: Best | null, rivals: number, many: number, mates: Mate[] | null, slot: number, walled: boolean, flow = 0) {
  quit(); posts.stop = !walled; tuning.same = !!mates; const c = courseOf(t), D = driveOf(kind), hold = holdOf(kind), n = mates ? 0 : clamp(many, 0, RACERS - 1), m = c.gates.length - 1; const own = mates ? slot : n;
  run = { t, c, kind, hold, net: !!mates, ms: -COUNTDOWN, s: c.start, goal: c.start + (c.loop ? c.n * t.laps : c.end - c.start), next: 1, of: m * t.laps, marks: [], best, done: 0, over: 0, missed: false, wrong: 0, slot: own, foes: [], mates: mates ?? [], pace: paceOf(c, SIDE * hold * air.grip * HOLD, STOP * Math.max(1, hold) * air.grip * .82, D.top), laps: [], wall: walled ? wallOf(c) : null, rush: rushOf(t, c, flow) };
  for (let i = 0; i < n; i++) { const g = grid(c, i), id = 'r' + i, ride = newRide({ id, kind, tint: hex(CARCS[(look.carC + 2 + i * 2) % CARCS.length]), x: g.x, y: g.y, z: g.z, h: g.h }); ride.by = 'race'; rides.set(id, ride); settle(ride); run.foes.push({ no: i, ride, garb: garbOf(asLook({ sex: i === 1 ? 'f' : 'm', coat: i * 2 + 1 })), s: g.s, v: 0, o: 0, lane: g.o, skill: [0, .76, .88, .99][rivals] * (1 - i * .025), done: 0, roll: 0 }); }
  const g = grid(c, own); put(g.x, g.y, g.z, g.h); me.v = 0; run.s = g.s; for (const f of run.foes) f.o = side(c, f.ride.x, f.ride.z, f.s); furnish(c);
}
/** Where the unseen walls stand: a little beyond the edge of the asphalt, wider at the bends, and never narrowing at once. */
function wallOf(c: Course): number[] {
  const k = ds(c), at = c.w.map((w, i) => { let b = 0; for (let j = -5; j <= 5; j++) b = Math.max(b, Math.abs(c.bend[idx(c, i + j)])); return w + .6 + 1.4 * clamp((b - .02) / .03, 0, 1); });
  return at.map((_, i) => { let m = 0; for (let j = -14; j <= 14; j++) m = Math.max(m, at[idx(c, i + j)] - Math.abs(j) * k * .1); return m; });
}
/** Keeps the whole car, nose and tail too, on the track, short of the posts and trees beside it: it slides along the wall and loses a little speed, and its nose turns along the road. */
let bumped = 0;
function keep(r: Run, from: number, to: number, dt: number) {
  bumped -= dt; if (!r.wall) return; const c = r.c, q = along(c, me.x, me.z, from, to), i = Math.floor(q.s), f = q.s - i, a = idx(c, i), b = idx(c, i + 1), edge = r.wall[a] + (r.wall[b] - r.wall[a]) * f; if (q.d < .05) return;
  const px = c.x[a] + (c.x[b] - c.x[a]) * f, pz = c.z[a] + (c.z[b] - c.z[a]) * f, nx = (me.x - px) / q.d, nz = (me.z - pz) / q.d, on = Math.abs(Math.cos(me.h) * nx + Math.sin(me.h) * nz), lim = Math.max(.3, edge - on * 2.3 - Math.sqrt(1 - Math.min(1, on * on)) * .95); if (q.d <= lim) return;
  // no farther out than it is, and back inside gently, for at a sharp bend the wall may come from the side at once
  const forward = Math.cos(me.h)*nx + Math.sin(me.h)*nz;
  const across = Math.cos(me.h)*nz - Math.sin(me.h)*nx;
  const closing = me.v*forward + me.side*across;
  const back = Math.min(q.d - lim, (Math.max(0, closing) + 4) * dt);
  me.x -= nx * back; me.z -= nz * back;
  if (closing <= 0) return;
  if (closing > 2.5 && bumped < 0) { events.hit(Math.min(3, closing * .25)); bumped = .5; }
  // Remove outward slip. Keep the existing gentle steering assist along the barrier.
  const out = closing / Math.max(.01, Math.hypot(me.v, me.side));
  if (across * me.side > 0) me.side -= Math.sign(me.side)*Math.min(Math.abs(me.side), closing*Math.abs(across));
  const l = Math.hypot(c.x[b] - c.x[a], c.z[b] - c.z[a]) || 1, onto = ((c.x[b] - c.x[a]) * nx + (c.z[b] - c.z[a]) * nz) / l; if (Math.abs(onto) > .6) { me.v = me.side = 0; return; } // the end of the stretch that may be driven, not its side
  const way = Math.atan2(c.z[b] - c.z[a], c.x[b] - c.x[a]), turn = Math.cos(way - me.h) < -.5 ? way + Math.PI : way; me.h = wrap(me.h + wrap(turn - me.h) * Math.min(1, dt * 7)); me.v *= Math.max(0, 1 - out * out * dt * 5 - dt * .25);
}
/** How far to the right of the driving line somebody is. */
const side = (c: Course, x: number, z: number, s: number) => { const p = spotOn(c, s), h = p.h; return -(x - p.x) * Math.sin(h) + (z - p.z) * Math.cos(h); };
export function quit() { tuning.same = false; if (!run) return; for (const f of run.foes) drop(f.ride.id); run = null; posts.stop = true; bare(); }
/** Back to the last checkpoint, standing, with the road ahead. */
export function again() { const r = run; if (!r || r.done || r.ms < 0) return; const s = Math.max(markAt(r, r.next - 1), r.c.start) + 1, i = idx(r.c, s); put(r.c.lx[i], r.c.y[i], r.c.lz[i], heading(r.c, i)); r.s = s; r.missed = false; r.wrong = 0; }
/** The hands are held on the grid, and the car rolls out after the finish. */
export function hold() { const r = run; if (!r) return; if (r.ms < 0) { ask.y = 0; ask.brake = true; ask.x = 0; ask.turn = null; } else if (r.done) { const cap = r.c.loop ? 13 : 24; pilot(cap, r.c.loop ? 260 : 130); } }
/** Drives by itself along the line: after the finish, and in the tests. */
export function pilot(cap = 1e9, stop = 0) {
  ask.turn = null; const r = run!, c = r.c, D = driveOf(r.kind), k = ds(c), i = idx(c, Math.round(r.s)), h = heading(c, i), off = -(c.lx[i] - c.x[i]) * Math.sin(h) + (c.lz[i] - c.z[i]) * Math.cos(h), room = Math.max(.3, c.w[i] - .8), at = side(c, me.x, me.z, r.s), w = r.rush ? weave(r.rush, c, r.s, at, me.v, 0, -room - off, room - off, STOP * Math.max(1, r.hold) * air.grip, 2.2) : { o: 0, v: 1e9 }, p = spotOn(c, r.s + (4 + me.v * .55) / k, w.o), dx = p.x - me.x, dz = p.z - me.z, turn = wrap(Math.atan2(dz, dx) - me.h), l = Math.hypot(dx, dz), need = Math.atan(2 * D.wb * Math.sin(turn) / Math.max(3, l)), lim = Math.min(.6, SIDE * air.grip * r.hold * D.wb / Math.max(4, me.v * me.v)); ask.x = clamp(need / lim, -1, 1); ask.brake = false;
  const aside = Math.abs(at - w.o) - (w.o ? 2.5 : 0); let v = Math.min(cap, w.v, r.pace[idx(c, Math.round(r.s + me.v * .15 / k))], Math.sqrt(SIDE * r.hold * air.grip * .8 * Math.max(3, l) / Math.max(.001, 2 * Math.abs(Math.sin(turn)))), aside > 1.5 ? Math.max(7, me.v - (aside - 1.5) * 4) : 1e9); if (stop) v = Math.min(v, Math.sqrt(Math.max(0, 2 * 4 * (stop - (r.s - r.goal) * k)))); if (v < .8) { ask.y = 0; ask.brake = true; } else ask.y = me.v < v - .4 ? 1 : me.v > v + .8 ? -1 : 0;
}

/** One moment of the race; `ms` is the common clock when friends race, otherwise the time runs only while the game does. */
export function step(dt: number, ms: number | null) {
  const r = run; if (!r) return; const c = r.c, k = ds(c), was = r.ms; r.ms = ms ?? r.ms + dt * 1000; for (const n of [3000, 2000, 1000, 0]) if (was < -n && r.ms >= -n) on.tick(n / 1000); if (r.rush) flowOn(r.rush, dt, r.ms, r.foes.map(f => ({ x: f.ride.x, z: f.ride.z, h: f.ride.h, v: f.v })));
  const lo = markAt(r, r.next - 1), hi = r.done ? r.goal + 90 : markAt(r, r.next); if (r.ms >= 0) keep(r, lo - 20, hi + (r.done ? 0 : 16), dt); const q = along(c, me.x, me.z, lo - 20, hi + (r.done ? 0 : 16)); r.s = q.s;
  if (r.ms >= 0 && !r.done) {
    const g = c.gates[(r.next - 1) % (c.gates.length - 1) + 1], C = Math.cos(g.h), S = Math.sin(g.h), dx = me.x - g.x, dz = me.z - g.z, f = dx * C + dz * S, l = Math.abs(-dx * S + dz * C); const near = r.s > hi - 40;
    if (near && f >= -1.5 && f < 26 && l < g.w + 4.5) pass(r); else { const m = near && r.s > hi + 9; if (m && !r.missed) { r.missed = true; on.missed(); } else if (!m && r.s < hi - 3) r.missed = false; }
    const back = me.v > 4 && Math.cos(me.h - heading(c, r.s)) < -.35 && q.d < 30; r.wrong = back ? r.wrong + dt : 0;
  }
  if (r.done) r.over += dt; if (r.ms >= 0) for (const f of r.foes) drive(r, f, dt); for (const f of r.foes) { f.ride.roll = f.roll; settle(f.ride, dt); }
  for (const m of r.mates) if (m.peer) { const p = m.peer, w = along(c, p.x, p.z, m.s - 60, m.s + 75); if (w.d < 60) m.s = w.s; }
  draw(r);
}
function pass(r: Run) {
  const c = r.c, m = c.gates.length - 1, k = r.next, i = k - 1; r.marks.push(Math.round(r.ms)); r.missed = false; const ahead = r.best && r.best.marks.length === r.of ? r.marks[i] - r.best.marks[i] : null, end = k === r.of; if (k % m === 0) r.laps.push(r.marks[i] - (k > m ? r.marks[i - m] : 0)); r.next = Math.min(r.of, k + 1);
  if (end) { r.done = r.marks[i]; on.end(); } else on.mark(ahead, k % m === 0 ? k / m : 0);
}
/** One of the town's own drivers: goes by the same line and the same rules of grip, looks for a way past whoever is slower, and waits a little for a player left behind. */
function drive(r: Run, f: Foe, dt: number) {
  const c = r.c, k = ds(c), D = driveOf(r.kind), i = idx(c, Math.round(f.s + f.v * .15 / k)), gap = (r.s - f.s) * k, ease = r.done ? 1 : 1 + clamp(gap / 1500, -.09, .07); let v = Math.min(r.pace[i] * Math.min(1.02, f.skill * ease), D.top * (.86 + f.skill * .14)), want = f.lane * clamp(1 - Math.abs(c.bend[i]) * 45, 0, 1) * clamp((f.s - c.start) / 60, .5, 1);
  if (f.done) { const past = (f.s - r.goal) * k, room = (c.loop ? 300 : 150) - f.no * 14 - past; v = Math.min(v, c.loop ? 16 : 26, Math.sqrt(Math.max(0, 8 * room))); }
  const others = [{ s: r.s, o: side(c, me.x, me.z, r.s), v: me.v }, ...r.foes.filter(o => o !== f)]; for (const o of others) { const d = (o.s - f.s) * k, a = o.o - f.o; if (d > 0 && d < 8 + Math.max(0, f.v - o.v) * 1.3 && Math.abs(a) < 2.3) { want = o.o + (o.o > .1 ? -2.5 : o.o < -.1 ? 2.5 : f.no % 2 ? 2.5 : -2.5); if (d < 7.5 && Math.abs(a) < 1.9) v = Math.min(v, Math.max(0, o.v - .5)); } else if (Math.abs(d) < 4.6 && Math.abs(a) < 2.15) want = f.o - Math.sign(a || 1) * 2; }
  // never off the asphalt
  const mid = idx(c, Math.round(f.s)), h = heading(c, mid), off = -(c.lx[mid] - c.x[mid]) * Math.sin(h) + (c.lz[mid] - c.z[mid]) * Math.cos(h), edge = Math.max(.3, c.w[mid] - 1.05); want = clamp(want, -edge - off, edge - off);
  if (r.rush) { const w = weave(r.rush, c, f.s, f.o, f.v, want, -edge - off, edge - off, STOP * Math.max(1, r.hold) * air.grip); want = w.o; v = Math.min(v, w.v); }
  const pull = D.pull * Math.min(D.acc * air.grip, D.pow / Math.max(6, f.v)) * (.9 + f.skill * .1) - .12 - .0009 * f.v * f.v; f.v = Math.max(0, f.v + clamp(v - f.v, -STOP * Math.max(1, r.hold) * air.grip * dt, pull * dt)); const o0 = f.o; f.o += clamp(want - f.o, -1, 1) * Math.min(1, f.v / 6) * 2.6 * dt; f.s += f.v * dt / k; f.roll += f.v * dt;
  if (!f.done && f.s >= r.goal) f.done = Math.round(r.ms); const p = spotOn(c, f.s, f.o), R = f.ride; R.x = p.x; R.z = p.z; R.y = groundAt(p.x, p.z, p.y + 1.2); R.h = p.h + (f.v > 2 ? Math.atan((f.o - o0) / Math.max(.01, f.v * dt)) * .6 : 0); R.steer = damp(R.steer, clamp(Math.atan(c.bend[mid] * D.wb) * 1.2, -.5, .5), 8, dt); R.lean = clamp(f.v * f.v * c.bend[mid] * .0045, -.05, .05); R.braking = v < f.v - 1;
}
/** Rivals are solid: told to the player's own bumper after the traffic has begun its list. Friends are not: what one sees of them is half a second old. */
export function solid() { const r = run; if (!r) return; if (r.rush) showRush(r.rush); const eye = ctx.camera.position, a = me.h + me.yaw; for (const f of r.foes) { const R = f.ride, d = Math.hypot(R.x - me.x, R.z - me.z); if (d < 60) goesBy(d, -(R.x - eye.x) * Math.sin(a) + (R.z - eye.z) * Math.cos(a), f.v); if (d > 14) continue; const p = spanOf(R.kind), C = Math.cos(R.h), S = Math.sin(R.h), v = f.v * Math.cos(R.h - me.h); for (const o of [p.x0 + .9, (p.x0 + p.x1) / 2, p.x1 - .9]) crowd.push([R.x + C * o, R.z + S * o, p.w / 2 - .15, v]); } }
export const driver = (r: Ride): Garb | null => run?.foes.find(f => f.ride === r)?.garb ?? null;
export const racing = (p: Peer) => !!run?.net && run.mates.some(m => m.peer === p);

export interface Row { name: string; no: number; me: boolean; s: number; done: number }
/** Who is where: those who finished by their time, the rest by how far they have come. */
export function order(r: Run): Row[] {
  const a: Row[] = [{ name: '', no: -1, me: true, s: r.missed ? markAt(r, r.next) : r.s, done: r.done }, ...r.foes.map(f => ({ name: '', no: f.no, me: false, s: f.s, done: f.done })), ...r.mates.map(m => ({ name: m.name, no: -1, me: false, s: m.s + (m.peer ? Math.max(0, m.peer.v) * .5 / ds(r.c) : 0), done: m.done }))];
  return a.sort((p, q) => { const x = p.done > 0 ? 0 : p.done < 0 ? 2 : 1, y = q.done > 0 ? 0 : q.done < 0 ? 2 : 1; return x - y || (x === 0 ? p.done - q.done : q.s - p.s); });
}
/** Seconds between two on the track at the speed of the one behind. */
export const gapTo = (r: Run, s: number) => (s - r.s) * ds(r.c) / Math.max(12, me.v);

// ── what stands on the road: the coloured driving line, checkpoints, arches and boards
const LINE = 38; let kit: { line: THREE.InstancedMesh; marks: Mark[]; arch: THREE.Group; sign: CanvasRenderingContext2D; tex: THREE.CanvasTexture; word: string; left: THREE.InstancedMesh; right: THREE.InstancedMesh; paint: THREE.MeshBasicMaterial[] } | null = null;
interface Mark { g: THREE.Group; posts: THREE.Mesh[]; veil: THREE.Mesh; mat: THREE.ShaderMaterial; glow: THREE.MeshBasicMaterial } const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e4 = new THREE.Euler(), v4 = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), col = new THREE.Color();
export const words = { start: 'START', finish: 'FINISH' };
function boardPic() { const c = document.createElement('canvas'); c.width = 192; c.height = 128; const g = c.getContext('2d')!; g.fillStyle = '#c8402f'; g.fillRect(0, 0, 192, 128); g.fillStyle = '#fff'; for (const x of [26, 100]) { g.beginPath(); g.moveTo(x, 16); g.lineTo(x + 28, 16); g.lineTo(x + 66, 64); g.lineTo(x + 28, 112); g.lineTo(x, 112); g.lineTo(x + 38, 64); g.closePath(); g.fill(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
function build() {
  const s = new THREE.Shape(); s.moveTo(1.5, 0); s.lineTo(.2, .95); s.lineTo(-1.1, .95); s.lineTo(.2, 0); s.lineTo(-1.1, -.95); s.lineTo(.2, -.95); s.closePath(); const g = new THREE.ShapeGeometry(s); g.rotateX(-Math.PI / 2);
  const line = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ transparent: true, opacity: .8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, side: THREE.DoubleSide }), LINE); line.frustumCulled = false; line.renderOrder = 3; for (let i = 0; i < LINE; i++) line.setColorAt(i, col.set(0xffffff));
  const post = new THREE.CylinderGeometry(.13, .2, 4.6, 10); post.translate(0, 2.3, 0); const flag = new THREE.PlaneGeometry(1, 2.7); flag.translate(.58, 3.1, 0);
  const mark = (): Mark => { const g = new THREE.Group(), glow = new THREE.MeshBasicMaterial({ color: 0xffb02e, side: THREE.DoubleSide }), mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, k: { value: 1 } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }', fragmentShader: 'uniform float t, k; varying vec2 u; void main(){ float e = pow(abs(u.x-.5)*2., 3.); float a = pow(1.-u.y, 2.)*(.30+.55*e)*(.8+.2*sin(u.y*34.-t*5.)); gl_FragColor = vec4(vec3(1.,.66,.12)*(.7+.3*k), a*k); }' }), v = new THREE.PlaneGeometry(1, 4.4); v.translate(0, 2.2, 0); const veil = new THREE.Mesh(v, mat); veil.renderOrder = 4; const posts = [1, -1].map(k => { const p = new THREE.Mesh(post, glow), f = new THREE.Mesh(flag, glow); p.position.z = k; p.add(f); g.add(p); return p; }); g.add(veil); g.visible = false; ctx.scene.add(g); return { g, posts, veil, mat, glow }; };
  const c = document.createElement('canvas'); c.width = 1024; c.height = 160; const sign = c.getContext('2d')!, tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; const arch = new THREE.Group(), face = new THREE.MeshBasicMaterial({ map: tex }), leg = new THREE.MeshBasicMaterial({ color: 0x1d4a86 }); for (const k of [1, -1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.55, 6.6, .55), leg); p.position.set(0, 3.3, k); p.name = 'leg'; arch.add(p); } for (const k of [1, -1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(1, 1.5), face); p.position.set(k * .3, 5.9, 0); p.rotation.y = k * Math.PI / 2; p.name = 'face'; arch.add(p); } const top = new THREE.Mesh(new THREE.BoxGeometry(.58, 1.52, 1), leg); top.position.y = 5.9; top.name = 'top'; arch.add(top); arch.visible = false; ctx.scene.add(arch);
  const pic = boardPic(), pane = (m: boolean) => { const p = new THREE.PlaneGeometry(1.9, 1.25); p.rotateY(-Math.PI / 2); p.translate(0, 1.25, 0); if (m) { const u = p.getAttribute('uv'); for (let i = 0; i < u.count; i++) u.setX(i, 1 - u.getX(i)); } return p; }, wood = new THREE.MeshBasicMaterial({ map: pic, side: THREE.DoubleSide }); const right = new THREE.InstancedMesh(pane(false), wood, 160), left = new THREE.InstancedMesh(pane(true), wood, 160); right.frustumCulled = left.frustumCulled = false; ctx.scene.add(line, left, right);
  kit = { line, marks: [mark(), mark()], arch, sign, tex, word: '', left, right, paint: [face, leg, wood] };
}
function furnish(c: Course) { if (!kit) build(); const K = kit!; let l = 0, r = 0; for (const b of c.boards) { m4.compose(v4.set(b.x, b.y, b.z), q4.setFromEuler(e4.set(0, -b.h, 0)), one); if (b.side > 0 && r < 160) K.right.setMatrixAt(r++, m4); else if (b.side < 0 && l < 160) K.left.setMatrixAt(l++, m4); } K.left.count = l; K.right.count = r; K.left.instanceMatrix.needsUpdate = K.right.instanceMatrix.needsUpdate = true; K.left.visible = K.right.visible = true; }
function bare() { if (!kit) return; kit.line.visible = kit.left.visible = kit.right.visible = kit.arch.visible = false; for (const m of kit.marks) m.g.visible = false; }
/** The word over the road, white on enamel blue, with chequers at its ends. */
function letter(w: string) { const K = kit!; if (K.word === w) return; K.word = w; const g = K.sign; g.fillStyle = '#1d4a86'; g.fillRect(0, 0, 1024, 160); for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) for (const x of [i * 40, 984 - i * 40]) { g.fillStyle = (i + j) % 2 ? '#fff' : '#1c2a36'; g.fillRect(x, j * 40, 40, 40); } g.font = '700 118px "Onest Variable", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(w, 512, 86, 510); K.tex.needsUpdate = true; }
function draw(r: Run) {
  const K = kit!, c = r.c, t = performance.now() / 1000, dim = 1 - .4 * air.dark, k = ds(c); K.paint[0].color.setScalar(dim); K.paint[1].color.set(0x1d4a86).multiplyScalar(dim); K.paint[2].color.setScalar(dim);
  // the line: blue where the car may go faster, amber where it is time to lift, red where to brake
  let n = 0; const brake = STOP * Math.max(1, r.hold) * air.grip * .82, i0 = Math.ceil(r.s / 2) * 2, reach = clamp(12 + me.v * .75, 16, LINE); if (!r.done) for (let i = i0; n < reach && i < r.goal + (c.loop ? 0 : 8); i += 2) { const a = idx(c, i), d = (i - r.s) * k; if (d < 2.5) continue; const can = Math.sqrt(r.pace[a] ** 2 + 2 * brake * Math.max(0, d - me.v * .25)), q = me.v / Math.max(1, can), h = heading(c, i), b = idx(c, i + 1); e4.set(0, -h, Math.atan2(c.y[b] - c.y[a], k), 'YZX'); m4.compose(v4.set(c.lx[a], c.y[a] + .1, c.lz[a]), q4.setFromEuler(e4), one); K.line.setMatrixAt(n, m4); if (q > 1.03) col.setRGB(1, .06, .03); else if (q > .9) col.setRGB(1, .5, .02); else col.setRGB(.03, .36, 1); K.line.setColorAt(n, col.multiplyScalar(dim)); n++; }
  K.line.visible = n > 0; K.line.count = n; K.line.instanceMatrix.needsUpdate = true; K.line.instanceColor!.needsUpdate = true;
  const m = c.gates.length - 1; let arch = r.ms < 1500 ? c.gates[0] : null; K.marks.forEach((M, j) => { const no = r.next + j, show = !r.done && no <= r.of; M.g.visible = show; if (!show) return; const g = c.gates[(no - 1) % m + 1]; if (g.i === c.end && no === r.of || g.i === c.end && c.loop) arch = j === 0 || !arch ? g : arch; M.g.position.set(g.x, g.y, g.z); M.g.rotation.y = -g.h; const w = g.w + 1.1; M.posts.forEach((p, q) => { const s = q ? -1 : 1; p.position.z = s * w; p.rotation.y = -s * Math.PI / 2; }); M.veil.rotation.y = Math.PI / 2; M.veil.scale.x = 2 * w; M.mat.uniforms.t.value = t; M.mat.uniforms.k.value = (j ? .35 : 1) * (1 - .45 * air.dark) * clamp((Math.hypot(g.x - ctx.camera.position.x, g.z - ctx.camera.position.z) - 5) / 20, 0, 1); M.glow.color.setRGB(1, .43, .03).multiplyScalar(dim * (j ? .45 : 1)); });
  if (r.done) arch = c.gates[m]; K.arch.visible = !!arch; if (arch) { const g = arch, w = g.w + 1.6; letter(r.ms < 1500 && !r.marks.length ? words.start : words.finish); K.arch.position.set(g.x, g.y - .1, g.z); K.arch.rotation.y = -g.h; let q = 1; for (const o of K.arch.children) { if (o.name === 'leg') { o.position.z = q * w; q = -q; } else if (o.name === 'face') o.scale.x = 2 * w; else o.scale.z = 2 * w; } }
}
/** For the maps: the track as a line, coarse enough to be drawn every frame. */
const flat = new Map<string, [number, number][]>(); export function pathOf(c: Course) { let p = flat.get(c.t.id); if (!p) { p = []; for (let i = c.loop ? 0 : c.start; i < (c.loop ? c.n : c.end); i += 5) p.push([c.lx[i], c.lz[i]]); if (c.loop) p.push(p[0]); flat.set(c.t.id, p); } return p; }
