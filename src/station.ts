import { Builder, FRESH, L as RAW, V3, hex } from './core';
import { pave } from './ground';
import { Bld, addTrunk, addWall, heightAt, nearestWay, steps } from './world';
import { Fr, Hole, P2, WHITE, arch2, box2, dirOf, facet, pane2, pierced } from './shapes';
import { hang, words } from './letters';
import { lampHeads } from './sky';

/** Freshly painted walls and roofs, as the station has. */
const L = { ...RAW, plaster: RAW.plaster + FRESH, tile: RAW.tile + FRESH, sheet: RAW.sheet + FRESH, pbrick: RAW.pbrick + FRESH };
/** The railway station: it stands between the tracks, so it has two fronts, drawn after photographs of the southern one.
 *  A two-storey hall under a hipped roof, a steep gable across it with a wide arched window, low wings at the ends, a flat-roofed front with a porch on each side. */
const CREAM = hex(0xf0dcc0), OCHRE = hex(0xecc090), BLUE = hex(0x3d5c89), DEEP = hex(0x2f4d7d), STONE = hex(0x97645c), DARK = hex(0x4a2b24), GLASS: V3 = [.12, .155, .2], SERIF = '900 % Georgia, "Times New Roman", "Noto Serif", serif';
const MID = -1.35, FRONT = 12.65, FLANK = 12.25, HALF = 19.2, BODY = 27.5, BW = 6.7, EAVE = 7.9, PITCH = .68, APEX = 15.7, GW = 10.1, PORCH = 7.2, LOW = 4.25;

export function station(B: Builder, b: Bld, _p: [number, number][], f: Fr, _hl: number, _hw: number, o: Hole[]) {
  const under = b.y - .6 - b.y1, up: V3 = [0, 1, 0], tan = Math.tan(PITCH);
  const side = (g: Fr, v: number, u0: number, u1: number, low: number, top: number, cuts: P2[][], c: V3, deep = .16) => pierced(B, g, v, [[u0, low], [u1, low], [u1, top], [u0, top]], cuts, deep, L.plaster, c, WHITE);
  /** The red stone foot of the walls, in big blocks. */
  const foot = (g: Fr, v: number, u0: number, u1: number, h = 1) => { const q = v + .1, w = u1 - u0; B.quad(g.at(u0, under, q), g.at(u1, under, q), g.at(u1, h, q), g.at(u0, h, q), L.pbrick, STONE, [0, 3 + under * .45, w * .45, 3 + under * .45, w * .45, 3 + h * .45, 0, 3 + h * .45]); facet(B, [g.at(u0, h, q), g.at(u1, h, q), g.at(u1, h + .05, v), g.at(u0, h + .05, v)], up, L.plain, STONE); for (const u of [u0, u1]) facet(B, [g.at(u, under, v), g.at(u, under, q), g.at(u, h, q), g.at(u, h + .05, v)], dirOf(g, u === u0 ? -1 : 1, 0), L.plain, STONE); };
  const pipe = (g: Fr, u: number, v: number, h: number) => { g.bar([u, .25, v + .1], [u, h, v + .1], .055, L.paint, WHITE, 8); g.bar([u, .27, v + .1], [u, .12, v + .3], .055, L.paint, WHITE, 8); };
  /** A window: glass in the depth of the wall, and bars of forged iron before it on the ground floor. */
  const win = (g: Fr, u: number, h: number, v: number, w: number, hh: number, bars = false) => { g.hole(o, 'window', u, h, v, Math.PI / 2, w, hh, WHITE); if (!bars) return; const q = v + .3, W = w + .3; for (let i = 0; i <= 8; i++) { const x = u - W / 2 + i * W / 8; g.bar([x, h - .12, q], [x, h + hh + .12, q], .013, L.paint, DARK, 4); if (i < 8) g.bar([x, h + hh + .12, q], [x + W / 16, h + hh + .24, q], .011, L.paint, DARK, 4), g.bar([x + W / 16, h + hh + .24, q], [x + W / 8, h + hh + .12, q], .011, L.paint, DARK, 4); } for (const e of [-.1, hh * .5, hh + .1]) g.box(u, h + e, q, W, .028, .028, L.paint, DARK, true); for (const s of [-1, 1]) for (const e of [0, hh]) g.bar([u + s * W / 2, h + e, q], [u + s * W / 2, h + e, v], .013, L.paint, DARK, 4); };
  const m = f.face(MID, 0, 0), faces = [m, m.face(0, 0, Math.PI)];

  // ── the hall: two storeys, tall windows below, low ones above
  for (const g of faces) {
    const cols = [21.6, 25.1], cuts: P2[][] = []; for (const s of [-1, 1]) { for (const c of cols) cuts.push(box2(s * c, 1.35, 2.3, 2.35), box2(s * c, 5.35, 2.3, 1.35)); for (const c of [12.7, 16.4]) cuts.push(box2(s * c, 5.95, 2.2, 1.0)); }
    side(g, BW, -BODY, BODY, under, EAVE, cuts, CREAM); for (const s of [-1, 1]) { foot(g, BW, s > 0 ? HALF : -BODY, s > 0 ? BODY : -HALF); for (const c of cols) { win(g, s * c, 1.35, BW - .14, 2.3, 2.35); win(g, s * c, 5.35, BW - .14, 2.3, 1.35); } for (const c of [12.7, 16.4]) win(g, s * c, 5.95, BW - .14, 2.2, 1.0); pipe(g, s * (BODY - .25), BW, EAVE - .3); }
    g.box(0, EAVE - .42, BW + .1, BODY * 2 + .3, .36, .3, L.plaster, WHITE, true); g.box(0, 4.62, BW + .03, BODY * 2, .12, .1, L.plaster, WHITE, true);
  }
  for (const s of [-1, 1]) { const g = m.face(s * BODY, 0, -s * Math.PI / 2); side(g, 0, -BW, BW, under, EAVE, [], CREAM); g.box(0, EAVE - .42, .1, BW * 2 + .3, .36, .3, L.plaster, WHITE, true); }
  m.roof(0, 0, BODY, BW, EAVE, PITCH, .6, L.tile, BLUE, L.plaster, CREAM, 1);

  // ── the gable across the hall
  const slope = APEX - GW, back = BW - .2, face = BW + .55;
  for (const g of faces) {
    const R = 5.1, foot2 = 5.35, ring = arch2(0, foot2, R * 2, R + .25, 28);
    pierced(B, g, face, [[-GW, LOW], [GW, LOW], [GW, slope], [0, APEX], [-GW, slope]], [ring], .5, L.plaster, CREAM); pane2(B, g, face - .48, ring, L.hall, GLASS);
    const top = (u: number) => foot2 + .25 + Math.sqrt(Math.max(0, R * R - u * u)); for (const u of [-2.45, 2.45]) g.box(u, foot2, face - .24, .55, top(Math.abs(u) + .25) - foot2 + .05, .44, L.plaster, CREAM);
    for (const u of [-4.3, -3.55, -1.45, -.72, 0, .72, 1.45, 3.55, 4.3]) g.box(u, foot2, face - .42, Math.abs(u) < 2 ? .07 : .06, top(u) - foot2, .1, L.plain, WHITE); for (let h = 6.4; h < 10; h += .85) { const w = Math.sqrt(Math.max(0, R * R - (h - foot2 - .25) ** 2)); g.box(0, h, face - .42, w * 2, .07, .1, L.plain, WHITE, true); }
    for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI, e = (i + 1) / 24 * Math.PI, p = (t: number, r: number, v: number) => g.at(Math.cos(t) * r, foot2 + .25 + Math.sin(t) * r, v); facet(B, [p(a, R, face + .05), p(e, R, face + .05), p(e, R + .22, face + .05), p(a, R + .22, face + .05)], dirOf(g, 0, 1), L.plaster, WHITE); facet(B, [p(a, R + .22, face), p(e, R + .22, face), p(e, R + .22, face + .05), p(a, R + .22, face + .05)], [Math.cos((a + e) / 2) * dirOf(g, 1, 0)[0], Math.sin((a + e) / 2), Math.cos((a + e) / 2) * dirOf(g, 1, 0)[2]], L.plaster, WHITE); }
    for (const s of [-1, 1]) { // the back and the end of the free part of the gable, its short level return, the blue edge
      facet(B, [g.at(s * 7, LOW, back), g.at(s * GW, LOW, back), g.at(s * GW, slope, back), g.at(s * 7, APEX - 7, back)], dirOf(g, 0, -1), L.plaster, CREAM); facet(B, [g.at(s * GW, LOW, back), g.at(s * GW, LOW, face), g.at(s * GW, slope, face), g.at(s * GW, slope, back)], dirOf(g, s, 0), L.plaster, CREAM);
      g.box(s * (GW - .15), slope - .5, face - .25, 1.1, .3, 1.25, L.plaster, WHITE, true); g.box(s * (GW - .15), slope - .22, face - .25, 1.25, .08, 1.4, L.sheet, BLUE, true);
      const E = GW + .25, q = (u: number, d: number, v: number) => g.at(s * u, APEX - u + d, v), v = face + .28; facet(B, [q(0, .16, v), q(E, .16, v), q(E, -.12, v), q(0, -.12, v)], dirOf(g, 0, 1), L.paint, DEEP); facet(B, [q(0, -.12, v), q(E, -.12, v), q(E, -.12, face), q(0, -.12, face)], [0, -1, 0], L.paint, DEEP);
      facet(B, [g.at(s * E, APEX - E + .16, v), g.at(s * E, APEX - E + .16, back - .2), g.at(s * E, APEX - E - .12, back - .2), g.at(s * E, APEX - E - .12, v)], dirOf(g, s, 0), L.paint, DEEP);
      facet(B, [q(0, .16, 0), q(E, .16, 0), q(E, .16, v), q(0, .16, v)], [dirOf(g, s, 0)[0], 1, dirOf(g, s, 0)[2]], L.tile, BLUE, [[0, E * 1.414], [0, 0], [v, 0], [v, E * 1.414]]);
    }
    g.bar([0, APEX + .2, 0], [0, APEX + .2, face + .3], .11, L.paint, DEEP, 8);
    hang('СТОЎБЦЫ', g.at(0, 11.3, face + .02), g.yaw, 5.9, 1.12, words('СТОЎБЦЫ', '#2350a0', '', SERIF, 0), .13); hang('бч', g.at(0, 12.55, face + .02), g.yaw, 1.7, .72, (c, w, h) => { c.fillStyle = '#2f7fd0'; for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(w * (.02 + i * .05), h * (.12 + i * .27)); c.lineTo(w * .56, h * (.02 + i * .27)); c.lineTo(w * .5, h * (.2 + i * .27)); c.lineTo(w * (.1 + i * .05), h * (.3 + i * .27)); c.fill(); } c.font = `900 ${h * .78}px "Onest Variable", sans-serif`; c.fillStyle = '#2350a0'; c.textBaseline = 'middle'; c.fillText('БЧ', w * .58, h * .56, w * .4); }, .07);
  }

  // ── the low flat-roofed front on each side, with its porch
  for (const g of faces) {
    const wide = [10.0, 15.2]; for (const s of [-1, 1]) {
      side(g, FLANK, s > 0 ? PORCH - .2 : -HALF, s > 0 ? HALF : -PORCH + .2, under, LOW, wide.map(c => box2(s * c, 1.45, 1.75, 1.75)), OCHRE); foot(g, FLANK, s > 0 ? PORCH : -HALF, s > 0 ? HALF : -PORCH); for (const c of wide) win(g, s * c, 1.45, FLANK - .14, 1.75, 1.75, true); pipe(g, s * (PORCH + .25), FLANK, LOW);
      const e = g.face(s * HALF, (FLANK + BW) / 2, -s * Math.PI / 2), d = (FLANK - BW) / 2; side(e, 0, -d, d, under, LOW, [box2(0, 1.45, 1.75, 1.75)], OCHRE); foot(e, 0, -d, d); win(e, 0, 1.45, -.14, 1.75, 1.75, true); e.box(0, LOW - .1, .1, d * 2 + .4, .34, .32, L.plaster, WHITE, true); e.box(0, LOW + .24, -.2, d * 2 - .3, .85, .06, L.sheet, BLUE, true); e.box(0, LOW + 1.06, -.2, d * 2 - .3, .06, .12, L.paint, WHITE, true);
      const c = s * (PORCH + HALF) / 2, w = HALF - PORCH; g.box(c, LOW - .1, FLANK + .1, w + .2, .34, .32, L.plaster, WHITE, true); g.box(c, LOW + .24, FLANK - .2, w - .4, .85, .06, L.sheet, BLUE, true); g.box(c, LOW + 1.06, FLANK - .2, w - .4, .06, .12, L.paint, WHITE, true);
    }
    facet(B, [g.at(-HALF, LOW + .22, BW), g.at(HALF, LOW + .22, BW), g.at(HALF, LOW + .22, FLANK), g.at(-HALF, LOW + .22, FLANK)], up, L.bitumen, [.6, .6, .62], [[0, 0], [38, 0], [38, 5.5], [0, 5.5]]);
    // the porch: four arches, windows in the outer two, doors in the middle; its top swells over the doors
    const crown = (u: number) => 4.95 + (Math.abs(u) < 4.6 ? .85 * Math.cos(u / 4.6 * Math.PI / 2) ** 2 : 0), N = 28, line: P2[] = []; for (let i = 0; i <= N; i++) { const u = PORCH - 2 * PORCH * i / N; line.push([u, crown(u)]); }
    const at = [-5.3, -1.8, 1.8, 5.3], arcs = at.map(u => arch2(u, Math.abs(u) > 3 ? 1.02 : 0, 2.45, Math.abs(u) > 3 ? 2.75 : 3.77)); pierced(B, g, FRONT, [[-PORCH, under], [PORCH, under], ...line], arcs, .42, L.plaster, OCHRE);
    at.forEach((u, i) => { const v = FRONT - .42, ends = i === 0 || i === 3; if (ends) { pierced(B, g, v, box2(u, .9, 2.6, 3), [box2(u, 1.35, 1.6, 1.65)], .14, L.plaster, OCHRE, WHITE); win(g, u, 1.35, v - .12, 1.6, 1.65, true); }
      else { pierced(B, g, v, box2(u, 0, 2.6, 3.9), [box2(u, .02, 1.7, 2.5)], .2, L.plaster, OCHRE, DARK); pane2(B, g, v - .18, box2(u, 0, 1.7, 2.5), L.hall, GLASS); for (const x of [-.83, -.03, .03, .83]) g.box(u + x, .02, v - .15, .07, 2.5, .07, L.paint, DARK); for (const h of [.02, .75, 2.05, 2.45]) g.box(u, h, v - .15, 1.7, h < .1 ? .22 : .07, .07, L.paint, DARK, true); for (const x of [-.14, .14]) g.bar([u + x, .85, v - .08], [u + x, 1.5, v - .08], .02, L.chrome, [.8, .8, .8]); } });
    for (const [u0, u1] of [[-PORCH, -3.03], [-.57, .57], [3.03, PORCH]]) foot(g, FRONT, u0, u1); for (const s of [-1, 1]) { const q = g.face(s * PORCH, 0, -s * Math.PI / 2); facet(B, [g.at(s * PORCH, under, FLANK - .1), g.at(s * PORCH, under, FRONT), g.at(s * PORCH, 4.95, FRONT), g.at(s * PORCH, 4.95, FLANK - .1)], dirOf(q, 0, 1), L.plaster, OCHRE); }
    for (let i = 0; i < N; i++) { const [p, q] = [line[i], line[i + 1]], T = .26, v = FRONT + .14, w = FRONT - .7, n = dirOf(g, 0, 1), P = (a: P2, d: number, k: number) => g.at(a[0], a[1] + d, k); facet(B, [P(p, .06, v), P(q, .06, v), P(q, .06 - T, v), P(p, .06 - T, v)], n, L.plaster, WHITE); facet(B, [P(p, .06 - T, v), P(q, .06 - T, v), P(q, .06 - T, FRONT), P(p, .06 - T, FRONT)], [0, -1, 0], L.plaster, WHITE); facet(B, [P(p, .06, v), P(q, .06, v), P(q, .06, w), P(p, .06, w)], up, L.sheet, BLUE); facet(B, [P(p, .06, w), P(q, .06, w), P([q[0], LOW], 0, w), P([p[0], LOW], 0, w)], dirOf(g, 0, -1), L.plaster, OCHRE); }
    for (const s of [-1, 1]) facet(B, [g.at(s * PORCH, 5.01, FRONT + .14), g.at(s * PORCH, 5.01, FRONT - .7), g.at(s * PORCH, LOW, FRONT - .7), g.at(s * PORCH, LOW, FRONT + .14)], dirOf(g, s, 0), L.plaster, OCHRE);
    // clock, boards, lamps under the crown
    g.box(0, 3.95, FRONT + .35, .06, .06, .7, L.metal, [.35, .35, .36]); g.box(0, 3.2, FRONT + .62, .3, .82, .82, L.paint, hex(0xd9d2bf), true); for (const s of [-1, 1]) hang('clock', g.at(s * .155, 3.23, FRONT + .62), g.yaw + s * Math.PI / 2, .76, .76, clock);
    hang('times', g.at(0, 1.45, FRONT + .13), g.yaw, .8, 1.55, times); if (g === faces[0]) { g.box(0, 4.15, FRONT + .04, 3.7, .74, .08, L.paint, WHITE); hang('south', g.at(0, 4.18, FRONT + .1), g.yaw, 3.6, .68, words('ПАЎДНЁВЫ БОК\nЮЖНАЯ СТОРОНА', '#fff', '#1f4f9c')); }
    for (const u of [-3.55, 3.55]) { g.bar([u, 3.5, FRONT], [u, 3.6, FRONT + .35], .025, L.metal, [.2, .2, .2]); g.lathe(u, 3.32, FRONT + .35, [[.001, 0], [.14, .08], [.16, .2], [.08, .33], [.001, .35]], 10, L.night, [1, .86, .62]); }
    if (g === faces[0]) hang('аптэка', g.at(-15.2, 3.5, FLANK + .03), g.yaw, 2.4, .46, words('АПТЭКА №19', '#fff', '#2f7a4a'));
    // steps where the ground lies lower than the floor
    for (const u of [-1.8, 1.8]) { const q = g.P(u, FRONT + 1), d = b.y1 - heightAt(...q), sill = g.P(u, FRONT), out = dirOf(g, 0, 1); if (d > .04) steps.push({ x: sill[0], z: sill[1], ux: out[0], uz: out[2], w: 1.25, y: b.y1 }); for (let i = 0; i < Math.min(4, Math.ceil((d - .04) / .16)); i++) g.box(u, -.16 * (i + 1) - .5, FRONT + .3 + i * .16, 2.45 + i * .3, .66, .75 + i * .32, L.panel, [.72, .7, .66]); }
  }

  // ── the wings, lower, under hipped roofs that run into the hall's
  for (const [s, U, vc, w] of [[-1, 40.75 + MID, -.7 , 7.6], [1, 40.75 - MID, .1, 7.1]]) {
    const H = 3.95, len = U - BODY, cu = s * (U + BODY) / 2, g0 = m.face(cu, vc, 0); for (const t of [0, Math.PI]) { const g = g0.face(0, 0, t), n = len > 13 ? 4 : 3, cuts: P2[][] = [], xs: number[] = []; for (let i = 0; i < n; i++) xs.push(-len / 2 + (i + .5) * len / n); xs.forEach(x => cuts.push(box2(x, 1.35, 1.35, 1.75))); side(g, w, -len / 2, len / 2, under, H, cuts, CREAM); xs.forEach(x => win(g, x, 1.35, w - .14, 1.35, 1.75)); foot(g, w, -len / 2, len / 2); g.box(0, H - .32, w + .08, len + .2, .28, .24, L.plaster, WHITE, true); }
    const e = m.face(s * U, vc, -s * Math.PI / 2), xs = [-4.2, 0, 4.2]; side(e, 0, -w, w, under, H, xs.map(x => box2(x, x ? 1.35 : .15, x ? 1.35 : 1.3, x ? 1.75 : 2.5)), CREAM); xs.forEach(x => x ? win(e, x, 1.35, -.14, 1.35, 1.75) : e.box(0, .15, -.1, 1.3, 2.5, .08, L.planks, DARK)); foot(e, 0, -w, -.7); foot(e, 0, .7, w); e.box(0, -.35, .7, 2, .48, 1.4, L.panel, [.72, .7, .66]); e.box(0, H - .32, .08, w * 2 + .2, .28, .24, L.plaster, WHITE, true);
    for (const k of [-1, 1]) facet(B, [m.at(s * BODY, under, k * BW), m.at(s * BODY, under, vc + k * w), m.at(s * BODY, H, vc + k * w), m.at(s * BODY, H, k * BW)], dirOf(m, -s, 0), L.plaster, CREAM);
    const T = .66, ov = .55, top = H + w * T, y0 = H - ov * T + .1, d = Math.max(0, (top - EAVE) / tan), at = (u: number, v: number, h: number) => m.at(s * u, h, vc + v), Rr = U - w, white: V3 = [.93, .93, .9];
    for (const k of [-1, 1]) { const vh = Math.max(0, (top - EAVE) / T); facet(B, [at(Rr, 0, top + .1), at(U + ov, k * (w + ov), y0), at(BODY, k * (w + ov), y0), at(BODY, k * vh, EAVE + .1), at(BODY - d, 0, top + .1)], [dirOf(m, 0, k)[0] * T, 1, dirOf(m, 0, k)[2] * T], L.tile, BLUE, [[Rr, w * 1.2], [U + ov, -.66], [BODY, -.66], [BODY, (w - vh) * 1.2], [BODY - d, w * 1.2]]);
      facet(B, [at(U + ov, k * (w + ov), y0), at(BODY, k * (w + ov), y0), at(BODY, k * (w + ov), y0 - .16), at(U + ov, k * (w + ov), y0 - .16)], dirOf(m, 0, k), L.plain, white); facet(B, [at(U + ov, k * (w + ov), y0 - .16), at(BODY, k * (w + ov), y0 - .16), at(BODY, k * w, H - .05), at(U, k * w, H - .05)], [0, -1, 0], L.plain, [.6, .58, .54]); }
    facet(B, [at(Rr, 0, top + .1), at(U + ov, w + ov, y0), at(U + ov, -w - ov, y0)], [dirOf(m, s, 0)[0] * T, 1, dirOf(m, s, 0)[2] * T], L.tile, BLUE, [[w, w * 1.2], [0, 0], [2 * w, 0]]); facet(B, [at(U + ov, w + ov, y0), at(U + ov, -w - ov, y0), at(U + ov, -w - ov, y0 - .16), at(U + ov, w + ov, y0 - .16)], dirOf(m, s, 0), L.plain, white); facet(B, [at(U + ov, w + ov, y0 - .16), at(U + ov, -w - ov, y0 - .16), at(U, -w, H - .05), at(U, w, H - .05)], [0, -1, 0], L.plain, [.6, .58, .54]);
    m.bar([s * Rr, top + .14, vc], [s * (BODY - d), top + .14, vc], .1, L.paint, DEEP); for (const k of [-1, 1]) m.bar([s * Rr, top + .14, vc], [s * (U + ov), y0 + .04, vc + k * (w + ov)], .09, L.paint, DEEP);
  }
  // ridges, eyebrow windows, vents and chimneys on the hall's roof
  const ridge = EAVE + BW * tan; m.bar([-(BODY - BW), ridge + .14, 0], [BODY - BW, ridge + .14, 0], .11, L.paint, DEEP); for (const s of [-1, 1]) for (const k of [-1, 1]) m.bar([s * (BODY - BW), ridge + .14, 0], [s * (BODY + .6), EAVE - .6 * tan + .14, k * (BW + .6)], .1, L.paint, DEEP);
  for (const g of faces) for (const c of [-17.2, 17.2]) { const v0 = 3.9, h0 = EAVE + (BW - v0) * tan + .08, n = 12, w = 1.9, H = .85, prof = (i: number): P2 => { const x = -w + 2 * w * i / n; return [c + x, H * Math.cos(x / w * Math.PI / 2) ** 2]; }; pane2(B, g, v0 + .02, [...Array(n + 1).keys()].map(i => { const p = prof(i); return [p[0], h0 + p[1] - .02] as P2; }), L.glass, [.07, .08, .1]); for (let i = 0; i < n; i++) { const p = prof(i), q = prof(i + 1); facet(B, [g.at(p[0], h0 + p[1] - .1, v0 + .18), g.at(q[0], h0 + q[1] - .1, v0 + .18), g.at(q[0], h0 + q[1] + .03, v0 - q[1] / tan), g.at(p[0], h0 + p[1] + .03, v0 - p[1] / tan)], up, L.tile, BLUE, [[p[0], 0], [q[0], 0], [q[0], 1.2], [p[0], 1.2]]); facet(B, [g.at(p[0], h0 + p[1] - .1, v0 + .18), g.at(q[0], h0 + q[1] - .1, v0 + .18), g.at(q[0], h0 + q[1] - .24, v0 + .18), g.at(p[0], h0 + p[1] - .24, v0 + .18)], dirOf(g, 0, 1), L.paint, DEEP); } }
  const cap = (u: number, v: number) => m.lathe(u, ridge - 1, v, [[.55, 0], [.55, 1.75], [.72, 1.8], [.72, 2.05], [.001, 2.4]], 14, L.paint, DEEP); cap(-15, 0); cap(13.8, 0); m.box(-12.4, ridge - 1.4, -1.1, 1.1, 3, 1.5, L.sheet, DEEP); m.box(-12.4, ridge + 1.6, -1.1, 1.3, .14, 1.7, L.paint, DEEP, true); m.box(21, ridge - 2.2, 1.6, .9, 2.7, .9, L.plaster, WHITE); m.box(21, ridge + .5, 1.6, 1.1, .14, 1.1, L.panel, [.6, .6, .6], true);
  yard(B, m);
}

function clock(c: CanvasRenderingContext2D, w: number, h: number) {
  c.fillStyle = '#f6f4ec'; c.fillRect(0, 0, w, h); c.translate(w / 2, h / 2); c.strokeStyle = c.fillStyle = '#1a1c20'; for (let i = 0; i < 12; i++) { c.save(); c.rotate(i * Math.PI / 6); c.fillRect(-w * .018, -h * .44, w * .036, h * (i % 3 ? .07 : .12)); c.restore(); }
  c.lineCap = 'round'; for (const [a, r, k] of [[10.17 / 12, .24, .05], [10 / 60, .36, .035]]) { c.lineWidth = w * k; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.sin(a * 2 * Math.PI) * w * r, -Math.cos(a * 2 * Math.PI) * h * r); c.stroke(); }
}
/** A board of departures; from the photographs only its look is known, so the rows are bars, not times. */
function times(c: CanvasRenderingContext2D, w: number, h: number) { c.fillStyle = '#1f4f9c'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.fillRect(w * .1, h * .05, w * .8, h * .05); for (let i = 0; i < 9; i++) { c.fillRect(w * .1, h * (.17 + i * .088), w * .16, h * .03); c.fillRect(w * .32, h * (.17 + i * .088), w * (.38 + (i * 37 % 20) / 100), h * .03); } }

/** What stands around it: paving, flower beds, benches, lamps, and the lattice portals that carry the wires. */
function yard(B: Builder, m: Fr) {
  const steel: V3 = [.34, .36, .37], con: V3 = [.8, .78, .74], y = (u: number, v: number) => heightAt(...m.P(u, v)) - m.y, up: V3 = [0, 1, 0];
  pave([[-47.5, -18.6], [47.5, -18.6], [47.5, 18.6], [-47.5, 18.6]].map(p => m.P(p[0], p[1])));
  for (const s of [-1, 1]) { const E = 18.6, su = 2.5;
    for (let u = -47.5; u < 47.4; u += su) { const a = y(u, s * E), b = y(u + su, s * E), K = (d: number, h: number, l: number, c: V3) => facet(B, [m.at(u, a + h, s * (E - d)), m.at(u + su, b + h, s * (E - d)), m.at(u + su, b + h, s * (E - d + (h > .1 ? .32 : .15))), m.at(u, a + h, s * (E - d + (h > .1 ? .32 : .15)))], up, l, c); K(.12, .12, L.panel, [.8, .79, .77]); K(1.3, .066, L.plain, hex(0xe0b83a)); for (const [d, w] of [[-.12, -1], [.2, 1]]) facet(B, [m.at(u, a - .4, s * (E + d)), m.at(u + su, b - .4, s * (E + d)), m.at(u + su, b + .12, s * (E + d)), m.at(u, a + .12, s * (E + d))], dirOf(m, 0, s * w), L.panel, [.72, .7, .67]); }
    // flower beds against the hall, benches along the wall, lamps by the edge
    for (const e of [-1, 1]) { const u0 = e * 23.4, v0 = s * 9.1, g = y(u0, v0); m.box(u0, g - .3, v0, 6.6, .72, 2.6, L.pbrick, STONE); m.box(u0, g + .3, v0, 6.2, .16, 2.2, L.plain, [.2, .15, .1]); for (let i = 0; i < 70; i++) { const a = u0 - 2.95 + (i * 1.737 % 5.9), b = v0 - .95 + (i * .617 % 1.9), r = .13 + (i * 7 % 5) * .02, k = g + .42; m.lathe(a, k, b, [[r * .6, 0], [r * 1.1, r * .9], [.001, r * 1.7]], 5, L.plain, i % 2 ? hex(0x4a6a30) : hex(0x5d7d38)); if (i % 3) for (const d of [0, 2.1, 4.2]) m.lathe(a + Math.cos(d + i) * r * .6, k + r * 1.25, b + Math.sin(d + i) * r * .6, [[.001, 0], [.05, .03], [.04, .06], [.001, .07]], 5, L.plain, hex([0xc2413a, 0xe0a63a, 0xe9e2d6][(a * 3 | 0) % 3 + ((a * 3 | 0) % 3 < 0 ? 3 : 0)])); } const c = m.P(u0, v0); for (const [a, b, p, q] of [[-3.3, -1.3, 3.3, -1.3], [3.3, -1.3, 3.3, 1.3], [3.3, 1.3, -3.3, 1.3], [-3.3, 1.3, -3.3, -1.3]]) { const A = m.P(u0 + a, v0 + b), Q = m.P(u0 + p, v0 + q); addWall(A[0], A[1], Q[0], Q[1], m.y + g + .5); } void c;
      for (const u of [e * 9.6, e * 17.6, e * 33]) { const b = Math.abs(u) > 30 ? 9.6 : 13.6, h = y(u, s * b), w = m.face(u, s * b, s > 0 ? 0 : Math.PI); for (const z of [-.14, .02, .18]) w.box(0, h + .47, z, 1.9, .045, .13, L.planks, hex(0xa86a42), true); for (const k of [.66, .84]) w.box(0, h + k, -.27, 1.9, .12, .04, L.planks, hex(0xa86a42), true); for (const x of [-.75, .75]) { w.box(x, h - .1, 0, .07, .57, .45, L.metal, steel); w.box(x, h + .47, -.24, .05, .5, .05, L.metal, steel); } }
      const bu = e * 11.6, bh = y(bu, s * 13.6); m.lathe(bu, bh, s * 13.6, [[.2, 0], [.24, .75], [.2, .75], [.16, .2]], 10, L.paint, STONE); }
    for (const u of [-38, -13, 13, 38]) { const v = s * 16.4, h = y(u, v), p = m.P(u, v), n = nearestWay(p[0], p[1], 1.2, w => w[0] === 9); if (n) continue; m.bar([u, h - .3, v], [u, h + 8.6, v], .14, L.panel, con, 8); for (const d of [-1, 1]) { m.bar([u, h + 8.3, v], [u + d * 1.3, h + 8.86, v], .03, L.metal, steel); m.box(u + d * 1.55, h + 8.82, v, .7, .1, .28, L.metal, steel); m.box(u + d * 1.55, h + 8.79, v, .6, .03, .2, L.night, [1, .8, .52], true); } lampHeads.push(p[0], m.y + h + 8.8, p[1]); addTrunk(p[0], p[1], .16); }
  }
  // the portals over the tracks: concrete posts, a lattice beam, the insulators hanging from it
  for (const u of [-33, 33]) for (const [a, b] of [[18.1, 41.6], [-18.1, -32.4]]) {
    const clear = (v: number) => { const p = m.P(u, v), n = nearestWay(p[0], p[1], 2.1, w => w[0] === 9 || w[0] <= 4); return !n; }; if (!clear(a)) continue; let e = b, k = 0; while (!clear(e) && k++ < 14) e += Math.sign(b - a) * .5; if (k > 13) continue;
    const top = Math.max(y(u, a), y(u, e)) + 8.4, R = (v: number, h: number, d: number): V3 => [u + d, top + h, v]; for (const v of [a, e]) { const h = y(u, v), p = m.P(u, v); m.bar([u, h - .4, v], [u, top + .5, v], .19, L.panel, con, 9); m.box(u, h - .3, v, .8, .45, .8, L.panel, con); addTrunk(p[0], p[1], .22); }
    const n = Math.round(Math.abs(e - a) / 1.1), st = (e - a) / n; for (const d of [-.28, .28]) for (const h of [0, .6]) m.bar(R(a - Math.sign(st) * .6, h, d), R(e + Math.sign(st) * .6, h, d), .035, L.metal, steel, 4); for (let i = 0; i < n; i++) { const v = a + st * i, w = v + st; for (const d of [-.28, .28]) m.bar(R(v, i % 2 ? .6 : 0, d), R(w, i % 2 ? 0 : .6, d), .02, L.metal, steel, 3); for (const h of [0, .6]) m.bar(R(v, h, i % 2 ? .28 : -.28), R(w, h, i % 2 ? -.28 : .28), .016, L.metal, steel, 3); }
    for (let v = Math.min(a, e) + 1; v < Math.max(a, e) - 1; v += .5) { const p = m.P(u, v), w = nearestWay(p[0], p[1], .26, q => q[0] === 9); if (!w) continue; m.bar([u, top, v], [u, top - .35, v], .015, L.metal, steel, 4); m.lathe(u, top - .95, v, [[.03, 0], [.11, .08], [.05, .16], [.11, .24], [.05, .32], [.11, .4], [.03, .6]], 8, L.paint, hex(0x5a3426)); m.bar([u, top - .95, v], [u, y(u, v) + 6.4, v], .012, L.metal, steel, 4); v += 1; }
  }
}
