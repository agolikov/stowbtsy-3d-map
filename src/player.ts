import * as THREE from 'three';
import { Builder, U, V3, clamp, ctx, damp, hex, lerp, wrap, built } from './core';
import { W, posts, collide, deckAt, groundAt, heightAt, insideOf, streetSpot, surfaceAt, waterAt, Surface } from './world';
import { buildTraces, breakTrail, footprint, showTraces, wheelTrail } from './traces';
import { HELPFOE, drive, impact, suspension } from './handling';
import { chest } from './upholstery';
import { BikeStyle, GRIP, PARTS, Pose, SIT, bikeBars, bikeFrame, barTurn, bikeWheel, crank, fist, geoOf, pose, sharpest, sleeve, wristOf } from './models';
import { alight, cockpit, dash, deck, lights, rim, themeOf } from './cabin';
import { tractorDesk } from './machines';
import { carBody, seatOf, seats, shapeOf, spanOf, vehicle } from './cars';
import { ACT, Act, Offer, Ride, beginAct, claim, drawRides, drop, newRide, playAct, reach, rest, rides, settle, standAt } from './rides';
import { Garb, bikeTint, garbOf, partTint } from './folk';
import { CARCS, Look, asLook } from './look';
import { lens } from './stage';
import { cabin, now as air } from './sky';
import { t } from './i18n';
import { Bar, barNear, behind, feetAt, hangPose } from './pullups';

export type Mode = 'foot' | 'bike' | 'car';
export const keys = new Set<string>();
/** What the hands ask for: keyboard, touch and gamepad end up here. */
export const ask = { x: 0, y: 0, run: false, brake: false, /** the eyes look behind for as long as the key is held */ back: false, lookX: 0, lookY: 0, /** the eyes come back by themselves only after a gamepad's stick; a mouse or a finger leaves them where they are */ spring: false, /** where a real steering wheel stands, -1 to 1: the front wheels follow it at once */ turn: null as number | null };
export const me = { mode: 'foot' as Mode, x: 0, y: 0, z: 0, h: 0, v: 0, vy: 0, side: 0, yaw: 0, pitch: 0, steer: 0, lean: 0, first: true, surface: 'asphalt' as Surface, air: false, dist: 0, bump: 0, roll: 0, nose: 0, gear: 0, rev: 0, step: 0, moved: 0, ride: null as Ride | null, leaving: false, hang: null as Hang | null };
/** Where the eye is in a car: the driver's seat, over the bonnet, at the bumper, behind the car, far behind it. On foot and on two wheels there are only two, `me.first`. */
export const EYES = ['seat', 'glass', 'hood', 'bumper', 'behind', 'far'] as const; export const eye = { car: 0, /** which of them it is */ get at() { return EYES[eye.car]; } };
/** The bonnet's own height a little before the windscreen, and the place over it. */
const hoodOf = (kind: string): [number, number] => { const s = shapeOf(kind), p = spanOf(kind); if (kind === 'bus' || kind === 'truck' || kind === 'van') return [p.x1 + .06, kind === 'van' ? 1.55 : 1.9]; if (kind === 'tractor') return [1.25, s.belt + .32]; const x = s.cab[3] - .08, l = s.line; let i = 1; while (i < l.length - 1 && l[i][0] < x) i++; const k = (x - l[i - 1][0]) / (l[i][0] - l[i - 1][0]); return [x, l[i - 1][1] + (l[i][1] - l[i - 1][1]) * k + .33]; };
/** Hanging from a bar: how far up, how many times the chin was over it, and how much strength the arms have left. `t` runs while the hands reach for it. */
export interface Hang { bar: Bar; k: number; n: number; up: boolean; force: number; pull: number; t: number; x: number; y: number; z: number; /** the view before, own eyes or from outside: on the bar one is seen from the side */ first: boolean }
export const events = { hit: (_: number) => {}, step: (_: Surface, _r: boolean) => {}, edge: () => {}, wet: () => {}, door: (_open: boolean) => {}, out: () => {}, /** a pull-up done, or the hands let go because the arms are tired */ pull: (_n: number, _tired: boolean) => {} };
const GLOVE = hex(0x2c2a2a), OWN = 'me', moto = () => look.bike === 'moto';
/** Where the bicycle was left. */
export const left = { bike: { x: 0, z: 0, h: 0, y: 0, out: false } };
/** The player's own car, wherever it stands. */
export const ownCar = () => rides.get(OWN) ?? null;

let bike: THREE.Group, bars: THREE.Group, wheelF: THREE.Object3D, wheelB: THREE.Object3D, pedals: THREE.Object3D, hands: THREE.Object3D, body: Record<string, THREE.Mesh[]> = {}, bodyG: THREE.Group, screen: CanvasRenderingContext2D, screenT: THREE.CanvasTexture, ghost: THREE.MeshStandardMaterial;
export let look: Look = asLook(null); export let garb: Garb = garbOf(look); let built0 = false;
/** Everything that is only the player's: own bicycle, own hands, own body. */
export function buildPlayer() {
  buildTraces();
  ghost = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }) as unknown as THREE.MeshStandardMaterial; const c = document.createElement('canvas'); c.width = 128; c.height = 64; screen = c.getContext('2d')!; screenT = new THREE.CanvasTexture(c); screenT.colorSpace = THREE.SRGBColorSpace;
  bike = new THREE.Group(); bodyG = new THREE.Group(); ctx.scene.add(bike, bodyG); built0 = true; makeBike(); makeBody();
}
/** A new choice of person, bicycle or car. */
export function dress(l: Look) { const o = look; look = l; garb = garbOf(l); if (!built0) return; if (o.sex !== l.sex || o.coat !== l.coat) makeBody(); if (o.bike !== l.bike || o.bikeC !== l.bikeC || o.coat !== l.coat) makeBike(); if (o.coat !== l.coat || o.sex !== l.sex) seatDrop(); }
const mesh = (B: Builder, p: THREE.Object3D, cast = true, tint: V3 = [1, 1, 1]) => { const g = B.geometry(), a = new Float32Array(g.getAttribute('position').count * 3), q = tint.map(v => Math.pow(v, 2.2)); for (let i = 0; i < a.length; i++) a[i] = q[i % 3] - 16; g.setAttribute('iTint', new THREE.BufferAttribute(a, 3)); const m = new THREE.Mesh(g, built); m.castShadow = cast; m.receiveShadow = true; m.frustumCulled = false; p.add(m); return m; };
const empty = (g: THREE.Object3D) => { g.traverse(o => (o as THREE.Mesh).geometry?.dispose()); g.clear(); };
function makeBike() {
  empty(bike); const st = look.bike as BikeStyle, col = bikeTint(look), G = geoOf(st); mesh(bikeFrame(col, st), bike); wheelB = new THREE.Group(); wheelB.position.y = G.wr; mesh(bikeWheel(st), wheelB); bike.add(wheelB); pedals = new THREE.Group(); pedals.position.set(.36, .29, 0); if (st !== 'moto') mesh(crank(), pedals); bike.add(pedals);
  bars = new THREE.Group(); bars.position.set(G.px, G.py, 0); mesh(bikeBars(col, st), bars); wheelF = new THREE.Group(); wheelF.position.set(G.wb - G.px, G.wr - G.py, 0); mesh(bikeWheel(st), wheelF); bars.add(wheelF); bike.add(bars);
  const [gx, gy, gz, gr] = GRIP[st]; hands = new THREE.Group(); armG = new THREE.Group(); bikeArms = []; for (const s of [1, -1]) { const g = new THREE.Group(); g.position.set(gx, gy, s * gz); g.rotation.set(0, s * gr, 0); const el = new THREE.Vector3(st === 'road' ? -.44 : -.5, st === 'town' || st === 'basket' ? .1 : .17, s * (st === 'mtb' ? .02 : .12)).applyAxisAngle(new THREE.Vector3(0, 1, 0), -s * gr); mesh(fist(s, [el.x, el.y, el.z], garb.coat, GLOVE, true), g, false); hands.add(g); bikeArms.push({ w: new THREE.Vector3(...wristOf([el.x, el.y, el.z])).applyEuler(g.rotation).add(g.position), s: new THREE.Vector3(st === 'moto' ? .32 : st === 'road' ? -.02 : -.1, st === 'moto' ? 1.2 : 1.17, s * .2), q: s, fore: mesh(sleeve(.043, .058, garb.coat), armG, false), up: mesh(sleeve(.058, .07, garb.coat), armG, false) }); } bike.add(armG); bars.add(hands);
  const sm = new THREE.Mesh(new THREE.PlaneGeometry(.055, .036), new THREE.MeshBasicMaterial({ map: screenT })); sm.rotation.set(-Math.PI / 2, 0, -Math.PI / 2); if (st === 'moto') { sm.rotation.set(0, -Math.PI / 2, 0); const h = new THREE.Group(); h.add(sm); h.rotation.z = -.92; h.position.set(-.029, .1935, -.045); sm.scale.setScalar(1.25); bars.add(h); return; } sm.position.set(-.012, .3325, 0); bars.add(sm);
}
/** The walker, seen from behind or only as a shadow. */
function makeBody() { empty(bodyG); body = {}; for (const k of [garb.fem ? 'bust' : 'torso', garb.fem ? 'long' : 'head', 'upper', 'fore', 'thigh', 'shin']) { body[k] = []; for (let i = 0; i < (['upper', 'fore', 'thigh', 'shin'].includes(k) ? 2 : 1); i++) { const B = new Builder(); PARTS[k](B); const m = mesh(B, bodyG, true, partTint(k, garb)); m.matrixAutoUpdate = false; body[k].push(m); } } }

// ── the place behind the wheel, made for each kind of car when somebody first sits in it
interface Arm { w: THREE.Vector3; s: THREE.Vector3; q: number; fore: THREE.Mesh; up: THREE.Mesh } const down = new THREE.Vector3(0, 1, 0), w0 = new THREE.Vector3(), e0 = new THREE.Vector3(), d0 = new THREE.Vector3(), b0 = new THREE.Vector3();
/** Bends the arms so that the hands stay on the wheel: shoulder and wrist are given, the elbow hangs down and out. */
function reachFor(arms: Arm[], steer: THREE.Object3D) { const A = .27, B = .32; for (const a of arms) { w0.copy(a.w).applyQuaternion(steer.quaternion).add(steer.position); d0.subVectors(w0, a.s); const n = d0.length(), l = Math.min(n, A + B - .004); d0.divideScalar(n); const along = (B * B - A * A + l * l) / (2 * l), off = Math.sqrt(Math.max(0, B * B - along * along)); b0.set(-.1, -1, a.q * .55); b0.addScaledVector(d0, -b0.dot(d0)).normalize(); e0.copy(a.s).addScaledVector(d0, along * n / l).addScaledVector(b0, off); for (const [m, from, to] of [[a.fore, w0, e0], [a.up, e0, a.s]] as [THREE.Mesh, THREE.Vector3, THREE.Vector3][]) { d0.subVectors(to, from); const k = d0.length(); m.position.copy(from); m.quaternion.setFromUnitVectors(down, d0.divideScalar(k)); m.scale.set(1, k, 1); d0.subVectors(w0, a.s).normalize(); } } }
let bikeArms: Arm[] = [], armG: THREE.Group;
/** A hand on the wheel, and where it lies when nobody has to steer; `wl` is its wrist. */
interface Held { h: THREE.Object3D; p: THREE.Vector3; q: THREE.Quaternion; wl: THREE.Vector3; rp: THREE.Vector3; rq: THREE.Quaternion } const LAP = .27, still0 = new THREE.Object3D(), hq = new THREE.Quaternion(), hp = new THREE.Vector3();
/** The hands leave the wheel while this says so. */
export const freeHands = { f: () => false }; const autoHands = () => freeHands.f();
function holdOn(v: NonNullable<typeof seat>, dt: number) { v.off = clamp(v.off + (autoHands() ? dt : -dt * 1.8) / .8, 0, 1); const k = v.off * v.off * (3 - 2 * v.off); v.held.forEach((o, i) => { hp.copy(o.p).applyQuaternion(v.grip.quaternion).add(v.grip.position); hq.copy(v.grip.quaternion).multiply(o.q); o.h.position.lerpVectors(hp, o.rp, k); o.h.position.x -= Math.sin(k * Math.PI) * .05; o.h.quaternion.copy(hq).slerp(o.rq, k); v.arms[i].w.copy(o.wl).applyQuaternion(o.h.quaternion).add(o.h.position); }); }
let seat: { key: string; g: THREE.Group; steer: THREE.Object3D; grip: THREE.Object3D; arms: Arm[]; held: Held[]; off: number; /** the wheel and the driver, out of sight in the view through the glass */ who: THREE.Object3D[] } | null = null; function seatDrop() { if (seat) { ctx.scene.remove(seat.g); empty(seat.g); seat = null; } }
/** Only the triangles that pass the test, by their nearest and farthest x. */
const part = (B: Builder, ok: (x0: number, x1: number) => boolean) => { const o = new Builder(); o.p = B.p; o.n = B.n; o.u = B.u; o.c = B.c; for (let i = 0; i < B.i.length; i += 3) { const x = [0, 1, 2].map(k => B.p[B.i[i + k] * 3]); if (ok(Math.min(...x), Math.max(...x))) o.i.push(B.i[i], B.i[i + 1], B.i[i + 2]); } return o; };
function seatView(r: Ride) {
  const key = r.kind + r.tint.join(); if (seat?.key === key) return seat; seatDrop(); const s = shapeOf(r.kind), off = r.kind === 'truck' ? 2.95 : 0, g = new THREE.Group(), inn = new THREE.Group(); inn.position.x = off; g.add(inn); g.matrixAutoUpdate = false;
  if (r.kind === 'tractor') { mesh(vehicle(r.kind, true).body, g, true, r.tint); mesh(tractorDesk(), inn, false); lights(inn, s, r.kind); } else {
  // from the driver's seat only the bonnet is seen, not the body that would cut through the cabin; the body still throws its shadow
  const w = mesh(vehicle(r.kind, true).body, g); w.material = ghost; w.receiveShadow = false; mesh(part(carBody(s, null, true, 'lower').body, a => a > s.cab[3] - .16), inn, false, r.tint); const back = Math.min(s.split[0] - .06, s.driver[0] - .16); mesh(part(carBody(s, null, true, 'upper').body, (_, b) => b < back), inn, false, r.tint);
  if (r.kind !== 'bus') { const B = new Builder(); seats(B, s, false, themeOf(r.kind).seat, false); mesh(B, inn, false); } else { const B = new Builder(); for (let x = 4.4; x > -5.4; x -= .82) for (const z of [-.98, -.55, .62, 1.02]) if (!(z > 0 && (x > 3.5 || Math.abs(x - .35) < .8 || x < -3.9)) && Math.abs(x - s.driver[0]) > .7) { B.box(x, .75, z, .42, .1, .4, 21, hex(0x2f4a78), 0, true); B.box(x - .2, .8, z, .07, .62, .4, 21, hex(0x2f4a78), 0, true); } B.box(-.1, .28, 0, 11.4, .03, 2.4, 28, [.2, .2, .2]); mesh(B, inn, false); }
  mesh(cockpit(s, r.tint, r.kind), inn, false); lights(inn, s, r.kind); }
  const sx = Math.max(s.driver[0] - .12, s.cab[3] - .56 - .55);
  const body0 = inn.children.length; { const B = new Builder(); pose(SIT, new THREE.Matrix4().setPosition(...s.driver), (k, m) => { if (k === 'thigh' || k === 'shin') { B.at(m); PARTS[k](B); } }); mesh(B, inn, false, garb.legs); const C = new Builder(); chest(C, [sx - .05, s.driver[1] + .58 + (s.eye ?? 0), s.driver[2]], garb.coat); mesh(C, inn, false); }
  const who: THREE.Object3D[] = inn.children.slice(body0), arms: Arm[] = [], held: Held[] = [], steer = new THREE.Group(), grip = new THREE.Group(); steer.position.set(s.cab[3] - .56, deck(s, r.kind) - .055, s.driver[2]); steer.rotation.z = -.42; grip.position.copy(steer.position); mesh(rim(r.kind), steer, false); for (const q of [1, -1]) { const h = new THREE.Group(), a = q > 0 ? .28 : Math.PI - .28; h.position.set(0, Math.sin(a) * .19, Math.cos(a) * .19); h.rotation.set(Math.PI / 2 * q + (q > 0 ? -.28 : .28), 0, 0); const el = new THREE.Vector3(-.42, -.24, q * .1).applyEuler(new THREE.Euler(-h.rotation.x, 0, 0)); mesh(fist(q, [el.x, el.y, el.z], garb.coat, GLOVE, true), h, false); { const w = new THREE.Vector3(...wristOf([el.x, el.y, el.z])).applyEuler(h.rotation).add(h.position), fore = mesh(sleeve(.04, .05, garb.coat), inn, false), up = mesh(sleeve(.05, .064, garb.coat), inn, false); const wl = new THREE.Vector3(...wristOf([el.x, el.y, el.z])); held.push({ h, p: h.position.clone(), q: h.quaternion.clone(), wl, rp: new THREE.Vector3(Math.max(s.driver[0] + .4, sx + .43), s.driver[1] + LAP, s.driver[2] + q * .13), rq: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -.62)).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -q * 1.35)).multiply(h.quaternion) }); arms.push({ w, s: new THREE.Vector3(sx, s.driver[1] + .58 + (s.eye ?? 0), s.driver[2] + q * .205), q, fore, up }); } inn.add(h); who.push(h); } inn.add(steer); who.push(steer); for (const a of arms) who.push(a.fore, a.up);
  ctx.scene.add(g); return seat = { key, g, steer, grip, arms, held, off: autoHands() ? 1 : 0, who };
}
/** How each kind of car drives: the length between its axles, the circles that bump, its pull and its speed. */
interface Drive { wb: number; pts: number[]; r: number; pull: number; top: number; acc: number; pow: number; hold: number; soft: number; k: number; drift?: number; park?: number }
/** Those unlike the rest: strongest pull, power, top speed, hold on the road, how much soft ground slows them, how far its gears are spread; `drift` for the one with driven rear wheels, `park` for a hand brake on all four. */
const ODD: Record<string, Partial<Drive>> = { lambo: { acc: 10, pow: 275, top: 74, hold: 1.5, k: 1.75, park: 1 }, bimmer: { acc: 6.4, pow: 140, top: 66, hold: 1.1, k: 1.6, drift: 1 }, tesla: { acc: 9, pow: 200, top: 60, hold: 1.25, k: 1.5 }, tractor: { acc: 2.4, pow: 24, top: 10, soft: .12, hold: .8, k: .27 } };
/** The voice of the engine one sits on or in. */
export const engine = () => me.mode === 'bike' ? moto() ? 'moto' as const : undefined : me.mode !== 'car' || !me.ride ? undefined : ({ lambo: 'sport', bimmer: 'six', tesla: 'electric', tractor: 'farm', truck: 'farm', bus: 'farm' } as const)[me.ride.kind as 'lambo']; const drives = new Map<string, Drive>();
export function driveOf(kind: string): Drive { let d = drives.get(kind); if (!d) { const s = shapeOf(kind), p = spanOf(kind), r = p.w / 2 + .01, n = Math.max(3, Math.ceil((p.x1 - p.x0 - 2 * r) / 1.6) + 1), big = kind === 'bus' || kind === 'truck'; drives.set(kind, d = { wb: kind === 'truck' ? 5.2 : s.xf - s.xb, pts: Array.from({ length: n }, (_, i) => p.x0 + r + (p.x1 - p.x0 - 2 * r) * i / (n - 1)), r, pull: big ? .42 : kind === 'van' ? .74 : kind === 'sedan' ? .78 : kind === 'suv' ? 1.05 : 1, top: big ? 24 : kind === 'sedan' || kind === 'van' ? 33 : 40, acc: 4.4, pow: 62, hold: 1, soft: 1, k: 1, ...ODD[kind] }); } return d; }
export const chassis = suspension();
/** Easy handling, or as the car really is; friends in one race all drive the easy way. The autopilot has its own hands and knows only the real car. */
export const tuning = { easy: true, same: false };
const easy = () => (tuning.easy || tuning.same) && !autoHands();
/** What the rivals of a race count with: easy handling helps them too, but less. */
export const holdOf = (kind: string) => driveOf(kind).hold + (tuning.easy || tuning.same ? HELPFOE : 0);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let landing = 0, headSide = 0, headBack = 0, stride = 0;
function resetMotion() {
  breakTrail();
  Object.assign(chassis, suspension());
  me.air = me.leaving = false;
  me.vy = me.roll = me.nose = me.moved = 0;
  landing = headSide = headBack = stride = shake = surfT = 0;
}
export function place(x: number, z: number, h: number, mode = me.mode) {
  unhang();  if (act) { act.set.g.visible = false; if (act.out || me.mode === 'foot') act.ride.by = null; act = null; me.ride = null; } if (mode === 'car' && !me.ride) { const r = fetchCar(x, z, h); r.by = 'me'; me.ride = r; } else if (mode !== 'car' && me.ride) letGo(); glide.t = glide.d;
  resetMotion(); me.x = x; me.z = z; me.h = h; me.v = 0; me.side = 0; me.vy = 0; me.mode = mode; me.yaw = 0; me.pitch = 0; me.steer = 0; me.lean = 0; me.y = groundAt(x, z); prevYaw = h; camD = 0; for (let i = 0; i < 6; i++) if (!collide(me, mode === 'car' ? 1 : .4, me.y).hit) break;
}
/** To the nearest street, in the present mode. */
export function toStreet(x = me.x, z = me.z, toward?: number, mode = me.mode) { const s = streetSpot(x, z, toward); place(s.x, s.z, s.h, mode); }
export let act: Act | null = null; const glide = { t: 1, d: 1, p: new THREE.Vector3(), q: new THREE.Quaternion(), f: 60 };
/** The eye goes smoothly from where it is to where it should be. */
const drift = (d: number) => { const c = ctx.camera; glide.t = 0; glide.d = d; glide.p.copy(c.position); glide.q.copy(c.quaternion); glide.f = c.fov; };
const still = () => { resetMotion(); me.steer = me.lean = me.v = me.side = me.yaw = 0; me.leaving = false; camD = 0; };
/** Puts the player behind the wheel, at once. */
export function sitIn(r: Ride) { rest(r, false); r.by = 'me'; me.ride = r; me.mode = 'car'; me.x = r.x; me.z = r.z; me.h = r.h; me.y = r.y; still(); roll = r.roll; }
/** The car stays where it is and is nobody's now. */
function letGo(): Ride | null { const r = me.ride; if (!r) return null; Object.assign(r, { x: me.x, z: me.z, h: me.h, y: groundAt(me.x, me.z, me.y + .6), by: null, lean: 0, nose: 0, steer: 0 }); settle(r); rest(r); me.ride = null; events.out(); return r; }
/** In a race everybody drives the same kind of car; the own one comes back after it. */
let lent: string | null = null; const ownKind = () => lent ?? look.car;
export function lend(kind: string | null) { if (act) place(me.x, me.z, me.h); lent = kind; if (me.ride && me.ride.id !== OWN) { letGo(); me.ride = null; } if (rides.get(OWN)) swapCar(); }
/** The player's own car appears on the nearest street, as chosen on the cover. */
export function fetchCar(x = me.x, z = me.z, toward: number | undefined = me.h) { drop(OWN); const s = streetSpot(x, z, toward), r = newRide({ id: OWN, kind: ownKind(), tint: hex(CARCS[look.carC]), x: s.x, y: groundAt(s.x, s.z), z: s.z, h: s.h }); rides.set(OWN, r); settle(r); return r; }
/** Another car chosen on the way: the new one stands (or drives on) where the old one did. */
export function swapCar() { const r = rides.get(OWN); if (!r || act) return; const inIt = me.ride === r; if (!inIt && r.by) return; const at = { x: r.x, y: r.y, z: r.z, h: r.h }; if (inIt) me.ride = null; drop(OWN); const n = newRide({ id: OWN, kind: ownKind(), tint: hex(CARCS[look.carC]), ...at }); rides.set(OWN, n); settle(n); if (inIt) { const v = me.v; sitIn(n); me.v = Math.min(v, driveOf(n.kind).top); } else rest(n); }
/** Changes how you move at once; the thing you leave stays where it is. */
export function switchTo(m: Mode) {
  if (m === me.mode || act) return; unhang(); const from = me.mode, facing = me.h; if (from === 'bike') Object.assign(left.bike, { x: me.x, z: me.z, h: me.h, y: me.y, out: true }); if (from === 'car') letGo();
  if (m === 'foot') { const s = from === 'car' ? 1.75 : .75; for (const k of [-1, 1]) { const p = { x: me.x - Math.sin(facing) * k * s, z: me.z + Math.cos(facing) * k * s }; if (!collide(p, .3, me.y).hit && insideOf(p.x, p.z) < 0) { me.x = p.x; me.z = p.z; break; } } me.mode = 'foot'; still(); }
  else if (m === 'bike') { if (from === 'car') { me.x -= Math.sin(facing) * -1.7; me.z += Math.cos(facing) * -1.7; } left.bike.out = false; me.mode = m; still(); } else { sitIn(fetchCar(me.x, me.z, facing)); collide(me, 1, me.y); }
  me.y = groundAt(me.x, me.z, me.y + .6);
}
/** What is within reach of the hand: the own bicycle or any car that stands. */
export function atHand(): { bike: true } | { car: Offer } | { bar: Bar } | null { if (me.mode !== 'foot' || act || me.hang) return null; const b = barNear(me.x, me.z); if (b && !crowd.some(c => Math.hypot(c[0] - b.x, c[1] - b.z) < .5)) return { bar: b }; const l = left.bike, d = l.out ? Math.hypot(l.x - me.x, l.z - me.z) : 9, o = reach(me.x, me.z); if (d < 2.2 && (!o || d < 1.2)) return { bike: true }; return o ? { car: o } : null; }
export function getOn() { const l = left.bike; me.x = l.x; me.z = l.z; me.h = l.h; l.out = false; me.mode = 'bike'; still(); }
/** Jumps up to a bar and hangs from it, facing the way one came. */
export function grab(b: Bar) { if (act || me.mode !== 'foot' || me.hang) return; const h = b.a + Math.PI / 2; me.h = wrap(Math.cos(h - me.h) >= 0 ? h : h + Math.PI); me.v = me.side = me.vy = 0; me.air = false; drift(.4); prevYaw = me.h; me.hang = { bar: b, k: 0, n: 0, up: false, force: 1, pull: 0, t: 0, x: me.x, y: me.y, z: me.z, first: me.first }; me.first = false; me.yaw = .8; me.pitch = 0; camD = 0; }
function unhang() { if (!me.hang) return; if (me.hang.first) me.first = true; me.hang = null; me.yaw = 0; }
/** Lets go of the bar and lands on the feet. */
export function letDown() { if (!me.hang) return; drift(.35); unhang(); prevYaw = me.h; camD = 0; me.vy = 0; me.air = true; }
function hanging(dt: number) {
  const q = me.hang!, b = q.bar; q.t = Math.min(1, q.t + dt / .32); me.yaw = clamp(me.yaw + ask.lookX, -2.2, 2.2); me.pitch = clamp(me.pitch + ask.lookY, -1.35, 1.35); me.v = me.side = 0; me.moved = 0;
  // the arms tire with every time and rest a little while hanging still
  const want = q.t === 1 && (ask.y > .3 || ask.brake) && !(q.up && q.k > .985); q.pull = damp(q.pull, want ? 1 : 0, 8, dt); if (q.t === 1) q.k = clamp(q.k + (want ? (.55 + 1.25 * q.force) * (1 - .45 * q.k) : -1.7) * dt, 0, 1); if (!want && q.k < .05) { q.up = false; q.force = Math.min(1, q.force + dt * .02); }
  if (!q.up && q.k > .96) { q.up = true; q.n++; q.force -= .055; events.pull(q.n, false); if (q.force <= .02) { events.pull(q.n, true); letDown(); return; } }
  const w = q.t * q.t * (3 - 2 * q.t), f = behind(q.k), x = b.x - Math.cos(me.h) * f, z = b.z - Math.sin(me.h) * f; me.x = lerp(q.x, x, w); me.z = lerp(q.z, z, w); me.y = lerp(q.y, feetAt(b, q.k), w);
}
/** Opens the door of a car and gets in. */
export function getIn(o: Offer) {
  if (act || me.mode !== 'foot') return; const r = claim(o); if (r.by) return; r.by = 'me'; rest(r, false); const dx = me.x - r.x, dz = me.z - r.z, c = Math.cos(r.h), s = Math.sin(r.h), f = dx * c + dz * s, l = -dx * s + dz * c;
  drift(.5); act = beginAct(r, r.kind === 'bus' || l > .2 ? 1 : -1, false, [f, l, wrap(me.h - r.h)]); me.ride = r; events.door(true);
}
/** Stops, opens the door and gets out. */
export function getOut() {
  const r = me.ride; if (!r || act) return; if (Math.hypot(me.v, me.side) > .35) { me.leaving = true; return; } me.leaving = false; const free = (k: number) => { const [a, b] = standAt(r.kind, k), p = { x: me.x + Math.cos(me.h) * a - Math.sin(me.h) * b, z: me.z + Math.sin(me.h) * a + Math.cos(me.h) * b }; return !collide(p, .28, me.y).hit && insideOf(p.x, p.z) < 0 && waterAt(p.x, p.z) < me.y + .5; };
  const k = r.kind === 'bus' ? 1 : free(-1) ? -1 : free(1) ? 1 : 0; if (!k) { switchTo('foot'); events.door(false); return; } Object.assign(r, { x: me.x, y: me.y, z: me.z, h: me.h, lean: 0, nose: 0, steer: 0 }); me.v = 0; const [a, b] = standAt(r.kind, k); drift(.45); act = beginAct(r, k, true, [a - .1, b + k * .25, 0]); events.door(true);
}
function finish() {
  const a = act!; act = null; a.set.g.visible = false; drift(.42); events.door(false); if (!a.out) { sitIn(a.ride); return; } const r = a.ride, c = Math.cos(r.h), s = Math.sin(r.h); letGo(); me.mode = 'foot'; me.x = r.x + c * a.from[0] - s * a.from[1]; me.z = r.z + s * a.from[0] + c * a.from[1]; me.h = wrap(r.h + a.from[2]); me.y = groundAt(me.x, me.z, r.y + .7); still(); prevYaw = me.h;
}

const EDGE = 3770; let surfT = 0, prevYaw = 0, bob = 0, shake = 0, camD = 0; const tmp = new THREE.Vector3();
/** Moves by a step and keeps out of walls, water and the edge of the map. */
function go(dx: number, dz: number, pts: number[], r: number, wade: number) {
  const ox = me.x, oz = me.z; me.x += dx; me.z += dz; let hit = 0, nx = 0, nz = 0; const c = Math.cos(me.h), s = Math.sin(me.h);
  for (const d of pts) { const p = { x: me.x + c * d, z: me.z + s * d }, x0 = p.x, z0 = p.z, q = collide(p, r, me.y + .3); if (q.hit) { me.x += p.x - x0; me.z += p.z - z0; if (q.hit > hit) { hit = q.hit; nx = q.nx; nz = q.nz; } } }
  if (Math.abs(me.x) > EDGE || Math.abs(me.z) > EDGE) { me.x = clamp(me.x, -EDGE, EDGE); me.z = clamp(me.z, -EDGE, EDGE); hit = 1; nx = -Math.sign(me.x) * +(Math.abs(me.x) >= EDGE); nz = -Math.sign(me.z) * +(Math.abs(me.z) >= EDGE); events.edge(); }
  const w = waterAt(me.x, me.z), g = groundAt(me.x, me.z, me.y + .6); if (w > g + wade) { me.x = ox; me.z = oz; hit = .5; nx = -Math.sign(dx); nz = -Math.sign(dz); me.v *= .2; events.wet(); } return { hit, nx, nz };
}
/** Which gear, and how fast the engine turns in it. An electric one has a single gear and stands still at rest. */
function gears(v: number, dt: number, one = false) { if (one) { me.gear = 0; me.rev = damp(me.rev, clamp(v / 40, 0, 1), 8, dt); return; } const g = v < 5 ? 0 : v < 10 ? 1 : v < 16 ? 2 : v < 24 ? 3 : 4, lo = [0, 3.4, 6.5, 11, 16][g], hi = [5.5, 11, 17, 25, 38][g]; me.gear = g; me.rev = damp(me.rev, .16 + .8 * clamp((v - lo * .55) / (hi - lo * .55), 0, 1) * (ask.y > 0 ? 1 : .8) + (ask.y > 0 ? .06 : 0), 8, dt); }
const slope = (h: number) => { const c = Math.cos(h) * 1.2, s = Math.sin(h) * 1.2; return (groundAt(me.x + c, me.z + s, me.y + .9) - groundAt(me.x - c, me.z - s, me.y + .9)) / 2.4; };
/** Other movers to bump into: x, z, radius, and how fast it goes my way, when it does. Filled by the traffic. */
export const crowd: number[][] = [];
function bumpCrowd(r: number) { for (const c of crowd) { const dx = me.x - c[0], dz = me.z - c[1], d = Math.hypot(dx, dz), m = r + c[2]; if (d < m && d > .01) { me.x += dx / d * (m - d); me.z += dz / d * (m - d); const into = -(dx / d * Math.cos(me.h) + dz / d * Math.sin(me.h)); const his = c[3] ?? 0, more = me.v - his; if (into > .3 && Math.abs(more) > 1.5) { events.hit(Math.abs(more) * into); shake = Math.min(1, Math.abs(more) * .06); me.v = his + more * (1 - into * .9); } } } }
export function move(dt: number) {
  if (act) { me.moved = 0; return; } if (me.leaving && me.mode === 'car') { ask.y = 0; ask.brake = true; if (Math.hypot(me.v, me.side) < .35) { getOut(); return; } }
  if (me.hang) { hanging(dt); return; }
  const px = me.x, pz = me.z; surfT -= dt; if (surfT <= 0) { surfT = Math.min(.12, 1 / Math.max(1, Math.abs(me.v))); me.surface = deckAt(me.x, me.z, me.y + .5) > heightAt(me.x, me.z) + .3 ? 'bridge' : surfaceAt(me.x, me.z); } const soft = me.surface === 'grass' ? 1 : me.surface === 'dirt' ? .4 : 0;
  if (me.mode === 'foot') {
    me.h = wrap(me.h + ask.lookX); me.pitch = clamp(me.pitch + ask.lookY, -1.35, 1.35); me.yaw = 0; const l = Math.hypot(ask.x, ask.y), sp = (ask.run ? 5.6 : 1.9) * (ask.y < -.1 ? .7 : 1) * (1 - .08 * soft), k = l > .05 ? Math.min(1, l) * sp / l : 0, c = Math.cos(me.h), s = Math.sin(me.h);
    const steep = l > .05 ? slope(me.h + Math.atan2(ask.x, ask.y)) : 0, f = clamp(1 - Math.max(0, steep) * .9, .35, 1); me.v = damp(me.v, ask.y * k * f, 9, dt); me.side = damp(me.side, ask.x * k * f, 9, dt); const q = go((c * me.v - s * me.side) * dt, (s * me.v + c * me.side) * dt, [0], .3, 1.05); void q; bumpCrowd(.3);
    const distance = Math.hypot(me.x - px, me.z - pz), o = me.step;
    if (!me.air) me.step += distance / (ask.run ? 1.15 : .74);
    stride = damp(stride, me.air ? 0 : Math.min(1, distance / dt / 1.4), 14, dt);
    if (Math.floor(me.step) !== Math.floor(o) && distance > .4 * dt) { events.step(me.surface, ask.run); footprint(me, !!(Math.floor(me.step) & 1)); }
  } else if (me.mode === 'bike') {
    me.yaw = damp(clamp(me.yaw + ask.lookX, -2.2, 2.2), 0, ask.spring && !ask.lookX && me.v > 1 ? .7 : 0, dt); me.pitch = clamp(me.pitch + ask.lookY, -.9, .9);
    const M = moto(), wb = geoOf(look.bike).wb, top = M ? 37 : ask.run ? 14 : 8.8, push = ask.y > .05 ? ask.y * (M ? Math.min(6.2 * air.grip, 118 / Math.max(5, me.v)) : Math.min(2.6, (ask.run ? 24 : 12) / Math.max(1, me.v))) * clamp((top - me.v) * .8, 0, 1) : 0, g = me.air ? 0 : 9.2 * slope(me.h) * .62;
    let a = push - g - (M ? .12 + .0012 * me.v * me.v + soft * (.4 + .06 * me.v) : .055 + .0052 * me.v * me.v + soft * (.35 + .05 * me.v)) * Math.sign(me.v || 1) * +(Math.abs(me.v) > .02); if (ask.y < -.05 || ask.brake) { if (me.v > .15) a -= (M ? 8 : 5.4) * air.grip * (1 - .3 * soft); else { me.v = damp(me.v, ask.y < -.05 && !ask.brake ? -.9 : 0, 5, dt); a = 0; } } me.v = Math.max(-1.2, me.v + a * dt); if (Math.abs(me.v) < .12 && push === 0 && Math.abs(g) < .35 && ask.y >= -.05) me.v = 0;
    const lim = sharpest(look.bike, me.v) * lerp(1, Math.sqrt(air.grip * (1 - .32 * soft)), clamp((me.v - 2) / 5, 0, 1)); me.steer = damp(me.steer, ask.x * lim, 4.2, dt); const w = me.air ? 0 : me.v / wb * Math.tan(me.steer); me.h = wrap(me.h + w * dt); me.lean = damp(me.lean, Math.atan(me.v * w / 9.81), 7, dt);
    const q = go(Math.cos(me.h) * me.v * dt, Math.sin(me.h) * me.v * dt, [.05, 1.0], .3, .35); if (q.hit) bang(q, 2); bumpCrowd(.5); if (M) gears(me.v * .95, dt); else if (push > 0) me.gear += dt * clamp(me.v * 1.15, 2.4, 8.2); if (!M) me.step = me.gear;
  } else {
    const D = driveOf(me.ride!.kind); me.yaw = damp(clamp(me.yaw + ask.lookX, -2.6, 2.6), 0, ask.spring && !ask.lookX && Math.abs(me.v) > 2 ? .9 : 0, dt); me.pitch = clamp(me.pitch + ask.lookY, -.7, .7);
    const angle = drive(me, chassis, D, ask, air.grip, soft, slope(me.h), dt, easy());
    me.h = wrap(me.h + angle);
    const c = Math.cos(me.h - angle * .5), s = Math.sin(me.h - angle * .5);
    const q = go((c * me.v - s * me.side) * dt, (s * me.v + c * me.side) * dt, D.pts, D.r, .3);
    if (q.hit) {
      const speed = impact(me, me.h, q.nx, q.nz);
      if (speed > 1) { events.hit(speed); shake = Math.min(1, speed * .07); }
      // the easy car turns along the wall by itself, unless it ran straight into it
      if (easy()) { const n = Math.hypot(q.nx, q.nz) || 1, on = (Math.cos(me.h) * q.nx + Math.sin(me.h) * q.nz) / n * Math.sign(me.v || 1), by = (Math.cos(me.h) * q.nz - Math.sin(me.h) * q.nx) / n; if (on < 0 && on > -.88) me.h = wrap(me.h + Math.sign(by) * Math.sign(me.v || 1) * Math.min(Math.asin(-on), 2.6 * dt)); }
    }
    bumpCrowd(1.25); gears(Math.abs(me.v) / D.k, dt, me.ride!.kind === 'tesla');
  }
  // up and down: follow the ground, fall when it drops away
  const ax = me.mode === 'car' ? driveOf(me.ride!.kind).wb / 2 : 0, g = ax ? (groundAt(me.x + Math.cos(me.h) * ax, me.z + Math.sin(me.h) * ax, me.y + .6) + groundAt(me.x - Math.cos(me.h) * ax, me.z - Math.sin(me.h) * ax, me.y + .6)) / 2 : groundAt(me.x, me.z, me.y + .6);
  const falling = me.air && me.vy < -1.6 ? -me.vy : 0;
  if (me.y > g + .12) { me.air = true; me.vy -= 9.81 * dt; me.y = Math.max(g, me.y + me.vy * dt); if (me.y <= g) { me.air = false; if (me.vy < -4) shake = Math.min(.8, -me.vy * .05); me.vy = 0; } } else if (me.vy > 0) { me.y += me.vy * dt; me.vy -= 9.81 * dt; me.air = true; } else { me.air = false; me.vy = 0; me.y = g > me.y ? damp(me.y, g, 22, dt) : g; }
  if (falling && !me.air) {
    landing = Math.min(.105, falling * .019);
    if (me.mode === 'foot') events.step(me.surface, true);
  }
  if (me.mode === 'car' && me.ride) {
    const kind = me.ride.kind, shape = shapeOf(kind);
    const wide = shape.wheel === 'truck', farm = shape.wheel === 'farm';
    wheelTrail(me, kind === 'truck' ? -3.05 : shape.xb, farm ? .79 : shape.W / 2 - (wide ? .17 : .115), farm ? .43 : wide ? .32 : .21, chassis.skid, chassis.drift && me.surface === 'asphalt' ? chassis.skid : 0);
  } else if (me.mode === 'bike') wheelTrail(me, 0, 0, moto() ? .13 : .055, 0);
  const d = Math.hypot(me.x - px, me.z - pz); me.moved = d; me.dist += d; bob += d; roll += d * Math.sign(me.v || 1); me.bump = damp(me.bump, 0, 6, dt);
}
function bang(q: { hit: number; nx: number; nz: number }, soft: number) { const into = -(q.nx * Math.cos(me.h) + q.nz * Math.sin(me.h)) * Math.sign(me.v || 1); if (into > .15) { const sp = Math.abs(me.v) * into; if (sp > 1) { events.hit(sp / soft); shake = Math.min(1, sp * .07); } me.v *= Math.max(0, 1 - into * 1.05); if (sp > 4) me.v = -Math.sign(me.v || 1) * sp * .12; } }
export const jump = () => { if (!act && !me.hang && me.mode === 'foot' && !me.air) { me.vy = 3.4; me.y += .13; me.air = true; } };

let roll = 0, screenN = -1; const tilt = new THREE.Matrix4(), m4 = new THREE.Matrix4(), eu = new THREE.Euler(), aim = new THREE.Vector3();
/** Leg angles of a rider whose crank is at angle `a`. */
export function riderPose(a: number, v: number): Pose { const leg = (t: number): [number, number] => { const dx = .36 + Math.cos(t) * .17 - .16, dy = .27 - Math.sin(t) * .17 + .05 - .97, d = Math.min(.895, Math.hypot(dx, dy)), A = .43, C = .47; return [Math.atan2(dx, -dy) + Math.acos((A * A + d * d - C * C) / (2 * A * d)), Math.PI - Math.acos(clamp((A * A + C * C - d * d) / (2 * A * C), -1, 1))]; }; const [tr, sr] = leg(a + Math.PI / 2), [tl, sl] = leg(a - Math.PI / 2); void v; return { y: .97, lean: .3, head: .05, ul: 1.02, fl: .28, ur: 1.02, fr: .28, tl, sl, tr, sr, out: .1 }; }
/** Astride a motorcycle: feet on the pegs, hands on the bars. */
export function motoPose(v: number): Pose { return { y: .87, lean: .06 + Math.min(.2, v * .006), head: .02, tl: 1.42, tr: 1.42, sl: 1.62, sr: 1.62, ul: .82, ur: .82, fl: .62, fr: .62, out: .2 }; }
export function walkPose(s: number, v: number): Pose { const p = s * Math.PI, k = clamp(v / 1.6, 0, 1), run = clamp((v - 2.4) / 2.4, 0, 1), A = (.42 + .32 * run) * k, sn = Math.sin(p); const kn = (t: number) => (.12 + (.75 + .6 * run) * Math.max(0, Math.cos(t)) ** 1.4) * k; return { y: .93 - .02 * k + Math.abs(Math.cos(p)) * .025 * k, lean: .03 + .14 * run, tl: sn * A, sl: kn(p), tr: -sn * A, sr: kn(p + Math.PI), ul: -sn * A * .9, ur: sn * A * .9, fl: .2 + run * 1.1, fr: .2 + run * 1.1 }; }
/** Puts the models and the camera where the player is. */
export function show(dt: number) {
  if (act && act.t >= ACT) finish(); const c = ctx.camera, f = me.mode, R = me.ride, fp = f === 'car' ? eye.car < 2 : me.first, back = ask.back && !act && !me.hang; glide.t = Math.min(glide.d, glide.t + dt); shake = damp(shake, 0, 5, dt); const motion = reduced.matches ? 0 : 1;
  landing = damp(landing, 0, 9, dt);
  const jolt = (shake * Math.sin(U.time.value * 60) * .04 - landing) * motion;
  headSide = damp(headSide, clamp(-chassis.lateral * .0035, -.04, .04), 8, dt);
  headBack = damp(headBack, clamp(-chassis.drive * .003, -.035, .035), 8, dt);
  showTraces();
  // machines
  const putBike = (x: number, y: number, z: number, h: number, lean: number, st: number) => { const wb = geoOf(look.bike).wb, d = groundAt(x + Math.cos(h) * wb, z + Math.sin(h) * wb, y + .6) - y; bike.position.set(x, y, z); bike.rotation.set(lean, -h, Math.atan2(clamp(d, -.5, .5), wb), 'YZX'); bars.quaternion.setFromAxisAngle(tmp.set(-.27, .963, 0), -st); };
  bike.visible = f === 'bike' || left.bike.out; armG.visible = hands.visible = f === 'bike' && fp; if (f === 'bike') { putBike(me.x, me.y, me.z, me.h, me.lean, barTurn(look.bike, me.v, me.steer)); wheelF.rotation.z = wheelB.rotation.z = -roll / geoOf(look.bike).wr; pedals.rotation.z = -me.gear; if (fp) reachFor(bikeArms, bars); } else if (left.bike.out) putBike(left.bike.x, left.bike.y, left.bike.z, left.bike.h, .16, .35);
  // while the eye is still outside, the car is drawn whole
  inside = f === 'car' && fp && !back && !act && glide.t > glide.d * .7; if (f === 'car' && R && !act) { Object.assign(R, { x: me.x, y: me.y, z: me.z, h: me.h, roll, steer: me.steer, lean: me.roll, nose: me.nose, braking: ask.brake || ask.y < 0 && me.v > .5 }); settle(R, dt); }
  if (inside && R) { const v = seatView(R), whole = eye.at === 'seat'; v.g.visible = true; if (v.steer.visible !== whole) for (const o of v.who) o.visible = whole; v.g.matrix.copy(R.m); v.g.matrixWorldNeedsUpdate = true; { const w = me.steer * clamp(6.5 - Math.abs(me.v) * .12, 2.6, 6.5) * .5 * (1 + 1.3 * v.off); v.steer.rotation.set(0, 0, -.42); v.steer.rotateX(w); v.grip.rotation.set(0, 0, -.42); v.grip.rotateX(Math.tanh(w / .95) * .95); } holdOn(v, dt); reachFor(v.arms, still0); dash.v = me.v; dash.rev = me.rev; dash.gear = me.gear; if (Math.abs(me.v) > .3) dash.dir = Math.sign(me.v); alight(dt); const p = spanOf(R.kind); cabin.inv.copy(R.m).invert(); cabin.mid.set((p.x0 + p.x1) / 2 - .1, p.h / 2, 0); cabin.half.set((p.x1 - p.x0) / 2 - .5, p.h / 2, p.w / 2 - .05); } else { if (seat) seat.g.visible = false; cabin.half.set(0, 0, 0); }
  // the body
  bodyG.visible = f !== 'car' && !act; if (f !== 'car' && !act) { const sp = Math.hypot(me.v, me.side), P = f === 'bike' ? moto() ? motoPose(me.v) : riderPose(me.gear, me.v) : me.hang ? hangPose(me.hang.k, me.hang.pull) : me.air ? { y: .95, tl: .5, sl: .8, tr: -.1, sr: .4, ul: .5, ur: .5 } as Pose : walkPose(me.step, sp); P.fem = garb.fem; if (f === 'bike' && !moto() && look.bike !== 'town' && look.bike !== 'basket') { P.lean = look.bike === 'road' ? .62 : .46; P.ul = P.ur = look.bike === 'road' ? 1.2 : 1.12; P.fl = P.fr = .12; P.out = look.bike === 'mtb' ? .2 : .06; } const face = f === 'foot' && sp > .5 && !fp ? me.h + Math.atan2(me.side, me.v) * (me.v < -.2 ? 0 : 1) : me.h; if (f === 'bike') { m4.copy(bike.matrixWorld.compose(bike.position, bike.quaternion, bike.scale)); if (moto()) m4.multiply(tilt.makeTranslation(.12, 0, 0)); } else m4.makeRotationY(-face).setPosition(me.x, me.y, me.z); const n: Record<string, number> = {}; pose(P, m4, (k, m) => { const o = body[k]?.[n[k] = (n[k] ?? -1) + 1]; if (o) { o.matrix.copy(m); o.matrixWorldNeedsUpdate = true; o.material = fp && !(me.hang && (k === 'upper' || k === 'fore')) ? ghost : built; } }); }
  // the eye
  const sp = Math.abs(me.v); if (act) outside(c); else if (f === 'car' && R && eye.car < 4 && (back || eye.car > 1)) {
    // fixed to the outside of the car: over the bonnet, at the bumper, or at the back looking behind
    camD = 0; prevYaw = me.h; const p = spanOf(R.kind), [x, y] = back ? [p.x0 - .06, Math.min(1.45, p.h * .72)] : eye.at === 'hood' ? hoodOf(R.kind) : [p.x1 + .06, R.kind === 'bus' || R.kind === 'truck' || R.kind === 'tractor' ? .95 : .62];
    c.position.set(x, y + jolt, 0).applyMatrix4(R.m); eu.set(back ? -.09 - R.tn * .8 : (eye.at === 'hood' ? -.1 : -.05) + me.pitch + R.tn * .8 + me.nose * .4 * motion, -me.h - Math.PI / 2 - (back ? Math.PI : me.yaw + me.steer * .2), (back ? 1 : -1) * R.tr * .8, 'YXZ'); c.rotation.copy(eu); lens(back ? 68 : 66 + Math.min(14, sp * .25) * motion, .08);
  } else if (fp) {
    camD = 0; prevYaw = me.h;
    if (f === 'foot') {
      const run = clamp((sp - 2) / 3, 0, 1), phase = me.step * Math.PI, b = stride * motion;
      const sway = Math.sin(phase) * b, breath = Math.sin(U.time.value * 1.65) * .003 * (1 - stride) * motion;
      const up = (1 - Math.cos(2 * phase)) * (.012 + run * .009) * b;
      c.position.set(me.x - Math.sin(me.h) * sway * .024, me.y + 1.67 + up + breath + jolt, me.z + Math.cos(me.h) * sway * .024);
      c.rotation.set(back ? 0 : me.pitch, -me.h - me.yaw - Math.PI / 2 - (back ? Math.PI : 0) + sway * .002, sway * .003, 'YXZ');
      lens(66 + run * 4 * motion);
    }
    else if (f === 'bike') { bike.updateMatrixWorld(); const rough = motion * (me.surface === 'asphalt' ? .002 : .006); c.position.set(moto() ? .34 : .06, (moto() ? 1.5 : 1.47) + Math.sin(bob * 9) * rough * Math.min(1, sp / 3) + jolt, 0).applyMatrix4(bike.matrixWorld); eu.set(back ? -.1 : -.17 + me.pitch + Math.sin(bob * 7.3) * rough * .5, -me.h - Math.PI / 2 - (back ? Math.PI : me.yaw) - barTurn(look.bike, me.v, me.steer) * .3, -me.lean * (back ? -.55 : .55) + Math.sin(me.gear) * .004 * +(ask.y > 0 && !moto()), 'YXZ'); c.rotation.copy(eu); lens(70 + Math.min(14, sp * .5)); }
    else if (R) {
      const [sx, ey, sz] = seatOf(R.kind), glass = eye.at === 'glass', ex = glass ? sx + .2 : sx, ez = glass ? sz * .55 : sz;
      const rough = me.surface === 'grass' ? .012 : me.surface === 'dirt' ? .008 : me.surface === 'path' ? .004 : .0015;
      const road = rough * Math.min(1, sp / 6) * (.6 * Math.sin(bob * 2.24) + .4 * Math.sin(bob * 4.31));
      c.position.set(ex - .02 + headBack * motion, ey + .995 + (shapeOf(R.kind).eye ?? 0) + jolt + road * motion, ez + .01 + headSide * motion).applyMatrix4(R.m);
      eu.set(-.045 + me.pitch + R.tn * .8 + me.nose * .62 * motion, -me.h - Math.PI / 2 - me.yaw - me.steer * .3, -R.tr * .8 + me.roll * .58 * motion, 'YXZ');
      c.rotation.copy(eu); lens(64 + Math.min(13, sp * .22) * motion, .12);
    }
  } else {
    const sz = f === 'car' && R ? spanOf(R.kind) : null, far = f === 'car' && eye.at === 'far', D = f === 'foot' ? 3.1 : f === 'bike' ? 4.3 : (4.1 + sz!.x1 - sz!.x0 * (sz!.x1 > 3 ? .5 : 0)) * (far ? 1.75 : 1), up = f === 'foot' ? 1.75 : f === 'bike' ? 1.7 : sz!.h + (far ? 1.9 : .64); prevYaw += wrap(me.h - (f === 'car' && chassis.drift ? Math.atan2(-me.side, me.v) * .55 : 0) - prevYaw) * (1 - Math.exp(-(f === 'foot' ? 30 : 5) * dt)); const a = prevYaw + (back ? Math.PI : me.yaw), pit = back ? -.1 : clamp(me.pitch - (far ? .16 : .1), -1.2, .5), cp = Math.cos(pit), dx = -Math.cos(a) * cp, dz = -Math.sin(a) * cp, dy = -Math.sin(pit); let d = D; const was = posts.stop; if (me.hang) posts.stop = false; for (let t = .6; t <= D; t += .35) { const p = { x: me.x + dx * t, z: me.z + dz * t }; if (collide(p, .2, me.y + up + dy * t, false).hit || insideOf(p.x, p.z) >= 0 && W.blds[insideOf(p.x, p.z)].h + W.blds[insideOf(p.x, p.z)].y > me.y + up) { d = Math.max(.7, t - .4); break; } } posts.stop = was;
    camD = camD ? (d < camD ? d : damp(camD, d, 4, dt)) : d; const x = me.x + dx * camD, z = me.z + dz * camD; c.position.set(x, Math.max(groundAt(x, z, me.y + 1) + .35, me.y + up + dy * camD + jolt), z); aim.set(me.x + Math.cos(a) * 1.5, me.y + up - .25 - dy * 1.5, me.z + Math.sin(a) * 1.5); c.up.set(0, 1, 0); c.lookAt(aim); lens(60 + Math.min(14, sp * .25));
  }
  if (glide.t < glide.d) { const k = glide.t / glide.d, w = k * k * (3 - 2 * k); c.position.lerpVectors(glide.p, c.position, w); c.quaternion.slerpQuaternions(glide.q, c.quaternion, w); lens(lerp(glide.f, c.fov, w), .12); }
  const kmh = Math.round(sp * 3.6); if (f === 'bike' && kmh !== screenN) { screenN = kmh; screen.fillStyle = '#0c1614'; screen.fillRect(0, 0, 128, 64); screen.fillStyle = '#c9f2dc'; screen.font = '600 46px "Onest Variable", sans-serif'; screen.textAlign = 'right'; screen.textBaseline = 'middle'; screen.fillText(String(kmh), 74, 35); screen.font = '500 17px "Onest Variable", sans-serif'; screen.textAlign = 'left'; screen.fillText(t('kmh'), 80, 43); screenT.needsUpdate = true; }
}
/** Out of sight while the start screen is up; the next `show` brings everything back. */
export function hideMe() { bodyG.visible = bike.visible = armG.visible = hands.visible = inside = false; if (seat) seat.g.visible = false; cabin.half.set(0, 0, 0); }
let inside = false; const door3 = new THREE.Vector3();
/** From beside the open door, unless a wall is in the way: then from above. */
function outside(c: THREE.PerspectiveCamera) {
  const a = act!, r = a.ride, sd = seatOf(r.kind), p = spanOf(r.kind); door3.set(sd[0] - .1, 1.0 + sd[1] * .5, a.side * p.w * .35).applyMatrix4(r.m); let best = 0; const at = new THREE.Vector3();
  for (const [f, u, l] of [[-3.4, 1.7, 3.6], [3.4, 1.7, 3.4], [-1.6, 3.4, 2.4], [-3.6, 3.8, .2]]) { const q = new THREE.Vector3(sd[0] + f, u + sd[1] * .4, a.side * (p.w / 2 + l)).applyMatrix4(r.m); let k = 1; for (let t = .45; t <= 1; t += .11) { const x = lerp(door3.x, q.x, t), z = lerp(door3.z, q.z, t); if (collide({ x, z }, .22, lerp(door3.y, q.y, t), false).hit) { k = t - .13; break; } } if (k > best + .12) { best = k; at.lerpVectors(door3, q, k); } if (k === 1) break; }
  c.position.set(at.x, Math.max(at.y, groundAt(at.x, at.z, r.y + 1) + .3), at.z); c.up.set(0, 1, 0); c.lookAt(door3); lens(54);
}
/** Cars and people near the player, drawn with the traffic. `other` tells how the driver of somebody else's car looks. */
export function drawMine(dt: number, other: (r: Ride) => Garb | null, busy: Set<string>) { if (act) playAct(act, dt, garb, walkPose); drawRides(ctx.camera.position, act ? act.ride.id : inside && me.ride ? me.ride.id : null, r => r.by === 'me' ? garb : other(r), busy); }
