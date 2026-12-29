import * as THREE from 'three';
import { Builder, V3, clamp, ctx, lerp, pane } from './core';
import { W, groundAt, heightAt } from './world';
import { PARTS, SIT, pose } from './models';
import { SHAPES, carWheel, shapeOf, vehicle, wheelSpots } from './cars';
import { swarmKind, swarmPut } from './swarm';
import { carColour } from './props';
import { headlights } from './sky';

/** Every vehicle in town: a light shape far off; near the eye the full one, with clear glass and wheels that turn. */
export const KINDS = [...Object.keys(SHAPES).filter(k => k !== 'cabover'), 'truck'];
const FINE = () => ctx.low ? 16 : 34, FAR = 330;
const w = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3(), size = new THREE.Vector3(), white: V3 = [1, 1, 1];
/** Someone sitting: hands on the wheel, all in the colour of the coat. */
export function sitter() { const B = new Builder(), root = new THREE.Matrix4(); pose(SIT, root, (k, mm) => { B.at(mm); PARTS[k](B); }); B.at(null); return B; }
export function buildFleet() {
  for (const k of KINDS) { const own = k === 'lambo' || k === 'bimmer' || k === 'tesla' || k === 'tractor', big = k === 'bus' || k === 'truck' || own, near = own ? 12 : big ? 6 : 26, f = vehicle(k, true), s = shapeOf(k); swarmKind(k, vehicle(k, false).body, own ? 24 : big ? 12 : 420); swarmKind(k + '+', f.body, near); swarmKind(k + '*', f.glass, near, pane, false); swarmKind(k + 'o', carWheel(s.wheel, s.wr, 1, true), near * 6); }
  swarmKind('sitter', sitter(), 24);
  for (const [x, z, h, s] of W.parked) { const kind = ['hatch', 'sedan2', 'suv', 'wagon', 'sedan', 'sedan2', 'hatch', 'wagon', 'suv', 'hatch', 'van', 'sedan2', 'suv'][s % 13], c = Math.cos(h), n = Math.sin(h), p = shapeOf(kind), y = (f: number, r: number) => heightAt(x + c * f - n * r, z + n * f + c * r), a = y(p.xf, 0), b = y(p.xb, 0), l = y(0, -.8), r = y(0, .8);
    parked.push({ kind, x, z, h, gone: false, tint: kind === 'van' ? VAN[(s >> 3) % 4] : carColour(s >> 3), m: new THREE.Matrix4().compose(new THREE.Vector3(x, lerp(b, a, -p.xb / (p.xf - p.xb)), z), new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.atan2(l - r, 1.6), -h, Math.atan2(a - b, p.xf - p.xb), 'YZX')), one) }); }
}
export const VAN: V3[] = [[.9, .9, .88], [.88, .89, .9], [.72, .74, .76], [.2, .3, .45]];
interface Still { kind: string; x: number; z: number; h: number; gone: boolean; tint: V3; m: THREE.Matrix4 } export const parked: Still[] = []; let around: Still[] = [], ax = 1e9, az = 0;
export function drawWheels(kind: string, at: THREE.Matrix4, roll: number, steer: number, suspension = false) {
  const s = shapeOf(kind);
  for (const [x, y, z, k, b] of wheelSpots(s, kind)) {
    q.setFromEuler(e.set(0, (k < 0 ? Math.PI : 0) - (x > .5 ? steer : 0), -roll / (s.wr * b) * k, 'YXZ'));
    w.compose(v.set(x, y, z), q, b === 1 ? one : size.setScalar(b)).premultiply(at);
    if (suspension) {
      // The body can pitch and lean without lifting tyres off a flat road.
      const p = w.elements, floor = groundAt(p[12], p[14], at.elements[13]+.6);
      p[13] += clamp(floor + y - p[13], -.14, .14);
    }
    swarmPut(kind + 'o', w, white);
  }
}
export function drawVehicle(kind: string, at: THREE.Matrix4, tint: V3, d: number, roll = 0, steer = 0, driver = false, off = 16, suspension = false) {
  if (off < 0) { const p = shapeOf(kind), c = kind === 'truck' ? [3.95, -4.7] : [p.L / 2, -p.L / 2]; headlights(at, c[0], kind === 'bus' || kind === 'truck' ? .8 : .68, p.W / 2 - .3, c[1], d); }
  if (d > FINE()) { swarmPut(kind, at, tint, off); return; } swarmPut(kind + '+', at, tint, off); swarmPut(kind + '*', at, white); const s = shapeOf(kind); drawWheels(kind, at, roll, steer, suspension);
  if (driver) swarmPut('sitter', w.makeTranslation(s.driver[0] + (kind === 'truck' ? 2.95 : 0), s.driver[1], s.driver[2]).premultiply(at), [tint[2] * .5 + .1, .22, .25]);
}
export function drawParked(x: number, z: number) {
  if (Math.hypot(x - ax, z - az) > 8) { ax = x; az = z; around = parked.filter(p => Math.hypot(p.x - x, p.z - z) < FAR); } for (const p of around) if (!p.gone) drawVehicle(p.kind, p.m, p.tint, Math.hypot(p.x - x, p.z - z));
}
