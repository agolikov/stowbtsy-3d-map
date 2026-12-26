import * as THREE from 'three';
import { AIR, FOG, NOISE, SUN, U, clamp, ctx, damp, lerp, smooth } from './core';
import { Season, Wx, chosen, minsk, seasonOf, sunAt } from './wx';

/** The sky, the light it gives, and everything that falls from it. */
type C3 = [number, number, number]; const PHOTO = 1.95, TURN = .2134;       // where the sun stands in the photographed clouds
// by the height of the sun, in degrees: overhead, at the horizon, towards the sun, the light itself and its strength
const T: [number, C3, C3, C3, C3, number][] = [
  [-18, [.010, .017, .040], [.026, .036, .062], [.026, .036, .062], [1, .5, .25], 0], [-10, [.011, .021, .052], [.035, .048, .085], [.075, .058, .066], [1, .5, .25], 0], [-4, [.045, .085, .19], [.21, .21, .27], [.62, .30, .16], [1, .5, .25], 0],
  [0, [.12, .20, .37], [.50, .45, .43], [1.0, .54, .26], [1, .52, .27], .5], [5, [.20, .33, .55], [.60, .59, .60], [1.0, .72, .46], [1, .70, .45], 2.0], [13, [.13, .29, .62], [.57, .65, .76], [.97, .82, .63], [1, .84, .65], 3.0], [35, [.10, .27, .66], [.52, .66, .84], [.95, .88, .76], [1, .925, .81], 3.6], [90, [.08, .25, .66], [.50, .66, .85], [.95, .90, .80], [1, .95, .87], 3.8]];
const mix3 = (a: C3, b: C3, t: number): C3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)], mul = (a: C3, k: number): C3 => [a[0] * k, a[1] * k, a[2] * k];
function table(deg: number) { let i = 0; while (i < T.length - 2 && T[i + 1][0] < deg) i++; const a = T[i], b = T[i + 1], t = clamp((deg - a[0]) / (b[0] - a[0]), 0, 1); return { zen: mix3(a[1], b[1], t), hor: mix3(a[2], b[2], t), glow: mix3(a[3], b[3], t), sun: mix3(a[4], b[4], t), k: lerp(a[5], b[5], t) }; }

/** What the sky is now. `set` it through `setAir`; the look follows within a few seconds. */
export const now = { ms: 0, season: 'autumn' as Season, wx: chosen('partly', 'autumn'), alt: .6, az: 0, cloud: .45, rain: 0, snow: 0, white: 0, wet: 0, vis: 9500, dark: 0, wind: [2, 1], grip: 1, flash: 0, ice: 0 };
let clock: () => number = () => Date.now(), jump = true; export const heardThunder = { f: () => {} }; const seasonal: ((s: Season, white: number) => void)[] = []; let told = '';
/** Called when the leaves must change. */
export const onSeason = (f: (s: Season, white: number) => void) => { seasonal.push(f); };
export function setAir(wx: Wx, time: () => number, season?: Season, at_once = false) { now.wx = wx; clock = time; now.season = season ?? seasonOf(time()); if (at_once) jump = true; }
export const hhmm = () => { const d = minsk(clock()); return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`; };

const u = { t: { value: null as THREE.Texture | null }, zen: { value: new THREE.Vector3() }, hor: { value: new THREE.Vector3() }, glow: { value: new THREE.Vector3() }, haze: { value: new THREE.Vector3() }, cl: { value: new THREE.Vector3() }, cd: { value: new THREE.Vector3() }, gnd: { value: new THREE.Vector3() }, sun: { value: new THREE.Vector3(0, 1, 0) }, moon: { value: new THREE.Vector3(.4, .6, -.6).normalize() }, sk: { value: new THREE.Vector4() }, turn: { value: TURN }, time: U.time, env: { value: 0 } };
const VS = 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }';
const FS = `uniform sampler2D t; uniform vec3 zen, hor, glow, haze, cl, cd, gnd, sun, moon; uniform vec4 sk; uniform float turn, time, env; varying vec3 d; ${NOISE}
  void main(){ vec3 v = normalize(d); float u = atan(v.z, v.x)/6.2831853+.5-turn, el = asin(clamp(v.y,-1.,1.))/3.14159265, y = 1.-(.5-max(el,.004))/.53; vec3 p = textureGrad(t, vec2(u,y), vec2(0.), vec2(0.)).rgb;
    float bl = clamp((p.b-p.r)*2.2,0.,1.), lc = dot(p,vec3(.3,.59,.11)); vec3 c = mix(vec3(lc), p, .72); c *= mix(vec3(1.), vec3(.5,1.2,.95), bl); c = c*c*.35+c*1.3;
    float up = max(v.y,0.), s1 = max(dot(v,sun),0.); vec3 g = mix(hor, zen, pow(up,.36)); g = mix(g, glow, pow(s1,4.)*(1.-smoothstep(0.,.55,up))*.75);
    float m = smoothstep(.75,.25,bl)*smoothstep(.02,.35,sk.y); vec3 lit = mix(cd, cl, smoothstep(.25,.85,lc)); lit = mix(lit, glow*1.05, pow(s1,3.)*.6*(1.-sk.x)); vec3 o = mix(g, lit, m*.9); o = mix(o, c, sk.x*smoothstep(.12,.4,sk.y));
    o += sk.z*(1.-m)*step(.9965, h21(floor(v.xz/(abs(v.y)+.35)*230.)))*vec3(.5,.55,.65)*h21(floor(v.xz/(abs(v.y)+.35)*230.)+7.)*smoothstep(.05,.3,v.y);
    float over = smoothstep(.55,.95,sk.y); vec2 q = v.xz/(up+.14); float n = fbm(q*.75+time*.006)*.65+fbm(q*2.3-time*.004)*.35; o = mix(o, mix(cd, cl, smoothstep(.25,.7,n)), over);
    float md = dot(v,moon); if (env < .5) { o += sk.z*(1.-over)*vec3(.9,.92,.85)*(smoothstep(.99985,.99992,md)*1.4+pow(max(md,0.),220.)*.10); o += glow*(1.-over)*step(-.05,sun.y)*(pow(s1,900.)*9.+pow(s1,40.)*.16); }
    vec3 hz = mix(haze, glow, pow(s1,3.)*.65*(1.-over)); o = mix(o, hz, smoothstep(.13,-.005,v.y)*.96); if (env > .5) o = mix(mix(vec3(dot(o,vec3(.3,.59,.11))), o, .6), gnd, smoothstep(.02,-.12,v.y)); gl_FragColor = vec4(o,1.); }`;
let dome: THREE.Mesh, envScene: THREE.Scene, pm: THREE.PMREMGenerator, envRT: THREE.WebGLRenderTarget | null = null, envKey = '', envAge = 9;
export async function makeSky() {
  const sky = await new THREE.TextureLoader().loadAsync('tex/sky.webp'); sky.wrapS = THREE.RepeatWrapping; sky.colorSpace = THREE.SRGBColorSpace; sky.generateMipmaps = false; sky.minFilter = THREE.LinearFilter; u.t.value = sky; const mat = (e: number) => new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: { ...u, env: { value: e } }, vertexShader: VS, fragmentShader: FS });
  dome = new THREE.Mesh(new THREE.SphereGeometry(8000, 48, 32), mat(0)); dome.frustumCulled = false; dome.renderOrder = -10; ctx.scene.add(dome); envScene = new THREE.Scene(); envScene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 48, 32), mat(1))); pm = new THREE.PMREMGenerator(ctx.renderer); falling(); halos(); updateSky(.016);
}
const L = new THREE.Vector3(), sv = new THREE.Vector3(); let thunder = 6;
export function updateSky(dt: number) {
  const w = now.wx, f = (a: number, b: number, k = .5) => jump ? b : damp(a, b, k, dt); now.ms = clock(); const s = sunAt(now.ms); now.alt = s.alt; now.az = s.az; const deg = s.alt * 57.2958;
  now.cloud = f(now.cloud, w.cloud); now.rain = f(now.rain, w.rain); now.snow = f(now.snow, w.snow); now.white = f(now.white, w.depth < .004 ? 0 : clamp(.35 + w.depth * 5, 0, 1)); now.wet = f(now.wet, w.rain ? clamp(.45 + w.rain, 0, 1) : w.kind === 'fog' ? .3 : w.temp > 0 && w.depth > .01 ? .35 : w.kind === 'over' && w.temp < 8 ? .12 : 0, .15); now.vis = f(now.vis, w.vis); now.wind[0] = f(now.wind[0], w.wx); now.wind[1] = f(now.wind[1], w.wz); now.ice = f(now.ice, w.depth > .1 && w.temp < -3 ? 1 : 0);
  now.grip = 1 - .36 * now.white - .18 * now.wet * (1 - now.white); const over = smooth(.55, .95, now.cloud), t = table(deg), day = smooth(-3, 13, deg), lum = smooth(-9, 14, deg) ** 1.25; now.dark = clamp(1 - smooth(-3.5, 2.5, deg) * (1 - .25 * over * (1 - smooth(1, 6, deg))), 0, 1);
  // under thick cloud everything is one grey light
  const heavy = clamp(now.rain * .5 + (w.kind === 'storm' ? .4 : 0), 0, .7), grey: C3 = mul(mix3([.55, .60, .68], [.70, .73, .76], lum), (.05 + .77 * lum) * (1 - heavy * .55)), cl = mix3(mul(mix3(t.sun, [1, 1, 1], day), .03 + 1.05 * lum), grey, over), cd = mix3(mul(mix3(t.hor, t.zen, .5), .9), mul(grey, .62), over), haze = mix3(t.hor, mul(grey, .93), Math.max(over, smooth(2500, 500, now.vis)));
  if (now.white > .3) for (let i = 0; i < 3; i++) haze[i] *= 1 + .06 * now.white;
  sv.set(Math.sin(s.az) * Math.cos(s.alt), Math.sin(s.alt), -Math.cos(s.az) * Math.cos(s.alt)); u.sun.value.copy(sv); u.moon.value.set(-sv.x * .75, .55, -sv.z * .75).normalize(); u.turn.value = TURN + (Math.atan2(sv.z, sv.x) - PHOTO) / 6.2831853;
  u.zen.value.set(...t.zen); u.hor.value.set(...t.hor); u.glow.value.set(...t.glow); u.haze.value.set(...haze); u.cl.value.set(...cl); u.cd.value.set(...cd); u.sk.value.set(day * day, now.cloud, 1 - smooth(-12, -5, deg), 0);
  // the one lamp that throws shadows: the sun, and after dusk the moon
  const bySun = deg > -1.5, k = (bySun ? t.k * smooth(-1.5, 2, deg) : .20 * smooth(-3, -9, deg)) * (1 - .94 * over) * (1 - .5 * smooth(1500, 300, now.vis)); L.copy(bySun ? sv : u.moon.value); if (L.y < .07) { L.y = .07; L.normalize(); } SUN.copy(L); ctx.csm.lightDirection.copy(L).negate(); for (const l of ctx.csm.lights) { l.intensity = k + now.flash * 2; bySun ? l.color.setRGB(...t.sun) : l.color.setRGB(.55, .70, 1); }
  const gl = mul(mix3([.19, .185, .12], [.75, .79, .86], now.white), (.02 + lum * .62) * (1 - .35 * over)); u.gnd.value.set(...gl);
  const fog = ctx.scene.fog as THREE.FogExp2; fog.color.setRGB(...haze); fog.density = clamp(2.42 / now.vis, .0002, .012); Object.assign(FOG.dir, { x: sv.x, y: sv.y, z: sv.z }); Object.assign(FOG.glow, { x: t.glow[0], y: t.glow[1], z: t.glow[2] }); FOG.k.value = .65 * (1 - over) * smooth(-14, -6, deg);
  // lit windows: many in the evening, a few in the night, some before work
  const h = (now.ms / 3600e3 + 3) % 24, lit = h > 16 && h < 23 ? .52 : h >= 23 ? .24 : h < 5 ? .07 : h < 9 ? .4 : .2; AIR.uW.value.set(now.white, now.wet, now.dark, lit * smooth(.12, .7, now.dark + over * .22)); AIR.uW2.value.set(now.ice, now.rain, now.snow, lum);
  // the surroundings mirrored in things, painted again when they have changed
  envAge += dt; const key = [Math.round(deg * (deg < 8 ? 1.4 : .5)), Math.round(now.cloud * 12), Math.round(now.white * 6), Math.round(s.az * 8), Math.round(now.rain * 5)].join(); if (key !== envKey && (envAge > .8 || jump)) { envKey = key; envAge = 0; const old = envRT; envRT = pm.fromScene(envScene, 0, 1, 100); ctx.scene.environment = envRT.texture; old?.dispose(); }
  ctx.scene.environmentIntensity = 1.15 + 1.9 * now.dark + now.flash * 1.5; now.flash = Math.max(0, now.flash - dt * 4.5); if (w.kind === 'storm' && (thunder -= dt) < 0) { thunder = 7 + Math.random() * 16; now.flash = 1; heardThunder.f(); }
  const tell = now.season + +(now.white > .3); if (tell !== told) { told = tell; for (const q of seasonal) q(now.season, now.white); }
  const m = AIR.uG.value as THREE.Vector3; m.set(...({ winter: [.98, .84, .72], spring: [.72, 1.16, .62], summer: [.70, 1.05, .56], autumn: [1, 1, 1] }[now.season] as C3)); dome.position.copy(ctx.camera.position); dome.updateMatrixWorld(); fall(); haloes(); jump = false;
}

// ── rain and snow around the eye
let drops: THREE.Mesh, dm: THREE.ShaderMaterial; export const cabin = { inv: new THREE.Matrix4(), half: new THREE.Vector3(0, 0, 0), mid: new THREE.Vector3() };
function falling() {
  const n = ctx.low ? 2600 : 7000, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const s = new Float32Array(n * 4); for (let i = 0; i < s.length; i++) s[i] = Math.random(); g.setAttribute('iS', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = n;
  dm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: U.time, uEye: U.eye, amt: { value: new THREE.Vector2() }, wind: { value: new THREE.Vector2() }, col: { value: new THREE.Vector3() }, ci: { value: cabin.inv }, ch: { value: cabin.half }, cm: { value: cabin.mid } },
    vertexShader: `attribute vec4 iS; uniform float uTime; uniform vec3 uEye, ch, cm; uniform vec2 amt, wind; uniform mat4 ci; varying vec2 q; varying float a, sn; void main(){ float tot = amt.x+amt.y; float on = step(iS.w, min(tot,1.)); sn = step(fract(iS.w*37.7)*max(tot,.001), amt.y); vec3 R = mix(vec3(26.,17.,26.), vec3(22.,14.,22.), sn);
      vec3 vel = sn > .5 ? vec3(wind.x*.55, -1.15-.7*iS.x, wind.y*.55) : vec3(wind.x*.5, -8.5-2.5*iS.x, wind.y*.5); vec3 p = iS.xyz*R*vec3(1.,1.,1.)+vel*uTime; if (sn > .5) p += vec3(sin(uTime*1.3+iS.x*40.),0.,cos(uTime*1.1+iS.z*40.))*.22; p = uEye + mod(p-uEye, R)-R*.5; vec3 to = uEye-p; float ds = length(to);
      vec3 dir = sn > .5 ? normalize(cross(to, vec3(to.z,0.,-to.x))) : normalize(vel), side = normalize(cross(dir,to)); float w = sn > .5 ? .010+.012*iS.y : .0035+ds*.00035, l = sn > .5 ? 2.*w : .42; vec3 b = (ci*vec4(p,1.)).xyz-cm; float inn = step(abs(b.x),ch.x)*step(abs(b.y),ch.y)*step(abs(b.z),ch.z); vec3 P = p+side*position.x*w+dir*position.y*l; if (inn > .5 || on < .5) P = vec3(0.,-9999.,0.); q = vec2(position.x, position.y*2.-1.); a = smoothstep(.7,2.2,ds)*smoothstep(R.x*.5,R.x*.3,ds)*(sn > .5 ? .92 : .26); gl_Position = projectionMatrix*viewMatrix*vec4(P,1.); }`,
    fragmentShader: 'uniform vec3 col; varying vec2 q; varying float a, sn; void main(){ float k = sn > .5 ? smoothstep(1.,.35,length(q)) : (1.-abs(q.x))*(1.-q.y*q.y); gl_FragColor = vec4(col*(sn > .5 ? 1.25 : 1.05), a*k); }' }); drops = new THREE.Mesh(g, dm); drops.frustumCulled = false; drops.renderOrder = 5; ctx.scene.add(drops);
}
function fall() { drops.visible = now.rain + now.snow > .02; if (!drops.visible) return; dm.uniforms.amt.value.set(now.rain, now.snow); dm.uniforms.wind.value.set(now.wind[0], now.wind[1]); const h = u.haze.value; dm.uniforms.col.value.set(h.x + .05 * now.dark + .06, h.y + .045 * now.dark + .06, h.z + .04 * now.dark + .07); }

// ── glow round the lamps: street lamps stay, headlights come and go
let hs: THREE.Points, hm: THREE.Points, hmat: THREE.ShaderMaterial; const CAP = 300; export const glows: number[] = [], lampHeads: number[] = [];
function halos() {
  hmat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 }, sc: { value: 500 }, vis: { value: 9000 } }, vertexShader: 'attribute vec4 aG; uniform float sc, vis; varying vec3 c; void main(){ vec4 p = modelViewMatrix*vec4(position,1.); float d = length(p.xyz); gl_Position = projectionMatrix*p; gl_Position.z -= .02; gl_PointSize = clamp(sc*aG.w/max(d,1.), 2., 190.); c = aG.rgb*exp(-d/vis*2.2)*min(1., d/6.); }', fragmentShader: 'uniform float k; varying vec3 c; void main(){ float r = length(gl_PointCoord-.5)*2.; float a = pow(max(1.-r,0.),2.6)*.42+smoothstep(.16,.05,r)*1.1; gl_FragColor = vec4(c*a*k, 1.); }' });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(CAP * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aG', new THREE.BufferAttribute(new Float32Array(CAP * 4), 4).setUsage(THREE.DynamicDrawUsage)); hm = new THREE.Points(g, hmat); hm.frustumCulled = false; hm.renderOrder = 6; ctx.scene.add(hm);
}
/** Paints the light the street lamps throw on the ground, once the lamps stand. */
export function plantLamps() {
  const n = lampHeads.length / 3, g = new THREE.BufferGeometry(), a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set([1, .70, .38, 1.15], i * 4); g.setAttribute('position', new THREE.Float32BufferAttribute(lampHeads, 3)); g.setAttribute('aG', new THREE.BufferAttribute(a, 4)); hs = new THREE.Points(g, hmat); hs.frustumCulled = false; hs.renderOrder = 6; ctx.scene.add(hs);
  const S = 2048, px = 7680 / S, D = new Float32Array(S * S), H = new Uint8Array(S * S), R = 26; for (let i = 0; i < n; i++) { const x = lampHeads[i * 3], y = lampHeads[i * 3 + 1] - 8.8, z = lampHeads[i * 3 + 2], cx = (x + 3840) / px, cz = (z + 3840) / px, r = Math.ceil(R / px); for (let j = Math.max(0, Math.floor(cz) - r); j <= Math.min(S - 1, Math.floor(cz) + r); j++) for (let k = Math.max(0, Math.floor(cx) - r); k <= Math.min(S - 1, Math.floor(cx) + r); k++) { const d = Math.hypot((k + .5 - cx) * px, (j + .5 - cz) * px); if (d > R) continue; const v = Math.pow(1 / (1 + d * d / 70), 1.5) * (1 - d / R); D[j * S + k] += v; H[j * S + k] = clamp(Math.round(y * 2), 0, 255); } }
  const px8 = new Uint8Array(S * S * 2); for (let i = 0; i < S * S; i++) { px8[i * 2] = Math.min(255, D[i] * 200); px8[i * 2 + 1] = H[i]; } const t = new THREE.DataTexture(px8, S, S, THREE.RGFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; AIR.tLamp.value = t;
}
function haloes() { const on = now.dark > .02; hm.visible = on; if (hs) hs.visible = on; if (on) { hmat.uniforms.k.value = now.dark; hmat.uniforms.vis.value = now.vis; hmat.uniforms.sc.value = ctx.renderer.domElement.height * .9; const p = hm.geometry.getAttribute('position') as THREE.BufferAttribute, a = hm.geometry.getAttribute('aG') as THREE.BufferAttribute, n = Math.min(CAP, glows.length / 7); for (let i = 0; i < n; i++) { p.setXYZ(i, glows[i * 7], glows[i * 7 + 1], glows[i * 7 + 2]); a.setXYZW(i, glows[i * 7 + 3], glows[i * 7 + 4], glows[i * 7 + 5], glows[i * 7 + 6]); } hm.geometry.setDrawRange(0, n); p.needsUpdate = a.needsUpdate = true; } }
/** Headlights of whatever drives: a glow for each lamp, and light on the road for the four nearest. */
const beams: { d: number; p: THREE.Vector3; q: THREE.Vector3 }[] = [];
export function beginLights() { glows.length = 0; beams.length = 0; }
export function headlights(at: THREE.Matrix4, x: number, y: number, z: number, back: number, d: number, seen = true) { if (now.dark < .02) return; if (seen && d < 700) for (const s of [-1, 1]) { sv.set(x + .06, y, s * z).applyMatrix4(at); glows.push(sv.x, sv.y, sv.z, 1, .93, .78, .8); if (d < 400) { sv.set(back - .05, y + .1, s * z).applyMatrix4(at); glows.push(sv.x, sv.y, sv.z, .8, .05, .02, .42); } } if (d < 130) { const p = new THREE.Vector3(x, y, 0).applyMatrix4(at), q = new THREE.Vector3(1, -.075, 0).transformDirection(at); beams.push({ d, p, q }); } }
export function endLights() { beams.sort((a, b) => a.d - b.d); for (let i = 0; i < 4; i++) { const b = beams[i]; if (b) { AIR.uBp.value[i].set(b.p.x, b.p.y, b.p.z, 1); AIR.uBd.value[i].copy(b.q); } else AIR.uBp.value[i].w = 0; } }
