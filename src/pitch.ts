import * as THREE from 'three';
import { Builder, L, V3, ctx, damp, hex, material } from './core';
import { addTrunk, collide, groundAt, heightAt } from './world';
import { outset } from './buildings';
import { Fr, P2, WHITE, frame, rect } from './shapes';
import { cover, stripe } from './ground';
import { OVAL3, OVAL4, S4 } from './fields';

/** Football pitches with their goals, small courts, running tracks, and the balls that lie on them and can be kicked. */
interface Goal { f: Fr; s: number; u: number; w: number; h: number; d: number }
const goals: Goal[] = [], homes: P2[] = [];
export const ballAt = (x: number, z: number) => homes.push([x, z]);

/** One goal: posts, a bar, a net. `s` says at which end it stands. */
function goal(B: Builder, f: Fr, s: number, u: number, w: number, H: number, c: V3 = WHITE) {
  const y = heightAt(...f.P(s * u, 0)), G = (e: number, h: number, v: number): V3 => { const q = f.P(s * e, v); return [q[0], y + h, q[1]]; }, a = H * .45, d = H * .78, top = H - .14;
  for (const v of [-w, w]) { B.bar(G(u, -.2, v), G(u, H, v), .06, L.paint, c, 8); B.bar(G(u, H, v), G(u + a, top, v), .03, L.paint, c, 6); B.bar(G(u + a, top, v), G(u + d, 0, v), .03, L.paint, c, 6); addTrunk(...f.P(s * u, v), .12); } B.bar(G(u, H, -w - .06), G(u, H, w + .06), .06, L.paint, c, 8);
  const n = Math.round(w * 2 / .305); for (let k = 0; k <= n; k++) { const v = -w + k * 2 * w / n; B.bar(G(u + a, top, v), G(u + d, 0, v), .006, L.cloth, WHITE, 3); B.bar(G(u, H, v), G(u + a, top, v), .006, L.cloth, WHITE, 3); } for (let k = 0; k <= 8; k++) { const t = k / 8; B.bar(G(u + a + t * (d - a), top * (1 - t), -w), G(u + a + t * (d - a), top * (1 - t), w), .006, L.cloth, WHITE, 3); } goals.push({ f, s, u, w, h: H, d });
}
/** A football pitch: mown grass, its lines, two goals and a ball. `u` runs along it. */
export function pitch(B: Builder, x: number, z: number, a: number, hu: number, hv: number, balls: P2[] = [[2, 1]]) {
  const f = frame(B, x, z, a, 0), big = hu > 38, r = big ? 9.15 : Math.min(3, hv * .3), w = big ? .22 : .14, ln = (u: number, v: number, e: number, g: number) => stripe(f.P(u, v), f.P(e, g), w), q: P2[][] = [ln(-hu, -hv, hu, -hv), ln(-hu, hv, hu, hv), ln(-hu, -hv, -hu, hv), ln(hu, -hv, hu, hv), ln(0, -hv, 0, hv)];
  for (let i = 0; i < 28; i++) { const t = i / 28 * 6.2832, e = (i + 1) / 28 * 6.2832; q.push(ln(Math.cos(t) * r, Math.sin(t) * r, Math.cos(e) * r, Math.sin(e) * r)); } for (const s of [-1, 1]) for (const [d, e] of big ? [[16.5, Math.min(20.15, hv - 2)], [5.5, 9.16]] : [[6, Math.min(6.5, hv - 1.5)]]) q.push(ln(s * hu, -e, s * (hu - d), -e), ln(s * hu, e, s * (hu - d), e), ln(s * (hu - d), -e, s * (hu - d), e));
  cover('mown', rect(f, 0, 0, hu + 1.5, hv + .8)); cover('line', ...q); for (const s of [-1, 1]) goal(B, f, s, hu, big ? 3.66 : 1.5, big ? 2.44 : 2); for (const b of balls) ballAt(...f.P(...b)); return f;
}
/** A ring along the inside of an outline. */
export function ring(kind: 'track' | 'worn', p: P2[], w: number, lanes = 0) {
  const n = p.length, A = (q: P2[]) => Math.abs(q.reduce((s, a, i) => { const c = q[(i + 1) % n]; return s + a[0] * c[1] - c[0] * a[1]; }, 0)), k = A(outset(p, 1)) > A(p) ? -1 : 1, off = (d: number) => outset(p, k * d), o = off(0), i = off(w);
  cover(kind, ...p.map((_, j): P2[] => { const e = (j + 1) % n; return [o[j], o[e], i[e], i[j]]; })); for (let j = 0; j <= lanes && lanes; j++) { const l = off(.1 + (w - .2) * j / lanes); cover('trackline', ...l.map((a, m) => stripe(a, l[(m + 1) % n], .1))); }
}
/** A small court with a coloured floor, white lines and two hoops. */
function court(B: Builder, x: number, z: number, a: number, hu: number, hv: number, c: V3, edge: V3) {
  const f = frame(B, x, z, a, 0), n = Math.round(hu * 1.2), m = Math.round(hv * 1.2), P = (i: number, j: number): V3 => { const q = f.P(-hu + 2 * hu * i / n, -hv + 2 * hv * j / m); return [q[0], heightAt(...q) + .05, q[1]]; };
  cover('pave', rect(f, 0, 0, hu, hv)); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) B.quad(P(i, j + 1), P(i + 1, j + 1), P(i + 1, j), P(i, j), L.plain, i && j && i < n - 1 && j < m - 1 ? c : edge);
  const line = (p: P2, q: P2) => { const k = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1])); for (let i = 0; i < k; i++) { const e = (t: number): V3 => { const g = f.P(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t); return [g[0], heightAt(...g) + .045, g[1]]; }; B.bar(e(i / k), e((i + 1) / k), .035, L.paint, WHITE, 4); } }; const u = hu - 1, v = hv - 1;
  line([-u, -v], [u, -v]); line([-u, v], [u, v]); line([-u, -v], [-u, v]); line([u, -v], [u, v]); line([0, -v], [0, v]); for (let i = 0; i < 18; i++) { const t = i / 18 * 6.2832, e = (i + 1) / 18 * 6.2832; line([Math.cos(t) * 1.8, Math.sin(t) * 1.8], [Math.cos(e) * 1.8, Math.sin(e) * 1.8]); }
  for (const s of [-1, 1]) { const y = heightAt(...f.P(s * hu, 0)), g = frame(B, x, z, a, y), S = hex(0x35507a); g.bar([s * hu, -.3, 0], [s * hu, 3.2, 0], .07, L.metal, S, 8); g.bar([s * hu, 3.1, 0], [s * (hu - 1.1), 3.4, 0], .05, L.metal, S, 6); g.box(s * (hu - 1.15), 2.9, 0, .05, 1.05, 1.8, L.paint, WHITE); for (let i = 0; i < 12; i++) { const t = i / 12 * 6.2832, e = (i + 1) / 12 * 6.2832, o = s * (hu - 1.42); g.bar([o + Math.cos(t) * .23, 3.05, Math.sin(t) * .23], [o + Math.cos(e) * .23, 3.05, Math.sin(e) * .23], .014, L.paint, hex(0xd9532c), 4); g.bar([o + Math.cos(t) * .23, 3.05, Math.sin(t) * .23], [o + Math.cos(t) * .14, 2.62, Math.sin(t) * .14], .006, L.cloth, WHITE, 3); } addTrunk(...f.P(s * hu, 0), .15); }
}
/** All pitches but the one of the stadium. */
export function pitches(B: Builder) {
  // the small one beside the stadium
  const g = pitch(B, -422.2, 263, -.852, 20, 9.6, [[3, 1], [-6, -4]]); { const S = hex(0x3f7a4c), H = 1.1, U = 21.2, V = 10.7, side = (a: P2, b: P2) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(l / 2.5), at = (i: number, h: number): V3 => { const q = g.P(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n); return [q[0], heightAt(...q) + h, q[1]]; }; for (let i = 0; i <= n; i++) { B.bar(at(i, -.3), at(i, H), .035, L.metal, S, 6); if (i < n) for (const h of [.12, .6, H]) B.bar(at(i, h), at(i + 1, h), .02, L.metal, S, 4); } }; side([-U, V], [U, V]); side([U, V], [U, -V]); side([-U, V], [-U, -V]); }
  pitch(B, 280, -517, .706, 20.5, 11.4); pitch(B, -1007.5, 931.3, -1.006, 15.8, 11.5);
  ring('worn', OVAL3, 4.2); pitch(B, -262, -522.5, .744, 45, 21, [[2, 1], [-20, 6]]);
  ring('track', OVAL4, 5, 4); pitch(B, S4.x, S4.z, S4.a, 41, 21.5, [[1.5, 1], [18, -9]]); const TEAL = hex(0x2f8f8b), BLU = hex(0x3b6fb0); court(B, -201, -822, 1.49, 14, 7.5, BLU, TEAL); court(B, -199, -791, 1.49, 14, 7.5, TEAL, BLU); ballAt(-200, -806.6);
}
// ---------------------------------------------------------------- the balls

interface Ball { x: number; y: number; z: number; vx: number; vy: number; vz: number; q: THREE.Quaternion; home: P2; in: boolean }
const R = .125, balls: Ball[] = []; let mesh: THREE.InstancedMesh;
export function buildBalls() {
  const g = new THREE.IcosahedronGeometry(R, 5), p = g.attributes.position, c = new Float32Array(p.count * 3), t = (1 + Math.sqrt(5)) / 2, V: THREE.Vector3[] = []; for (const a of [-1, 1]) for (const b of [-t, t]) V.push(new THREE.Vector3(0, a, b).normalize(), new THREE.Vector3(a, b, 0).normalize(), new THREE.Vector3(b, 0, a).normalize());
  const m = new THREE.Vector3(); for (let i = 0; i < p.count; i += 3) { m.set(0, 0, 0); for (let k = 0; k < 3; k++) m.add(new THREE.Vector3().fromBufferAttribute(p, i + k)); m.normalize(); const dark = V.some(v => v.dot(m) > .945); for (let k = 0; k < 9; k++) c[i * 3 + k] = dark ? .03 : .86; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals();
  mesh = new THREE.InstancedMesh(g, material({ vertexColors: true, roughness: .55 }, 'ball', undefined, { snow: '0.' }), homes.length); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; ctx.scene.add(mesh); for (const h of homes) balls.push(put({ home: h, q: new THREE.Quaternion() } as Ball)); balls.forEach((b, i) => set(b, i));
}
const put = (b: Ball) => { b.x = b.home[0]; b.z = b.home[1]; b.y = heightAt(b.x, b.z) + R; b.vx = b.vy = b.vz = 0; b.in = false; return b; };
const M = new THREE.Matrix4(), ONE = new THREE.Vector3(1, 1, 1), at = new THREE.Vector3(), ax = new THREE.Vector3(), dq = new THREE.Quaternion();
const set = (b: Ball, i: number) => { mesh.setMatrixAt(i, M.compose(at.set(b.x, b.y, b.z), b.q, ONE)); mesh.instanceMatrix.needsUpdate = true; };
export const onBall = { kick: (_v: number) => {}, goal: () => {} };
interface Who { mode: string; x: number; y: number; z: number; h: number; v: number; side: number }
/** Moves the balls near the person: a foot, a wheel or a bumper sends them off; walls, posts and nets stop them. */
export function rollBalls(dt: number, me: Who) {
  balls.forEach((b, i) => { const far = Math.hypot(b.x - me.x, b.z - me.z); if (far > 90) { if (Math.hypot(b.x - b.home[0], b.z - b.home[1]) > 1) { put(b); set(b, i); } return; }
    let moved = false; for (let left = Math.min(dt, .1); left > 1e-5; left -= 1 / 90) moved = step(b, Math.min(left, 1 / 90), me) || moved; if (moved) set(b, i); });
}
function step(b: Ball, dt: number, me: Who) {
  const c = Math.cos(me.h), s = Math.sin(me.h), mx = c * me.v - s * me.side, mz = s * me.v + c * me.side, sp = Math.hypot(mx, mz), car = me.mode === 'car', r = car ? .95 : .34;
  if (b.y - me.y < 1.4 && b.y > me.y - .5) for (const d of car ? [-1.4, -.5, .5, 1.4] : me.mode === 'bike' ? [0, 1] : [0]) { const dx = b.x - me.x - c * d, dz = b.z - me.z - s * d, l = Math.hypot(dx, dz) || 1, m = r + R; if (l > m) continue; const nx = dx / l, nz = dz / l; b.x += nx * (m - l); b.z += nz * (m - l); const into = mx * nx + mz * nz - b.vx * nx - b.vz * nz; if (into < .25) continue;
    const k = sp > 3 ? 1.75 : 1.35, ex = sp > .1 ? mx / sp : nx, ez = sp > .1 ? mz / sp : nz; b.vx = (ex * .65 + nx * .35) * sp * k + nx * .5; b.vz = (ez * .65 + nz * .35) * sp * k + nz * .5; if (sp > 3) b.vy = Math.min(5.5, sp * .55); onBall.kick(sp); }
  const g = groundAt(b.x, b.z, b.y + .4) + R; if (Math.abs(b.vx) + Math.abs(b.vz) + Math.abs(b.vy) < .03 && b.y <= g + .01) { b.vx = b.vy = b.vz = 0; return false; }
  const x0 = b.x, z0 = b.z; b.vy -= 9.81 * dt; b.x += b.vx * dt; b.z += b.vz * dt; b.y += b.vy * dt;
  const h = groundAt(b.x, b.z, b.y + .4) + R, v = Math.hypot(b.vx, b.vz); if (b.y <= h) { b.y = h; b.vy = b.vy < -1 ? -b.vy * .55 : 0; const e = .6, gx = (groundAt(b.x + e, b.z, b.y + .4) - groundAt(b.x - e, b.z, b.y + .4)) / (2 * e), gz = (groundAt(b.x, b.z + e, b.y + .4) - groundAt(b.x, b.z - e, b.y + .4)) / (2 * e); if (Math.hypot(gx, gz) > .09) { b.vx -= 6 * gx * dt; b.vz -= 6 * gz * dt; } const k = Math.max(0, 1 - (1.1 + .16 * v) * dt / Math.max(v, .02)); b.vx *= k; b.vz *= k; }
  const q = collide(b, R, b.y - R, b.y - heightAt(b.x, b.z) < 1.2); if (q.hit) { const n = b.vx * q.nx + b.vz * q.nz; if (n < 0) { b.vx -= 1.6 * n * q.nx; b.vz -= 1.6 * n * q.nz; } }
  let inside = false; for (const e of goals) { const o = e.f.P(0, 0), dx = b.x - o[0], dz = b.z - o[1], C = Math.cos(e.f.a), S = Math.sin(e.f.a), u = (dx * C + dz * S) * e.s - e.u, w = -dx * S + dz * C; if (u < 0 || u > e.d + .3 || Math.abs(w) > e.w || b.y - heightAt(b.x, b.z) > e.h) continue; if (u > .2) inside = true; b.vx = damp(b.vx, 0, 5, dt); b.vz = damp(b.vz, 0, 5, dt); if (u > e.d - .25) { b.x -= C * e.s * (u - e.d + .25); b.z -= S * e.s * (u - e.d + .25); b.vx = b.vz = 0; } } if (inside && !b.in) onBall.goal(); b.in = inside;
  const d = Math.hypot(b.x - x0, b.z - z0); if (d > 1e-6) b.q.premultiply(dq.setFromAxisAngle(ax.set((b.z - z0) / d, 0, -(b.x - x0) / d), d / R)); if (Math.hypot(b.x - b.home[0], b.z - b.home[1]) > 160) put(b); return true;
}
