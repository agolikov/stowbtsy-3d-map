import { Builder, FRESH, L as RAW, V3, hex } from './core';
import { Bld, addTrunk, addWall, heightAt, onRoad, steps } from './world';
import { cap, hipped, outset } from './buildings';
import { Fr, Hole, P2, WHITE, Win, bench, dirOf, facet, frame, glazing, handrail, quilt, rect, rows, sideOf, spread, stairs, thuja, wall } from './shapes';
import { body, bush, entry, lamp, sign } from './public';
import { doors } from './schools';
import { cover } from './ground';
import { hang, words } from './letters';

/** The district hospital on Leninskaya. The fronts of the clinic, the two wards and the passage are after photographs; the infectious ward, the kitchen and the morgue are after the view from above. */
const L = { ...RAW, plaster: RAW.plaster + FRESH, brick: RAW.brick + FRESH, panel: RAW.panel + FRESH };
type Tone = [number, V3];
type Make = (B: Builder, b: Bld, p: P2[], f: Fr, hl: number, hw: number, o: Hole[]) => void;
const GREY = hex(0xa9a59b), MAROON = hex(0x6b2326), RAIL = hex(0x4a3a34), GLASS: V3 = [.12, .155, .2], free = (q: P2, m = .8) => !onRoad(q[0], q[1], m);
const tree = (B: Builder, g: Fr, u: number, v: number, H: number, k = .2) => { const q = g.P(u, v); if (free(q)) thuja(B, q[0], q[1], H, k); };
const near = (u: number, us: number[], r: number) => us.some(e => Math.abs(e - u) < r);

/** A small arched canopy of yellow plastic over a side door. */
function arched(B: Builder, g: Fr, u: number, w = 3, d = 1.6) {
  const c = hex(0xe0a23c), n = 10, at = (i: number, v: number): V3 => { const t = i / n * Math.PI; return g.at(u + Math.cos(t) * w / 2, 2.55 + Math.sin(t) * .62, v); };
  for (let i = 0; i < n; i++) for (const s of [1, -1]) facet(B, [at(i, 0), at(i + 1, 0), at(i + 1, d), at(i, d)], dirOf(g, Math.cos((i + .5) / n * Math.PI) * s, 0, s), RAW.paint, c);
  for (const v of [.05, d]) for (let i = 0; i < n; i++) { const a = i / n * Math.PI, e = (i + 1) / n * Math.PI; g.bar([u + Math.cos(a) * w / 2, 2.55 + Math.sin(a) * .62, v], [u + Math.cos(e) * w / 2, 2.55 + Math.sin(e) * .62, v], .03, RAW.metal, RAIL, 5); } for (const s of [-1, 1]) { g.bar([u + s * w / 2, 2.55, 0], [u + s * w / 2, 2.55, d], .03, RAW.metal, RAIL, 5); g.bar([u + s * w / 2, 1.9, 0], [u + s * w / 2, 2.55, d], .03, RAW.metal, RAIL, 5); }
  doors(B, g, u, .06, 1.5, 2.3, 2); const k = stairs(g, u, 0, w, 1.5, RAW.panel, GREY); if (k > 1) for (const s of [-1, 1]) handrail(g, [u + s * (w / 2 - .1), 0, 1.5], [u + s * (w / 2 - .1), -k * .16, 1.5 + k * .15], RAIL);
}

/** The clinic: four floors of panels a hundred metres long; the children's department has a terrace and a wide canopy, the adults' door a narrow one. */
const clinic: Make = (B, b, p0, _f, _hl, _hw, o) => {
  const p: P2[] = [p0[0], p0[2], p0[3], p0[5]], F = 3.05, FRONT = 2, KIDS = -33.5, ADULT = 29.4, SMALL = [-18.6, 0], STAIR = [-21.6, 15.2], WALLC = hex(0xd3cfc0), LOW = hex(0xd3c0a8), BANDC = hex(0xcbb595), STRIPE = hex(0xbfa98a);
  const at = (len: number) => spread(len, 3, 1.1), bandAt = (u: number) => u < -23.4 || Math.abs(u - ADULT) < 9, lift = 31.35 - b.y1;
  const front = (len: number): Win[] => { const us = at(len).filter(u => !near(u, STAIR, 1.7)); return [...rows(us, 4, F, 1.15, 1.85, 1.6).filter(w => w[1] > 2 || !(Math.abs(w[0] - KIDS) < 6.5 || near(w[0], SMALL, 1.8) || Math.abs(w[0] - ADULT) < 3.4)), ...STAIR.flatMap(u => [2.7, 5.75, 8.8].map(h => [u, h, 1.7, .75] as Win))]; };
  const a = body(B, b, p, o, { floors: 4, F, H: 4 * F + 1.35, lift, base: .3, foot: [RAW.panel, hex(0x8d877d)], top: hex(0x55504b), sill: 1.15, w: 1.85, hh: 1.6, step: 3, wins: (i, len) => i === FRONT ? front(len) : null, lines: (_i, _w, len) => [[-23.4, ADULT - 9, ADULT + 9].filter(u => Math.abs(u) < len / 2), [F, ...[1, 2, 3].flatMap(k => [k * F - .25, k * F + 1.05]), 4 * F + .28, 4 * F + .42]],
    paint: (u, h, i) => { if (h < F - .25) return [L.plaster, LOW]; if (h > 4 * F + .28 && h < 4 * F + .42) return [L.panel, STRIPE]; if (i === FRONT && bandAt(u)) for (let k = 1; k < 4; k++) if (h > k * F - .25 && h < k * F + 1.05) return [L.panel, BANDC]; return [L.panel, WALLC]; } });
  const { g, len } = a.side(FRONT), e = len / 2; for (const u of at(len)) g.box(u + 1.5, 4 * F + .45, .01, .5, .2, .03, RAW.plain, [.16, .16, .16]);
  for (let u = -e + 3; u < e; u += 6) { g.box(u, a.H + .2, .12, .34, .3, .22, RAW.metal, hex(0x3c3f42), true); g.box(u, a.H + .18, .24, .26, .2, .02, RAW.night, [1, .96, .88]); }
  for (const [u, v] of [[-30, -8], [-6, -8], [22, -8]]) { g.box(u, a.H, v, 4.2, 2.4, 3.4, L.brick, hex(0xb9b2a4)); g.box(u, a.H + 2.4, v, 4.6, .16, 3.8, RAW.panel, GREY, true); }
  // the children's department: a terrace faced with brown tiles, a canopy as wide as ten windows on four posts
  { const W = 10, D = 4.4, T = hex(0x7c5a48), low = Math.min(heightAt(...g.P(KIDS - W, D)), heightAt(...g.P(KIDS + W, D))) - .5 - a.y, n = stairs(g, KIDS, D - .3, 4.2, .3, RAW.panel, GREY), d = dirOf(g, 0, 1), s = g.P(KIDS, 0);
    g.box(KIDS, low, D / 2, W * 2, -low - .02, D, RAW.tiles, T); g.box(KIDS, -.04, D / 2, W * 2 + .1, .06, D + .1, RAW.panel, hex(0xb7ada0), true); steps.push({ x: s[0], z: s[1], ux: d[0], uz: d[2], w: W, y: a.y + .02, l: D, f: 0 });
    glazing(B, g, .06, [KIDS - 3.6, KIDS + 3.6, .02, 2.75], 8, 1, WHITE, .08, GLASS); g.box(KIDS, 2.12, .1, 7.2, .1, .1, RAW.paint, WHITE, true); g.box(KIDS, .02, .1, 7.2, .5, .06, RAW.paint, WHITE); for (const s2 of [-1, 1]) { doors(B, g, KIDS + s2 * 8.4, .06, 1.1, 2.3, 1); glazing(B, g, .06, [KIDS + s2 * 5.9 - 1.3, KIDS + s2 * 5.9 + 1.3, 1, 2.7], 3, 1, WHITE); }
    g.box(KIDS, 2.95, 1.6, W * 2 + .4, 1.05, 3.2, RAW.panel, hex(0xbdb7ab), true); g.box(KIDS, 3.98, 1.62, W * 2 + .6, .08, 3.36, RAW.sheet, hex(0x6a645c), true); for (const u of [-9, -3, 3, 9]) { g.box(KIDS + u, 0, 2.9, .34, 2.95, .34, RAW.panel, hex(0xa89f92)); g.bar([KIDS + u, 2.2, 2.9], [KIDS + u, 2.95, 1.9], .07, RAW.paint, hex(0xa89f92), 5); addTrunk(...g.P(KIDS + u, 2.9), .22); lamp(g, KIDS + u * .8 + (u < 0 ? 1 : -1), 2.95, 1.6); }
    sign('дзіцячая паліклініка', g, KIDS, 3.4, 3.23, 17.5, .55, 'ПЕДИАТРИЧЕСКОЕ ОТДЕЛЕНИЕ ПОЛИКЛИНИКИ', '#f6f1ea', '#6b2326', .02, 62); sign('црб 1', g, KIDS, 3.03, 3.23, 9, .34, 'УЗ «СТОЛБЦОВСКАЯ ЦРБ»', '#f6f1ea', '#6b2326', .02, 70);
    for (const s2 of [-1, 1]) { handrail(g, [KIDS + s2 * 2.1, 0, D], [KIDS + s2 * 2.1, -n * .16, D + n * .15], RAIL); handrail(g, [KIDS + s2 * 2.2, 0, D - .1], [KIDS + s2 * (W - .1), 0, D - .1], RAIL, 7); addWall(...g.P(KIDS + s2 * 2.2, D), ...g.P(KIDS + s2 * W, D), a.y + .9); handrail(g, [KIDS + s2 * (W - .1), 0, .2], [KIDS + s2 * (W - .1), 0, D - .1], RAIL, 3); addWall(...g.P(KIDS + s2 * W, 0), ...g.P(KIDS + s2 * W, D), a.y + .9);
      for (let i = 0; i < 4; i++) { const u = KIDS + s2 * (3.6 + i * 1.7); bush(B, g.P(u, D + 1.1), .62 + (i & 1) * .12, hex(0x4d7438)); } bench(B, ...g.P(KIDS + s2 * 4.4, D + 7), g.a + (s2 > 0 ? Math.PI / 2 : -Math.PI / 2), hex(0x8a5a36), hex(0x33373a)); }
    cover('red', rect(g, KIDS, D + 6.2, 2.7, 4.6)); }
  for (const u of SMALL) { arched(B, g, u); cover('pave', rect(g, u, 5, .9, 3.2)); }
  // the adults' door between thujas
  { const n = entry(B, g, ADULT, 0, 5.4, 3, 2.95, hex(0xc3bdb1), hex(0x86634f), true, 4, 3); g.box(ADULT, 3.25, 2.96, 5.4, .75, .1, RAW.paint, MAROON, true); sign('паліклініка', g, ADULT, 3.58, 3.02, 4.6, .36, 'ПОЛИКЛИНИКА', '#f6f1ea', '', .03, 90); sign('црб 2', g, ADULT, 3.29, 3.02, 3.9, .24, 'УЗ «СТОЛБЦОВСКАЯ ЦРБ»', '#f6f1ea', '', .03, 100); lamp(g, ADULT, 2.95, 1.6); for (const s of [-1, 1]) { tree(B, g, ADULT + s * 4.6, 3, 7.5, .15); tree(B, g, ADULT + s * 6.6, 2.4, 5, .17); } cover('pave', rect(g, ADULT, 7 + n * .15, 2.2, 4)); }
  for (const u of [-46.5, -14, -8, 8, 13, 41, 46]) tree(B, g, u, 5, 3.4 + (Math.abs(u) % 5) * .5, .19); for (const u of [-11, 4.6, 18.5, 43.5]) bush(B, g.P(u, 3.6), .7);
};

/** The surgical ward: brick under a red metal roof, an attic in the middle, a blind bay at the end; the casualty door is by the arch. */
const surgical: Make = (B, b, p0, _f, _hl, _hw, o) => {
  const p: P2[] = [p0[0], p0[1], p0[2], p0[4], p0[5], p0[7]], BR = hex(0xbcab9d), LT = hex(0xcfc6b6), F = 3.25, a = body(B, b, p, o, { floors: 3, F, lift: .1, step: 2.9, w: 1.5, hh: 1.75, eave: hex(0xe6e2d8), roof: [0x9a3a2c, .5, 6.6], foot: [RAW.panel, hex(0x8a847b)], lines: (_i, _w, len) => [[-len / 2 + 3.2, len / 2 - 3.2], []], wins: (i, len) => i === 3 ? rows([-3.6, 3.6], 3, F, 1.15, 1.5, 1.75).filter(w => w[1] > 2) : len > 40 ? rows(spread(len, 2.9, 3.6), 3, F, 1.15, 1.5, 1.75) : null, paint: (u, _h, _i, len) => [L.brick, len > 40 && Math.abs(u) > len / 2 - 3.2 ? LT : BR] });
  for (const i of [2, 4]) { const { g, len } = a.side(i), u = i === 2 ? len * .08 : -len * .08; g.box(u, a.H - .2, -1.6, 7.4, 3, 3.6, L.brick, BR); for (const s of [-1.7, 1.7]) { g.box(u + s, a.H + .75, .22, 1.5, 1.45, .04, RAW.paint, WHITE, true); g.box(u + s, a.H + .85, .25, 1.3, 1.25, .02, RAW.hall, GLASS, true); g.box(u + s, a.H + .85, .27, .06, 1.25, .02, RAW.paint, WHITE, true); } const P: P2[] = [g.P(u - 4, 1), g.P(u - 4, -4), g.P(u + 4, -4), g.P(u + 4, 1)]; hipped(B, P.reverse(), a.y + a.H + 2.8, .42, RAW.sheet, hex(0x9a3a2c), .3, 3); }
  const g = a.side(3).g; entry(B, g, 0, 0, 5, 3.4, 2.9, hex(0xd9d4c8), GREY, true, 3, 2.7); sign('прыёмнае', g, 0, 3.0, 3.44, 4.4, .42, 'ПРИЁМНОЕ ОТДЕЛЕНИЕ', '#b3261e', '#f3efe4', .02, 100); g.box(-3.4, 3.4, .2, .5, .5, .1, RAW.paint, WHITE, true); g.box(-3.4, 3.58, .27, .4, .13, .03, RAW.night, hex(0xd8262b), true); g.box(-3.4, 3.44, .27, .13, .4, .03, RAW.night, hex(0xd8262b), true);
};

/** The therapeutic ward: five floors of yellow panels and a stair tower of grey brick. */
const therapeutic: Make = (B, b, p, _f, _hl, _hw, o) => {
  const F = 3.05, YE = hex(0xd9c78a), DK = hex(0x5a2f2c), GB = hex(0xb9b6ad), a = body(B, b, p, o, { floors: 5, F, H: 5 * F + 1.2, lift: .1, base: .7, step: 2.95, w: 1.8, hh: 1.6, sill: 1.25, foot: [RAW.panel, DK], top: DK, lines: () => [[], [5 * F + .35, 5 * F + .8, ...[1, 2, 3, 4].map(k => k * F)]], wins: (i, len) => i === 2 || i === 3 ? [] : i === 4 ? rows(spread(len, 2.95, 1).filter(u => u < 6), 5, F, 1.25, 1.8, 1.6).filter(w => w[1] > 2 || w[0] < -4 || w[0] > 2) : null, paint: (_u, h) => h > 5 * F + .35 && h < 5 * F + .8 ? [L.plaster, DK] : [L.panel, YE] });
  // the stair tower fills the inner corner; its wall towards the yard is round
  { const { g, len } = a.side(3), n = 7, R = 2.6; g.box(0, b.y - .8 - a.y, .1, len, a.H + 1.6 + a.y - b.y, 1.2, L.brick, GB); const q: P2[] = Array.from({ length: n + 1 }, (_, i) => { const t = i / n * Math.PI; return [Math.cos(t) * R, .6 + Math.sin(t) * 1.5]; }); for (let i = 0; i < n; i++) { const c = q[i], d = q[i + 1], w = Math.hypot(c[0] - d[0], c[1] - d[1]); facet(B, [g.at(c[0], -1.2, c[1]), g.at(d[0], -1.2, d[1]), g.at(d[0], a.H + .8, d[1]), g.at(c[0], a.H + .8, c[1])], dirOf(g, c[0] + d[0], c[1] + d[1] - 1.2), L.brick, GB, [[i * w, 0], [i * w + w, 0], [i * w + w, a.H + 2], [i * w, a.H + 2]]); } facet(B, q.map(e => g.at(e[0], a.H + .8, e[1])), [0, 1, 0], RAW.bitumen, [.5, .51, .52]); for (let k = 0; k < 5; k++) g.box(0, 2.4 + k * F, 2.04, 1, .9, .16, RAW.paint, WHITE, true), g.box(0, 2.48 + k * F, 2.1, .84, .74, .08, RAW.hall, GLASS, true); addTrunk(...g.P(0, 1), 1.6); }
  const { g } = a.side(4); entry(B, g, -.6, 0, 3.6, 2, 2.8, WHITE, GREY, true, 2, 1.7); hang('тэрапія', g.at(-2.6, 1.5, .04), g.yaw, .8, .55, words('ТЕРАПЕВТИЧЕСКОЕ\nОТДЕЛЕНИЕ', '#f6f1ea', '#6b2326'), .02, 120); const r = a.side(5).g; r.box(-2, a.H, -10, 6, 2.6, 4.5, L.brick, GB); r.box(-2, a.H + 2.6, -10, 6.4, .16, 4.9, RAW.panel, GREY, true);
  // a girl of white stone on a boulder, on the grass by the wall
  { const s = a.side(0).g, q = s.P(-8, 3.6), y = heightAt(...q), W = hex(0xe9e6de); if (free(q)) { const t = frame(B, q[0], q[1], s.a, y); t.lathe(0, -.2, 0, [[.9, 0], [.85, .5], [.5, .85], [.001, .95]], 8, RAW.panel, GREY); t.lathe(0, .85, 0, [[.34, 0], [.36, .2], [.2, .5], [.24, .85], [.1, 1], [.001, 1.02]], 10, RAW.plaster, W); t.lathe(0, 1.85, 0, [[.001, 0], [.13, .06], [.15, .18], [.1, .3], [.001, .34]], 10, RAW.plaster, W); for (const e of [-.12, .12]) { t.bar([e, 1.0, .2], [e, .95, .62], .1, RAW.plaster, W, 7); t.bar([e, .95, .62], [e, .42, .7], .075, RAW.plaster, W, 7); } t.bar([.24, 1.62, 0], [.2, 1.2, .3], .06, RAW.plaster, W, 6); t.bar([-.24, 1.62, 0], [-.4, 1.0, -.1], .06, RAW.plaster, W, 6); addTrunk(q[0], q[1], .9); } }
};

/** The passage at the level of the second floor, on brick piers; people and cars go beneath it. */
const passage: Make = (B, b, p, _f, _hl, _hw, o) => {
  const YE = hex(0xcfc3a2), RB = hex(0x9a4f3c), y = b.y1 + .1, H0 = 3.1, H1 = 6.7; p.forEach((_, i) => { const { g, len } = sideOf(B, p, i, y), e = len / 2, long = len > 20, w = long ? rows(spread(len, 2.9, 1.5), 1, 4, 4.5, 1.1, 1.1) : []; quilt(B, g, long ? o : null, 0, [-e, e, H0, H1], w, [], [3.9], (_u, h) => h < 3.9 ? [L.plaster, WHITE] : [L.brick, YE]); const low = b.y - .8 - y; wall(B, g, null, -.35, [-e, e, low, H0], L.plaster, hex(0xc8c0ae), long ? spread(len, 5.8, 3).map(u => [u, 1.1, 2, 1.5] as Win) : [], .12); if (long) for (const u of spread(len, 5.8, .2)) { g.box(u + 2.9 > e ? e - .4 : u + 2.9, low, .06, .7, H1 - low - .1, .5, L.brick, RB); } g.box(0, H1 - .05, 0, len + .2, .3, .3, RAW.paint, hex(0x6d6a66), true); });
  cap(B, outset(p, -.05), y + H1, RAW.bitumen, [.5, .51, .52]); const { g } = sideOf(B, p, 1, y); doors(B, g, 6, -.28, 1.4, 2.3, 2); hang('аптэка', g.at(6, 2.5, -.3), g.yaw, 2.4, .42, words('АПТЕКА', '#ffffff', '#2f7a4a'), .02, 100); stairs(g, 6, -.35, 2.4, 1.2, RAW.panel, GREY);
};

/** The wards and services behind, plain and flat. */
const plain = (wallC: number, floors: number, form: { roof?: number; brick?: boolean; dr?: number; step?: number } = {}): Make => (B, b, p, _f, _hl, _hw, o) => {
  const a = body(B, b, p, o, { floors, F: 3.2, lift: .15, step: form.step ?? 3, w: 1.5, hh: 1.6, top: hex(0x77797b), roof: form.roof ? [form.roof, .4, 6] : undefined, paint: () => [form.brick ? L.brick : L.panel, hex(wallC)] });
  const i = form.dr ?? 0, { g } = a.side(i); entry(B, g, 0, 0, 2.6, 1.6, 2.75, WHITE, GREY, false, 2, 1.5);
};

export const HOSPITAL: Record<number, Make> = { 1596064719: clinic, 1596062273: surgical, 48187049: therapeutic, 1596062274: passage, 48187497: plain(0xc9c5ba, 2, { dr: 3 }), 556474396: plain(0xc6beb0, 1, { brick: true, dr: 5 }), 48187588: plain(0xd2ccbd, 1, { brick: true, dr: 3 }) };
