import * as THREE from 'three';
import { crossingLinks } from './roadside';
import { U, NOISE, ctx, loadImage, material, textureArray } from './core';
import { lampHeads, now } from './sky';
import { W, arr, fell, heights, patches, paved, surfaceTriangle } from './world';

/** Roads, pavements and markings are drawn from above into three squares around the eye, so that the ground carries them without seams. */
const LEVELS = ctxLevels();
function ctxLevels() { return [{ size: 88, res: 2048 }, { size: 560, res: 2048 }, { size: 7680, res: 4096 }]; }
const paint = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 100);
const rt: THREE.WebGLRenderTarget[] = [], centre = [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()];
export const PAINT = { tP0: { value: null as THREE.Texture | null }, tP1: { value: null as THREE.Texture | null }, tP2: { value: null as THREE.Texture | null }, uP0: { value: centre[0] }, uP1: { value: centre[1] }, tH: { value: null as THREE.Texture | null }, tG: { value: null as THREE.Texture | null } };

function buildPaint() {
  cover('pave', ...crossingLinks()); cover('pave', ...patches);
  const kinds: [string, THREE.Vector4][] = [['asph', new THREE.Vector4(1, 0, 0, 0)], ['pave', new THREE.Vector4(0, 1, 0, 0)], ['dirt', new THREE.Vector4(0, 0, 1, 0)], ['mark', new THREE.Vector4(0, 0, 0, 1)]];
  for (const [k, c] of kinds) {
    const m = new THREE.ShaderMaterial({ uniforms: { c: { value: c } }, vertexShader: 'void main(){ gl_Position = projectionMatrix*modelViewMatrix*vec4(position.x*655.35, 0., position.y*655.35, 1.); }', fragmentShader: 'uniform vec4 c; void main(){ gl_FragColor = c; }',
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
    const v = arr<'uint16'>(k), s = arr<'uint32'>(k + '_s');
    for (let i = 0; i < W.nch * W.nch; i++) {
      const a = s[i], b = s[i + 1]; if (b <= a) continue;
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(v.subarray(a * 2, b * 2) as any, 2, true));
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(W.chunk / 2, 0, W.chunk / 2), W.chunk * .72);
      const o = new THREE.Mesh(g, m); o.position.set(i % W.nch * W.chunk - W.half, 0, Math.floor(i / W.nch) * W.chunk - W.half); o.updateMatrixWorld(); o.matrixAutoUpdate = false; paint.add(o);
    }
  }
  LEVELS.forEach(({ res }, i) => {
    const r = new THREE.WebGLRenderTarget(res, res, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, samples: 4, anisotropy: 8 }); rt.push(r);
    PAINT[(['tP0', 'tP1', 'tP2'] as const)[i]].value = r.texture;
  });
}
/** Covers of the ground, as mixtures of the four paints: paving, red paving, the rubber of a running track, white lines on grass and on that rubber, a mown lawn. */
const COVER = { pave: [0, 1, 0, 0], red: [0, 1, 0, 1], track: [0, 0, 1, 1], worn: [0, .25, .75, 0], line: [0, 0, 0, 1], trackline: [0, 1, 0, 1], mown: [0, .1, 0, 0], apron: [0, 1, 0, 0], tar: [1, 0, 0, 0] };
/** Covers more pieces of ground, e.g. the square before a landmark: corners in metres, each piece convex. Lines are paint only. */
export function cover(kind: keyof typeof COVER, ...pieces: [number, number][][]) {
  const v: number[] = [];
  const surface = kind === 'tar' ? 'asphalt' : kind === 'worn' ? 'dirt' : 'path';
  for (const p of pieces) {
    if (!kind.endsWith('line') && kind !== 'apron') paved.push(p);
    if (kind === 'pave' || kind === 'tar') fell(p);
    for (let i = 1; i + 1 < p.length; i++) {
      v.push(...p[0], ...p[i], ...p[i+1]);
      if (!kind.endsWith('line') && kind !== 'mown') surfaceTriangle(surface, ...p[0], ...p[i], ...p[i+1]);
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 2)); const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { c: { value: new THREE.Vector4(...COVER[kind]) } }, vertexShader: 'void main(){ gl_Position = projectionMatrix*modelViewMatrix*vec4(position.x, 0., position.y, 1.); }', fragmentShader: 'uniform vec4 c; void main(){ gl_FragColor = c; }', blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false, side: THREE.DoubleSide })); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4); m.frustumCulled = false; paint.add(m);
}
export const pave = (p: [number, number][]) => cover('pave', p);
/** A white line on the ground between two points. */
export const stripe = (a: [number, number], b: [number, number], w = .1): [number, number][] => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = -(b[1] - a[1]) / l * w / 2, z = (b[0] - a[0]) / l * w / 2; return [[a[0] + x, a[1] + z], [b[0] + x, b[1] + z], [b[0] - x, b[1] - z], [a[0] - x, a[1] - z]]; };
function draw(i: number, x: number, z: number) {
  const s = LEVELS[i].size, r = ctx.renderer; cam.left = -s / 2; cam.right = s / 2; cam.top = s / 2; cam.bottom = -s / 2; cam.position.set(x, 50, z); cam.up.set(0, 0, 1); cam.lookAt(x, 0, z); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  const old = r.getRenderTarget(), a = r.getClearAlpha(), c = r.getClearColor(new THREE.Color()); r.setRenderTarget(rt[i]); r.setClearColor(0, 0); r.clear(); r.render(paint, cam); r.setRenderTarget(old); r.setClearColor(c, a);
  centre[i].set(x, z, s, 0);
}
// Only nearby lights can form a reflection large enough to see. Reuse the list
// between frames and fade the last lights before replacing them.
const lamps = Array.from({ length: 8 }, () => new THREE.Vector4());
let lampX = Infinity, lampZ = Infinity;
function nearLights(x: number, z: number) {
  if (now.dark < .004 || now.wet < .02 || Math.hypot(x - lampX, z - lampZ) < 3) return;
  lampX = x; lampZ = z;
  const near: { i: number; d: number }[] = [];
  for (let i = 0; i < lampHeads.length; i += 3) {
    const d = Math.hypot(x - lampHeads[i], z - lampHeads[i + 2]);
    if (d < 80) near.push({ i, d });
  }
  near.sort((a, b) => a.d - b.d);
  const reach = near[lamps.length]?.d ?? 80;
  lamps.forEach((v, k) => {
    const l = near[k];
    if (!l) v.w = 0;
    else v.set(lampHeads[l.i], lampHeads[l.i + 1], lampHeads[l.i + 2], Math.min(1, (reach - l.d) / 16));
  });
}
let first = true;
export function updatePaint(x: number, z: number) {
  nearLights(x, z);
  if (first) { draw(2, 0, 0); first = false; draw(1, x, z); draw(0, x, z); return; }
  for (let i = 0; i < 2; i++) { const s = LEVELS[i].size; if (Math.max(Math.abs(centre[i].x - x), Math.abs(centre[i].y - z)) > s * .13) { const g = s / 32; draw(i, Math.round(x / g) * g, Math.round(z / g) * g); } }
}
/** Reads the paint at world position p; used by the ground and by the grass that must keep off the roads. The camera looks down with +x to the left, hence the flip. */
export const PAINT_GLSL = `
uniform sampler2D tP0, tP1, tP2, tG, tH; uniform vec4 uP0, uP1;
vec2 puv(vec2 p, vec4 c){ vec2 q=(p-c.xy)/c.z; return vec2(.5-q.x, .5+q.y); }
vec4 paintAt(vec2 p){ vec2 a=abs(p-uP0.xy)/uP0.z, b=abs(p-uP1.xy)/uP1.z; float k0=smoothstep(.49,.44,max(a.x,a.y)), k1=smoothstep(.49,.46,max(b.x,b.y));
  vec4 v=texture2D(tP2, puv(p, vec4(0.,0.,7680.,0.))), w=texture2D(tP1, puv(p,uP1)), u=texture2D(tP0, puv(p,uP0)); return mix(mix(v,w,k1),u,k0); }
float hAt(vec2 p){ vec2 f=clamp((p+3840.)/4., vec2(0.), vec2(1919.99)); ivec2 i=ivec2(f); vec2 u=f-vec2(i); float a=texelFetch(tH,i,0).r, b=texelFetch(tH,i+ivec2(1,0),0).r, c=texelFetch(tH,i+ivec2(0,1),0).r, d=texelFetch(tH,i+ivec2(1,1),0).r;
  return u.x+u.y<=1. ? a+(b-a)*u.x+(c-a)*u.y : d+(c-d)*(1.-u.x)+(b-d)*(1.-u.y); }`;

let groundMat: THREE.MeshStandardMaterial;
interface Chunk { x: number; z: number; mesh: THREE.Mesh | null; step: number }
const chunks: Chunk[] = []; const indices = new Map<number, THREE.BufferAttribute>();
function gridIndex(q: number) {          // q × q cells and a skirt that hides the seams between levels
  let ix = indices.get(q); if (ix) return ix;
  const a: number[] = [], n = q + 1; for (let j = 0; j < q; j++) for (let i = 0; i < q; i++) { const o = j * n + i; a.push(o, o + n, o + 1, o + 1, o + n, o + n + 1); }
  const sk = n * n, edge: number[] = []; for (let i = 0; i < q; i++) edge.push(i); for (let j = 0; j < q; j++) edge.push(j * n + q); for (let i = q; i > 0; i--) edge.push(q * n + i); for (let j = q; j > 0; j--) edge.push(j * n);
  edge.forEach((v, k) => { const w = edge[(k + 1) % edge.length], s = sk + k, t = sk + (k + 1) % edge.length; a.push(v, w, s, w, t, s, v, s, w, w, s, t); });
  ix = new THREE.BufferAttribute(new Uint32Array(a), 1); indices.set(q, ix); return ix;
}
function chunkGeometry(cx: number, cz: number, step: number) {
  const H = heights(), N = W.n, per = W.chunk / W.cell, q = per / step, n = q + 1, P = new Float32Array((n * n + 4 * q) * 3), M = new Int8Array((n * n + 4 * q) * 4);
  const h = (i: number, j: number) => H[Math.min(N - 1, Math.max(0, j)) * N + Math.min(N - 1, Math.max(0, i))];
  let k = 0; const put = (i: number, j: number, low: number) => { const gi = cx * per + i * step, gj = cz * per + j * step, dx = h(gi - step, gj) - h(gi + step, gj), dz = h(gi, gj - step) - h(gi, gj + step), dy = 2 * step * W.cell, l = Math.hypot(dx, dy, dz);
    P[k * 3] = gi * W.cell - W.half; P[k * 3 + 1] = h(gi, gj) - low; P[k * 3 + 2] = gj * W.cell - W.half; M[k * 4] = dx / l * 127; M[k * 4 + 1] = dy / l * 127; M[k * 4 + 2] = dz / l * 127; k++; };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) put(i, j, 0);
  const s = step * 1.2; for (let i = 0; i < q; i++) put(i, 0, s); for (let j = 0; j < q; j++) put(q, j, s); for (let i = q; i > 0; i--) put(i, q, s); for (let j = q; j > 0; j--) put(0, j, s);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(M, 4, true)); g.setIndex(gridIndex(q)); g.computeBoundingSphere(); return g;
}
export async function buildGround() {
  const [col, nor, gi] = await Promise.all([textureArray('tex/ground_col.webp', true), textureArray('tex/ground_nor.webp', false), loadImage('world/ground.webp')]);
  const tG = new THREE.Texture(gi); tG.flipY = false; tG.generateMipmaps = true; tG.minFilter = THREE.LinearMipmapLinearFilter; tG.anisotropy = 4; tG.needsUpdate = true; PAINT.tG.value = tG;
  const tH = new THREE.DataTexture(heights() as any, W.n, W.n, THREE.RedFormat, THREE.FloatType); tH.needsUpdate = true; PAINT.tH.value = tH;
  buildPaint();
  groundMat = material({ roughness: 1, envMapIntensity: .85 }, 'ground', s => {
    Object.assign(s.uniforms, PAINT, { uLamps: { value: lamps }, tCol: { value: col }, tNor: { value: nor } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vNw;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position; vNw = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      precision highp sampler2DArray; uniform sampler2DArray tCol, tNor; uniform vec3 uEye; uniform float uTime; uniform vec4 uLamps[8]; varying vec3 vW, vNw; ${NOISE} ${PAINT_GLSL} vec3 gN; float gR;
      // An expanding ring fades before reaching the edge of its cell.
      vec2 ring(vec2 p) {
        vec2 cell = floor(p);
        float seed = h21(cell);
        vec2 delta = fract(p) - .32 - .36*vec2(h21(cell+5.),h21(cell+9.));
        float r = length(delta), age = fract(uTime*(1.2+seed) + seed*17.);
        float wave = r - age*.32;
        return delta/max(.012,r) * sin(84.*wave) * (1.-smoothstep(.0,.074,abs(wave))) *
          (1.-age) * smoothstep(.0,.15,age);
      }
      // The half vector is measured against the local road normal. At grazing
      // angles this makes a long broken streak pointing back towards the eye.
      float sheen(vec3 ray, vec3 eye, vec3 up, float width) {
        float d2 = max(.01, dot(ray, ray));
        vec3 l = ray * inversesqrt(d2);
        vec3 h = normalize(eye+l);
        float r = max(0., 1.-dot(up,h));
        float a = width / (width + r);
        return a*a * smoothstep(.015,.16,dot(l,up)) / (1. + d2*.003);
      }
      vec2 gdx, gdy; vec4 cA; vec3 nA; float wA;
      void lay(float l, float sc, float w, vec3 tint){ if (w < .004) return; vec2 q = vW.xz*sc; vec3 c = textureGrad(tCol, vec3(q,l), gdx*sc, gdy*sc).rgb*tint; vec3 n = textureGrad(tNor, vec3(q,l), gdx*sc, gdy*sc).rgb; cA.rgb += c*w; nA += n*w; wA += w; }`)
      .replace('#include <map_fragment>', `
      vec2 p = vW.xz; gdx = dFdx(p); gdy = dFdy(p); cA = vec4(0.); nA = vec3(0.); wA = 0.;
      float dist = distance(vW, uEye), far = smoothstep(60., 420., dist);
      float n1 = fbm(p*.013), n2 = fbm(p*.09+5.), n3 = vnoise(p*1.7);
      vec4 pt = paintAt(p + (n3-.5)*vec2(.05)); vec3 g = texture2D(tG, (p+3840.+ (vec2(vnoise(p*.35),vnoise(p*.35+9.))-.5)*5.)/7680.).rgb;
      float roadEdge = clamp(pt.r+pt.g+pt.b, 0., 1.);
      float asph = smoothstep(.35,.6,pt.r+(n3-.5)*.12), pave = smoothstep(.4,.6,pt.g)*(1.-asph), dirt = smoothstep(.2,.75,pt.b+(n3-.5)*.5+(n2-.5)*.3)*(1.-asph)*(1.-pave)*(1.-smoothstep(.3,.6,pt.a));
      // worn verge beside every road
      float verge = smoothstep(.02,.45,roadEdge)*(1.-smoothstep(.45,.6,roadEdge));
      float soft = (1.-asph)*(1.-pave)*(1.-dirt);
      float slope = 1.-vNw.y;
      float forest = smoothstep(.35,.65,g.r+(n2-.5)*.5), farm = smoothstep(.4,.6,g.g)*(1.-forest), bare = smoothstep(.45,.75,g.b*.95+(n2-.5)*.7+(n3-.5)*.25)*(1.-forest);
      float grass = (1.-forest)*(1.-farm*.8)*(1.-bare*.85);
      float dry = smoothstep(.42,.7,n1+(n2-.5)*.4);
      vec3 gt = mix(vec3(.86,1.02,.62), vec3(1.35,1.18,.62), dry*.75)*(.8+.42*n2);
      gt *= mix(vec3(1.), uG, 1.-.35*dry); float a = mix(.42,.5,n2);
      lay(3., .38, soft*grass*a, gt); lay(3., .083, soft*grass*(1.-a), gt*1.04);
      lay(4., .3, soft*forest, vec3(.95,.92,.8)*(.72+.5*n2)); 
      float fur = .9+.16*sin(dot(p, normalize(vec2(sin(floor(n1*7.)*2.3), cos(floor(n1*7.)*2.3))))*4.2)*(1.-far);
      vec3 stub = mix(vec3(1.25,1.1,.8), vec3(1.9,1.65,.95), step(.5,fract(floor(n1*9.)*.37)));
      lay(5., .22, soft*farm*.8, stub*fur*(.8+.4*n2));
      lay(7., .27, soft*(bare*.85), vec3(1.05,1.,.92)*(.8+.4*n2)); lay(7., .4, soft*verge*1.4, vec3(1.,.97,.86)); 
      lay(2., .33, dirt, vec3(1.12,1.12,1.08)*(.78+.4*n2));
      float patchy = smoothstep(.55,.62,vnoise(p*.21+floor(n1*5.))), old = vnoise(p*.05);
      lay(0., .31, asph, mix(vec3(.92,.94,1.),vec3(.62,.63,.66),patchy*.55)*(.72+.32*old)*(1.-.28*smoothstep(.45,.62,n2)));
      lay(1., .55, pave, vec3(1.04,1.,.95)*(.8+.36*n2));
      vec3 c = cA.rgb/max(wA,1e-3); vec3 nn = nA/max(wA,1e-3); gN = vec3(nn.xy*2.-1., 0.); gR = nn.b;
      // concrete slabs, half a metre each, every other row shifted by half a slab
              { vec2 q = p*2.; q.x += .5*step(.5, fract(q.y*.5)); vec2 w = fwidth(p)*2., e = abs(fract(q)-.5); vec2 b = floor(q); float tone = fract(sin(dot(b, vec2(12.9898,78.233)))*43758.5453), thin = clamp(1.-max(w.x,w.y)*1.4, 0., 1.), jt = max(smoothstep(.5-.03-w.x,.5-.012,e.x), smoothstep(.5-.03-w.y,.5-.012,e.y))*thin; vec3 cc = vec3(.405,.4,.38)*(.8+.3*n2)*(1.+(tone-.5)*.2*thin)*(.94+.12*n3); c = mix(c, mix(c*1.1, cc, .74)*(1.-.5*jt), pave*(1.-smoothstep(.4,.6,pt.b))); }
              float turf = smoothstep(.05,.085,pt.g)*(1.-smoothstep(.125,.17,pt.g))*(1.-smoothstep(.02,.1,pt.r+pt.b)); c = mix(c, vec3(.095,.165,.055)*(.8+.4*n3)*uG*(.94+.1*step(.5,fract(dot(p,vec2(.66,.75))*.11))), turf*.7);
      // sand and leaves gather at the edge of the asphalt
      float ed = asph*(1.-smoothstep(.7,1.,texture2D(tP1, puv(p,uP1), 3.).r))*(1.-far); c = mix(c, vec3(.3,.25,.18)*(.6+.6*n3), ed*.42*smoothstep(.35,.65,n2+n3*.25));
      // cracks
      float cr = 1.-smoothstep(.0,.022, abs(vnoise(p*.55+vnoise(p*2.3)*.55)-.5)); c *= 1.-.45*cr*asph*smoothstep(.42,.6,old)*(1.-smoothstep(25.,70.,dist));
      float hue = smoothstep(.4,.6,pt.a)*(1.-asph), rub = smoothstep(.4,.6,pt.b)*(1.-asph), stone = smoothstep(.4,.6,pt.g)*(1.-asph); c = mix(c, c*vec3(1.05,.56,.5), hue*stone*(1.-rub)); c = mix(c, vec3(.36,.115,.075)*(.82+.3*n2), rub*hue); c = mix(c, vec3(.72), .85*max(hue*rub*stone, hue*(1.-smoothstep(.15,.3,roadEdge)))); nn = mix(nn, vec3(.5,.5,.8), rub*hue); gN = vec3(nn.xy*2.-1., 0.);
              float mk = smoothstep(.35,.62,pt.a)*asph*(.55+.45*smoothstep(.28,.5,n3*.55+vnoise(p*9.)*.45)); c = mix(c, vec3(.74,.74,.71), mk*.88); gR = mix(gR, .7, mk);
      c = mix(c, c*.62, smoothstep(.02,.0,abs(roadEdge-.5)-.42)*asph*.0);
      // from afar the trees' and houses' shade is lost, so the ground goes a little darker
      c *= mix(1., .88, far); diffuseColor.rgb = c;`)
      .replace('#include <normal_fragment_maps>', `
      float nk = mix(1.05, .25, smoothstep(20.,160.,dist));
      vec3 roadN = normalize(vNw), detailN = vec3(gN.x,0.,-gN.y)*nk;
      float film = (asph+.35*pave)*uW.y*(1.-uW.x)*(1.-smoothstep(65.,150.,dist));
      float pud = 0.;
      if (film > .01) {
        float pool = n2*.55 + vnoise(p*.31+3.)*.45 + .05*(n3-.5);
        pud = film * smoothstep(.49,.65,pool) * (1.-smoothstep(.001,.012,slope));
        roughnessFactor = mix(roughnessFactor, .105+.045*n3, pud);
        detailN *= 1.-.95*pud;
        diffuseColor.rgb *= 1.-.43*pud;
        if (pud > .015 && uW2.y > .01 && dist < 20.) {
          vec2 ripple = ring(p*2.7) + ring(p*3.1+8.);
          detailN.xz += ripple * .085 * uW2.y * pud * (1.-smoothstep(7.,20.,dist));
        }
      }
      normal = normalize((viewMatrix*vec4(normalize(roadN+detailN),0.)).xyz);`)
      .replace('#include <emissivemap_fragment>', `
      if (film > .01 && uW.z > .004) {
        vec3 eye = normalize(uEye-vW), up = normalize(roadN+detailN*.54);
        float width = mix(.009,.0013,pud), glow = 0.;
        for (int i=0; i<8; ++i) {
          if (uLamps[i].w > .001) glow += uLamps[i].w * sheen(uLamps[i].xyz-vW,eye,up,width);
        }
        vec3 lights = vec3(1.,.61,.27)*glow*1.65;
        for (int i=0; i<4; ++i) if (uBp[i].w > .5) {
          vec3 ray = uBp[i].xyz-vW;
          float beam = smoothstep(.81,.985,dot(-normalize(ray),uBd[i]));
          lights += vec3(1.,.9,.71) * beam * sheen(ray,eye,up,width) * 1.4;
        }
        float fresnel = pow(1.-clamp(dot(up,eye),0.,1.),3.);
        totalEmissiveRadiance += lights * uW.z * film * (.2+.8*pud) * (.25+.75*fresnel);
      }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(gR*.35+.62, .5, 1.);');
  }, { snow: '(mix(1., .27+.1*n2+.5*smoothstep(.93,.5,texture2D(tP1, puv(p,uP1), 3.).r), asph)*mix(1.,.62,pave)*mix(1.,.72,dirt))', even: 'asph*.72' });
  for (let z = 0; z < W.nch; z++) for (let x = 0; x < W.nch; x++) chunks.push({ x, z, mesh: null, step: 0 });
  // country beyond the edge
  const H = heights(), N = W.n, P: number[] = [], I: number[] = [], M: number[] = []; const e: [number, number][] = []; for (let i = 0; i < N - 1; i += 24) e.push([i, 0]); for (let j = 0; j < N - 1; j += 24) e.push([N - 1, j]); for (let i = N - 1; i > 0; i -= 24) e.push([i, N - 1]); for (let j = N - 1; j > 0; j -= 24) e.push([0, j]);
  e.forEach(([i, j], k) => { const x = i * W.cell - W.half, z = j * W.cell - W.half, h = H[j * N + i], f = 3.4; P.push(x, h - .4, z, x * 1.12, 16 + h * .1, z * 1.12, x * f, 14, z * f); M.push(0, 1, 0, 0, 1, 0, 0, 1, 0); const a = k * 3, b = (k + 1) % e.length * 3; I.push(a, b, a + 1, b, b + 1, a + 1, a + 1, b + 1, a + 2, b + 1, b + 2, a + 2); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(M, 3)); g.setIndex(I);
  const far = new THREE.Mesh(g, material({ color: 0x59663a, roughness: 1, side: THREE.DoubleSide }, 'beyond')); far.frustumCulled = false; ctx.scene.add(far);
}
/** Gives each chunk the detail its distance asks for; at most a few change per call. */
export function updateGround(x: number, z: number, budget: number) {
  const order: [number, Chunk, number][] = [];
  for (const c of chunks) {
    const cx = (c.x + .5) * W.chunk - W.half, cz = (c.z + .5) * W.chunk - W.half, d = Math.max(Math.abs(cx - x), Math.abs(cz - z)) - W.chunk / 2;
    const step = d < (c.step === 1 ? 420 : 330) ? 1 : d < 1500 ? 4 : 8; if (step !== c.step && !(c.step && step > c.step && d < 460)) order.push([d, c, step]);
  }
  order.sort((a, b) => a[0] - b[0]);
  for (const [, c, step] of order.slice(0, budget)) {
    const g = chunkGeometry(c.x, c.z, step);
    if (c.mesh) { c.mesh.geometry.dispose(); c.mesh.geometry = g; } else { c.mesh = new THREE.Mesh(g, groundMat); c.mesh.receiveShadow = true; c.mesh.matrixAutoUpdate = false; ctx.scene.add(c.mesh); }
    c.step = step;
  }
  return order.length;
}
