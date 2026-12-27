/** The shared town: who is in it, where they are, what they say. It knows nothing of the host it runs on (see node.ts and worker.ts). */
import { ALLKINDS, CARKINDS, asLook } from '../src/look.ts';
import type { Look } from '../src/look.ts';
import { METEO, chosen, readMeteo, seasonOf } from '../src/wx.ts';
import type { Wx } from '../src/wx.ts';
import { leading } from '../src/pow.ts';
import { COUNTDOWN, FLOWS, RACERS, fastest, trackOf } from '../src/tracks.ts';

export interface Wire { send(s: string): void; close(code: number, why: string): void }
export interface Options { cap?: number; sitekey?: string; secret?: string; log?: (s: string) => void }
interface RideS { id: string; kind: string; tint: number[]; x: number; y: number; z: number; h: number; by: number | null; at: number; apart: string }
/** How busy the track of a race is, as the page may ask. */
const flowOf = (v: unknown) => Number.isInteger(v) && (v as number) >= 0 && (v as number) < FLOWS ? v as number : 0;
interface RaceS { id: number; host: number; track: string; car: string; walls: boolean; flow: number; on: boolean; at: number; first: number; who: Map<number, number> }
export interface Peer { id: number; ip: string; land: string; wire: Wire; in: boolean; name: string; look: Look; s: number[]; at: number; knots: [number, number[]][]; stale: boolean; drives: RideS | null; race: RaceS | null; /** '' in the town, otherwise the race this person has gone off to: those apart from each other neither see nor hear one another */ apart: string; seen: number; moved: number; ask: string; tokens: number; tokT: number; says: number; sayT: number; jumps: number; jumpT: number; bad: number; since: number; waved: Map<number, number> }

/** Within sight movements are passed on as they come; of the rest of the town one position every two seconds is enough, for the map. */
const SIGHT = 500, TICK = 100, MAP = 2000, MINE = /^f(\d+)_[\d.]{1,12}$/;
const HEAR = 40, BITS = 17, IDLE = 15 * 60e3, HALF = 3900, num = (v: unknown, a: number, b: number): number | null => typeof v === 'number' && isFinite(v) && v >= a && v <= b ? v : null;
// control characters, marks that turn the text round, and invisible ones
const clean = (v: unknown, n: number) => typeof v === 'string' ? [...v.normalize('NFC').replace(/[\p{C}\u2028\u2029]/gu, ' ').replace(/(\p{M}{2})\p{M}+/gu, '$1').replace(/\s+/g, ' ').trim()].slice(0, n).join('').trim() : '';
const random = () => [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, '0')).join('');

export class Room {
  peers = new Map<number, Peer>(); rides = new Map<string, RideS>(); races = new Map<number, RaceS>(); private raceNo = 1; wx: Wx | null = null; private o: Options; private next = 1; private timer = false; private due = 0; private mapAt = 0; private wxAt = 0; private doors = new Map<string, number[]>();
  constructor(o: Options = {}) { this.o = o; }
  get online() { let n = 0; for (const p of this.peers.values()) if (p.in) n++; return n; }
  get cap() { return this.o.cap ?? 250; }

  /** Lets a connection as far as the door, unless the same address knocks too often. `land` is the country of the address in two letters, where the host knows it. */
  open(wire: Wire, ip: string, land = ''): Peer | null {
    const now = Date.now(), knocks = (this.doors.get(ip) ?? []).filter(t => now - t < 60e3); knocks.push(now); this.doors.set(ip, knocks); if (this.doors.size > 5000) for (const [k, v] of this.doors) if (now - v[v.length - 1] > 60e3) this.doors.delete(k);
    let same = 0, waiting = 0; for (const p of this.peers.values()) { if (p.ip === ip) same++; if (!p.in) waiting++; } if (knocks.length > 25 || same >= 6 || waiting > 200) { wire.close(4008, 'often'); return null; }
    const p: Peer = { id: this.next++, ip, land: /^[A-Z]{2}$/.test(land) && land !== 'XX' ? land : '', wire, in: false, name: '', look: asLook(null), s: [0, 0, 0, 0, 0, 0, 0], at: now, knots: [], stale: false, drives: null, race: null, apart: '', seen: now, moved: now, ask: random(), tokens: 40, tokT: now, says: 3, sayT: now, jumps: 5, jumpT: now, bad: 0, since: now, waved: new Map() }; this.peers.set(p.id, p);
    this.to(p, { t: 'ask', c: p.ask, bits: BITS, key: this.o.sitekey && this.o.secret ? this.o.sitekey : '' }); this.sweep(); return p;
  }
  close(p: Peer) { if (!this.peers.delete(p.id) || !p.in) return; if (p.drives) { p.drives.by = null; p.drives = null; } this.unrace(p); if (this.rides.delete('u' + p.id)) this.all({ t: 'unride', id: 'u' + p.id }); this.all({ t: 'bye', id: p.id }); }
  private kick(p: Peer, code: number, why: string) { this.o.log?.(`closed ${p.id}: ${why}`); try { p.wire.close(code, why); } catch { /* already gone */ } this.close(p); }
  private to(p: Peer, m: unknown) { try { p.wire.send(JSON.stringify(m)); } catch { /* the host will tell us it closed */ } }
  private all(m: unknown, but?: Peer) { const s = JSON.stringify(m); for (const p of this.peers.values()) if (p.in && p !== but) try { p.wire.send(s); } catch { /* the host will tell */ } }

  /** To everybody in one part: the town, or one race. */
  private part(apart: string, m: unknown, but?: Peer) { const s = JSON.stringify(m); for (const p of this.peers.values()) if (p.in && p.apart === apart && p !== but) try { p.wire.send(s); } catch { /* the host will tell */ } }
  /** What there is to see in the part somebody is in. */
  private sight(p: Peer) { return { people: [...this.peers.values()].filter(q => q.in && q !== p && q.apart === p.apart).map(q => this.card(q)), rides: [...this.rides.values()].filter(r => r.apart === p.apart).map(r => this.rideOut(r)) }; }
  /** Takes people out of the town into a race of their own, or back. The own car goes along; one taken in the street stays there. */
  private move(who: Peer[], apart: string) {
    who = who.filter(p => p.in && p.apart !== apart); if (!who.length) return; const gone = who.map(p => p.apart); for (const p of who) p.apart = apart;
    who.forEach((p, i) => {
      const was = gone[i], r = p.drives, own = this.rides.get('u' + p.id); if (r && r !== own) { r.by = null; p.drives = null; this.part(was, { t: 'ride', r: this.rideOut(r) }); } if (own) { own.apart = apart; this.part(was, { t: 'unride', id: own.id }); }
      this.part(was, { t: 'away', id: p.id }); const s = JSON.stringify({ t: 'new', p: this.card(p), quiet: true }), c = own && JSON.stringify({ t: 'ride', r: this.rideOut(own) }); for (const q of this.peers.values()) if (q.in && q.apart === apart && !who.includes(q)) try { q.wire.send(s); if (c) q.wire.send(c); } catch { /* the host will tell */ }
    });
    for (const p of who) this.to(p, { t: 'part', ...this.sight(p) });
  }

  /** To those within `r` metres of somebody; says how many there were. */
  private near(p: Peer, r: number, m: unknown) { const s = JSON.stringify(m); let n = 0; for (const q of this.peers.values()) if (q.in && q !== p && q.apart === p.apart && Math.hypot(q.s[1] - p.s[1], q.s[3] - p.s[3]) <= r) { n++; try { q.wire.send(s); } catch { /* the host will tell */ } } return n; }

  async message(p: Peer, raw: unknown) {
    const now = Date.now(); if (!this.peers.has(p.id)) return; if (typeof raw !== 'string' || raw.length > 2600) { this.kick(p, 4009, 'size'); return; } p.tokens = Math.min(40, p.tokens + (now - p.tokT) * .02); p.tokT = now; if (--p.tokens < 0) { if (++p.bad > 60) this.kick(p, 4008, 'often'); return; }
    let m: any; try { m = JSON.parse(raw); } catch { this.kick(p, 4007, 'nonsense'); return; } if (!m || typeof m !== 'object') { this.kick(p, 4007, 'nonsense'); return; } p.seen = now;
    if (!p.in) { if (m.t === 'hi') await this.enter(p, m); else this.kick(p, 4007, 'nonsense'); return; } if (raw.length > 1024) { this.kick(p, 4009, 'size'); return; }
    if (Array.isArray(m)) this.moved(p, Array.isArray(m[0]) ? m : [[0, ...m]], now); else if (m.t === 'say') this.said(p, m, now); else if (m.t === 'wave') this.wave(p, m.to, now); else if (m.t === 'ride') this.ride(p, m, now); else if (m.t === 'act') this.act(p, m); else if (m.t === 'race') this.race(p, m, now); else if (m.t === 'look') { p.look = asLook(m.look); this.part(p.apart, { t: 'look', id: p.id, look: p.look }, p); }
  }
  private async enter(p: Peer, m: any) {
    if (!p.ask) return; const c = p.ask; p.ask = ''; if (typeof m.n !== 'number' || !Number.isSafeInteger(m.n) || leading(c + ':' + m.n) < BITS) { this.kick(p, 4003, 'robot'); return; }
    if (this.o.sitekey && this.o.secret && !await this.human(m.key, p.ip)) { this.kick(p, 4003, 'robot'); return; } if (!this.peers.has(p.id)) return; if (this.online >= this.cap) { this.kick(p, 4001, 'full'); return; }
    let name = clean(m.name, 20) || 'Госць ' + p.id; const taken = new Set([...this.peers.values()].filter(q => q.in).map(q => q.name.toLowerCase())); if (taken.has(name.toLowerCase())) for (let i = 2; ; i++) { const n = [...name].slice(0, 17).join('') + ' ' + i; if (!taken.has(n.toLowerCase())) { name = n; break; } }
    p.name = name; p.look = asLook(m.look); this.place(p, m.s); await this.weather(); if (!this.peers.has(p.id)) return; p.in = true; p.moved = Date.now();
    this.to(p, { t: 'in', id: p.id, name, land: p.land, now: Date.now(), wx: this.wx, ...this.sight(p), races: [...this.races.values()].map(r => this.raceOut(r)) }); this.part('', { t: 'new', p: this.card(p) }, p);
  }
  private async human(key: unknown, ip: string) { if (typeof key !== 'string' || !key || key.length > 2048) return false; const f = new FormData(); f.append('secret', this.o.secret!); f.append('response', key); if (ip) f.append('remoteip', ip); try { const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: f, signal: AbortSignal.timeout(8000) }); return ((await r.json()) as { success?: boolean }).success === true; } catch { return false; } }
  private card(p: Peer) { return { id: p.id, name: p.name, land: p.land, look: p.look, s: p.s }; }
  private rideOut(r: RideS) { return { id: r.id, kind: r.kind, tint: r.tint, x: r.x, y: r.y, z: r.z, h: r.h, by: r.by }; }
  /** mode, x, y, z, heading, speed, steering */
  private state(a: unknown): number[] | null { if (!Array.isArray(a) || a.length !== 7) return null; const v = [num(a[0], 0, 2), num(a[1], -HALF, HALF), num(a[2], -200, 600), num(a[3], -HALF, HALF), num(a[4], -7, 7), num(a[5], -90, 90), num(a[6], -2, 2)]; return v.includes(null) || !Number.isInteger(v[0]) ? null : v.map(x => Math.round(x! * 1000) / 1000); }
  private place(p: Peer, a: unknown) { const s = this.state(a); if (s) { p.s = s; p.at = Date.now(); } }
  /** A few points of somebody's way, each with how many milliseconds ago it was. */
  private moved(p: Peer, a: unknown[], now: number) {
    if (a.length > 10) { this.kick(p, 4007, 'nonsense'); return; } let some = false;
    for (const k of a) {
      const ago = Array.isArray(k) ? num(k[0], 0, 6000) : null, s = ago === null ? null : this.state((k as unknown[]).slice(1)); if (!s) { if (++p.bad > 20) this.kick(p, 4007, 'nonsense'); return; } const t = Math.min(now, Math.max(p.at + 1, now - ago!)), d = Math.hypot(s[1] - p.s[1], s[3] - p.s[3]), dt = Math.max(.05, (t - p.moved) / 1000);
      // the map takes people across the town now and then; nobody does it many times a minute
      if (d > 90 * Math.min(dt, 5) + 8) { p.jumps = Math.min(5, p.jumps + (now - p.jumpT) / 6000); p.jumpT = now; if (--p.jumps < 0) { p.jumps = 0; if (++p.bad > 20) this.kick(p, 4008, 'often'); return; } }
      if (d > .02 || s[4] !== p.s[4] || s[0] !== p.s[0]) p.moved = t; p.s = s; p.at = t; if (p.knots.length < 24) p.knots.push([t, s]); else p.knots[23] = [t, s]; some = true;
    }
    if (!some) return; p.stale = true; const s = p.s, r = s[0] === 2 ? p.drives : null; if (r) { r.x = s[1]; r.y = s[2]; r.z = s[3]; r.h = s[4]; r.at = now; } this.soon(TICK);
  }
  private soon(ms: number) { const at = Date.now() + ms; if (this.timer && this.due <= at) return; this.timer = true; this.due = at; setTimeout(() => { if (this.due !== at) return; this.timer = false; this.flush(); }, ms); }
  /** Movements of a tenth of a second leave together. Everybody's are written down once, and each listener gets those within sight. */
  private flush() {
    const n = Date.now(), part: { x: number; z: number; id: number; apart: string; s: string }[] = [], here: Peer[] = []; let wait = false;
    for (const p of this.peers.values()) { if (!p.in) continue; here.push(p); if (p.knots.length) { part.push({ x: p.s[1], z: p.s[3], id: p.id, apart: p.apart, s: `[${p.id},${p.knots.map(([t, s]) => `${n - t},${s.join()}`).join()}]` }); p.knots = []; } if (p.stale) wait = true; }
    if (part.length) for (const q of here) { let s = ''; const x = q.s[1], z = q.s[3]; for (const e of part) { const dx = e.x - x, dz = e.z - z; if (dx * dx + dz * dz < SIGHT * SIGHT && e.id !== q.id && e.apart === q.apart) s += s ? ',' + e.s : e.s; } if (s) try { q.wire.send(`{"t":"k","n":${n},"a":[${s}]}`); } catch { /* the host will tell */ } }
    if (wait) if (n - this.mapAt >= MAP) { this.mapAt = n; const parts = new Map<string, number[][]>(); for (const p of here) if (p.stale) { p.stale = false; const a = parts.get(p.apart) ?? []; a.push([p.id, ...p.s, n - p.at]); parts.set(p.apart, a); } for (const [k, a] of parts) this.part(k, { t: 's', n, a }); } else this.soon(this.mapAt + MAP - n); this.sweep();
  }
  private said(p: Peer, m: any, now: number) {
    const text = clean(m.m, 120); if (!text) return; p.says = Math.min(4, p.says + (now - p.sayT) / 2200); p.sayT = now; if (p.says < 1) { this.to(p, { t: 'slow' }); return; } p.says--; const heard = this.near(p, p.apart ? 4 * HALF : HEAR, { t: 'say', id: p.id, m: text }); this.to(p, { t: 'said', m: text, heard });
  }
  /** A "Hi" to one person anywhere in town. It carries no words of its own, so nobody can be bothered from afar with anything else. */
  private wave(p: Peer, to: unknown, now: number) {
    const q = typeof to === 'number' ? this.peers.get(to) : undefined; if (!q?.in || q === p || q.apart !== p.apart) return; p.says = Math.min(4, p.says + (now - p.sayT) / 2200); p.sayT = now; if (p.says < 1 || now - (p.waved.get(q.id) ?? 0) < 4000) { this.to(p, { t: 'slow' }); return; } p.says--; if (p.waved.size > 200) p.waved.clear(); p.waved.set(q.id, now); this.to(q, { t: 'wave', id: p.id }); this.to(p, { t: 'waved', to: q.id });
  }
  private okId(p: Peer, id: unknown): id is string { return typeof id === 'string' && (id === 'u' + p.id || /^p\d{1,4}$/.test(id) || MINE.exec(id)?.[1] === String(p.id) || this.rides.has(id) && !/^u/.test(id)); }
  private ride(p: Peer, m: any, now: number) {
    const [x, y, z, h] = [num(m.x, -HALF, HALF), num(m.y, -200, 600), num(m.z, -HALF, HALF), num(m.h, -7, 7)], tint = Array.isArray(m.tint) && m.tint.length === 3 ? m.tint.map((v: unknown) => num(v, 0, 1)) : [null]; if (!this.okId(p, m.id) || !ALLKINDS.includes(m.kind) || [x, y, z, h, ...tint].includes(null)) { p.bad++; return; }
    const old = this.rides.get(m.id); if (old && old.apart !== p.apart) return; if (old && old.by !== null && old.by !== p.id) { this.to(p, { t: 'taken', r: this.rideOut(old) }); return; } if (Math.hypot(x! - p.s[1], z! - p.s[3]) > 60 && !old) { p.bad++; return; }
    const was = p.drives; if (was && (m.by || was.id === m.id)) { p.drives = null; if (was.id !== m.id) { was.by = null; this.part(was.apart, { t: 'ride', r: this.rideOut(was) }, p); } }
    const r: RideS = { id: m.id, kind: old?.id[0] === 'u' ? m.kind : old?.kind ?? m.kind, tint: tint.map((v: number | null) => Math.round(v! * 100) / 100), x: x!, y: y!, z: z!, h: h!, by: m.by ? p.id : null, at: now, apart: p.apart }; this.rides.delete(r.id); this.rides.set(r.id, r); if (m.by) p.drives = r; this.part(p.apart, { t: 'ride', r: this.rideOut(r) }, p);
    if (this.rides.size > 240) for (const q of this.rides.values()) if (q.by === null) { this.rides.delete(q.id); this.all({ t: 'unride', id: q.id }); break; }
  }
  private raceOut(r: RaceS) { return { id: r.id, host: r.host, track: r.track, car: r.car, walls: r.walls, flow: r.flow, on: r.on, at: r.at, who: [...r.who].map(([id, ms]) => [id, ms, this.peers.get(id)?.name ?? '']) }; }
  private tellRace(r: RaceS) { this.all({ t: 'race', r: this.raceOut(r) }); }
  /** Races: somebody calls one, others join, the host starts it, and each tells the own time at the finish. The town hears of every change, but not of the race itself: whoever races is apart from the town from the start until they leave the race. */
  private race(p: Peer, m: any, now: number) {
    const r = p.race, t = trackOf(m.track), okay = !!t && CARKINDS.includes(m.car);
    if (m.do === 'open') { if (!okay || this.races.size >= 60) { p.bad++; return; } this.unrace(p); const n: RaceS = { id: this.raceNo++, host: p.id, track: t!.id, car: m.car, walls: m.walls !== false, flow: flowOf(m.flow), on: false, at: 0, first: 0, who: new Map([[p.id, 0]]) }; this.races.set(n.id, n); p.race = n; this.tellRace(n); }
    else if (m.do === 'join') { const n = typeof m.id === 'number' ? this.races.get(m.id) : undefined; if (!n || n === r) return; if (n.on || n.who.size >= RACERS) { this.to(p, { t: 'race', r: this.raceOut(n) }); return; } this.unrace(p); n.who.set(p.id, 0); p.race = n; this.tellRace(n); }
    else if (m.do === 'alone') { this.unrace(p); this.move([p], 's' + p.id); }
    else if (m.do === 'leave') { this.unrace(p); this.move([p], ''); }
    else if (!r) return;
    else if (m.do === 'set') { if (r.host !== p.id || r.on || !okay) return; r.track = t!.id; r.car = m.car; r.walls = m.walls !== false; r.flow = flowOf(m.flow); this.tellRace(r); }
    else if (m.do === 'go') { if (r.host !== p.id || r.on) return; r.on = true; r.at = now + COUNTDOWN; r.first = 0; for (const id of r.who.keys()) r.who.set(id, 0); this.move([...r.who.keys()].map(id => this.peers.get(id)!), 'r' + r.id); this.tellRace(r); }
    else if (m.do === 'done') { const ms = num(m.ms, 0, 36e5); if (!r.on || r.who.get(p.id) !== 0 || ms === null) return; if (ms < fastest(trackOf(r.track)!) || Math.abs(now - r.at - ms) > 5000) { p.bad++; return; } r.who.set(p.id, Math.round(ms)); r.first ||= now; this.settled(r); this.tellRace(r); }
  }
  /** Once everybody has come in the same people can start again. */
  private settled(r: RaceS) { if (r.on && [...r.who.values()].every(v => v !== 0)) r.on = false; }
  private unrace(p: Peer) { const r = p.race; if (!r) return; p.race = null; r.who.delete(p.id); if (!r.who.size) { this.races.delete(r.id); this.all({ t: 'unrace', id: r.id }); return; } if (r.host === p.id) r.host = r.who.keys().next().value!; this.settled(r); this.tellRace(r); }
  private act(p: Peer, m: any) { if (typeof m.r !== 'string' || !this.rides.has(m.r) || (m.side !== 1 && m.side !== -1)) return; this.near(p, SIGHT, { t: 'act', id: p.id, r: m.r, side: m.side, out: !!m.out }); }
  /** Lets go of those who left without a word, and of cars nobody came back for. */
  private swept = 0; sweep() { const now = Date.now(); if (now - this.swept < 5000) return; this.swept = now; for (const p of [...this.peers.values()]) { if (!p.in && now - p.since > 45e3) this.kick(p, 4003, 'slow'); else if (p.in && now - p.seen > 130e3) this.kick(p, 4000, 'silent'); else if (p.in && now - p.moved > IDLE) this.kick(p, 4002, 'idle'); } for (const r of [...this.rides.values()]) if (r.by === null && (r.apart || r.id[0] !== 'u' && now - r.at > 20 * 60e3)) { this.rides.delete(r.id); this.all({ t: 'unride', id: r.id }); } for (const r of this.races.values()) if (r.on && (r.first && now - r.first > 90e3 || now - r.at > 25 * 60e3)) { for (const [id, v] of r.who) if (!v) r.who.set(id, -1); r.on = false; this.tellRace(r); } if (now - this.wxAt > 10 * 60e3) void this.weather().then(() => this.all({ t: 'wx', wx: this.wx, now: Date.now() })); }
  /** One weather for everybody, asked for at most every ten minutes and only while somebody is here. */
  async weather() { const now = Date.now(); if (this.wx && now - this.wxAt < 10 * 60e3) return; this.wxAt = now; try { const r = await fetch(METEO, { signal: AbortSignal.timeout(6000) }); if (!r.ok) throw new Error(String(r.status)); this.wx = readMeteo(await r.json(), now); } catch { this.wx ??= { ...chosen('partly', seasonOf(now)), depth: 0 }; this.wxAt = now - 9 * 60e3; } }
}
/** Only pages of the town itself may open the wire. `extra` lists other addresses, separated by commas. */
export function sameSite(origin: string | null | undefined, host: string | null | undefined, extra = '') { if (!origin || !host) return false; try { const u = new URL(origin); return u.host === host || extra.split(',').map(s => s.trim()).filter(Boolean).includes(u.origin); } catch { return false; } }
