import * as THREE from 'three';
import { Builder, L, V3, ctx, hash2, hex, lerp } from './core';
import { addTrunk, heightAt } from './world';
import { P2, bench } from './shapes';
import { cover } from './ground';
import { lampHeads, now as air } from './sky';
import { twin } from './centre';
import { minsk } from './wx';

const TAU = Math.PI * 2;
/** The square before the restaurant «Нёман», asphalt from its walls to the footpaths, and the tree that stands on it round the New Year. */
export const ELKA = { x: -207, z: -99 };
/** Two weeks before the first of January and two after, by the clock of Minsk. `?tree=1` and `?tree=0` show it or hide it on any day. */
export function festive(ms = Date.now()) { const q = new URLSearchParams(location.search).get('tree'); if (q) return q !== '0'; const d = minsk(ms), m = d.getUTCMonth(), n = d.getUTCDate(); return m === 11 && n >= 18 || m === 0 && n <= 14; }

export function nemanSquare(B: Builder) {
  cover('tar', [[-198, -116], [-174, -142.4], [-152, -130], [-201, -75.5]], [[-198, -116], [-201, -75.5], [-255, -125], [-231.5, -147]]);
  const wood = hex(0x8a5a36), iron = hex(0x2a2c2e); for (const [x, z] of [[-177, -106], [-226, -101], [-243, -117]] as P2[]) twin(B, [x, z], .8);
  for (const [x, z, a] of [[-187, -94.5, .75], [-170.5, -113, .75], [-215.5, -92, 2.4], [-233, -108, 2.4]]) bench(B, x, z, a, wood, iron); if (festive()) tree(B);
}

const H = 13.5, R = 3.7, LIGHTS = [[1, .16, .1], [1, .72, .16], [.2, .95, .3], [.2, .5, 1], [1, .3, .8]] as V3[];
function tree(B: Builder) {
  const { x, z } = ELKA, y = heightAt(x, z), green = hex(0x1f4a2c), rnd = (i: number, k: number) => hash2(i * 7.3, k * 3.1);
  B.lathe(x, y - .3, z, [[.3, 0], [.24, 1.6], [.12, H * .7], [.03, H]], 10, L.plain, hex(0x4a3524)); B.lathe(x, y, z, [[.4, .9], [R * .62, 1.3], [R * .36, H * .5], [.1, H * .93], [.001, H * .95]], 16, L.plain, green.map(v => v * .55) as V3);
  // the boughs: tier over tier, each drooping and with twigs to both sides
  const tiers = 19, rad = (t: number) => R * Math.pow(1 - t, .92) + .16; for (let k = 0; k < tiers; k++) { const t = k / tiers, r = rad(t), h = 1.25 + t * (H - 1.5), n = Math.round(lerp(26, 8, t)); for (let i = 0; i < n; i++) {
    const a = (i + (k & 1) * .5) / n * TAU + (rnd(i, k) - .5) * .16, l = r * (.86 + rnd(k, i) * .22), c = Math.cos(a), s = Math.sin(a), g = green.map(v => v * (.8 + rnd(i + 9, k) * .55)) as V3, P = (d: number, o: number, e = 0): V3 => [x + c * d - s * o, y + h + .18 * l - d * .34 - d * d * .03 + e, z + s * d + c * o], w = lerp(.15, .07, t);
    B.bar(P(.1, 0), P(l * .6, 0), w, L.plain, g, 5, w * .8); B.bar(P(l * .6, 0), P(l, 0, .07), w * .8, L.plain, g, 5, .012, true); for (const q of [.42, .62, .8]) for (const e of [-1, 1]) B.bar(P(l * q, 0), P(l * (q + .17), e * l * .17 * (1.25 - q), -.05), w * .75, L.plain, g, 4, .012, true); } }
  // balls, the star, presents and a low fence round it all
  const on = (t: number, a: number, out = 1.02): V3 => { const r = rad(t) * out; return [x + Math.cos(a) * r, y + 1.25 + t * (H - 1.5) - .16 * r, z + Math.sin(a) * r]; }; for (let i = 0; i < 84; i++) { const t = Math.pow(i / 84, 1.25) * .93, [bx, by, bz] = on(t, i * 2.39996, .97), q = lerp(.17, .09, t); B.lathe(bx, by - q * 1.5, bz, [[.001, 0], [q * .7, q * .3], [q, q], [q * .7, q * 1.7], [.02, q * 2]], 10, i % 3 ? L.car : L.chrome, i % 3 ? hex([0xc41f2a, 0xd9a520, 0x1f5fc0, 0xe8e6e0][i % 4]) : [.95, .8, .4]); }
  { const Y = y + H + .45, p = Array.from({ length: 10 }, (_, i) => { const a = i / 10 * TAU + Math.PI / 2, q = i % 2 ? .24 : .62; return [Math.cos(a) * q, Math.sin(a) * q]; }), u = [-.72, .69]; for (const e of [1, -1]) for (let i = 0; i < 10; i++) { const [a0, h0] = p[i], [a1, h1] = p[(i + 1) % 10], f = (a: number, h: number, d: number): V3 => [x + u[0] * a - u[1] * d, Y + h, z + u[1] * a + u[0] * d], t = [f(0, 0, e * .15), f(a0, h0, 0), f(a1, h1, 0)], n = [-u[1] * e, 0, u[0] * e], v = (e > 0 ? t : [t[0], t[2], t[1]]).map(q => B.vert(...q as V3, n[0], .1, n[2], 0, 0, L.glow, [1, .16, .08])); B.i.push(...v, v[0], v[2], v[1]); } }
  for (let i = 0; i < 9; i++) { const a = i * .7 + .3, q = 2.5 + rnd(i, 3) * .8, s = .38 + rnd(i, 5) * .35, X = x + Math.cos(a) * q, Z = z + Math.sin(a) * q, c = hex([0xc0272d, 0x2a62ad, 0xe8e2d2, 0x2f8a4a, 0xd9a520][i % 5]), r = hex([0xf0d060, 0xffffff, 0xc0272d][i % 3]); B.box(X, y - .05, Z, s, s * .8, s, L.plain, c, a); B.box(X, y - .05, Z, s * 1.02, s * .82, s * .16, L.plain, r, a); B.box(X, y - .05, Z, s * .16, s * .82, s * 1.02, L.plain, r, a); }
  const m = 40, F = 4.7, at = (i: number, h: number): V3 => [x + Math.cos(i / m * TAU) * F, y + h, z + Math.sin(i / m * TAU) * F]; for (let i = 0; i < m; i++) { B.bar(at(i, -.15), at(i, .85), .045, L.plain, [.86, .86, .84], 6, .03, true); for (const h of [.3, .66]) B.bar(at(i, h), at(i + 1, h), .022, L.plain, i % 2 ? [.75, .1, .1] : [.86, .86, .84], 5); } addTrunk(x, z, F + .15);
  // the lights: wound round the tree, and strung from its top to a ring of posts
  const spots: V3[] = []; for (let i = 0; i < 380; i++) { const t = Math.pow(i / 380, .9) * .95; spots.push(on(t, i / 380 * TAU * 11, 1.06)); } const posts = 8, Q = 9.5; for (let i = 0; i < posts; i++) { const a = (i + .5) / posts * TAU, X = x + Math.cos(a) * Q, Z = z + Math.sin(a) * Q, Y = heightAt(X, Z); B.lathe(X, Y - .2, Z, [[.13, 0], [.13, .5], [.06, .6], [.05, 4.4], [.09, 4.45], [.001, 4.55]], 9, L.metal, [.5, .52, .54]); addTrunk(X, Z, .14); if (i % 2) lampHeads.push(X, Y + 4.5, Z);
    const line = (A: V3, C: V3, sag: number, n: number) => { let o = A; for (let k = 1; k <= n; k++) { const t = k / n, p: V3 = [lerp(A[0], C[0], t), lerp(A[1], C[1], t) - sag * 4 * t * (1 - t), lerp(A[2], C[2], t)]; B.bar(o, p, .008, L.plain, [.06, .06, .06], 3); if (k < n) spots.push([p[0], p[1] - .06, p[2]]); o = p; } }; line([X, Y + 4.4, Z], [x, y + H, z], 1.1, 22); const b = (i + 1.5) / posts * TAU, X1 = x + Math.cos(b) * Q, Z1 = z + Math.sin(b) * Q; line([X, Y + 4.4, Z], [X1, heightAt(X1, Z1) + 4.4, Z1], .55, 12); }
 
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(.055, 7, 5), new THREE.MeshBasicMaterial({ color: 0xffffff }), spots.length), M = new THREE.Matrix4(), col = new THREE.Color(); spots.forEach((p, i) => { bulbs.setMatrixAt(i, M.makeTranslation(...p)); bulbs.setColorAt(i, col.setRGB(1, 1, 1)); }); ctx.scene.add(bulbs);
  // every few seconds another way of blinking
  let last = 0; bulbs.onBeforeRender = () => { const t = performance.now() / 1000; if (t - last < .06) return; last = t; const how = Math.floor(t / 9) % 3, k = lerp(.9, 2.6, air.dark); for (let i = 0; i < spots.length; i++) { const c = LIGHTS[i % 5], q = how === 0 ? .55 + .45 * Math.sin(t * 2.4 + (i % 5) * 1.26) : how === 1 ? .25 + .75 * Math.max(0, Math.sin(t * 3 - spots[i][1] * 1.1)) : Math.sin(t * 5 + i * 12.9) > -.2 ? 1 : .15; bulbs.setColorAt(i, col.setRGB(c[0] * k * q, c[1] * k * q, c[2] * k * q)); } bulbs.instanceColor!.needsUpdate = true; };
}
