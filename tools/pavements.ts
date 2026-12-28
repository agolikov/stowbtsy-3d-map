/** Lays the net of pavements that the people of the town walk on, into public/world/walk.json.
 * Run after the town is rebuilt: node tools/pavements.ts */
import { readFile, writeFile } from 'node:fs/promises';
import { F, W, deckAt, loadWorld, node, surfaceAt, surfaceTriangle } from '../src/world.ts';
import { crossingLinks } from '../src/roadside.ts';
import { addSpot, footing, indexZebras, join, spots, spotsNear, walkable } from '../src/pavement.ts';

type P2 = [number, number];
const STEP = 2.5, at = (i: number): P2 => [spots[i].x, spots[i].z], far = (a: number, b: number) => Math.hypot(spots[a].x - spots[b].x, spots[a].z - spots[b].z);
/** A line in steps of some 2.5 m that keeps its own corners. */
function steps(p: P2[]): P2[] {
  const out: P2[] = [p[0]];
  for (let i = 1; i < p.length; i++) { const [a, b] = [p[i - 1], p[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / STEP)); for (let k = 1; k <= n; k++) out.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); }
  return out;
}
/** The line `o` metres to the side, mitred at the bends. */
function beside(p: P2[], o: number): P2[] {
  return p.map((q, i) => {
    const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], d = (s: P2, e: P2): P2 => { const l = Math.hypot(e[0] - s[0], e[1] - s[1]) || 1; return [(e[0] - s[0]) / l, (e[1] - s[1]) / l]; };
    const u = i ? d(a, q) : d(q, b), v = i < p.length - 1 ? d(q, b) : u, mx = -(u[1] + v[1]), mz = u[0] + v[0], l = Math.hypot(mx, mz) || 1, c = Math.max(.5, (mx * -u[1] + mz * u[0]) / l);
    return [q[0] + mx / l * o / c, q[1] + mz / l * o / c];
  });
}
function build() {
  const ends: number[] = [], shared = new Map<number, number>();
  /** Lays a line where it can be walked, in as many pieces as it takes. */
  const lay = (p: P2[], over: boolean, ids?: Map<string, number>) => {
    let last = -1, from: P2 = p[0];
    for (const q of p) {
      const good = over || footing(...q) !== null, id = ids?.get(q[0] + ',' + q[1]);
      if (!good) { if (last >= 0) ends.push(last); last = -1; continue; }
      const old = id === undefined ? undefined : shared.get(id), n = old ?? addSpot(...q); if (id !== undefined && old === undefined) shared.set(id, n);
      if (last >= 0 && (over || walkable(from, q))) join(last, n); else { if (last >= 0) ends.push(last); ends.push(n); }
      last = n; from = q;
    }
    if (last >= 0) ends.push(last);
  };
  for (const w of W.ways) {
    const p = w[4].map(node) as P2[]; if (p.length < 2) continue;
    if (w[0] >= 6 && w[0] <= 8) { if (w[3] & F.dirt) continue; lay(steps(p), !!(w[3] & F.bridge), new Map(w[4].map((n, i) => [p[i][0] + ',' + p[i][1], n]))); }
    // the pavements that the world builder lays beside the streets
    else if (w[0] <= 3 && !(w[3] & F.dirt)) for (const s of [1, -1]) lay(steps(beside(p, s * (w[2] / 2 + (w[0] === 3 ? .775 : 1.05)))), false);
  }
  for (const [x, z, a, b, w] of W.cross) {
    const l = Math.hypot(a, b), u = -b / l, v = a / l, out: P2[] = [];
    for (const s of [1, -1]) { let d = w / 2; while (d < w / 2 + 8 && footing(x + u * d * s, z + v * d * s) !== 'pavement') d += .2; if (d < w / 2 + 8) out.push([x + u * (d + .6) * s, z + v * (d + .6) * s]); }
    if (out.length === 2 && walkable(out[0], out[1])) lay(steps(out), false);
  }
  // pieces meet where one ends beside another
  for (const e of new Set(ends)) { const s = spots[e]; let n = 0; for (const o of spotsNear(s.x, s.z, 4.5).filter(o => o !== e).sort((p, q) => Math.hypot(spots[p].x - s.x, spots[p].z - s.z) - Math.hypot(spots[q].x - s.x, spots[q].z - s.z))) { if (n > 1) break; if (s.to.includes(o) || !walkable([s.x, s.z], [spots[o].x, spots[o].z])) continue; join(e, o); n++; } }
}
function part(a: number, b: number) { spots[a].to = spots[a].to.filter(t => t !== b); spots[b].to = spots[b].to.filter(t => t !== a); }
/** Takes away the short stubs past a corner, and the places in the middle of a straight stretch. */
function thin() {
  for (let i = 0; i < spots.length; i++) {
    if (spots[i].to.length !== 1) continue; const way = [i, spots[i].to[0]]; let len = far(way[0], way[1]);
    while (len <= 5 && way.length < 9 && spots[way[way.length - 1]].to.length === 2) { const a = way[way.length - 1], n = spots[a].to.find(t => t !== way[way.length - 2])!; len += far(a, n); way.push(n); }
    if (len <= 5 && spots[way[way.length - 1]].to.length > 2) for (let k = 1; k < way.length; k++) part(way[k - 1], way[k]);
  }
  spots.forEach((s, i) => {
    if (s.to.length !== 2) return; const [a, b] = s.to, p = at(a), q = at(b), l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l > 14 || spots[a].to.includes(b)) return;
    if (Math.abs((q[0] - p[0]) * (s.z - p[1]) - (q[1] - p[1]) * (s.x - p[0])) / (l || 1) > .12 || (s.x - p[0]) * (q[0] - s.x) + (s.z - p[1]) * (q[1] - s.z) < 0 || !walkable(p, q)) return; part(a, i); part(i, b); join(a, b);
  });
}
/** Drops the few stretches that touch the street even by a hand's breadth. */
function strict() {
  for (const s of spots) { s.x = Math.round(s.x * 100) / 100; s.z = Math.round(s.z * 100) / 100; }      // as they are written down
  spots.forEach((s, i) => { for (const t of [...s.to]) { if (t < i) continue; const l = far(i, t), n = Math.ceil(l / .1), q = spots[t]; for (let k = 0; k <= n; k++) { const x = s.x + (q.x - s.x) * k / n, z = s.z + (q.z - s.z) * k / n; if (surfaceAt(x, z) === 'asphalt' && !footing(x, z) && deckAt(x, z, 1e9) < -1e8) { part(i, t); break; } } } });
}
/** Leaves out the scraps too short for a walk. */
function pack(least: number) {
  const net = new Set<number>(), keep = new Map<number, number>(), p: number[] = [], e: number[] = [], long: number[] = [];
  spots.forEach((_, i) => { if (net.has(i)) return; const all = [i]; net.add(i); let len = 0; for (const a of all) for (const t of spots[a].to) { len += far(a, t) / 2; if (!net.has(t)) { net.add(t); all.push(t); } } if (len >= least) { long.push(len); for (const a of all) { keep.set(a, keep.size); p.push(Math.round(spots[a].x * 100), Math.round(spots[a].z * 100)); } } });
  for (const [a, n] of keep) for (const t of spots[a].to) if (keep.get(t)! > n) e.push(n, keep.get(t)!); long.sort((a, b) => b - a);
  console.log(`${keep.size} places, ${e.length / 2} stretches, ${Math.round(long.reduce((a, b) => a + b, 0) / 1000)} km in ${long.length} nets, the longest ${Math.round(long[0] / 1000)} km`); return { p, e };
}
const root = new URL('../public/', import.meta.url), get = globalThis.fetch;
globalThis.fetch = async path => new Response(await readFile(new URL(String(path), root))); await loadWorld(() => {}); globalThis.fetch = get;
for (const p of crossingLinks()) for (let i = 1; i + 1 < p.length; i++) surfaceTriangle('path', ...p[0], ...p[i], ...p[i + 1]);
indexZebras(); build(); thin(); strict(); await writeFile(new URL('world/walk.json', root), JSON.stringify(pack(60)));
