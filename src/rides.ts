import * as THREE from 'three';
import { Builder, V3, built, clamp, ctx, damp, hex, pane } from './core';
import { groundAt, parkTrunks, solids } from './world';
import { Pose, SIT, between, pose } from './models';
import { seatOf, shapeOf, spanOf, withDoor } from './cars';
import { drawVehicle, drawWheels, parked } from './fleet';
import { Garb, drawPerson } from './folk';
import { headlights } from './sky';

/** A car somebody can drive: the player's own, one that stood by the road, one taken from the traffic. */
export interface Ride { id: string; kind: string; tint: V3; x: number; y: number; z: number; h: number; m: THREE.Matrix4; roll: number; steer: number; tr: number; tn: number; lean: number; nose: number; by: string | null; braking: boolean }
export const rides = new Map<string, Ride>();
/** What the traffic offers: its slow cars, and what happens to the driver of one that is taken. */
export const flow = { near: (_x: number, _z: number, _r: number): Offer[] => [], take: (_id: number) => {}, /** other players nearby */ company: 0, /** the streets are closed for a race */ closed: false };
export interface Offer { id: string; kind: string; tint: V3; x: number; y: number; z: number; h: number; flow?: number }
export const newRide = (o: Offer): Ride => ({ id: o.id, kind: o.kind, tint: o.tint, x: o.x, y: o.y, z: o.z, h: o.h, m: new THREE.Matrix4(), roll: 0, steer: 0, tr: 0, tn: 0, lean: 0, nose: 0, by: null, braking: false });
const e = new THREE.Euler(), q = new THREE.Quaternion(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
/** Sets the car on the ground it stands on. */
export function settle(r: Ride, dt = 9) {
  const s = shapeOf(r.kind), b = r.kind === 'truck' ? 2.3 : (s.xf - s.xb) / 2, w = s.W / 2 - .15, C = Math.cos(r.h), S = Math.sin(r.h), g = (f: number, o: number) => groundAt(r.x + C * f - S * o, r.z + S * f + C * o, r.y + .7), a = g(b, -w), c = g(b, w), d = g(-b, -w), f = g(-b, w);
  r.tr = damp(r.tr, clamp(Math.atan2(a + d - c - f, 4 * w), -.5, .5), 14, dt); r.tn = damp(r.tn, clamp(Math.atan2(a + c - d - f, 4 * b), -.5, .5), 14, dt); r.m.compose(v.set(r.x, r.y, r.z), q.setFromEuler(e.set(r.tr - r.lean, -r.h, r.tn + r.nose, 'YZX')), one);
}
/** A car at rest is something to bump into; one on the move is not, for its own driver. */
export function rest(r: Ride, on = true) { const p = spanOf(r.kind), c = Math.cos(r.h), s = Math.sin(r.h), a: number[][] = []; if (on) { const R = p.w / 2 - .06, n = Math.max(2, Math.ceil((p.x1 - p.x0 - 2 * R) / 1.5) + 1); for (let i = 0; i < n; i++) { const f = p.x0 + R + (p.x1 - p.x0 - 2 * R) * i / (n - 1); a.push([r.x + c * f, r.z + s * f, R]); } } on ? solids.set(r.id, a) : solids.delete(r.id); }
/** Takes a car off the kerb (or puts it back), so that it is drawn and bumped into once. */
export function unpark(i: number, gone = true) { const p = parked[i]; if (!p) return; p.gone = gone; for (const t of parkTrunks[i] ?? []) t[2] = gone ? -99 : .85; }
/** The nearest car whose door is within reach of (x, z). */
export function reach(x: number, z: number): Offer | null {
  let best: Offer | null = null, bd = 1e9; const ask = (o: Offer) => { const dx = x - o.x, dz = z - o.z; if (Math.abs(dx) + Math.abs(dz) > 14) return; const c = Math.cos(o.h), s = Math.sin(o.h), p = spanOf(o.kind), f = dx * c + dz * s, l = -dx * s + dz * c, a = Math.max(0, f - p.x1, p.x0 - f), b = Math.max(0, Math.abs(l) - p.w / 2), out = Math.hypot(a, b); if (out > 1.5) return; const d = out + Math.hypot(f - seatOf(o.kind)[0], l + p.w / 2) * .25; if (d < bd) { bd = d; best = o; } };
  for (const r of rides.values()) if (!r.by && !/^u/.test(r.id)) ask(r); parked.forEach((p, i) => { if (!p.gone && Math.abs(p.x - x) < 9 && Math.abs(p.z - z) < 9) ask({ id: 'p' + i, kind: p.kind, tint: p.tint, x: p.x, y: p.m.elements[13], z: p.z, h: p.h }); }); for (const o of flow.near(x, z, 9)) ask(o); return best;
}
/** Makes a ride of what was within reach. */
export function claim(o: Offer): Ride { let r = rides.get(o.id); if (!r) { r = newRide(o); rides.set(o.id, r); if (o.id[0] === 'p') unpark(+o.id.slice(1)); if (o.flow !== undefined) flow.take(o.flow); } settle(r); return r; }
export function drop(id: string) { const r = rides.get(id); if (!r) return; rides.delete(id); solids.delete(id); if (id[0] === 'p') unpark(+id.slice(1), false); }

// ── the door beside the driver, and somebody getting in or out
interface Set { body: THREE.Mesh; glass: THREE.Mesh; door: THREE.Group; g: THREE.Group; has: boolean; tint: (t: V3) => void } const sets = new Map<string, Set>(); 
function doorSet(kind: string, k: number): Set {
  const key = kind + k, old = sets.get(key); if (old) return old; const w = withDoor(kind, k), g = new THREE.Group(), door = new THREE.Group(), tints: THREE.BufferAttribute[] = [];
  const mesh = (B: Builder, p: THREE.Object3D, clear: boolean) => { const geo = B.geometry(), a = new THREE.BufferAttribute(new Float32Array(B.count * 3).fill(1), 3); geo.setAttribute('iTint', a); if (!clear) tints.push(a); const m = new THREE.Mesh(geo, clear ? pane : built); m.castShadow = !clear; m.receiveShadow = true; m.frustumCulled = false; p.add(m); return m; };
  const body = mesh(w.body, g, false), glass = mesh(w.glass, g, true); if (w.has) { door.position.set(w.hinge[0], 0, w.hinge[1]); const d = mesh(w.door, door, false), c = mesh(w.pane, door, true); d.position.set(-w.hinge[0], 0, -w.hinge[1]); c.position.copy(d.position); } g.add(door); g.visible = false; g.matrixAutoUpdate = false; ctx.scene.add(g);
  const s: Set = { body, glass, door, g, has: w.has, tint: t => { for (const a of tints) { for (let i = 0; i < a.count; i++) a.setXYZ(i, Math.pow(t[0], 2.2), Math.pow(t[1], 2.2), Math.pow(t[2], 2.2)); a.needsUpdate = true; } } }; sets.set(key, s); if (sets.size > 6) { const [k0, o] = sets.entries().next().value!; if (o !== s && !o.g.visible) { ctx.scene.remove(o.g); o.g.traverse(m => (m as THREE.Mesh).geometry?.dispose()); sets.delete(k0); } } return s;
}
export const ACT = 1.45;
export interface Act { ride: Ride; side: number; out: boolean; t: number; set: Set; from: [number, number, number] }
/** Where one stands beside the driver's door, in the car's own measures. */
export const standAt = (kind: string, side: number): [number, number] => kind === 'bus' ? [4.2, 1.95] : [seatOf(kind)[0] + .1, side * (shapeOf(kind).W / 2 + .5)];
export function beginAct(ride: Ride, side: number, out: boolean, from: [number, number, number]): Act { const set = doorSet(ride.kind, side); set.tint(ride.tint); return { ride, side, out, t: 0, set, from }; }
const root = new THREE.Matrix4(), tm = new THREE.Matrix4(), S = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** One moment of it. Returns true when it is over; `walk` is the pose while stepping to the door. */
export function playAct(a: Act, dt: number, g: Garb, walk: (s: number, v: number) => Pose): boolean {
  a.t += dt; const p = clamp(a.t / ACT, 0, 1), u = a.out ? 1 - p : p, r = a.ride, k = a.side, seat = seatOf(r.kind), [sx, sz] = standAt(r.kind, k), hinged = a.set.has; settle(r);
  a.set.g.visible = true; a.set.g.matrix.copy(r.m); a.set.g.matrixWorldNeedsUpdate = true; a.set.door.rotation.y = -k * 1.12 * S(.12, .38, u) * (1 - S(.78, .97, u));
  // from where one stood to the door, then round and down into the seat
  const go = S(0, .3, u), sit = S(.36, .8, u), x0 = a.from[0] + (sx - a.from[0]) * go, z0 = a.from[1] + (sz - a.from[1]) * go, x = x0 + (seat[0] - x0) * sit, z = z0 + (seat[2] - z0) * sit, face = Math.atan2(-k, .25), turn = u < .3 ? a.from[2] + wrapTo(face - a.from[2]) * S(.1, .3, u) : face * (1 - S(.4, .78, u)); const ground = groundAt(r.x + Math.cos(r.h) * sx - Math.sin(r.h) * sz, r.z + Math.sin(r.h) * sx + Math.cos(r.h) * sz, r.y + .7) - r.y;
  if (r.kind !== 'bus' || u < .5) { root.copy(r.m).multiply(tm.makeRotationY(-turn).setPosition(x, ground * (1 - sit) + seat[1] * sit + Math.sin(sit * Math.PI) * .06, z)); const w = go > 0 && go < 1 ? walk(a.t * 2.2, 1.2) : walk(0, 0), P = between(w, SIT, sit); if (sit > 0 && sit < 1) { const n = Math.sin(sit * Math.PI); P.lean = (P.lean ?? 0) + n * .5; P.tr = (P.tr ?? 0) + n * .5; P.sr = (P.sr ?? 0) + n * .5; P.ul = (P.ul ?? 0) + n * .5; } drawPerson(P, root, g); }
  drawWheels(r.kind, r.m, r.roll, r.steer); void hinged; return p >= 1;
}
const wrapTo = (d: number) => Math.atan2(Math.sin(d), Math.cos(d));
/** All cars that are nobody's traffic, but the one whose door is open and the one seen from within. */
export function drawRides(eye: THREE.Vector3, hide: string | null, sitter: (r: Ride) => Garb | null, busy: globalThis.Set<string>) { for (const r of rides.values()) { if (r.id === hide || busy.has(r.id)) { if (r.by) { const p = spanOf(r.kind); headlights(r.m, p.x1, .7, p.w / 2 - .3, p.x0, 0, false); } continue; } const d = Math.hypot(r.x - eye.x, r.z - eye.z); if (d > 420) continue; drawVehicle(r.kind, r.m, r.tint, d, r.roll, r.steer, false, r.by ? r.braking ? -32 : -16 : r.id === 'me' ? 0 : 16, r.by === 'me'); const g = r.by ? sitter(r) : null; if (g && d < 60) { const s = seatOf(r.kind); drawPerson({ ...SIT }, root.copy(r.m).multiply(tm.makeTranslation(s[0], s[1], s[2])), g); } } }
void [pose, hex];
