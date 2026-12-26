import { Builder, FRESH, L as RAW, V3, hex } from './core';
import { Bld, addTrunk, addWall, heightAt, onRoad } from './world';
import { cap, outset } from './buildings';
import { Fr, Hole, P2, WHITE, Win, beam, dirOf, facet, frame, glazing, globe, quilt, rect, sideOf, stairs, thuja, wall } from './shapes';
import { cover, stripe } from './ground';
import { lampHeads } from './sky';
import { pitch, pitches } from './pitch';
import { pullupBars } from './pullups';
import { hang, words } from './letters';

/** The sports centre: a big glazed hall, the blue and white block beside it, and the town's stadium. */
const L = { ...RAW, plaster: RAW.plaster + FRESH };
const DEEP = hex(0x1f49ad), SKY = hex(0x86b3e2), PALE = hex(0xd3d8e0), SNOW = hex(0xf1f1ec), CREAM = hex(0xe6e0d0), BAR = hex(0x4d4e4a), STONE = hex(0x8d877c), GLASS: V3 = [.15, .17, .17], JOINT = hex(0xb9bcc0), STEEL: V3 = [.74, .75, .77];

/** A white entrance with a flat canopy on posts, a glazed double door and steps. */
function porch(B: Builder, g: Fr, u: number, w: number, d: number, H: number, posts: number) {
  g.box(u, H, d / 2, w, .62, d, L.plaster, WHITE, true); g.box(u, H + .6, d / 2, w + .12, .07, d + .12, RAW.paint, JOINT, true); for (let i = 0; i < posts; i++) for (const v of posts > 2 ? [d - .25, .9] : [d - .3]) g.box(u + (i / (posts - 1) - .5) * (w - .5), 0, v, .26, H, .26, L.plaster, WHITE); stairs(g, u, 0, w, d, RAW.panel, hex(0xa8a49b));
  glazing(B, g, .06, [u - 1.1, u + 1.1, .02, 2.7], 2, 1, WHITE, .1, [.22, .24, .26]); g.box(u, 2.1, .1, 2.2, .08, .1, RAW.paint, WHITE, true); for (const s of [-1, 1]) { g.box(u + s * .55, .02, .09, .95, .75, .05, RAW.paint, WHITE); g.box(u + s * .1, .95, .16, .04, .4, .05, RAW.chrome, [.7, .7, .7]); }
  for (const s of [-1, 1]) { const x = u + s * (w / 2 - .06); g.bar([x, .95, .3], [x, .95, d], .025, RAW.chrome, STEEL); g.bar([x, .95, d], [x, .1, d + 1.5], .025, RAW.chrome, STEEL); }
  const p = g.at(u, H - .15, d * .6); g.lathe(u, H - .08, d * .6, [[.001, 0], [.16, .02], [.16, .08]], 12, RAW.night, [1, .97, .9]); lampHeads.push(...p);
}

/** The hall: ribbons of dark glass between white downpipes over a deep blue foot. */
export function hall(B: Builder, b: Bld, p: P2[]) {
  const lb = b.y - .8 - b.y1, H = 10.9, N = 10;
  for (let i = 0; i < 4; i++) {
    const { g, len } = sideOf(B, p, i, b.y1), w = len / N, h0 = i === 3 ? -1.1 : -.2, at = (k: number) => -len / 2 + k * w, end = i === 0 ? N - 1 : i === 3 ? 0 : -1, dim = (a: number, c: number, e: number, f: number, l: number, col: V3) => wall(B, g, null, 0, [a, c, e, f], l, col);
    dim(-len / 2, len / 2, lb, h0, L.panel, STONE); dim(-len / 2, len / 2, 7.3, 8.35, L.plaster, SNOW); dim(-len / 2, len / 2, 8.35, H, L.plaster, CREAM);
    for (let k = 0; k < N; k++) { const a = at(k), c = at(k + 1);
      if (end < 0) { dim(a, c, h0, 1.9, L.plaster, DEEP); dim(a, c, 1.9, 7.3, L.plaster, k % 5 === 2 ? SKY : SNOW); continue; }
      if (k !== end) { dim(a, c, h0, 1.9, L.plaster, DEEP); glazing(B, g, -.12, [a + .1, c - .1, 1.95, 7.28], 7, 5, BAR, .07, GLASS); g.box((a + c) / 2, 5.05, -.05, w - .2, .16, .12, RAW.paint, BAR, true); for (const e of [1, 3, 5]) { const x = a + .1 + (e + .5) * (w - .2) / 7; for (const s of [-1, 1]) g.box(x + s * .34, 2.02, -.06, .06, .95, .1, RAW.paint, BAR); g.box(x, 2.92, -.06, .74, .06, .1, RAW.paint, BAR, true); } }
      else quilt(B, g, null, 0, [a, c, h0, 7.3], [], [(a + c) / 2 - .4, (a + c) / 2 + .8], [1.9, 3.5], (u, h) => { const near = i === 0 ? u : -u, m = i === 0 ? (a + c) / 2 : -(a + c) / 2; return h < (near > m + .8 ? 2.4 : 1.9) ? [L.plaster, DEEP] : h < 3.5 ? [L.plaster, SKY] : [L.plaster, SNOW]; });
      if (k === end) { for (const s of [-1, 1]) glazing(B, g, .03, [(a + c) / 2 + s * 2.05 - .45, (a + c) / 2 + s * 2.05 + .45, 4.6, 6.5], 1, 2, BAR, .08, GLASS); }
    }
    for (let k = 0; k <= N; k++) { const x = at(k) + (k ? k === N ? -.12 : 0 : .12); g.box(x, h0, .08, .2, H - h0 - .1, .22, L.plaster, WHITE); } g.box(0, H - .12, .12, len + .5, .3, .5, L.plaster, WHITE, true); g.box(0, h0 - .1, .06, len + .1, .12, .2, L.panel, hex(0xb5b0a6), true);
    for (const h of [.35, .7]) g.bar([-len / 2 + .5, H + h, -.5], [len / 2 - .5, H + h, -.5], .018, RAW.metal, STEEL, 4); for (let k = 0; k <= 20; k++) g.bar([(-.5 + k / 20) * (len - 1), H, -.5], [(-.5 + k / 20) * (len - 1), H + .7, -.5], .018, RAW.metal, STEEL, 4);
    if (end >= 0) { const m = at(end) + w / 2, s = i === 0 ? 1 : -1; porch(B, g, m - s * .3, 4.6, i === 3 ? 1.9 : 2.6, 2.75, 4); const x = m + s * 2.72; for (const e of [-.24, .24]) g.bar([x + e, 2.6, .42], [x + e, H + 1, .42], .025, RAW.metal, STEEL); for (let h = 2.8; h < H + .9; h += .32) g.bar([x - .24, h, .42], [x + .24, h, .42], .015, RAW.metal, STEEL, 4); for (let h = 4.6; h < H + 1; h += .9) { const q: V3[] = [[x - .3, h, .42], [x - .36, h, .9], [x, h, 1.12], [x + .36, h, .9], [x + .3, h, .42]]; for (let j = 1; j < 5; j++) g.bar(q[j - 1], q[j], .015, RAW.metal, STEEL, 4); }
      for (let k = 0; k < 9; k++) { const q = g.P(at(i === 0 ? k : k + 1) + 3, 1.5); if (!onRoad(q[0], q[1], .8)) thuja(B, q[0], q[1], 1.1 + (k * 7 % 4) * .22, .36); } for (const k of [1.5, 4.5, 7.5]) { const q = g.P(at(k), 3.2); globe(B, q[0], q[1]); } }
  }
  const o = outset(p, -.05); cap(B, o, b.y1 + H + .1, RAW.bitumen, [.52, .53, .54]); const { g } = sideOf(B, p, 3, b.y1); for (const [u, v, s] of [[-18, -14, 2.4], [-6, -20, 1.8], [10, -12, 2.2], [18, -36, 2.8], [-14, -42, 2]]) { g.box(u, H, v, s, 1.3, 1.6, RAW.metal, [.68, .7, .72]); g.lathe(u + s, H, v + 1.8, [[.3, 0], [.3, .9], [.45, .95], [.45, 1.2], [.001, 1.25]], 12, RAW.metal, [.6, .62, .64]); }
}

/** The block: four floors in ceramic tiles, white at the top and darker blue step by step below. */
export function block(B: Builder, b: Bld, p: P2[], _f: Fr, _hl: number, _hw: number, o: Hole[]) {
  const y = b.y1 - .7, lb = b.y - .8 - y, H = 13.3, F = 3.15, S = (i: number) => sideOf(B, p, i, y);
  const tiles = (deep: (u: number) => number, light: (u: number) => number, pale: (u: number) => number) => (u: number, h: number): [number, V3] => [RAW.tiles, h < deep(u) ? DEEP : h < light(u) ? SKY : h < pale(u) ? PALE : SNOW], LH = [2.9, 4.3, 6, 7.6];
  const face = (g: Fr, v: number, u0: number, u1: number, wins: Win[], lu: number[], pick: ReturnType<typeof tiles>, top = H) => { quilt(B, g, o, v, [u0, u1, .1, top], wins, lu, LH, pick, .16, hex(0xdfe2e4)); wall(B, g, null, v, [u0, u1, lb, .1], RAW.panel, STONE); g.box((u0 + u1) / 2, top - .02, v - .1, u1 - u0 + .08, .14, .3, RAW.paint, hex(0x6d7074), true); };
  const ret = (g: Fr, u: number, v0: number, v1: number, s: number, top = H) => { for (const [a, c, l, col] of [[lb, .1, RAW.panel, STONE], [.1, 2.9, RAW.tiles, DEEP], [2.9, 6, RAW.tiles, SKY], [6, 7.6, RAW.tiles, PALE], [7.6, top, RAW.tiles, SNOW]] as [number, number, number, V3][]) facet(B, [g.at(u, a, v0), g.at(u, a, v1), g.at(u, c, v1), g.at(u, c, v0)], dirOf(g, s, 0), l, col, [[0, a + 6], [v1 - v0, a + 6], [v1 - v0, c + 6], [0, c + 6]]); };
  const col = (u: number, w = 1.05, hh = 1.75): Win[] => [0, 1, 2, 3].map(k => [u, 1.05 + k * F, w, hh]);
  // the front with ten windows on a floor
  { const { g, len } = S(1), e = len / 2, X = [-7, 4.4]; const wins = Array.from({ length: 10 }, (_, i) => -14.2 + i * 3.19).flatMap((u, i) => [0, 1, 2, 3].filter(k => k || (i !== 4)).map(k => [u, 1.05 + k * F, 1.25, 1.75] as Win));
    face(g, 0, -e, e, wins, [-16.7, -11.7, ...X, 15.9, 17], tiles(u => u < -16.7 || (u > X[0] && u < X[1]) || u > 17 ? 4.3 : 2.9, u => u < -11.7 || u > 15.9 ? 6 : 4.3, u => u < -11.7 || u > 15.9 ? 7.6 : 6));
    porch(B, g, -1.4, 4.8, 3, 2.95, 2); for (const [w, u, v, a] of [[2.5, -.25, 3.03, 0]]) hang('фок', g.at(u, 2.88, v), g.yaw + a, w, .82, words('ФИЗКУЛЬТУРНО-\nОЗДОРОВИТЕЛЬНЫЙ\nКОМПЛЕКС', '#ffffff', '#2347a8'), .05); hang('цырульня', g.at(-9.4, 2.98, .05), g.yaw, 4.7, .62, words('ПАРИКМАХЕРСКАЯ', '#f2e9ee', '#2b2230'), .04); hang('капірка', g.at(8.1, 2.98, .05), g.yaw, 2.1, .5, words('КАПІРКА', '#ffffff', '#c2532a'), .04);
    // the long ramp with blue rails, down towards the hairdresser's
    const q = g.P(-12.4, 1.9), end = Math.min(-.12, heightAt(...q) - y); for (const s of [[-3.8, 0, -12.4, end]]) { beam(B, g, [s[0], s[1] - .5], [s[2], s[3] - .5], 1, 1.1, 2.5, RAW.panel, hex(0xa8a49b)); for (const v of [1.15, 2.45]) { for (const h of [.5, .95]) g.bar([s[0], s[1] + h, v], [s[2], s[3] + h, v], .028, RAW.paint, DEEP); for (let k = 0; k <= 8; k++) { const t = k / 8, u = s[0] + (s[2] - s[0]) * t, h = s[1] + (s[3] - s[1]) * t; g.bar([u, h - .1, v], [u, h + .95, v], .025, RAW.paint, DEEP); } } } const a = g.P(-3.8, 2.5), c = g.P(-12.4, 2.5); addWall(a[0], a[1], c[0], c[1], y + 1); }
  // the end towards the lane: a column of windows in a slot, a big poster, the staircase set back and higher
  { const { g, len } = S(0), e = len / 2, D = tiles(u => u < 2.8 && u > -4.2 ? 2.9 : 4.3, u => u < -4.2 ? 4.3 : u < 1.4 ? 4.3 : 6, () => 6); face(g, 0, -e, -6.4, [], [], tiles(() => 2.9, () => 4.3, () => 6)); face(g, -1.1, -6.4, -4.2, col(-5.3), [], tiles(() => 2.9, () => 4.3, () => 6)); face(g, 0, -4.2, 5.4, [], [1.4, 2.8], D); face(g, -.9, 5.4, e, [], [], tiles(() => 0, () => 0, () => 13), H + 1.5); ret(g, -6.4, -1.1, 0, 1); ret(g, -4.2, -1.1, 0, -1); ret(g, 5.4, -.9, 0, 1);
    g.box(5.4, H, -4.5, .1, 1.5, 7, L.plaster, PALE); hang('спорт-плакат', g.at(-.4, 6.2, .04), g.yaw, 5.2, 6.2, poster, .04, 90); }
  { const { g, len } = S(2), e = len / 2; face(g, 0, .4, e, col(4.9, .8), [3.4], tiles(u => u > 3.4 ? 4.3 : 2.9, () => 6, () => 7.6)); face(g, -1.2, -e, .4, col(-4, .8), [-2], tiles(u => u > -2 ? 2.9 : 4.3, () => 4.3, () => 6)); ret(g, .4, -1.2, 0, -1); }
  { const { g, len } = S(3), e = len / 2, w = Array.from({ length: 9 }, (_, i) => -14 + i * 3.5).flatMap(u => col(u, 1.25)); face(g, 0, -e + .9, e - 1.2, w, [], tiles(() => .8, () => .8, () => 13.4)); g.box(-e + 3.4, lb, -2.4, 4.9, H + 1.5 - lb, 4.6, L.plaster, PALE); }
  cap(B, outset(p, -1.15), y + H + .05, RAW.bitumen, [.55, .56, .58]); cap(B, outset(p, -.02), y + H - .02, RAW.bitumen, [.55, .56, .58]); { const { g } = S(1); g.bar([-17, H, -3], [-17, H + 2.6, -3], .03, RAW.metal, STEEL); g.bar([-17.6, H + 2.4, -3], [-16.2, H + 2.4, -3], .015, RAW.metal, STEEL); for (let i = 0; i < 6; i++) g.bar([-17.5 + i * .22, H + 2.4, -3.35], [-17.5 + i * .22, H + 2.4, -2.65], .01, RAW.metal, STEEL, 4); for (const [u, v] of [[-10, 5.5], [9, 5.5]]) { const q = g.P(u, v); globe(B, q[0], q[1], 3.6); } }
}
/** A poster of our own: a swimmer, a ball and a runner in plain shapes. */
const poster = (c: CanvasRenderingContext2D, w: number, h: number) => {
  const R = (x: number, y: number, a: number, b: number, f: string) => { c.fillStyle = f; c.fillRect(x * w, y * h, a * w, b * h); }; const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#5aa2e0'); g.addColorStop(1, '#1d4aa8'); c.fillStyle = g; c.fillRect(0, 0, w, h); R(0, 0, 1, .035, '#f1f3f6'); R(0, .965, 1, .035, '#f1f3f6');
  c.lineCap = 'round'; for (let i = 0; i < 5; i++) { c.strokeStyle = i % 2 ? '#8fc4f0' : '#d6e9fa'; c.lineWidth = h * .018; c.beginPath(); for (let k = 0; k <= 40; k++) c.lineTo(w * k / 40, h * (.6 + i * .05) + Math.sin(k * .8 + i) * h * .012); c.stroke(); }
  c.fillStyle = c.strokeStyle = '#ffffff'; c.beginPath(); c.arc(w * .62, h * .5, h * .045, 0, 7); c.fill(); c.lineWidth = h * .04; c.beginPath(); c.moveTo(w * .2, h * .57); c.lineTo(w * .5, h * .545); c.lineTo(w * .66, h * .4); c.lineTo(w * .86, h * .5); c.stroke();
  c.fillStyle = '#f0b43a'; c.beginPath(); c.arc(w * .28, h * .22, h * .085, 0, 7); c.fill(); c.strokeStyle = '#7a4a18'; c.lineWidth = h * .006; for (const a of [0, 1.57]) { c.beginPath(); c.moveTo(w * .28 - Math.cos(a) * h * .085, h * .22 - Math.sin(a) * h * .085); c.lineTo(w * .28 + Math.cos(a) * h * .085, h * .22 + Math.sin(a) * h * .085); c.stroke(); } c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.font = `800 ${h * .085}px "Onest Variable", sans-serif`; c.fillText('СПОРТ', w * .5, h * .9);
};

const TRACK: P2[] = [[-422, 416], [-359, 342], [-354, 330], [-352, 318], [-355, 306], [-362, 295], [-371, 287], [-383, 283], [-395, 283], [-407, 287], [-417, 294], [-478, 366], [-484, 377], [-486, 389], [-484, 402], [-478, 413], [-468, 421], [-457, 426], [-444, 427], [-432, 423]];
const PITCH: P2[] = [[-478, 374], [-428, 416], [-360, 335], [-410, 293]];
/** The stadium: grass with its lines, a running track round it, and one open stand, blue at the ends and yellow in the middle. */
export function stadium(B: Builder) {
  const n = TRACK.length, off = (d: number) => { const o = outset(TRACK, d), s = outset(TRACK, 1), A = (p: P2[]) => Math.abs(p.reduce((q, a, i) => { const c = p[(i + 1) % n]; return q + a[0] * c[1] - c[0] * a[1]; }, 0)); return A(s) > A(TRACK) ? o : outset(TRACK, -d); }, out = off(2.4), inn = off(-2.4);
  cover('track', ...TRACK.map((_, i): P2[] => { const j = (i + 1) % n; return [out[i], out[j], inn[j], inn[i]]; })); for (const d of [-2.3, 0, 2.3]) { const o = off(d); cover('trackline', ...o.map((a, i) => stripe(a, o[(i + 1) % n], .16))); }
  pitch(B, (PITCH[0][0] + PITCH[2][0]) / 2, (PITCH[0][1] + PITCH[2][1]) / 2, Math.atan2(PITCH[2][1] - PITCH[1][1], PITCH[2][0] - PITCH[1][0]), 50, 30.5, [[1.5, 1], [30, -6], [-34, 9]]); pitches(B); pullupBars(B);
  stand(B); rail(B, off(3.6)); gate(B); cover('pave', stripe([-987, 912.3], [-991.6, 920.8], 2.2)); // the way in to the fenced pitch from Mickiewicza Street
}
function stand(B: Builder) {
  const c: P2 = [-453.5, 331.2], a = -.899, t = frame(B, c[0], c[1], a, 0), E = 24.8, hs = [-E, -12, 0, 12, E].flatMap(u => [-2.4, 2.4].map(v => heightAt(...t.P(u, v)))), y = Math.max(...hs), lo = Math.min(...hs) - y - .4, f = frame(B, c[0], c[1], a, y), YEL = hex(0xf0b81e), BLU = hex(0x2a3f9e), W: V3 = [.84, .85, .86], rows = [0, 1, 2, 3].map(i => ({ v: 1.35 - i * .92, h: .42 + i * .38 }));
  for (const [i, r] of rows.entries()) { f.box(0, r.h - .06, r.v + .02, E * 2, .06, .9, RAW.planks, hex(0xa9a394), true); f.box(0, r.h - .32, r.v + .46, E * 2, .26, .04, RAW.metal, W);
    for (let k = 0; k < 98; k++) { const u = -E + .35 + k * .505, col = u > 20.5 || u < .8 ? BLU : YEL; if ((k * 37 + i * 11) % 97 === 5) continue; const s: V3 = (k * 13 + i * 7) % 5 ? col : [col[0] * .9, col[1] * .9, col[2] * .92]; f.box(u, r.h + .32, r.v - .02, .42, .05, .38, RAW.paint, s, true); f.box(u, r.h + .36, r.v - .22, .42, .36, .05, RAW.paint, s); f.box(u, r.h, r.v - .05, .06, .32, .06, RAW.metal, W); } }
  // the white frame behind and below, its rails, steps at three places, a metal sheet at the south end
  for (let u = -E; u <= E + .01; u += 3.1) { f.bar([u, lo, -1.95], [u, 3.05, -1.95], .035, RAW.metal, W); f.bar([u, lo, 1.8], [u, .4, 1.8], .035, RAW.metal, W); f.bar([u, .36, 1.8], [u, 1.56, -1.95], .03, RAW.metal, W); f.bar([u, lo + .3, 1.8], [u, 1.4, -1.95], .02, RAW.metal, W); } for (const h of [.55, 1.05, 1.5, 2.2, 2.62, 3.05]) f.bar([-E, h, -1.95], [E, h, -1.95], h > 1.6 ? .022 : .035, RAW.metal, W); for (const u of [-E, E]) for (const h of [.5, 1]) f.bar([u, .42 + h, 1.8], [u, 1.56 + h, -1.95], .022, RAW.metal, W);
  for (const h of [.5, .95]) f.bar([-E, h, 2.35], [E, h, 2.35], .022, RAW.metal, W); for (let u = -E; u <= E + .01; u += 3.1) f.bar([u, lo, 2.35], [u, .95, 2.35], .025, RAW.metal, W); f.box(-E - .12, lo, -.1, .05, 3.1 - lo, 3.9, RAW.sheet, [.72, .74, .76]);
  // the canopy over a part of the yellow seats
  const u0 = 6.5, u1 = 15.5, top = (u: number) => 4.35 + (u1 - u) * .075; for (const u of [u0, (u0 + u1) / 2, u1]) { for (const v of [-2.25, 2.35]) f.bar([u, lo, v], [u, top(u) - .1, v], .06, RAW.metal, W, 8); for (const [d, r] of [[0, .035], [-.5, .028]]) f.bar([u, top(u) - .1 + d, -2.25], [u, top(u) - .1 + d, 2.35], r, RAW.metal, W); for (let k = 0; k < 8; k++) f.bar([u, top(u) - (k % 2 ? .1 : .6), -2.25 + k * .575], [u, top(u) - (k % 2 ? .6 : .1), -2.25 + (k + 1) * .575], .018, RAW.metal, W, 4); }
  for (const v of [-2.25, 2.35]) for (let k = 0; k < 12; k++) { const e = u0 + k * .75, z = e + .75; f.bar([e, top(e) - (k % 2 ? .1 : .6), v], [z, top(z) - (k % 2 ? .6 : .1), v], .018, RAW.metal, W, 4); f.bar([e, top(e) - .1, v], [z, top(z) - .1, v], .03, RAW.metal, W, 4); } beam(B, f, [u0 - .9, top(u0 - .9)], [u1 + .7, top(u1 + .7)], .09, -3, 3.2, RAW.metal, W, RAW.sheet, W);
  const wl = (p: P2, q: P2) => { const e = f.P(...p), g = f.P(...q); addWall(e[0], e[1], g[0], g[1], y + 3); }; wl([-E, 2.35], [E, 2.35]); wl([-E, -1.95], [E, -1.95]); wl([-E, -1.95], [-E, 2.35]); wl([E, -1.95], [E, 2.35]);
  // two concrete masts with floodlights
  for (const u of [-14, 22]) { const e = f.P(u, -4.2); if (onRoad(e[0], e[1], .4)) continue; const h = heightAt(...e); B.lathe(e[0], h - .3, e[1], [[.2, 0], [.13, 10.2], [.001, 10.25]], 10, RAW.panel, hex(0xb4b0a6)); f.box(u, h - y + 9.7, -4.05, 1.6, .08, .1, RAW.metal, W, true); for (const s of [-.55, 0, .55]) { f.box(u + s, h - y + 9.75, -3.9, .42, .32, .2, RAW.metal, hex(0x4a4c50), true); f.box(u + s, h - y + 9.79, -3.79, .34, .24, .02, RAW.night, [1, .98, .92]); } lampHeads.push(e[0], h + 9.8, e[1]); addTrunk(e[0], e[1], .25); }
}
/** The low rail round the track. */
function rail(B: Builder, p: P2[]) {
  const W: V3 = [.8, .81, .82]; p.forEach((a, i) => { const c = p[(i + 1) % p.length], l = Math.hypot(c[0] - a[0], c[1] - a[1]), k = Math.max(1, Math.round(l / 3)); let was: V3 | null = null;
    for (let j = 0; j <= k; j++) { const t = j / k, x = a[0] + (c[0] - a[0]) * t, z = a[1] + (c[1] - a[1]) * t, y = heightAt(x, z), gap = onRoad(x, z, 1) || Math.hypot(x + 476, z - 351) < 4 || Math.hypot(x + 356, z - 300) < 3 || (x < -432 && x > -474 && z < 356 && z > 303); if (!gap && j < k) B.bar([x, y - .2, z], [x, y + .95, z], .03, RAW.metal, W, 6); const now: V3 | null = gap ? null : [x, y + .92, z]; if (was && now) { B.bar(was, now, .028, RAW.metal, W, 5); B.bar([was[0], was[1] - .42, was[2]], [now[0], now[1] - .42, now[2]], .022, RAW.metal, W, 5); addWall(was[0], was[2], now[0], now[2], -999); } was = now; } });
}
/** The forged gate on the way in, both leaves open. */
function gate(B: Builder) {
  const p: P2 = [-505, 322], q: P2 = [-503, 319], m: P2 = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], a = Math.atan2(q[1] - p[1], q[0] - p[0]), y = heightAt(...m), R = hex(0x5a2320), H = 2.3, hw = 2.6, f = frame(B, m[0], m[1], a, y);
  for (const s of [-1, 1]) { f.box(s * hw, -.4, 0, .16, H + .8, .16, RAW.paint, R); addTrunk(...f.P(s * hw, 0), .15); const g = f.face(s * hw, 0, s > 0 ? -1.9 : 1.9 + Math.PI), at = (u: number, h: number): V3 => [-u, h, 0], w = 2.35, up = (u: number) => H - .35 + .45 * Math.sin(u / w * Math.PI / 2); g.bar(at(.08, .15), at(.08, up(0)), .03, RAW.paint, R); g.bar(at(w, .15), at(w, up(w)), .03, RAW.paint, R); for (const h of [.15, .55, 1.65]) g.bar(at(.08, h), at(w, h), .025, RAW.paint, R); for (let i = 0; i < 8; i++) { g.bar(at(w * i / 8, up(w * i / 8)), at(w * (i + 1) / 8, up(w * (i + 1) / 8)), .03, RAW.paint, R); g.bar(at(w * (i + .5) / 8, .55), at(w * (i + .5) / 8, up(w * (i + .5) / 8)), .014, RAW.paint, R, 4); }
    const ring = (u: number, h: number, r: number, k = 10) => { for (let i = 0; i < k; i++) { const t = i / k * 6.2832, e = (i + 1) / k * 6.2832; g.bar(at(u + Math.cos(t) * r, h + Math.sin(t) * r), at(u + Math.cos(e) * r, h + Math.sin(e) * r), .013, RAW.paint, R, 4); } }; for (let i = 0; i < 6; i++) ring(w * (i + .5) / 6 + .03, .35, .17); ring(w / 2, 1.1, .5, 4); ring(w / 2, 1.1, .28); }
}
