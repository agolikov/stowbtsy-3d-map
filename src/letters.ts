import * as THREE from 'three';
import { V3, ctx, material } from './core';

/** Letters and boards of the landmarks, all drawn on one sheet; clear parts are cut away, so letters stand free. */
type Draw = (g: CanvasRenderingContext2D, w: number, h: number) => void;
interface Plate { key: string; p: V3; yaw: number; w: number; h: number; deep: number; ppm: number; draw: Draw; roll: number }
const plates: Plate[] = [];
/** `p` is the middle of the foot, `yaw` as for a window; `deep` makes the letters stand out from the wall, `roll` turns them about their middle. */
export const hang = (key: string, p: V3, yaw: number, w: number, h: number, draw: Draw, deep = 0, ppm = 140, roll = 0) => { plates.push({ key, p, yaw, w, h, deep, ppm, draw, roll }); };
/** Text that fills its board. */
export const words = (text: string, colour: string, back = '', font = '800 % "Onest Variable", sans-serif', pad = .06): Draw => (g, w, h) => {
  if (back) { g.fillStyle = back; g.fillRect(0, 0, w, h); } const rows = text.split('\n'), rh = h / rows.length; g.fillStyle = colour; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  rows.forEach((t, i) => { let s = rh * (back ? .66 : 1); g.font = font.replace('%', s + 'px'); const m = g.measureText(t), k = Math.min(1, w * (1 - pad) / m.width, rh * (back ? .8 : .97) / (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent)); s *= k; g.font = font.replace('%', s + 'px'); const q = g.measureText(t); g.fillText(t, w / 2, rh * (i + .5) + (q.actualBoundingBoxAscent - q.actualBoundingBoxDescent) / 2); });
};
export function hangLetters() {
  const W = 2048, H = 4096, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!, spot = new Map<string, [number, number, number, number]>(); let x = 2, y = 2, row = 0;
  for (const q of [...plates].sort((a, b) => b.h * b.ppm - a.h * a.ppm)) { if (spot.has(q.key)) continue; const w = Math.round(q.w * q.ppm), h = Math.round(q.h * q.ppm); if (x + w + 4 > W) { x = 2; y += row + 4; row = 0; } if (y + h > H) { console.warn('no room for the board', q.key); continue; } g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); q.draw(g, w, h); g.restore(); spot.set(q.key, [x, y, w, h]); x += w + 4; row = Math.max(row, h); }
  const v: number[] = [], n: number[] = [], u: number[] = [], k: number[] = [], ix: number[] = [];
  for (const q of plates) { const s = spot.get(q.key); if (!s) continue; const cx = Math.cos(q.yaw), sx = Math.sin(q.yaw), cr = Math.cos(q.roll), sr = Math.sin(q.roll), m = q.deep ? Math.max(2, Math.round(q.deep / .016)) : 1;
    for (let i = 0; i < m; i++) { const o = q.deep * i / Math.max(1, m - 1), b = v.length / 3, shade = i === m - 1 ? 1 : .55; for (const [a, e] of [[-.5, 0], [.5, 0], [.5, 1], [-.5, 1]]) { const X = a * q.w, Y = (e - .5) * q.h, r = X * cr - Y * sr, t = X * sr + Y * cr + q.h / 2; v.push(q.p[0] + cx * r + sx * o, q.p[1] + t, q.p[2] - sx * r + cx * o); n.push(sx, 0, cx); u.push((s[0] + (a + .5) * s[2]) / W, 1 - (s[1] + (1 - e) * s[3]) / H); k.push(shade, shade, shade); } ix.push(b, b + 1, b + 2, b, b + 2, b + 3); } }
  if (!ix.length) return; const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); geo.setAttribute('color', new THREE.Float32BufferAttribute(k, 3)); geo.setIndex(ix);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.Mesh(geo, material({ map: t, alphaTest: .5, vertexColors: true, roughness: .5 }, 'letters')); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; ctx.scene.add(m);
}
