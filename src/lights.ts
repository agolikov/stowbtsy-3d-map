import * as THREE from 'three';
import { AIR, Builder, L, U, V3, ctx, hash2, lerp } from './core';
import { W, addTrunk, heightAt, insideOf, nearestWay, onRoad } from './world';
import { ELKA, festive } from './elka';
import { now as air, onLights } from './sky';

/** The evening lights over the central streets, up for as long as the New Year tree stands: figures on the lamp posts, a string of bulbs from post to post, and curtains of light across the road.
 *  The frames and wires hang there by day too; the bulbs come on at dusk. They only breathe and run slowly: nothing here may flash. */
const STREETS = ['Центральная улица', 'Ленинская улица', 'Социалистическая улица'], FAR = 1250;
export interface Post { wi: number; x: number; y: number; z: number; /** along the street */ ux: number; uz: number; /** from the middle of the street to the post, which stands on its left */ o: number; /** the post before it on the same wire */ before: Post | null }
/** The lamp posts of the town, written down by `props.ts` as it puts them up. */
export const lampPosts: Post[] = [];

const WARM: V3 = [1, .72, .34], GOLD: V3 = [1, .58, .16], ICE: V3 = [.62, .82, 1], RED: V3 = [1, .2, .12], GREEN: V3 = [.24, .9, .36], steel: V3 = [.62, .64, .66], dark: V3 = [.12, .12, .13];
/** Figures as lines in their own plane, about a metre and a half high: points, and the colour. */
type Line = [number[][], V3]; const ring = (n: number, r: number, a0 = 0) => Array.from({ length: n + 1 }, (_, i) => [Math.cos(a0 + i / n * Math.PI * 2) * r, Math.sin(a0 + i / n * Math.PI * 2) * r]);
const flake = (r: number): Line[] => { const out: Line[] = [[ring(6, r * .3), ICE]]; for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + Math.PI / 6, c = Math.cos(a), s = Math.sin(a), P = (d: number, e: number) => [c * d - s * e, s * d + c * e]; out.push([[[0, 0], P(r, 0)], ICE], [[P(r * .82, r * .2), P(r * .6, 0), P(r * .82, -r * .2)], ICE]); } return out; };
const star = (r: number, x = 0, y = 0): number[][] => Array.from({ length: 11 }, (_, i) => { const a = Math.PI / 2 + i / 10 * Math.PI * 2, q = i % 2 ? r * .42 : r; return [x + Math.cos(a) * q, y + Math.sin(a) * q]; });
const FIGURES: Line[][] = [flake(.78), [[star(.42, .3, .32), GOLD], ...[0, 1, 2].map(i => [[[.05 - i * .04, .18 - i * .16], [-.35, -.12 - i * .13], [-.72 + i * .1, -.62 - i * .06]], WARM] as Line)], flake(.78), [[[[0, .78], [-.3, .3], [-.14, .3], [-.44, -.16], [-.2, -.16], [-.56, -.66], [.56, -.66], [.2, -.16], [.44, -.16], [.14, .3], [.3, .3], [0, .78]], GREEN], [[[-.1, -.66], [-.1, -.86], [.1, -.86], [.1, -.66]], GOLD], [star(.15, 0, .8), RED]]];

export function winterLights(at: (x: number, z: number) => Builder) {
  if (!festive()) return; const pos: number[] = [], tint: number[] = [], kind: number[] = [];
  /** `run` is where the bulb stands in a slow wave, below zero for one that only breathes; `size` in metres. */
  const bulb = (p: V3, c: V3, run: number, size = .1, k = 1) => { pos.push(...p); tint.push(c[0] * k, c[1] * k, c[2] * k); kind.push(run, size); };
  const names = new Set(W.names.flatMap((n, i) => STREETS.includes(n[1]) ? [i] : [])), posts = lampPosts.filter(p => names.has(W.ways[p.wi][1]) && Math.hypot(p.x - ELKA.x, p.z - ELKA.z) < FAR), mine = new Set(posts);
  /** A figure in the plane across the street, seen by whoever comes along it. */
  const figure = (B: Builder, lines: Line[], c: V3, ax: number, az: number, k = 1) => {
    const P = ([a, h]: number[]): V3 => [c[0] + ax * a * k, c[1] + h * k, c[2] + az * a * k];
    for (const [pts, col] of lines) for (let i = 0; i + 1 < pts.length; i++) { const a = P(pts[i]), b = P(pts[i + 1]), l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(1, Math.round(l / .095)); B.bar(a, b, .012, L.metal, steel, 4); for (let j = 0; j < n; j++) { const t = j / n; bulb([lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)], col, -1, .085); } }
    bulb(c, lines[0][1], -1, 4.2 * k, .11);
  };
  const sagged = (a: V3, b: V3, sag: number) => (t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t) - sag * 4 * t * (1 - t), lerp(a[2], b[2], t)], cord = (B: Builder, f: (t: number) => V3, n: number) => { for (let i = 0; i < n; i++) B.bar(f(i / n), f((i + 1) / n), .009, L.plain, dark, 3); };
  posts.forEach((p, i) => {
    const B = at(p.x, p.z), ix = -p.uz, iz = p.ux, D = 2 * p.o; // towards the middle of the street
    // the figure on its bracket, over the kerb and high above any lorry
    const h = 5.7, m: V3 = [p.x + ix * 1.02, p.y + h, p.z + iz * 1.02]; for (const e of [-.62, .62]) B.bar([p.x, p.y + h + e, p.z], [p.x + ix * .34, p.y + h + e, p.z + iz * .34], .018, L.metal, steel, 4); B.bar([p.x + ix * .34, p.y + h - .7, p.z + iz * .34], [p.x + ix * .34, p.y + h + .7, p.z + iz * .34], .016, L.metal, steel, 4); figure(B, FIGURES[i % FIGURES.length], m, ix, iz);
    // from post to post
    if (p.before && mine.has(p.before)) { const q = p.before, d = Math.hypot(q.x - p.x, q.z - p.z); if (d < 60) { const f = sagged([q.x, q.y + 7.2, q.z], [p.x, p.y + 7.2, p.z], .9), n = Math.round(d / .62); cord(B, f, 12); for (let k = 1; k < n; k++) { const c = f(k / n); bulb([c[0], c[1] - .05, c[2]], WARM, -1, .13); } } }
    // across the road, from every other post to a mast on the far side, where there is room for one
    if (i % 2) return; const X = p.x + ix * D, Z = p.z + iz * D, n = nearestWay(X, Z, 6, () => true); if (n && n.d < n.way[2] / 2 + .4 || onRoad(X, Z, .5) || insideOf(X, Z) >= 0 || [0, 1, 2, 3].some(k => insideOf(X + Math.cos(k * 1.571) * .9, Z + Math.sin(k * 1.571) * .9) >= 0)) return;
    const Y = heightAt(X, Z), top = 7.5; if (Math.abs(Y - p.y) > 1.5) return; B.lathe(X, Y - .3, Z, [[.1, 0], [.1, .8], [.065, .95], [.05, top + .35], [.001, top + .45]], 8, L.metal, steel); addTrunk(X, Z, .12);
    const f = sagged([p.x, p.y + top, p.z], [X, Y + top, Z], .45); cord(B, f, 10); const strands = Math.round(D / .42), mid = Math.floor(strands / 2);
    for (let k = 1; k < strands; k++) { const c = f(k / strands), centre = Math.abs(k - mid) < 3; bulb(c, ICE, -1, .1); if (centre) continue; const len = .35 + hash2(i * 3.1 + k, 7.7) * .95, z = Math.round(len / .14); B.bar(c, [c[0], c[1] - len, c[2]], .004, L.plain, dark, 3); for (let j = 1; j <= z; j++) bulb([c[0], c[1] - j / z * len, c[2]], ICE, hash2(k, i) + j / z * .5, .085); }
    const c = f(mid / strands); figure(B, FIGURES[0], [c[0], c[1] - .78, c[2]], ix, iz, .95);
  });
  if (!pos.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('tint', new THREE.Float32BufferAttribute(tint, 3)); g.setAttribute('kind', new THREE.Float32BufferAttribute(kind, 2));
  // far away a bulb is smaller than a dot of the screen: it stays a dot and grows fainter instead
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { clock: U.time, uW: AIR.uW, sc: { value: 500 }, vis: { value: 9000 } },
    vertexShader: `attribute vec3 tint; attribute vec2 kind; uniform float clock, sc, vis; uniform vec4 uW; varying vec3 c; varying float soft;
      void main(){ vec4 p = modelViewMatrix*vec4(position,1.); float d = length(p.xyz), want = sc*kind.y*2.2/max(d,1.), px = clamp(want,1.6,170.); soft = step(1.,kind.y);
        float wave = kind.x < 0. ? .9+.1*sin(clock*.9+position.x*.35+position.z*.27) : .42+.58*pow(.5+.5*cos(6.2832*(kind.x-clock*.22)),3.);
        c = tint*wave*uW.z*min(1.,pow(want/px,1.15))*exp(-d/vis*2.2)*mix(1.,smoothstep(1.5,7.,d),soft); gl_Position = projectionMatrix*p; gl_PointSize = px; if (d > 900.) gl_Position = vec4(2.,2.,2.,1.); }`,
    fragmentShader: 'varying vec3 c; varying float soft; void main(){ float r = length(gl_PointCoord-.5)*2., a = soft > .5 ? pow(max(1.-r,0.),2.2) : smoothstep(.62,.3,r)*1.5+pow(max(1.-r,0.),2.)*.55; gl_FragColor = vec4(c*a,1.); }' });
  const all = new THREE.Points(g, m); all.frustumCulled = false; all.renderOrder = 6; all.visible = false; ctx.scene.add(all); onLights.push(() => { all.visible = air.dark > .04; m.uniforms.sc.value = ctx.renderer.domElement.height * .9; m.uniforms.vis.value = air.vis; });
}
