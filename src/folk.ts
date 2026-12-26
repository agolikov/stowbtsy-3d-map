import * as THREE from 'three';
import { V3, hex } from './core';
import { BikeStyle, Pose, geoOf, pose } from './models';
import { swarmPut } from './swarm';
import { BIKECS, COATS, Look } from './look';

/** Colours of a person: coat, trousers, hair. */
export interface Garb { fem: boolean; coat: V3; legs: V3; hair: V3 }
export const garbOf = (l: Look): Garb => ({ fem: l.sex === 'f', coat: hex(COATS[l.coat]), legs: hex(l.sex === 'f' ? 0x2c3a55 : 0x343a48), hair: hex(l.sex === 'f' ? 0x6a452c : 0x4a3a2c) });
export const partTint = (k: string, g: Garb) => k === 'thigh' || k === 'shin' ? g.legs : k === 'head' || k === 'long' || k === 'shawl' ? g.hair : g.coat;
export function drawPerson(P: Pose, root: THREE.Matrix4, g: Garb) { P.fem = g.fem; pose(P, root, (k, m) => swarmPut('b_' + k, m, partTint(k, g))); }
const a = new THREE.Matrix4(), t = new THREE.Matrix4(), white: V3 = [1, 1, 1];
export function drawBike(root: THREE.Matrix4, style: BikeStyle | string, tint: V3, roll: number, steer: number) {
  const e = style === 'town' ? '' : '_' + style, G = geoOf(style); swarmPut('bframe' + e, root, tint); a.copy(root).multiply(t.makeTranslation(G.px, G.py, 0)).multiply(t.makeRotationAxis(axis, -steer)); swarmPut('bbars' + e, a, tint);
  swarmPut('bwheel' + e, a.multiply(t.makeRotationZ(-roll / G.wr).setPosition(G.wb - G.px, G.wr - G.py, 0)), white); swarmPut('bwheel' + e, a.copy(root).multiply(t.makeRotationZ(-roll / G.wr).setPosition(0, G.wr, 0)), white);
}
const axis = new THREE.Vector3(-.27, .963, 0).normalize(); export const bikeTint = (l: Look) => hex(BIKECS[l.bikeC]);
