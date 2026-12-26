import * as THREE from 'three';
import { built, ctx, V3 } from './core';

/** Small things exist only near the eye: the town is cut into squares, each filled when the eye comes near. */
export const CELL = 160, NC = 48;
export const cellOf = (x: number, z: number) => Math.floor((z + 3840) / CELL) * NC + Math.floor((x + 3840) / CELL);
const ready = new Uint8Array(NC * NC); const tReady = new THREE.DataTexture(ready, NC, NC, THREE.RedFormat); tReady.needsUpdate = true;
export const READY = { tReady: { value: tReady } };
export const READY_GLSL = 'uniform sampler2D tReady; float cellReady(vec2 p){ return texelFetch(tReady, ivec2(floor((p+3840.)/160.)), 0).r; }';

interface Kind { geo: THREE.BufferGeometry; mesh: THREE.InstancedMesh; cap: number; shadow: boolean; far: number }
const kinds = new Map<string, Kind>();
/** One shape drawn many times: 12 numbers of placement and a colour each. */
export function addKind(name: string, geo: THREE.BufferGeometry, shadow = false) {
  const k: Kind = { geo, mesh: null as any, cap: 0, shadow, far: 0 }; kinds.set(name, k); grow(k, 256);
}
function grow(k: Kind, cap: number) {
  if (k.mesh) { ctx.scene.remove(k.mesh); k.mesh.dispose(); }
  k.geo.deleteAttribute('iTint'); const g = k.geo.clone(); g.setAttribute('iTint', new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3).setUsage(THREE.DynamicDrawUsage));
  k.mesh = new THREE.InstancedMesh(g, built, cap); k.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); k.mesh.count = 0; k.mesh.frustumCulled = false; k.mesh.castShadow = k.shadow; k.mesh.receiveShadow = true; k.cap = cap; ctx.scene.add(k.mesh);
}
export class CellOut {
  inst = new Map<string, number[]>(); mesh: THREE.Object3D[] = [];
  /** Placement by position, turn about the vertical and size. */
  put(kind: string, x: number, y: number, z: number, yaw = 0, sx = 1, sy = 1, sz = 1, tint: V3 = [1, 1, 1]) { const c = Math.cos(yaw), s = Math.sin(yaw); this.raw(kind, c * sx, 0, -s * sx, 0, sy, 0, s * sz, 0, c * sz, x, y, z, tint); }
  /** Placement by its three axes, for things that lean with the ground. */
  raw(kind: string, ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number, x: number, y: number, z: number, t: V3) {
    let a = this.inst.get(kind); if (!a) this.inst.set(kind, a = []); a.push(ax, ay, az, bx, by, bz, cx, cy, cz, x, y, z, Math.pow(t[0], 2.2), Math.pow(t[1], 2.2), Math.pow(t[2], 2.2));
  }
}
const fillers: ((c: number, out: CellOut) => void)[] = []; export const onCell = (f: (c: number, out: CellOut) => void) => { fillers.push(f); };
const live = new Map<number, CellOut>(); let dirty = false, packed = 0; const fresh: [number, number][] = [];
export function updateCells(x: number, z: number, budget: number, R: number) {
  const want: [number, number][] = [], r = Math.ceil(R / CELL) + 1, ci = Math.floor((x + 3840) / CELL), cj = Math.floor((z + 3840) / CELL);
  const dist = (i: number, j: number) => Math.hypot(Math.max(0, Math.abs((i + .5) * CELL - 3840 - x) - CELL / 2), Math.max(0, Math.abs((j + .5) * CELL - 3840 - z) - CELL / 2));
  for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) if (i >= 0 && j >= 0 && i < NC && j < NC) { const d = dist(i, j), c = j * NC + i; if (d < R && !live.has(c)) want.push([d, c]); }
  for (const [c, o] of live) if (dist(c % NC, Math.floor(c / NC)) > R + 60) { live.delete(c); fresh.push([c, 0]); dirty = true; for (const m of o.mesh) { ctx.scene.remove(m); (m as THREE.Mesh).geometry?.dispose(); } }
  want.sort((a, b) => a[0] - b[0]);
  for (const [, c] of want.slice(0, budget)) { const o = new CellOut(); for (const f of fillers) f(c, o); for (const m of o.mesh) ctx.scene.add(m); live.set(c, o); fresh.push([c, 255]); dirty = true; }
  const now = performance.now(); if (dirty && (budget > 9 || now - packed > 260)) { dirty = false; packed = now; for (const [c, v] of fresh) ready[c] = v; fresh.length = 0; tReady.needsUpdate = true; pack(); }
  return Math.max(0, want.length - budget);
}
function pack() {
  for (const [name, k] of kinds) {
    let n = 0; for (const o of live.values()) n += (o.inst.get(name)?.length ?? 0) / 15;
    if (n > k.cap) grow(k, Math.ceil(n * 1.4));
    const M = k.mesh.instanceMatrix.array as Float32Array, tint = k.mesh.geometry.getAttribute('iTint') as THREE.InstancedBufferAttribute, T = tint.array as Float32Array; let i = 0;
    for (const o of live.values()) { const a = o.inst.get(name); if (a) for (let q = 0; q < a.length; q += 15, i++) { const m = i * 16; M[m] = a[q]; M[m + 1] = a[q + 1]; M[m + 2] = a[q + 2]; M[m + 3] = 0; M[m + 4] = a[q + 3]; M[m + 5] = a[q + 4]; M[m + 6] = a[q + 5]; M[m + 7] = 0; M[m + 8] = a[q + 6]; M[m + 9] = a[q + 7]; M[m + 10] = a[q + 8]; M[m + 11] = 0; M[m + 12] = a[q + 9]; M[m + 13] = a[q + 10]; M[m + 14] = a[q + 11]; M[m + 15] = 1; T[i * 3] = a[q + 12]; T[i * 3 + 1] = a[q + 13]; T[i * 3 + 2] = a[q + 14]; } }
    k.mesh.count = n; k.mesh.visible = n > 0; k.mesh.instanceMatrix.clearUpdateRanges(); k.mesh.instanceMatrix.addUpdateRange(0, n * 16); k.mesh.instanceMatrix.needsUpdate = true; tint.clearUpdateRanges(); tint.addUpdateRange(0, n * 3); tint.needsUpdate = true;
  }
}
