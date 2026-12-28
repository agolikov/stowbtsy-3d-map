import { Builder, FRESH, L as RAW, V3, hex } from './core';
import { Bld, addTrunk, addWall, heightAt, onRoad } from './world';
import { cap } from './buildings';
import { Fr, Hole, P2, WHITE, Win, beam, bench, dirOf, facet, frame, pane2, pierced, run, sheet, sideOf, stairs, thuja, wall } from './shapes';
import { cover } from './ground';
import { lampHeads } from './sky';
import { hang, words } from './letters';

/** The House of Culture on Leninskaya: a wide gable over two porticoes of flat fluted pilasters, and between them a deep arch with a half-round window. */
const L = { ...RAW, plaster: RAW.plaster + FRESH, sheet: RAW.sheet + FRESH };
const LILAC = hex(0xd2cacb), PINK = hex(0xdccbca), GREY = hex(0x919298), CREAM = hex(0xf3eac6), TRIM = hex(0xe8e4d8), RED = hex(0x5c2327), ROOF = hex(0x5e2e2d), STEP = hex(0x4e2a2a), IRON = hex(0x23262a), MAROON = hex(0x54262a), WOOD = hex(0x5b3a33);
/** The middle of the gable, half its width, its slope, the eave and the wall plane of the recess. */
const C = -2.55, G = 9.8, K = .53, EAVE = 9.05, BACK = -1.75, R = 2.9;

export function culture(B: Builder, b: Bld, p: P2[], _f: Fr, _hl: number, _hw: number, o: Hole[]) {
  const lb = b.y - .7 - b.y1, side = (i: number) => sideOf(B, p, i, b.y1), g = side(3).g;
  front(B, g, o, lb);
  // the ends of the front block, three windows on each floor; then the neck and the hall, wide and lower
  for (const i of [2, 4]) { const { g: e, len } = side(i), w: Win[] = [-3.4, 0, 3.4].flatMap(u => [[u, 1.1, 1.15, 1.95], [u, 5, 1.15, 1.95]] as Win[]); wall(B, e, o, 0, [-len / 2, len / 2, lb, EAVE], L.plaster, i === 2 ? LILAC : GREY, w); trim(e, len / 2 + .3); foot(e, len, lb); }
  for (const i of [1, 5]) { const { g: e, len } = side(i); wall(B, e, null, 0, [-len / 2, len / 2, lb, EAVE], L.plaster, LILAC); trim(e, len / 2 + .3); }
  for (const i of [0, 6]) { const { g: e, len } = side(i); wall(B, e, o, 0, [-len / 2, len / 2, lb, 8.2], L.plaster, LILAC, [[0, 1.2, 1.1, 1.9], [0, 5, 1.1, 1.9]]); }
  for (const i of [7, 8, 9, 10, 11]) { const { g: e, len } = side(i), n = len > 30 ? 8 : len > 12 ? 3 : 1, w: Win[] = Array.from({ length: n }, (_, k) => [(k - (n - 1) / 2) * 4.3, 2.3, 1.5, 3.4] as Win); wall(B, e, o, 0, [-len / 2, len / 2, lb, 7.4], L.plaster, LILAC, w); foot(e, len, lb); e.box(0, 6.95, .1, len + .5, .25, .3, L.plaster, TRIM, true); e.box(0, 7.2, .18, len + .7, .25, .46, L.plaster, TRIM, true); if (n === 8) for (const u of [-15, 0, 15]) e.bar([u, 7.1, .16], [u, lb, .16], .06, RAW.paint, WHITE, 8); }
  cap(B, [p[0], p[1], p[6], p[7]], b.y1 + 8.2, RAW.bitumen, [.5, .47, .47]); g.roof(0, -24.7, 19.1, 7.2, 7.4, .36, .4, L.sheet, ROOF, L.plaster, LILAC, 1); mainRoof(B, g);
  square(B, g);
}
const foot = (g: Fr, len: number, lb: number) => g.box(0, lb, .03, len + .06, -lb + .35, .1, L.plaster, hex(0x8f9196));
/** The stepped cornice under the eaves of the front block. */
const trim = (g: Fr, w: number, u = 0, v = 0) => { for (const [h, t, d] of [[7.75, .12, .1], [8.3, .22, .16], [8.52, .26, .3], [8.78, .24, .46]]) g.box(u, h, v + d / 2 - .02, w * 2 + d, t, d + .04, L.plaster, TRIM, true); };

/** The hipped roof of the front block, open where the arch cuts into it. */
function mainRoof(B: Builder, g: Fr) {
  const e = .5, M = -5.72, W = -M + e, U = 15.1 + e, lo = EAVE - K * e + .12, hi = EAVE - K * M + .12, k = Math.hypot(W, hi - lo), put = (n: [number, number], ...q: [number, number, number][]) => facet(B, q.map(([u, h, v]) => g.at(u, h, v)), dirOf(g, n[0], n[1], 1.4), L.sheet, ROOF, q.map(([u, h, v]) => [n[1] ? u + 40 : v + 40, h > lo + .1 ? 4 + k : 4] as P2)), R0 = U - W;
  put([0, 1], [-U, lo, e], [C - R - .3, lo, e], [C - R - .3, hi, M], [-R0, hi, M]); put([0, 1], [C + R + .3, lo, e], [U, lo, e], [R0, hi, M], [C + R + .3, hi, M]); put([0, -1], [-U, lo, M - W], [U, lo, M - W], [R0, hi, M], [-R0, hi, M]); for (const s of [-1, 1]) put([s, 0], [s * U, lo, e], [s * U, lo, M - W], [s * R0, hi, M]);
  for (const s of [-1, 1]) { g.box(s * U, lo - .15, M, .06, .17, W * 2, RAW.paint, RED, true); g.box(s < 0 ? -13.9 : 11.4, lo - .15, e, s < 0 ? 3.4 : 8.4, .17, .06, RAW.paint, RED, true); } g.box(0, lo - .15, M - W, U * 2, .17, .06, RAW.paint, RED, true);
}

/** One flat fluted pilaster with its base and its leafy capital. */
function pilaster(B: Builder, g: Fr, u: number, v: number, c: V3) {
  g.box(u, 0, v, .96, .35, .5, L.plaster, c); g.box(u, .35, v - .04, .84, 6.75, .34, L.plaster, c); for (let i = 0; i < 4; i++) { const x = u + (i - 1.5) * .19; facet(B, [g.at(x - .035, .6, v + .134), g.at(x + .035, .6, v + .134), g.at(x + .035, 6.8, v + .134), g.at(x - .035, 6.8, v + .134)], dirOf(g, 0, 1), RAW.plain, [c[0] * .74, c[1] * .74, c[2] * .75]); }
  g.box(u, 7.02, v, .9, .07, .46, L.plaster, TRIM, true); g.box(u, 7.09, v - .02, .76, .55, .36, L.plaster, TRIM); for (const [n, h, z] of [[5, 7.1, .17], [4, 7.28, .21]]) for (let i = 0; i < n; i++) { const x = u + (i - (n - 1) / 2) * .17; g.box(x, h, v + z, .12, .2, .06, L.plaster, WHITE, true); g.box(x, h + .16, v + z + .04, .1, .07, .08, L.plaster, WHITE, true); }
  for (const s of [-1, 1]) g.bar([u + s * .4, 7.52, v - .1], [u + s * .4, 7.52, v + .27], .095, L.plaster, WHITE, 10); g.box(u, 7.62, v, 1.02, .1, .56, L.plaster, WHITE, true);
}

function front(B: Builder, g: Fr, o: Hole[], lb: number) {
  const ret = (u: number, v0: number, v1: number, h0: number, h1: number, s: number, c: V3) => facet(B, [g.at(u, h0, v0), g.at(u, h0, v1), g.at(u, h1, v1), g.at(u, h1, v0)], dirOf(g, s, 0), L.plaster, c, [[0, h0 + 4], [v1 - v0, h0 + 4], [v1 - v0, h1 + 4], [0, h1 + 4]]), P = .2;
  // the plain wings on both sides, the left one still grey from repairs
  wall(B, g, null, 0, [-15.09, C - 9.2, lb, 7.4], L.plaster, GREY); wall(B, g, null, 0, [-15.09, C - 9.2, 7.4, EAVE], L.plaster, LILAC); wall(B, g, o, 0, [C + 9.2, 15.09, lb, EAVE], L.plaster, LILAC, [[10.35, 1.15, .85, 1.95], [12.25, 1.15, .85, 1.95], [10.35, 5.05, .85, 1.95], [12.25, 5.05, .85, 1.95]]);
  trim(g, 1.7, -13.45); trim(g, 4.3, 10.9); g.box(-13.4, lb, .03, 3.5, -lb + .35, .1, L.plaster, hex(0x8f9196)); g.box(10.9, lb, .03, 8.5, -lb + .35, .1, L.plaster, hex(0x8f9196));
  // the porticoes
  for (const s of [-1, 1]) {
    const m = C + s * 6.05; wall(B, g, o, P, [m - 3.15, m + 3.15, lb, 7.75], L.plaster, PINK, [[m, 1, 1.4, 2.15], [m, 5, 1.4, 2.1]]); for (const h of [.88, 4.88]) g.box(m, h, P + .06, 1.6, .1, .2, L.plaster, TRIM, true);
    for (const d of [3.4, 4.55, 7.45, 8.6]) pilaster(B, g, C + s * d, P + .28, s < 0 ? hex(0xa2a3a4) : hex(0xdcdad6)); ret(m - 3.15, s < 0 ? 0 : BACK, P, lb, 7.75, -1, s < 0 ? GREY : LILAC); ret(m + 3.15, s < 0 ? BACK : 0, P, lb, 7.75, 1, LILAC);
    for (const [h, t, d] of [[7.72, .3, .72], [8.02, .06, .8], [8.08, .42, .7], [8.5, .14, .86], [8.64, .16, 1.02], [8.8, .14, 1.18]]) g.box(m, h, (d + BACK) / 2, 6.35 + (d - .7) * 2, t, d - BACK, L.plaster, h === 8.08 ? hex(0xefe8d0) : TRIM, true);
    const a = g.P(m - 3.2, P + .5), c = g.P(m + 3.2, P + .5); addWall(a[0], a[1], c[0], c[1], g.y + 9); for (const e of [m - 3.2, m + 3.2]) { const q = g.P(e, P + .5), w = g.P(e, 0); addWall(q[0], q[1], w[0], w[1], g.y + 9); }
    g.lathe(m + s * 1.7, 7.85, .86, [[.05, 0], [.09, .08], [.05, .16]], 8, RAW.metal, IRON);
  }
  // the gable: a broad cream field cut by the arch, mouldings along its slopes, a dark red edge
  const V = .55, y0 = 8.9, top = EAVE + G * K, arc = Array.from({ length: 25 }, (_, i): P2 => { const t = Math.PI * (1 - i / 24); return [C + Math.cos(t) * R, y0 + Math.sin(t) * R]; });
  pierced(B, g, V, [[C - G, y0], ...arc, [C + G, y0], [C, top]], [], 0, L.plaster, CREAM, CREAM, 3); for (let i = 0; i < 24; i++) { const a = arc[i], c = arc[i + 1]; facet(B, [g.at(a[0], a[1], V), g.at(c[0], c[1], V), g.at(c[0], c[1], BACK), g.at(a[0], a[1], BACK)], dirOf(g, C - (a[0] + c[0]) / 2, 0, y0 - (a[1] + c[1]) / 2), L.plaster, CREAM, [[i * .4, 4], [i * .4 + .4, 4], [i * .4 + .4, 6.3], [i * .4, 6.3]]); }
  for (const s of [-1, 1]) { const at = (d: number, e: number): P2 => [C + s * d, top - d * K - e]; beam(B, g, at(G + .25, .22), at(0, .22), .4, V - .05, V + .42, L.plaster, CREAM); beam(B, g, at(G - .3, .62), at(0, .62), .22, V - .05, V + .24, L.plaster, CREAM); beam(B, g, at(G - .9, .95), at(0, .95), .08, V - .02, V + .1, L.plaster, TRIM);
    beam(B, g, at(G + .5, -.06), at(0, -.06), .18, V + .4, V + .58, RAW.paint, RED); run(B, g, at(G + .5, -.12), at(0, -.12), -11.7, V + .56, [s * K, 1], L.sheet, ROOF); run(B, g, at(G + .5, .02), at(0, .02), -11.7, V + .5, [-s * K, -1], RAW.paint, RED); g.box(C + s * (G - .1), y0 - .02, V - .1, .9, .16, 1.2, L.plaster, TRIM, true); }
  sheet(B, g, -11.5, [[C - G, EAVE], [C + G, EAVE], [C, top]], 'up', L.plaster, LILAC, true);
  // inside the arch: the wall set back, three windows above, two and the door below, the half-round window over them
  const D: P2[] = [[C - .75, 0], [C + .75, 0], [C + .75, 3.05], [C - .75, 3.05]], w: Win[] = [[C - 1.95, .95, 1.15, 2.05], [C + 1.95, .95, 1.15, 2.05], [C - 1.95, 4.85, 1.15, 1.95], [C, 4.85, 1.45, 1.95], [C + 1.95, 4.85, 1.15, 1.95]], box = (q: Win): P2[] => [[q[0] - q[2] / 2, q[1]], [q[0] + q[2] / 2, q[1]], [q[0] + q[2] / 2, q[1] + q[3]], [q[0] - q[2] / 2, q[1] + q[3]]];
  pierced(B, g, BACK, [[C - R, lb], [C + R, lb], [C + R, 8.45], [C - R, 8.45]], [D, ...w.map(box)], .18, L.plaster, LILAC, WHITE); for (const q of w) { g.hole(o, 'window', q[0], q[1], BACK - .15, Math.PI / 2, q[2], q[3], WHITE); g.box(q[0], q[1] - .1, BACK + .06, q[2] + .2, .1, .18, L.plaster, TRIM, true); }
  const half = (r: number, h: number): P2[] => Array.from({ length: 21 }, (_, i): P2 => [C + Math.cos(i / 20 * Math.PI) * r, h + Math.sin(i / 20 * Math.PI) * r]), r = 2.45, h0 = 8.72;
  pierced(B, g, BACK, [[C - R, 8.45], [C + R, 8.45], ...half(R, y0)], [half(r, h0)], .15, L.plaster, CREAM, WHITE, 3); pane2(B, g, BACK - .13, half(r, h0), RAW.hall, [.14, .18, .23]); for (const u of [-1.63, -.82, 0, .82, 1.63]) g.box(C + u, h0, BACK - .1, .07, Math.sqrt(r * r - u * u), .08, RAW.paint, WHITE); g.box(C, h0 + 1.3, BACK - .1, Math.sqrt(r * r - 1.69) * 2, .07, .08, RAW.paint, WHITE, true); g.box(C, h0 - .04, BACK - .06, r * 2, .1, .16, RAW.paint, WHITE, true); const q = half(r - .04, h0); for (let i = 0; i < 20; i++) g.bar([q[i][0], q[i][1], BACK - .1], [q[i + 1][0], q[i + 1][1], BACK - .1], .05, RAW.paint, WHITE, 4); g.box(C, 8.36, BACK + .1, R * 2, .12, .24, L.plaster, TRIM, true);
  // the door: glass over it, one leaf white, the other dark; a golden board, two lanterns
  g.box(C, 2.35, BACK - .16, 1.5, .7, .05, RAW.hall, [.15, .17, .18]); g.box(C - .37, 0, BACK - .13, .7, 2.3, .06, RAW.paint, WHITE); g.box(C - .37, 1.15, BACK - .1, .44, .9, .04, RAW.hall, [.2, .24, .27]); g.box(C + .37, 0, BACK - .16, .72, 2.3, .05, RAW.hall, [.05, .05, .055]); for (const u of [-.75, 0, .75]) g.box(C + u, 0, BACK - .1, .07, 3.05, .1, RAW.paint, WHITE); for (const h of [2.3, 3]) g.box(C, h, BACK - .1, 1.5, .07, .1, RAW.paint, WHITE, true); g.box(C - .08, 1.05, BACK - .05, .04, .3, .05, RAW.chrome, [.7, .7, .7]);
  hang('дом культуры', g.at(C, 3.5, BACK + .05), g.yaw, 1.5, .62, words('РАЁННЫ\nДОМ КУЛЬТУРЫ', '#4a3413', '#d2a748'), .03); for (const s of [-1, 1]) { g.box(C + s * 1.25, 3.3, BACK + .12, .05, .05, .24, RAW.metal, IRON); g.lathe(C + s * 1.25, 3.02, BACK + .24, [[.05, 0], [.1, .2], [.12, .24], [.001, .36]], 6, RAW.night, [1, .9, .68]); }
  // the dark red landing, downpipes, and a rail on the roof
  g.box(C, lb, (BACK + .9) / 2, 5.8, -lb, .9 - BACK, RAW.panel, STEP); g.box(C, lb, .75, 18.9, -lb - .02, 1.5, RAW.panel, STEP); stairs(g, C, 0, 18.9, 1.5, RAW.panel, STEP);
  for (const u of [-12.75, 8.55]) { g.bar([u, 8.7, .42], [u, 8.2, .12], .06, RAW.paint, WHITE, 8); g.bar([u, 8.2, .12], [u, lb + 1.2, .12], .06, RAW.paint, WHITE, 8); } for (const h of [.35, .65]) g.bar([-14.6, EAVE + h, -.35], [-12.6, EAVE + h, -.35], .02, RAW.metal, [.35, .33, .33]); for (const u of [-14.6, -13.6, -12.6]) g.bar([u, EAVE, -.35], [u, EAVE + .65, -.35], .02, RAW.metal, [.35, .33, .33]);
}

/** Before the doors: grey paving with a red arrow in it, benches, lanterns, the flag; and beside the house the forged arches with the district's stone. */
function square(B: Builder, g: Fr) {
  const Q = (q: P2[]) => q.map(e => g.P(...e)), y = (u: number, v: number) => heightAt(...g.P(u, v)) - g.y;
  cover('pave', ...[[[-15.5, 0], [16, 0], [16, 3], [-15.5, 3]], [[-6.2, 3], [2.4, 3], [4.6, 14.5], [-13, 14.5]], [[-13, 3], [-10.5, 3], [-14, 9], [-16.5, 9]], [[-16.5, 9], [-13, 9], [-9, 14.5], [-16.5, 14.5]], [[2.4, 5.6], [20, 5.6], [20, 8], [3, 8]]].map(q => Q(q as P2[])));
  cover('red', Q([[C - 2.2, 2.6], [C + 1.5, 2.6], [C + 2.3, 11], [C - 3.6, 9.4]]), Q([[C - 3.6, 9.4], [C + 2.3, 11], [C + 1.6, 14.2], [C - 7.2, 10.8]]), Q([[C - 3.6, 9.4], [C - 7.2, 10.8], [C - 2.7, 6]]));
  // the flag, white-red-green as it flies on the state's buildings: a red field, a green one below, an ornament at the pole
  { const u = -9.9, v = 4.6, h = y(u, v); g.lathe(u, h - .2, v, [[.05, 0], [.045, 7.2], [.001, 7.3]], 8, RAW.metal, [.8, .8, .8]); g.box(u + .3, h + 6.15, v, .42, .7, .03, RAW.cloth, hex(0xb8292f)); g.box(u + .28, h + 5.75, v, .38, .4, .03, RAW.cloth, hex(0x2c7a3f)); g.box(u + .07, h + 5.75, v, .07, 1.1, .035, RAW.cloth, WHITE); addTrunk(...g.P(u, v), .1); }
  for (const [u, v, t] of [[5.6, 4.6, 0], [9.2, 4.6, 0], [6.6, 9, Math.PI], [11, 9, Math.PI], [5.9, 12.2, 2.1]] as const) { const q = g.P(u, v); bench(B, q[0], q[1], g.a + t, WOOD, hex(0x3b3d40)); const e = g.P(u + 1.45 * Math.cos(t), v + 1.45 * Math.sin(t)), h = heightAt(...e); B.box(e[0], h, e[1], .05, 1.05, .05, RAW.metal, IRON, -g.a - t); B.lathe(e[0], h + .42, e[1], [[.12, 0], [.2, .5], [.17, .5], [.1, .06]], 4, RAW.paint, MAROON); }
  const lamp = (u: number, v: number) => { const q = g.P(u, v), h = heightAt(...q); if (onRoad(...q, .4)) return; B.lathe(q[0], h - .2, q[1], [[.16, 0], [.16, .45], [.09, .55], [.06, .7], [.045, 2.9], [.08, 2.95], [.001, 3]], 10, RAW.metal, IRON); for (const s of [-1, 1]) { const e = g.P(u + s * .42, v); B.bar([q[0], h + 2.45, q[1]], [e[0], h + 2.7, e[1]], .022, RAW.metal, IRON); B.lathe(e[0], h + 2.7, e[1], [[.05, 0], [.12, .3], [.14, .33], [.001, .5]], 6, RAW.night, [1, .92, .74]); } lampHeads.push(q[0], h + 2.9, q[1]); addTrunk(...q, .14); }; lamp(12.6, 4.4); lamp(3.6, 9.2); lamp(-14.8, 4.8); lamp(18.5, 9.6);
  for (const [u, v, h] of [[14.4, 4.2, 3.4], [15.4, 3.7, 3.7], [16.3, 4.4, 3.2]]) { const q = g.P(u, v); thuja(B, q[0], q[1], h); }
  // three forged arches, and in the big one the stone with the day the district was founded
  const iron = (u: number, v: number, r: number, H: number, n: number) => { const h = y(u, v) - .3, q: P2[] = []; q.push([u - r, h]); for (let i = 0; i <= n; i++) { const t = Math.PI * (1 - i / n); q.push([u + Math.cos(t) * r, h + H + Math.sin(t) * r]); } q.push([u + r, h]); for (const [k, w] of [[1, .035], [.86, .022]]) for (let i = 1; i < q.length; i++) g.bar([u + (q[i - 1][0] - u) * k, h + (q[i - 1][1] - h) * (k === 1 ? 1 : .97), v], [u + (q[i][0] - u) * k, h + (q[i][1] - h) * (k === 1 ? 1 : .97), v], w, RAW.metal, IRON, 6);
    for (let i = 0; i < 9; i++) { const t = Math.PI * (i + .5) / 9, x = u + Math.cos(t) * r * .93, e = h + H * .985 + Math.sin(t) * r * .93; for (let j = 0; j < 6; j++) { const a = j / 6 * 6.283, c = (j + 1) / 6 * 6.283, d = r * .06; g.bar([x + Math.cos(a) * d, e + Math.sin(a) * d, v], [x + Math.cos(c) * d, e + Math.sin(c) * d, v], .012, RAW.metal, IRON, 4); } } for (const s of [-1, 1]) addTrunk(...g.P(u + s * r, v), .12); };
  iron(22.6, 6, 1.75, 2.1, 18); iron(19.6, 6.3, .95, 1.4, 12); iron(25.6, 6.3, .95, 1.4, 12);
  { const h = y(22.6, 5.4), s = frame(B, ...g.P(22.6, 5.4), g.a, g.y + h), top: P2[] = [[-.95, -.3], [.95, -.3], [1, .5], [.8, 1.15], [.2, 1.4], [-.5, 1.32], [-.9, .85]], c = hex(0x9c8f8a); sheet(B, s, .3, top, 'up', RAW.panel, c); sheet(B, s, -.3, top, 'up', RAW.panel, c, true); top.forEach((a, i) => { const e = top[(i + 1) % top.length]; facet(B, [s.at(a[0], a[1], -.3), s.at(e[0], e[1], -.3), s.at(e[0], e[1], .3), s.at(a[0], a[1], .3)], dirOf(s, e[1] - a[1], 0, a[0] - e[0]), RAW.panel, c); }); hang('дзень раёна', s.at(0, .28, .32), s.yaw, 1.45, .8, words('13 СТУДЗЕНЯ 1940 ГОДА\nДЗЕНЬ ЗАСНАВАННЯ\nСТАЎБЦОЎСКАГА РАЁНА', '#e9d9a8'), .02, 200); addTrunk(...s.P(0, 0), .9); }
  // the dandelion: a ball of rods on a stalk
dandelion(B, -916.58, 803.29);
}
export function dandelion(B: Builder, x: number, z: number, R = 1.25, H = 4.7) { const h = heightAt(x, z), M: V3 = [x, h + H, z], c: V3 = [.82, .84, .86], k = R / 1.25; if (onRoad(x, z, .5)) return; B.lathe(x, h - .1, z, [[.9, 0], [.9, .25], [.001, .26]], 16, RAW.panel, hex(0x9c8f8a)); B.bar([x, h, z], M, .05 * k, RAW.metal, c, 8); B.lathe(x, M[1] - .16 * k, z, [[.001, 0], [.16 * k, .16 * k], [.001, .32 * k]], 10, RAW.metal, c); const n = 90; for (let i = 0; i < n; i++) { const e = 1 - 2 * (i + .5) / n, t = i * 2.39996, q = Math.sqrt(1 - e * e), d: V3 = [M[0] + Math.cos(t) * q * R, M[1] + e * R, M[2] + Math.sin(t) * q * R]; B.bar(M, d, .009 * k, RAW.metal, c, 3); B.lathe(d[0], d[1] - .035, d[2], [[.001, 0], [.045, .035], [.001, .07]], 5, RAW.night, [1, .97, .9]); } addTrunk(x, z, .9); }
