import { Builder, FRESH, L as RAW, V3, hash2, hex } from './core';
import { Bld, addTrunk, addWall, heightAt, onRoad, steps } from './world';
import { cap, hipped } from './buildings';
import { Fr, Hole, P2, WHITE, Win, dirOf, frame, glazing, rect, sideOf, wall } from './shapes';
import { doors } from './schools';
import { cover } from './ground';
import { hang, words } from './letters';
import { lampHeads } from './sky';

/** The two filling stations of the town, after photographs: Belorusneft No. 21 as rebuilt with its shop and the iron captain, Slavneft No. 68. */
const L = { ...RAW, plaster: RAW.plaster + FRESH, panel: RAW.panel + FRESH };
const LIME = hex(0x8cc540), LEAF = hex(0xa6d255), ASH = hex(0x59626b), COAL = hex(0x2b2e33), PALE = hex(0xe6e8ea), STEEL: V3 = [.7, .72, .75], RED = hex(0xc8302e), GLASS: V3 = [.12, .155, .2], KERB = hex(0xb4b0a6);
type Draw = (c: CanvasRenderingContext2D, w: number, h: number) => void;

/** A flat canopy: its edge is painted by the caller, lamps hang under it, and it stands on the posts given. */
function roof(g: Fr, hu: number, hv: number, h: number, t: number, edge: V3) {
  g.box(0, h, 0, hu * 2, t, hv * 2, RAW.sheet, edge); g.box(0, h - .05, 0, hu * 2 - .1, .06, hv * 2 - .1, L.plaster, hex(0xdcdee0), true); g.box(0, h - .02, 0, hu * 2 + .14, .2, hv * 2 + .14, RAW.paint, WHITE, true); g.box(0, h + t, 0, hu * 2 + .12, .06, hv * 2 + .12, RAW.sheet, PALE, true);
  for (let v = -hv + .5; v < hv; v += 1) g.box(0, h - .056, v, hu * 2 - .3, .006, .03, RAW.plain, [.62, .63, .65], true); for (const u of [-.55, 0, .55]) for (const v of [-.6, 0, .6]) { g.box(u * hu, h - .11, v * hv, .55, .06, .55, RAW.night, [1, .98, .92], true); if (u && v) lampHeads.push(...g.at(u * hu, h - .15, v * hv)); }
}
/** Pumps on their kerb, back to back, with hoses. `cs` are the colours of the grades on the head. */
function pump(g: Fr, u: number, v: number, body: V3, cs: V3[], head: V3) {
  const y = heightAt(...g.P(u, v)) - g.y + .16; g.box(u, y, v, 1.15, 1.05, .5, RAW.paint, body); g.box(u, y + 1.05, v, 1.15, .75, .44, RAW.paint, head); addTrunk(...g.P(u, v), .55);
  for (const s of [-1, 1]) { g.box(u, y + 1.3, v + s * .23, .5, .34, .02, RAW.hall, [.16, .2, .22], true); cs.forEach((c, i) => { const x = u - .44 + .88 * i / Math.max(1, cs.length - 1); g.box(x, y + 1.6, v + s * .23, .84 / cs.length, .17, .03, RAW.paint, c, true); g.box(x, y + .72, v + s * .3, .07, .26, .12, RAW.rubber, c, true); g.bar([x, y + .75, v + s * .34], [x + .05, y + .2, v + s * .42], .018, RAW.rubber, COAL, 5); g.bar([x + .05, y + .2, v + s * .42], [x + .1, y + 1.0, v + s * .27], .018, RAW.rubber, COAL, 5); }); }
}
const island = (g: Fr, u: number, v: number, len: number, w: number, along: boolean, c: V3) => { const y = heightAt(...g.P(u, v)) - g.y; g.box(u, y - .4, v, along ? w : len, .56, along ? len : w, L.panel, c); };
const bin = (g: Fr, u: number, v: number, c: V3, lid: V3) => { const y = heightAt(...g.P(u, v)) - g.y; g.lathe(u, y, v, [[.2, 0], [.22, .62]], 12, RAW.paint, c); g.lathe(u, y + .62, v, [[.23, 0], [.23, .24], [.001, .3]], 12, RAW.paint, lid); addTrunk(...g.P(u, v), .22); };

// ---------------------------------------------------------------- Belorusneft

/** The round sign: green, with a red wedge that opens upwards. */
const mark: Draw = (c, w, h) => { const r = Math.min(w, h) / 2; c.translate(w / 2, h / 2); c.fillStyle = '#fff'; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); c.fillStyle = '#3f9a45'; c.beginPath(); c.arc(0, 0, r * .92, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(-r * .72, -r * .34); c.lineTo(r * .72, -r * .34); c.lineTo(0, r * .74); c.fill(); c.fillStyle = '#d2542a'; c.beginPath(); c.moveTo(-r * .56, -r * .25); c.lineTo(-r * .28, -r * .25); c.lineTo(0, r * .22); c.lineTo(r * .28, -r * .25); c.lineTo(r * .56, -r * .25); c.lineTo(0, r * .6); c.fill(); };
export function belorusneft(B: Builder, b: Bld, p: P2[], _f: Fr, _hl: number, _hw: number, o: Hole[]) {
  const mid: P2 = [(p[0][0] + p[2][0]) / 2, (p[0][1] + p[2][1]) / 2], a = sideOf(B, p, 2, 0).g.a, y = Math.max(...p.map(q => heightAt(...q))) + .12, m = frame(B, ...mid, a, y), HW = 7, HD = 5.5, H = 4.7, TOP = 2.95, low = -1.2;
  // the shop: white boards above, a green band, dark glass towards the pumps
  const F = m.face(0, HD, 0), R = m.face(HW, 0, -Math.PI / 2), K = m.face(0, -HD, Math.PI), S = m.face(-HW, 0, Math.PI / 2);
  for (const [g, e, dark] of [[F, HW, 1], [R, HD, 0], [K, HW, 0], [S, HD, 1]] as [Fr, number, number][]) {
    const w: Win[] = g === K ? [[-3.5, 1.4, 1.2, 1], [3.5, 1.4, 1.2, 1]] : []; wall(B, g, o, 0, [-e, e, low, TOP], dark ? RAW.sheet : L.plaster, dark ? COAL : PALE, w, .12, ASH); wall(B, g, null, 0, [-e, e, TOP, H], L.plaster, PALE); g.box(0, H - .06, -.05, e * 2 + .16, .14, .3, RAW.paint, ASH, true);
    for (let i = 1; i * 1.75 < e * 2; i++) g.box(-e + i * 1.75, dark ? TOP : low, .004, .025, H - (dark ? TOP : low), .02, RAW.plain, [.62, .64, .66]); g.box(0, 3.85, .004, e * 2, .025, .02, RAW.plain, [.62, .64, .66]); if (dark) { for (const h of [.75, 1.5, 2.25]) g.box(0, h, .004, e * 2, .025, .02, RAW.plain, [.1, .1, .11]); g.box(0, TOP - .22, .1, e * 2 + (g === F ? .4 : .4), .42, .22, RAW.paint, LIME, true); }
  }
  cap(B, rect(m, 0, 0, HW, HD), y + H, L.bitumen, [.55, .56, .57]); m.box(2, H, -2, 1.6, .7, 1.1, RAW.metal, [.6, .62, .63]);
  glazing(B, F, .05, [-5.4, 2.6, .12, TOP - .3], 6, 1, COAL, .07, GLASS); doors(B, F, 4.1, .07, 1.9, 2.5, 2, COAL); hang('заўжды', F.at(-2.6, 4.02, .1), F.yaw, 2, .34, words('ЗАЎЖДЫ', '#79b833'), .05, 110); hang('цікава', F.at(-1.6, 3.22, .1), F.yaw, 4.1, .84, words('ЦІКАVА', '#8d959c'), .16, 110); hang('кафемаркет', F.at(-1.2, TOP - .15, .22), F.yaw, 2.9, .28, words('CAFEMARKET', '#ffffff'), .03, 130);
  F.box(-1, .02, .75, 3.4, 1.05, .5, RAW.paint, COAL); for (let i = 0; i < 9; i++) for (const h of [.15, .62]) F.box(-2.5 + i * .37, h, 1.02, .26, .34, .06, RAW.paint, hex([0x3a6fb5, 0xd9b23a, 0x4a9a4f, 0xe8e8e4][Math.floor(hash2(i, h * 9) * 4)]), true); addWall(...F.P(-2.7, .8), ...F.P(.7, .8), y + 1); bin(F, 5.6, .5, COAL, LIME);
  // towards the street: an awning, tables, a board
  { S.box(-.9, 2.35, .9, 7.4, .07, 1.9, RAW.cloth, hex(0x8b8f92), true); S.box(-.9, 2.18, 1.83, 7.4, .2, .04, RAW.cloth, hex(0x8b8f92), true); hang('кава', S.at(-1.2, .55, .03), S.yaw, 5, 1.7, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#2c211b'); g.addColorStop(1, '#5b412c'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.fillStyle = '#17181a'; c.beginPath(); c.moveTo(w * .42, h * .2); c.lineTo(w * .58, h * .2); c.lineTo(w * .55, h * .92); c.lineTo(w * .45, h * .92); c.fill(); c.fillStyle = '#f1ece2'; c.fillRect(w * .41, h * .12, w * .18, h * .1); c.fillStyle = '#9ad043'; c.font = `800 ${h * .13}px "Onest Variable", sans-serif`; c.textAlign = 'center'; c.fillText('ЦІКАVА', w * .5, h * .55); c.fillStyle = '#c98a3d'; c.beginPath(); c.ellipse(w * .76, h * .72, w * .15, h * .11, -.12, 0, 7); c.fill(); }, .02, 70);
    for (const u of [-3, .6]) { const q = S.P(u, 1.15), t = frame(B, ...q, S.a, heightAt(...q)); t.box(0, .7, 0, .85, .05, .85, RAW.paint, COAL, true); t.box(0, 0, 0, .1, .7, .1, RAW.paint, COAL); addTrunk(...q, .55); for (const e of [-1, 1]) { t.box(e * .75, .42, 0, .42, .05, .42, RAW.paint, COAL, true); t.box(e * .95, .45, 0, .05, .42, .42, RAW.paint, COAL, true); for (const k of [-.18, .18]) for (const n of [-.18, .18]) t.box(e * .75 + k, 0, n, .04, .43, .04, RAW.paint, COAL); } } }
  cover('pave', rect(m, 0, .3, HW + 2.1, HD + 2.2)); { const q = m.P(-HW - .75, HD + 1.25); captain(B, q, Math.atan2(q[1] - mid[1], q[0] - mid[0]) - Math.PI / 2); }
  // the canopy over the pumps, wide side across the street
  const c0 = m.P(0, 23.6), g = frame(B, ...c0, a, heightAt(...c0)), hu = 8.6, hv = 6, h = 4.9, T = 1.3; cover('tar', rect(m, 0, 20.6, 10.6, 12.8)); roof(g, hu, hv, h, T, ASH);
  for (const [f, e] of [[g.face(0, hv, 0), hu], [g.face(-hu, 0, Math.PI / 2), hv]] as [Fr, number][]) { const at = (u0: number, u1: number, h0: number, h1: number, c: V3, d = .05) => f.box((u0 + u1) / 2, h + h0, d / 2 + .02, u1 - u0, h1 - h0, d, RAW.paint, c, true), k = e / 8.6; at(-e, k * 1.2, .2, T, LIME); at(k * 1.25, k * 2.6, .2, T, LEAF); at(k * 2.65, k * 3.7, .2, T, ASH); at(k * 3.75, k * 4.8, .2, T, LIME); at(-e + .1, k * .1, .42, T + .16, PALE, .18); hang('беларуснафта', f.at((-e + .1 + k * .1) / 2 + .55, h + .62, .25), f.yaw, k * 6.6, .56, words('БЕЛОРУСНЕФТЬ', '#3f9a45'), .04, 90); hang('знак нафты', f.at(-e + .75, h + .45, .25), f.yaw, 1, 1, mark, .05, 120); }
  { const f = g.face(hu, 0, -Math.PI / 2); for (const u of [-4, -2, 0, 2, 4]) f.box(u, h + .2, .01, .03, T - .2, .03, RAW.plain, [.8, .82, .84]); }
  for (const [k, u] of [-4.3, 4.3].entries()) { island(g, u, 0, 9.4, 1.35, true, KERB); for (const s of [-1, 1]) { const v = s * 2.6; g.box(u - .3, -.3, v, .6, h + .3, .85, RAW.paint, WHITE); g.box(u + .3, -.3, v, .6, h + .3, .85, RAW.paint, LIME); addTrunk(...g.P(u, v), .6); const f = g.face(u, v + s * .43, s > 0 ? 0 : Math.PI); f.box(-.3 * s, 2.1, .02, .5, 1.15, .05, RAW.hall, [.05, .06, .07], true); ['ДТ', '95', '92'].forEach((t, i) => hang('марка' + t, f.at(-.3 * s, 2.86 - i * .34, .06), f.yaw, .36, .22, words(t, '#a8e08a'), .01, 110)); hang('калонка' + (k * 2 + (s > 0 ? 2 : 1)), f.at(-.3 * s, 3.5, .03), f.yaw, .3, .42, words(String(k * 2 + (s > 0 ? 2 : 1)), '#a9adb1'), .01, 90);
    const q = frame(B, ...g.P(u, 0), a + Math.PI / 2, g.y); pump(q, s * 1.05, 0, COAL, [hex(0x2a2a2c), LIME, hex(0xe9c53a), RED], hex(0x3a3e44)); g.bar([u - .45, 0, s * 4.4], [u - .45, .95, s * 4.4], .06, RAW.metal, STEEL, 8); g.bar([u + .45, 0, s * 4.4], [u + .45, .95, s * 4.4], .06, RAW.metal, STEEL, 8); } }
  // the charger for electric cars, where the map has it
  { const q: P2 = [-984.3, -452.2], e = frame(B, ...q, a, heightAt(...q)); if (!onRoad(...q, .5)) { e.box(0, 0, 0, .8, 1.95, .6, RAW.paint, WHITE); for (const s of [0, Math.PI]) { const f = e.face(0, s ? -.3 : .3, s); f.box(0, 1.2, .01, .5, .4, .03, RAW.hall, [.1, .2, .16], true); f.box(0, 0, .01, .8, .5, .02, RAW.paint, LIME, true); hang('маланка', f.at(0, .72, .02), f.yaw, .66, .2, words('MALANKA', '#3f9a45'), .01, 160); } addTrunk(...q, .5); } }
}
/** The captain by the shop: riveted out of iron plates, at the wheel, with a spyglass. */
function captain(B: Builder, q: P2, a: number) {
  const f = frame(B, q[0], q[1], a, heightAt(...q)), I = hex(0x767b81), D = hex(0x565b61), M = RAW.metal; addTrunk(q[0], q[1], 1.15);
  f.lathe(0, -.2, .15, [[1.45, 0], [1.35, .42], [1.1, .5], [.001, .5]], 7, M, D); for (const s of [-1, 1]) { f.box(s * .34, .3, .12, .42, .3, .75, M, D); f.lathe(s * .32, .55, 0, [[.26, 0], [.3, .35], [.34, .6]], 9, M, I); }
  f.lathe(0, 1.0, 0, [[.78, 0], [.74, .25], [.66, .6], [.74, 1], [.7, 1.25], [.42, 1.42], [.25, 1.45]], 12, M, I); f.lathe(0, 1.02, 0, [[.82, 0], [.82, .1]], 12, M, D); for (let i = 0; i < 4; i++) f.lathe(.12, 1.25 + i * .25, .7, [[.045, 0], [.045, .05], [.001, .06]], 6, RAW.chrome, STEEL);
  f.lathe(0, 2.4, .06, [[.18, 0], [.33, .15], [.34, .42], [.26, .62], [.001, .68]], 12, M, I); for (let i = -4; i <= 4; i++) f.bar([i * .075, 2.72 - Math.abs(i) * .01, .33 - Math.abs(i) * .025], [i * .09, 2.32 + Math.abs(i) * .05, .36 - Math.abs(i) * .03], .045, M, D, 5); f.lathe(0, 2.68, .42, [[.001, 0], [.1, .05], [.11, .12], [.001, .2]], 9, M, I);
  f.lathe(0, 2.95, .04, [[.35, 0], [.36, .1], [.47, .2], [.44, .3], [.001, .36]], 12, M, D); f.box(0, 2.95, .38, .5, .04, .26, M, D, true);
  // the spyglass in the left hand, the other hand on the wheel
  f.bar([.6, 2.2, 0], [1.05, 1.95, .35], .17, M, I, 8); f.bar([1.05, 1.95, .35], [1.0, 2.62, .6], .14, M, I, 8); f.bar([.12, 2.78, .42], [1.25, 2.86, .85], .05, M, STEEL, 8); f.bar([.95, 2.84, .74], [1.4, 2.88, .92], .1, M, STEEL, 8); f.bar([-.6, 2.2, 0], [-.85, 1.75, .5], .17, M, I, 8); f.bar([-.85, 1.75, .5], [-.6, 1.72, .95], .13, M, I, 8);
  f.box(-.1, .28, 1.0, .62, .16, .5, M, D); f.box(-.1, .44, 1.0, .44, 1.0, .34, M, I); const W = (t: number, r: number): V3 => [-.1 + Math.cos(t) * r, 1.42 + Math.sin(t) * r, 1.24]; for (let i = 0; i < 20; i++) f.bar(W(i / 20 * 6.2832, .66), W((i + 1) / 20 * 6.2832, .66), .06, M, D, 6); for (let i = 0; i < 8; i++) f.bar(W(i / 8 * 6.2832 + .2, .08), W(i / 8 * 6.2832 + .2, .92), .032, M, I, 6); f.bar([-.1, 1.42, 1.1], [-.1, 1.42, 1.34], .12, M, STEEL, 10);
  for (let i = 0; i < 9; i++) { const t = i / 8 * Math.PI, e = (i + 1) / 8 * Math.PI; if (i < 8) f.bar([Math.cos(t) * .42, 2.2 - Math.sin(t) * .5, .55 + Math.sin(t) * .22], [Math.cos(e) * .42, 2.2 - Math.sin(e) * .5, .55 + Math.sin(e) * .22], .035, RAW.chrome, D, 5); }
}

// ---------------------------------------------------------------- Slavneft

/** The name as on its boards: a red first letter, a blue one in the middle, the rest black. */
const name: Draw = (c, w, h) => { const t = ['С', 'ЛАВ', 'Н', 'ЕФТЬ'], k = ['#cf3a31', '#1c1c1e', '#2d57a8', '#1c1c1e']; c.font = '800 100px "Onest Variable", sans-serif'; const m = t.map(q => c.measureText(q).width), all = m.reduce((q, e) => q + e, 0), s = Math.min(w / all * .98, h / 72); c.textBaseline = 'middle'; c.font = `800 ${100 * s}px "Onest Variable", sans-serif`; let x = (w - all * s) / 2; t.forEach((q, i) => { c.fillStyle = k[i]; c.fillText(q, x, h * .54); x += m[i] * s; }); };
const PANEL = hex(0x858b8e), EDGE = hex(0xe3bd2e);
export function slavneft(B: Builder, b: Bld, p: P2[], _f: Fr, _hl: number, _hw: number, o: Hole[]) {
  const y = Math.max(...p.map(q => heightAt(...q))) + .3, H = 4.1, low = b.y - .8 - y; p.forEach((_, i) => { const { g, len } = sideOf(B, p, i, y), e = len / 2, w: Win[] = i === 3 ? [[-4.2, .95, 2.4, 1.75], [3.3, .95, 2.8, 1.75]] : i === 1 ? [[-3, 1.2, 1.2, 1.4], [3, 1.2, 1.2, 1.4]] : [[0, 1.2, 1.6, 1.4]];
    wall(B, g, o, 0, [-e, e, low, 3.15], L.plaster, PANEL, w, .14, hex(0x70767a)); for (let h = .15; h < 3.1; h += .6) g.box(0, h, .004, len, .025, .02, RAW.plain, [.3, .32, .33]); for (let u = -e + 1.2; u < e; u += 1.2) if (!w.some(q => Math.abs(q[0] - u) < q[2] / 2)) g.box(u, low, .004, .025, 3.15 - low, .02, RAW.plain, [.3, .32, .33]);
    g.box(0, 3.15, .02, len + .3, H - 3.15, .26, RAW.paint, WHITE, true); g.box(0, 3.15, .16, len + .3, .16, .03, RAW.paint, RED, true); });
  cap(B, p, y + H - .06, L.bitumen, [.6, .61, .62]);
  const g = sideOf(B, p, 3, y).g, D = -.9; doors(B, g, D, .06, 2.1, 2.85, 2, hex(0x70767a)); { const s = g.P(D, 0), out = dirOf(g, 0, 1), fall = y - heightAt(...g.P(D, 2)); g.box(D, low, 1, 3, -low, 2, L.panel, KERB); g.box(D, -.13, 1.95, 3.04, .14, .14, RAW.paint, EDGE, true); for (const e of [-1, 1]) g.box(D + e * 1.46, -.13, 1, .14, .14, 2, RAW.paint, EDGE, true); if (fall > .2) { g.box(D, low, 2.3, 3, -low - .16, .7, L.panel, KERB); g.box(D, -.29, 2.62, 3.04, .14, .1, RAW.paint, EDGE, true); } g.box(D, .005, .95, 2.4, .02, 1.6, RAW.rubber, [.08, .08, .09], true); steps.push({ x: s[0], z: s[1], ux: out[0], uz: out[2], w: 1.5, y, l: 2, f: 0 }); }
  hang('каса', g.at(3.3, 2.2, .02), g.yaw, .8, .2, words('КАССА', '#c8302e'), .01, 110); g.box(5, 3.0, .5, 1.9, .5, .24, RAW.paint, hex(0x2f7fc4), true); hang('магазін азс', g.at(5, 3.06, .63), g.yaw, 1.75, .38, words('МАГАЗИН', '#ffffff', '#2f7fc4'), .02, 120); hang('слаўнафта крама', g.at(-3.6, 3.42, .16), g.yaw, 3.8, .52, name, .02, 100);
  g.box(3.6, .0, .5, 1.5, .9, .5, RAW.paint, PALE); for (let i = 0; i < 6; i++) g.box(3 + i * .24, .5, .77, .17, .28, .05, RAW.paint, hex(i % 2 ? 0x6cc04a : 0xe0b63a), true); addTrunk(...g.P(3.6, .5), .7); bin(g, 1.1, .45, PALE, EDGE); cover('pave', rect(g, 0, 1.5, 6.6, 1.7));
}
export function slavneftRoof(B: Builder, _b: Bld, p: P2[]) {
  // the long sheet, then the short one that joins it to the shop
  const q: P2[] = [p[2], p[3], p[4], p[5]], c: P2 = [(q[0][0] + q[2][0]) / 2, (q[0][1] + q[2][1]) / 2], a = Math.atan2(-.51, -.861), g = frame(B, ...c, a, heightAt(...c)), hu = 5.75, hv = 7.25, h = 4.7, T = .95; cover('tar', rect(g, 0, -.4, 10, 8.6)); roof(g, hu, hv, h, T, WHITE);
  for (const [f, e] of [[g.face(0, hv, 0), hu], [g.face(hu, 0, -Math.PI / 2), hv], [g.face(-hu, 0, Math.PI / 2), hv], [g.face(0, -hv, Math.PI), hu]] as [Fr, number][]) { f.box(0, h, .1, e * 2 + .3, .24, .06, RAW.paint, RED, true); if (f.a !== g.face(0, -hv, Math.PI).a) hang('слаўнафта', f.at(0, h + .3, .02), f.yaw, 4.6, .56, name, .04, 100); }
  g.box(0, h + .1, -hv - 2.1, 4.2, .3, 4.4, RAW.sheet, WHITE, true);
  for (const [k, v] of [-2.2, 2.8].entries()) { island(g, 0, v, 9, 1.2, false, KERB); for (const s of [-1, 1]) { const u = s * 3.4; g.lathe(u, -.3, v, [[.22, 0], [.22, h + .3]], 14, RAW.paint, WHITE); g.lathe(u, .15, v, [[.24, 0], [.24, .9]], 14, RAW.paint, RED); addTrunk(...g.P(u, v), .3); pump(g, s * 1.3, v, hex(0xe4e6e8), [hex(0x2a2a2c), hex(0x2d57a8), RED], hex(0x2d57a8)); hang('слупок' + (k * 2 + (s > 0 ? 2 : 1)), g.at(u, 2, v + .23), g.yaw, .22, .34, words(String(k * 2 + (s > 0 ? 2 : 1)), '#2d57a8'), .005, 90); g.box(s * 4.75, .1, v, .1, .75, 1, RAW.paint, EDGE, true); } }
  // the tall board on the lawn by the street
  { const s: P2 = [-90.6, 664.5], t = frame(B, ...s, a, heightAt(...s)); if (!onRoad(...s, 1)) { for (const u of [-.7, .7]) t.box(u, -.4, 0, .16, 6.8, .16, RAW.metal, STEEL); t.box(0, 2, 0, 1.7, 4.4, .3, RAW.paint, WHITE, true); for (const e of [0, Math.PI]) { const f = t.face(0, e ? -.15 : .15, e); f.box(0, 5.35, .01, 1.7, .12, .03, RAW.paint, RED, true); hang('слаўнафта стэла', f.at(0, 5.62, .02), f.yaw, 1.5, .4, name, .02, 110); ['95', '92', 'ДТ'].forEach((n, i) => { f.box(0, 4.3 - i * .95, .01, 1.5, .8, .02, RAW.hall, [.09, .1, .13], true); hang('стэла' + n, f.at(-.4, 4.45 - i * .95, .03), f.yaw, .5, .5, words(n, '#ffffff'), .01, 90); }); } addTrunk(...s, .9); } }
}
/** The hut with a blue roof at the back of the station. */
export function hut(B: Builder, b: Bld, p: P2[], _f: Fr, _hl: number, _hw: number, o: Hole[]) { const y = b.y1 + .15; p.forEach((_, i) => { const { g, len } = sideOf(B, p, i, y); wall(B, g, o, 0, [-len / 2, len / 2, b.y - .6 - y, 3], L.plaster, hex(0xd9d6cc), len > 7 ? [[-2, 1.1, 1.2, 1.2], [2, 1.1, 1.2, 1.2]] : [], .12); if (i === 3) doors(B, g, 0, .05, 1, 2.1, 1); }); hipped(B, p, y + 3, .4, RAW.sheet, hex(0x3d55a6), .4); }
