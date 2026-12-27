import * as THREE from 'three';
import { Builder, L, TINT, V3, hex, lerp } from './core';
import type { Shape } from './cars';
import { MOTO, motoBars, motoFrame, motoWheel } from './machines';

const T = TINT;
/** A ring of a loft: half-sizes, squareness from round (2) to boxy (5), and an offset. */
export function ring(y: number, rx: number, rz: number, ox = 0, oz = 0, n = 12, pw = 2.4): V3[] {
  const out: V3[] = []; for (let i = 0; i < n; i++) { const t = i / n * 2 * Math.PI, c = Math.cos(t), s = -Math.sin(t); out.push([ox + Math.sign(c) * Math.pow(Math.abs(c), 2 / pw) * rx, y, oz + Math.sign(s) * Math.pow(Math.abs(s), 2 / pw) * rz]); } return out;
}
const loft = (B: Builder, r: V3[][], l: number, c: V3) => B.skin(r[0][0][1] <= r[r.length - 1][0][1] ? r : [...r].reverse(), l, c);
const W1: V3 = [1, 1, 1], SKIN = hex(0xd9a98a);

// ── people: each part hangs from its joint; +x is ahead, +z to the right
export const PARTS: Record<string, (B: Builder) => void> = {
  torso: B => loft(B, [ring(-.06, .11, .165), ring(0, .125, .18), ring(.12, .118, .165), ring(.28, .135, .19), ring(.42, .135, .205), ring(.5, .11, .19), ring(.55, .07, .1), ring(.6, .055, .062)], T + L.cloth, W1),
  coat: B => loft(B, [ring(-.42, .17, .22), ring(-.2, .155, .21), ring(0, .14, .19), ring(.12, .125, .168), ring(.28, .14, .19), ring(.42, .138, .205), ring(.5, .112, .19), ring(.55, .075, .1), ring(.61, .066, .072)], T + L.cloth, W1),
  head: B => { loft(B, [ring(-.02, .05, .05, -.01), ring(.05, .052, .052, 0), ring(.08, .078, .06, .012), ring(.13, .095, .072, .008), ring(.19, .1, .077), ring(.25, .092, .072, -.006), ring(.295, .055, .045, -.01)], L.skin, SKIN); B.box(.098, .145, 0, .03, .04, .026, L.skin, SKIN); loft(B, [ring(.12, .055, .08, -.05), ring(.19, .078, .084, -.032), ring(.25, .102, .083, -.008), ring(.3, .07, .058, -.012), ring(.315, .03, .025, -.012)], T + L.cloth, W1); for (const s of [1, -1]) B.box(.088, .185, s * .032, .016, .012, .022, L.plain, [.12, .1, .1]); },
  shawl: B => { loft(B, [ring(-.02, .05, .05, -.01), ring(.08, .078, .06, .012), ring(.13, .095, .072, .008), ring(.19, .1, .077), ring(.25, .092, .072, -.006), ring(.29, .055, .045)], L.skin, SKIN); B.box(.098, .145, 0, .03, .04, .026, L.skin, SKIN); loft(B, [ring(-.04, .1, .1, -.03), ring(.05, .085, .088, -.03), ring(.14, .09, .096, -.028), ring(.22, .1, .094, -.018), ring(.29, .08, .07, -.012), ring(.325, .03, .03, -.012)], T + L.cloth, W1); },
  bust: B => loft(B, [ring(-.08, .125, .18), ring(0, .125, .178), ring(.12, .1, .142), ring(.24, .115, .16, .008), ring(.32, .135, .172, .018), ring(.42, .112, .178, .004), ring(.5, .09, .165), ring(.55, .06, .085), ring(.6, .046, .052)], T + L.cloth, W1),
  long: B => { loft(B, [ring(-.02, .044, .044, -.01), ring(.05, .046, .046, 0), ring(.08, .07, .054, .012), ring(.13, .088, .067, .008), ring(.19, .094, .073), ring(.25, .088, .068, -.006), ring(.29, .05, .04, -.01)], L.skin, hex(0xe0b295)); B.box(.092, .145, 0, .026, .036, .022, L.skin, hex(0xe0b295)); loft(B, [ring(-.13, .026, .07, -.085), ring(-.08, .045, .098, -.078), ring(.02, .056, .102, -.066), ring(.1, .066, .096, -.052), ring(.18, .086, .092, -.03), ring(.25, .104, .086, -.008), ring(.3, .074, .062, -.012), ring(.32, .032, .028, -.012)], T + L.cloth, W1); for (const q of [1, -1]) { B.box(.083, .187, q * .031, .014, .012, .022, L.plain, [.1, .09, .1]); } B.box(.086, .108, 0, .01, .01, .034, L.skin, hex(0xb8605a)); },
  upper: B => loft(B, [ring(.062, .014, .014), ring(.052, .036, .036), ring(.022, .053, .052), ring(-.05, .058, .056), ring(-.18, .048, .048), ring(-.29, .043, .043)], T + L.cloth, W1),
  fore: B => { loft(B, [ring(.02, .045, .045), ring(-.12, .042, .04), ring(-.235, .034, .032)], T + L.cloth, W1); loft(B, [ring(-.225, .026, .02), ring(-.28, .04, .02), ring(-.34, .036, .017), ring(-.4, .02, .012)], L.skin, SKIN); },
  thigh: B => loft(B, [ring(.05, .08, .085), ring(-.05, .088, .085), ring(-.22, .072, .07), ring(-.44, .054, .054)], T + L.cloth, W1),
  shin: B => { loft(B, [ring(.03, .055, .054), ring(-.12, .056, .054, -.008), ring(-.34, .044, .044), ring(-.4, .046, .046)], T + L.cloth, W1); loft(B, [ring(-.375, .05, .042, 0), ring(-.41, .085, .045, .03), ring(-.45, .13, .047, .055), ring(-.47, .13, .046, .055)], L.paint, hex(0x2b2624)); },
};
export interface Pose { y?: number; lean?: number; head?: number; ul?: number; fl?: number; ur?: number; fr?: number; tl?: number; sl?: number; tr?: number; sr?: number; out?: number; coat?: boolean; shawl?: boolean; turn?: number; fem?: boolean }
const X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1);
/** Calls `put` with the matrix of each body part. Angles swing forwards when positive. */
export function pose(p: Pose, root: THREE.Matrix4, put: (part: string, m: THREE.Matrix4) => void) {
  const hipY = p.y ?? .93, q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), M = (parent: THREE.Matrix4, x: number, y: number, z: number, a: number, o = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q.setFromAxisAngle(Z, a).clone().multiply(new THREE.Quaternion().setFromAxisAngle(X, o)), one).premultiply(parent);
  const body = M(root, 0, hipY, 0, -(p.lean ?? 0)); put(p.coat ? 'coat' : p.fem ? 'bust' : 'torso', body); put(p.shawl ? 'shawl' : p.fem ? 'long' : 'head', M(body, 0, .585, 0, (p.lean ?? 0) * .7 + (p.head ?? 0)));
  for (const s of [-1, 1]) {
    const u = M(body, 0, p.fem ? .45 : .46, s * (p.fem ? .19 : .215), (s < 0 ? p.ul : p.ur) ?? 0, -s * (p.out ?? .08)); put('upper', u); put('fore', M(u, 0, -.28, 0, (s < 0 ? p.fl : p.fr) ?? .15));
    const t = M(root, 0, hipY, s * .095, (s < 0 ? p.tl : p.tr) ?? 0); put('thigh', t); put('shin', M(t, 0, -.43, 0, -((s < 0 ? p.sl : p.sr) ?? 0)));
  }
}
/** Halfway between two poses. */
export function between(a: Pose, b: Pose, t: number): Pose { const o: Record<string, number> = {}; for (const k of ['y', 'lean', 'head', 'ul', 'fl', 'ur', 'fr', 'tl', 'sl', 'tr', 'sr', 'out'] as const) { const d = k === 'y' ? .93 : k === 'out' ? .08 : k === 'fl' || k === 'fr' ? .15 : 0; o[k] = lerp(a[k] ?? d, b[k] ?? d, t); } return { ...o, fem: a.fem, coat: a.coat }; }
export const SIT: Pose = { y: .42, lean: -.3, head: -.1, tl: 1.42, tr: 1.42, sl: .95, sr: .95, ul: .95, ur: .95, fl: .5, fr: .5, out: .02 };
/** A standing figure of one material, for monuments. */
export function statue(B: Builder, x: number, y: number, z: number, heading: number, s: number, p: Pose, l: number, c: V3) {
  const root = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -heading), new THREE.Vector3(s, s, s));
  pose(p, root, (part, m) => { const a = B.c.length; B.at(m); PARTS[part](B); for (let i = a; i < B.c.length; i += 4) { B.c[i] = c[0] * 255; B.c[i + 1] = c[1] * 255; B.c[i + 2] = c[2] * 255; B.c[i + 3] = l; } }); B.at(null);
}

// ── vehicles: x ahead, z right, wheels on y = 0
export function wheel(B: Builder, x: number, y: number, z: number, r: number, w: number, s: number, rim: V3 = [.62, .63, .65]) {
  const old = B.count, prof = [[r * .6, -w / 2], [r * .93, -w / 2], [r, -w * .32], [r, w * .32], [r * .93, w / 2], [r * .6, w / 2]]; const b = new Builder(); b.lathe(0, 0, 0, prof, 22, L.plain, [.09, .09, .095]); b.lathe(0, 0, 0, [[r * .6, w * .42], [r * .56, w * .3], [r * .5, w * .2], [r * .2, w * .28], [r * .16, w * .4], [.001, w * .42]], 22, L.metal, rim); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; b.box(Math.cos(a) * r * .4, w * .2, Math.sin(a) * r * .4, r * .1, .012, r * .1, L.plain, [.12, .12, .12]); }
  const k = B.count; void old; for (let i = 0; i < b.count; i++) { const lx = b.p[i * 3], ly = b.p[i * 3 + 1], lz = b.p[i * 3 + 2]; B.p.push(x + lx, y - lz * s, z + ly * s); B.n.push(b.n[i * 4], -b.n[i * 4 + 2] * s, b.n[i * 4 + 1] * s, 0); B.u.push(0, 0); B.c.push(b.c[i * 4], b.c[i * 4 + 1], b.c[i * 4 + 2], b.c[i * 4 + 3]); } for (const i of b.i) B.i.push(k + i);
}
// ── a town bicycle of the kind every yard here has; wheels and bars apart
export const BIKE = { wr: .335, wb: 1.06, px: .76, py: .75 };
/** Styles: the yard bicycle, one with a low frame and a basket, a mountain and a racing one. */
export type BikeStyle = 'town' | 'basket' | 'mtb' | 'road' | 'moto'; export const BIKES: BikeStyle[] = ['town', 'basket', 'mtb', 'road', 'moto'];
/** Wheels, wheelbase and the place where the bars turn; a motorcycle is longer. */
export const geoOf = (style: string) => style === 'moto' ? MOTO : BIKE;
/** How far the front wheel can be turned at this speed: one curve from standing still to the top, so that no speed parts two ways of riding. */
export const sharpest = (style: string, v: number) => { const [grip, slow] = style === 'moto' ? [7.6, 16] : [4.4, 7]; return Math.atan(grip * geoOf(style).wb / (v * v + slow)); };
/** How far the handlebars are seen to turn. The true angle all but vanishes with speed, so it is shown larger there and smaller at a walk; always into the bend. */
export const barTurn = (style: string, v: number, steer: number) => Math.max(-1, Math.min(1, steer / sharpest(style, v))) * (.12 + .28 / (1 + (v / 5) ** 2));
/** Where the fists go: the middle of the grip and the turn of the bar there. */
export const GRIP: Record<BikeStyle, [number, number, number, number]> = { town: [-.235, .3185, .283, 1.33], basket: [-.235, .3185, .283, 1.33], mtb: [-.035, .262, .3, .16], road: [.075, .262, .2, 1.45], moto: [-.2, .2585, .351, .66] };
export function bikeWheel(style: BikeStyle = 'town') {
  if (style === 'moto') return motoWheel();
  const B = new Builder(), r = BIKE.wr, n = 40, w = style === 'mtb' ? .03 : style === 'road' ? .0125 : .018, tan: V3 = style === 'basket' ? [.62, .5, .36] : [.07, .07, .075]; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832, p = (t: number, q: number): V3 => [Math.cos(t) * q, Math.sin(t) * q, 0]; B.bar(p(a, r - w + .001), p(b, r - w + .001), w, L.plain, tan, 7); B.bar(p(a, r - w * 2 - .005), p(b, r - w * 2 - .005), style === 'road' ? .013 : .009, L.metal, style === 'road' || style === 'mtb' ? [.12, .12, .125] : [.75, .76, .78], 5); if (style === 'mtb' && i % 1 === 0) for (const z of [-.016, .016]) B.box(Math.cos(a) * (r + .002), Math.sin(a) * (r + .002) - .006, z, .014, .012, .012, L.plain, [.06, .06, .06], 0, true); }
  for (let i = 0; i < 28; i++) { const a = i / 28 * 6.2832, z = i % 2 ? .028 : -.028, q = a + (i % 4 < 2 ? .5 : -.5); B.bar([Math.cos(q) * .02, Math.sin(q) * .02, z], [Math.cos(a) * (r - .04), Math.sin(a) * (r - .04), 0], .0011, L.metal, [.8, .8, .8], 3); } if (style === 'mtb') B.bar([0, 0, .034], [0, 0, .037], .085, L.metal, [.6, .6, .6], 20, .085, true); B.bar([0, 0, -.045], [0, 0, .045], .017, L.metal, [.7, .7, .7], 10); return B;
}
export function bikeFrame(c: V3 | null, style: BikeStyle = 'town') {
  if (style === 'moto') return motoFrame(c);
  const B = new Builder(), l = c ? L.paint : T + L.paint, q = c ?? W1, r = BIKE.wr, m: V3 = [.72, .73, .75], k: V3 = [.06, .06, .06], bb: V3 = [.36, .29, 0], hd: V3 = [.735, .84, 0], hl: V3 = [.785, .66, 0], sport = style === 'mtb' || style === 'road', seat: V3 = sport ? [.235, .69, 0] : [.2, .8, 0], f = style === 'mtb' ? 1.45 : style === 'road' ? 1.1 : 1;
  B.bar(bb, seat, .016 * f, l, q, 8); if (style === 'basket') { const pts: V3[] = [[.29, .5, 0], [.42, .48, 0], [.58, .58, 0], [.75, .78, 0]]; for (let i = 0; i < 3; i++) B.bar(pts[i], pts[i + 1], .0145, l, q, 8); } else B.bar(sport ? [.245, .66, 0] : [.225, .7, 0], hd, .0145 * f, l, q, 8); B.bar(bb, hl, .018 * f, l, q, 8); B.bar(hd, hl, .02 * f, l, q, 8);
  for (const s of [1, -1]) { B.bar([.35, .29, s * .03], [0, r, s * .055], .01, l, q, 6); B.bar(sport ? [.25, .63, s * .02] : [.215, .74, s * .02], [0, r, s * .055], .008, l, q, 6); if (!sport) { B.bar([0, r, s * .06], [-.08, .74, s * .055], .005, L.metal, m, 5); B.bar([-.36, .745, s * .06], [.17, .745, s * .05], .006, L.metal, m, 5); } }
  if (!sport) for (let i = 0; i < 5; i++) B.bar([-.34 + i * .11, .745, -.06], [-.34 + i * .11, .745, .06], .004, L.metal, m, 4);
  B.bar(seat, [.17, .9, 0], .012, L.metal, sport ? k : m, 8); const nw = sport ? .72 : 1; loftX(B, [[-.02, .02, .93, .035], [.02, .1 * nw, .94, .03], [.1, .105 * nw, .945, .03], [.18, .05 * nw, .94, .025], [.3, .02, .935, .02]], L.cloth, style === 'basket' ? [.42, .26, .15] : sport ? [.07, .07, .075] : [.13, .1, .085]);
  const arc = (cx: number, a0: number, a1: number, rr: number, l2: number, c2: V3) => { for (let i = 0; i < 14; i++) { const a = lerp(a0, a1, i / 14), b = lerp(a0, a1, (i + 1) / 14), P = (t: number, z: number): V3 => [cx + Math.cos(t) * rr, r + Math.sin(t) * rr, z]; B.quad(P(a, -.026), P(a, .026), P(b, .026), P(b, -.026), l2, c2); B.quad(P(a, .026), P(a, -.026), P(b, -.026), P(b, .026), l2, c2); } }; if (!sport) arc(0, .7, 3.7, r + .03, l, q);
  if (sport) B.box(.17, .8, 0, .02, .035, .035, L.paint, [.6, .05, .04]); else B.box(-.375, .52, 0, .02, .05, .05, L.paint, [.6, .05, .04]); if (sport) { B.bar([.5, .395, 0], [.6, .49, 0], .034, L.plain, style === 'road' ? [.85, .85, .83] : [.15, .15, .16], 10, .034, true); }
  for (let i = 0; i < 24; i++) { const a = i / 24 * 6.2832, b = (i + 1) / 24 * 6.2832; B.bar([.36 + Math.cos(a) * .09, .29 + Math.sin(a) * .09, .05], [.36 + Math.cos(b) * .09, .29 + Math.sin(b) * .09, .05], .005, L.metal, [.4, .4, .4], 4); if (sport) B.bar([Math.cos(a) * .045, r + Math.sin(a) * .045, .045], [Math.cos(b) * .045, r + Math.sin(b) * .045, .045], .014, L.metal, [.3, .3, .3], 4); } B.bar([.36, .38, .05], [0, r + .035, .05], .004, L.metal, [.25, .22, .2], 4); B.bar([.36, .2, .05], [0, r - .035, .05], .004, L.metal, [.25, .22, .2], 4); return B;
}
function loftX(B: Builder, st: [number, number, number, number][], l: number, c: V3) { B.skin(st.map(([x, w, y, h]) => ring(0, w, h, 0, 0, 10).map(([a, , b]) => [x, y + b, -a] as V3)), l, c); B.skin(st.map(([x, w, y, h]) => ring(0, w, h, 0, 0, 10).map(([a, , b]) => [x, y + b, -a] as V3)), l, c, true, true, true); }
/** Bars, stem, fork, lamp, bell and a small speed display; the origin is the steering axis at the hub height of the head tube. */
export function bikeBars(c: V3 | null, style: BikeStyle = 'town') {
  if (style === 'moto') return motoBars(c);
  const B = new Builder(), l = c ? L.paint : T + L.paint, q = c ?? W1, m: V3 = [.74, .75, .77], k: V3 = [.05, .05, .055], hub: V3 = [BIKE.wb - .76, BIKE.wr - .75, 0], town = style === 'town' || style === 'basket';
  for (const s of [1, -1]) {
    if (style === 'mtb') { B.bar([.05, -.03, s * .062], [.13, -.21, s * .062], .017, L.metal, [.2, .2, .21], 9); B.bar([.13, -.2, s * .062], [hub[0], hub[1], s * .062], .024, l, q, 9, .021); } else B.bar([.03, -.1, s * .05], [hub[0], hub[1], s * .055], .012, l, q, 8, .009);
    if (town) { const pts: V3[] = [[-.01, .29, 0], [.03, .3, s * .07], [.02, .325, s * .17], [-.06, .33, s * .245], [-.17, .322, s * .275], [-.3, .315, s * .29]]; for (let i = 0; i + 1 < pts.length; i++) B.bar(pts[i], pts[i + 1], .0112, L.metal, m, 9); B.bar([-.175, .322, s * .276], [-.305, .3145, s * .2915], .0165, L.plain, style === 'basket' ? [.42, .26, .15] : k, 10, .0165, true); B.bar([-.1, .325, s * .262], [-.25, .27, s * .3], .005, L.metal, m, 6); B.bar([-.1, .32, s * .262], [.03, .2, s * .03], .0028, L.plain, k, 5); B.bar([.03, .2, s * .03], [.01, .0, s * .02], .0028, L.plain, k, 5); }
    else if (style === 'mtb') { B.bar([.03, .25, 0], [.02, .262, s * .12], .0155, L.metal, [.14, .14, .15], 10); B.bar([.02, .262, s * .12], [-.055, .262, s * .37], .012, L.metal, [.14, .14, .15], 10); B.bar([-.012, .262, s * .235], [-.055, .262, s * .372], .0165, L.rubber, [.08, .08, .08], 10, .0165, true); B.bar([.03, .258, s * .2], [.055, .245, s * .32], .005, L.metal, m, 6); B.bar([.02, .25, s * .18], [.05, .05, s * .05], .0028, L.plain, k, 5); }
    else { const p: V3[] = [[.03, .25, 0], [.03, .25, s * .17], [.05, .252, s * .2], [.12, .25, s * .2], [.155, .21, s * .2], [.14, .15, s * .2], [.09, .125, s * .2], [0, .12, s * .2]]; for (let i = 0; i + 1 < p.length; i++) B.bar(p[i], p[i + 1], .0145, L.rubber, [.1, .1, .105], 9, .0145, i === 6); B.bar([.1, .258, s * .2], [.175, .285, s * .2], .017, L.rubber, [.07, .07, .07], 9, .014, true); B.bar([.165, .265, s * .2], [.17, .14, s * .205], .006, L.metal, [.3, .3, .31], 6); }
  }
  B.bar([.01, -.1, .055], [.01, -.1, -.055], .013, l, q, 8); B.bar([.035, -.09, 0], [-.01, town ? .29 : .22, 0], .013, L.metal, m, 10); if (!town) B.bar([-.01, .225, 0], [.03, .25, 0], .018, L.metal, [.14, .14, .15], 10, .02); B.box(-.012, .3, 0, .05, .028, .062, L.plain, k, 0, true); if (!town) B.bar([.025, .26, 0], [-.005, .305, 0], .008, L.plain, k, 6); B.quad([-.032, .33, -.028], [-.032, .33, .028], [.008, .3305, .028], [.008, .3305, -.028], L.glow, [.02, .05, .06]);
  if (town) B.lathe(.0, .325, -.12, [[.028, 0], [.03, .008], [.024, .022], [.01, .03], [.001, .031]], 16, L.metal, [.85, .68, .3]);
  if (style === 'basket') { const w: V3 = [.66, .48, .28], R = (y: number, t: number): V3[] => ring(y, .1 + t * .025, .15 + t * .035, .2, 0, 16, 4); for (let i = 0; i < 7; i++) { const a = R(.08 + i * .035, i / 6); for (let j = 0; j < 16; j++) B.bar(a[j], a[(j + 1) % 16], i === 6 ? .011 : .0075, L.cloth, w, 5); } for (let j = 0; j < 16; j++) B.bar(R(.08, 0)[j], R(.29, 1)[j], .006, L.cloth, [.56, .4, .23], 5); B.box(.2, .075, 0, .19, .012, .29, L.cloth, [.5, .36, .2], 0, true); }
  { const x = style === 'basket' ? .02 : 0, y = style === 'basket' ? -.12 : 0; B.box(.12 + x, .1 + y, 0, .05, .05, .05, L.metal, m); B.lathe(.13 + x, .1 + y, 0, [[.001, .0], [.03, .015], [.042, .04], [.042, .06]], 14, L.metal, m); B.quad([.17 + x, .07 + y, .035], [.17 + x, .07 + y, -.035], [.17 + x, .14 + y, -.035], [.17 + x, .14 + y, .035], L.glass, [.9, .9, .85]); }
  if (town) { const r = BIKE.wr + .03; for (let i = 0; i < 14; i++) { const a = lerp(.55, 2.75, i / 14), b = lerp(.55, 2.75, (i + 1) / 14), P = (t: number, z: number): V3 => [hub[0] + Math.cos(t) * r, hub[1] + Math.sin(t) * r, z]; B.quad(P(a, -.026), P(a, .026), P(b, .026), P(b, -.026), l, q); B.quad(P(a, .026), P(a, -.026), P(b, -.026), P(b, .026), l, q); } } return B;
}
export function crank() { const B = new Builder(), m: V3 = [.7, .71, .73]; for (const s of [1, -1]) { B.bar([0, 0, s * .07], [0, s * -.17, s * .08], .009, L.metal, m, 6); B.box(0, s * -.17 - .012, s * .125, .08, .024, .085, L.plain, [.08, .08, .08], 0, true); } B.bar([0, 0, -.07], [0, 0, .07], .014, L.metal, m, 8); return B; }

/** A gloved fist round a bar that runs along z through the origin, with the forearm going to `elbow`. */
export const wristOf = (el: V3): V3 => [el[0] * .27 - .012, el[1] * .27 + .034, el[2] * .27];
/** A sleeve one metre long, from its narrow end at the origin down its own y. */
export function sleeve(r0: number, r1: number, col: V3) { const B = new Builder(), st: [number, number][] = [[-.06, .001], [-.05, r0 * .75], [-.02, r0], [.08, r0], [.5, (r0 + r1) / 2 * 1.03], [1, r1], [1.12, r1 * .7], [1.14, .001]]; B.lathe(0, 0, 0, st.map(([y, r]) => [r, y]), 14, L.cloth, col); return B; }
export function fist(side: number, elbow: V3, sleeve: V3, glove: V3, bare = false) {
  const B = new Builder(), wrist: V3 = [elbow[0] * .27 - .012, elbow[1] * .27 + .034, elbow[2] * .27];
  for (let i = 0; i < 4; i++) { const z = side * (i - 1.4) * .0215, r = [.0112, .0118, .0114, .0098][i], R = .0285; const pts: V3[] = [[-.052, .034, z * .92]]; for (let k = 0; k <= 7; k++) { const a = 2.0 - k / 7 * 3.9; pts.push([Math.cos(a) * R, Math.sin(a) * R * 1.02, z]); } for (let k = 0; k + 1 < pts.length; k++) B.bar(pts[k], pts[k + 1], r * (1 - k * .02), L.cloth, glove, 8, r * (1 - (k + 1) * .02), k === pts.length - 2); B.lathe(-.013, .024, z, [[.001, 0], [r * .9, .003], [r * .95, .009], [.001, .013]], 7, L.cloth, glove); }
  const along = (a: V3, b: V3, st: [number, number, number][], l: number, c: V3) => { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = d.length(); d.normalize(); const sd = new THREE.Vector3(0, 0, 1).sub(d.clone().multiplyScalar(d.z)).normalize(), up = sd.clone().cross(d).normalize(); if (up.y < 0) up.negate(); const rs = st.map(([t, w, h]) => Array.from({ length: 14 }, (_, i) => { const q = i / 14 * 6.2832, x = Math.cos(q) * w, y = Math.sin(q) * h; return [a[0] + d.x * n * t + sd.x * x + up.x * y, a[1] + d.y * n * t + sd.y * x + up.y * y, a[2] + d.z * n * t + sd.z * x + up.z * y] as V3; })); const f = sd.clone().cross(up).dot(d) < 0; B.skin(rs, l, c, true, true, f); };
  along([-.018, .016, 0], wrist, [[-.12, .04, .014], [.12, .044, .021], [.45, .043, .024], [.8, .035, .025], [1.15, .034, .028]], L.cloth, glove);
  const th: V3[] = [[-.05, .012, -side * .034], [-.03, -.012, -side * .046], [-.004, -.03, -side * .044], [.02, -.026, -side * .036]]; for (let k = 0; k < 3; k++) B.bar(th[k], th[k + 1], .0145 - k * .0015, L.cloth, glove, 8, .013 - k * .0015, k === 2);
  if (!bare) along(wrist, elbow, [[-.03, .04, .036], [.0, .046, .042], [.06, .043, .039], [.35, .05, .046], [.7, .058, .055], [1, .066, .064]], L.cloth, sleeve); along(wrist, elbow, [[-.035, .043, .039], [.015, .0475, .0435]], L.cloth, sleeve.map(v => v * .6) as V3); return B;
}

// ── the train: an electric unit of the suburban kind and a freight wagon
export function trainCar(kind: 'head' | 'mid' | 'loco' | 'tank' | 'box') {
  const B = new Builder(), h = 1.45, gc: V3 = [.07, .085, .1];
  const bogie = (x: number) => { B.box(x, .35, 0, 3, .5, 2.1, L.plain, [.13, .13, .13], 0, true); for (const d of [-1.2, 1.2]) for (const s of [1, -1]) wheel(B, x + d, .48, s * .78, .48, .13, s, [.3, .28, .26]); };
  const body = (X0: number, X1: number, y0: number, y1: number, l: number, c: V3, nose = 0) => { const st: number[] = nose ? [X0, X1 - 1.4, X1 - .5, X1] : [X0, X1]; B.skin(st.map((x, i) => { const w = h - (nose && i === 3 ? .35 : nose && i === 2 ? .1 : 0), t = y1 - (nose && i === 3 ? .5 : 0); return ([[w - .1, y0], [w, y0 + .2], [w, y1 - .75], [w - .12, t - .3], [w - .55, t - .04], [0, t]] as [number, number][]).map(([z, y]) => [x, y, z] as V3).concat(([[w - .55, t - .04], [w - .12, t - .3], [w, y1 - .75], [w, y0 + .2], [w - .1, y0]] as [number, number][]).map(([z, y]) => [x, y, -z] as V3)); }), l, c); };
  if (kind === 'head' || kind === 'mid') { body(-10.8, 10.8, .85, 4.15, L.paint, hex(0xe9e6de), kind === 'head' ? 1 : 0); for (const s of [1, -1]) { B.box(0, 1.05, s * (h + .005), 21, .7, .03, L.paint, hex(0x2b5fa5), 0, true); B.box(0, 1.8, s * (h + .005), 21, .16, .03, L.paint, hex(0xc23b35), 0, true); for (let i = 0; i < 9; i++) B.box(-7.6 + i * 1.75, 2.15, s * (h + .006), 1.25, .9, .03, L.glass, gc, 0, true); for (const x of [-9.6, 7.9]) B.box(x, 1.15, s * (h + .01), 1.3, 2.2, .03, L.paint, hex(0xc9ccd0), 0, true); } if (kind === 'head') { B.box(10.72, 2.35, 0, .2, .95, 2.0, L.glass, gc); for (const s of [1, -1]) B.box(10.84, 1.35, s * .75, .06, .2, .3, L.glow, [.5, .48, .4]); } }
  else if (kind === 'loco') { body(-9.5, 9.5, 1, 4.1, L.paint, hex(0xa8322d)); for (const s of [1, -1]) { B.box(0, 1.5, s * (h + .006), 19, .25, .03, L.paint, hex(0xe8e4da)); for (const x of [-8.4, 8.4]) B.box(x, 2.4, s * (h + .006), .9, .8, .03, L.glass, gc); for (let i = 0; i < 5; i++) B.box(-4 + i * 2, 2.5, s * (h + .006), 1.2, .6, .03, L.plain, [.1, .1, .1]); } for (const e of [1, -1]) { B.box(e * 9.5, 2.4, 0, .06, .85, 2.3, L.glass, gc); for (const s of [1, -1]) B.box(e * 9.5, 1.5, s * .9, .08, .25, .3, L.glow, [.5, .48, .4]); } B.bar([-3, 4.1, 0], [-1.6, 5, 0], .04, L.metal, [.5, .5, .5]); B.bar([-1.6, 5, 0], [-3, 5.75, 0], .04, L.metal, [.5, .5, .5]); B.bar([-3, 5.75, -.8], [-3, 5.75, .8], .03, L.metal, [.5, .5, .5]); }
  else if (kind === 'tank') { B.box(0, .95, 0, 11, .22, 1.3, L.plain, [.12, .11, .1], 0, true); const n = 20; const R = (x: number, r: number) => Array.from({ length: n }, (_, i) => [x, 2.6 + Math.sin(i / n * 6.2832) * r, Math.cos(i / n * 6.2832) * r] as V3); B.skin([R(-5.4, .7), R(-5.2, 1.2), R(-4.9, 1.4), R(4.9, 1.4), R(5.2, 1.2), R(5.4, .7)], L.paint, hex(0x4a4a4c), true, true, true); B.lathe(0, 3.9, 0, [[.4, 0], [.4, .3], [.001, .35]], 12, L.paint, hex(0x4a4a4c)); }
  else { B.box(0, 1.05, 0, 12.8, 2.5, 2.9, L.sheet, hex(0x8a4a36), 0, true); B.box(0, 3.55, 0, 13, .18, 3, L.metal, [.4, .4, .4], 0, true); }
  for (const x of kind === 'tank' || kind === 'box' ? [-4, 4] : [-7, 7]) bogie(x); return B;
}
