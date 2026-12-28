import * as THREE from 'three';
import { Builder, V3, built, ctx } from './core';
import { PARTS } from './models';

/** Moving things: every shape is one instanced mesh, refilled each frame. */
interface S { mesh: THREE.InstancedMesh; n: number; tint: THREE.InstancedBufferAttribute }
const kinds = new Map<string, S>();
export function swarmKind(name: string, B: Builder, cap: number, mat: THREE.Material = built, shadow = true) {
  const g = B.geometry(), tint = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3).setUsage(THREE.DynamicDrawUsage); g.setAttribute('iTint', tint); const mesh = new THREE.InstancedMesh(g, mat, cap); mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false; mesh.castShadow = shadow; mesh.receiveShadow = true; mesh.count = 0; ctx.scene.add(mesh); kinds.set(name, { mesh, n: 0, tint });
}
export function swarmPeople(cap: number) { for (const k in PARTS) { const B = new Builder(); PARTS[k](B); swarmKind('b_' + k, B, k === 'upper' || k === 'fore' || k === 'thigh' || k === 'shin' ? cap * 2 : cap); } }
export const swarmBegin = () => kinds.forEach(k => { k.n = 0; });
/** `off` is added to the colour as a sign: +16 snow lies on it, -16 it drives (no snow, lamps lit), -32 its brakes are on. */
export function swarmPut(name: string, m: THREE.Matrix4, t: V3, off = 0) { const k = kinds.get(name)!; if (k.n >= k.mesh.instanceMatrix.count) return; m.toArray(k.mesh.instanceMatrix.array as any, k.n * 16); k.tint.setXYZ(k.n++, Math.pow(t[0], 2.2) + off, Math.pow(t[1], 2.2) + off, Math.pow(t[2], 2.2) + off); }
export const swarmEnd = () => kinds.forEach(k => { k.mesh.count = k.n; k.mesh.visible = k.n > 0; if (k.n) { const m = k.mesh.instanceMatrix; m.clearUpdateRanges(); m.addUpdateRange(0, k.n * 16); m.needsUpdate = true; k.tint.clearUpdateRanges(); k.tint.addUpdateRange(0, k.n * 3); k.tint.needsUpdate = true; } });
