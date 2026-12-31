import { Builder, FRESH, L as RAW, V3, hash2, hex } from './core';
import { Bld, W, addTrunk, addWall, fell, heightAt, insideOf, nearestWay, node, onRoad } from './world';
import { boxOf, Fr, Hole, P2, WHITE, bench, dirOf, facet, frame, glazing, rect, rows, sideOf, spread, stairs, thuja, wall, Win } from './shapes';
import { body, bush, entry, gable, lamp, sign } from './public';
import { doors } from './schools';
import { cover, stripe } from './ground';
import { BAYS, ZEBRAS } from './facts';
import { hang } from './letters';
import { flowers, mastak, pizza } from './corner';

/** Kozlova, Magistralnaya and Leninskaya: the houses seen in photographs, the kiosks, the kindergartens, and the paving round every house. */
const L = { ...RAW, plaster: RAW.plaster + FRESH, brick: RAW.brick + FRESH }, GLASS: V3 = [.12, .155, .2], STEEL: V3 = [.66, .68, .7], GREY = hex(0xa9a59b), IRON = hex(0x2a2c2e), WOOD = hex(0xb98a56);
const free = (q: P2, m = .8) => !onRoad(q[0], q[1], m) && insideOf(q[0], q[1]) < 0;
type Special = (B: Builder, b: Bld, p: P2[], f: Fr, hl: number, hw: number, o: Hole[]) => void;
/** Thujas along a wall, where there is room for them. */
const green = (B: Builder, g: Fr, us: number[], v: number, H: number) => { for (const u of us) { const q = g.P(u, v); if (free(q)) thuja(B, q[0], q[1], H * (.85 + hash2(u, v) * .3), .2); } };

// ---------------------------------------------------------------- Kozlova

/** Belgosstrakh, Kozlova 25: two floors of pale mint, a gabled bay with a round window in the middle, a dark roof. */
const insurance: Special = (B, b, p, _f, _hl, _hw, o) => {
  const SN = hex(0xdcefe4), G = hex(0xcfe6d9), R = 0x3a3a3c, a = body(B, b, p, o, { floors: 2, F: 3.2, step: 2.6, w: 1.4, hh: 1.6, foot: [L.panel, hex(0x7d7f80)], eave: WHITE, roof: [R, .55, 4], lines: () => [[], [3.05, 3.35]], paint: (_u, h) => [L.plaster, h > 3.05 && h < 3.35 ? G : SN], wins: (i, len) => i === 0 ? rows(spread(len, 2.6, .9).filter(u => Math.abs(u) > 3.6), 2, 3.2, 1.15, 1.4, 1.6) : null }), g = a.side(0).g;
  g.box(0, b.y - .8 - a.y, .4, 6.6, .8 + a.y - b.y + .4, 1, L.panel, hex(0x7d7f80)); wall(B, g, o, .9, [-3.3, 3.3, .4, a.H + .3], L.plaster, G, rows([-1.9, 0, 1.9], 1, 1, 4.3, 1.3, 1.7)); for (const s of [-1, 1]) facet(B, [g.at(s * 3.3, .4, 0), g.at(s * 3.3, .4, .9), g.at(s * 3.3, a.H + .3, .9), g.at(s * 3.3, a.H + .3, 0)], dirOf(g, s, 0), L.plaster, G);
  gable(B, g, 0, .9, 3.6, a.H + .3, 2.2, false, G, hex(R), 6); entry(B, g, 0, .9, 3.6, 1.8, 3, hex(R), GREY, true); sign('белдзяржстрах', g, 0, 3.32, 2.76, 3.4, .5, 'БЕЛГОССТРАХ', '#1f7a4a', '#f4f4f0'); sign('белдзяржстрах2', g, .3, a.H + .32, .96, 4.6, .5, 'БЕЛГОССТРАХ', '#2a5fa8'); { const c: P2 = [0, a.H + 1.35]; for (let i = 0; i < 14; i++) { const q = (k: number): P2 => [c[0] + Math.cos(k / 14 * 6.2832) * .36, c[1] + Math.sin(k / 14 * 6.2832) * .36], [m, n] = [q(i), q(i + 1)]; facet(B, [g.at(...c, .94), g.at(...m, .94), g.at(...n, .94)], dirOf(g, 0, 1), RAW.glass, GLASS); g.bar([...m, .96], [...n, .96], .04, RAW.paint, WHITE, 4); } } green(B, g, [-13, -10.4, -7.8, -5.2, 5.2, 7.8, 10.4, 13], 2.2, 2.2); cover('pave', rect(g, 0, 6, 2, 5));
};
/** A roof over the first rectangle of an outline: `turn` 0 with the ridge along it, 1 across it. */
const ridge = (B: Builder, b: Bld, y: number, pitch: number, turn: number, c: V3, gl: number, gc: V3, hip = 0, l: number = RAW.sheet) => { const [x, z, hl, hw, a] = boxOf(Array.from({ length: b.p.length / 2 }, (_, i): P2 => [b.p[2 * i] / 100, b.p[2 * i + 1] / 100])); frame(B, x, z, turn ? a - Math.PI / 2 : a, y).roof(0, 0, turn ? hw : hl, turn ? hl : hw, .22, pitch, .55, l, c, gl, gc, hip); };
/** Offices, Kozlova 8: three floors of orange and white, tall windows in brown frames at both ends, a clipped gable to the street. */
const offices: Special = (B, b, p, _f, _hl, _hw, o) => {
  const OR = hex(0xe2b492), SN = hex(0xf0f0ee), BR = hex(0x6a4a3c), DK = hex(0x3c444a), fine = Array.from({ length: 44 }, (_, k) => .4 + k * .2);
  const a = body(B, b, p, o, { floors: 3, F: 2.85, H: 8.8, foot: [L.panel, hex(0x8a8884)], top: DK, frame: BR, wins: (i, len) => i === 0 ? [...rows([-5.1, 5.1], 3, 2.85, .8, 1.8, 2), ...rows([-.4], 3, 2.85, 1.15, 1.1, 1.4)] as Win[] : i === 2 ? rows(spread(len, 2.8, 1), 3, 2.85, 1.1, 1.4, 1.5) : [],
    lines: (i, _w, len) => i === 0 ? [[-6.2, -4, -3.4, -2.2, -1.1, .8, 3.4, 4, 6.2], fine] : i === 2 ? [[], []] : [[-len / 2 + 1.1, -2.6, 1.6, len / 2 - 1.1], fine],
    paint: (u, h, i, len) => { const m = Math.abs(u), bars = Math.floor(h / .4) % 2 === 0; if (i === 2) return [L.plaster, OR]; if (i !== 0) return [L.plaster, m > len / 2 - 1.1 ? SN : u > -2.6 && u < 1.6 ? h < 5 || h < 7 && bars ? SN : OR : OR]; return [L.plaster, m > 6.2 || m > 3.4 && m < 4 ? SN : m >= 4 ? BR : u > -2.2 && u < .8 ? u < -1.1 && h % 2.85 > 1.15 && bars ? OR : SN : OR]; } }), g = a.side(0).g;
  ridge(B, b, a.y + a.H, .5, 1, DK, L.plaster, OR, .45, RAW.tile); a.side(1).g.box(2.6, a.H + .6, -2.4, 1.1, 2.6, .9, RAW.sheet, hex(0x2e3336)); green(B, g, [-6.4, -4.9, -3.4, 3.4, 4.9, 6.4], 2.3, 2);
};
/** Kozlova 15: white brick under a dark hipped roof, the corner to the north closed in with blue boards. */
const blue: Special = (B, b, p, _f, _hl, _hw, o) => {
  const BL = hex(0x3f7cc0); body(B, b, p, o, { floors: 2, F: 2.8, w: 1.35, hh: 1.45, sill: 1, step: 2.9, foot: [L.panel, hex(0x8b8985)], roof: [0x3a3c44, .5], wins: (i, len) => i === 3 ? [[-len / 2 + 1.7, 3.9, 2.5, 1.5], [-len / 2 + 1.7, 1.1, 1.3, 1.4], [len / 2 - 1.8, 1, 1.3, 1.4], [len / 2 - 1.8, 3.8, 1.3, 1.4]] : null, lines: (_i, _w, len) => [[-len / 2 + 3.3, len / 2 - 3.2], [2.7]],
    paint: (u, h, i, len) => i === 3 && u < -len / 2 + 3.3 || i === 0 && u > len / 2 - 3.2 && h < 2.7 ? [RAW.siding + FRESH, BL] : [RAW.white + FRESH, hex(0xdcd8cc)] });
};
/** Kozlova 19: white plaster on a grey foot, a steep dark roof with a second gable to the street. */
const crossed: Special = (B, b, p, _f, hl, hw, o) => {
  const SN = hex(0xf0f0ee), DK = hex(0x55575a), a = body(B, b, p, o, { floors: 1, F: 3, H: 3.2, lift: .9, w: 1.4, hh: 1.45, sill: 1, foot: [L.panel, hex(0x5a5c60)], top: DK, paint: () => [L.plaster, SN] }), g = a.side(0).g, G = RAW.siding + FRESH;
  ridge(B, b, a.y + a.H, .9, 0, DK, G, SN, 0, RAW.wave); const d = hw / 2 + .05, q = g.P(0, -d); frame(B, q[0], q[1], g.a + Math.PI / 2, a.y + a.H).roof(0, 0, d + .1, 3.4, .22, .9, .4, RAW.wave, DK, G, SN);
  g.hole(o, 'window', 0, a.H + 1, .14, Math.PI / 2, 1.5, 1.35, WHITE); for (const i of [1, 3]) a.side(i).g.hole(o, 'window', 0, a.H + 1.1, .05, Math.PI / 2, 1.3, 1.3, WHITE); if (hl > 5) g.box(4.4, -.1, .5, 2.6, .12, 1, RAW.panel, GREY, true); for (const u of [3.2, 4.4, 5.6]) g.box(u, 0, .95, .05, .95, .05, RAW.metal, IRON); g.box(4.4, .95, .95, 2.6, .05, .06, RAW.metal, IRON);
};
/** The energy inspection, Kozlova 3A: white above a rose basement, a red arched canopy over the steps. */
const energy: Special = (B, b, p, _f, _hl, _hw, o) => {
  const RED = hex(0xb8322a), a = body(B, b, p, o, { floors: 2, F: 3.2, lift: 1.1, step: 2.5, w: 1.4, hh: 1.6, foot: [L.panel, hex(0xa67f72)], eave: WHITE, roof: [0x7a2f2a, .5, 4], paint: () => [L.plaster, hex(0xf3f2ec)], wins: (i, len) => i === 0 ? rows(spread(len, 2.5, .9), 2, 3.2, 1.05, 1.4, 1.6).filter(w => w[1] > 3 || Math.abs(w[0]) > 1.4) : null }), g = a.side(0).g;
  entry(B, g, 0, 0, 2.8, 1.7, 2.75, RED, GREY); for (let i = 0; i < 10; i++) { const P = (k: number, v: number): V3 => { const t = k / 10 * Math.PI; return g.at(Math.cos(t) * 1.6, 3.05 + Math.sin(t) * .75, v); }, t = (i + .5) / 10 * Math.PI; facet(B, [P(i, 0), P(i + 1, 0), P(i + 1, 2), P(i, 2)], dirOf(g, Math.cos(t), 0, Math.sin(t)), RAW.sheet, RED); }
  sign('энерганагляд', g, 0, 5.98, .04, 8, .36, 'ГОСЭНЕРГОГАЗНАДЗОР', '#b8322a'); green(B, g, [-5.5, -3.4, 3.4, 5.5], 2.4, 2.4); cover('pave', rect(g, 0, 6.5, 1.4, 5));
};
/** The Snou shop: white brick with the black patches of a cow on the side of the street, a red roof with gables. */
const cow: Special = (B, b, p, _f, _hl, _hw, o) => {
  const BR = hex(0x6d3428), RD = hex(0x8a3436), spots = Array.from({ length: 9 }, (_, i) => [-6.4 + i * 1.6 + hash2(i, 1) * .8, .9 + hash2(i, 2) * 2.1, .35 + hash2(i, 3) * .55, .3 + hash2(i, 4) * .35]), at = (u: number, h: number) => spots.some(([x, y, a, c]) => ((u - x) / a) ** 2 + ((h - y) / c) ** 2 < 1 + .35 * Math.sin(u * 5 + h * 3));
  const a = body(B, b, p, o, { floors: 1, F: 3.3, H: 3.5, step: 3.2, w: 1.5, hh: 1.4, foot: [L.panel, BR], top: RD, lines: (_i, _w, len) => [Array.from({ length: Math.ceil(len / .22) }, (_, k) => -len / 2 + k * .22), Array.from({ length: 15 }, (_, k) => .4 + k * .21)], paint: (u, h, i) => [i === 3 ? L.plaster : RAW.brick + FRESH, i === 2 && at(u, h) ? hex(0x1e1d1c) : i === 3 ? hex(0xb9b8b4) : hex(0xf2f1ec)], wins: (i, len) => i === 2 ? [[-4.6, 1.1, 1.6, 1.4], [4.6, 1.1, 1.6, 1.4]] : len > 10 ? null : [] }), g = a.side(2).g; ridge(B, b, a.y + a.H, .46, 0, RD, RAW.brick + FRESH, hex(0xe6e4de));
  g.box(0, 2.72, .1, 5.6, .8, .16, RAW.paint, BR, true); sign('сноў', g, 0, 2.8, .2, 3, .62, 'СНОВ', '#ffffff'); doors(B, g, 0, .05, 1.7, 2.3, 2); stairs(g, 0, 0, 3, 1.3, RAW.panel, GREY); cover('pave', rect(g, 0, 4, 5, 4)); benchBy(B, g, 4, 2.2);
};
/** Sakharok: white over a pale blue band, under a blue roof with gables, its name on the gable and on the roof. */
const sugar: Special = (B, b, p, _f, _hl, _hw, o) => {
  const BL = hex(0x3f86c8), a = body(B, b, p, o, { floors: 1, F: 3.4, H: 3.6, step: 3.2, w: 1.5, hh: 1.4, foot: [L.panel, hex(0x5f86b8)], top: BL, lines: () => [[], [.75, 1.05]], paint: (_u, h) => [L.plaster, h > .75 && h < 1.05 ? hex(0xa9c8e4) : hex(0xf1f3f4)], wins: (i) => i === 2 || i === 3 ? [] : null }), g = a.side(2).g, n = a.side(3).g;
  ridge(B, b, a.y + a.H, .33, 0, hex(0x2f62b4), L.plaster, hex(0xf1f3f4)); a.side(0).g.box(-2, a.H, -3.2, 1.3, 2, .9, RAW.sheet, hex(0x2f62b4)); glazing(B, g, .05, [4.6, 8.6, .35, 2.9], 3, 2, WHITE, .1, GLASS);
  hang('цукарок-шчыт', n.at(0, 1.5, .06), n.yaw, 5, 2.6, (k, w, h) => { k.fillStyle = '#d9a23a'; k.beginPath(); for (let i = 0; i < 6; i++) k.lineTo(w * .5 + Math.cos(i * 1.0472 + .5236) * h * .2, h * .22 + Math.sin(i * 1.0472 + .5236) * h * .2); k.fill(); k.fillStyle = '#6a4a34'; k.textAlign = 'center'; k.font = `italic 800 ${h * .34}px "Onest Variable", sans-serif`; k.fillText('Сахарок', w / 2, h * .8); }, .03, 110);
  const food: [string, string, string][] = [['#c8553d', '#f6e6c4', 'ТОРТЫ'], ['#e0a13a', '#fff6da', 'ВЫПЕЧКА']]; food.forEach(([c, bg, t], i) => { const u = [-6.2, 3.1][i]; hang('цукар' + i, g.at(u, .95, .06), g.yaw, 1.8, 1.75, (k, w, h) => { k.fillStyle = bg; k.fillRect(0, 0, w, h); k.fillStyle = c; for (let j = 0; j < 7; j++) { k.beginPath(); k.arc(w * (.2 + j % 4 * .2 + (j > 3 ? .1 : 0)), h * (j > 3 ? .3 : .5), w * .1, 0, 7); k.fill(); } k.font = `800 ${h * .17}px "Onest Variable", sans-serif`; k.textAlign = 'center'; k.fillText(t, w / 2, h * .88); }, .03, 70); });
  doors(B, g, 0, .05, 1.7, 2.3, 2); g.box(0, 2.55, .8, 4.4, .16, 1.6, RAW.paint, BL, true); for (const s of [-1, 1]) g.bar([s * 1.5, 3.3, .02], [s * 1.5, 2.7, 1.5], .03, RAW.metal, STEEL); g.box(0, a.H + 1.02, -1.5, 5, .07, .07, RAW.metal, STEEL, true); for (const s of [-2, 2]) g.box(s, a.H + .3, -1.5, .07, .8, .07, RAW.metal, STEEL); hang('цукарок', g.at(0, a.H + 1.05, -1.5), g.yaw, 5.2, 1.2, (k, w, h) => { k.fillStyle = '#e8eef4'; k.textAlign = 'center'; k.font = `italic 800 ${h * .62}px "Onest Variable", sans-serif`; k.fillText('Сахарок', w / 2, h * .58); k.font = `800 ${h * .24}px "Onest Variable", sans-serif`; k.fillText('МАГАЗИН', w / 2, h * .92); }, .05, 110);
  stairs(g, 0, 0, 3, 1.4, RAW.panel, GREY); cover('pave', rect(g, 0, 4, 6, 4)); benchBy(B, g, -3.6, 2.6);
};
function benchBy(B: Builder, g: Fr, u: number, v: number) { const q = g.P(u, v); if (free(q)) bench(B, q[0], q[1], g.a, WOOD, IRON); }

// ---------------------------------------------------------------- Leninskaya and Magistralnaya

/** Smak, Haharyna 2: a small gabled shop behind a stepped false front, a tiled canopy. */
const smak: Special = (B, b, p, _f, _hl, _hw, o) => {
  const CR = hex(0xe9d9ae), BR = hex(0x5e4636), a = body(B, b, p, o, { floors: 1, F: 3.3, H: 3.5, step: 2.6, w: 1.2, hh: 1.4, foot: [L.panel, GREY], roof: [0x8c9296, .75], paint: () => [L.plaster, CR], wins: i => i === 0 ? [[-2.6, .9, 1.4, 1.5], [2.6, .9, 1.4, 1.5]] : null }), { g, len } = a.side(0), e = len / 2;
  for (const [w, h0, h] of [[len, 3.4, .9], [len * .7, 4.3, .5], [len * .36, 4.8, .5]]) g.box(0, h0, -.05, w, h, .3, L.plaster, CR); for (const [w, h] of [[len, 4.3], [len * .7, 4.8], [len * .36, 5.3]]) g.box(0, h, -.05, w + .12, .08, .4, RAW.sheet, BR, true); facet(B, [g.at(-e, 3.35, .1), g.at(e, 3.35, .1), g.at(e, 2.75, 1.2), g.at(-e, 2.75, 1.2)], dirOf(g, 0, .5, 1), RAW.tile, BR); facet(B, [g.at(-e, 2.74, .1), g.at(e, 2.74, .1), g.at(e, 2.74, 1.2), g.at(-e, 2.74, 1.2)], dirOf(g, 0, 0, -1), RAW.planks, WOOD);
  sign('смак', g, -1.6, 3.55, .14, 2.6, .8, 'Смак', '#a8281f'); sign('смак2', g, 1.7, 3.62, .14, 3, .42, 'ПРОДУКТЫ', '#a8281f'); doors(B, g, 0, .05, 1.3, 2.25, 2, hex(0xe8e8e4)); stairs(g, 0, 0, 2.6, 1.2, RAW.panel, GREY); cover('pave', rect(g, 0, 3, e, 3));
};
/** The bakery on Magistralnaya: low and white under a dark roof. */
const bakery: Special = (B, b, p, _f, _hl, _hw, o) => {
  const DK = hex(0x3a3634), a = body(B, b, p, o, { floors: 1, F: 3.4, H: 3.6, step: 3, w: 1.6, hh: 1.6, foot: [L.panel, DK], roof: [0x3a3634, .5], frame: DK, paint: () => [L.plaster, hex(0xf5f3ec)], wins: i => i === 1 ? [] : null }), { g, len } = a.side(1); glazing(B, g, .05, [-len / 2 + 1, -1.6, .7, 2.6], 3, 1, DK, .08, GLASS); glazing(B, g, .05, [1.6, len / 2 - 1, .7, 2.6], 3, 1, DK, .08, GLASS); doors(B, g, 0, .06, 1.7, 2.4, 2, DK); g.box(0, 2.7, .5, 6.8, .12, 1, RAW.paint, DK, true); sign('кекс', g, 0, 2.82, 1.02, 6.4, .5, 'ПЕКАРЬ ПО ИМЕНИ КЕКС', '#a8622a'); lamp(g, 0, 2.7, .6); stairs(g, 0, 0, 3, 1.4, RAW.panel, GREY); cover('pave', rect(g, 0, 4, len / 2, 4)); for (const u of [-5, 5]) benchBy(B, g, u, 2);
};

// ---------------------------------------------------------------- kindergartens

interface Garden { front: number; no: string; name: string; colours: number[]; wall: number; lay?: number; roof?: [number, number, number?]; frame?: number; fence?: number; yard: number }
const GARDENS: Record<number, Garden> = {
  48186691: { front: 0, no: '5', name: 'ЯСЛИ-САД №5', wall: 0xeef0f0, colours: [0xd9762f, 0x3f9a4e, 0xf0c338, 0x4f86cf], yard: 6, fence: 0x7fae7c },
  48186726: { front: 3, no: '4', name: 'ЯСЛИ-САД №4', wall: 0xd8b878, lay: RAW.brick + FRESH, colours: [0xb98a4a], yard: 1, fence: 0xcfcabd },
  48187375: { front: 2, no: '1', name: 'ЯСЛИ-САД №1', wall: 0xefe2c0, colours: [0xf6f2e6], roof: [0xa83a30, .5, 5], yard: 0, fence: 0xe9ecee },
  48186900: { front: 0, no: 'радуга', name: 'ЯСЛИ-САД «РАДУГА»', wall: 0xc9c5ba, lay: RAW.brick + FRESH, colours: [0x7a5442], frame: 0x7a5442, yard: 12, fence: 0xcfcabd },
};
/** A kindergarten: two low floors, fields of colour, a porch, verandas and a sandbox in the yard. */
const garden: Special = (B, b, p, _f, _hl, _hw, o) => {
  const s = GARDENS[b.id], lay = s.lay ?? L.plaster, BASE = hex(s.wall), C = s.colours.map(hex), FR = s.frame === undefined ? null : hex(s.frame), many = C.length > 1;
  const a = body(B, b, p, o, { floors: 2, F: 3.1, step: 2.9, w: 1.7, hh: 1.6, sill: 1, foot: [L.panel, GREY], eave: s.roof ? WHITE : undefined, roof: s.roof, lines: (_i, w, len) => FR ? [w.flatMap(q => [q[0] - q[2] / 2 - .28, q[0] + q[2] / 2 + .28]), w.flatMap(q => [q[1] - .28, q[1] + q[3] + .28])] : [Array.from({ length: Math.ceil(len / 5.8) + 1 }, (_, k) => -len / 2 + k * 5.8), many ? [] : [3, 3.3]],
    paint: (u, h, i, len, w) => { if (FR) return [lay, w.some(q => Math.abs(q[0] - u) < q[2] / 2 + .28 && h > q[1] - .28 && h < q[1] + q[3] + .28) ? FR : BASE]; const k = Math.floor((u + len / 2) / 5.8 + i * 1.7); return [lay, many ? k % 3 === 2 ? BASE : C[(k + i) % C.length] : h > 3 && h < 3.3 ? C[0] : BASE]; }, wins: (i, len) => i === s.front ? rows(spread(len, 2.9, .9), 2, 3.1, 1, 1.7, 1.6).filter(q => q[1] > 3 || Math.abs(q[0]) > 2.2) : null });
  const { g } = a.side(s.front); entry(B, g, 0, 0, 3.6, 2, 2.9, many ? C[0] : FR ?? C[0], GREY); sign('сад' + s.no, g, 0, 3.32, 1.2, 4.4, .42, s.name, '#ffffff', '#2f6fb0'); cover('pave', rect(g, 0, 7, 1.5, 6)); green(B, g, [-5, 5], 2.6, 2.6);
  const { g: y, len: yl } = a.side(s.yard); yard(B, y, Math.max(8, yl / 2), C, s.fence ?? 0xcfcabd);
};
/** What stands in the yard of a kindergarten, each thing only where it is free. */
function yard(B: Builder, y: Fr, half: number, C: V3[], fence: number) {
  const set = [0xd8452e, 0xf0b92e, 0x2f6fc0, 0x3f9a4e].map(hex); cover('mown', rect(y, 0, 9, half, 6));
  for (const [k, u] of [-half + 3, half - 3].entries()) { const q = y.P(u, 12); if (![[-2.4, 10], [2.4, 10], [-2.4, 14], [2.4, 14]].every(([e, v]) => free(y.P(u + e, v)))) continue; const f = frame(B, q[0], q[1], y.a, heightAt(...q)), c = set[k]; f.box(0, -.3, -1.7, 4.8, 2.5, .12, RAW.planks, c); for (const e of [-2.35, 2.35]) { f.box(e, -.3, -.8, .12, 1.4, 1.8, RAW.planks, set[k + 2]); f.box(e, -.3, 1.6, .12, 2.7, .12, RAW.paint, WHITE); addTrunk(...f.P(e, 1.6), .15); } f.box(0, .4, -1.3, 4.4, .06, .4, RAW.planks, WOOD, true); facet(B, [f.at(-2.7, 2.15, -2), f.at(2.7, 2.15, -2), f.at(2.7, 2.6, 2), f.at(-2.7, 2.6, 2)], dirOf(f, 0, -.1, 1), RAW.sheet, C[0]); facet(B, [f.at(-2.7, 2.13, -2), f.at(2.7, 2.13, -2), f.at(2.7, 2.58, 2), f.at(-2.7, 2.58, 2)], dirOf(f, 0, .1, -1), RAW.planks, WOOD); const l = f.P(-2.4, -1.7), r = f.P(2.4, -1.7); addWall(l[0], l[1], r[0], r[1], f.y + 2.2); }
  { const q = y.P(0, 9), f = frame(B, q[0], q[1], y.a, heightAt(...q)); if (free(q, 2)) { for (const [u, v, w, d] of [[0, -1.2, 2.6, .16], [0, 1.2, 2.6, .16], [-1.2, 0, .16, 2.4], [1.2, 0, .16, 2.4]]) f.box(u, -.2, v, w, .45, d, RAW.planks, set[1]); f.box(0, -.15, 0, 2.3, .25, 2.3, RAW.plain, hex(0xd9c08a)); f.box(1.2, 0, 1.2, .08, 2.2, .08, RAW.paint, set[0]); f.lathe(1.2, 2.1, 1.2, [[1.3, 0], [.6, .3], [.001, .55]], 10, RAW.cloth, set[0]); addTrunk(...f.P(1.2, 1.2), .12); } }
  { const q = y.P(half * .5, 7), f = frame(B, q[0], q[1], y.a, heightAt(...q)); if (free(q, 2)) climber(B, f, set); }
  for (let u = -half; u < half - .1; u += 2.4) { const p = y.P(u, 17), q = y.P(u + 2.4, 17); if (!free(p, .6) || !free(q, .6)) continue; const m: P2 = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], f = frame(B, m[0], m[1], y.a, heightAt(...m)); f.box(0, -.2, 0, 2.3, 1.35, .08, L.panel, hex(fence)); f.box(-1.2, -.3, 0, .14, 1.6, .14, L.panel, WHITE); addWall(p[0], p[1], q[0], q[1], f.y + 1.2); }
}
/** A small tower with a slide. */
function climber(B: Builder, f: Fr, c: V3[]) {
  for (const u of [-.6, .6]) for (const v of [-.6, .6]) f.box(u, -.3, v, .1, 3, .1, RAW.paint, c[2]); f.box(0, 1.2, 0, 1.4, .1, 1.4, RAW.planks, WOOD, true); f.lathe(0, 2.6, 0, [[1.1, 0], [.001, .9]], 4, RAW.sheet, c[0]); for (let i = 0; i < 8; i++) { const h = (t: number) => 1.25 * (1 - t) ** 1.2 + .12, a = i / 8, b = (i + 1) / 8; facet(B, [f.at(.7 + a * 2.6, h(a), -.3), f.at(.7 + b * 2.6, h(b), -.3), f.at(.7 + b * 2.6, h(b), .3), f.at(.7 + a * 2.6, h(a), .3)], dirOf(f, .4, 0, 1), RAW.paint, c[1]); for (const s of [-.32, .32]) f.bar([.7 + a * 2.6, h(a) + .12, s], [.7 + b * 2.6, h(b) + .12, s], .04, RAW.paint, c[1], 5); } for (let i = 0; i < 4; i++) f.bar([-.95 + i * .1, .25 + i * .3, -.35], [-.95 + i * .1, .25 + i * .3, .35], .03, RAW.paint, c[0], 5); addTrunk(...f.P(0, 0), .8);
}

export const STREETS: Record<number, Special> = { 48186583: insurance, 48186563: offices, 48186599: blue, 48186602: crossed, 48186564: energy, 48186568: cow, 48186572: sugar, 48187246: mastak, 48187283: pizza, 822331039: flowers, 48184678: smak, 527633009: bakery, ...Object.fromEntries(Object.keys(GARDENS).map(k => [k, garden])) };

// ---------------------------------------------------------------- kiosks and paving

/** A newspaper kiosk: a frieze of woven pattern, windows of papers, a small canopy. */
function kiosk(B: Builder, x: number, z: number, blue: boolean, text: string, c: string) {
  let q: P2 | null = null; for (let r = 0; r < 14 && !q; r += 1) for (let k = 0; k < 16 && !q; k++) { const t = k / 16 * 6.283, e: P2 = [x + Math.cos(t) * r, z + Math.sin(t) * r]; if ([[0, 0], [2.2, 0], [-2.2, 0], [0, 2.2], [0, -2.2]].every(([u, v]) => free([e[0] + u, e[1] + v], 1))) q = e; } if (!q) return;
  const n = nearestWay(q[0], q[1], 60, w => w[0] <= 4), a = n ? Math.atan2(n.z - q[1], n.x - q[0]) - Math.PI / 2 : 0, f = frame(B, q[0], q[1], a, heightAt(...q)), F = blue ? hex(0x2a4fa0) : hex(0xdfe2e4), T = blue ? hex(0x2a4fa0) : hex(0x8a9298);
  cover('pave', rect(f, 0, 1, 2.8, 3)); f.box(0, -.3, 0, 3.4, 1.15, 2.2, RAW.siding, F); f.box(0, .8, 0, 3.1, 1.5, 1.95, RAW.hall, [.2, .22, .25]); for (const u of [-1.62, -.55, .55, 1.62]) for (const v of [-1.02, 1.02]) f.box(u, .8, v, .1, 1.5, .1, RAW.paint, F); f.box(0, 2.3, 0, 3.8, .55, 2.6, RAW.paint, T, true); f.box(0, 2.85, 0, 3.5, .12, 2.3, RAW.sheet, hex(0x6a7076));
  const face = f.face(0, 0, 0); hang('кіёск-узор' + blue, face.at(0, 2.32, 1.32), face.yaw, 3.7, .5, (k, w, h) => { k.fillStyle = blue ? '#2a4fa0' : '#59636c'; k.fillRect(0, 0, w, h); k.fillStyle = '#f2f3f0'; const s = h / 9; for (let i = 0; i < w / s; i++) for (let j = 0; j < 9; j++) { const m = Math.abs(i % 8 - 4) + Math.abs(j - 4); if (m === 4 || m === 1) k.fillRect(i * s, j * s, s * .92, s * .92); } }, .02, 90); sign('кіёск' + text, face, 0, 2.86, 1.2, 3, .36, text, c, blue ? '#f4f4f0' : ''); for (let i = 0; i < 14; i++) f.box(-1.4 + i % 7 * .46, 1.05 + (i > 6 ? .6 : 0), .99, .32, .42, .02, RAW.paint, hex([0xd8452e, 0xf0c338, 0x4f86cf, 0xf2f0ea, 0x3f9a4e][i * 3 % 5])); f.box(0, 1, 1.12, .8, .05, .4, RAW.paint, F, true); lamp(f, 0, 2.3, 1.15); addTrunk(...f.P(-.9, 0), 1.2); addTrunk(...f.P(.9, 0), 1.2);
}
/** Concrete round the houses of the town, and a paved way from the street to every shop and office. */
function aprons() {
  const all: P2[][] = [], ways: P2[][] = [];
  for (const b of W.blds) {
    if (b.t !== 1 && b.t !== 3 && b.t !== 5 && b.t !== 7) continue; const p: P2[] = []; for (let i = 0; i < b.p.length; i += 2) p.push([b.p[i] / 100, b.p[i + 1] / 100]); if (p.length < 3) continue; const c = p[0]; if (Math.hypot(c[0] + 560, c[1] - 100) > 2300) continue;
    const area = p.reduce((s, q, i) => { const n = p[(i + 1) % p.length]; return s + q[0] * n[1] - n[0] * q[1]; }, 0) / 2; if (Math.abs(area) < 45) continue; const sg = area > 0 ? 1 : -1, w = b.t === 3 ? .9 : 1.3; let best: [number, P2, P2] | null = null;
    p.forEach((q, i) => { const n = p[(i + 1) % p.length], l = Math.hypot(n[0] - q[0], n[1] - q[1]); if (l < .3) return; const ux = (n[0] - q[0]) / l, uz = (n[1] - q[1]) / l, ox = uz * sg, oz = -ux * sg; all.push([[q[0] - ux * w, q[1] - uz * w], [n[0] + ux * w, n[1] + uz * w], [n[0] + ux * w + ox * w, n[1] + uz * w + oz * w], [q[0] - ux * w + ox * w, q[1] - uz * w + oz * w]]);
      if ((b.t === 5 || b.t === 7) && l > 4) { const m: P2 = [(q[0] + n[0]) / 2, (q[1] + n[1]) / 2], r = nearestWay(m[0], m[1], 26, e => e[0] <= 4); if (r && (!best || r.d < best[0]) && (r.x - m[0]) * ox + (r.z - m[1]) * oz > r.d * .75) best = [r.d, m, [r.x, r.z]]; } });
    const t = best as [number, P2, P2] | null; if (t && t[0] > 2) { const [d, m, e] = t, ux = (e[0] - m[0]) / d, uz = (e[1] - m[1]) / d, h = 1; let ok = true; for (let s = 1; s < d; s += 1.5) if (insideOf(m[0] + ux * s, m[1] + uz * s) >= 0) ok = false; if (ok) ways.push([[m[0] - uz * h, m[1] + ux * h], [e[0] - uz * h, e[1] + ux * h], [e[0] + uz * h, e[1] - ux * h], [m[0] + uz * h, m[1] - ux * h]]); }
  }
  cover('apron', ...all, ...ways);
}
/** The places for cars before the shops, with lines between them, and the crossings that the map lacks. */
function bays() {
  for (const { p, cars } of BAYS) { cover('tar', p); cover('line', ...cars.map(([x, z, h]) => { const q = z + 1.72, c = Math.cos(h) * 2.35, s = Math.sin(h) * 2.35; return stripe([x - c, q - s], [x + c, q + s], .1); })); }
  for (const [x, z, a, b, w] of ZEBRAS) { const n = Math.floor(w / 1.1); cover('line', ...Array.from({ length: n }, (_, i): P2[] => { const o = (i - (n - 1) / 2) * 1.05; return stripe([x - b * o - a * 2, z + a * o - b * 2], [x - b * o + a * 2, z + a * o + b * 2], .5); })); }
}
/** A green iron tree with bowls of flowers, as they stand beside Kozlova. */
function blooms(B: Builder, q: P2) {
  if (!free(q)) return; const f = frame(B, q[0], q[1], .4, heightAt(...q)), GN = hex(0x2f5a48), FL = [0xd0486a, 0xe8b23a, 0xe9e6e0, 0x9a4aa0].map(hex); f.bar([0, -.2, 0], [0, 1.25, 0], .07, RAW.metal, GN, 8); addTrunk(q[0], q[1], .2);
  for (let i = 0; i < 6; i++) { const t = i / 6 * 6.2832, r = i % 2 ? .95 : 1.35, h = i % 2 ? 1.55 : 1.15, u = Math.cos(t), v = Math.sin(t); f.bar([0, .8, 0], [u * r * .6, h - .1, v * r * .6], .035, RAW.metal, GN, 6); f.bar([u * r * .6, h - .1, v * r * .6], [u * r, h, v * r], .035, RAW.metal, GN, 6); f.lathe(u * r, h, v * r, [[.06, 0], [.3, .2], [.32, .24]], 9, RAW.metal, GN); f.lathe(u * r, h + .2, v * r, [[.3, 0], [.27, .16], [.001, .26]], 7, RAW.bark2, i % 3 ? FL[i % 4] : hex(0x4a7a3c)); }
}
/** Red-brown stones along the kerbs of the old centre. */
function kerbs() {
  for (const w of W.ways) { if (w[0] > 2 || w[1] < 0 || !W.names[w[1]][1].startsWith('Ленинская')) continue; const p = w[4].map(n => node(n)); for (let i = 0; i + 1 < p.length; i++) { const [a, b] = [p[i], p[i + 1]], m = (a[0] + b[0]) / 2; if (m > -600 || m < -1110) continue; const l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l; for (const s of [-1, 1]) { const e = w[2] / 2 * s, g = (w[2] / 2 + .75) * s; cover('red', [[a[0] + nx * e, a[1] + nz * e], [b[0] + nx * e, b[1] + nz * e], [b[0] + nx * g, b[1] + nz * g], [a[0] + nx * g, a[1] + nz * g]]); } } }
}
export function streets(B: Builder) {
  aprons(); kerbs(); kiosk(B, -31, -166, true, 'БЕЛСАЮЗДРУК', '#2a4fa0'); kiosk(B, 418, 316, false, 'БЕЛСАЮЗДРУК ', '#2a4fa0'); kiosk(B, -421, -281, true, 'БЕЛСАЮЗДРУК', '#2a4fa0'); bays();
  for (const [x, z] of [[-1086.8, -213], [-1086, -168], [-1085, -120]]) blooms(B, [x, z]);
}

// ---------------------------------------------------------------- the rides of the central park

/** The children's rides: a little train on a yellow track, a carousel, a trampoline, a ticket booth. */
export function rides(B: Builder) {
  const c: P2 = [-374, 266], y = heightAt(...c), f = frame(B, c[0], c[1], .3, y), RED = hex(0xd0342c), Y = hex(0xf0c02e), GR = hex(0x3a9a4a), BL = hex(0x2f6fc0), n = 48;
  const at = (i: number, r = 0): V3 => { const t = i / n * 6.2832, s = 1 + .22 * Math.cos(2 * t); return [Math.cos(t) * (9.5 * s + r), 1.5 + 1.1 * Math.sin(t * 2 + .6), Math.sin(t) * (5.2 * s + r)]; }; cover('mown', rect(f, 0, 0, 14, 9)); fell(rect(f, 0, 0, 14.5, 9.5)); for (const [u, v, w] of [[-356, 284, 6.5], [-384, 288, 4], [-357, 268, 3], [-341, 222, 3]]) fell([[u - w, v - w], [u + w, v - w], [u + w, v + w], [u - w, v + w]]);
  for (let i = 0; i < n; i++) { for (const r of [-.45, .45]) f.bar(at(i, r), at(i + 1, r), .06, RAW.paint, Y, 6); f.bar(at(i, -.45), at(i, .45), .035, RAW.paint, Y, 4); if (i % 4 === 0) { const p = at(i), g = heightAt(...f.P(p[0], p[2])) - y; f.bar([p[0], g - .2, p[2]], [p[0], p[1], p[2]], .075, RAW.paint, RED, 7); addTrunk(...f.P(p[0], p[2]), .14); } }
  for (let k = 0; k < 5; k++) { const p = at(20 + k * 1.55), q = at(20.5 + k * 1.55), col = [RED, GR, BL, Y, RED][k], w = f.P(p[0], p[2]), t = frame(B, w[0], w[1], .3 + Math.atan2(q[2] - p[2], q[0] - p[0]), y + p[1]); t.box(0, .12, 0, 1.35, .45, .95, RAW.paint, col, true); t.box(-.6, .5, 0, .14, .5, .9, RAW.paint, col); t.box(.05, .5, 0, .3, .12, .8, RAW.cloth, IRON); if (k === 4) { t.lathe(.75, .15, 0, [[.45, 0], [.42, .4], [.001, .75]], 10, RAW.paint, RED); for (const s of [-.18, .18]) t.lathe(1.0, .5, s, [[.001, 0], [.09, .09], [.001, .18]], 8, RAW.paint, WHITE); } }
  // the platform and the fence
  { const p = at(24); f.box(p[0] - .2, -.3, p[2] - 1.8, 5, .3 + p[1] - .1, 1.6, RAW.planks, WOOD); for (let i = 0; i < 4; i++) f.box(p[0] + 2.6 + i * .3, -.3, p[2] - 1.8, .3, .3 + (p[1] - .1) * (1 - (i + 1) / 5), 1.4, RAW.planks, WOOD); addTrunk(...f.P(p[0], p[2] - 1.8), 1.2); }
  for (let i = 0; i < 40; i++) { if (i >= 21 && i <= 23) continue; const e = (k: number): V3 => { const t = k / 40 * 6.2832; return [Math.cos(t) * 13.2, 0, Math.sin(t) * 8.4]; }, p = e(i), q = e(i + 1), g = (o: V3, h: number): V3 => [o[0], heightAt(...f.P(o[0], o[2])) - y + h, o[2]]; f.bar(g(p, -.2), g(p, 1), .03, RAW.paint, BL, 5); for (const h of [.45, .95]) f.bar(g(p, h), g(q, h), .025, RAW.paint, i % 2 ? Y : BL, 5); }
  // the carousel
  { const q: P2 = [-356, 284], g = frame(B, q[0], q[1], 0, heightAt(...q) + .1), N = 12; if (free(q, 5)) { g.lathe(0, -.4, 0, [[4, 0], [4, .55], [.001, .56]], 24, RAW.planks, WOOD); g.lathe(0, .1, 0, [[.5, 0], [.45, 3.4], [.001, 3.5]], 12, RAW.paint, WHITE); for (let i = 0; i < N; i++) { const a = i / N * 6.2832, b = (i + 1) / N * 6.2832, P = (t: number, r: number, h: number): V3 => g.at(Math.cos(t) * r, h, Math.sin(t) * r), m = (a + b) / 2; facet(B, [P(a, 4.2, 3.1), P(b, 4.2, 3.1), g.at(0, 4.6, 0)], [Math.cos(m), 2, Math.sin(m)], RAW.cloth, i % 2 ? RED : WHITE); facet(B, [P(a, 4.2, 2.75), P(b, 4.2, 2.75), P(b, 4.2, 3.12), P(a, 4.2, 3.12)], [Math.cos(m), 0, Math.sin(m)], RAW.paint, i % 2 ? Y : BL);
    if (i % 2) continue; const u = Math.cos(a) * 3.1, v = Math.sin(a) * 3.1; g.bar([u, .1, v], [u, 3.1, v], .035, RAW.metal, hex(0xd9b04a), 6); const w = g.P(u, v), t = frame(B, w[0], w[1], a + Math.PI / 2, g.y + .55 + (i % 4 ? .25 : 0)), H = [hex(0xf2f0ea), hex(0x8a5a3a), hex(0x3a3634)][i / 2 % 3]; t.lathe(-.05, .35, 0, [[.001, 0], [.24, .1], [.26, .3], [.001, .48]], 8, RAW.paint, H); t.box(0, .4, 0, .95, .36, .32, RAW.paint, H, true); t.bar([.4, .7, 0], [.68, 1.15, 0], .11, RAW.paint, H, 7); t.bar([.64, 1.15, 0], [.95, 1.0, 0], .09, RAW.paint, H, 7); for (const [e, s] of [[.4, 1], [.35, -1], [-.4, 1], [-.35, -1]]) t.bar([e, .45, s * .12], [e + .12 * s, -.1, s * .12], .045, RAW.paint, H, 5); t.box(-.02, .75, 0, .42, .08, .36, RAW.paint, RED, true); } for (let i = 0; i < 6; i++) { const t = i * 1.047; addTrunk(...g.P(Math.cos(t) * 3, Math.sin(t) * 3), 1.2); } } }
  // the trampoline and the booth
  { const q: P2 = [-384, 288], g = frame(B, q[0], q[1], 0, heightAt(...q)); if (free(q, 3)) { g.lathe(0, .7, 0, [[2.2, 0], [2.2, .12], [1.9, .13]], 22, RAW.cloth, BL); g.lathe(0, .78, 0, [[1.95, 0], [.001, .01]], 22, RAW.cloth, IRON); for (let i = 0; i < 8; i++) { const t = i / 8 * 6.2832, b = (i + 1) / 8 * 6.2832, u = Math.cos(t) * 2.2, v = Math.sin(t) * 2.2; g.bar([u, -.2, v], [u, 2.6, v], .04, RAW.paint, i % 2 ? Y : GR, 6); for (const h of [1.6, 2.6]) g.bar([u, h, v], [Math.cos(b) * 2.2, h, Math.sin(b) * 2.2], .02, RAW.cloth, IRON, 4); } addTrunk(q[0], q[1], 2.2); } }
  { const q: P2 = [-357, 268], g = frame(B, q[0], q[1], 1.2, heightAt(...q)); if (free(q, 2)) { g.box(0, -.3, 0, 2, 2.7, 1.8, RAW.planks, Y); g.box(0, 1, .92, 1, .9, .06, RAW.hall, [.2, .22, .25]); g.box(0, 2.4, .1, 2.6, .14, 2.4, RAW.sheet, RED, true); sign('касы', g, 0, 2.02, .93, 1.6, .32, 'КАССА', '#ffffff', '#d0342c'); addTrunk(q[0], q[1], 1.3); cover('pave', rect(g, 0, 2.4, 1.6, 1.6)); } }
  { const q: P2 = [-341, 222], g = frame(B, q[0], q[1], 0, heightAt(...q)); if (free(q, 2)) climber(B, g, [RED, Y, BL, GR]); }
  for (const [x, z] of [[-362, 256], [-365, 279], [-388, 252]] as P2[]) { if (free([x, z])) bench(B, x, z, 1.2, WOOD, IRON); bush(B, [x + 2.4, z + 1], .7); }
}
