import { Builder, FRESH, L as RAW, V3, hex } from './core';
import { Bld, addTrunk, insideOf, onRoad } from './world';
import { Fr, Hole, P2, WHITE, arch2, dirOf, facet, frame, glazing, pane2, rect, rows, run, spread, stairs, thuja } from './shapes';
import { hipped } from './buildings';
import { body, entry, gable, sign } from './public';
import { doors } from './schools';
import { cover } from './ground';

/** Tsentralnaya, its market, and the corner of Magistralnaya and Ivyanetskaya, after a drive along them. Names are those on the map today. */
const L = { ...RAW, plaster: RAW.plaster + FRESH, brick: RAW.brick + FRESH, panel: RAW.panel + FRESH }, GLASS: V3 = [.12, .155, .2], GREY = hex(0xa9a59b), STEEL: V3 = [.66, .68, .7], WINE = hex(0x6e2528), SNOW = hex(0xecebe6);
type Special = (B: Builder, b: Bld, p: P2[], f: Fr, hl: number, hw: number, o: Hole[]) => void;
const free = (q: P2, m = .8) => !onRoad(q[0], q[1], m) && insideOf(q[0], q[1]) < 0;
const chimney = (g: Fr, u: number, h: number, v: number, c: V3, w = 1.3, H = 1.7) => { g.box(u, h, v, w, H, .8, L.brick, c); g.box(u, h + H, v, w + .24, .12, 1, RAW.panel, GREY, true); };

/** Tsentralnaya 12: pale plaster, a dark roof with chimneys, and four round gables over the street. */
const twelve: Special = (B, b, p, _f, _hl, _hw, o) => {
  const P: P2[] = [p[0], p[1], p[2], p[3], p[4], p[5], p[8], p[9]], C = hex(0xaaa599), DK = hex(0x55504a), R = 0x3f4347, F = 2.85, S = 3.05, mid = [-10, -3, 4, 11].map(k => k * S), log = mid.flatMap(u => [u - 1.5 * S, u + 1.5 * S]), near = (u: number, a: number[], d: number) => a.some(q => Math.abs(q - u) < d), stair = [-30, -15, 0, 15, 30];
  const a = body(B, b, P, o, { floors: 5, F, H: 15.7, lift: 0, base: 1.1, foot: [RAW.panel, DK], step: S, w: 1.4, hh: 1.45, sill: 2.1, eave: DK, roof: [R, .42, 6], paint: () => [L.plaster, C],
    wins: (i, len) => { const w = rows(spread(len, S, .9), 5, F, 2.1, 1.4, 1.45); return i === 6 ? w.filter(q => q[1] < 3 || !near(q[0], log, .2)) : i === 2 ? w.filter(q => q[1] > 3 || !near(q[0], stair, 1.7)) : w; } });
  const { g } = a.side(6), back = a.side(2).g, tone = hex(0x8f8d88);
  for (const u of mid) gable(B, g, u, .12, 3, a.H - .1, 2.5, true, C, hex(R), 6); for (const u of log) for (let l = 1; l < 5; l++) g.hole(o, 'balcony', u, 1.3 + l * F, .02, Math.PI / 2, 2.4, 2.5, tone);
  for (let u = -40; u <= 40; u += 10) { chimney(g, u, a.H + 1.3, -5.2, hex(0xb9b2a6)); } for (const u of stair) entry(B, back, u, 0, 2.6, 1.4, 2.8, DK, GREY, false, 1, 1.2);
  for (const u of [-38, -26, -20, 22, 28, 40]) { const q = g.P(u, 3.4); if (free(q)) thuja(B, q[0], q[1], 2.6, .2); }
};

/** Tsentralnaya 9: a patchwork of lime, teal and graphite panels under a dark red roof, a round bay with a tower on the corner. */
const price: Special = (B, b, p, _f, _hl, _hw, o) => {
  const LI = hex(0x8fb84a), TE = hex(0x1f8c90), DG = hex(0x4a4e53), key: Record<string, V3> = { L: LI, T: TE, D: DG }, RED = hex(0x6a2c2a), F = 3.7, H = 7.9;
  const quiltOf: Record<number, string[]> = { 1: ['DDDDDDLL', 'DDDDDDDD', 'TTTTTTTT', 'TTTLLLLL'], 2: ['LLLLDDLT', 'LLLTDDLT', 'LDDDDLLT', 'LTTDDTLT'], 3: ['TDDLLDLL', 'TDDLLDTL', 'LLTTDDDL', 'LLTTDLLL'] }, trio = [-3.2, 2.2, 7.6].flatMap(u => [u - 1.35, u, u + 1.35]);
  const a = body(B, b, p, o, { floors: 2, F, H, lift: .2, base: .3, foot: [RAW.panel, DG], top: RED, lines: (_i, _w, len) => [Array.from({ length: 9 }, (_, k) => -len / 2 + len * k / 8), [2.1, 4, 6]], paint: (u, h, i, len) => { const q = quiltOf[i] ?? quiltOf[1]; return [L.panel, key[q[h > 6 ? 0 : h > 4 ? 1 : h > 2.1 ? 2 : 3][Math.min(7, Math.max(0, Math.floor((u / len + .5) * 8)))]]]; },
    wins: (i, len) => i === 2 ? [...rows(trio, 1, 1, F + 1.15, .85, 1.7), ...rows([-3.9, -1.9, 1.6, 6.8, 8.6], 1, 1, .8, 1.15, 2)] : i === 1 ? rows([4.2, 6.4], 1, 1, F + 1.7, .8, 1.3) : rows(spread(len, 3, 2.6), 2, F, 1.1, 1.1, 1.7) });
  const { g } = a.side(2), side = a.side(1).g; g.roof(0, -8.45, 10.6, 8.45, H, .3, .5, RAW.sheet, RED, L.panel, DG); doors(B, side, 1.6, .06, 1.2, 2.4, 1); doors(B, g, 4, .06, 1.8, 2.5, 2); stairs(g, 4, 0, 3, 1.4, RAW.panel, GREY); g.box(4, 2.75, .5, 2.6, .12, 1, RAW.sheet, DG, true);
  // the corner
  const k = a.side(3).g, c = p[3], n = [Math.sin(-g.a) + Math.sin(-k.a), Math.cos(g.a) + Math.cos(k.a)], e = frame(B, c[0], c[1], Math.atan2(n[1], n[0]) - Math.PI / 2, a.y), R = 2.5, V = -1.7, at = (t: number, h: number, r = R): V3 => e.at(Math.sin(t) * r, h, V + Math.cos(t) * r);
  e.box(0, 0, -3.4, 4.6, H + 2.7, 4.2, L.panel, LI); e.box(-1.5, H - 2, -3.35, 1.7, 4.75, 4.25, L.panel, DG); e.box(0, H + 2.7, -3.4, 4.8, .16, 4.4, RAW.sheet, DG, true); e.lathe(0, -.6, V, [[R, 0], [R, H + .3], [.001, H + .4]], 28, L.panel, LI); e.lathe(0, 2.95, V, [[R, 0], [R + .55, .05], [R + .55, .32], [R, .4]], 28, L.panel, LI); e.lathe(0, H - .5, V, [[R, 0], [R + .4, .06], [R + .4, .3], [.001, .7]], 28, RAW.sheet, RED);
  const pane = (t0: number, t1: number, h0: number, h1: number, m: number) => { for (let i = 0; i < m; i++) { const s = t0 + (t1 - t0) * i / m, t = t0 + (t1 - t0) * (i + 1) / m, d = (s + t) / 2; facet(B, [at(s, h0, R + .03), at(t, h0, R + .03), at(t, h1, R + .03), at(s, h1, R + .03)], dirOf(e, Math.sin(d), Math.cos(d)), L.hall, GLASS); } for (let i = 0; i <= m; i += 2) { const t = t0 + (t1 - t0) * i / m; B.bar(at(t, h0, R + .06), at(t, h1, R + .06), .045, RAW.paint, WHITE, 4); } for (const h of [h0, h0 + (h1 - h0) * .7, h1]) for (let i = 0; i < m; i++) B.bar(at(t0 + (t1 - t0) * i / m, h, R + .06), at(t0 + (t1 - t0) * (i + 1) / m, h, R + .06), .045, RAW.paint, WHITE, 4); };
  pane(-.62, .62, 3.9, 6.8, 6); for (const s of [-1, 1]) { pane(s * 1.05 - .16, s * 1.05 + .16, 3.9, 6.8, 2); pane(s * 1.05 - .16, s * 1.05 + .16, .7, 2.6, 2); } doors(B, e, 0, V + R + .08, 1.8, 2.5, 2); stairs(e, 0, V + R - .4, 3.4, 1.3, RAW.panel, GREY); addTrunk(...e.P(0, V), R);
  sign('фікс', g, -1.6, 6.75, .06, 5.4, .8, 'FIX PRICE', '#ffffff'); sign('радыус', g, 0, 3.2, .06, 3.6, .55, 'РАДИУС', '#ffffff'); sign('азон', g, 7.6, 3.2, .06, 2.8, .55, 'OZON', '#ffffff'); cover('pave', rect(g, 0, 1.5, 10, 1.4));
};

/** Magistralnaya 1: two yellow houses of one floor with a broad blue band, and a tall wall of blue and pale yellow between them. */
const roadside: Special = (B, b, p, _f, _hl, _hw, o) => {
  const Y = hex(0xd6b264), BL = hex(0x40688f), PALE = hex(0xdedcb4), FOOT = hex(0x5a2b2a), H = 3.9;
  const a = body(B, b, p, o, { floors: 1, H, base: .6, foot: [L.plaster, FOOT], top: BL, paint: () => [L.plaster, Y], wins: (i, len) => i ? rows(spread(len, i === 2 ? 4.2 : 4, 1.4), 1, 1, 1.15, 2, 1.75) : [[-17.4, 1.05, 2.1, 1.9], [-5.6, 1.05, 2.1, 1.9], [4.9, 1.05, 1.7, 1.9], [7.8, 1.05, 1.5, 1.9], [10.4, 1.05, 1, 1.9], [12.2, 1.05, 1, 1.9], [15, 1.05, 2.1, 1.9], [19.4, 1.05, 1.4, 1.9]] }), { g } = a.side(0), w = a.side(1), e = a.side(3);
  g.box(-12.6, 3.1, .28, 20.6, 1.2, 1.1, RAW.paint, BL, true); g.box(12.5, 3.1, .28, 21, 1.2, 1.1, RAW.paint, BL, true); w.g.box(w.len / 2 - 1.4, 3.1, .28, 3.4, 1.2, 1.1, RAW.paint, BL, true); e.g.box(0, 3.1, .28, e.len + 1, 1.2, 1.1, RAW.paint, BL, true);
  g.box(-1.5, -.6, -1.9, 1.2, 7.9, 5.4, L.plaster, BL); g.box(.4, -.6, -1.7, 2.6, 7.6, 5.6, L.plaster, PALE); for (const u of [-.2, .4, 1]) g.box(u, 0, 1.12, .1, 6.6, .1, L.plaster, hex(0xcfcb92)); addTrunk(...g.P(-.3, .4), .9); g.roof(12.4, -5.75, 10.4, 5.75, H, .32, .3, RAW.sheet, hex(0x8c9fae), L.plaster, Y);
  doors(B, g, -11.5, .06, 1.2, 2.3, 1); g.box(-11.5, 2.65, .6, 2.6, .1, 1.2, RAW.sheet, hex(0x4a3a34), true); stairs(g, -11.5, 0, 2.4, 1.3, RAW.panel, GREY); doors(B, g, 17.4, .06, 1.1, 2.3, 1); stairs(g, 17.4, 0, 2.2, 1.2, RAW.panel, GREY);
  sign('бацькава хата', g, -11.5, 3.35, .85, 6.4, .75, 'Бацькава хата', '#ffffff'); sign('кафэ kaffe', g, 12, 3.35, .85, 3.8, .75, 'KAFFE', '#f4e2b4'); cover('pave', rect(g, 0, 1.6, 22, 1.5));
  for (const u of [6.4, 9.2, 14]) { const q = g.P(u, 2.4); if (free(q)) thuja(B, q[0], q[1], 1.1, .34); }
};

/** The food shop on Ivyanetskaya: pale stone with dark corners, a skirt of red tiles over an arcade, a raised middle with a row of windows. */
const grocery: Special = (B, b, p, _f, _hl, _hw, o) => {
  const ST = hex(0xcdc2b2), DK = hex(0x5c4338), RED = hex(0x7a2f2b), H = 3.9, a = body(B, b, p, o, { floors: 1, H, lift: .15, base: .4, foot: [RAW.panel, DK], paint: (u, _h, _i, len) => [L.panel, Math.abs(u) > len / 2 - .7 ? DK : ST], lines: (_i, _w, len) => [[.7 - len / 2, len / 2 - .7], []], wins: (i, len) => i === 2 ? [] : rows(spread(len, 4.2, 1.6), 1, 1, 1.2, 1.9, 1.6) }), { g, len } = a.side(2);
  hipped(B, p, a.y + H, .42, RAW.tile, RED, .7, 3.2); g.box(0, H + 1.2, -9.6, 14.4, 2, 12.4, L.plaster, hex(0x8a3a36)); for (const [u, v, t] of [[0, -3.38, 0], [7.22, -9.6, -Math.PI / 2], [-7.22, -9.6, Math.PI / 2]]) { const s = g.face(u, v, t); for (const q of [-4.4, -2.2, 0, 2.2, 4.4]) glazing(B, s, .04, [q - .85, q + .85, H + 1.75, H + 2.75], 2, 1, WHITE, .06); }
  g.roof(0, -9.6, 7.2, 6.2, H + 3.2, .3, .8, RAW.tile, RED, L.plaster, ST);
  // the arcade towards the road
  g.box(0, 3.3, 1.4, len + 1, .3, 3, L.plaster, WHITE, true); facet(B, [g.at(-len / 2 - .7, 3.55, 3.05), g.at(len / 2 + .7, 3.55, 3.05), g.at(len / 2 + .2, 5.2, -.2), g.at(-len / 2 - .2, 5.2, -.2)], dirOf(g, 0, .45, .89), RAW.tile, RED, [[0, 0], [len, 0], [len, 4.6], [0, 4.6]]); for (const s of [-1, 1]) facet(B, [g.at(s * (len / 2 + .7), 3.55, 3.05), g.at(s * (len / 2 + .7), 3.55, -.2), g.at(s * (len / 2 + .2), 5.2, -.2)], dirOf(g, s, 0, .3), RAW.tile, RED);
  for (let i = 0; i < 6; i++) { const u = -len / 2 + .4 + i * (len - .8) / 5; g.box(u, -.8, 2.6, .55, 4.1, .55, L.panel, i % 5 ? ST : DK); addTrunk(...g.P(u, 2.6), .35); }
  for (const s of [-1, 1]) glazing(B, g, .05, [s > 0 ? 1.6 : -8.6, s > 0 ? 8.6 : -1.6, .5, 2.9], 5, 1, WHITE); doors(B, g, 0, .06, 2, 2.5, 2); g.box(0, -.8, 1.45, len + .6, .82, 2.9, RAW.panel, GREY); stairs(g, 0, 0, len + .6, 2.85, RAW.panel, GREY); sign('капеечка', g, 0, 3.75, 3.15, 6.6, .9, 'КОПЕЕЧКА', '#ffd23c');
};

/** A long white store with a slate roof and steel stairs to the door in its gable. */
const store: Special = (B, b, p, _f, _hl, _hw, o) => {
  const W = hex(0xe9e8e2), SL = hex(0x5b5e60), H = 4.1, a = body(B, b, p, o, { floors: 1, H, base: .7, foot: [L.plaster, hex(0x2f6a52)], paint: () => [L.plaster, W], wins: (i, len) => i === 1 ? [] : rows(spread(len, 5.2, 1.5), 1, 1, 1.9, 1, .75) }), long = a.side(0).g, wing = a.side(4).g, g = a.side(1).g;
  long.roof(0, -7.2, 18.2, 7.2, H, .52, .5, RAW.wave, SL, L.plaster, W); wing.roof(0, -7.8, 7.8, 6.5, H, .5, .5, RAW.wave, SL, L.plaster, W, 0, true);
  doors(B, g, .4, .06, .95, 1.9, 1, hex(0x4a2e2a)); g.box(0, H, .75, 3.6, .1, 1.4, RAW.metal, STEEL, true); const R = (p: V3, q: V3) => g.bar(p, q, .035, RAW.metal, STEEL, 5); for (const [s, v] of [[1.8, 1.4], [-1.8, 1.4]]) { R([s, H, v], [s, H + 1, v]); R([s, H, v], [s * .9, H - 1.1, .05]); } R([-1.8, H + 1, 1.4], [1.8, H + 1, 1.4]); R([-1.8, H + .5, 1.4], [1.8, H + .5, 1.4]); for (const v of [.3, 1.4]) R([1.8, H, v], [5.6, 0, v]); for (let i = 1; i < 14; i++) g.box(1.8 + 3.8 * i / 14, H * (1 - i / 14), .85, .27, .05, 1.1, RAW.metal, STEEL, true);
  glazing(B, g, .04, [-.1, .9, H + .1, H + 2], 1, 1, hex(0x4a2e2a), .08, [.2, .1, .09], RAW.paint); sign('стралкоўскі', a.side(2).g, 0, 3.1, .06, 6, .6, 'СТРЕЛКОВСКИЙ', '#2f6a52');
};

/** Magistralnaya 2A: pink walls with white corners and arched windows under a steep dark red gable. */
const pink: Special = (B, b, p, _f, _hl, _hw, o) => {
  const P = hex(0xd3959c), RED = hex(0x74292d), H = 6.2, edge = (u: number, len: number) => Math.abs(u) > len / 2 - .5, a = body(B, b, p, o, { floors: 2, F: 3, H, lift: .4, base: .5, foot: [L.plaster, hex(0x8a4d52)], w: 1.3, hh: 1.5, step: 3.6, lines: (_i, _w, len) => [[.5 - len / 2, len / 2 - .5], [3, 3.25]], paint: (u, h, _i, len) => [L.plaster, edge(u, len) || h > 3 && h < 3.25 ? WHITE : P], wins: i => i === 2 ? rows([-3.8, 3.8], 1, 1, 1.1, 1.4, 1.5) : null }), { g } = a.side(2);
  g.roof(0, -8.5, 8.5, 6.4, H, .62, .6, RAW.sheet, RED, L.plaster, P, 0, true); const arch = (u: number, h: number, w: number, hh: number) => { pane2(B, g, .03, arch2(u, h - .14, w + .32, hh + .3), L.plaster, WHITE); pane2(B, g, .05, arch2(u, h, w, hh), RAW.glass, GLASS); g.box(u, h, .07, .06, hh, .05, RAW.paint, WHITE); g.box(u, h + hh - w / 2 - .03, .07, w, .06, .05, RAW.paint, WHITE, true); };
  arch(-4, 4, 1.1, 1.7); arch(0, 3.8, 1.9, 2.2); arch(4, 4, 1.1, 1.7); arch(0, H + 1.1, 1.1, 1.5); entry(B, g, 0, 0, 3, 1.6, 2.75, WHITE, GREY, true, 1, 1.2); hipped(B, rect(g, 0, .9, 1.7, 1.1), a.y + 3.05, .6, RAW.sheet, RED, .25); chimney(g, 3, H + 1.8, -10, hex(0x9a4a3c), .9, 2.6);
};
/** Its neighbour: a broken mansard roof over a cream gable with a band of windows. */
const mansard: Special = (B, b, p, _f, _hl, _hw, o) => {
  const C = hex(0xe3dab2), RED = hex(0x74292d), H = 3, a = body(B, b, p, o, { floors: 1, H, base: .4, foot: [RAW.panel, GREY], paint: () => [L.brick, hex(0xb08a76)], w: 1.4, hh: 1.4, sill: 1.1, step: 3.2 }), e = a.side(3), D = a.side(0).len, w = e.len / 2, end: P2[] = [[-w, H - .1], [w, H - .1], [w - 1.1, H + 2.7], [0, H + 4.5], [1.1 - w, H + 2.7]];
  for (const g of [e.g, a.side(1).g]) { pane2(B, g, .01, end, L.plaster, C); for (const u of [-1.1, 0, 1.1]) g.hole(o, 'window', u, H + .9, .03, Math.PI / 2, 1, 1.4, hex(0x8a5a40)); g.lathe(0, H + 3.2, .02, [[.001, 0], [.3, .02], [.3, .06], [.001, .08]], 12, RAW.paint, WHITE); for (const s of [-1, 1]) { g.bar([s * (w + .25), H - .35, .3], [s * (w - 1.05), H + 2.8, .3], .09, RAW.paint, hex(0x8a5a40), 4); g.bar([s * (w - 1.05), H + 2.8, .3], [0, H + 4.62, .3], .09, RAW.paint, hex(0x8a5a40), 4); } }
  for (const s of [-1, 1]) { run(B, e.g, [s * (w + .3), H - .4], [s * (w - 1.05), H + 2.8], .4, -D - .4, [s, .4], RAW.tile, RED); run(B, e.g, [s * (w - 1.05), H + 2.8], [0, H + 4.65], .4, -D - .4, [s * .5, 1], RAW.tile, RED); } chimney(e.g, 2.6, H + 2.6, -D * .6, hex(0x8a4436), .9, 2.7);
};
/** A house like a tower: two cream floors, a black hipped roof and a smaller one on top. */
const turret: Special = (B, b, p, f, hl, hw, o) => {
  const C = hex(0xd8d2a8), R = hex(0x33373b), H = 6.5, a = body(B, b, p, o, { floors: 2, F: 3.1, H, base: .5, foot: [RAW.panel, GREY], paint: () => [L.plaster, C], w: 1.2, hh: 1.5, step: 3.9, eave: hex(0x4a4d50), roof: [0x33373b, .55, 3.4] }), y = a.y + H + 1.9, q = rect(f, 0, 0, hl - 3.7, hw - 3.7); f.box(0, a.y + H + 1.7 - f.y, 0, (hl - 3.7) * 2, .9, (hw - 3.7) * 2, L.plaster, hex(0x4a4d50)); hipped(B, q, y + .6, .5, RAW.sheet, R, .7); chimney(f, hl * .5, a.y + H - f.y, hw * .45, hex(0x4a3a36), .9, 2.7); entry(B, a.side(0).g, 0, 0, 2.6, 1.5, 2.7, hex(0x4a4d50), GREY, true, 1, 1.1);
};

/** Tsentralnaya 18: a blue shop whose cut corner carries the doors and a sign with an arch. */
const crystal: Special = (B, b, p, _f, _hl, _hw, o) => {
  const BL = hex(0x6d8598), DK = hex(0x34587f), H = 3.7, a = body(B, b, p, o, { floors: 1, H, lift: .15, base: .3, foot: [RAW.panel, hex(0x4a5a6a)], top: DK, lines: (_i, _w, len) => [Array.from({ length: Math.round(len / 1.6) }, (_, k) => (k + 1) * 1.6 - len / 2), [2.75]], paint: (_u, h) => [h > 2.75 ? RAW.paint : L.panel, h > 2.75 ? DK : BL], wins: (i, len) => i === 3 ? [] : i === 2 || i === 4 ? rows(spread(len, 2.4, 1.2), 1, 1, .95, 1.5, 1.5) : rows(spread(len, 4, 1.4), 1, 1, 1.4, 1.2, 1) });
  for (let i = 0; i < p.length; i++) { const { g, len } = a.side(i); g.box(0, 2.75, .2, len + .3, .95, .45, RAW.paint, DK, true); } const { g } = a.side(3); for (const u of [-1.05, 1.05]) doors(B, g, u, .06, 1.2, 2.4, 1); stairs(g, 0, 0, 4.4, 1.5, RAW.panel, GREY);
  g.box(0, H - .1, .3, 3.9, 1, .3, RAW.paint, hex(0x1b1d22)); const n = 12; for (let i = 0; i < n; i++) { const t = i / n * Math.PI, q = (i + 1) / n * Math.PI; g.bar([Math.cos(t) * 1.9, H + .85 + Math.sin(t) * .8, .3], [Math.cos(q) * 1.9, H + .85 + Math.sin(q) * .8, .3], .07, RAW.paint, DK, 5); } sign('мінск крышталь', g, 0, H - .05, .47, 3.6, .9, 'МИНСК\nКРИСТАЛЛ', '#ffffff', '#1b1d22', .02, 120);
  for (const i of [2, 4]) { const s = a.side(i); s.g.box(0, H + .1, .25, 2.4, .5, .16, RAW.night, [1, .97, .9]); } cover('pave', rect(g, 0, 2.2, 5, 2));
};

/** Pavilions of the market: pale walls, wine-red low roofs, glass towards the lanes; fronts, colour, and boards with the side they hang on. */
const STALLS: Record<number, { front: number[]; tone: number; text: [side: number, at: number, name: string][] }> = {
  48186885: { front: [3, 2], tone: 0xe9e4d8, text: [[3, 0, 'SHISO ART']] }, 527645503: { front: [2, 3], tone: 0xece9e2, text: [[2, 0, 'МЕГАСТЕП']] }, 527645504: { front: [3, 2], tone: 0xd9a8a0, text: [[3, 0, 'miX']] }, 527645505: { front: [3], tone: 0xb8433c, text: [[3, 2.6, 'МАРКЕТ-КАФЕ'], [3, -3.8, 'ТАБАКЕРКА']] },
  1088979267: { front: [1, 3], tone: 0xc25046, text: [] }, 1088979268: { front: [0, 2], tone: 0xe9e6de, text: [] }, 1088979269: { front: [0, 3], tone: 0xe4b9ae, text: [] }, 1088979270: { front: [1, 3], tone: 0xece9e2, text: [] }, 1088979271: { front: [5, 0], tone: 0xe0ddd4, text: [[5, 0, 'ПОКЛЕВКА']] },
};
const stall: Special = (B, b, p, _f, _hl, _hw, o) => {
  const s = STALLS[b.id], H = 3.2, a = body(B, b, p, o, { floors: 1, H, lift: .15, base: .3, foot: [RAW.panel, GREY], eave: SNOW, roof: [0x6e2528, .3, 2], paint: () => [L.panel, hex(s.tone)], wins: (i, len) => s.front.includes(i) ? [] : rows(spread(len, 4.5, 1.5), 1, 1, 1.5, 1.2, .9) });
  for (const i of s.front) { const { g, len } = a.side(i), e = len / 2 - .4, n = Math.max(2, Math.round(e / .9)); if (len < 3) continue; const d = Math.min(1.5, e * .4); glazing(B, g, .05, [-e, -d, .75, 2.35], n >> 1, 1, WHITE, .07); glazing(B, g, .05, [d, e, .75, 2.35], n >> 1, 1, WHITE, .07); doors(B, g, 0, .06, Math.min(1.8, d * 1.6), 2.35, 2); g.box(0, 2.5, .4, len, .1, .9, RAW.sheet, WINE, true); cover('pave', rect(g, 0, 1.2, len / 2, 1.1)); }
  for (const [i, u, t] of s.text) sign('рынак ' + t, a.side(i).g, u, 2.62, .5, Math.min(4.6, t.length * .42 + .5), .5, t, '#ffffff', '#6e2528');
};
/** The shop beside No. 12: grey panels, a pale metal roof, a black board. */
const market: Special = (B, b, p, _f, _hl, _hw, o) => {
  const a = body(B, b, p, o, { floors: 1, H: 4, lift: .15, base: .35, foot: [RAW.panel, GREY], paint: () => [L.panel, hex(0xd5d6d4)], roof: [0xc3c8cc, .22, 5], wins: (i, len) => i === 1 || i === 3 ? rows(spread(len, 4, 1.4), 1, 1, 1.5, 1.3, 1) : [] }), DK = hex(0x25282b);
  for (const i of [2, 0]) { const { g, len } = a.side(i); g.box(0, 2.9, .2, len, .95, .4, RAW.paint, DK, true); glazing(B, g, .05, [-len / 2 + .6, -1.4, .5, 2.8], 5, 1, DK); glazing(B, g, .05, [1.4, len / 2 - .6, .5, 2.8], 5, 1, DK); doors(B, g, 0, .06, 2, 2.6, 2); stairs(g, 0, 0, 3.4, 1.5, RAW.panel, GREY); cover('pave', rect(g, 0, 1.5, len / 2, 1.4)); }
  sign('еўраопт маркет', a.side(2).g, -1.8, 3.05, .43, 7, .65, 'ЕВРООПТ MARKET', '#6cc04a'); const g = a.side(0).g; sign('міла', g, -7, 3.1, .43, 2.4, .55, 'МИЛА', '#ffffff'); sign('тры ласі', g, -2.6, 3.1, .43, 3.4, .5, 'ТРИ ЛОСЯ', '#f0c04a'); sign('востраў', g, 4.4, 3.1, .43, 7.4, .45, 'ОСТРОВ ЧИСТОТЫ И ВКУСА', '#ffffff');
};
/** The chemist's by the crossing: a low white pavilion under a dark brim, a round glass canopy at the door. */
const chemist: Special = (B, b, p, _f, _hl, _hw, o) => {
  const DK = hex(0x3a3032), a = body(B, b, p, o, { floors: 1, H: 3.4, lift: .2, base: .35, foot: [RAW.panel, GREY], top: DK, paint: () => [L.plaster, SNOW], wins: (i, len) => rows(spread(len, 2.7, 1).filter(u => i !== 2 || u < 3), 1, 1, 1.05, 1.3, 1.5) }), { g, len } = a.side(2), u = len / 2 - 2.4;
  for (let i = 0; i < 4; i++) { const s = a.side(i); s.g.box(0, 3, .25, s.len + .9, .5, .6, RAW.paint, DK, true); } doors(B, g, u, .06, 1.6, 2.4, 2); stairs(g, u, 0, 3, 1.6, RAW.panel, GREY); for (let i = 0; i < 9; i++) { const t = i / 9 * Math.PI, q = (i + 1) / 9 * Math.PI, m = (t + q) / 2; for (const k of [1, -1]) facet(B, [t, q].flatMap((e, j) => [0, 2.2].map(v => g.at(u + Math.cos(e) * 1.7, 2.75 + Math.sin(e) * .85, j ? 2.2 - v : v))), dirOf(g, Math.cos(m) * k, 0, Math.sin(m) * k), RAW.glass, [.42, .55, .62]); } for (const s of [-1, 1]) { g.bar([u + s * 1.65, 0, 2.1], [u + s * 1.65, 2.8, 2.1], .05, RAW.metal, STEEL); addTrunk(...g.P(u + s * 1.65, 2.1), .12); }
  for (const x of [-6.4, -4.2, -2]) { const q = g.P(x, 1.6); if (free(q)) thuja(B, q[0], q[1], 2.7, .2); } sign('мінфарм', g, -1.8, 3.02, .58, 6.4, .45, 'МИНСКАЯ ФАРМАЦИЯ', '#ffffff'); sign('аптэка 294', a.side(0).g, -1.8, 3.02, .58, 4.2, .45, 'АПТЕКА 294', '#ffffff'); cover('pave', rect(g, 0, 1.4, len / 2, 1.3));
};

export const AVENUE: Record<number, Special> = { 48186902: twelve, 443449858: price, 48186799: roadside, 920868646: grocery, 48186814: store, 48186805: pink, 48186795: mansard, 48186954: turret, 48186894: crystal, 527645506: market, 98867070: chemist, ...Object.fromEntries(Object.keys(STALLS).map(k => [k, stall])) };
