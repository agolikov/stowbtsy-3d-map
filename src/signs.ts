import * as THREE from 'three';
import { Builder, L, V3, hex } from './core';
import { GATE, addTrunk, addWall, heightAt } from './world';
import { Fr, P2, WHITE, dirOf, facet, frame } from './shapes';
import { cover } from './ground';
import { hang } from './letters';

/** The two signs with the name of the town, made after photographs: the heart by the roundabout and the pillars at the town limits. */
const V = (p: P2[]) => p.map(q => new THREE.Vector2(q[0], q[1])), turned = (p: P2[]) => { let s = 0; p.forEach((q, i) => { const r = p[(i + 1) % p.length]; s += q[0] * r[1] - r[0] * q[1]; }); return s < 0 ? [...p].reverse() : p; };
/** A thick plate cut to an outline, from `v0` to `v1` across, with holes. */
function slab(B: Builder, f: Fr, v0: number, v1: number, out: P2[], holes: P2[][], l: number, c: V3) {
  const o = turned(out), h = holes.map(q => turned(q).reverse()), all = [...o, ...h.flat()], edge = c.map(v => v * .8) as V3; for (const t of THREE.ShapeUtils.triangulateShape(V(o), h.map(V))) for (const [v, n] of [[v1, 1], [v0, -1]]) facet(B, t.map(i => f.at(all[i][0], all[i][1], v)), dirOf(f, 0, n), l, c);
  for (const r of [o, ...h]) r.forEach((a, i) => { const b = r[(i + 1) % r.length]; facet(B, [f.at(...a, v1), f.at(...b, v1), f.at(...b, v0), f.at(...a, v0)], dirOf(f, b[1] - a[1], 0, a[0] - b[0]), l, edge); });
}
/** Square letters with cut corners: outlines for a letter `w` wide, `h` high, with strokes of `s`. */
type Glyph = [P2[], P2[][]][];
function glyph(ch: string, w: number, h: number, s: number): Glyph {
  const k = s * .42, box = (a: number, b: number, c: number, d: number): P2[] => [[a, b], [c, b], [c, d], [a, d]], cut = (a: number, b: number, c: number, d: number, e = k): P2[] => [[a + e, b], [c - e, b], [c, b + e], [c, d - e], [c - e, d], [a + e, d], [a, d - e], [a, b + e]];
  switch (ch) {
    case 'С': return [[[[k, 0], [w - k, 0], [w, k], [w, h * .24], [w - s, h * .24], [w - s, s], [s, s], [s, h - s], [w - s, h - s], [w - s, h * .8], [w, h * .8], [w, h - k], [w - k, h], [k, h], [0, h - k], [0, k]], []]];
    case 'т': return [[[[(w - s) / 2, 0], [(w + s) / 2, 0], [(w + s) / 2, h - s], [w, h - s], [w, h], [0, h], [0, h - s], [(w - s) / 2, h - s]], []]];
    case 'о': return [[cut(0, 0, w, h), [cut(s, s, w - s, h - s, k * .4)]]];
    case 'ў': return [[[[k, 0], [w - k, 0], [w, k], [w, h], [w - s, h], [w - s, h * .62], [s, h * .62], [s, h], [0, h], [0, h * .44], [k, h * .36], [w - s, h * .36], [w - s, s], [s, s], [s, s * 1.3], [0, s * 1.3], [0, k]], []], [[[w * .28, h * 1.17], [w * .36, h * 1.05], [w * .64, h * 1.05], [w * .72, h * 1.17], [w * .6, h * 1.17], [w * .56, h * 1.12], [w * .44, h * 1.12], [w * .4, h * 1.17]], []]];
    case 'б': return [[[[k, 0], [w - k, 0], [w, k], [w, h * .6 - k], [w - k, h * .6], [s, h * .6], [s, h - s], [w * .94, h - s], [w * .94, h], [0, h], [0, k]], [box(s, s, w - s, h * .6 - s)]]];
    case 'ц': return [[[[0, k], [k, 0], [w - s * .5, 0], [w - s * .5, -s * .45], [w + s * .25, -s * .45], [w + s * .25, s], [w, s], [w, h], [w - s, h], [w - s, s], [s, s], [s, h], [0, h]], []]];
    case 'ы': { const q = w * .66; return [[[[k, 0], [q - k, 0], [q, k], [q, h * .6 - k], [q - k, h * .6], [s, h * .6], [s, h], [0, h], [0, k]], [box(s, s, q - s, h * .6 - s)]], [box(w - s, 0, w, h), []]]; }
    case 'л': return [[[[0, 0], [s, 0], [s, h - s], [w - s, h - s], [w - s, 0], [w, 0], [w, h], [k, h], [0, h - k]], []]];
  } return [];
}
const letter = (B: Builder, f: Fr, ch: string, u: number, y: number, w: number, h: number, s: number, v0: number, v1: number, c: V3) => { for (const [o, holes] of glyph(ch, w, h, s)) slab(B, f, v0, v1, o.map(p => [p[0] + u, p[1] + y]), holes.map(q => q.map(p => [p[0] + u, p[1] + y] as P2)), L.paint, c); };

function heart(B: Builder) {
  const x = -776, z = -522, a = Math.atan2(.14, -.99), y = Math.min(heightAt(x - 8, z), heightAt(x, z), heightAt(x + 8, z)), f = frame(B, x, z, a, y), blue = hex(0x1c8aa0), red = hex(0xa31224), steel = hex(0x2f3a40), Y = .42;
  // the heart leans on its corner: a square with half circles on two of its sides
  const r = 1.36, u0 = -9.3, out: P2[] = [[u0 + 3 * r, Y], [u0 + 3 * r, Y + 2 * r]]; for (let i = 1; i <= 16; i++) { const t = i / 16 * Math.PI; out.push([u0 + 2 * r + Math.cos(t) * r, Y + 2 * r + Math.sin(t) * r]); } for (let i = 1; i <= 16; i++) { const t = Math.PI / 2 + i / 16 * Math.PI; out.push([u0 + r + Math.cos(t) * r, Y + r + Math.sin(t) * r]); } slab(B, f, -.28, .28, out, [], L.paint, red);
  let u = u0 + 3 * r + .5; for (const [ch, w, gap] of [['С', 2, .06], ['т', 1.62, .18], ['о', 1.6, .2], ['ў', 1.7, .24], ['б', 1.72, .2], ['ц', 1.72, .36], ['ы', 2.35, 0]] as [string, number, number][]) { const big = ch === 'С'; letter(B, f, ch, u, Y, w, big ? 3.75 : 2.68, big ? .54 : .5, -.28, .28, blue); for (const q of [.25, .75]) f.box(u + w * q, -.4, 0, .1, .84, .1, L.metal, steel); u += w + gap; } for (const q of [.9, 1.6, 2.4, 2.9]) f.box(u0 + q * r, -.4, 0, .1, .84, .1, L.metal, steel); f.box((u0 + u) / 2, -.35, 0, u - u0 + .3, .43, .5, L.panel, hex(0x8a857c));
  { const p = f.P(u0, 0), q = f.P(u, 0); addWall(p[0], p[1], q[0], q[1], y + 4, y - 2); } const disc = (cu: number, cv: number, R: number): P2[] => Array.from({ length: 18 }, (_, i) => f.P(cu + Math.cos(i / 18 * 6.2832) * R, cv + Math.sin(i / 18 * 6.2832) * R)); cover('pave', disc(u + 3.4, 1.5, 4.6)); cover('pave', [f.P(u0 - 2, 1.4), f.P(u + 1, 1.4), f.P(u + 1, 3.2), f.P(u0 - 2, 3.2)]);
}
/** Our own picture after the subject of the real one: a winter hut under snow, a bird on a rowan branch and firs. */
const winter = (c: CanvasRenderingContext2D, w: number, h: number) => {
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#1f9fb4'); g.addColorStop(.45, '#1787b0'); g.addColorStop(.75, '#1a5fa4'); g.addColorStop(1, '#1c9a92'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(255,255,255,.85)'; for (let i = 0; i < 70; i++) { c.beginPath(); c.arc((i * 73.7 % 97) / 97 * w, h * (.3 + (i * 41.3 % 89) / 89 * .5), w * (.004 + i % 3 * .002), 0, 7); c.fill(); }
  c.strokeStyle = '#5a3a28'; c.lineWidth = w * .018; c.lineCap = 'round'; c.beginPath(); c.moveTo(w, h * .1); c.quadraticCurveTo(w * .62, h * .17, w * .34, h * .235); c.moveTo(w * .72, h * .155); c.lineTo(w * .56, h * .25); c.stroke(); c.fillStyle = '#c62a30'; for (const [x, y] of [[.5, .27], [.56, .285], [.61, .27], [.53, .3], [.59, .305], [.33, .25], [.38, .262], [.35, .275]]) { c.beginPath(); c.arc(x * w, y * h, w * .032, 0, 7); c.fill(); }
  c.fillStyle = '#39424e'; c.beginPath(); c.ellipse(w * .62, h * .125, w * .15, h * .032, -.35, 0, 7); c.fill(); c.beginPath(); c.arc(w * .74, h * .103, w * .062, 0, 7); c.fill(); c.fillStyle = '#d8573a'; c.beginPath(); c.ellipse(w * .66, h * .135, w * .1, h * .021, -.35, 0, 7); c.fill(); c.fillStyle = '#e8b040'; c.beginPath(); c.moveTo(w * .795, h * .1); c.lineTo(w * .86, h * .106); c.lineTo(w * .79, h * .113); c.fill();
  c.fillStyle = '#eef5fa'; c.beginPath(); c.moveTo(0, h * .73); c.quadraticCurveTo(w * .5, h * .67, w, h * .74); c.lineTo(w, h * .87); c.quadraticCurveTo(w * .5, h * .81, 0, h * .9); c.fill(); c.fillStyle = '#7a5236'; c.fillRect(w * .28, h * .575, w * .5, h * .125); c.strokeStyle = '#5a3a26'; c.lineWidth = w * .006; for (let i = 1; i < 7; i++) { c.beginPath(); c.moveTo(w * .28, h * (.575 + i * .0179)); c.lineTo(w * .78, h * (.575 + i * .0179)); c.stroke(); } c.fillStyle = '#ffd66a'; for (const x of [.36, .56]) c.fillRect(w * x, h * .612, w * .11, h * .042); c.strokeStyle = '#fff'; c.lineWidth = w * .012; for (const x of [.36, .56]) { c.strokeRect(w * x, h * .612, w * .11, h * .042); }
  c.fillStyle = '#fbfdff'; c.beginPath(); c.moveTo(w * .18, h * .585); c.lineTo(w * .34, h * .49); c.quadraticCurveTo(w * .55, h * .478, w * .74, h * .49); c.lineTo(w * .88, h * .585); c.quadraticCurveTo(w * .55, h * .6, w * .18, h * .585); c.fill(); for (const [x, y, s] of [[.1, .9, .15], [.86, .88, .13], [.3, .97, .1]]) for (let i = 0; i < 4; i++) { const Y = y - i * s * .28, R = s * (1.05 - i * .22); c.fillStyle = i % 2 ? '#1f6a5a' : '#1a5a50'; c.beginPath(); c.moveTo((x - R) * w, Y * h); c.lineTo(x * w, (Y - s * .42) * h); c.lineTo((x + R) * w, Y * h); c.fill(); }
};
function tower(B: Builder) { const f = frame(B, -727.5, -485.1, Math.atan2(-.66, -.75), heightAt(-727.5, -485.1)); hang('мурал зіма', f.at(0, 1.2, .14), f.yaw, 11.6, 25.6, winter, .02, 30); }

function gate(B: Builder) {
  const { x, z } = GATE, n: P2 = [.68, -.733], a = Math.atan2(-n[0], n[1]), y = heightAt(x, z), f = frame(B, x, z, a, y), white = hex(0xeceae2), green = hex(0x0f5a3c), gold = hex(0xe6a81e), wine = hex(0x7c1230), red = hex(0xa81a24);
  f.box(-.78, -.5, -.1, .52, 7.95, .95, L.plaster, white); f.box(.72, -.5, -.1, .58, 8.6, 1.05, L.plaster, white); f.box(-.02, -.5, .12, .98, 6.85, .7, L.plaster, white); f.box(-.02, -.4, .16, .86, 2.45, .74, L.paint, red); f.box(-.02, 2.06, .16, .86, 3.72, .74, L.paint, wine); f.box(-.02, 5.95, .16, .86, .14, .74, L.paint, wine);
  // the name from the top down, in cut white letters, on both sides
  for (const g of [f, f.face(0, 0, Math.PI)]) { const s = g === f ? 1 : -1, v = g === f ? .53 : .21; 'Столбцы'.split('').forEach((ch, i) => letter(B, g, ch, -.02 * s - .29, 5.24 - i * .5, .58, .39, .125, v - .02, v + .05, white)); g.box(-.02 * s, 2.14, v + .01, .62, .1, .05, L.paint, white); }
  for (const [u0, u1, d] of [[-3.05, -.45, 1], [1, 2.85, -1]]) { const m = (u0 + u1) / 2, w = u1 - u0; f.box(m, .72, 0, w, 1.2, .3, L.paint, green); f.box(m, 1.13, 0, w - .02, .39, .33, L.paint, red); for (const g of [f, f.face(0, 0, Math.PI)]) { const s = g === f ? 1 : -1, k = d > 0 ? 5 : 5, step = d > 0 ? .4 : w / 5; for (let i = 0; i < k; i++) { const c = s * (d > 0 ? u0 + .22 + i * step : u1 - .2 - i * step), q = .17 * s * d; slab(B, g, .165, .185, [[c - q, 1.16], [c + q * .25, 1.16], [c + q, 1.325], [c + q * .25, 1.49], [c - q, 1.49]], [], L.paint, gold); } if (d > 0) g.box(s * (u1 - .3), 1.16, .175, .56, .33, .02, L.paint, gold); } }
  f.box(2, -.4, .35, 2.1, 1.04, 1.3, L.plaster, hex(0xe6dcd2)); for (const [p, q] of [[[-3.6, 2.7], [4.2, 2.7]], [[-3.6, 2.7], [-4.3, -1.6]], [[4.2, 2.7], [4.6, -1.6]]] as [P2, P2][]) { const s = f.P(...p), t = f.P(...q); B.bar([s[0], heightAt(...s) + .1, s[1]], [t[0], heightAt(...t) + .1, t[1]], .14, L.panel, WHITE, 4, .14, true); }
  { const p = f.P(-3.05, 0), q = f.P(2.9, 0); addWall(p[0], p[1], q[0], q[1], y + 6, y - 2); } addTrunk(x, z, .9);
  // the gravel pocket beside the carriageway
  const R: P2 = [-.733, -.68], o: P2 = [x - R[0] * 14, z - R[1] * 14], at = (s: number, d: number): P2 => [o[0] + n[0] * s + R[0] * d, o[1] + n[1] * s + R[1] * d]; cover('worn', [at(-34, 4), at(-24, 8.6), at(16, 8.6), at(30, 4)]);
}
export function townSigns(B: Builder) { heart(B); tower(B); gate(B); void WHITE; }
