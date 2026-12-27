import * as THREE from 'three';
import { ctx, damp, hex, wrap } from './core';
import { W, groundAt, insideOf } from './world';
import { BikeStyle, barTurn, geoOf } from './models';
import { LIFT, barNear, feetAt, hangPose } from './pullups';
import { Mode, act, crowd, me, motoPose, riderPose, switchTo, walkPose } from './player';
import { ACT, Act, Ride, beginAct, drop, flow, newRide, playAct, rest, rides, settle, standAt, unpark } from './rides';
import { Garb, bikeTint, drawBike, drawPerson, garbOf } from './folk';
import { spanOf } from './cars';
import { Look, asLook } from './look';
import { solve } from './pow';
import { Packer } from './pack';
import { shareAir } from './panel';
import { goesBy } from './audio';
import { Key } from './i18n';
import { flagOf } from './flags';
import type { Wx } from './wx';

/** A race somebody has called: open to join until it is `on`. `who` holds the racers in the order of the grid, each with the time at the finish, 0 on the way, below zero for one who did not come. */
export interface RaceCard { id: number; host: number; track: string; car: string; walls: boolean; flow: number; on: boolean; at: number; who: [id: number, ms: number, name: string][] }
export const races = new Map<number, RaceCard>();

/** Other people in the shared town. Without an answer from the server all of this stays quiet and the town works alone. */
export interface Peer { id: number; name: string; land: string; look: Look; garb: Garb; buf: number[][]; mode: number; x: number; y: number; z: number; h: number; v: number; steer: number; step: number; gear: number; roll: number; lean: number; d: number; act: (Act & { at: number }) | null; tag: HTMLElement; says: HTMLElement; until: number; seen: boolean; look0: number; late: number; past: number[] | null; guess: number[] | null; ox: number; oz: number; rank: number; ride: Ride | null; muted: boolean; hi: number; sent: number }
export const peers = new Map<number, Peer>();
export const net = { on: false, id: 0, name: '', land: '', tell: (_k: Key, ..._a: (string | number)[]) => {}, heard: (_who: string, _text: string) => {}, waved: (_p: Peer) => {}, changed: () => {}, taken: () => {}, raced: (_now: RaceCard | null, _was: RaceCard | null) => {}, /** the server has let me in, for the first time or anew */ entered: () => {}, /** in the same race: seen, but not bumped into */ ghost: (_p: Peer) => false };
/** What the server's clock shows now, as near as the wire lets one know. */
export const serverNow = () => Date.now() - skew, race = (m: { do: 'open' | 'set' | 'join' | 'go' | 'done' | 'alone' | 'leave'; id?: number; track?: string; car?: string; walls?: boolean; flow?: number; ms?: number }) => send({ t: 'race', ...m });
function raceIn(now: RaceCard | null, id: number) { const was = races.get(id) ?? null; now ? races.set(id, now) : races.delete(id); net.raced(now, was); }
/** How many are in town now, or null when no server answers. */
export async function askOnline(): Promise<number | null> { try { const r = await fetch('api/online', { signal: AbortSignal.timeout(5000), cache: 'no-store' }); if (!r.ok) return null; const j = await r.json(); return typeof j.online === 'number' ? j.online : null; } catch { return null; } }

/** How far behind the others are drawn, for their next point to have come: those close by send oftener. */
const LATE = 520, LATER = 760, FAR = 330, packer = new Packer(), BODIES = 70, NAMES = 24; let ws: WebSocket | null = null, myId = 0, tries = 0, want = false, given: Look, skew = 0, skewed = false, lastRide: Ride | null = null, lastAct: Act | null = null, retry = 0;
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
  peers.set(p.id, { id: p.id, name: p.name, land: p.land ?? '', look, garb: garbOf(look), buf: [[0, ...p.s]], mode: p.s[0], x: p.s[1], y: p.s[2], z: p.s[3], h: p.s[4], v: 0, steer: 0, step: 0, gear: 0, roll: 0, lean: 0, d: 1e9, act: null, tag, says, until: 0, seen: false, look0: 0, late: LATER, past: null, guess: null, ox: 0, oz: 0, rank: 0, ride: null, muted: false, hi: 0, sent: 0 });
}
function leave(id: number) { const p = peers.get(id); if (!p) return; if (p.act) p.act.set.g.visible = false; p.tag.remove(); peers.delete(id); for (const r of rides.values()) if (r.by === 'n' + id) { r.by = null; settle(r); rest(r); } }
/** Everybody and every car there is to see, in the town or in a race apart from it; whoever is not in the list has gone. */
function inSight(people: Parameters<typeof come>[0][], list: RideIn[]) {
  const who = new Set(people.map(p => p.id)); for (const id of [...peers.keys()]) if (!who.has(id)) leave(id); const here = new Set(list.map(r => local(r.id))); for (const id of [...known]) if (!here.has(id)) forget(id); for (const [l, w] of [...toWire]) if (!here.has(l)) { toWire.delete(l); toLocal.delete(w); }
  for (const p of people) come(p); for (const r of list) rideIn(r);
}
const heardAt = (n: number) => { const late = Date.now() - n; if (!skewed) { skew = late; skewed = true; } else skew = late < skew ? late : skew + (late - skew) * .01; };
/** The points of the ways of those within sight: how long ago, then the state, one after another. */
function heardPoints(n: number, a: number[][]) { heardAt(n); for (const s of a) { const p = peers.get(s[0]); if (!p) continue; const b = p.buf; for (let i = 1; i + 7 < s.length; i += 8) { const at = n - s[i]; if (!b.length || at > b[b.length - 1][0]) b.push([at, ...s.slice(i + 1, i + 8)]); } if (b.length > 60) b.splice(0, b.length - 60); } }
/** Where everybody who moved is now, every other second; for those out of sight there is nothing finer. */
function heardState(n: number, a: number[][]) { heardAt(n); for (const s of a) { const p = peers.get(s[0]); if (!p) continue; const b = p.buf, at = n - (s[8] ?? 0); if (!b.length || at > b[b.length - 1][0]) b.push([at, ...s.slice(1, 8)]); if (b.length > 60) b.splice(0, b.length - 60); } }
function clear() { for (const id of [...peers.keys()]) leave(id); for (const id of [...known]) forget(id); toWire.clear(); toLocal.clear(); for (const id of [...races.keys()]) raceIn(null, id); net.changed(); }

// ── the wire
function message(e: MessageEvent) {
  let m: any; try { m = JSON.parse(e.data); } catch { return; }
  if (m.t === 'k') heardPoints(m.n, m.a); else if (m.t === 's') heardState(m.n, m.a); else if (m.t === 'ask') void answer(m);
  else if (m.t === 'in') {
    myId = net.id = m.id; net.name = m.name; net.land = m.land ?? ''; net.on = true; skewed = false; packer.reset(); lastRide = null; lastAct = null; for (const id of [...peers.keys()]) leave(id); inSight(m.people, m.rides);
    for (const id of [...races.keys()]) raceIn(null, id); for (const r of m.races ?? []) raceIn(r, r.id); shareAir(m.wx as Wx | null, m.now); if (tries) net.tell('eBack'); tries = 0; net.entered(); net.changed();
  }
  else if (m.t === 'part') { inSight(m.people, m.rides); net.changed(); } else if (m.t === 'away') { leave(m.id); net.changed(); }
  else if (m.t === 'new') { come(m.p); if (peers.size < 25 && !m.quiet) net.tell('came', m.p.name); net.changed(); } else if (m.t === 'bye') { const p = peers.get(m.id); if (p) { if (peers.size < 25) net.tell('left', p.name); leave(m.id); net.changed(); } }
  else if (m.t === 'say') { const p = peers.get(m.id); if (!p || p.muted) return; p.says.textContent = m.m; p.until = performance.now() + 4500 + m.m.length * 70; net.heard(p.name, m.m); }
  else if (m.t === 'said') { net.heard('', m.m); if (!m.heard) net.tell('nobody'); } else if (m.t === 'slow') { for (const p of peers.values()) if (p.sent < 0) p.sent = 0; net.tell('tooFast'); }
  else if (m.t === 'wave') { const p = peers.get(m.id); if (!p || p.muted) return; p.hi = Date.now(); p.says.textContent = HI; p.until = performance.now() + 5000; net.waved(p); } else if (m.t === 'waved') { const p = peers.get(m.to); if (p) { p.sent = Date.now(); net.changed(); } }
  else if (m.t === 'race') raceIn(m.r, m.r.id); else if (m.t === 'unrace') raceIn(null, m.id);
  else if (m.t === 'ride') rideIn(m.r); else if (m.t === 'unride') forget(local(m.id)); else if (m.t === 'taken') { const id = local(m.r.id); if (me.ride?.id === id) { switchTo('foot'); net.taken(); lastRide = null; } rideIn(m.r); }
  else if (m.t === 'look') { const p = peers.get(m.id); if (p) { p.look = asLook(m.look); p.garb = garbOf(p.look); } } else if (m.t === 'wx') shareAir(m.wx, m.now);
  else if (m.t === 'act') { const p = peers.get(m.id), r = rides.get(local(m.r)); if (p && r && !p.act) { const [a, b] = standAt(r.kind, m.side), c = Math.cos(r.h), s = Math.sin(r.h), dx = p.x - r.x, dz = p.z - r.z, near = Math.hypot(dx, dz) < 8; const q = beginAct(r, m.side, m.out, m.out ? [a - .1, b + m.side * .25, 0] : near ? [dx * c + dz * s, -dx * s + dz * c, wrap(p.h - r.h)] : [a, b, 0]); if (!q.set.g.visible) p.act = { ...q, at: performance.now() + p.late - 60 }; } }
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
function state() { const sp = Math.hypot(me.v, me.side), turned = me.mode === 'foot' && sp > .5 && me.v > -.2; return [MODES.indexOf(me.mode), r2(me.x), r2(me.y), r2(me.z), r3(wrap(turned ? me.h + Math.atan2(me.side, me.v) : me.h)), r2(me.mode === 'foot' ? sp * (me.v < -.2 ? -1 : 1) : me.v), me.mode === 'foot' ? me.hang ? 1 : 0 : r2(me.steer)]; } // on foot the steering says that somebody hangs from a bar
const rideOut = (r: Ride, by: boolean) => send({ t: 'ride', id: wire(r.id), kind: r.kind, tint: r.tint.map(r2), x: r2(r.x), y: r2(r.y), z: r2(r.z), h: r3(wrap(r.h)), by });
/** Looks eight times a second and sends what is worth it, see pack.ts; at once when a car is entered or left, for the server checks who stands beside it. */
setInterval(() => {
  if (!net.on) return; let near = 1e9; for (const p of peers.values()) near = Math.min(near, Math.hypot(p.x - me.x, p.z - me.z)); const s = packer.add(state(), performance.now(), near, me.ride !== lastRide || act !== lastAct); if (s && ws?.readyState === 1) ws.send(s);
  const r = me.ride; if (r !== lastRide) { const l = lastRide; lastRide = r; if (l && l.by === null && l.id !== r?.id && rides.get(l.id) === l) rideOut(l, false); if (r) rideOut(r, true); } if (act !== lastAct) { lastAct = act; if (act) send({ t: 'act', r: wire(act.ride.id), side: act.side, out: act.out }); }
}, 125);

// ── drawing them, a quarter of a second behind, so that their steps are smooth
const mt4 = new THREE.Matrix4().makeTranslation(.12, 0, 0), m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e4 = new THREE.Euler(), v4 = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), busy = new Set<string>(); let ranked = 0;
export const sitter = (r: Ride): Garb | null => { const p = r.by?.[0] === 'n' ? peers.get(+r.by.slice(1)) : null; return p && p.mode === 2 ? p.garb : null; };
/** Where somebody will be if they go on as before; for a little over a second, until the next point comes. */
function goingOn(o: number[] | null, a: number[]) { if (!o || o[1] !== a[1] || Math.hypot(a[2] - o[2], a[4] - o[4]) > 60) return undefined; const T = a[0] - o[0], k = 1200 / T; return T < 60 ? undefined : [a[0] + 1200, a[1], a[2] + (a[2] - o[2]) * k, a[3] + (a[3] - o[3]) * k, a[4] + (a[4] - o[4]) * k, a[5], a[6], a[7]]; }
export function drawPeers(dt: number): Set<string> {
  busy.clear(); flow.company = 0; if (!peers.size) return busy; const live = Date.now() - skew, eye = ctx.camera.position, clock = performance.now(), look = me.h + me.yaw, lx = Math.cos(look), lz = Math.sin(look);
  // the nearest come first: in a crowd only they get a body and a name
  if (clock > ranked) { ranked = clock + 400; [...peers.values()].sort((a, b) => a.d - b.d).forEach((p, i) => { p.rank = i; }); } for (const p of peers.values()) p.ride = null; for (const o of rides.values()) if (o.by?.[0] === 'n') { const p = peers.get(+o.by.slice(1)); if (p) p.ride = o; }
  for (const p of peers.values()) {
    const want = p.d < 70 ? LATE : LATER; p.late += Math.max(-dt * 150, Math.min(dt * 150, want - p.late)); const now = live - p.late, b = p.buf; while (b.length > 1 && b[1][0] <= now) p.past = b.shift()!; const a = b[0], c = b[1] ?? goingOn(p.past, a), k = c ? Math.max(0, Math.min(1, (now - a[0]) / Math.max(1, c[0] - a[0]))) : 0, far = c ? Math.hypot(c[2] - a[2], c[4] - a[4]) > 25 : false, at = (i: number) => c && !far ? a[i] + (c[i] - a[i]) * k : a[i];
    p.mode = a[1]; let X = at(2), Z = at(4); const soft = Math.exp(-7 * dt); p.ox *= soft; p.oz *= soft;
    // the line was lengthened by guess and the truth came out a little aside: slide there, do not jump
    if (p.guess && (b[1] || p.guess !== a)) { p.ox = p.x - X; p.oz = p.z - Z; if (Math.hypot(p.ox, p.oz) > 5) p.ox = p.oz = 0; } p.guess = !b[1] && c ? a : null; X += p.ox; Z += p.oz; p.x = X; p.y = at(3); p.z = Z; p.h = c && !far ? a[5] + wrap(c[5] - a[5]) * k : a[5]; p.v = at(6); p.steer = at(7); p.d = Math.hypot(p.x - eye.x, p.z - eye.z); p.roll += p.v * dt;
    if (p.d < 165) flow.company++; const r = p.ride, ahead = p.d < 45 || (p.x - eye.x) * lx + (p.z - eye.z) * lz > 0; if (r && p.mode === 2) { r.x = p.x; r.y = p.y; r.z = p.z; r.h = p.h; r.steer = p.steer; r.roll = p.roll; if (p.d < 420 && ahead) settle(r, dt); }
    if (p.act && clock >= p.act.at) { busy.add(p.act.ride.id); if (p.d < 200) playAct(p.act, dt, p.garb, walkPose); else p.act.t += dt; if (p.act.t >= ACT) { p.act.set.g.visible = false; p.act = null; } } else if (p.mode !== 2 && p.d < FAR && p.rank < BODIES && ahead) body(p, dt);
    if (p.d < 62 && (p.mode === 2 || p.mode === 1 && p.look.bike === 'moto')) goesBy(p.d, -(p.x - eye.x) * Math.sin(me.h + me.yaw) + (p.z - eye.z) * Math.cos(me.h + me.yaw), p.v);
    if (p.d < 40 && !net.ghost(p)) { if (p.mode === 2 && r) { const s = spanOf(r.kind), C = Math.cos(r.h), S = Math.sin(r.h); for (const f of [s.x0 + 1, (s.x0 + s.x1) / 2, s.x1 - 1]) crowd.push([r.x + C * f, r.z + S * f, s.w / 2]); } else if (p.mode !== 2) crowd.push([p.x, p.z, p.mode ? .5 : .3]); }
    tag(p, clock, r);
  } return busy;
}
function body(p: Peer, dt: number) {
  if (p.mode === 0) { const v = Math.abs(p.v); p.step += v * dt / (v > 3.2 ? 1.15 : .74); m4.makeRotationY(-p.h).setPosition(p.x, p.y, p.z); const bar = p.steer > .5 ? barNear(p.x, p.z) : null; if (bar) { drawPerson(hangPose(Math.max(0, Math.min(1, (p.y - feetAt(bar, 0)) / LIFT)), .5), m4, p.garb); return; } drawPerson(p.y > groundAt(p.x, p.z, p.y + .6) + .22 ? { y: .95, tl: .5, sl: .8, tr: -.1, sr: .4, ul: .5, ur: .5 } as ReturnType<typeof walkPose> : walkPose(p.step, v), m4, p.garb); return; }
  if (p.v > .3) p.gear += dt * Math.min(8.2, Math.max(2.4, p.v * 1.15)); const st = p.look.bike as BikeStyle, G = geoOf(st), moto = st === 'moto', w = p.v / G.wb * Math.tan(p.steer); p.lean = damp(p.lean, Math.atan(p.v * w / 9.81), 7, dt); const g = groundAt(p.x + Math.cos(p.h) * G.wb, p.z + Math.sin(p.h) * G.wb, p.y + .6) - p.y;
  m4.compose(v4.set(p.x, p.y, p.z), q4.setFromEuler(e4.set(p.lean, -p.h, Math.atan2(Math.max(-.5, Math.min(.5, g)), G.wb), 'YZX')), one); drawBike(m4, st, bikeTint(p.look), p.roll, barTurn(st, p.v, p.steer)); if (moto) { drawPerson(motoPose(p.v), m4.multiply(mt4), p.garb); return; } const P = riderPose(p.gear, p.v); if (st !== 'town' && st !== 'basket') { P.lean = st === 'road' ? .62 : .46; P.ul = P.ur = st === 'road' ? 1.2 : 1.12; P.fl = P.fr = .12; P.out = st === 'mtb' ? .2 : .06; } drawPerson(P, m4, p.garb);
}
/** The name over a head, while the person can be seen and is not far. */
function tag(p: Peer, clock: number, r: Ride | null) {
  if (p.until && clock > p.until) { p.until = 0; p.says.textContent = ''; } const c = ctx.camera, top = p.mode === 2 ? (r ? spanOf(r.kind).h + .35 : 1.9) : p.mode === 1 ? 2.05 : 1.98; v4.set(p.x, p.y + top, p.z).project(c); const near = p.rank < NAMES && p.d < (net.ghost(p) ? 220 : p.until ? 75 : 55) && v4.z < 1 && Math.abs(v4.x) < 1.1 && Math.abs(v4.y) < 1.2;
  if (near && clock > p.look0) { p.look0 = clock + 250; p.seen = clearTo(p.x, p.y + top, p.z); } const on = near && p.seen; if (p.tag.hidden === on) p.tag.hidden = !on; if (on) p.tag.style.transform = `translate(${((v4.x + 1) / 2 * innerWidth).toFixed(1)}px,${((1 - v4.y) / 2 * innerHeight).toFixed(1)}px) translate(-50%,-100%)`;
}
export function clearTo(x: number, y: number, z: number) { const e = ctx.camera.position, n = Math.ceil(Math.hypot(x - e.x, z - e.z) / 1.5); for (let i = 1; i < n; i++) { const k = i / n, X = e.x + (x - e.x) * k, Z = e.z + (z - e.z) * k, b = insideOf(X, Z); if (b >= 0 && W.blds[b].y + W.blds[b].h > e.y + (y - e.y) * k) return false; } return true; }
/** Who can hear: the nearest person within `r` metres. */
export function nearest(r: number): Peer | null { let b: Peer | null = null, d = r; for (const p of peers.values()) { const q = Math.hypot(p.x - me.x, p.z - me.z); if (q < d && !p.muted) { d = q; b = p; } } return b; }
void hex;
