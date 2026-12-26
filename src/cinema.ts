import { Builder, FRESH, L as RAW, V3, hex } from './core';
import { pave } from './ground';
import { Bld, addTrunk, addWall, heightAt, nearestWay, steps } from './world';
import { Along, Fr, P2, beam, box2, dirOf, facet, frame, run, sheet } from './shapes';
import { hang, words } from './letters';
import { lampHeads } from './sky';

/** The cinema "Belarus", drawn after photographs of 2022. Its sizes were measured on them: the width of the front is known from the map, and three pictures agree on the rest.
 *  One steep section runs through the whole house: a diamond of slats in front, a glazed piece, the dark hall; smaller diamonds lean out of its sides on struts. */
const L = { ...RAW, plaster: RAW.plaster + FRESH, sheet: RAW.sheet + FRESH };
const WOOD = hex(0xcd9a66), PALE = hex(0xdcb184), ROOF = hex(0x39414d), EDGE = hex(0x464d58), WALL = hex(0x5c626d), YELLOW = hex(0xe6b93a), PLINTH = hex(0xa9a7a1), GLASS: V3 = [.12, .155, .2], SEAT = hex(0xb98a55);
const K = .848, APEX = 12.6, CU = 7.55, CH = 6.2, CUT = 3.95, LOW = 3.2, HALF = 7.15, OUT = 2.34, B1 = -6, B2 = -14.5, B3 = -32.7;
const up: V3 = [0, 1, 0], mir = (p: P2[], s: number): P2[] => s > 0 ? p : p.map(q => [-q[0], q[1]]);
/** A pitched roof side with its thickness, from the ridge to the eave. */
function slope(B: Builder, g: Fr, r: P2, e: P2, v0: number, v1: number, l: number, c: V3, t = .16) {
  const s = Math.sign(e[0] - r[0]), dn = (p: P2): P2 => [p[0], p[1] - t]; run(B, g, e, r, v0, v1, [s * K, 1], l, c); run(B, g, dn(e), dn(r), v0, v1, [-s * K, -1], RAW.paint, EDGE);
  facet(B, [g.at(...e2(e, v0)), g.at(...e2(e, v1)), g.at(...e2(dn(e), v1)), g.at(...e2(dn(e), v0))], dirOf(g, s, 0), RAW.paint, EDGE); for (const v of [v0, v1]) facet(B, [g.at(...e2(r, v)), g.at(...e2(e, v)), g.at(...e2(dn(e), v)), g.at(...e2(dn(r), v))], dirOf(g, 0, v === v1 ? 1 : -1), RAW.paint, EDGE);
}
const e2 = (p: P2, v: number): [number, number, number] => [p[0], p[1], v];
const pipe = (g: Fr, ...p: V3[]) => { for (let i = 1; i < p.length; i++) g.bar(p[i - 1], p[i], .055, RAW.paint, EDGE, 8); };

export function cinema(B: Builder, b: Bld, p: [number, number][]) {
  // the front is the short side towards Leninskaya: from (−1067.6, 1032.2) to (−1060.5, 1019.8)
  const s = [...p].sort((a, c) => a[0] - c[0]).slice(0, 2), A = s[0][1] > s[1][1] ? s[1] : s[0], Z = s[0][1] > s[1][1] ? s[0] : s[1], m = frame(B, (A[0] + Z[0]) / 2, (A[1] + Z[1]) / 2, Math.atan2(Z[1] - A[1], Z[0] - A[0]), b.y1);
  front(B, m); body(B, m, b.y - .6 - b.y1); for (const k of [-1, 1]) wing(B, m, k); square(B, m);
}

function front(B: Builder, m: Fr) {
  const X = 3.71, XH = APEX - K * X, T = 6.3, bw = .56, top = (u: number) => APEX - K * Math.abs(u);
  for (const s of [-1, 1]) {
    const l: Along = s < 0 ? '/' : '\\', r: Along = s < 0 ? '\\' : '/';
    sheet(B, m, OUT, mir([[0, APEX], [X, XH], [0, T]], s), r); sheet(B, m, OUT, mir([[X, XH], [CU, CH], [CUT, LOW], [0, LOW], [0, T]], s), l);
    beam(B, m, [0, T], [s * (X - .3), XH - .3 * K], .12, OUT, OUT + .05, RAW.paint, PALE); beam(B, m, [s * (CU - .05), CH - .1], [s * CUT, LOW + .02], .14, OUT - .05, OUT + .05, RAW.paint, PALE); beam(B, m, [s * CUT, LOW + .05], [s * 3, LOW + .05], .12, OUT - .05, OUT + .05, RAW.paint, PALE);
    beam(B, m, [-s * .12, top(0) + .12 * K - .24], [s * (CU + .35), top(CU + .35) - .24], bw, OUT - .1, OUT + .26, RAW.paint, EDGE);
    // the underside, down to the wall, and the wall itself: upright slats, and a corner of slanting ones
    run(B, m, [s * CU, CH], [s * CUT, LOW], 0, OUT, [s * K, -1], RAW.slats, WOOD, true); run(B, m, [s * CUT, LOW], [0, LOW], 0, OUT, [0, -1], RAW.slats, WOOD, true); run(B, m, [s * CU, CH], [s * HALF, CH - .4 * K], B1, 0, [s * K, -1], RAW.slats, WOOD, true);
    sheet(B, m, 0, mir([[4.2, 0], [HALF, 2.5], [HALF, 5.88], [CUT, LOW], [1.83, LOW], [1.83, 0]], s), 'up'); sheet(B, m, 0, mir([[HALF, 0], [HALF, 2.5], [4.2, 0]], s), l === '/' ? '\\' : '/'); beam(B, m, [s * HALF, 2.5], [s * 4.2, .03], .1, 0, .04, RAW.paint, PALE);
    // the pipe that leads the roof's water down the corner
    pipe(m, [s * (CU + .2), CH - .1, .5], [s * (CU + .1), CH - .45, .4], [s * (HALF - .12), 5.1, .1], [s * (HALF - .12), .1, .1], [s * (HALF - .05), -.05, .3]);
  }
  beam(B, m, [0, T], [0, APEX - .6], .12, OUT, OUT + .06, RAW.paint, PALE); sheet(B, m, 0, box2(0, 2.75, 3.66, .45), 'up');
  // the doors: glass across, two leaves in the middle
  sheet(B, m, -.16, box2(0, 0, 3.66, 2.75), 'up', RAW.hall, GLASS); for (const u of [-1.79, -.92, 0, .92, 1.79]) m.box(u, 0, -.1, u ? .08 : .1, 2.75, .1, RAW.paint, EDGE); for (const h of [.02, 2.12, 2.68]) m.box(0, h, -.1, 3.62, .07, .1, RAW.paint, EDGE, true); for (const u of [-.16, .16]) m.bar([u, .8, -.02], [u, 1.6, -.02], .02, RAW.chrome, [.8, .8, .8]); for (const s of [-1, 1]) facet(B, [m.at(s * 1.83, 0, 0), m.at(s * 1.83, 2.75, 0), m.at(s * 1.83, 2.75, -.16), m.at(s * 1.83, 0, -.16)], dirOf(m, -s, 0), RAW.paint, EDGE);
  // the porch: the same diamond once more, standing on its point
  const PT = 6.1, PM = 3.18, PU = 3.56, v0 = 2.86, v1 = 3.3, w = .4;
  for (const s of [-1, 1]) { beam(B, m, [-s * .1, PT + .08], [s * (PU + .1), PM - .08], w, OUT, v1, RAW.paint, EDGE, L.sheet, ROOF); beam(B, m, [s * (PU + .1), PM + .08], [-s * .1, .2], w, v0, v1, RAW.paint, EDGE); sheet(B, m, 2.8, mir([[0, PT - .1], [PU - .1, PM], [0, PM]], s), s < 0 ? '\\' : '/'); }
  beam(B, m, [-PU + .15, PM], [PU - .15, PM], .34, OUT, v1 - .04, RAW.paint, EDGE); beam(B, m, [0, PM], [0, PT - .3], .1, 2.8, 2.86, RAW.paint, PALE); m.box(0, -.5, (v0 + v1) / 2, .9, .62, .6, RAW.paint, EDGE);
  // the letters run up the slope, along the slats
  const roll = Math.atan(K), kino = words('КИНО', '#17191d', '', '900 % "Onest Variable", sans-serif', 0); hang('кіно', m.at(-4.36, 7.5 - .34, OUT + .03), m.yaw, 2.05, .68, kino, .1, 140, roll); hang('кіно', m.at(2.95, 7.95 - .34, OUT + .03), m.yaw, 2.05, .68, kino, .1, 140, roll); hang('беларусь', m.at(-1.5, 9.93 - .32, OUT + .03), m.yaw, 3.35, .64, words('БЕЛАРУСЬ', '#17191d', '', '900 % "Onest Variable", sans-serif', 0), .1, 140, roll);
}

function body(B: Builder, m: Fr, under: number) {
  const EV = 7.95, eave = APEX + .1 - K * EV, ridge: P2 = [0, APEX + .1];
  for (const s of [-1, 1]) {
    // wood beside the wings, glass behind them, then the dark hall
    const g = m.face(s * HALF, 0, -s * Math.PI / 2), at = (v: number) => s * -v * 1; // u of the side face: right as seen from outside
    const strip = (a: number, c: number): [number, number] => { const x = at(a), y = at(c); return [Math.min(x, y), Math.max(x, y)]; };
    { const [a, c] = strip(0, B1), w0 = Math.min(at(-1.05), at(-2.35)), w1 = w0 + 1.3; for (const o of [[[a, 0], [w0, 0], [w0, 5.88], [a, 5.88]], [[w1, 0], [c, 0], [c, 5.88], [w1, 5.88]], [[w0, 0], [w1, 0], [w1, 1], [w0, 1]], [[w0, 2.9], [w1, 2.9], [w1, 5.88], [w0, 5.88]]] as P2[][]) sheet(B, g, 0, o, 'up'); sheet(B, g, -.14, box2((w0 + w1) / 2, 1, 1.3, 1.9), 'up', RAW.hall, GLASS); for (const u of [w0 + .04, w1 - .04]) g.box(u, 1, -.05, .09, 1.9, .14, RAW.paint, EDGE); for (const h of [1, 2.81]) g.box((w0 + w1) / 2, h, -.05, 1.3, .09, .14, RAW.paint, EDGE, true); }
    { const [a, c] = strip(B1, B2); sheet(B, g, 0, [[a, .3], [c, .3], [c, 5.9], [a, 5.9]], 'up', RAW.hall, GLASS); for (let i = 0; i <= 6; i++) g.box(a + (c - a) * i / 6, .1, .03, .09, 5.9, .12, RAW.paint, EDGE); for (const h of [.2, 2.1, 4, 5.7]) g.box((a + c) / 2, h, .03, c - a, .1, .1, RAW.paint, EDGE, true); }
    { const [a, c] = strip(B2, B3); sheet(B, g, .02, [[a, 0], [c, 0], [c, 6], [a, 6]], 'up', L.sheet, ROOF); }
    const [a, c] = strip(0, B3); facet(B, [g.at(a, under, .06), g.at(c, under, .06), g.at(c, .12, .06), g.at(a, .12, .06)], dirOf(g, 0, 1), RAW.panel, PLINTH, [[0, 3], [32, 3], [32, 4], [0, 4]]); facet(B, [g.at(a, .12, .06), g.at(c, .12, .06), g.at(c, .12, 0), g.at(a, .12, 0)], up, RAW.panel, PLINTH);
    // the roof in its three pieces
    slope(B, m, ridge, [s * EV, eave], B1, OUT + .2, L.sheet, ROOF); slope(B, m, ridge, [s * EV, eave], B3 - .3, B2, L.sheet, ROOF); run(B, m, [s * (EV - .2), eave + .1], [0, APEX - .05], B2, B1, [s * K, 1], RAW.hall, GLASS);
    for (let i = 0; i <= 6; i++) { const v = B1 + (B2 - B1) * i / 6; m.bar([0, APEX, v], [s * (EV - .2), eave + .14, v], .045, RAW.paint, EDGE, 4); } for (const t of [.02, .34, .67, 1]) m.bar([s * (EV - .2) * t, APEX + (eave + .14 - APEX) * t, B1], [s * (EV - .2) * t, APEX + (eave + .14 - APEX) * t, B2], .045, RAW.paint, EDGE, 4);
    beam(B, m, [0, APEX + .28], [s * EV, eave + .18], .3, B2 - .12, B2 + .06, RAW.paint, EDGE); for (let v = B3 + .5; v < OUT; v += 1.4) if (v > B1 || v < B2) m.box(s * (EV - .45), eave + .4, v, .05, .14, .5, RAW.metal, [.2, .22, .25]);
    pipe(m, [s * (EV - .1), eave - .15, B2 - .5], [s * (HALF + .1), 5.6, B2 - .5], [s * (HALF + .1), .1, B2 - .5]); pipe(m, [s * (EV - .1), eave - .15, B3 + .5], [s * (HALF + .1), 5.6, B3 + .5], [s * (HALF + .1), .1, B3 + .5]);
  }
  // the back of the hall, not seen in the photographs: plain dark metal with a door
  const g = m.face(0, B3, Math.PI); sheet(B, g, 0, [[-HALF, 0], [HALF, 0], [HALF, APEX - K * HALF], [0, APEX], [-HALF, APEX - K * HALF]], 'up', L.sheet, ROOF); for (const [q, v] of [[m, .02], [g, .06]] as [Fr, number][]) { facet(B, [q.at(-HALF, under, v), q.at(HALF, under, v), q.at(HALF, .1, v), q.at(-HALF, .1, v)], dirOf(q, 0, 1), RAW.panel, PLINTH, [[0, 3], [14, 3], [14, 4], [0, 4]]); facet(B, [q.at(-HALF, .1, v), q.at(HALF, .1, v), q.at(HALF, .1, 0), q.at(-HALF, .1, 0)], up, RAW.panel, PLINTH); } g.box(3.6, .05, .04, 1.6, 2.3, .08, RAW.paint, EDGE);
  m.bar([0, APEX + .14, B1], [0, APEX + .14, OUT + .2], .09, RAW.paint, EDGE); m.bar([0, APEX + .14, B3 - .3], [0, APEX + .14, B2], .09, RAW.paint, EDGE);
  for (const [u, v, r, h] of [[-.7, -3.6, .1, 1.1], [-.75, -4.6, .16, 1.5], [-.7, -5.3, .1, .8], [-.9, -16.4, .15, 1.3], [-.7, -18, .1, .7], [-.7, -28, .1, .7]]) m.lathe(u, APEX - .7, v, [[r, 0], [r, h + .5], [r * 1.5, h + .52], [r * 1.5, h + .7], [.001, h + .85]], 10, RAW.metal, [.28, .3, .33]);
}

/** The smaller diamond on each side, and the grey gables that carry it. */
function wing(B: Builder, m: Fr, s: number) {
  const A: P2 = [7.2, 9.36], C: P2 = [11.03, 6.12], D: P2 = [HALF, 2.83], I: P2 = [5.4, 7.83], v0 = -6.3, v1 = -.2, q = (p: P2): P2 => [s * p[0], p[1]];
  sheet(B, m, v1, [I, A, C, D].map(q), 'up'); sheet(B, m, v0, [I, A, C, D].map(q), 'up', RAW.slats, WOOD, true); run(B, m, q(C), q(D), v0, v1, [s * K, -1], RAW.slats, WOOD, true); beam(B, m, q([11, 6.05]), q(D), .1, v1 - .03, v1 + .04, RAW.paint, PALE);
  slope(B, m, q([A[0], A[1] + .12]), q([11.3, 6.02]), v0 - .15, v1 + .14, L.sheet, ROOF); slope(B, m, q([A[0], A[1] + .12]), q([5.3, 7.87]), v0 - .15, v1 + .14, L.sheet, ROOF); m.bar([s * A[0], A[1] + .15, v0 - .15], [s * A[0], A[1] + .15, v1 + .14], .07, RAW.paint, EDGE);
  for (let v = v0 + .4; v < v1; v += 1.2) m.box(s * 10.9, 6.5, v, .05, .14, .5, RAW.metal, [.2, .22, .25]); pipe(m, [s * 11.1, 5.95, -2.4], [s * 10.8, 5.75, -2.4], [s * (HALF + .12), 2.7, -2.75], [s * (HALF + .12), .1, -2.75]);
  // the gables: thin grey walls shaped like a house; the first two hold a strut
  const right = s > 0, P = right ? 12.0 : 12.47, O = right ? 13.7 : 14.61, N = right ? 9.1 : 9.4, base = (u: number, v: number) => heightAt(...m.P(s * u, v)) - m.y - .5;
  for (const [i, v] of [-.5, -5.5, -10.5].entries()) {
    const a = m.P(s * N, v), c = m.P(s * O, v), n = nearestWay(c[0], c[1], 12, w => w[0] <= 4); if (n && n.d < n.way[2] / 2 + .5) continue; const h0 = Math.min(base(N, v), base(O, v)), T = .42, o: P2[] = [[N, h0], [O, h0], [O, 2.9], [P, 4.5], [N, 2.1]]; const pts = o.map(q);
    for (const [e, k] of [[v + T / 2, false], [v - T / 2, true]] as [number, boolean][]) sheet(B, m, e, pts, 'up', L.plaster, WALL, k); for (const [x, y, nx, ny] of [[1, 2, 1, 0], [2, 3, .7, .7], [3, 4, -.7, .7], [4, 0, -1, 0]]) facet(B, [m.at(pts[x][0], pts[x][1], v - T / 2), m.at(pts[y][0], pts[y][1], v - T / 2), m.at(pts[y][0], pts[y][1], v + T / 2), m.at(pts[x][0], pts[x][1], v + T / 2)], dirOf(m, s * nx, 0, ny), ny ? RAW.paint : L.plaster, ny ? EDGE : WALL, [[0, 4], [3, 4], [3, 4.4], [0, 4.4]]);
    addWall(a[0], a[1], c[0], c[1], m.y + 3); if (i < 2) beam(B, m, q([P + .2, 4.5 - .2 * K]), q([right ? 10.35 : 10.72, right ? 5.62 : 5.93]), .36, v - .17, v + .17, RAW.paint, EDGE);
    if (!i) for (const [k, u] of [-1, 0, 1].entries()) hang('афіша' + (right ? 3 + k : k), m.at(s * (P - .15) + u * 1.0, 1.35, v + T / 2 + .03), m.yaw, .96, 1.36, poster(right ? 3 + k : k), 0, 130);
  }
  // wooden cubes to sit on
  for (const u of right ? [9.5] : [9.6, 14.2]) { const h = heightAt(...m.P(s * u, .9)) - m.y; m.box(s * u, h - .15, .85, 1.25, .75, .62, RAW.planks, SEAT); const e = m.P(s * u, .85); addTrunk(e[0], e[1], .45); }
}
/** Posters of films that do not exist: only colours and shapes. */
const poster = (i: number) => (c: CanvasRenderingContext2D, w: number, h: number) => {
  const P = [['#16181f', '#e9c34a'], ['#2f6fb0', '#f2e6c8'], ['#d9482f', '#ffd98a'], ['#163a63', '#f0b23a'], ['#f2c14a', '#7b2d59'], ['#7ab8a8', '#22333f']][i]; c.fillStyle = '#e3c23f'; c.fillRect(0, 0, w, h); const x = w * .05, y = h * .035, W = w - 2 * x, H = h - 2 * y; c.fillStyle = P[0]; c.fillRect(x, y, W, H); c.save(); c.beginPath(); c.rect(x, y, W, H); c.clip(); c.fillStyle = P[1];
  if (i % 3 === 0) { c.beginPath(); c.arc(w / 2, h * .4, w * .27, 0, 7); c.fill(); c.fillStyle = P[0]; c.beginPath(); c.arc(w * .6, h * .36, w * .22, 0, 7); c.fill(); } else if (i % 3 === 1) { for (let k = 0; k < 4; k++) { c.fillStyle = [P[1], '#d9694a', '#8fbf6a', '#f4d35e'][k]; c.fillRect(x + W * (.08 + .44 * (k % 2)), y + H * (.08 + .33 * (k >> 1)), W * .4, H * .29); } } else { c.beginPath(); c.moveTo(x, h * .72); c.lineTo(w * .38, h * .3); c.lineTo(w * .56, h * .52); c.lineTo(w * .72, h * .36); c.lineTo(x + W, h * .72); c.fill(); c.beginPath(); c.arc(w * .72, h * .2, w * .08, 0, 7); c.fill(); }
  c.fillStyle = P[1]; c.fillRect(w * .16, h * .79, w * .68, h * .05); c.fillRect(w * .26, h * .87, w * .48, h * .025); c.restore();
};

/** Before the cinema: paving, the yellow open pavilion with its rows of seats, benches, firs, globe lamps. */
function square(B: Builder, m: Fr) {
  const y = (u: number, v: number) => heightAt(...m.P(u, v)) - m.y, wall = (a: P2, c: P2, h: number) => { const p = m.P(...a), q = m.P(...c); addWall(p[0], p[1], q[0], q[1], m.y + h); };
  pave([[-33, -11], [13.6, -11], [14, 6], [13.6, 28], [-33, 29]].map(p => m.P(p[0], p[1])));
  // the landing at the doors, with a rail along its ramp
  m.box(0, -.7, 1.75, 8.6, .7, 3.7, RAW.panel, PLINTH); for (const d of [0, .9, 1.8, 2.7, 3.1]) { const p = m.P(0, d), o = dirOf(m, 0, 1); steps.push({ x: p[0], z: p[1], ux: o[0], uz: o[2], w: 4.3, y: m.y }); } const post = m.P(0, 3.08); addTrunk(post[0], post[1], .42);
  for (const h of [.55, .95]) { m.bar([4.4, h, .6], [4.4, h, 3.4], .025, RAW.chrome, [.75, .76, .78]); m.bar([4.4, h, 3.4], [6.6, h - .55, 3.4], .025, RAW.chrome, [.75, .76, .78]); } for (const [u, v, h] of [[4.4, .6, 0], [4.4, 2, 0], [4.4, 3.4, 0], [6.6, 3.4, -.55]]) m.bar([u, h - .3, v], [u, h + .95, v], .025, RAW.chrome, [.75, .76, .78]);

  // the pavilion: three yellow diamonds one behind another, beams between them, a roof down to three grey walls
  const q = .55, f = frame(B, ...m.P(0, 0), m.a, m.y + q), Q = -24.13, T = 6.12, M = 3.16, W = 3.4, fr = [-1.2, -3.9, -6.6], bw = .34;
  for (const [i, v] of fr.entries()) {
    const a = v - .13, c = v + .13; for (const s of [-1, 1]) { beam(B, f, [Q - s * .1, T + .08], [Q + s * (W + (s > 0 && !i ? 2.85 : .12)), M - (s > 0 && !i ? 2.24 : .1)], bw, a, c, RAW.paint, YELLOW); beam(B, f, [Q + s * (W + .1), M + .08], [Q - s * .1, .22], bw, a, c, RAW.paint, YELLOW); }
    beam(B, f, [Q - W, M], [i ? Q + W : -14.62, M], i ? .24 : .32, a + .01, c - .01, RAW.paint, YELLOW); const g0 = y(Q, v) - q; f.box(Q, g0 - .4, v, 1.1, Math.max(.45, .5 - g0 * 0 + .02), .55, RAW.paint, EDGE); const p = m.P(Q, v); addTrunk(p[0], p[1], .5);
    // the grey wall on the left that takes the foot of the roof
    const gy = Math.min(y(-31.3, v), y(-27.2, v)) - q - .5, o: P2[] = [[-31.3, gy], [-27.2, gy], [-27.2, 1.75], [-28.4, 2.62], [-31.3, .9]], V = v - .4, t = .42; for (const k of [1, -1]) sheet(B, f, V + k * t / 2, o, 'up', L.plaster, WALL, k < 0); for (const [x, z, nx, ny] of [[1, 2, 1, 0], [2, 3, .6, .8], [3, 4, -.5, .85], [4, 0, -1, 0]]) facet(B, [f.at(o[x][0], o[x][1], V - t / 2), f.at(o[z][0], o[z][1], V - t / 2), f.at(o[z][0], o[z][1], V + t / 2), f.at(o[x][0], o[x][1], V + t / 2)], dirOf(f, nx, 0, ny), ny ? RAW.paint : L.plaster, ny ? EDGE : WALL, [[0, 4], [3, 4], [3, 4.4], [0, 4.4]]); wall([-31.3, V], [-27.2, V], 3);
  }
  const ln = (d: number, s: number): V3 => [Q + s * d, T - K * d + .2, 0]; for (const s of [-1, 1]) for (let k = 0; k <= 5; k++) { const a = ln(.15 + k * .68, s); f.bar([a[0], a[1] - .02, fr[2] - .5], [a[0], a[1] - .02, fr[0] + .1], .045, RAW.planks, hex(0x6d5a3c), 4); }
  for (const [s, e] of [[-1, 4.35], [1, 3.75]]) { const a: P2 = [Q, T + .3], c: P2 = [Q + s * e, T + .3 - K * e]; run(B, f, c, a, fr[2] - .6, fr[0] + .2, [s * K, 1], L.sheet, hex(0x5a6672)); run(B, f, [c[0], c[1] - .05], [a[0], a[1] - .05], fr[2] - .6, fr[0] + .2, [-s * K, -1], L.sheet, hex(0x8a96a2)); }
  // the slatted screen between the pavilion and the cinema, on a grey foot
  sheet(B, f, fr[0] + .04, [[Q + W + .2, M], [-14.62, M], [-14.62, .95], [-17.9, .95]], 'up'); sheet(B, f, fr[0] - .04, [[Q + W + .2, M], [-14.62, M], [-14.62, .95], [-17.9, .95]], 'up', RAW.slats, WOOD, true); beam(B, f, [-18, .95], [-14.62, .95], .3, fr[0] - .12, fr[0] + .12, RAW.paint, YELLOW); { const g0 = y(-16.5, fr[0]) - q - .5; f.box(-16.6, g0, fr[0], 4, .8 - g0, .8, L.plaster, WALL); } wall([-18.6, fr[0]], [-14.6, fr[0]], 4); wall([-14.6, fr[0]], [-14.6, -.5], 4);
  // rows of wooden seats that climb towards the cinema between dark cheeks
  const cheeks = [-2.4, -4.9, -7.4], g0 = y(-18, -5) - q; for (const v of cheeks) { const o: P2[] = [[-20.4, g0 - .5], [-14.9, g0 - .5], [-14.9, g0 + 3], [-20.4, g0 + .3]]; for (const k of [1, -1]) sheet(B, f, v + k * .13, o, 'up', L.plaster, ROOF, k < 0); facet(B, [f.at(-20.4, g0 + .3, v - .13), f.at(-14.9, g0 + 3, v - .13), f.at(-14.9, g0 + 3, v + .13), f.at(-20.4, g0 + .3, v + .13)], up, RAW.paint, EDGE); facet(B, [f.at(-20.4, g0 - .5, v - .13), f.at(-20.4, g0 + .3, v - .13), f.at(-20.4, g0 + .3, v + .13), f.at(-20.4, g0 - .5, v + .13)], dirOf(f, -1, 0), L.plaster, ROOF); }
  for (const [a, c] of [[-2.4, -4.9], [-4.9, -7.4]]) for (let i = 0; i < 5; i++) { const u = -19.7 + i * 1.02, h = g0 + .42 * (i + 1); f.box(u + .1, g0 - .5, (a + c) / 2, 1.02, h - g0 + .44, 2.24, L.plaster, ROOF); f.box(u - .1, h - .06, (a + c) / 2, .62, .08, 2.2, RAW.planks, SEAT, true); }
  f.box(-14.75, g0 - .5, -4.9, .3, 3.5, 5.3, L.plaster, WALL); wall([-20.4, -2.4], [-14.7, -2.4], 3.5); wall([-20.4, -7.4], [-14.7, -7.4], 3.5); wall([-20.4, -2.4], [-20.4, -7.4], 1); wall([-14.7, -2.4], [-14.7, -7.4], 4);

  // a line of benches and small firs along the street side, and two-armed lamps with white globes
  const fir = (u: number, v: number, k: number) => { const h = y(u, v), p = m.P(u, v); m.lathe(u, h - .1, v, [[.5, 0], [.55, .34], [.46, .34], [.42, .3], [.001, .3]], 10, RAW.planks, SEAT); for (let i = 0; i < 9; i++) { const r = .46 * k * (1 - i * .1), e = h + .28 + i * .17 * k; for (let j = 0; j < 11; j++) { const t = (j + i * .5) / 11 * 6.283, d = .57, P = (a: number, q: number, z: number): V3 => m.at(u + Math.cos(a) * q, e + z, v + Math.sin(a) * q), o = dirOf(m, Math.cos(t), Math.sin(t), .55); facet(B, [P(t - d * .55, r * .5, .08), P(t, r * (1 + (j * 7 + i * 3) % 4 * .05), -.05), P(t + d * .55, r * .5, .08), P(t, .02, .62 * k)], o, RAW.plain, [hex(0x35513a), hex(0x2d4833), hex(0x3d5c3f)][(i + j) % 3]); } } addTrunk(p[0], p[1], .5); };
  const bench = (u: number, v: number, t = 0) => { const w = m.face(u, v, t), h = y(u, v); for (const z of [-.2, -.03, .14]) w.box(0, h + .45, z, 2.1, .06, .14, RAW.planks, SEAT, true); for (const x of [-.8, .8]) w.box(x, h - .2, -.03, .45, .65, .5, RAW.panel, PLINTH); for (const x of [-.6, .6]) { const p = m.P(u + Math.cos(t) * x, v + Math.sin(t) * x); addTrunk(p[0], p[1], .42); } };
  [-27, -20.5, -14, -7.5, 6.5].forEach((u, i) => { bench(u, 21, 0); fir(u + 3.2, 21, .9 + (i % 3) * .1); }); fir(-3.4, 9, 1.05); fir(3.4, 9, .95); bench(-6.4, 9.2); bench(6.4, 9.2);
  for (const [u, v] of [[-10.9, 4.6], [-22, 8.5], [10.6, 5.2], [-6, 16], [8, 16], [-28, 16]]) { const h = y(u, v), p = m.P(u, v), H = 5.6, n = nearestWay(p[0], p[1], 9, w => w[0] <= 4); if (n && n.d < n.way[2] / 2 + .4) continue; m.lathe(u, h - .2, v, [[.16, 0], [.16, .5], [.08, .6], [.055, H - .1], [.07, H], [.001, H + .3]], 10, RAW.metal, [.62, .64, .66]); for (const s of [-1, 1]) { m.bar([u, h + H - .25, v], [u + s * .55, h + H + .05, v], .025, RAW.metal, [.62, .64, .66]); m.lathe(u + s * .55, h + H - .42, v, [[.001, 0], [.14, .05], [.2, .2], [.14, .35], [.001, .4]], 12, RAW.night, [1, .96, .9]); } lampHeads.push(p[0], m.y + h + H - .2, p[1]); addTrunk(p[0], p[1], .16); }
}
