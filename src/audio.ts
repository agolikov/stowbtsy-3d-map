import { clamp, damp } from './core';
import type { Surface } from './world';
/** Every sound is made here on the spot; there are no recordings. */
let A: AudioContext | null = null, out: GainNode, noise: AudioBuffer; export let muted = false; let pausedNow = false;
interface Loop { g: GainNode; f: BiquadFilterNode; s: AudioBufferSourceNode } const loops: Record<string, Loop> = {}; let eng: { o: OscillatorNode[]; g: GainNode; f: BiquadFilterNode } | null = null;
export function wake() {
  if (A) { void A.resume(); return; } try { A = new AudioContext(); } catch { return; } out = A.createGain(); out.gain.value = muted ? 0 : .8; const c = A.createDynamicsCompressor(); out.connect(c); c.connect(A.destination);
  noise = A.createBuffer(1, A.sampleRate * 3, A.sampleRate); const d = noise.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b = b * .96 + w * .04; d[i] = w * .35 + b * 2.2; }
  const loop = (n: string, type: BiquadFilterType, f: number, q = .7) => { const s = A!.createBufferSource(); s.buffer = noise; s.loop = true; s.loopStart = Math.random(); const fl = A!.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = A!.createGain(); g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(out); s.start(0, Math.random() * 2); loops[n] = { g, f: fl, s }; };
  loop('air', 'bandpass', 420, .5); loop('leaves', 'highpass', 2600, .4); loop('tyre', 'bandpass', 700, .8); loop('train', 'lowpass', 220, .9); loop('town', 'lowpass', 260, .5); loop('rain', 'highpass', 1500, .4); loop('wind', 'bandpass', 300, .9); loop('static', 'bandpass', 2100, .5);
  const g = A.createGain(), f = A.createBiquadFilter(); g.gain.value = 0; f.type = 'lowpass'; f.frequency.value = 400; f.Q.value = 1.2; const o = [1, .5, 2.01].map((k, i) => { const o = A!.createOscillator(); o.type = i === 2 ? 'square' : 'sawtooth'; o.frequency.value = 40 * k; const v = A!.createGain(); v.gain.value = [.5, .6, .09][i]; o.connect(v); v.connect(f); o.start(); return o; }); f.connect(g); g.connect(out); eng = { o, g, f };
}
export function mute(v: boolean) { muted = v; if (A) out.gain.setTargetAtTime(v || pausedNow ? 0 : .8, A.currentTime, .05); }
export function hush(v: boolean) { pausedNow = v; mute(muted); }
const lv: Record<string, number> = {}; const set = (n: string, v: number, f?: number) => { const l = loops[n]; if (!l || !A) return; lv[n] = v; l.g.gain.setTargetAtTime(v, A.currentTime, .08); if (f) l.f.frequency.setTargetAtTime(f, A.currentTime, .08); };
/** How an engine sounds: its lowest note and how far it climbs, how bright it is and how loud. */
const VOICE = { car: [27, 88, 170, 720, 1], sport: [40, 168, 280, 1700, 1.35], electric: [150, 520, 500, 1500, 1], farm: [15, 30, 130, 300, 1.8], moto: [36, 118, 260, 1300, 1.05] };
let next = 2, clickT = 0, joint = 0;
export function hear(dt: number, s: { mode: string; engine?: 'sport' | 'electric' | 'farm' | 'moto'; v: number; rev: number; gas: boolean; surface: Surface; pedal: boolean; train: number; freight: boolean; trees: number; height: number; rain: number; wind: number; birds: number }) {
  if (!A || !eng) return; const v = Math.abs(s.v), t = A.currentTime, soft = s.surface === 'grass' || s.surface === 'dirt', car = s.mode === 'car';
  set('air', clamp(v / 26, 0, 1) ** 1.4 * (car ? .16 : .34) + .012, 320 + v * 24); set('leaves', .006 + s.trees * .012); set('town', .035); set('tyre', s.mode === 'foot' ? 0 : clamp(v / 14, 0, 1) * (car ? .15 : .06) * (soft ? 1.8 : 1), (soft ? 330 : 720) + v * (car ? 14 : 60));
  const [f0, fr, c0, cr, gn] = s.engine ? VOICE[s.engine] : VOICE.car; eng.g.gain.setTargetAtTime(car || s.engine ? s.engine === 'electric' ? .004 + s.rev * .022 : (.055 + (s.gas ? .06 : 0) + s.rev * .03) * gn : 0, t, .07); const f = f0 + s.rev * fr; eng.o.forEach((o, i) => o.frequency.setTargetAtTime(f * [1, .5, 2.01][i], t, .05)); eng.f.frequency.setTargetAtTime(c0 + s.rev * cr + (s.gas ? 260 : 0), t, .07);
  const tr = clamp(1 - s.train / 340, 0, 1) ** 2; set('train', tr * .95, 160 + tr * 500); joint -= dt; if (tr > .02 && joint < 0) { joint = s.freight ? .5 : .62; for (const d of [0, .11]) burst(d, .05, 260, tr * .3, 'lowpass'); }
  if (s.mode === 'bike' && !s.engine && !s.pedal && v > 1) { clickT -= dt * v; if (clickT < 0) { clickT = .42; burst(0, .008, 4200, .035, 'bandpass'); } }
  set('rain', s.rain * (car ? .13 : .1), car ? 900 : 1500); set('wind', clamp((s.wind - 2) / 14, 0, 1) * (car ? .1 : .3), 240 + s.wind * 14 + Math.sin(t * .7) * 40);
  next -= dt; if (next < 0) { next = 1.2 + Math.random() * 5; if (s.height < 60 && Math.random() < s.birds) bird(); }
}
function burst(at: number, len: number, f: number, g: number, type: BiquadFilterType, q = 1) { if (!A) return; const t = A.currentTime + at, s = A.createBufferSource(), fl = A.createBiquadFilter(), e = A.createGain(); s.buffer = noise; fl.type = type; fl.frequency.value = f; fl.Q.value = q; e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + .004); e.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(fl); fl.connect(e); e.connect(out); s.start(t, Math.random() * 2, len + .05); }
function tone(at: number, f0: number, f1: number, len: number, g: number, type: OscillatorType = 'sine', pan = 0) { if (!A) return; const t = A.currentTime + at, o = A.createOscillator(), e = A.createGain(), p = A.createStereoPanner(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + Math.min(.012, len * .2)); e.gain.exponentialRampToValueAtTime(.0001, t + len); p.pan.value = pan; o.connect(e); e.connect(p); p.connect(out); o.start(t); o.stop(t + len + .05); }
function bird() { const p = Math.random() * 1.6 - .8, k = Math.random(), g = .008 + Math.random() * .016; if (k < .45) { const f = 3600 + Math.random() * 1500, n = 2 + Math.floor(Math.random() * 5); for (let i = 0; i < n; i++) tone(i * .13, f * (i % 2 ? 1.18 : 1), f * .86, .075, g, 'sine', p); } else if (k < .8) { const f = 4600 + Math.random() * 900; for (let i = 0; i < 7; i++) tone(i * .055, f, f * .7, .035, g * .8, 'triangle', p); } else for (let i = 0; i < 3; i++) { tone(i * .34, 690, 520, .22, g * 1.1, 'sawtooth', p); } }
/** The hiss of a radio between stations. */
export const crackle = (on: boolean) => { if (A || on) set('static', on ? .05 : 0); };
export const step = (s: Surface, run: boolean) => { const g = run ? .17 : .1; if (s === 'grass') { burst(0, .13, 1300, g * .8, 'bandpass', .6); burst(.03, .1, 4200, g * .3, 'highpass'); } else if (s === 'dirt') { burst(0, .1, 900, g, 'bandpass', .7); burst(.02, .07, 2900, g * .5, 'bandpass'); } else { burst(0, .06, 420, g * 1.2, 'lowpass'); burst(0, .025, 2400, g * .4, 'bandpass'); } };
export const bell = () => { for (const d of [0, .16]) for (const [f, g] of [[2350, .1], [3980, .05], [5900, .02]]) tone(d, f, f * .999, .85, g); };
export const horn = (g = .12) => { for (const f of [392, 494]) tone(0, f, f, .42, g, 'sawtooth'); };
export const thud = (v: number) => { burst(0, .22, 190, clamp(v * .07, .1, .8), 'lowpass'); burst(0, .1, 1500, clamp(v * .02, .02, .25), 'bandpass'); };
export const splash = () => burst(0, .5, 1100, .2, 'bandpass', .5);
export const word = () => { tone(0, 880, 880, .16, .04, 'triangle'); tone(.09, 1175, 1175, .22, .035, 'triangle'); };
export const found = () => { tone(0, 523, 523, .5, .05, 'triangle'); tone(.12, 659, 659, .5, .05, 'triangle'); tone(.24, 784, 784, .9, .05, 'triangle'); };
export const thunder = (far: number) => { for (let i = 0; i < 6; i++) burst(far + i * .33 + Math.random() * .3, 1.1 + Math.random(), 90 + Math.random() * 130, .5 / (1 + i * .5), 'lowpass'); };
export const door = () => { burst(0, .09, 300, .5, 'lowpass'); burst(.05, .05, 1700, .12, 'bandpass'); }; void damp;
