import { clamp } from './core';
import type { Surface } from './world';
/** Every sound is made here on the spot; there are no recordings. */
let A: AudioContext | null = null, out: GainNode, comp: AudioNode, noise: AudioBuffer, breeze: AudioBuffer; export let muted = false; let held = 1;
/** How loud everything is and how loud the player's own engine is, 0 to 1. */
let all = .8, own = .5; export const engineGain = () => own ** 1.6 * 1.15;
interface Loop { g: GainNode; f: BiquadFilterNode; s: AudioBufferSourceNode } const loops: Record<string, Loop> = {}; let eng: { bus: GainNode; g: GainNode; f: BiquadFilterNode; load: GainNode; into: GainNode; hum: OscillatorNode[] } | null = null, side: StereoPannerNode;
/** Soft noise for wind and leaves, as deep as it is high (white noise only hisses); two ears hear it apart, and its end runs into its beginning. */
function soft(a: AudioContext, seconds: number) {
  const R = a.sampleRate, n = Math.round(seconds * R), f = Math.round(R * .6), b = a.createBuffer(2, n, R), raw = new Float32Array(n + f);
  for (let c = 0; c < 2; c++) {
    let p = 0, q = 0, r = 0; for (let i = 0; i < n + f; i++) { const w = Math.random() * 2 - 1; p = .99765 * p + w * .099046; q = .963 * q + w * .2965164; r = .57 * r + w * 1.0526913; raw[i] = (p + q + r + w * .1848) * .11; }
    const d = b.getChannelData(c); d.set(raw.subarray(0, n)); for (let i = 0; i < f; i++) d[i] = raw[i] * Math.sqrt(i / f) + raw[n + i] * Math.sqrt(1 - i / f);
  }
  return b;
}
/** How strongly it blows this moment, 0 to 1: gusts come and go and never quite repeat. */
const gust = (t: number) => clamp(.42 + .24 * Math.sin(t * .23 + 1) + .17 * Math.sin(t * .61 + 2.1) + .11 * Math.sin(t * 1.37) + .06 * Math.sin(t * 2.9 + .7), 0, 1);
const LEAVES: Record<string, number> = { winter: .1, spring: .75, summer: 1, autumn: .6 };
export function wake() {
  if (A) { void A.resume(); return; } try { A = new AudioContext(); } catch { return; } out = A.createGain(); out.gain.value = muted ? 0 : all; const c = comp = A.createDynamicsCompressor(); out.connect(c); c.connect(A.destination); side = A.createStereoPanner(); side.connect(out);
  noise = A.createBuffer(1, A.sampleRate * 3, A.sampleRate); const d = noise.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b = b * .96 + w * .04; d[i] = w * .35 + b * 2.2; }
  const loop = (n: string, type: BiquadFilterType, f: number, q = .7, to: AudioNode = out, from = noise) => { const s = A!.createBufferSource(); s.buffer = from; s.loop = true; if (from === noise) s.loopStart = Math.random(); const fl = A!.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = A!.createGain(); g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(to); s.start(0, Math.random() * 2); loops[n] = { g, f: fl, s }; };
  breeze = soft(A, 9); const mild = A.createBiquadFilter(); mild.type = 'lowpass'; mild.frequency.value = 3400; mild.connect(out); loop('air', 'bandpass', 420, .5, out, breeze); loop('leaves', 'bandpass', 1300, .45, mild, breeze); loop('tyre', 'bandpass', 700, .8); loop('train', 'lowpass', 220, .9); loop('town', 'lowpass', 260, .5); loop('rain', 'highpass', 1500, .4); loop('wind', 'lowpass', 260, .4, out, breeze); loop('howl', 'bandpass', 380, 3.2, out, breeze); loop('static', 'bandpass', 2100, .5); loop('pass', 'bandpass', 620, .6, side);
  loop('scrub', 'bandpass', 1250, 4); loop('spray', 'bandpass', 2400, .45);
  // the engine: its own knocks through the body of the car, and beside them a rougher voice of the exhaust that comes in with the pedal
  const bus = A.createGain(), g = A.createGain(), f = A.createBiquadFilter(), body = A.createBiquadFilter(), into = A.createGain(), load = A.createGain(), bite = A.createWaveShaper(), high = A.createBiquadFilter(); bus.gain.value = engineGain(); g.gain.value = load.gain.value = 0; f.type = 'lowpass'; f.frequency.value = 400; f.Q.value = .5; body.type = 'peaking'; body.frequency.value = 118; body.Q.value = .9; body.gain.value = 5; bite.curve = Float32Array.from({ length: 257 }, (_, i) => Math.tanh((i - 128) / 128 * 3.4) * .55); high.type = 'bandpass'; high.frequency.value = 900; high.Q.value = .45;
  into.connect(f); f.connect(body); body.connect(g); into.connect(bite); bite.connect(high); high.connect(load); load.connect(g); g.connect(bus); bus.connect(out); const hum = [1, 2.98].map((k, i) => { const o = A!.createOscillator(), v = A!.createGain(); o.type = i ? 'sine' : 'triangle'; o.frequency.value = 100 * k; v.gain.value = 0; o.connect(v); v.connect(bus); o.start(); (o as OscillatorNode & { v: GainNode }).v = v; return o; }); eng = { bus, g, f, load, into, hum };
}
export function mute(v: boolean) { muted = v; if (A) out.gain.setTargetAtTime(v ? 0 : all * held, A.currentTime, .05); }
/** How much of the town is left while the game stands still: a menu makes it softer, and it does not fall silent when the page is out of sight. */
export function hush(k: number) { held = k; mute(muted); }
/** A way for the sound of a page element through a filter, as through the shut doors of a car: how loud, and up to what pitch. */
export function through(e: HTMLMediaElement): ((v: number, f: number) => void) | null { if (!A) return null; const a = A, s = a.createMediaElementSource(e), f = a.createBiquadFilter(), g = a.createGain(); f.type = 'lowpass'; f.frequency.value = 18e3; g.gain.value = 0; s.connect(f); f.connect(g); g.connect(a.destination); return (v, c) => { g.gain.setTargetAtTime(v, a.currentTime, .12); f.frequency.setTargetAtTime(c, a.currentTime, .1); }; }
/** The loudness of the town and, apart from it, of the player's own engine; 0 is silence. */
export function loud(v: number) { all = clamp(v, 0, 1); mute(muted); } export function engineLoud(v: number) { own = clamp(v, 0, 1); if (eng && A) eng.bus.gain.setTargetAtTime(engineGain(), A.currentTime, .05); }
const lv: Record<string, number> = {}; const set = (n: string, v: number, f?: number) => { const l = loops[n]; if (!l || !A) return; lv[n] = v; l.g.gain.setTargetAtTime(v, A.currentTime, .08); if (f) l.f.frequency.setTargetAtTime(f, A.currentTime, .08); };
/** How an engine is made: strokes a second in the recording that is drawn once, when each cylinder fires, how its pipe rings, how fast that dies, and how hard it knocks; then the slowest and the quickest it runs, how bright it is and how loud. */
interface Motor { hz: number; fires: number[]; ring: number; fall: number; knock: number; lo: number; climb: number; c0: number; cr: number; gain: number }
const four = [0, 1.02, 1.99, 3.01], MOTOR: Record<string, Motor> = {
  car: { hz: 60, fires: four, ring: 92, fall: 34, knock: .1, lo: 26, climb: 92, c0: 230, cr: 760, gain: .17 }, sport: { hz: 150, fires: [0, 1.03, 2, 3.02, 3.98, 5, 6.04, 7, 7.97, 9.02], ring: 310, fall: 90, knock: .12, lo: 62, climb: 350, c0: 420, cr: 2400, gain: .2 },
  six: { hz: 96, fires: [0, 1.01, 2, 3.02, 4, 5.01], ring: 168, fall: 58, knock: .1, lo: 38, climb: 205, c0: 320, cr: 1500, gain: .19 },
  farm: { hz: 34, fires: [0, 1.03, 1.98], ring: 74, fall: 24, knock: .8, lo: 21, climb: 26, c0: 420, cr: 500, gain: .24 }, moto: { hz: 60, fires: [0, .82], ring: 128, fall: 46, knock: .16, lo: 25, climb: 118, c0: 330, cr: 1500, gain: .19 },
};
const drawn: Record<string, AudioBuffer> = {};
/** Draws a few dozen turns of an engine, no two strokes quite alike, so that the end runs into the beginning. */
function strokes(k: string): AudioBuffer {
  if (drawn[k]) return drawn[k]; const m = MOTOR[k], R = A!.sampleRate, turns = Math.max(8, Math.round(m.hz * 1.4 / m.fires.length)), n = Math.round(turns * m.fires.length / m.hz * R), b = A!.createBuffer(1, n, R), d = b.getChannelData(0), each = m.fires.map((_, i) => .86 + (i * 37 % 11) / 11 * .28);
  for (let q = 0; q < turns; q++) m.fires.forEach((at, i) => { const s0 = Math.floor((q * m.fires.length + at) / m.hz * R), a = each[i] * (.93 + Math.random() * .14), r = m.ring * (.97 + Math.random() * .06) * 6.2832 / R, len = Math.min(n, Math.floor(R * 6 / m.fall)); let w = 0; for (let j = 0; j < len; j++) { const t = j / R, rise = Math.min(1, j / (R * .0012)); w = w * .6 + (Math.random() * 2 - 1) * .4; d[(s0 + j) % n] += a * rise * (Math.exp(-t * m.fall) * (Math.sin(r * j) + .42 * Math.sin(r * 2.03 * j) + .2 * Math.sin(r * 3.4 * j)) + m.knock * w * 2.2 * Math.exp(-t * 170) + .035 * w); } });
  let mean = 0, sq = 0; for (const v of d) mean += v / n; for (let i = 0; i < n; i++) { d[i] -= mean; sq += d[i] * d[i] / n; } const to = .25 / Math.sqrt(sq); for (let i = 0; i < n; i++) d[i] *= to; return drawn[k] = b;
}
let runs: { k: string; s: AudioBufferSourceNode | null } | null = null, began = 0, gear = 0, shift = 0, pressed = false;
/** Changes one engine for another, or stops it; a started one turns over first. */
function engineOf(k: string) {
  if (!A || !eng || (runs?.k ?? '') === k) return; const t = A.currentTime; if (runs?.s) { eng.g.gain.cancelScheduledValues(t); eng.g.gain.setTargetAtTime(0, t, .05); runs.s.stop(t + .25); } runs = null; if (!k) return; if (k === 'electric') { runs = { k, s: null }; tone(0, 620, 930, .3, .02, 'sine', 0, eng.bus); return; }
  const s = A.createBufferSource(); s.buffer = strokes(k); s.loop = true; s.connect(eng.into); s.start(t + .3); runs = { k, s }; began = t + (k === 'farm' ? .75 : .5); for (let i = 0; i < (k === 'farm' ? 7 : 4); i++) burst(i * .105, .1, 210 + i * 14, .22, 'lowpass', 1.4, eng.bus); tone(0, 150, 215, began - t, .012, 'sawtooth', 0, eng.bus);
}
/** A short turn of the engine at the loudness just chosen, for the menu, where the town is silent. */
export function tryEngine(k = 'car') { wake(); if (!A || muted) return; const m = MOTOR[k] ?? MOTOR.car, t = A.currentTime, s = A.createBufferSource(), f = A.createBiquadFilter(), g = A.createGain(); s.buffer = strokes(MOTOR[k] ? k : 'car'); s.loop = true; f.type = 'lowpass'; f.frequency.value = m.c0 + m.cr * .4; const r = m.lo / m.hz; s.playbackRate.setValueAtTime(r, t); s.playbackRate.linearRampToValueAtTime(r + m.climb * .4 / m.hz, t + .45); s.playbackRate.linearRampToValueAtTime(r, t + 1); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(m.gain * 1.2 * engineGain() * all, t + .06); g.gain.setTargetAtTime(0, t + .8, .08); s.connect(f); f.connect(g); g.connect(comp); s.start(t); s.stop(t + 1.3); }
/** The loudest of the cars and motorcycles that go by; the traffic fills it anew every frame. */
export const rolling = { k: 0, pan: 0, v: 0 }; export function goesBy(d: number, right: number, v: number) { const k = clamp(Math.abs(v) / 15, 0, 1) * clamp(1 - d / 62, 0, 1) ** 2; if (k > rolling.k) { rolling.k = k; rolling.pan = clamp(right / Math.max(4, d), -1, 1) * .8; rolling.v = Math.abs(v); } }
interface Heard { mode: string; engine?: 'sport' | 'six' | 'electric' | 'farm' | 'moto'; v: number; rev: number; gear: number; inside: boolean; gas: boolean; surface: Surface; pedal: boolean; train: number; freight: boolean; trees: number; height: number; rain: number; wet: number; white: number; skid: number; wind: number; birds: number; dark: number; season: string }
let last: Heard | null = null;
/** Called about once a second while no picture is drawn: the engine idles, nothing goes by, the wind, the rain and the birds go on. */
export function linger() { if (!last) return; rolling.k = 0; hear(1, { ...last, v: 0, rev: 0, gas: false, pedal: false, train: 1e9 }); }
let next = 2, clickT = 0, joint = 0, grain = 0, chirr = 1, dog = 30;
export function hear(dt: number, s: Heard) {
  last = s; if (!A || !eng) return; const v = Math.abs(s.v), t = A.currentTime, soft = s.surface === 'grass' || s.surface === 'dirt', car = s.mode === 'car';
  set('air', clamp(v / 26, 0, 1) ** 1.4 * (car ? s.inside ? .1 : .17 : .46), 320 + v * 24); set('town', .025); set('tyre', s.mode === 'foot' ? 0 : clamp(v / 14, 0, 1) * (car ? s.inside ? .06 : .1 : .06) * (soft ? 1.8 : 1), (soft ? 330 : 720) + v * (car ? 14 : 60));
  const wheels = s.mode !== 'foot' ? clamp((v - 1) / 16, 0, 1) : 0;
  const slip = car && v > 1 ? s.skid : 0, outside = s.inside ? .54 : 1;
  set('spray', wheels * (s.wet * .12 + s.white * .03) * outside, (s.inside ? 1300 : 2100) - 900 * s.white);
  set('scrub', slip * outside * (soft ? .12 : .23) * (1 - .6*s.white - .23*s.wet),
    (soft ? 345 : 970 + 14*v + 68*Math.sin(t*19)) * (1 - .5*s.white));
  const kind = s.engine ?? (car ? 'car' : ''); engineOf(kind); const m = MOTOR[kind];
  if (kind === 'electric') { const f = 130 + s.rev * 560; eng.hum.forEach((o, i) => { o.frequency.setTargetAtTime(f * [1, 2.98][i], t, .06); (o as OscillatorNode & { v: GainNode }).v.gain.setTargetAtTime([.004 + s.rev * .02 + (s.gas ? .008 : 0), s.rev * .006][i], t, .08); }); } else for (const o of eng.hum) (o as OscillatorNode & { v: GainNode }).v.gain.setTargetAtTime(0, t, .06);
  if (m && runs?.s) {
    // between two gears the pedal is let go for a moment; idling, an engine is never quite even; let go at speed, a quick one spits
    if (s.gear !== gear) { if (v > 3 && s.gear > gear) { shift = .17; burst(.02, .04, 240, .1, 'lowpass', 1, eng.bus); } gear = s.gear; } shift = Math.max(0, shift - dt); const idle = 1 - clamp(s.rev * 4 - .4, 0, 1), quick = kind === 'sport' || kind === 'six' || kind === 'moto'; if (pressed && !s.gas && quick && s.rev > .5) for (let i = 0; i < 3 + Math.random() * 3; i++) burst(.06 + Math.random() * .45, .05, 420 + Math.random() * 500, .1 + Math.random() * .12, 'bandpass', .8, eng.bus); pressed = s.gas;
    const f = (m.lo + s.rev * m.climb) * (1 + idle * (.014 * Math.sin(t * 5.3) + .01 * Math.sin(t * 12.1))), pull = s.gas && !shift ? 1 : 0, off = t < began ? 0 : shift ? .45 : 1; runs.s.playbackRate.setTargetAtTime(f / m.hz, t, .05); eng.g.gain.setTargetAtTime(off * m.gain * (.42 + .26 * pull + s.rev * .4), t, shift ? .03 : .07); eng.f.frequency.setTargetAtTime((m.c0 + s.rev * m.cr + pull * 240) * (s.inside ? .6 : 1), t, .07); eng.load.gain.setTargetAtTime((.05 + pull * (.22 + s.rev * .3)) * (s.inside ? .45 : 1), t, .09);
  }
  const tr = clamp(1 - s.train / 340, 0, 1) ** 2; set('train', tr * .95, 160 + tr * 500); joint -= dt; if (tr > .02 && joint < 0) { joint = s.freight ? .5 : .62; for (const d of [0, .11]) burst(d, .05, 260, tr * .3, 'lowpass'); }
  if (s.mode === 'bike' && !s.engine && v > 1) { clickT -= dt * v; if (clickT < 0) { if (s.pedal) { clickT = .62; burst(0, .03, 1500 + Math.random() * 500, .012, 'bandpass', 2); } else { clickT = .4 + Math.random() * .04; burst(0, .007, 4000 + Math.random() * 500, .032, 'bandpass'); } } }
  if (s.mode !== 'foot' && soft && v > 1) { grain -= dt * v; if (grain < 0) { grain = .5 + Math.random() * 1.1; burst(0, .018 + Math.random() * .03, 900 + Math.random() * 2600, (car ? .05 : .03) * (.4 + Math.random()), 'bandpass', 1.5); } }
  set('pass', rolling.k * (s.inside ? .3 : .5), 380 + rolling.v * 34); side.pan.setTargetAtTime(rolling.pan, t, .08);
  set('rain', s.rain * (car ? .13 : .1), car ? 900 : 1500); 
  // the wind: a deep breath that swells with every gust, a low howl when it is strong, and leaves only as far as it moves them; in still air there is nothing to hear
  const blow = clamp((s.wind - .8) / 11, 0, 1), g = gust(t), force = blow * (.3 + g), shut = s.inside ? .16 : car ? .6 : 1;
  set('wind', shut * .5 * force, 170 + 330 * force); set('howl', shut * .34 * Math.max(0, force - .4) ** 1.4, 300 + 190 * g); set('leaves', shut * .36 * s.trees * (LEAVES[s.season] ?? .6) * force ** 1.5, 1000 + 700 * g);
  next -= dt; if (next < 0) { next = 1.2 + Math.random() * 5; if (s.height < 60 && Math.random() < s.birds) bird(); }
  // a summer night: crickets in the grass, now and then a dog some yards away
  if (s.dark > .6 && s.height < 60 && s.rain < .1) { if (s.season === 'summer') { chirr -= dt; if (chirr < 0) { chirr = .5 + Math.random() * 1.3; const f = 4150 + Math.random() * 500, p = Math.random() * 1.8 - .9; for (let i = 0; i < 4; i++) tone(i * .045, f, f * .985, .034, .005 + Math.random() * .004, 'triangle', p); } } dog -= dt; if (dog < 0) { dog = 25 + Math.random() * 60; const p = Math.random() * 1.6 - .8, n = 2 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) { const a = i * (.34 + Math.random() * .08); tone(a, 470, 250, .13, .012, 'sawtooth', p); burst(a, .1, 700, .012, 'bandpass'); } } }
}
function burst(at: number, len: number, f: number, g: number, type: BiquadFilterType, q = 1, to: AudioNode = out) { if (!A) return; const t = A.currentTime + at, s = A.createBufferSource(), fl = A.createBiquadFilter(), e = A.createGain(); s.buffer = noise; fl.type = type; fl.frequency.value = f; fl.Q.value = q; e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + .004); e.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(fl); fl.connect(e); e.connect(to); s.start(t, Math.random() * 2, len + .05); }
function tone(at: number, f0: number, f1: number, len: number, g: number, type: OscillatorType = 'sine', pan = 0, to: AudioNode = out) { if (!A) return; const t = A.currentTime + at, o = A.createOscillator(), e = A.createGain(), p = A.createStereoPanner(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + Math.min(.012, len * .2)); e.gain.exponentialRampToValueAtTime(.0001, t + len); p.pan.value = pan; o.connect(e); e.connect(p); p.connect(to); o.start(t); o.stop(t + len + .05); }
function bird() { const p = Math.random() * 1.6 - .8, k = Math.random(), g = .008 + Math.random() * .016; if (k < .45) { const f = 3600 + Math.random() * 1500, n = 2 + Math.floor(Math.random() * 5); for (let i = 0; i < n; i++) tone(i * .13, f * (i % 2 ? 1.18 : 1), f * .86, .075, g, 'sine', p); } else if (k < .8) { const f = 4600 + Math.random() * 900; for (let i = 0; i < 7; i++) tone(i * .055, f, f * .7, .035, g * .8, 'triangle', p); } else for (let i = 0; i < 3; i++) { tone(i * .34, 690, 520, .22, g * 1.1, 'sawtooth', p); } }
/** The hiss of a radio between stations. */
export const crackle = (on: boolean) => { if (A || on) set('static', on ? .05 : 0); };
let foot = false;
/** One step: the heel, then the sole; the two feet and two steps in a row never sound the same. */
export const step = (s: Surface, run: boolean, snow = false, wet = 0) => {
  foot = !foot; const g = (run ? .16 : .095) * (.85 + Math.random() * .3), k = (foot ? 1.06 : .95) * (.95 + Math.random() * .1), sole = run ? .045 : .075;
  if (!snow && wet > .1) {
    burst(0, .06, 1200*k, g*.62*wet, 'bandpass');
    for (let i=0; i<3; i++) burst(sole+i*.018, .035, 2600+Math.random()*1800, g*.32*wet, 'highpass');
  }
  if (snow) { for (let i = 0; i < 5; i++) burst(i * .02 + Math.random() * .01, .05, (1500 + i * 260) * k, g * .5, 'bandpass', 2.2); burst(0, .12, 380 * k, g * .7, 'lowpass'); } else if (s === 'grass') { burst(0, .12, 1000 * k, g * .7, 'bandpass', .6); burst(sole, .13, 3600 * k, g * .28, 'highpass'); burst(0, .07, 160, g * .8, 'lowpass'); }
  else if (s === 'dirt') { burst(0, .07, 520 * k, g, 'lowpass'); for (let i = 0; i < 4; i++) burst(sole * .5 + i * .017 + Math.random() * .012, .03, (1700 + Math.random() * 2200) * k, g * .42, 'bandpass', 1.6); } else { burst(0, .045, (s === 'bridge' ? 260 : 400) * k, g * (s === 'bridge' ? 1.7 : 1.15), 'lowpass'); burst(0, .018, 2300 * k, g * .36, 'bandpass'); burst(sole, .05, 1150 * k, g * .3, 'bandpass', .8); }
};
export const bell = () => { for (const d of [0, .16]) for (const [f, g] of [[2350, .1], [3980, .05], [5900, .02]]) tone(d, f, f * .999, .85, g); };
export const horn = (g = .12) => { for (const f of [392, 494]) tone(0, f, f, .42, g, 'sawtooth'); };
export const thud = (v: number) => { burst(0, .22, 190, clamp(v * .07, .1, .8), 'lowpass'); burst(0, .1, 1500, clamp(v * .02, .02, .25), 'bandpass'); };
export const splash = () => burst(0, .5, 1100, .2, 'bandpass', .5);
export const word = () => { tone(0, 880, 880, .16, .04, 'triangle'); tone(.09, 1175, 1175, .22, .035, 'triangle'); };
/** The lights of the start: three low notes and a high one. */
export const light = (go: boolean) => { tone(0, go ? 988 : 494, go ? 988 : 494, go ? .7 : .22, .09, 'square'); tone(0, go ? 1976 : 988, go ? 1976 : 988, go ? .5 : .16, .03, 'triangle'); };
export const gate = (good = true) => { tone(0, good ? 784 : 330, good ? 784 : 262, .14, .05, 'triangle'); if (good) tone(.07, 1175, 1175, .3, .045, 'triangle'); };
/** The autopilot takes the wheel, or gives it back. */
export const autopilot = (on: boolean) => { tone(0, on ? 660 : 880, on ? 660 : 880, .13, .05, 'sine'); tone(.13, on ? 990 : 587, on ? 990 : 587, .26, .05, 'sine'); };
export const cheer = () => { [523, 659, 784, 1047].forEach((f, i) => tone(i * .11, f, f, i > 2 ? 1.3 : .4, .06, 'triangle')); burst(.1, 2.2, 1500, .12, 'bandpass', .6); burst(.5, 2, 900, .1, 'bandpass', .7); };
export const found = () => { tone(0, 523, 523, .5, .05, 'triangle'); tone(.12, 659, 659, .5, .05, 'triangle'); tone(.24, 784, 784, .9, .05, 'triangle'); };
export const thunder = (far: number) => { for (let i = 0; i < 6; i++) burst(far + i * .33 + Math.random() * .3, 1.1 + Math.random(), 90 + Math.random() * 130, .5 / (1 + i * .5), 'lowpass'); };
export const door = () => { burst(0, .09, 300, .5, 'lowpass'); burst(.05, .05, 1700, .12, 'bandpass'); };

/** A camera: the blade opens and closes. */
export const shutter = () => { burst(0, .035, 3200, .2, 'bandpass', .8); burst(.075, .05, 2100, .16, 'bandpass', .8); };
