import * as THREE from 'three';
import { AIR, U, clamp, ctx, rng } from './core';
import { groundAt, type Surface } from './world';
import { now } from './sky';

/** A short history of the player's contact with the ground, in world space.
 * Two fixed buffers, one draw each. Old traces fade even while standing still. */
const COUNT = 512, CLOUD = 192, random = rng(414);
const buffer = (count: number, size: number) => new THREE.BufferAttribute(new Float32Array(count * size), size).setUsage(THREE.DynamicDrawUsage);
const pos = buffer(COUNT * 4, 3), stamp = buffer(COUNT * 4, 4), origin = buffer(CLOUD, 3), speed = buffer(CLOUD, 3), puff = buffer(CLOUD, 4);
let marks: THREE.Mesh, mist: THREE.Points, next = 0, drop = 0, until = 0, mistUntil = 0;
const uniforms = { clock: U.time, weather: AIR.uW, sky: AIR.uW2, scale: { value: 1 } };
export function buildTraces() {
  const g = new THREE.BufferGeometry(), indices = [];
  for (let i = 0; i < COUNT * 4; i += 4) indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
  g.setIndex(indices); g.setAttribute('position', pos); g.setAttribute('stamp', stamp);
  marks = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    side: THREE.DoubleSide, forceSinglePass: true,
    vertexShader: `
      attribute vec4 stamp; varying vec2 uvMark; varying float alpha;
      uniform float clock; uniform vec4 weather;
      void main(){
        gl_Position = projectionMatrix * viewMatrix * vec4(position,1.);
        uvMark = stamp.xy;
        float age = clock-stamp.z, snow = step(0.,stamp.w);
        float life = mix(10.,28.,snow);
        alpha = abs(stamp.w) * (1.-smoothstep(life*.5,life,age)) * (1.-smoothstep(26.,55.,gl_Position.w));
        alpha *= mix(1.-weather.x,weather.x,snow);
      }`,
    fragmentShader: `
      varying vec2 uvMark; varying float alpha;
      void main(){
        float x = abs(uvMark.x), y = uvMark.y;
        float a = 1.-smoothstep(.59,1.,x);
        if (y < 0.) {
          // A rounded toe and a separate, narrower heel.
          float toe = length(vec2(x*1.1,(y+1.35)*1.65));
          float heel = length(vec2(x*1.32,(y+.39)*2.65));
          a = 1.-smoothstep(.75,1.,min(toe,heel));
        } else {
          a *= .7+.3*smoothstep(.04,.16,abs(x-.38));
        }
        float detail = 1.-smoothstep(.018,.075,fwidth(y));
        a *= 1.-.33*detail*step(.74,fract(y*11.+x*.42));
        gl_FragColor = vec4(0.,.004,.012,a*alpha);
      }`
  }));
  const cloud = new THREE.BufferGeometry();
  cloud.setAttribute('position', origin); cloud.setAttribute('speed', speed); cloud.setAttribute('puff', puff);
  mist = new THREE.Points(cloud, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `
      attribute vec3 speed; attribute vec4 puff; uniform float clock, scale;
      uniform vec4 sky; varying vec4 tint;
      void main(){
        float age = max(0.,clock-puff.x), dust = min(puff.y,1.), smoke = step(1.5,puff.y);
        float f = min(1.,age/mix(mix(.39,.92,dust),1.5,smoke));
        vec3 p = position + speed*age;
        p.y -= mix(4.9,.55,dust)*age*age*(1.-smoke);
        vec4 mv = viewMatrix*vec4(p,1.);
        gl_Position = projectionMatrix*mv;
        gl_PointSize = clamp(scale*(.045+f*mix(.27,.75,dust))*puff.w/max(1.,-mv.z),1.,96.);
        vec3 c = mix(vec3(.69,.78,.9),vec3(.52,.36,.19),dust);
        c = mix(c,vec3(.8,.81,.82),smoke);
        tint = vec4(c*(.09+.84*sky.w),puff.z*(1.-f)*smoothstep(.6,2.,-mv.z));
        if (f >= 1. || puff.z == 0.) gl_Position = vec4(2.,2.,2.,1.);
      }`,
    fragmentShader: `
      varying vec4 tint;
      void main(){
        vec2 d = gl_PointCoord*2.-1.;
        float a = max(0.,1.-dot(d,d));
        gl_FragColor = vec4(tint.rgb,tint.a*a*a);
      }`
  }));
  marks.frustumCulled = mist.frustumCulled = marks.visible = mist.visible = false;
  marks.renderOrder = 1; mist.renderOrder = 3; ctx.scene.add(marks, mist);
}

interface Contact { x: number; y: number; z: number; h: number; surface: Surface; v: number; air: boolean }
function strip(x: number, z: number, x1: number, z1: number, height: number, width: number, amount: number, start: number, end: number) {
  const k = width * .5 / Math.max(.001, Math.hypot(x1-x, z1-z)), dx = (z-z1)*k, dz = (x1-x)*k;
  const j = next * 4;
  const corner = (i: number, a: number, b: number, side: number, t: number) => {
    const px = a + side*dx, pz = b + side*dz;
    pos.setXYZ(j+i, px, groundAt(px,pz,height+.45)+.009, pz);
    stamp.setXYZW(j+i, side, t, U.time.value, amount);
  };
  corner(0,x,z,-1,start); corner(1,x,z,1,start); corner(2,x1,z1,1,end); corner(3,x1,z1,-1,end);
  pos.needsUpdate = stamp.needsUpdate = true;
  next = (next + 1) % COUNT;
  until = Math.max(until, U.time.value + (amount > 0 ? 28 : 10));
}
export function footprint(m: Contact, right: boolean) {
  if (!marks || m.air || m.surface === 'bridge') return;
  const amount = now.white > .15 ? .43 : m.surface === 'dirt' ? -.29 : -.14*now.wet;
  if (Math.abs(amount) < .05) return;
  const c = Math.cos(m.h), s = Math.sin(m.h), side = right ? .11 : -.11;
  const x = m.x-s*side, z = m.z+c*side;
  strip(x-.105*c,z-.105*s,x+.18*c,z+.18*s,m.y,.138,amount,-.001,-2);
}
const wheels = [new THREE.Vector2(), new THREE.Vector2()];
let connected = false, distance = 0;
export function breakTrail() { connected = false; distance = 0; }
export function wheelTrail(m: Contact, rear: number, halfTrack: number, width: number, skid: number, /** of the tyres, in a drift */ smoke = 0) {
  if (!marks || m.air || m.surface === 'bridge') { breakTrail(); return; }
  const c = Math.cos(m.h), s = Math.sin(m.h), x = m.x+c*rear, z = m.z+s*rear;
  const dirt = m.surface === 'dirt', soft = dirt || m.surface === 'grass';
  const amount = now.white > .15 ? .42 : -Math.max(dirt ? .32 : soft ? .15 : .15*now.wet, .47*skid);
  const burn = smoke * (1-now.white) * (1-now.wet*.8) > .3, spray = burn ? smoke : Math.max(now.white, now.wet, soft ? .68 : 0) * clamp((Math.abs(m.v)-3)/12,0,1);
  if (Math.abs(amount) < .045 && spray < .01) { breakTrail(); return; }
  const d = Math.hypot(x+s*halfTrack-wheels[0].x,z-c*halfTrack-wheels[0].y);
  if (connected && d < (ctx.low ? .55 : .32)) return;
  for (let i = 0; i < (halfTrack ? 2 : 1); i++) {
    const w = wheels[i], side = i ? 1 : -1;
    const px = x-s*halfTrack*side, pz = z+c*halfTrack*side;
    if (connected && d < 3) {
      strip(w.x,w.y,px,pz,m.y,width,amount,distance,distance+d);
      if (spray > .01 && !ctx.low) {
        const dust = !burn && soft && now.white < .1 && now.wet < .25;
        const outward = side*(.2+random()*1.1), along = -m.v*(.04+random()*.09);
        origin.setXYZ(drop,px,groundAt(px,pz,m.y+.45)+.09,pz);
        speed.setXYZ(drop,c*along-s*outward+now.wind[0]*.15,.55+random()*(dust ? .85 : 1.85),s*along+c*outward+now.wind[1]*.15);
        puff.setXYZW(drop,U.time.value,burn ? 2 : +dust,spray*(burn ? .27 : dust ? .27 : .45),(burn ? 4 : .65)+random()*(burn ? 2.5 : .8));
        origin.needsUpdate = speed.needsUpdate = puff.needsUpdate = true;
        drop = (drop+1)%CLOUD; mistUntil = U.time.value+2;
      }
    }
    w.set(px,pz);
  }
  distance = connected && d < 3 ? (distance+d)%100 : 0; connected = true;
}
export function showTraces() {
  if (!marks) return;
  uniforms.scale.value = ctx.renderer.domElement.height * ctx.camera.projectionMatrix.elements[5] * .5;
  marks.visible = U.time.value < until; mist.visible = U.time.value < mistUntil;
}
