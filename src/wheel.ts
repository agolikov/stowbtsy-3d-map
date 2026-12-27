import { clamp } from './core';
import { Key, onLang, t as tr } from './i18n';

/** Steering wheels with pedals. The browser shows one as a gamepad after any of its buttons has been pressed; every maker numbers the axes in a way
 *  of their own, so the player shows once which is which, and the browser remembers it by the name of the device. */
interface Part { axis?: number; button?: number; rest: number; full: number }
interface Setup { left?: Part; right?: Part; gas?: Part; brake?: Part; use?: number; view?: number; horn?: number }
type Step = 'left' | 'right' | 'gas' | 'brake' | 'use' | 'view' | 'horn';
const STEPS: Step[] = ['left', 'right', 'gas', 'brake', 'use', 'view', 'horn'];
// by the word in the name, or by the numbers of the maker and of the model: Logitech, Thrustmaster, Fanatec, Moza
const WORDS = /wheel|racing|driving force|\bmomo\b|\bg ?(25|27|29|920|923)\b|\bg pro\b|\bt-?(80|128|150|248|300|500|598|818)|\btmx\b|\bts-(pc|xw)\b|fanatec|csl|clubsport|podium|moza|simagic|simucube|cammus|simxperience|accuforce/i;
const MODELS: Record<string, RegExp | null> = { '046d': /^(c24f|c260|c261|c262|c266|c267|c268|c26d|c26e|c272|c29[4-9ab])$/, '044f': /^(b65[de]|b66[4-9def]|b67[ef7]|b68[9f]|b69[1-9ab])$/, '0eb7': null, '346e': null };
const ids = (g: Gamepad) => { const m = /Vendor: ?([0-9a-f]{4}).*?Product: ?([0-9a-f]{4})/i.exec(g.id) ?? /^([0-9a-f]{4})-([0-9a-f]{4})-/i.exec(g.id); return m ? [m[1].toLowerCase(), m[2].toLowerCase()] : ['', '']; };
export const isWheel = (g: Gamepad) => { const [v, p] = ids(g); return v in MODELS && (!MODELS[v] || MODELS[v]!.test(p)) || WORDS.test(g.id); };
const nameOf = (g: Gamepad) => g.id.replace(/\s*\((STANDARD GAMEPAD )?Vendor.*$/i, '').replace(/^[0-9a-f]{4}-[0-9a-f]{4}-/i, '').trim().slice(0, 48) || 'USB';
const pads = () => [...navigator.getGamepads?.() ?? []].filter((g): g is Gamepad => !!g && g.connected);

let store: { get(k: string, d: string): string; set(k: string, v: string): void }, all: Record<string, Setup> = {}, gain = 1.2, step = -1, base: { a: number[]; b: number[] } | null = null, still = 0, last = 0, held = 0, until = 0, chosen = '';
/** What an axis showed when first seen: until it moves, some browsers give 0 for a pedal that nobody touches. */
const first = new Map<string, number>(), woke = new Set<string>();
/** The wheel in use, if there is one: a device known as such, or one the player has set up as such. */
export const wheelPad = () => pads().find(g => g.id === chosen) ?? pads().find(g => isWheel(g) || !!all[g.id]?.left) ?? null;
/** The ordinary gamepad, if there is one. */
export const plainPad = () => { const w = wheelPad(), a = pads().filter(g => g !== w); return a.find(g => g.mapping === 'standard') ?? a[0] ?? null; };
/** A wheel is being taught in the menu: its buttons are answers now. */
export const settingUp = () => step >= 0;
/** Before it is set up, the first axis steers and the pedals are where Logitech and the Xbox layout have them. */
function setupOf(g: Gamepad): Setup {
  const s = all[g.id]; if (s?.left) return s; const steer = { left: { axis: 0, rest: 0, full: -1 }, right: { axis: 0, rest: 0, full: 1 } };
  if (g.mapping === 'standard') return { ...steer, gas: { button: 7, rest: 0, full: 1 }, brake: { button: 6, rest: 0, full: 1 }, use: 2, view: 3, horn: 5 }; if (ids(g)[0] === '046d' && g.axes.length > 5) return { ...steer, gas: { axis: 2, rest: 1, full: -1 }, brake: { axis: 5, rest: 1, full: -1 }, use: 0, view: 3, horn: 1 }; return { ...steer, use: 0, view: 3, horn: 1 };
}
function read(g: Gamepad, p?: Part): number { if (!p) return 0; let v: number; if (p.axis !== undefined) { v = g.axes[p.axis] ?? p.rest; const k = g.id + p.axis; if (!first.has(k)) first.set(k, v); if (Math.abs(v - first.get(k)!) > .01) woke.add(k); if (!woke.has(k) && Math.abs(p.rest) > .5) return 0; } else v = g.buttons[p.button!]?.value ?? 0; return clamp((v - p.rest) / (p.full - p.rest || 1), 0, 1); }
const pedal = (v: number) => v < .04 ? 0 : (v - .04) / .96;
export const wheel = { on: false, /** left -1, right 1, with the chosen liveliness */ turn: 0, gas: 0, brake: 0, hit: (_: 'use' | 'view' | 'horn') => {} };
const down: Record<string, boolean> = {};
/** Reads the wheel once a frame. */
export function drive() {
  const g = wheelPad(); wheel.on = !!g; if (!g) { wheel.turn = wheel.gas = wheel.brake = 0; return; } const s = setupOf(g), x = read(g, s.right) - read(g, s.left);
  wheel.turn = clamp(Math.sign(x) * Math.abs(x) ** 1.15 * gain, -1, 1); wheel.gas = pedal(read(g, s.gas)); wheel.brake = pedal(read(g, s.brake)); if (step >= 0) return;
  for (const k of ['use', 'view', 'horn'] as const) { const n = s[k], p = n !== undefined && !!g.buttons[n]?.pressed; if (p && !down[k]) wheel.hit(k); down[k] = p; }
}

// ── the corner of the menu where it is set up
const $ = <T extends HTMLElement>(q: string) => document.querySelector<T>('#wheel ' + q)!, ASK: Record<Step, Key> = { left: 'whLeft', right: 'whRight', gas: 'whGas', brake: 'whBrake', use: 'whUse', view: 'whView', horn: 'whHorn' };
function paint() {
  const g = wheelPad() ?? (step >= 0 ? pads()[0] ?? null : null), any = pads().length > 0; $('.wh-name').textContent = g ? nameOf(g) : any ? tr('whOther') : tr('whNone'); $('.wh-bars').hidden = !g; $('.wh-gain').hidden = !g || step >= 0; $('.wh-ask').hidden = step < 0; if (step >= 0) $('.wh-ask').textContent = `${step + 1}/${STEPS.length}. ${tr(ASK[STEPS[step]])}`;
  const b = $<HTMLButtonElement>('[data-wh=go]'); b.hidden = !any; b.textContent = tr(step >= 0 ? 'whStop' : g && all[g.id]?.left ? 'whAgain' : 'whSet'); $('[data-wh=skip]').hidden = step < 2;
}
function next() { step++; base = null; held = 0; until = performance.now() + 500; if (step >= STEPS.length) { step = -1; keep(); } paint(); }
function keep() { store.set('wheels', JSON.stringify(all)); }
/** Waits for one axis or button to move far from where it rests and to stay there. */
function watch(now: number) {
  const g = pads().find(p => p.id === chosen); if (!g) { step = -1; paint(); return; } if (now < until) return; const s = all[g.id], k = STEPS[step]; if (!base) {
    // some browsers show 0 for a pedal until it is first pressed: once let go, it tells where it really rests
    const was = k === 'brake' ? s.gas : k === 'use' ? s.brake : undefined; if (was?.axis !== undefined && Math.abs(g.axes[was.axis] - was.full) > .8) was.rest = g.axes[was.axis];
    base = { a: [...g.axes], b: g.buttons.map(b => b.value) }; still = now; return; }
  if (k === 'use' || k === 'view' || k === 'horn') { const n = g.buttons.findIndex((b, i) => b.pressed && base!.b[i] < .5 && i !== s.gas?.button && i !== s.brake?.button); if (n >= 0) { s[k] = n; next(); } return; }
  const taken = [k !== 'left' && k !== 'right' ? s.left?.axis : undefined, k === 'brake' ? s.gas?.axis : undefined]; let best = .3, part: Part | null = null;
  g.axes.forEach((v, i) => { if (taken.includes(i) || k === 'right' && i !== s.left!.axis) return; const rest = k === 'right' ? s.left!.rest : base!.a[i], d = Math.abs(v - rest); if (k === 'right' && Math.sign(v - rest) === Math.sign(s.left!.full - rest)) return; if (d > best && Math.abs(v) <= 1.01) { best = d; part = { axis: i, rest, full: v }; } });
  if (k === 'gas' || k === 'brake') g.buttons.forEach((b, i) => { const d = b.value - base!.b[i]; if (d > best && !(k === 'brake' && i === s.gas?.button)) { best = d; part = { button: i, rest: base!.b[i], full: b.value }; } });
  const p = part as Part | null; if (!p) { still = now; held = 0; return; } if (Math.abs(p.full - last) > .015) { last = p.full; still = now; } held = Math.max(held, best);
  // for the wheel and the pedals alike the far end counts, and it has to be held for half a second
  if (now - still < 600) return; if ((k === 'left' || k === 'right') && Math.abs(p.rest) < .03) p.rest = 0; s[k] = p; next(); if (k !== 'left') until = now + 1100;
}
let looking = false;
function look() {
  if (document.querySelector<HTMLElement>('#menu')!.hidden) { looking = false; if (step >= 0) stop(); return; } requestAnimationFrame(look); if (step >= 0) watch(performance.now()); drive(); 
  $('.wh-turn i').style.left = `${50 + wheel.turn * 46}%`; $('.wh-gas i').style.transform = `scaleX(${wheel.gas.toFixed(3)})`; $('.wh-brake i').style.transform = `scaleX(${wheel.brake.toFixed(3)})`;
}
function stop() { step = -1; try { all = JSON.parse(store.get('wheels', '{}')); } catch { all = {}; } paint(); }
/** The menu has opened: show what is plugged in and follow it. */
export function wheelMenu() { paint(); if (!looking) { looking = true; look(); } }
export function startWheel(s: typeof store, found: (name: string) => void) {
  store = s; try { all = JSON.parse(s.get('wheels', '{}')) ?? {}; } catch { all = {}; } gain = clamp(+s.get('wheelgain', '1.2') || 1.2, .4, 4); const r = $<HTMLInputElement>('input'); r.value = String(gain); r.addEventListener('input', () => { gain = +r.value; s.set('wheelgain', r.value); });
  $('[data-wh=go]').addEventListener('click', () => { if (step >= 0) { stop(); return; } const g = wheelPad() ?? pads()[0]; if (!g) return; chosen = g.id; all[g.id] = {}; step = -1; next(); }); $('[data-wh=skip]').addEventListener('click', next);
  addEventListener('gamepadconnected', e => { if (isWheel(e.gamepad) || all[e.gamepad.id]?.left) found(nameOf(e.gamepad)); paint(); }); addEventListener('gamepaddisconnected', () => { first.clear(); woke.clear(); paint(); }); onLang(paint);
}
