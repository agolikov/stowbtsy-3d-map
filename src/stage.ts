import * as THREE from 'three';
import { CSM } from 'three/examples/jsm/csm/CSM.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { N8AOPass } from 'n8ao';
import { FOG, SUN, U, clamp, ctx, damp } from './core';

const HAZE = new THREE.Color(.60, .69, .80);

// Air: thin near the eye, warmer towards the sun, and thinner higher up.
THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\n varying float vFogDepth; varying vec3 vFogView;\n#endif';
THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\n vFogDepth = -mvPosition.z; vFogView = mvPosition.xyz;\n#endif';
THREE.ShaderChunk.fog_pars_fragment = '#ifdef USE_FOG\n uniform vec3 fogColor; varying float vFogDepth; varying vec3 vFogView; uniform float fogDensity, fogK; uniform vec3 fogSun, fogGlow;\n#endif';
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
  float fd = length(vFogView); vec3 fdir = (vec4(vFogView/fd, 0.)*viewMatrix).xyz; float fh = max(cameraPosition.y + fdir.y*fd*.5 - 8., 0.);
  float ff = 1. - exp(-pow(fd*fogDensity, 1.25)*exp(-fh*.0035)); float fs = pow(max(dot(fdir, fogSun), 0.), 3.);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(fogColor, fogGlow, fs*fogK), ff);
#endif`;

for (const k of ['physical', 'standard', 'basic', 'lambert', 'phong', 'dashed', 'points'] as const) { const s = (THREE.ShaderLib as any)[k]; if (s?.uniforms) Object.assign(s.uniforms, { fogSun: { value: FOG.dir }, fogGlow: { value: FOG.glow }, fogK: FOG.k }); }

export let composer: EffectComposer; let ao: any, grade: ShaderPass;
export function makeStage(canvas: HTMLCanvasElement) {
  const touch = matchMedia('(pointer: coarse)').matches; ctx.low = touch || new URLSearchParams(location.search).has('low');
  const r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }); ctx.renderer = r;
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.NoToneMapping; r.info.autoReset = false;
  const s = ctx.scene = new THREE.Scene(); s.fog = new THREE.FogExp2(HAZE, .00027); s.matrixWorldAutoUpdate = true;
  const c = ctx.camera = new THREE.PerspectiveCamera(68, 1, .2, 9000); s.add(c); c.position.set(0, 200, 600);
  const csm = ctx.csm = new CSM({ camera: c, parent: s, cascades: ctx.low ? 2 : 3, maxFar: ctx.low ? 140 : 320, mode: 'custom', customSplitsCallback: (n: number, _a: number, _b: number, t: number[]) => { t.push(...(n === 3 ? [.062, .27, 1] : [.16, 1])); }, shadowMapSize: ctx.low ? 1024 : 2048, lightDirection: SUN.clone().negate(), lightIntensity: 3.6, lightNear: 1, lightFar: 900, lightMargin: 260 } as any);
  csm.fade = true; csm.lights.forEach((l, i) => { l.color.set(1, .925, .81); l.shadow.bias = -.00012 * (i + 1); l.shadow.normalBias = [.035, .09, .25][i]; l.shadow.radius = [2.2, 1.5, 1.1][i]; });
}
export function makePost() {
  const r = ctx.renderer; composer = new EffectComposer(r, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }));
  ao = new N8AOPass(ctx.scene, ctx.camera, 4, 4); Object.assign(ao.configuration, { aoRadius: 2.4, distanceFalloff: .7, intensity: 2.6, halfRes: true, gammaCorrection: false, transparencyAware: false, color: new THREE.Color(.02, .025, .04) }); ao.setQualityMode(ctx.low ? 'Performance' : 'Medium'); composer.addPass(ao);
  // exposure, film curve, a little bloom from the small mips, edges smoothed, grain
  grade = new ShaderPass(new THREE.ShaderMaterial({ uniforms: { tDiffuse: { value: null }, px: { value: new THREE.Vector2() }, time: U.time, fade: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: `
    uniform sampler2D tDiffuse; uniform vec2 px; uniform float time, fade; varying vec2 u;
    vec3 aces(vec3 x){ x*=.95; return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
    vec3 g(vec2 p){ return pow(aces(texture2D(tDiffuse,p).rgb), vec3(1./2.2)); }
    float lu(vec3 c){ return dot(c, vec3(.299,.587,.114)); }
    void main(){
      vec3 m=g(u), a=g(u+vec2(-.5,-.5)*px), b=g(u+vec2(.5,-.5)*px), c=g(u+vec2(-.5,.5)*px), d=g(u+vec2(.5,.5)*px); float lm=lu(m),la=lu(a),lb=lu(b),lc=lu(c),ld=lu(d); float mn=min(lm,min(min(la,lb),min(lc,ld))), mx=max(lm,max(max(la,lb),max(lc,ld)));
      vec3 o=m; if (mx-mn > max(.035, mx*.09)) { vec2 dir=vec2(-((la+lb)-(lc+ld)), (la+lc)-(lb+ld)); float red=max((la+lb+lc+ld)*.03125, .0078); dir=clamp(dir/(min(abs(dir.x),abs(dir.y))+red), -8., 8.)*px; vec3 A=.5*(g(u-dir*.1667)+g(u+dir*.1667)), B=A*.5+.25*(g(u-dir*.5)+g(u+dir*.5)); float lB=lu(B); o = lB<mn||lB>mx ? A : B; }
      o = mix(vec3(lu(o)), o, 1.1); o = mix(o, o*o*(3.-2.*o), .22); o *= mix(vec3(.985,1.,1.02), vec3(1.025,1.,.965), smoothstep(.1,.8,lu(o)));
      vec2 q=u-.5; o *= 1.-dot(q,q)*.32; o += (fract(sin(dot(u*vec2(1271.3,3117.7)+fract(time), vec2(12.9898,78.233)))*43758.5453)-.5)*.014; gl_FragColor = vec4(o*(1.-fade), 1.); }` })); composer.addPass(grade); resize(); addEventListener('resize', resize);
}
let scale = 1, cap = 1;
/** 'auto' adjusts itself, 'high' stays sharp, 'low' stays quick. */
export function setQuality(q: string) { perf.auto = q === 'auto'; cap = q === 'low' ? .6 : 1; scale = 1; ao.configuration.halfRes = q !== 'high'; setTier(q === 'low' ? 2 : 0); resize(); }
export function resize() {
  const w = innerWidth, h = innerHeight, max = Math.min(devicePixelRatio || 1, ctx.low ? 1.25 : 1.75), pr = Math.max(.55, max * scale * cap); ctx.renderer.setPixelRatio(pr); ctx.renderer.setSize(w, h, false); composer.setPixelRatio(pr); composer.setSize(w, h); grade.material.uniforms.px.value.set(1 / (w * pr), 1 / (h * pr));
  ctx.camera.aspect = w / h; ctx.camera.updateProjectionMatrix(); ctx.csm.updateFrustums();
}
export const setFade = (v: number) => { grade.material.uniforms.fade.value = v; };
/** Lens: angle and near plane; the shadow squares follow it. */
export function lens(fov: number, near = .2) { const c = ctx.camera; if (Math.abs(c.fov - fov) < .05 && c.near === near) return; c.fov = fov; c.near = near; c.updateProjectionMatrix(); ctx.csm.updateFrustums(); }
/** `tier` 0 is everything; 1 and 2 leave out what costs most, for computers that cannot keep up. */
export const perf = { ms: 16, low: 0, scale: () => scale, calls: 0, tris: 0, auto: true, tier: 0, onTier: (_: number) => {} };
let slowFor = 0, fastFor = 0, comebacks = 0; export function setTier(t: number) { perf.tier = t; if (t > 1) ao.configuration.intensity = 0; else ao.configuration.intensity = 2.6; perf.onTier(t); }
const seenAt = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()]; let shadowN = 0;
/** Distant shadows are redrawn less often, but at once when the view turns. */
function shadows() { shadowN++; ctx.csm.lights.forEach((l, i) => { const s = l.shadow; s.autoUpdate = false; const turned = seenAt[i].angleTo(ctx.camera.quaternion) > [0, .02, .045][i]; if (i === 0 || turned || (shadowN + i) % ((i === 1 ? 2 : 4) * (1 + perf.tier)) === 0) { s.needsUpdate = true; seenAt[i].copy(ctx.camera.quaternion); } }); }
let late = false;
export function render(dt: number) {
  if (late) { late = false; resize(); } // before the picture is drawn: a new size wipes the canvas
  ctx.camera.updateMatrixWorld(); U.eye.value.copy(ctx.camera.position); ctx.csm.update(); shadows(); ctx.renderer.info.reset(); composer.render(dt); perf.calls = ctx.renderer.info.render.calls; perf.tris = ctx.renderer.info.render.triangles;
  // sharpness gives way when the computer cannot keep up, and comes back when it can
  if (dt < .2 && !document.hidden) perf.ms = damp(perf.ms, dt * 1000, 1.2, dt); perf.low += dt; if (perf.auto && perf.low > 2.5) { perf.low = 0; const s = clamp(perf.ms > 25 ? scale * .86 : perf.ms < 17.5 ? scale * 1.07 : scale, .5, 1); if (Math.abs(s - scale) > .02) { scale = s; late = true; } slowFor = perf.ms > 27 && scale < .62 ? slowFor + 1 : 0; if (slowFor > 1 && perf.tier < 2) { slowFor = 0; setTier(perf.tier + 1); }
    // a passing slowdown should not cost the picture for good, but a slow computer should not swing to and fro
    fastFor = perf.tier && perf.ms < 18 && scale > .95 ? fastFor + 1 : 0; if (fastFor > 4 && comebacks < 4) { fastFor = 0; comebacks++; setTier(perf.tier - 1); } }
}
/** One sharp picture for `f` to copy at once: a slow computer draws the street small, but what is kept should not be. Then the street goes on as it was. */
export function sharp(f: () => void) {
  const w = innerWidth, h = innerHeight, want = Math.min(3, Math.sqrt(2.1e6 / (w * h))), r = ctx.renderer; if (r.getPixelRatio() > want * .95) { f(); return; }
  r.setPixelRatio(want); r.setSize(w, h, false); composer.setPixelRatio(want); composer.setSize(w, h); grade.material.uniforms.px.value.set(1 / (w * want), 1 / (h * want)); render(0); f(); resize(); render(0);
}
