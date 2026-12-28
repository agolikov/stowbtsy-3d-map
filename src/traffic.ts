import * as THREE from 'three';
import { Builder, L, U, V3, clamp, ctx, damp, hex, lerp, rng, wrap } from './core';
import { F, W, Way, addTrunk, onRoad, crossingsOf, deckAt, groundAt, heightAt, nearestWay, node } from './world';
import { BikeStyle, bikeBars, bikeFrame, bikeWheel, pose, trainCar } from './models';
import { flow, rides } from './rides';
import { now as air, beginLights, endLights, headlights } from './sky';
import { PLAZAS, firm, lively, outside, room, standOn, wayOn } from './life';
import { atZebra, footing, goOn, layPavements, setOut, spots, spotsNear } from './pavement';
import { spanOf } from './cars';
import { VAN, buildFleet, parked, drawParked, drawVehicle } from './fleet';
import { swarmBegin, swarmEnd, swarmKind, swarmPeople, swarmPut } from './swarm';
import { crowd, me, riderPose, walkPose } from './player';
import { carColour } from './props';
import { goesBy, rolling } from './audio';

const R = rng(77);
// ── the net of streets: which ways meet at each node
const at = new Map<number, [number, number][]>(); export const meets = at;
/** Cars, lorries and buses keep to one-way streets, riders and walkers need not. */
const drives = (ok: (w: Way) => boolean) => ok === PAVED || ok === BIG;
const PAVED = (w: Way) => w[0] <= 4 && !(w[3] & F.dirt), RIDE = (w: Way) => w[0] >= 1 && w[0] <= 6;
interface Walker { wi: number; k: number; dir: number; path: [number, number][]; side: number }
/** Adds the next stretch of road to the path; false at a dead end. */
function extend(a: Walker, ok: (w: Way) => boolean, off: (w: Way) => number, stay: number): boolean {
  let w = W.ways[a.wi], n = a.k + a.dir; if (n < 0 || n >= w[4].length) return false; const here = w[4][n], from = w[4][a.k]; let best: [number, number, number] | null = null, sum = 0; const [ax, az] = node(from), [bx, bz] = node(here), h = Math.atan2(bz - az, bx - ax);
  const l = Math.hypot(bx - ax, bz - az) || 1, o = off(w) * a.side, ux = (bx - ax) / l, uz = (bz - az) / l; const cut = Math.min(l * .3, 4); if (l > .5) { a.path.push([ax + ux * cut - uz * o, az + uz * cut + ux * o], [bx - ux * cut - uz * o, bz - uz * cut + ux * o]); }
  for (const [wi, k] of at.get(here) ?? []) { const q = W.ways[wi]; if (!ok(q)) continue; for (const d of [1, -1]) { const e = k + d; if (e < 0 || e >= q[4].length || q[4][e] === from) continue; if (d < 0 && q[3] & F.one && drives(ok)) continue; const [cx, cz] = node(q[4][e]), t = Math.abs(wrap(Math.atan2(cz - bz, cx - bx) - h)); if (t > 2.4) continue; const p = (wi === a.wi ? stay : 1) * (1.2 - t / 2.6) * (q[0] <= 2 ? 1.6 : 1); sum += p; if (R() * sum < p) best = [wi, k, d]; } }
  if (!best) return false; a.wi = best[0]; a.k = best[1]; a.dir = best[2]; return true;
}
interface Car extends Walker { kind: string; tint: V3; x: number; z: number; y: number; h: number; v: number; len: number; roll: number; max: number; wait: number; horn: number; tilt: number; pit: number; steer: number; /** for how long yet it keeps to the kerb to let a car by that stood nose to nose with it */ polite: number }
interface Man extends Walker { x: number; z: number; y: number; h: number; v: number; s: number; want: number; look: V3[]; coat: boolean; shawl: boolean; size: number; bike: boolean; fem: boolean; talk: number; near: number; /** a stroller on a square: which square, how long to stand yet, and beside whom */ plaza: boolean; sq: number; rest: number; mate: number; /** on foot: the two places of the pavement between which they are, how far to the right they keep, and the zebra they are at */ from: number; at: number; lane: number; zebra: number; on: boolean; /** how long the player has stood in their way */ held: number }
const cars: Car[] = [], men: Man[] = [];
let roads: number[] = [], paths: number[] = [];
const COAT = [0x3c4a5c, 0x7a3a34, 0x2f3438, 0x8a7a5a, 0x4f6a58, 0xa8643a, 0x6a5a78, 0xb8b0a0, 0x35506a, 0x9a3f5a].map(hex), TROU = [0x2c3440, 0x3a3a3c, 0x5a5248, 0x24344a, 0x44403a].map(hex), HATS = [0x4a3a2c, 0x2a2624, 0x8a6a42, 0x6a452c, 0x7a3a24, 0xb89860].map(hex);
export let CARS = 24, MEN = 52, STROLL = 34;

// ── railway
interface Line { p: [number, number][]; s: number[]; len: number }
const lines: Line[] = []; interface Train { line: Line; s: number; v: number; cars: string[]; dir: number; next: number; stop?: number; wait?: number }
const trains: Train[] = []; const LENS: Record<string, number> = { head: 22.2, mid: 22.2, loco: 19.8, tank: 12.1, box: 14.2 };
/** A visit begins off the train from Minsk: it rolls in beside the platform, or already stands there, and leaves half a minute later. */
export function arrive(x: number, z: number, there: boolean) {
  const t = trains[0]; if (!t) return; let best = 60, s0 = 0, line: Line | null = null; for (const l of lines) for (let s = 0; s < l.len; s += 2) { const p = onLine(l, s), d = Math.hypot(p[0] - x, p[1] - z); if (d < best) { best = d; s0 = s; line = l; } } if (!line) return;
  const free = lines.find(l => l !== line); for (const o of trains) if (o !== t && o.line === line && free) { o.s *= free.len / o.line.len; o.line = free; }
  t.line = line; t.dir = -1; t.next = 0; t.wait = 30; t.stop = s0 - 66; t.s = there ? t.stop : t.stop + 80; t.v = 0;
}
/** Slows a train down to its stop, lets it stand, and sends it on. */
function drive(t: Train, dt: number) {
  if (t.stop === undefined) return; const left = (t.stop - t.s) * t.dir; if (t.wait! > 0) { if (left > .05) { t.v = Math.max(.2, Math.sqrt(2.6 * left)); if (t.v * dt > left) t.v = left / dt; } else { t.v = 0; t.wait! -= dt; } } else { t.v = Math.min(19, t.v + .7 * dt); if (t.v >= 19) t.stop = undefined; }
}
export const passing = { d: 1e9, x: 0, z: 0, v: 0, freight: false };
function findLines() {
  const rail = (w: Way) => w[0] === 9 && !!(w[3] & F.main); const starts: [number, number, number][] = []; W.ways.forEach((w, wi) => { if (!rail(w)) return; for (const [k, d] of [[0, 1], [w[4].length - 1, -1]]) { const n = (at.get(w[4][k]) ?? []).filter(([q]) => W.ways[q][0] === 9); const [x, z] = node(w[4][k]); if (n.length === 1 && Math.max(Math.abs(x), Math.abs(z)) > 3500) starts.push([wi, k, d]); } });
  for (const [wi0, k0, d0] of starts) { let wi = wi0, k = k0, d = d0; const p: [number, number][] = [node(W.ways[wi][4][k])]; let h: number | null = null; for (let g = 0; g < 4000; g++) { const w = W.ways[wi], n = k + d; if (n >= 0 && n < w[4].length) { const q = node(w[4][n]), l = p[p.length - 1]; if (Math.hypot(q[0] - l[0], q[1] - l[1]) > .3) { h = Math.atan2(q[1] - l[1], q[0] - l[0]); p.push(q); } k = n; } let best: [number, number, number] | null = null, bt = .5; const c = W.ways[wi][4][k], [cx, cz] = node(c); for (const [q, e] of at.get(c) ?? []) { const v = W.ways[q]; if (v[0] !== 9) continue; for (const s of [1, -1]) { const m = e + s; if (m < 0 || m >= v[4].length) continue; const [x, z] = node(v[4][m]), t = h === null ? 0 : Math.abs(wrap(Math.atan2(z - cz, x - cx) - h)) + (v[3] & F.main ? 0 : .12); if (t < bt) { bt = t; best = [q, e, s]; } } } if (!best) break; [wi, k, d] = best; }
    // only the stretch across our map counts
    const inn = (q: [number, number]) => Math.max(Math.abs(q[0]), Math.abs(q[1])) < 4100; let i0 = p.findIndex((q, i) => inn(q) || (i + 1 < p.length && [.25, .5, .75].some(t => inn([lerp(q[0], p[i + 1][0], t), lerp(q[1], p[i + 1][1], t)])))), i1 = p.length - 1; while (i1 > i0 && !inn(p[i1]) && !inn(p[i1 - 1])) i1--; if (i0 < 0) continue; p.splice(i1 + 1); p.splice(0, i0);
    const s = [0]; for (let i = 1; i < p.length; i++) s.push(s[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); if (s[s.length - 1] > 4000 && p[0][0] < p[p.length - 1][0]) lines.push({ p, s, len: s[s.length - 1] }); }
}
function onLine(l: Line, s: number): [number, number] { let a = 0, b = l.s.length - 1; if (s <= 0) { const q = l.p[0], r = l.p[1], d = l.s[1] || 1; return [q[0] + (q[0] - r[0]) / d * -s, q[1] + (q[1] - r[1]) / d * -s]; } if (s >= l.len) { const q = l.p[b], r = l.p[b - 1], d = l.s[b] - l.s[b - 1] || 1; return [q[0] + (q[0] - r[0]) / d * (s - l.len), q[1] + (q[1] - r[1]) / d * (s - l.len)]; } while (b - a > 1) { const m = a + b >> 1; l.s[m] <= s ? a = m : b = m; } const t = (s - l.s[a]) / (l.s[b] - l.s[a] || 1); return [lerp(l.p[a][0], l.p[b][0], t), lerp(l.p[a][1], l.p[b][1], t)]; }
let gates: { x: number; z: number }[] = []; let lampsOn: THREE.InstancedMesh;

export function buildTraffic() {
  if (ctx.low) { CARS = 11; MEN = 20; STROLL = 14; }
  W.ways.forEach((w, wi) => { w[4].forEach((n, k) => { (at.get(n) ?? at.set(n, []).get(n)!).push([wi, k]); }); if (PAVED(w)) roads.push(wi); if (RIDE(w)) paths.push(wi); });
  fetch('world/walk.json').then(r => { if (!r.ok) throw new Error(String(r.status)); return r.json(); }).then(n => { layPavements(n); started = false; }).catch(e => console.error('no pavements, so nobody is out walking:', e));
  buildFleet(); swarmPeople(150); for (const st of ['basket', 'mtb', 'road', 'moto'] as BikeStyle[]) { swarmKind('bframe_' + st, bikeFrame(null, st), 80); swarmKind('bbars_' + st, bikeBars(null, st), 80); swarmKind('bwheel_' + st, bikeWheel(st), 160); } swarmKind('bframe', bikeFrame(null), 50); swarmKind('bbars', bikeBars(null), 50); swarmKind('bwheel', bikeWheel(), 100); for (const k of ['head', 'mid', 'loco', 'tank', 'box'] as const) swarmKind('t_' + k, trainCar(k), k === 'tank' || k === 'box' ? 44 : 8);
  findLines(); if (lines.length) { const a = lines[0], b = lines[lines.length > 1 ? 1 : 0]; trains.push({ line: a, s: a.len * .2, v: 19, cars: ['head', 'mid', 'mid', 'head'], dir: 1, next: 0 }, { line: b, s: b.len * .95, v: 15, cars: ['loco', ...Array.from({ length: 22 }, (_, i) => i % 7 < 4 ? 'tank' : 'box')], dir: -1, next: 0 }); }
  // level crossings: crossed boards and two lamps that wink when a train is near
  const B = new Builder(), heads: V3[] = []; const seen: number[][] = []; for (const c of crossingsOf(w => w[0] === 9 && !(w[3] & F.bridge), w => w[0] <= 4 && !(w[3] & F.bridge))) { const r = W.ways[c.b.w], l = Math.hypot(c.b.bx - c.b.ax, c.b.bz - c.b.az) || 1, ux = (c.b.bx - c.b.ax) / l, uz = (c.b.bz - c.b.az) / l; gates.push({ x: c.x, z: c.z }); for (const s of [1, -1]) { const x = c.x + ux * 7 * s - uz * (r[2] / 2 + 1.1) * -s * -1, z = c.z + uz * 7 * s + ux * (r[2] / 2 + 1.1) * -s * -1; if (seen.some(q => Math.hypot(q[0] - x, q[1] - z) < 16) || nearestWay(x, z, 3.4, w => w[0] === 9) || onRoad(x, z, .2)) continue; seen.push([x, z]); const y = heightAt(x, z), a = Math.atan2(uz * s, ux * s); B.bar([x, y - .2, z], [x, y + 3.2, z], .05, L.metal, [.8, .8, .8], 8); const m = new THREE.Matrix4(); for (const t of [.62, -.62]) { m.makeRotationY(-a).setPosition(x, y + 2.9, z); const mm = m.multiply(new THREE.Matrix4().makeRotationX(t)); B.at(mm).box(.06, -.06, 0, .02, .12, 1.25, L.plain, [.95, .95, .93], 0, true); for (const e of [-.42, 0, .42]) B.box(.072, -.05, e, .006, .1, .2, L.plain, [.78, .1, .08]); B.at(null); } B.place(x, y, z, -a).box(.05, 2.05, 0, .03, .3, .85, L.plain, [.06, .06, .06], 0, true).at(null); for (const e of [-.25, .25]) heads.push([x + Math.cos(a) * .09 - Math.sin(a) * e, y + 2.2, z + Math.sin(a) * .09 + Math.cos(a) * e]); addTrunk(x, z, .1); } }
  if (B.count) { const m = new THREE.Mesh(B.geometry(), carMat()); m.castShadow = true; ctx.scene.add(m); } lampsOn = new THREE.InstancedMesh(new THREE.SphereGeometry(.1, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }), Math.max(1, heads.length)); heads.forEach((h, i) => { lampsOn.setMatrixAt(i, new THREE.Matrix4().setPosition(...h)); lampsOn.setColorAt(i, new THREE.Color(.05, .01, .01)); }); lampsOn.frustumCulled = false; ctx.scene.add(lampsOn); lampPos = heads;
  // colour of leaves of the road users never changes, so all is made at once
  for (let i = 0; i < CARS; i++) cars.push({ kind: ['sedan2', 'hatch', 'suv', 'sedan2', 'wagon', 'sedan', 'van', 'suv', 'bus', 'hatch', 'wagon', 'truck'][i % 12], tint: carColour(i * 7 + 2), wi: -1, k: 0, dir: 1, side: 1, path: [], x: 0, z: 0, y: 0, h: 0, v: 0, len: 4.4, roll: 0, max: 12, wait: 0, horn: 0, tilt: 0, pit: 0, steer: 0, polite: 0 });
  for (const c of cars) { if (c.kind === 'bus') { c.tint = hex(0xe9e4d2); c.len = 11.9; } if (c.kind === 'truck') { c.tint = hex(0x3f6a8a); c.len = 8.6; } if (c.kind === 'van') { c.len = 5.5; c.tint = VAN[0]; } }
  for (let i = 0; i < MEN + STROLL; i++) { const old = i % 5 === 0; men.push({ wi: -1, k: 0, dir: 1, side: 1, path: [], x: 0, z: 0, y: 0, h: 0, v: 0, s: R() * 9, want: old ? .9 : 1.15 + R() * .5, look: [COAT[i % COAT.length], TROU[i % 5], HATS[i % 6]], coat: i % 3 === 0, shawl: old, size: .9 + R() * .14, bike: i < MEN && i % 9 === 4, fem: old || i % 2 === 1, talk: 0, near: 1e9, plaza: i >= MEN, sq: -1, rest: 0, mate: i >= MEN && (i - MEN) % 5 === 1 || i >= MEN && (i - MEN) % 5 === 3 ? i - 1 : -1, from: -1, at: -1, lane: .12 + R() * .4, zebra: -1, on: false, held: 0 }); }
}
let lampPos: V3[] = []; const carMat = () => (ctx.scene.children.find(o => (o as THREE.InstancedMesh).isInstancedMesh) as THREE.InstancedMesh).material as THREE.Material;
/** Puts a road user on some street between r0 and r1 metres away, out of sight if it can be. */
function spawn(a: Walker & { x: number; z: number; y: number; h: number; v: number }, list: number[], ok: (w: Way) => boolean, off: (w: Way) => number, r0: number, r1: number, first: boolean, here?: (x: number, z: number) => boolean) {
  for (let t = 0; t < 22; t++) {
    const g = R() * 6.283, r = Math.sqrt(lerp(r0 * r0, r1 * r1, R())), n = nearestWay(me.x + Math.cos(g) * r, me.z + Math.sin(g) * r, 45, ok); if (!n) continue; const d = Math.hypot(n.x - me.x, n.z - me.z); if (d < r0 * .8 || here && !here(n.x, n.z)) continue;
    if (!first && d < 260) { const vx = n.x - ctx.camera.position.x, vz = n.z - ctx.camera.position.z, q = wrap(Math.atan2(vz, vx) - me.h - me.yaw); if (Math.abs(q) < .9 && d < 200) continue; }
    a.wi = n.wi; a.dir = drives(ok) && n.way[3] & F.one ? 1 : R() < .5 ? 1 : -1; a.k = a.dir > 0 ? n.k : n.k + 1; a.path = []; if (cars.some(c => c !== a as any && c.wi >= 0 && Math.hypot(c.x - n.x, c.z - n.z) < 16) && drives(ok)) continue; const o = off(n.way) * a.side, ux = n.ux * a.dir, uz = n.uz * a.dir; a.x = n.x - uz * o; a.z = n.z + ux * o; a.h = Math.atan2(uz, ux); a.y = groundAt(a.x, a.z); extend(a, ok, off, 5); a.path.shift(); for (let i = 0; i < 3; i++) extend(a, ok, off, 5); if (a.path.length) return true;
  } a.wi = -1; return false; void list;
}
/** Puts somebody on a pavement between r0 and r1 metres away, out of sight if it can be. */
function walkOut(m: Man, r0: number, r1: number, first: boolean, here: (x: number, z: number) => boolean) {
  m.zebra = -1; m.on = false;
  if (spots.length) for (let t = 0; t < (first ? 14 : 3); t++) {
    const g = R() * 6.283, r = Math.sqrt(lerp(r0 * r0, r1 * r1, R())), all = spotsNear(me.x + Math.cos(g) * r, me.z + Math.sin(g) * r, 14); if (!all.length) continue; const i = all[Math.floor(R() * all.length)], { x, z } = spots[i], d = Math.hypot(x - me.x, z - me.z);
    if (d < r0 * .8 || !here(x, z) || !first && !unseen(x, z, d, 200) || !setOut(m, i, R(), R)) continue; m.y = groundAt(m.x, m.z); m.wi = 0; return true;
  } m.wi = -1; return false;
}
/** Is something on wheels too near this zebra, and too fast, to step out before it? */
function coming(i: number) {
  const [x, z, , , w] = W.cross[i], by = (ox: number, oz: number, h: number, v: number) => { if (v < 1.2) return false; const f = (x - ox) * Math.cos(h) + (z - oz) * Math.sin(h), s = Math.abs(-(x - ox) * Math.sin(h) + (z - oz) * Math.cos(h)); return f > -2 && f < 4 + v * 3 && s < w / 2 + 1.5; };
  return me.mode !== 'foot' && by(me.x, me.z, me.v < 0 ? me.h + Math.PI : me.h, Math.abs(me.v)) || cars.some(c => c.wi >= 0 && Math.abs(c.x - x) < 60 && Math.abs(c.z - z) < 60 && by(c.x, c.z, c.h, c.v));
}
const lane = (w: Way) => w[3] & F.one ? 0 : clamp(w[2] / 4, 1.2, 1.9), rideAt = (w: Way) => w[0] <= 4 ? w[2] / 2 - .7 : 0;
const LIM = [17, 14, 12, 9.5, 5.5]; let started = false; const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3(1, 1, 1);
/** Whatever else moves is drawn between the cars and the walkers. */
/** Something on wheels is near enough to be heard as it goes by. */
export const heardPassing = (d: number, x: number, z: number, v: number) => { const a = me.h + me.yaw; goesBy(d, -(x - me.x) * Math.sin(a) + (z - me.z) * Math.cos(a), v); };
export const extra = { f: (_dt: number) => {} };
flow.near = (x, z, r) => cars.flatMap((c, i) => c.wi >= 0 && c.v < 2.2 && Math.hypot(c.x - x, c.z - z) < r ? [{ id: 't' + i + '.' + (taken + 1), kind: c.kind, tint: c.tint, x: c.x, y: c.y, z: c.z, h: c.h, flow: i }] : []); let taken = 0;
/** The car goes to the player, its driver walks off along the street. */
flow.take = i => { const c = cars[i]; taken++; const m = men.filter(m => !m.bike && !m.plaza).sort((a, b) => b.near - a.near)[0], near = spotsNear(c.x, c.z, 40).sort((a, b) => Math.hypot(spots[a].x - c.x, spots[a].z - c.z) - Math.hypot(spots[b].x - c.x, spots[b].z - c.z)); if (m && near.length && setOut(m, near[0], 0, R)) { m.path.unshift([spots[near[0]].x, spots[near[0]].z]); m.wi = 0; m.zebra = -1; m.x = c.x + Math.sin(c.h) * 2.1 - Math.cos(c.h) * .8; m.z = c.z - Math.cos(c.h) * 2.1 - Math.sin(c.h) * .8; m.h = wrap(c.h + Math.PI); m.v = 0; m.near = 3; } c.wi = -1; c.x = 1e6; };
/** The town's own cars, riders and walkers within `r` metres, for the autopilot; `small` ones can be passed without waiting. */
export function movers(r: number) {
  const a: { x: number; z: number; r: number; vx: number; vz: number; small: boolean; h?: number }[] = [], far = (x: number, z: number) => Math.hypot(x - me.x, z - me.z) > r;
  for (const c of cars) { if (c.wi < 0 || far(c.x, c.z)) continue; const C = Math.cos(c.h), S = Math.sin(c.h); for (const o of c.len > 8 ? [-c.len * .4, -c.len * .13, c.len * .13, c.len * .4] : [-c.len * .3, 0, c.len * .3]) a.push({ x: c.x + C * o, z: c.z + S * o, r: c.len > 5 ? 1.2 : .95, vx: C * c.v, vz: S * c.v, small: false, h: c.h }); }
  for (const m of men) if ((m.wi >= 0 || m.sq >= 0) && !far(m.x, m.z)) a.push({ x: m.x, z: m.z, r: .35, vx: Math.cos(m.h) * m.v, vz: Math.sin(m.h) * m.v, small: !m.on }); return a;
}
/** Level crossings nearby that a train is about to pass. */
export const barred: { x: number; z: number }[] = [];
export const honk = { f: (_x: number, _z: number) => {} };
export function resetTraffic() { for (const c of cars) if (Math.hypot(c.x - me.x, c.z - me.z) > 380) c.wi = -1; for (const m of men) if (Math.hypot(m.x - me.x, m.z - me.z) > 150) m.wi = m.sq = -1; started = false; }
let wasOut = -1;
/** Is this spot out of the player's sight, or far enough for somebody to come or go there unnoticed? */
const unseen = (x: number, z: number, d: number, far: number) => d > far || d > 14 && Math.abs(wrap(Math.atan2(z - ctx.camera.position.z, x - ctx.camera.position.x) - me.h - me.yaw)) > 1.1;
/** Finds a stroller a square that has too few people yet. */
function toSquare(m: Man, need: number[]): boolean {
  const l = m.mate >= 0 ? men[m.mate] : null; if (l) { if (l.sq < 0) return false; m.sq = l.sq; [m.x, m.z] = beside(l, .8); }
  else { const k = need.findIndex(n => n > 0); if (k < 0) return false; for (let t = 0; ; t++) { if (t > (started ? 5 : 40)) return false; const q = standOn(k, R, !started); if (!q) return false; const d = Math.hypot(q[0] - me.x, q[1] - me.z); if (started ? !unseen(q[0], q[1], d, 95) : d < 4) continue; [m.x, m.z] = q; break; } m.sq = k; m.rest = R() < .6 ? R() * 25 : 0; m.path = []; if (!m.rest) amble(m); }
  need[m.sq]--; m.h = R() * 6.283; m.v = 0; m.y = groundAt(m.x, m.z); m.near = Math.hypot(m.x - me.x, m.z - me.z); return true;
}
/** Where the second of a pair goes: at the left of the first, or behind them where the paving is narrow. */
function beside(l: Man, k: number): [number, number] { const x = l.x + Math.sin(l.h) * k, z = l.z - Math.cos(l.h) * k; return firm(x, z) ? [x, z] : [l.x - Math.cos(l.h) * .9, l.z - Math.sin(l.h) * .9]; }
/** Picks another spot on the square and the way there over the paving. */
function amble(m: Man) { const g = standOn(m.sq, R); m.path = g && Math.hypot(g[0] - m.x, g[1] - m.z) > 5 ? wayOn(m.sq, m, g) : []; if (!m.path.length) m.rest = 2 + R() * 3; }
/** One step of a stroller: across the square to some spot, a while there, and on; the second of a pair keeps beside the first and turns to them when they stand. */
function stroll(m: Man, dt: number): [want: number, turn: number] {
  const l = m.mate >= 0 ? men[m.mate] : null; if (l) { const still = l.rest > 0, [x, z] = still ? firm(l.x + Math.cos(l.h) * 1.15, l.z + Math.sin(l.h) * 1.15) ? [l.x + Math.cos(l.h) * 1.15, l.z + Math.sin(l.h) * 1.15] : [m.x, m.z] : beside(l, .75), d = Math.hypot(x - m.x, z - m.z); m.rest = still && d < .5 ? 1 : 0; return d < .22 || m.rest ? [0, wrap((still ? Math.atan2(l.z - m.z, l.x - m.x) : l.h) - m.h)] : [clamp(l.v + (d - .2) * 1.4, .3, 2), wrap(Math.atan2(z - m.z, x - m.x) - m.h)]; }
  if (m.rest > 0) { m.rest -= dt; if (m.rest <= 0) amble(m); return [0, 0]; } while (m.path.length && Math.hypot(m.path[0][0] - m.x, m.path[0][1] - m.z) < .45) m.path.shift(); const p = m.path[0]; if (!p) { m.rest = 3 + R() * 24; return [0, 0]; } return [m.want * .85, wrap(Math.atan2(p[1] - m.z, p[0] - m.x) - m.h)];
}
/** How far a car may still roll before a zebra that somebody is on or waits at; no end to it if they are out of its way or it can no longer stop. */
function yields(c: Car, m: Man) {
  const [x, z, , , w] = W.cross[m.zebra], C = Math.cos(c.h), S = Math.sin(c.h), f = (x - c.x) * C + (z - c.z) * S - c.len / 2 - 2.6; if (f < -1 || f > 45 || Math.abs(-(x - c.x) * S + (z - c.z) * C) > w / 2 + 1.5 || f < c.v * c.v / 11 - .6) return 1e9;
  const s = -(m.x - c.x) * S + (m.z - c.z) * C, go = -Math.cos(m.h) * S + Math.sin(m.h) * C; return m.on && s * go > 0 && Math.abs(s) > 2.4 ? 1e9 : Math.max(0, f);
}
export function updateTraffic(dt: number, full = true) {
  crowd.length = 0; rolling.k = 0; swarmBegin(); beginLights(); dt = Math.min(dt, .06); const eye = ctx.camera.position; drawParked(eye.x, eye.z); extra.f(dt);
  // trains first, since cars wait for them
  passing.d = 1e9; for (const t of trains) { const L0 = t.cars.reduce((a, c) => a + LENS[c], 0); if (flow.closed && t.next <= 0) { t.s = t.dir > 0 ? -40 : t.line.len + 40; t.next = 8 + R() * 20; } if (t.next > 0) { if (!flow.closed) t.next -= dt; continue; } drive(t, dt); t.s += t.v * t.dir * dt; if (t.dir > 0 ? t.s - L0 > t.line.len + 60 : t.s + L0 < -60) { t.dir = -t.dir; t.s = t.dir > 0 ? -40 : t.line.len + 40; t.next = 25 + R() * 45; continue; }
    let o = 0; t.cars.forEach((k, i) => { const l = LENS[k], s = t.s - t.dir * (o + l / 2); o += l; const b = l * .33, f = onLine(t.line, s + t.dir * b), r = onLine(t.line, s - t.dir * b), x = (f[0] + r[0]) / 2, z = (f[1] + r[1]) / 2; if (Math.abs(x) > 3860 || Math.abs(z) > 3860) return; const d = Math.hypot(x - eye.x, z - eye.z); const far = d + 340 * Math.max(0, 1 - t.v / 6); if (far < passing.d) { passing.d = far; passing.x = x; passing.z = z; passing.v = t.v; passing.freight = t.cars[0] === 'loco'; } const ry = (p: [number, number]) => Math.max(heightAt(...p), deckAt(p[0], p[1], 1e9)), yf = ry(f), yb = ry(r); if (d < 2600) { const back = k === 'head' && i > 0; q.setFromEuler(e.set(0, -Math.atan2(f[1] - r[1], f[0] - r[0]) + (back ? Math.PI : 0), Math.atan2(yf - yb, 2 * b) * (back ? -1 : 1), 'YZX')); swarmPut('t_' + k, m4.compose(v3.set(x, (yf + yb) / 2 + .5, z), q, s3), [1, 1, 1]); if (i === 0 && (k === 'head' || k === 'loco')) headlights(m4, l / 2, 1.5, .8, -l / 2, d); } if (d < 40) for (let g = -l / 2; g <= l / 2; g += 2.5) crowd.push([x + (f[0] - r[0]) / (2 * b) * g, z + (f[1] - r[1]) / (2 * b) * g, 1.7]); }); }
  const trainNear = (x: number, z: number, r: number) => trains.some(t => { if (t.next > 0) return false; const L0 = t.cars.reduce((a, c) => a + LENS[c], 0); for (let s = 60; s > -L0; s -= 40) { const p = onLine(t.line, t.s + t.dir * s); if (Math.hypot(p[0] - x, p[1] - z) < r) return true; } return false; });
  const wink = Math.sin(U.time.value * 6) > 0; lampPos.forEach((p, i) => { if (Math.hypot(p[0] - eye.x, p[2] - eye.z) > 300) return; const on = trainNear(p[0], p[2], 130) && (i % 2 === 0) === wink; lampsOn.setColorAt(i, col.setRGB(on ? 4 : .06, on ? .15 : .01, on ? .1 : .01)); }); if (lampsOn.instanceColor) lampsOn.instanceColor.needsUpdate = true;
  barred.length = 0; for (const g of gates) if (Math.abs(g.x - me.x) < 120 && Math.abs(g.z - me.z) < 120 && trainNear(g.x, g.z, 125)) barred.push(g);
  for (const c of cars) {
    if (flow.closed) { c.wi = -1; c.x = 1e6; continue; } const d = Math.hypot(c.x - me.x, c.z - me.z); if (c.wi < 0 || d > 520) { if (!spawn(c, roads, c.kind === 'bus' || c.kind === 'truck' ? BIG : PAVED, lane, started ? 200 : 30, 440, !started)) continue; c.v = 6; }
    const w = W.ways[c.wi]; while (c.path.length < 6) if (!extend(c, c.kind === 'bus' || c.kind === 'truck' ? BIG : PAVED, lane, 6) && !(c.path.length < 4 && extend(c, PAVED, lane, 6))) break; const look = 3.2 + c.v * .55 + (c.len > 8 ? 2 : 0); while (c.path.length > 1 && (Math.hypot(c.path[0][0] - c.x, c.path[0][1] - c.z) < look || (c.path[0][0] - c.x) * Math.cos(c.h) + (c.path[0][1] - c.z) * Math.sin(c.h) < 0)) c.path.shift(); const p = c.path[0]; if (!p || c.path.length === 1 && Math.hypot(p[0] - c.x, p[1] - c.z) < 5) { c.wi = d > 60 ? -1 : c.wi; if (w[3] & F.one) c.wi = -1; else if (d <= 60) { c.v = 0; c.path = []; c.dir = -c.dir; const n = W.ways[c.wi][4].length; c.k = clamp(c.k, 0, n - 1); if (!extend(c, PAVED, lane, 6)) c.k = c.dir > 0 ? 0 : n - 1; } continue; }
    const kerb = Math.min(1, c.polite) * .9, turn = wrap(Math.atan2(p[1] + Math.cos(c.h) * kerb - c.z, p[0] - Math.sin(c.h) * kerb - c.x) - c.h); let lim = LIM[Math.min(4, w[0])] * (.85 + (c.tint[0] * 7 % 1) * .25); const p2 = c.path[Math.min(2, c.path.length - 1)], t2 = Math.abs(wrap(Math.atan2(p2[1] - c.z, p2[0] - c.x) - c.h)); lim = Math.min(lim, lim / (1 + 2.4 * Math.max(Math.abs(turn), t2 * .8)));
    // who is ahead?
    const ch = Math.cos(c.h), sh = Math.sin(c.h); let gap = 1e9; const block = (x: number, z: number, r: number, vv: number) => { const dx = x - c.x, dz = z - c.z, f = dx * ch + dz * sh, s = -dx * sh + dz * ch; if (f > 0 && f < 12 + c.v * 1.9 && Math.abs(s) < 1.15 + r) { gap = Math.min(gap, f - c.len / 2 - r - 1.4 + vv * .8); } }; for (const o of cars) if (o !== c && o.wi >= 0 && Math.abs(o.x - c.x) < 50 && Math.abs(o.z - c.z) < 50) { const same = Math.cos(o.h - c.h); if (same > -.5) block(o.x - Math.cos(o.h) * o.len * .3, o.z - Math.sin(o.h) * o.len * .3, 1, o.v * Math.max(0, same)); } block(me.x, me.z, me.mode === 'car' ? c.polite > 0 ? 1 : 1.9 : .6, Math.max(0, me.v * Math.cos(me.h - c.h))); const byMe = gap < 7 && d < 14; for (const o of rides.values()) if (o.by !== 'me' && Math.abs(o.x - c.x) < 40 && Math.abs(o.z - c.z) < 40) { const p = spanOf(o.kind); for (const f of [p.x0 + 1, (p.x0 + p.x1) / 2, p.x1 - 1]) block(o.x + Math.cos(o.h) * f, o.z + Math.sin(o.h) * f, p.w / 2, 0); } for (const m of men) { if (m.bike || !m.plaza && m.wi < 0) continue; if (d < 160 && m.near < 160) block(m.x, m.z, .35, 0); if (m.zebra >= 0) gap = Math.min(gap, yields(c, m)); } for (const g of gates) { if (Math.abs(g.x - c.x) > 40 || Math.abs(g.z - c.z) > 40) continue; const f = (g.x - c.x) * ch + (g.z - c.z) * sh; if (f > 5 && f < 30 && Math.abs(-(g.x - c.x) * sh + (g.z - c.z) * ch) < 5 && trainNear(g.x, g.z, 110)) gap = Math.min(gap, f - 7 - c.len / 2); }
    if (gap < 1e8) lim = Math.min(lim, Math.max(0, gap) * .75); if (byMe && c.v < .4) { c.wait += dt; if (c.wait > 5 && c.horn <= 0) { honk.f(c.x, c.z); c.horn = 9; } if (c.wait > 14) lim = Math.max(lim, 1.2); } else c.wait = 0; c.horn -= dt; if (c.wait > 1.2 && me.mode === 'car' && Math.cos(me.h - c.h) < .7) c.polite = 9; else if (c.polite > 0) c.polite -= dt;
    c.v += clamp(lim - c.v, -7.5 * dt, 1.9 * dt); if (c.v < .02) c.v = 0; c.h = wrap(c.h + clamp(2 * c.v * Math.sin(turn) / look, -c.v / 4.6, c.v / 4.6) * dt); c.x += Math.cos(c.h) * c.v * dt; c.z += Math.sin(c.h) * c.v * dt; const b = c.len * .3, a = groundAt(c.x + ch * b, c.z + sh * b, c.y + 1.5), z = groundAt(c.x - ch * b, c.z - sh * b, c.y + 1.5); c.y = (a + z) / 2; c.pit = damp(c.pit, Math.atan2(a - z, 2 * b), 9, dt);
    q.setFromEuler(e.set(0, -c.h, c.pit, 'YZX')); c.roll += c.v * dt; c.steer = damp(c.steer, clamp(turn * 1.1, -.5, .5), 6, dt); drawVehicle(c.kind, m4.compose(v3.set(c.x, c.y, c.z), q, s3), c.tint, Math.hypot(c.x - eye.x, c.z - eye.z, c.y - eye.y), c.roll, c.steer, true, lim < c.v - .5 || lim < .25 ? -32 : -16); if (d < 62) heardPassing(d, c.x, c.z, c.v); if (d < 30) for (const o of c.len > 8 ? [-c.len * .36, 0, c.len * .36] : [-c.len * .27, c.len * .27]) crowd.push([c.x + ch * o, c.z + sh * o, c.len > 5 ? 1.25 : 1.0]);
  }
  // where many players have come together the town's own walkers make room for them
  const out = flow.closed ? 0 : outside((air.ms / 3600e3 + 3) % 24, air.rain, air.wx.temp), here = lively(me.x, me.z), jumped = Math.abs(out - wasOut) > .2; wasOut = out; const walkers = Math.min(Math.round(MEN * out * here), Math.max(6, MEN - flow.company));
  const need = PLAZAS.map((p, k) => Math.hypot(p.x - me.x, p.z - me.z) > 170 + p.r ? 0 : Math.min(room(k, !started), Math.round(STROLL * .85 * p.w * out * (1 - Math.min(.7, flow.company / 60))))); for (const m of men) if (m.sq >= 0) need[m.sq]--;
  for (let i = 0; i < men.length; i++) {
    const m = men[i]; m.near = Math.hypot(m.x - me.x, m.z - me.z);
    const pal = m.mate >= 0 && m.sq >= 0 ? men[m.mate] : null; if (pal && pal.sq !== m.sq) { need[m.sq]++; m.sq = -1; }
    if (m.plaza ? m.sq >= 0 && need[m.sq] < 0 && !pal : m.wi >= 0 && i >= walkers) if (jumped || unseen(m.x, m.z, m.near, 120)) { if (m.sq >= 0) need[m.sq]++; m.wi = m.sq = -1; }
    if (m.plaza) { if (m.sq >= 0 && m.near > 260) { need[m.sq]++; m.sq = -1; } if (m.sq < 0 && !toSquare(m, need)) continue; } else if (m.wi < 0 && i >= walkers) continue;
    const far = m.bike ? 230 : 165; if (!m.plaza && (m.wi < 0 || m.near > far + 25)) { m.side = 1; const some = (x: number, z: number) => R() * Math.max(here, .3) < lively(x, z); if (!(m.bike ? spawn(m, paths, RIDE, rideAt, started ? 70 : 9, far, !started, some) : walkOut(m, started ? 70 : 9, far, !started, some))) continue; m.v = m.bike ? 4 : m.want; }
    let want = 0, turn = 0; if (m.plaza) [want, turn] = stroll(m, dt); else if (!m.bike) {
    while (m.path.length < 3) goOn(m, R); while (m.path.length > 1 && Math.hypot(m.path[0][0] - m.x, m.path[0][1] - m.z) < (m.zebra >= 0 ? .2 : .45)) { m.path.shift(); if (m.path.length < 3) goOn(m, R); }
    const p = m.path[0], y = atZebra(m); want = m.want; turn = wrap(Math.atan2(p[1] - m.z, p[0] - m.x) - m.h); m.zebra = y ? y.i : -1; m.on = !!y?.on; if (y && !y.on && coming(y.i)) want = 0; } else {
    while (m.path.length < 4) if (!extend(m, RIDE, rideAt, 3)) break; while (m.path.length > 1 && Math.hypot(m.path[0][0] - m.x, m.path[0][1] - m.z) < 3) m.path.shift(); const p = m.path[0]; if (!p || m.path.length === 1 && Math.hypot(p[0] - m.x, p[1] - m.z) < 1.2) { m.dir = -m.dir; m.path = []; m.k = clamp(m.k, 0, W.ways[m.wi][4].length - 1); if (!extend(m, RIDE, rideAt, 3)) m.k = m.dir > 0 ? 0 : W.ways[m.wi][4].length - 1; continue; }
    want = 4.3; turn = wrap(Math.atan2(p[1] - m.z, p[0] - m.x) - m.h); }
    const dx = me.x - m.x, dz = me.z - m.z, f = dx * Math.cos(m.h) + dz * Math.sin(m.h), s = -dx * Math.sin(m.h) + dz * Math.cos(m.h); if (m.near < 7 && Math.abs(me.v) > 2 && !m.bike) { const g = (s > 0 ? -1 : 1) * dt * 1.5, x = m.x - Math.sin(m.h) * g, z = m.z + Math.cos(m.h) * g; if (m.on || (m.plaza ? firm(x, z) : footing(x, z))) { m.x = x; m.z = z; } } else if (f > 0 && f < 2.2 && Math.abs(s) < .8) {
      // they stop before the player, and after a moment go round
      if ((m.held += dt) < 1.2 || m.bike) want = 0; else { const g = (s > 0 ? -1 : 1) * dt * .9, x = m.x - Math.sin(m.h) * g, z = m.z + Math.cos(m.h) * g; want *= .6; if (m.plaza ? firm(x, z) : footing(x, z)) { m.x = x; m.z = z; } }
    } else if (m.near > 3) m.held = 0;
    m.v = damp(m.v, want, 4, dt); m.h = wrap(m.h + clamp(turn * (m.bike ? 2.4 : 5), -4, 4) * dt); const mv = m.v * Math.max(.15, Math.cos(turn)); m.x += Math.cos(m.h) * mv * dt; m.z += Math.sin(m.h) * mv * dt; m.y = groundAt(m.x, m.z, m.y + 1); m.s += m.bike ? mv * dt * 1.15 : mv * dt / .72;
    if (m.near < 30) crowd.push([m.x, m.z, .3]); if (!full && m.near > 60) continue; const [ct, tr, ht] = m.look;
    if (m.bike) { const lean = clamp(turn * m.v * .12, -.25, .25), fx = m.x + Math.cos(m.h), fz = m.z + Math.sin(m.h); q.setFromEuler(e.set(lean, -m.h, Math.atan2(groundAt(fx, fz, m.y + 1) - m.y, 1.06), 'YZX')); m4.compose(v3.set(m.x, m.y, m.z), q, s3); const root = m4.clone(); swarmPut('bframe', root, ct); swarmPut('bbars', m4.copy(root).multiply(t4.makeTranslation(.76, .75, 0)), ct); for (const x of [0, 1.06]) swarmPut('bwheel', m4.copy(root).multiply(t4.makeRotationZ(-m.s * 2.6).setPosition(x, .335, 0)), [1, 1, 1]); pose({ ...riderPose(m.s, m.v), fem: m.fem }, root, (k, mm) => swarmPut('b_' + k, mm, k === 'thigh' || k === 'shin' ? tr : k === 'head' || k === 'long' ? ht : ct)); }
    else { m4.compose(v3.set(m.x, m.y, m.z), q.setFromEuler(e.set(0, -m.h, 0)), t3.setScalar(m.size)); const P = walkPose(m.s, m.v); P.coat = m.coat; P.shawl = m.shawl; P.fem = m.fem; if (m.plaza && m.rest > 0 && (m.mate >= 0 || men[i + 1]?.mate === i)) { const g = Math.max(0, Math.sin(air.ms * .0006 + i * 2.1)) * (.5 + .5 * Math.sin(performance.now() * .004 + i)); P.ur = .12 + g * .5; P.fr = .3 + g * 1.2; } if (m.shawl) P.lean = .1; pose(P, m4, (k, mm) => swarmPut('b_' + k, mm, k === 'thigh' || k === 'shin' ? tr : k === 'head' || k === 'long' || k === 'shawl' ? ht : ct)); }
  }
  started = true; swarmEnd(); endLights();
}
const BIG = (w: Way) => w[0] <= 2 && !(w[3] & F.dirt), t4 = new THREE.Matrix4(), t3 = new THREE.Vector3(), col = new THREE.Color();
export const debug = { parked, drawVehicle, cars, men, trains, lines, gates };

