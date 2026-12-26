import * as THREE from 'three';
import { ctx, damp, hex, wrap } from './core';
import { W, groundAt, insideOf } from './world';
import { BikeStyle, geoOf } from './models';
import { Mode, act, crowd, me, motoPose, riderPose, switchTo, walkPose } from './player';
import { ACT, Act, Ride, beginAct, drop, newRide, playAct, rest, rides, settle, standAt, unpark } from './rides';
import { Garb, bikeTint, drawBike, drawPerson, garbOf } from './folk';
import { spanOf } from './cars';
import { Look, asLook } from './look';
import { solve } from './pow';
import { shareAir } from './panel';
import { Key } from './i18n';
import { flagOf } from './flags';
import type { Wx } from './wx';

/** Other people in the shared town. Without an answer from the server all of this stays quiet and the town works alone. */
export interface Peer { id: number; name: string; land: string; look: Look; garb: Garb; buf: number[][]; mode: number; x: number; y: number; z: number; h: number; v: number; steer: number; step: number; gear: number; roll: number; lean: number; d: number; act: (Act & { at: number }) | null; tag: HTMLElement; says: HTMLElement; until: number; seen: boolean; look0: number; muted: boolean; hi: number; sent: number }
export const peers = new Map<number, Peer>();
export const net = { on: false, name: '', land: '', tell: (_k: Key, ..._a: (string | number)[]) => {}, heard: (_who: string, _text: string) => {}, waved: (_p: Peer) => {}, changed: () => {}, taken: () => {} };
/** How many are in town now, or null when no server answers. */
export async function askOnline(): Promise<number | null> { try { const r = await fetch('api/online', { signal: AbortSignal.timeout(5000), cache: 'no-store' }); if (!r.ok) return null; const j = await r.json(); return typeof j.online === 'number' ? j.online : null; } catch { return null; } }

const LATE = 260, FAR = 330; let ws: WebSocket | null = null, myId = 0, tries = 0, want = false, given: Look, skew = 0, skewed = false, beat = 0, rare = 0, sent = '', lastRide: Ride | null = null, lastAct: Act | null = null, retry = 0;
const tags = () => document.querySelector('#tags')!, send = (m: unknown) => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); };

// ── one car, two names: here "me" and "t10.1", on the wire "u7" and "f7_10.1"
const toWire = new Map<string, string>(), toLocal = new Map<string, string>();
const wire = (id: string) => { if (id === 'me') return 'u' + myId; if (id[0] !== 't') return id; let w = toWire.get(id); if (!w) { w = `f${myId}_${id.slice(1)}`; toWire.set(id, w); toLocal.set(w, id); } return w; }, local = (w: string) => w === 'u' + myId ? 'me' : toLocal.get(w) ?? w;
const known = new Set<string>();
interface RideIn { id: string; kind: string; tint: [number, number, number]; x: number; y: number; z: number; h: number; by: number | null }
function rideIn(o: RideIn) {
  const id = local(o.id); if (id === 'me') return; let r = rides.get(id); if (r && r.by === 'me' && me.ride === r) { if (o.by !== null && o.by !== myId) { switchTo('foot'); net.taken(); } else return; }
  if (!r) { r = newRide({ id, kind: o.kind, tint: o.tint, x: o.x, y: o.y, z: o.z, h: o.h }); rides.set(id, r); if (id[0] === 'p') unpark(+id.slice(1)); } known.add(id);
  if (r.kind !== o.kind || r.tint.join() !== o.tint.join()) { r.kind = o.kind; r.tint = o.tint; } r.by = o.by === null ? null : 'n' + o.by; if (o.by === null || !peers.has(o.by)) { r.x = o.x; r.y = o.y; r.z = o.z; r.h = o.h; r.steer = 0; } settle(r); rest(r, !r.by);
}
function forget(id: string) { const r = rides.get(id); known.delete(id); if (r && r.by !== 'me') drop(id); }

// ── people
function come(p: { id: number; name: string; land?: string; look: unknown; s: number[] }) {
  if (peers.has(p.id)) return; const tag = document.createElement('div'), b = document.createElement('b'), says = document.createElement('p'); tag.className = 'tag'; b.append(flagOf(p.land), p.name); tag.append(says, b); tag.hidden = true; tags().append(tag); const look = asLook(p.look);
  peers.set(p.id, { id: p.id, name: p.name, land: p.land ?? '', look, garb: garbOf(look), buf: [[0, ...p.s]], mode: p.s[0], x: p.s[1], y: p.s[2], z: p.s[3], h: p.s[4], v: 0, steer: 0, step: 0, gear: 0, roll: 0, lean: 0, d: 1e9, act: null, tag, says, until: 0, seen: false, look0: 0, muted: false, hi: 0, sent: 0 });
}
function leave(id: number) { const p = peers.get(id); if (!p) return; if (p.act) p.act.set.g.visible = false; p.tag.remove(); peers.delete(id); for (const r of rides.values()) if (r.by === 'n' + id) { r.by = null; settle(r); rest(r); } }
function heardState(n: number, a: number[][]) {
  const late = Date.now() - n; if (!skewed) { skew = late; skewed = true; } else skew = late < skew ? late : skew + (late - skew) * .01;
  for (const s of a) { const p = peers.get(s[0]); if (!p) continue; const b = p.buf, l = b[b.length - 1], q = [n, ...s.slice(1)]; if (l && n - l[0] > 420) b.push([n - 130, ...l.slice(1)]); b.push(q); if (b.length > 40) b.splice(0, b.length - 40); }
}
function clear() { for (const id of [...peers.keys()]) leave(id); for (const id of [...known]) forget(id); toWire.clear(); toLocal.clear(); net.changed(); }

// ── the wire
function message(e: MessageEvent) {
  let m: any; try { m = JSON.parse(e.data); } catch { return; }
  if (m.t === 's') heardState(m.n, m.a); else if (m.t === 'ask') void answer(m);
  else if (m.t === 'in') {
    myId = m.id; net.name = m.name; net.land = m.land ?? ''; net.on = true; skewed = false; sent = ''; lastRide = null; lastAct = null; for (const id of [...peers.keys()]) leave(id); const here = new Set((m.rides as RideIn[]).map(r => local(r.id))); for (const id of [...known]) if (!here.has(id)) forget(id); for (const [l, w] of [...toWire]) if (!here.has(l)) { toWire.delete(l); toLocal.delete(w); }
    for (const p of m.people) come(p); for (const r of m.rides) rideIn(r); shareAir(m.wx as Wx | null, m.now); if (tries) net.tell('eBack'); tries = 0; net.changed();
  }
  else if (m.t === 'new') { come(m.p); net.tell('came', m.p.name); net.changed(); } else if (m.t === 'bye') { const p = peers.get(m.id); if (p) { net.tell('left', p.name); leave(m.id); net.changed(); } }
  else if (m.t === 'say') { const p = peers.get(m.id); if (!p || p.muted) return; p.says.textContent = m.m; p.until = performance.now() + 4500 + m.m.length * 70; net.heard(p.name, m.m); }
  else if (m.t === 'said') { net.heard('', m.m); if (!m.heard) net.tell('nobody'); } else if (m.t === 'slow') { for (const p of peers.values()) if (p.sent < 0) p.sent = 0; net.tell('tooFast'); }
  else if (m.t === 'wave') { const p = peers.get(m.id); if (!p || p.muted) return; p.hi = Date.now(); p.says.textContent = HI; p.until = performance.now() + 5000; net.waved(p); } else if (m.t === 'waved') { const p = peers.get(m.to); if (p) { p.sent = Date.now(); net.changed(); } }
  else if (m.t === 'ride') rideIn(m.r); else if (m.t === 'unride') forget(local(m.id)); else if (m.t === 'taken') { const id = local(m.r.id); if (me.ride?.id === id) { switchTo('foot'); net.taken(); lastRide = null; } rideIn(m.r); }
  else if (m.t === 'look') { const p = peers.get(m.id); if (p) { p.look = asLook(m.look); p.garb = garbOf(p.look); } } else if (m.t === 'wx') shareAir(m.wx, m.now);
  else if (m.t === 'act') { const p = peers.get(m.id), r = rides.get(local(m.r)); if (p && r && !p.act) { const [a, b] = standAt(r.kind, m.side), c = Math.cos(r.h), s = Math.sin(r.h), dx = p.x - r.x, dz = p.z - r.z, near = Math.hypot(dx, dz) < 8; const q = beginAct(r, m.side, m.out, m.out ? [a - .1, b + m.side * .25, 0] : near ? [dx * c + dz * s, -dx * s + dz * c, wrap(p.h - r.h)] : [a, b, 0]); if (!q.set.g.visible) p.act = { ...q, at: performance.now() + LATE - 60 }; } }
}
/** Proves to the server that this is a browser with a person: a small sum, and Cloudflare's check when the server asks for it. */
async function answer(m: { c: string; bits: number; key: string }) {
  const w = ws; net.tell('joining'); const n = await solve(m.c, m.bits); let key = ''; if (m.key) try { net.tell('checking'); key = await turnstile(m.key); } catch { /* the server decides */ } if (w !== ws || !w) return; send({ t: 'hi', n, key, name: net.name, look: given, s: state() });
}
let widget: string | null = null; function turnstile(sitekey: string): Promise<string> {
  const box = document.querySelector<HTMLElement>('#robot')!, w = window as unknown as { turnstile?: { render(e: HTMLElement, o: object): string; remove(id: string): void } }; box.hidden = false; const done = () => { box.hidden = true; if (widget) { try { w.turnstile!.remove(widget); } catch { /* gone */ } widget = null; } };
  return new Promise<string>((ok, no) => { const go = () => { widget = w.turnstile!.render(box, { sitekey, callback: ok, 'error-callback': () => no(new Error('turnstile')) }); }; setTimeout(() => no(new Error('late')), 40e3); if (w.turnstile) { go(); return; } const s = document.createElement('script'); s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'; s.onload = go; s.onerror = () => no(new Error('turnstile')); document.head.append(s); }).finally(done);
}
const WHY: Record<number, Key> = { 4001: 'eFull', 4002: 'eIdle', 4003: 'eBot', 4007: 'eKick', 4008: 'eKick', 4009: 'eKick' };
function open() {
  const u = new URL('ws', location.href); u.protocol = u.protocol === 'https:' ? 'wss:' : 'ws:'; u.search = u.hash = ''; let w: WebSocket; try { w = new WebSocket(u); } catch { alone('nOff'); return; } ws = w; setTimeout(() => { if (w.readyState === 0) w.close(); }, 9e3); w.onmessage = e => { if (w === ws) message(e); };
  w.onclose = e => { if (w !== ws) return; ws = null; const was = net.on; net.on = false; if (!want) return; if (WHY[e.code]) { alone(WHY[e.code]); return; } if (was) net.tell('eLost'); if (++tries > 8 || !was && tries === 1) { alone('nOff'); return; } net.changed(); retry = window.setTimeout(open, Math.min(15e3, 700 * 2 ** tries) * (.7 + Math.random() * .6)); };
}
/** Goes on without company; the weather and the hour are the player's own again. */
function alone(why?: Key) { want = false; net.on = false; tries = 0; clear(); shareAir(null); if (why) net.tell(why); }
/** A new coat or car, told to those who are already here. */
export function relook(look: Look) { given = look; if (net.on) send({ t: 'look', look }); }
export function join(name: string, look: Look) { given = look; net.name = name; want = true; tries = 0; clearTimeout(retry); open(); }
export function quit() { const w = ws; ws = null; w?.close(1000); if (want) alone(); }
export const say = (text: string) => { const s = text.trim(); if (s) send({ t: 'say', m: s.slice(0, 120) }); };

/** The greeting that reaches a person anywhere in town; the server passes on only the fact, never a text. */
export const HI = 'Hi 👋';
/** `sent` is below zero while the server has not answered, then the time it was passed on. */
export function wave(p: Peer) { if (!net.on || p.sent < 0 || Date.now() - p.sent < 5000) return; p.sent = -1; send({ t: 'wave', to: p.id }); setTimeout(() => { if (p.sent < 0) p.sent = 0; }, 5000); }

// ── what the others need to know of me
const MODES: Mode[] = ['foot', 'bike', 'car'], r2 = (v: number) => Math.round(v * 100) / 100, r3 = (v: number) => Math.round(v * 1000) / 1000;
function state() { const sp = Math.hypot(me.v, me.side), turned = me.mode === 'foot' && sp > .5 && me.v > -.2; return [MODES.indexOf(me.mode), r2(me.x), r2(me.y), r2(me.z), r3(wrap(turned ? me.h + Math.atan2(me.side, me.v) : me.h)), r2(me.mode === 'foot' ? sp * (me.v < -.2 ? -1 : 1) : me.v), me.mode === 'foot' ? 0 : r2(me.steer)]; }
const rideOut = (r: Ride, by: boolean) => send({ t: 'ride', id: wire(r.id), kind: r.kind, tint: r.tint.map(r2), x: r2(r.x), y: r2(r.y), z: r2(r.z), h: r3(wrap(r.h)), by });
/** Eight times a second while somebody can see it; with nobody within sight one step a second is enough, and the server can hold more people. */
setInterval(() => {
  if (!net.on) return; const now = performance.now(); if (now < rare && me.ride === lastRide && act === lastAct) return; let near = 1e9; for (const p of peers.values()) near = Math.min(near, Math.hypot(p.x - me.x, p.z - me.z)); rare = near > 450 ? now + 1300 : 0; const s = JSON.stringify(state()); if (s !== sent || now - beat > 15e3) { ws?.readyState === 1 && ws.send(s); sent = s; beat = now; }
  const r = me.ride; if (r !== lastRide) { const l = lastRide; lastRide = r; if (l && l.by === null && l.id !== r?.id && rides.get(l.id) === l) rideOut(l, false); if (r) rideOut(r, true); } if (act !== lastAct) { lastAct = act; if (act) send({ t: 'act', r: wire(act.ride.id), side: act.side, out: act.out }); }
}, 125);

// ── drawing them, a quarter of a second behind, so that their steps are smooth
const mt4 = new THREE.Matrix4().makeTranslation(.12, 0, 0), m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e4 = new THREE.Euler(), v4 = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), busy = new Set<string>();
export const sitter = (r: Ride): Garb | null => { const p = r.by?.[0] === 'n' ? peers.get(+r.by.slice(1)) : null; return p && p.mode === 2 ? p.garb : null; };
export function drawPeers(dt: number): Set<string> {
  busy.clear(); if (!peers.size) return busy; const now = Date.now() - skew - LATE, eye = ctx.camera.position, clock = performance.now();
  for (const p of peers.values()) {
    const b = p.buf; while (b.length > 1 && b[1][0] <= now) b.shift(); const a = b[0], c = b[1], k = c ? Math.max(0, Math.min(1, (now - a[0]) / Math.max(1, c[0] - a[0]))) : 0, far = c ? Math.hypot(c[2] - a[2], c[4] - a[4]) > 25 : false, at = (i: number) => c && !far ? a[i] + (c[i] - a[i]) * k : a[i];
    p.mode = a[1]; p.x = at(2); p.y = at(3); p.z = at(4); p.h = c && !far ? a[5] + wrap(c[5] - a[5]) * k : a[5]; p.v = at(6); p.steer = at(7); p.d = Math.hypot(p.x - eye.x, p.z - eye.z); p.roll += p.v * dt;
    let r: Ride | null = null; for (const o of rides.values()) if (o.by === 'n' + p.id) { r = o; break; } if (r && p.mode === 2) { r.x = p.x; r.y = p.y; r.z = p.z; r.h = p.h; r.steer = p.steer; r.roll = p.roll; if (p.d < 420) settle(r, dt); }
    if (p.act && clock >= p.act.at) { busy.add(p.act.ride.id); if (p.d < 200) playAct(p.act, dt, p.garb, walkPose); else p.act.t += dt; if (p.act.t >= ACT) { p.act.set.g.visible = false; p.act = null; } } else if (p.mode !== 2 && p.d < FAR) body(p, dt);
    if (p.d < 40) { if (p.mode === 2 && r) { const s = spanOf(r.kind), C = Math.cos(r.h), S = Math.sin(r.h); for (const f of [s.x0 + 1, (s.x0 + s.x1) / 2, s.x1 - 1]) crowd.push([r.x + C * f, r.z + S * f, s.w / 2]); } else if (p.mode !== 2) crowd.push([p.x, p.z, p.mode ? .5 : .3]); }
    tag(p, clock, r);
  } return busy;
}
function body(p: Peer, dt: number) {
  if (p.mode === 0) { const v = Math.abs(p.v); p.step += v * dt / (v > 3.2 ? 1.15 : .74); m4.makeRotationY(-p.h).setPosition(p.x, p.y, p.z); drawPerson(p.y > groundAt(p.x, p.z, p.y + .6) + .22 ? { y: .95, tl: .5, sl: .8, tr: -.1, sr: .4, ul: .5, ur: .5 } as ReturnType<typeof walkPose> : walkPose(p.step, v), m4, p.garb); return; }
  if (p.v > .3) p.gear += dt * Math.min(8.2, Math.max(2.4, p.v * 1.15)); const st = p.look.bike as BikeStyle, G = geoOf(st), moto = st === 'moto', w = p.v / G.wb * Math.tan(p.steer); p.lean = damp(p.lean, Math.atan(p.v * w / 9.81), 7, dt); const g = groundAt(p.x + Math.cos(p.h) * G.wb, p.z + Math.sin(p.h) * G.wb, p.y + .6) - p.y;
  m4.compose(v4.set(p.x, p.y, p.z), q4.setFromEuler(e4.set(p.lean, -p.h, Math.atan2(Math.max(-.5, Math.min(.5, g)), G.wb), 'YZX')), one); drawBike(m4, st, bikeTint(p.look), p.roll, p.steer * 1.25); if (moto) { drawPerson(motoPose(p.v), m4.multiply(mt4), p.garb); return; } const P = riderPose(p.gear, p.v); if (st !== 'town' && st !== 'basket') { P.lean = st === 'road' ? .62 : .46; P.ul = P.ur = st === 'road' ? 1.2 : 1.12; P.fl = P.fr = .12; P.out = st === 'mtb' ? .2 : .06; } drawPerson(P, m4, p.garb);
}
/** The name over a head, while the person can be seen and is not far. */
function tag(p: Peer, clock: number, r: Ride | null) {
  if (p.until && clock > p.until) { p.until = 0; p.says.textContent = ''; } const c = ctx.camera, top = p.mode === 2 ? (r ? spanOf(r.kind).h + .35 : 1.9) : p.mode === 1 ? 2.05 : 1.98; v4.set(p.x, p.y + top, p.z).project(c); const near = p.d < (p.until ? 75 : 55) && v4.z < 1 && Math.abs(v4.x) < 1.1 && Math.abs(v4.y) < 1.2;
  if (near && clock > p.look0) { p.look0 = clock + 250; p.seen = clearTo(p.x, p.y + top, p.z); } const on = near && p.seen; if (p.tag.hidden === on) p.tag.hidden = !on; if (on) p.tag.style.transform = `translate(${((v4.x + 1) / 2 * innerWidth).toFixed(1)}px,${((1 - v4.y) / 2 * innerHeight).toFixed(1)}px) translate(-50%,-100%)`;
}
export function clearTo(x: number, y: number, z: number) { const e = ctx.camera.position, n = Math.ceil(Math.hypot(x - e.x, z - e.z) / 1.5); for (let i = 1; i < n; i++) { const k = i / n, X = e.x + (x - e.x) * k, Z = e.z + (z - e.z) * k, b = insideOf(X, Z); if (b >= 0 && W.blds[b].y + W.blds[b].h > e.y + (y - e.y) * k) return false; } return true; }
/** Who can hear: the nearest person within `r` metres. */
export function nearest(r: number): Peer | null { let b: Peer | null = null, d = r; for (const p of peers.values()) { const q = Math.hypot(p.x - me.x, p.z - me.z); if (q < d && !p.muted) { d = q; b = p; } } return b; }
void hex;
