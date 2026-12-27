import * as THREE from 'three';
import { clamp, ctx } from './core';
import { F, W, Way, groundAt, nearestWay, node, shut } from './world';
import { PLACES, Place } from './places';
import { now as air } from './sky';
import type { Mode } from './player';
import { li } from './i18n';

/** Tours of the town from stop to stop, with a guide that finds the way over the map's own streets. The progress stays in the browser. */
type T3 = [be: string, ru: string, en: string];
export interface Tour { id: string; mode: Mode; km: number; n: T3; t: T3; stops: string[] }
export const TOURS: Tour[] = [
  { id: 'old', mode: 'foot', km: 1.4, n: ['Стары горад', 'Старый город', 'The old town'], t: ['Рынак, царква, сінагога: колішняе мястэчка каля Нёмана.', 'Рынок, церковь, синагога: бывшее местечко у Немана.', 'The market, the church, the synagogue: the small town that stood by the Neman.'], stops: ['synagogue', 'square', 'cinema', 'row', 'anne', 'culture', 'flame'] },
  { id: 'new', mode: 'foot', km: 1.6, n: ['Цэнтральная і яе скульптуры', 'Центральная и её скульптуры', 'Tsentralnaya and its sculptures'], t: ['Ад касцёла праз галоўную вуліцу да віціны, Цмока і новага храма.', 'От костёла по главной улице к витине, Дракону и новому храму.', 'From the Catholic church along the main street to the river boat, the dragon and the new church.'], stops: ['casimir', 'nemansq', 'kolas', 'tsentralnaya', 'heart', 'vicina', 'knight', 'resurrection'] },
  { id: 'river', mode: 'bike', km: 4.4, n: ['Ад вакзала да Нёмана', 'От вокзала до Немана', 'From the station to the Neman'], t: ['Праз увесь горад: муралы, паркі, плошчы і рака ў канцы.', 'Через весь город: муралы, парки, площади и река в конце.', 'Across the whole town: painted walls, parks, squares, and the river at the end.'], stops: ['bus', 'mural', 'central', 'stadium', 'barracks', 'gymnasium', 'square', 'neman'] },
  { id: 'memory', mode: 'bike', km: 5, n: ['Месцы памяці', 'Места памяти', 'Places of memory'], t: ['Помнікі, гета і старыя могілкі на захадзе горада.', 'Памятники, гетто и старое кладбище на западе города.', 'Monuments, the ghetto and the old cemetery in the west of the town.'], stops: ['flame', 'stele', 'dzerzhinsky', 'cemetery', 'ghetto', 'peace'] },
  { id: 'south', mode: 'car', km: 9.9, n: ['На Новы Свержань', 'На Новый Свержень', 'To Novy Sverzhan'], t: ['За Нёман, да суседняга мястэчка і старога бруку.', 'За Неман, к соседнему местечку и старой брусчатке.', 'Over the Neman to the neighbouring small town and its old cobbles.'], stops: ['station', 'council', 'square', 'neman', 'sverzhan', 'cobbles'] },
  { id: 'east', mode: 'car', km: 17, n: ['Сядзіба і вёскі', 'Усадьба и деревни', 'A manor and villages'], t: ['Вялікае кола па ўсходняй ваколіцы.', 'Большой круг по восточной окраине.', 'A wide circle through the country east of the town.'], stops: ['bus', 'akinchytsy', 'manor', 'slabada', 'gate', 'school4', 'nemansq'] },
];
const placeOf = (id: string) => PLACES.find(p => p.id === id)!;

// ── the ways one may take, and how far everything is from the next stop
const n3 = [1, 1, 1.03, 1.1, 1.5, 2.6], COST: Record<Mode, number[]> = { car: n3, bike: [1, 1, 1, 1, 1.15, 1.4, 1.25, 1.7], foot: [1.2, 1.15, 1.1, 1.05, 1, 1.1, 1, 1.05, 1.1] };
interface Net { links: Map<number, [to: number, way: number, k: number][]>; main: Set<Way> } const nets = new Map<Mode, Net>();
const len = (a: number, b: number) => { const [x, z] = node(a), [X, Z] = node(b); return Math.hypot(X - x, Z - z); };
function netOf(m: Mode): Net {
  let N = nets.get(m); if (N) return N; const links: Net['links'] = new Map(), add = (a: number, b: number, w: number, k: number) => { (links.get(a) ?? links.set(a, []).get(a)!).push([b, w, k]); };
  W.ways.forEach((w, i) => { if (w[0] >= COST[m].length) return; for (let k = 0; k + 1 < w[4].length; k++) { if (m !== 'foot' && shut(i, k)) continue; add(w[4][k], w[4][k + 1], i, 1); add(w[4][k + 1], w[4][k], i, -1); } });
  // only what hangs together with the street at the station square; an unconnected path would lead nowhere
  const s = nearestWay(-160, -85, 300, w => w[0] <= 2)!, seen = new Set<number>([s.way[4][s.k]]), todo = [...seen], main = new Set<Way>(); while (todo.length) for (const [b, w] of links.get(todo.pop()!) ?? []) { main.add(W.ways[w]); if (!seen.has(b)) { seen.add(b); todo.push(b); } }
  nets.set(m, N = { links, main }); return N;
}
export interface Goal { mode: Mode; place: { x: number; z: number }; x: number; z: number; w: number; k: number; t: number; dist: Map<number, number>; next: Map<number, [number, number]> }
const may = (m: Mode, w: Way, dir: number) => dir > 0 || m === 'foot' || !(w[3] & F.one);
export function goalOf(m: Mode, place: { x: number; z: number }): Goal {
  const N = netOf(m), q = nearestWay(place.x, place.z, 900, w => N.main.has(w))!, dist = new Map<number, number>(), next = new Map<number, [number, number]>(), C = COST[m], heap: [number, number][] = [];
  const push = (d: number, n: number) => { let i = heap.push([d, n]) - 1; while (i) { const p = i - 1 >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } }, pop = () => { const top = heap[0], e = heap.pop()!; if (heap.length) { heap[0] = e; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= heap[i][0]) break; [heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } } return top; };
  const a = q.way[4][q.k], b = q.way[4][q.k + 1], l = len(a, b) * C[q.way[0]]; if (may(m, q.way, 1)) { dist.set(a, l * q.t); push(l * q.t, a); } if (may(m, q.way, -1)) { const e = l * (1 - q.t); if (e < (dist.get(b) ?? 1e9)) { dist.set(b, e); push(e, b); } }
  while (heap.length) { const [d, n] = pop(); if (d > dist.get(n)!) continue; for (const [o, wi, k] of N.links.get(n) ?? []) { const w = W.ways[wi]; if (!may(m, w, -k)) continue; const e = d + len(n, o) * C[w[0]]; if (e < (dist.get(o) ?? 1e9)) { dist.set(o, e); next.set(o, [n, wi]); push(e, o); } } }
  return { mode: m, place, x: q.x, z: q.z, w: q.wi, k: q.k, t: q.t, dist, next };
}
export interface Route { p: [number, number][]; w: number[]; len: number }
/** The way from a spot to the goal: corners and, for each stretch between them, the street it follows. */
export function wayTo(g: Goal, x: number, z: number, h: number): Route | null {
  const N = netOf(g.mode), q = nearestWay(x, z, 60, w => N.main.has(w)) ?? nearestWay(x, z, 600, w => N.main.has(w)); if (!q) return null; const C = COST[g.mode][q.way[0]], a = q.way[4][q.k], b = q.way[4][q.k + 1], l = len(a, b), turn = g.mode === 'foot' ? 0 : 25, face = Math.cos(h) * q.ux + Math.sin(h) * q.uz;
  const p: [number, number][] = [[q.x, q.z]], w: number[] = [], sum = () => { let s = 0; for (let i = 0; i + 1 < p.length; i++) s += Math.hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]); return s; }; if (q.wi === g.w && q.k === g.k && may(g.mode, q.way, g.t >= q.t ? 1 : -1)) { p.push([g.x, g.z]); w.push(q.wi); return { p, w, len: sum() }; }
  const on = may(g.mode, q.way, 1) ? (g.dist.get(b) ?? 1e9) + l * (1 - q.t) * C + (face < 0 ? turn : 0) : 1e9, back = may(g.mode, q.way, -1) ? (g.dist.get(a) ?? 1e9) + l * q.t * C + (face > 0 ? turn : 0) : 1e9; if (Math.min(on, back) >= 1e9) return null;
  let n = on <= back ? b : a; p.push(node(n)); w.push(q.wi); for (let i = 0; i < 5000; i++) { const e = g.next.get(n); if (!e) break; n = e[0]; p.push(node(n)); w.push(e[1]); } p.push([g.x, g.z]); w.push(g.w); return { p, w, len: sum() };
}
/** The way of a whole tour from stop to stop, for the big map; worked out once. */
const drawnWays = new Map<string, [number, number][][]>();
export function legsOf(t: Tour) { let l = drawnWays.get(t.id); if (!l) { l = t.stops.slice(1).map((id, i) => { const g = goalOf(t.mode, placeOf(id)), a = placeOf(t.stops[i]); return wayTo(g, a.x, a.z, 0)?.p ?? []; }); drawnWays.set(t.id, l); } return l; }

/** Which way to face at the start, so that the way to the next stop lies ahead. */
export function facing(t: Tour, x: number, z: number) { const g = goalOf(t.mode, placeOf(t.stops[Math.max(1, passed(t))])), p = wayTo(g, x, z, 0)?.p, q = p?.find(q => Math.hypot(q[0] - p[0][0], q[1] - p[0][1]) > 8); return p && q ? Math.atan2(q[1] - p[0][1], q[0] - p[0][0]) : undefined; }

// ── where one is on a tour
let on = false; interface Kept { cur: string | null; at: Record<string, number>; done: string[] } let kept: Kept = { cur: null, at: {}, done: [] }, put: (v: string) => void = () => {};
export function keepTours(get: string, set: (v: string) => void) { put = set; try { const k = JSON.parse(get); if (k && typeof k === 'object') kept = { cur: TOURS.some(t => t.id === k.cur) ? k.cur : null, at: Object.fromEntries(TOURS.filter(t => k.at?.[t.id] > 0).map(t => [t.id, Math.min(t.stops.length, Math.floor(+k.at[t.id]))])), done: TOURS.filter(t => Array.isArray(k.done) && k.done.includes(t.id)).map(t => t.id) }; } catch { /* begins anew */ } }
const save = () => put(JSON.stringify(kept));
/** The tour one is led on now; the one left unfinished on an earlier visit is `pending`. */
export const current = () => on ? TOURS.find(t => t.id === kept.cur) ?? null : null, pending = () => on ? null : TOURS.find(t => t.id === kept.cur) ?? null, titleOf = (t: Tour) => t.n[li()], aboutOf = (t: Tour) => t.t[li()], passed = (t: Tour) => kept.at[t.id] ?? 0, isDone = (t: Tour) => kept.done.includes(t.id), anyProgress = () => !!kept.cur || kept.done.length > 0 || Object.keys(kept.at).length > 0;
/** A spot chosen on the map; while it is set, the guide leads there and a tour waits. */
let dest: Place | null = null; export const chosen = () => dest;
export function choose(p: Place | null) { dest = p; goal = null; route = null; wait = 0; if (!target()) hide(); }
/** The way from where one stands to a spot, to be shown before setting off; none when it is out of reach. */
export const tryOut = (m: Mode, p: { x: number; z: number }, x: number, z: number, h: number) => wayTo(goalOf(m, p), x, z, h);
export const target = (): Place | null => { if (dest) return dest; const t = current(); return t && passed(t) < t.stops.length ? placeOf(t.stops[passed(t)]) : null; };
/** Takes up a tour, from its beginning when it was finished; says where to stand and how to go. */
export function begin(t: Tour) { if (passed(t) >= t.stops.length) kept.at[t.id] = 0; kept.cur = t.id; on = true; dest = null; goal = null; route = null; save(); return { p: placeOf(t.stops[Math.max(0, passed(t) - 1)]), mode: t.mode }; }
export function leave() { kept.cur = null; on = false; goal = null; route = null; hide(); save(); }
export function resetTours() { on = false; kept = { cur: null, at: {}, done: [] }; goal = null; route = null; hide(); save(); }
/** On to the stop after this one; true when that was the last. */
export function advance() { const t = current(); if (!t) return false; kept.at[t.id] = passed(t) + 1; goal = null; route = null; const end = kept.at[t.id] >= t.stops.length; if (end) { if (!isDone(t)) kept.done.push(t.id); kept.cur = null; on = false; hide(); } save(); return end; }

// ── the guide
export let route: Route | null = null; let goal: Goal | null = null, wait = 0;
/** Where the tour leads now, for the autopilot. */
export const aimed = (m: Mode) => { const p = target(); return !p ? null : goal && goal.mode === m && goal.place === p ? goal : goal = goalOf(m, p); };
export interface Say { turn: number; d: number; left: number; street: number; round: boolean }
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** The next thing to do: how far to the corner, which way it turns (radians, right is positive), and into which street. */
function sayOf(r: Route, h: number): Say {
  const at = (s: number): [number, number] => { for (let i = 0; i + 1 < r.p.length; i++) { const [a, b] = r.p[i], [c, d] = r.p[i + 1], l = Math.hypot(c - a, d - b); if (s <= l && l > 0) return [a + (c - a) * s / l, b + (d - b) * s / l]; s -= l; } return r.p[r.p.length - 1]; }, dir = (s: number, e: number) => { const [a, b] = at(Math.max(0, s)), [c, d] = at(Math.min(r.len, e)); return Math.atan2(d - b, c - a); };
  const first = wrap(dir(0, Math.min(10, r.len)) - h); if (Math.abs(first) > 2.1 && r.len > 12) return { turn: Math.PI, d: 0, left: r.len, street: -1, round: true }; if (Math.abs(first) > .9 && r.len > 6) return { turn: first, d: 0, left: r.len, street: W.ways[r.w[0]][1], round: false };
  let s = 0; for (let i = 1; i + 1 < r.p.length; i++) { s += Math.hypot(r.p[i][0] - r.p[i - 1][0], r.p[i][1] - r.p[i - 1][1]); if (s < 5 || r.len - s < 8) continue; const t = wrap(dir(s + 1, s + 13) - dir(s - 13, s - 1)); if (Math.abs(t) > .7) { let q = 0, st = -1; for (let k = 0; k + 1 < r.p.length; k++) { q += Math.hypot(r.p[k + 1][0] - r.p[k][0], r.p[k + 1][1] - r.p[k][1]); if (q > s + 8) { st = W.ways[r.w[k]][1]; break; } } return { turn: t, d: s, left: r.len, street: st, round: false }; } }
  return { turn: 0, d: r.len, left: r.len, street: -1, round: false };
}
export function guide(dt: number, mode: Mode, x: number, y: number, z: number, h: number): { say: Say | null; here: Place | null } {
  const p = target(); if (!p) { hide(); return { say: null, here: null }; } if (!goal || goal.mode !== mode || goal.place !== p) { goal = goalOf(mode, p); wait = 0; }
  if (Math.hypot(p.x - x, p.z - z) < Math.min(p.r, mode === 'foot' ? 26 : 40) || Math.hypot(goal.x - x, goal.z - z) < (mode === 'car' ? 16 : 9)) return { say: null, here: p };
  wait -= dt; if (wait <= 0 || !route) { wait = .25; route = wayTo(goal, x, z, h); } draw(mode, x, y, z); return { say: route && sayOf(route, h), here: null };
}

// ── what shows the way on the ground: a row of arrows and a column of light over the stop
const MAX = 26; let arrows: THREE.InstancedMesh | null = null, beam: THREE.Mesh, amber: THREE.MeshBasicMaterial, light: THREE.ShaderMaterial; const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e4 = new THREE.Euler(), at4 = new THREE.Vector3(), size = new THREE.Vector3();
function make() {
  const s = new THREE.Shape(); s.moveTo(1.9, 0); s.lineTo(-.1, 1.1); s.lineTo(-1.5, 1.1); s.lineTo(.4, 0); s.lineTo(-1.5, -1.1); s.lineTo(-.1, -1.1); s.closePath(); const g = new THREE.ShapeGeometry(s); g.rotateX(-Math.PI / 2);
  amber = new THREE.MeshBasicMaterial({ color: 0xffb21e, transparent: true, opacity: .92, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, side: THREE.DoubleSide }); arrows = new THREE.InstancedMesh(g, amber, MAX); arrows.frustumCulled = false; arrows.renderOrder = 3; ctx.scene.add(arrows);
  const c = new THREE.CylinderGeometry(1, 1, 1, 28, 1, true); c.translate(0, .5, 0); light = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, k: { value: 1 } }, vertexShader: 'varying float h; varying float a; void main(){ h = position.y; a = atan(position.z, position.x); gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }', fragmentShader: 'uniform float t, k; varying float h, a; void main(){ float s = pow(1.-h, 2.2); float b = .75+.25*sin(h*60.-t*4.); gl_FragColor = vec4(vec3(1.,.72,.16)*k, s*b*.62); }' }); beam = new THREE.Mesh(c, light); beam.frustumCulled = false; beam.renderOrder = 4; ctx.scene.add(beam);
}
export function hide() { if (arrows) arrows.visible = beam.visible = false; }
function draw(mode: Mode, x: number, y: number, z: number) {
  if (!arrows) make(); const r = route; if (!r || !goal) { hide(); return; } arrows!.visible = beam.visible = true; const t = performance.now() / 1000, gap = mode === 'car' ? 7 : mode === 'bike' ? 5 : 3.2, k = mode === 'car' ? .95 : mode === 'bike' ? .62 : .42, dim = 1 - .35 * air.dark; amber.color.setRGB(1 * dim, .45 * dim, .02 * dim); light.uniforms.t.value = t; light.uniforms.k.value = dim * clamp((Math.hypot(goal.x - ctx.camera.position.x, goal.z - ctx.camera.position.z) - 4) / 14, 0, 1);
  let n = 0, s = -((t * (mode === 'car' ? 5 : 2.4)) % gap) + gap * .8, h = y; for (let i = 0; i + 1 < r.p.length && n < MAX; i++) { const [a, b] = r.p[i], [c, d] = r.p[i + 1], l = Math.hypot(c - a, d - b); if (l < .01) continue; const u = (c - a) / l, v = (d - b) / l, W1 = W.ways[r.w[i]], o = W1[0] > 4 ? 0 : mode === 'foot' ? (W1[3] & F.bridge || W1[0] > 3 ? W1[2] * .3 : W1[2] / 2 + .9) : W1[3] & F.one ? 0 : Math.min(W1[2] / 4, 2); while (s < l && n < MAX) { if (s >= 0) { const X = a + u * s - v * o, Z = b + v * s + u * o; h = groundAt(X, Z, h + .6); const f = groundAt(X + u * .8, Z + v * .8, h + .6), near = clamp((Math.hypot(X - x, Z - z) - 1.2) / 2, 0, 1), end = clamp((MAX - n) / 6, 0, 1); e4.set(0, -Math.atan2(v, u), Math.atan2(clamp(f - h, -.6, .6), .8), 'YXZ'); arrows!.setMatrixAt(n++, m4.compose(at4.set(X, h + .12, Z), q4.setFromEuler(e4), size.setScalar(Math.max(.001, k * near * end)))); } s += gap; } s -= l; }
  arrows!.count = n; arrows!.instanceMatrix.needsUpdate = true; const far = Math.hypot(goal.x - x, goal.z - z), w = clamp(far / 90, 1, 4) * 1.5; beam.position.set(goal.x, groundAt(goal.x, goal.z) - .3, goal.z); beam.scale.set(w, clamp(far * .25, 14, 60), w);
}
/** For the maps: the stops of the present tour, those passed and those ahead. */
export const stopsNow = () => { const t = current(); return t ? t.stops.map((id, i) => ({ ...placeOf(id), no: i + 1, got: i < passed(t), next: i === passed(t) })) : []; };
