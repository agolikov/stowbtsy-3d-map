import * as THREE from 'three';
import { CSM } from 'three/examples/jsm/csm/CSM.js';

export type V3 = [number, number, number];
export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** Frame-rate independent easing towards a target. */
export const damp = (a: number, b: number, k: number, dt: number) => lerp(a, b, 1 - Math.exp(-k * dt));
export const wrap = (a: number) => { a = (a + Math.PI) % (2 * Math.PI); return a < 0 ? a + Math.PI : a - Math.PI; };
/** Repeatable random numbers. */
export function rng(seed: number) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
export const hash2 = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
export function hex(c: number): V3 { return [(c >> 16 & 255) / 255, (c >> 8 & 255) / 255, (c & 255) / 255]; }
/** A colour noted from a photograph, for a wall or a fence: sunlight and the picture's own contrast deepen it again. */
export const calm = (c: number): V3 => { const q = hex(c), g = q[0] * .3 + q[1] * .59 + q[2] * .11; return q.map(e => g + (e - g) * .74) as V3; };

export const SUN = new THREE.Vector3(Math.cos(1.95) * .8, .62, Math.sin(1.95) * .8).normalize();   // from the south-south-west, an autumn afternoon
export const U = { time: { value: 0 }, eye: { value: new THREE.Vector3() }, sun: { value: SUN } };

/** The air as the shaders see it: snow, wet, lamps, lit windows; ice, rain, snowfall, daylight; the tint of the grass; the street lamps' light from above; four pairs of headlights. */
// Wind in metres per second, its integrated displacement, and broken cloud cover.
export const AIR = { uWind: { value: new THREE.Vector4() }, uShade: { value: 0 }, uW: { value: new THREE.Vector4() }, uW2: { value: new THREE.Vector4() }, uG: { value: new THREE.Vector3(1, 1, 1) }, tLamp: { value: null as THREE.Texture | null }, uBp: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, uBd: { value: [0, 1, 2, 3].map(() => new THREE.Vector3(1, 0, 0)) } };
export const FOG = { dir: { x: 0, y: 1, z: 0 }, glow: { x: 1, y: 1, z: 1 }, k: { value: .65 } };
const AIR_GLSL = `
uniform vec4 uW, uW2, uBp[4], uWind; uniform float uShade; uniform vec3 uG, uBd[4]; uniform sampler2D tLamp;
float airH(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float airN(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(airH(i),airH(i+vec2(1,0)),f.x), mix(airH(i+vec2(0,1)),airH(i+vec2(1,1)),f.x), f.y); }
vec3 nightLight(vec3 P, vec3 N){ vec2 L = texture2D(tLamp, (P.xz+3840.)/7680.).rg; vec3 o = vec3(1.,.70,.38)*L.r*3.2*(.3+.7*max(N.y,0.))*smoothstep(11.,3.5,P.y-L.g*127.5);
  for (int i=0;i<4;i++) if (uBp[i].w > .5) { vec3 d = P-uBp[i].xyz; float l = length(d); d /= max(l,.01); float c = dot(d,uBd[i]); o += vec3(1.,.93,.78)*(smoothstep(.86,.985,c)*1.5+smoothstep(.55,.9,c)*.14)*smoothstep(.1,1.2,l)*(.25+.75*max(dot(N,-d),0.)+.35*max(N.y,0.))*9./(9.+l*l*.13)*smoothstep(75.,40.,l); } return o; }`;
export interface Ctx { scene: THREE.Scene; camera: THREE.PerspectiveCamera; renderer: THREE.WebGLRenderer; csm: CSM; low: boolean }
export const ctx = {} as Ctx;

type Patch = (s: THREE.WebGLProgramParametersWithUniforms) => void;
/** A standard material lit by the cascaded sun, with its shader patched. */
export function material(p: THREE.MeshStandardMaterialParameters, key: string, patch?: Patch, on: { snow?: string; wet?: string; lit?: string; even?: string } = {}) {
  const m = new THREE.MeshStandardMaterial(p);
  ctx.csm.setupMaterial(m);
  const base = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => { base.call(m, s, r); s.uniforms.uTime = U.time; s.uniforms.uEye = U.eye; s.uniforms.uSun = U.sun; Object.assign(s.uniforms, AIR); patch?.(s);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + AIR_GLSL).replace('#include <lights_physical_fragment>', `
      vec3 aP = cameraPosition + (vec4(vFogView,0.)*viewMatrix).xyz, aN = (vec4(normal,0.)*viewMatrix).xyz; float aFar = length(vFogView);
      if (uW.y > .01) { float k = uW.y*(${on.wet ?? '1.'})*(.35+.65*smoothstep(.1,.8,aN.y)); diffuseColor.rgb *= 1.-.38*k; roughnessFactor = mix(roughnessFactor, min(roughnessFactor,.42), k); }
      if (uW.x > .01) { float n = airN(aP.xz*1.3)*.6+airN(aP.xz*5.1+aP.y)*.4; n = mix(n,.5,max(smoothstep(30.,220.,aFar),${on.even ?? '0.'})); float up = smoothstep(.38,.72,aN.y+(n-.5)*.3), s = uW.x*(${on.snow ?? '1.'}); float k = up*smoothstep(n*.5,n*.5+.45,s*1.2); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.74,.78,.84)*(.93+.1*n), k); roughnessFactor = mix(roughnessFactor,.82,k); metalnessFactor *= 1.-k; }
      #include <lights_physical_fragment>`).replace('#include <opaque_fragment>', `
      // Moving shade affects direct sunlight only. Leave the sky fill, windows and lamps alone.
      if (uShade > .001) {
        vec2 cloudUV = (aP.xz-uWind.zw)*.0038;
        float shadow = smoothstep(.36,.74,airN(cloudUV)*.72+airN(cloudUV*2.7)*.28);
        outgoingLight -= (reflectedLight.directDiffuse+reflectedLight.directSpecular)*shadow*uShade;
      }
      if (uW.z > .004) outgoingLight += diffuseColor.rgb*nightLight(aP, aN)*uW.z*(${on.lit ?? '1.'});\n#include <opaque_fragment>`); };
  m.customProgramCacheKey = () => key;
  return m;
}

export function loadImage(url: string) {
  return new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(`could not load ${url}`)); i.src = url; });
}
/** A strip of square pictures becomes an array texture. */
export async function textureArray(url: string, srgb: boolean) {
  const im = await loadImage(url), s = im.width, n = im.height / s;
  const c = document.createElement('canvas'); c.width = s; c.height = im.height;
  const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(im, 0, 0);
  const t = new THREE.DataArrayTexture(new Uint8Array(g.getImageData(0, 0, s, im.height).data.buffer), s, s, n);
  t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true; return t;
}

/** What a surface is made of: layers of the building texture array, then plain kinds. */
export const L = { plaster: 0, brick: 1, white: 2, siding: 3, panel: 4, pbrick: 5, sheet: 6, planks: 7, wave: 8, tile: 9, bitumen: 10, clay: 11, worn: 12, slate: 13, bark: 14, bark2: 15,
  plain: 16, glass: 17, metal: 18, glow: 19, paint: 20, cloth: 21, skin: 22, car: 23, chrome: 24, lamp: 25, tail: 26, grille: 27, rubber: 28, night: 29, win: 30, hall: 31, slats: 144, stripes: 146, tiles: 148 } as const;
export const TINT = 32;       // added to a layer: takes the instance's colour
export const FRESH = 64;      // added to a layer: newly painted, its picture and stains are faint

/** Collects triangles for the one material all built things share. */
export class Builder {
  p: number[] = []; n: number[] = []; u: number[] = []; c: number[] = []; i: number[] = [];
  m = new THREE.Matrix4(); private hasM = false; private v = new THREE.Vector3(); private nm = new THREE.Matrix3();
  at(m: THREE.Matrix4 | null) { if (m) { this.m.copy(m); this.nm.getNormalMatrix(m); this.hasM = true; } else this.hasM = false; return this; }
  place(x: number, y: number, z: number, yaw = 0, s = 1) { return this.at(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), new THREE.Vector3(s, s, s))); }
  get count() { return this.p.length / 3; }
  vert(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number, l: number, col: V3) {
    if (this.hasM) { const q = this.v.set(x, y, z).applyMatrix4(this.m); x = q.x; y = q.y; z = q.z; q.set(nx, ny, nz).applyMatrix3(this.nm).normalize(); nx = q.x; ny = q.y; nz = q.z; }
    this.p.push(x, y, z); this.n.push(nx * 127, ny * 127, nz * 127, 0); this.u.push(u, v); this.c.push(col[0] * 255, col[1] * 255, col[2] * 255, l);
    return this.p.length / 3 - 1;
  }
  /** Four corners, counter-clockwise seen from outside; uv in metres from the first corner unless given. */
  quad(a: V3, b: V3, c: V3, d: V3, l: number, col: V3, uv?: number[], nrm?: V3) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const q = Math.hypot(nx, ny, nz) || 1; nx /= q; ny /= q; nz /= q;
    if (nrm) [nx, ny, nz] = nrm;
    const w = Math.hypot(ux, uy, uz), h = Math.hypot(vx, vy, vz); uv ??= [0, 0, w, 0, w, h, 0, h];
    const k = this.vert(...a, nx, ny, nz, uv[0], uv[1], l, col); this.vert(...b, nx, ny, nz, uv[2], uv[3], l, col); this.vert(...c, nx, ny, nz, uv[4], uv[5], l, col); this.vert(...d, nx, ny, nz, uv[6], uv[7], l, col);
    this.i.push(k, k + 1, k + 2, k, k + 2, k + 3); return this;
  }
  tri(a: V3, b: V3, c: V3, l: number, col: V3, uv: number[]) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const q = Math.hypot(nx, ny, nz) || 1; nx /= q; ny /= q; nz /= q;
    const k = this.vert(...a, nx, ny, nz, uv[0], uv[1], l, col); this.vert(...b, nx, ny, nz, uv[2], uv[3], l, col); this.vert(...c, nx, ny, nz, uv[4], uv[5], l, col); this.i.push(k, k + 1, k + 2); return this;
  }
  /** A box standing on (x, y, z), turned by yaw; sx along its own x. */
  box(x: number, y: number, z: number, sx: number, sy: number, sz: number, l: number, col: V3, yaw = 0, bottom = false, top = l) {
    const c = Math.cos(yaw), s = Math.sin(yaw), X = sx / 2, Z = sz / 2;
    const P = (a: number, h: number, b: number): V3 => [x + a * c + b * s, y + h, z - a * s + b * c];
    this.quad(P(-X, 0, Z), P(X, 0, Z), P(X, sy, Z), P(-X, sy, Z), l, col); this.quad(P(X, 0, -Z), P(-X, 0, -Z), P(-X, sy, -Z), P(X, sy, -Z), l, col);
    this.quad(P(X, 0, Z), P(X, 0, -Z), P(X, sy, -Z), P(X, sy, Z), l, col); this.quad(P(-X, 0, -Z), P(-X, 0, Z), P(-X, sy, Z), P(-X, sy, -Z), l, col);
    this.quad(P(-X, sy, Z), P(X, sy, Z), P(X, sy, -Z), P(-X, sy, -Z), top, col);
    if (bottom) this.quad(P(-X, 0, -Z), P(X, 0, -Z), P(X, 0, Z), P(-X, 0, Z), l, col);
    return this;
  }
  /** Turned on a lathe: pairs of radius and height; `sides` 4 or 8 gives towers and tents. */
  lathe(x: number, y: number, z: number, prof: number[][], sides: number, l: number, col: V3, turn = 0, smoothN = sides > 9, sx = 1, sz = 1) {
    let v = 0;
    for (let k = 0; k + 1 < prof.length; k++) {
      const [r0, h0] = prof[k], [r1, h1] = prof[k + 1], sl = Math.hypot(r1 - r0, h1 - h0) || 1e-6, ny = (r0 - r1) / sl, nr = (h1 - h0) / sl;
      for (let i = 0; i < sides; i++) {
        const a = turn + i / sides * 2 * Math.PI, b = turn + (i + 1) / sides * 2 * Math.PI, m = (a + b) / 2, A = smoothN ? a : m, B = smoothN ? b : m, w = Math.max(r0, r1) * 2 * Math.PI / sides;
        const k0 = this.vert(x + Math.cos(b) * r0 * sx, y + h0, z + Math.sin(b) * r0 * sz, Math.cos(B) * nr, ny, Math.sin(B) * nr, i * w, v, l, col);
        this.vert(x + Math.cos(a) * r0 * sx, y + h0, z + Math.sin(a) * r0 * sz, Math.cos(A) * nr, ny, Math.sin(A) * nr, i * w + w, v, l, col);
        this.vert(x + Math.cos(a) * r1 * sx, y + h1, z + Math.sin(a) * r1 * sz, Math.cos(A) * nr, ny, Math.sin(A) * nr, i * w + w, v + sl, l, col);
        this.vert(x + Math.cos(b) * r1 * sx, y + h1, z + Math.sin(b) * r1 * sz, Math.cos(B) * nr, ny, Math.sin(B) * nr, i * w, v + sl, l, col);
        this.i.push(k0, k0 + 1, k0 + 2, k0, k0 + 2, k0 + 3);
      }
      v += sl;
    }
    return this;
  }
  /** A round bar between two points. */
  bar(a: V3, b: V3, r: number, l: number, col: V3, sides = 6, r1 = r, caps = false) {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), len = d.length(); if (len < 1e-5) return this; d.divideScalar(len);
    const s = Math.abs(d.y) < .95 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0), p = s.clone().cross(d).normalize(), q = d.clone().cross(p);
    const k = this.count;
    for (let i = 0; i <= sides; i++) {
      const t = i / sides * 2 * Math.PI, c = Math.cos(t), e = Math.sin(t), nx = p.x * c + q.x * e, ny = p.y * c + q.y * e, nz = p.z * c + q.z * e;
      this.vert(a[0] + nx * r, a[1] + ny * r, a[2] + nz * r, nx, ny, nz, i / sides * r * 6.28, 0, l, col); this.vert(b[0] + nx * r1, b[1] + ny * r1, b[2] + nz * r1, nx, ny, nz, i / sides * r * 6.28, len, l, col);
      if (i) { const o = k + i * 2; this.i.push(o - 2, o, o + 1, o - 2, o + 1, o - 1); }
    }
    if (caps) for (const [e, sg, rr] of [[a, -1, r], [b, 1, r1]] as [V3, number, number][]) {
      const o = this.vert(...e, d.x * sg, d.y * sg, d.z * sg, 0, 0, l, col);
      for (let i = 0; i <= sides; i++) { const t = i / sides * 2 * Math.PI, c = Math.cos(t) * rr, f = Math.sin(t) * rr; this.vert(e[0] + p.x * c + q.x * f, e[1] + p.y * c + q.y * f, e[2] + p.z * c + q.z * f, d.x * sg, d.y * sg, d.z * sg, 0, 0, l, col); if (i) sg > 0 ? this.i.push(o, o + i, o + i + 1) : this.i.push(o, o + i + 1, o + i); }
    }
    return this;
  }
  /** Skin over rings of points (each ring the same length), smooth shaded. */
  skin(rings: V3[][], l: number, col: V3, closed = true, caps = true, flip = false) {
    const n = rings[0].length, k = this.count, m = closed ? n : n - 1;
    const N = rings.map(r => r.map(() => [0, 0, 0] as V3));
    const add = (i: number, j: number, i2: number, j2: number, i3: number, j3: number) => {
      const a = rings[i][j], b = rings[i2][j2], c = rings[i3][j3], ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const [p, q] of [[i, j], [i2, j2], [i3, j3]]) { N[p][q][0] += x; N[p][q][1] += y; N[p][q][2] += z; }
    };
    const T: number[] = [];
    for (let i = 0; i + 1 < rings.length; i++) for (let j = 0; j < m; j++) { const e = (j + 1) % n; add(i, j, i, e, i + 1, e); add(i, j, i + 1, e, i + 1, j); const a = k + i * n + j, b = k + i * n + e, c = a + n, d = b + n; T.push(a, b, d, a, d, c); }
    const s = flip ? -1 : 1;
    rings.forEach((r, i) => r.forEach((p, j) => { const q = N[i][j], w = (Math.hypot(...q) || 1) * s; this.vert(...p, q[0] / w, q[1] / w, q[2] / w, j * .1, i * .1, l, col); }));
    if (flip) for (let i = 0; i < T.length; i += 3) this.i.push(T[i], T[i + 2], T[i + 1]); else this.i.push(...T);
    if (caps && closed) for (const [r, e] of [[rings[0], 1], [rings[rings.length - 1], -1]] as [V3[], number][]) {
      const c = r.reduce((a, p) => [a[0] + p[0] / n, a[1] + p[1] / n, a[2] + p[2] / n] as V3, [0, 0, 0] as V3);
      for (let j = 0; j < n; j++) { const a = r[j], b = r[(j + 1) % n]; (e > 0) !== flip ? this.tri(c, b, a, l, col, [0, 0, 0, 0, 0, 0]) : this.tri(c, a, b, l, col, [0, 0, 0, 0, 0, 0]); }
    }
    return this;
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(this.n), 4, true));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.u), 2)); g.setAttribute('aC', new THREE.BufferAttribute(new Uint8Array(this.c.map(v => Math.max(0, Math.min(255, Math.round(v))))), 4, false));
    g.setIndex(this.count > 65535 ? new THREE.BufferAttribute(new Uint32Array(this.i), 1) : new THREE.BufferAttribute(new Uint16Array(this.i), 1)); g.computeBoundingSphere(); return g;
  }
}

const NOISE = `
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ return vnoise(p)*.5+vnoise(p*2.03+7.)*.27+vnoise(p*4.1+3.)*.15+vnoise(p*8.3)*.08; }`;
export { NOISE };

export let pane: THREE.MeshStandardMaterial;             // clear car windows
export let built: THREE.MeshStandardMaterial;            // walls, roofs, fences, cars, people, posts
export async function loadBuilt() {
  const [col, nor] = await Promise.all([textureArray('tex/build_col.webp', true), textureArray('tex/build_nor.webp', false)]);
  const make = (key: string, extra: THREE.MeshStandardMaterialParameters, clear = false) => material({ envMapIntensity: 1, ...extra }, key, s => {
    s.uniforms.tCol = { value: col }; s.uniforms.tNor = { value: nor };
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 aC; attribute vec3 iTint; varying vec3 vTint; flat varying float vL, vSn, vWin, vNew; varying vec2 vUv2; float wq(vec3 p){ p=fract(floor(p*4.+.5)*vec3(.1031,.1030,.0973)); p+=dot(p,p.yzx+33.33); return fract((p.x+p.y)*p.z); }`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vL = aC.a; vNew = 0.; if (vL > 127.5) { vL -= 128.; vNew = 2.; } else if (vL > 63.5) { vL -= 64.; vNew = 1.; } vTint = pow(aC.rgb/255., vec3(2.2)); vUv2 = uv; vec3 iT = iTint; vSn = 0.; vWin = .99; if (iT.r > 8.) { iT -= 16.; vSn = 1.; } else if (iT.r < -24.) { iT += 32.; vSn = -2.; } else if (iT.r < -8.) { iT += 16.; vSn = -1.; } if (vL > 31.5) { vL -= 32.; vTint *= iT; }
#ifdef USE_INSTANCING
 if (vL > 29.5) vWin = wq(instanceMatrix[3].xyz);
#endif
`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      precision highp sampler2DArray; uniform sampler2DArray tCol, tNor; varying vec3 vTint; flat varying float vL, vSn, vWin, vNew; varying vec2 vUv2;
      const float SC[16] = float[16](.4,.55,.5,.8,.33,.5,.5,.5,.42,.6,.3,.5,.36,.45,.8,.8); vec3 gN; ${NOISE}`)
      .replace('#include <map_fragment>', `
      gN = vec3(.5,.5,.8); float metalK = 0., glowK = 0.;
      if (vL < 15.5) { vec3 q = vec3(vUv2*SC[int(vL+.5)], floor(vL+.5)); vec3 t = texture(tCol, q).rgb; gN = texture(tNor, q).rgb; t = mix(t, vec3(.645), .72*vNew); diffuseColor.rgb = t*1.55*vTint;
        float n = fbm(vUv2*vec2(.35,.22)+vTint.xy*31.); diffuseColor.rgb *= mix(.84+.32*n, .96+.08*n, vNew);
        if (vL < 7.5 || vL > 11.5) { float d = smoothstep(.9,.0,vUv2.y+ (n-.5)*.9); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(.55,.52,.46), d*mix(.75,.3,vNew)); }
        else { float m = smoothstep(.52,.78,fbm(vUv2*.8+11.)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.09,.11,.035), m*.35*(1.-vNew)*step(vL,9.5)*step(8.,vL+.5)); } }
      else { diffuseColor.rgb = vTint; gN.b = .72;
        if (vNew > 1.5 && vL > 17.5) { bool st = vL < 18.5; vec2 q = st ? vec2(0., vUv2.y/.4) : vUv2/vec2(1.2,.6), w = fwidth(q), t = st ? vec2(0.,.085) : vec2(.011,.022), e = abs(fract(q)-.5), k = clamp((e-(.5-t-w*.5))/max(w,1e-4), 0., 1.); k = mix(k, t*2., clamp(w*1.5-.3, 0., 1.)); float j = st ? k.y : max(k.x,k.y); vec2 id = floor(q); diffuseColor.rgb *= st ? 1. : mix(.95+.1*fract(sin(dot(id,vec2(12.9,78.2)))*43.7), 1., clamp(w.y*2., 0., 1.)); diffuseColor.rgb = mix(diffuseColor.rgb, st ? vec3(.055,.06,.065) : vTint*.42+vec3(.02), j); }
        else if (vNew > 1.5) { float q = vUv2.x/.15, w = fwidth(q), id = floor(q), e = abs(fract(q)-.5); float gap = mix(smoothstep(.36-w, .36+w, e), .28, clamp(w*1.6-.25, 0., 1.)); float far = clamp(w*3., 0., 1.); diffuseColor.rgb *= mix(.86+.28*fract(sin(id*12.9)*43.7), 1., far)*mix(.9+.2*fbm(vec2(q*3., vUv2.y*.9+id*3.7)), 1., far); diffuseColor.rgb = mix(diffuseColor.rgb, vTint*vec3(.2,.17,.15), gap); gN.b = .66; }
        if (vL > 29.5) { gN.b = .07; } else if (vL > 28.5) { gN.b = .5; glowK = uW.z*3.2; } else if (vL > 27.5) { gN.b = .86; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.16,.14,.115), .3*vnoise(vUv2*9.)); }
        else if (vL > 26.5) { float q = vUv2.y*34.; float w = fwidth(q); float ln = mix(smoothstep(.3-w,.3+w,abs(fract(q)-.5)), .4, clamp(w*1.4,0.,1.)); diffuseColor.rgb = mix(vec3(.004), vTint, ln); gN.b = .3; metalK = .6*ln; }
        else if (vL > 25.5) { vec2 q = vUv2; vec3 red = vTint; float band = step(.3,q.y)*step(q.y,.46); diffuseColor.rgb = mix(red, q.x < .45 ? vec3(.42,.41,.4) : vec3(.4,.09,.01), band); diffuseColor.rgb *= .6+.4*abs(fract(q.x*11.)-.5)*abs(fract(q.y*9.)-.5)*4.; glowK = .04+uW.z*step(vSn,-.5)*1.6 + step(vSn,-1.5)*1.9*(1.-band); gN.b = .06; }
        else if (vL > 24.5) { vec2 q = vUv2; float two = step(.5,vTint.g); vec2 c = two > .5 ? vec2(fract(q.x*2.)-.5, (q.y-.55)*1.05) : vec2((q.x-.5)*2., (q.y-.5)*2.)*.52; float r = length(c); float bowl = smoothstep(.47,.44,r); diffuseColor.rgb = mix(two > .5 ? vec3(.035,.038,.042) : vec3(.07), vec3(.5,.52,.55)*(.35+1.3*r)*(.8+.35*step(.5,fract(q.x*(two > .5 ? 14. : 9.)))), bowl); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.78,.81,.85), smoothstep(.17,.13,r)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.02), two*smoothstep(.025,.0,abs(r-.2))); gN.b = .05; metalK = .55*bowl; glowK = .04+uW.z*step(vSn,-.5)*3.; }
        else if (vL > 23.5) { gN.b = .1; metalK = 1.; }
        else if (vL > 22.5) { float d = smoothstep(.62,.16,vUv2.y)*(.35+.65*fbm(vUv2*vec2(2.2,5.))); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.2,.165,.125), d*.42); gN.b = mix(.13,.75,d); metalK = .28*(1.-d); }
        else if (vL > 21.5) gN.b = .55; else if (vL > 20.5) gN.b = .95; else if (vL > 19.5) { gN.b = .22; metalK = .15; } else if (vL > 18.5) { glowK = 1.; } else if (vL > 17.5) { gN.b = .38; metalK = .75; } else if (vL > 16.5) { gN.b = .07; } if (vNew > 1.5 && vL > 17.5) { gN.b = .5; metalK = 0.; } }`)
      .replace('#include <normal_fragment_maps>', `
      if (vL < 15.5) { vec3 dp1 = dFdx(-vViewPosition), dp2 = dFdy(-vViewPosition); vec2 d1 = dFdx(vUv2), d2 = dFdy(vUv2);
        vec3 p2 = cross(dp2, normal), p1 = cross(normal, dp1); vec3 T = p2*d1.x+p1*d2.x, B = p2*d1.y+p1*d2.y; float im = inversesqrt(max(max(dot(T,T),dot(B,B)),1e-12)); vec2 k = (gN.xy*2.-1.)*1.25;
        normal = normalize(normal + (T*im*k.x + B*im*k.y)); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(gN.b, .04, 1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalK;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = diffuseColor.rgb*glowK*2.5; if (vL > 29.5 && vWin < uW.w) totalEmissiveRadiance = mix(vec3(1.,.62,.27), vec3(1.,.86,.62), fract(vWin*91.))*(.45+.6*fract(vWin*37.)); if (vL > 30.5) totalEmissiveRadiance = vec3(1.,.74,.42)*uW.z*.62;');
    if (clear) s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'float fr = pow(1.-abs(dot(normalize(vViewPosition), normal)), 2.6); diffuseColor.a = mix(.6, .97, fr);\n#include <opaque_fragment>');
  }, { snow: '(vL < 16.5 || abs(vL-18.) < .5 || abs(vL-20.) < .5 ? (abs(vSn) < .5 ? 1. : 0.) : abs(vL-23.) < .5 ? max(vSn,0.) : 0.)', wet: '(vSn > -.5 && vL < 16.5 ? 1. : 0.)' });
  built = make('built', {}); pane = make('pane', { transparent: true, opacity: .42, depthWrite: false, envMapIntensity: 2.4 }, true);
}
