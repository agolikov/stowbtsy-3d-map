import * as snd from './audio';
import { C } from './chart';
import { esc, lang, li, onLang, t as tr } from './i18n';
import type { Key } from './i18n';
import { CARKINDS } from './look';
import { RaceCard, net, peers, race, races, serverNow } from './net';
import { lend, look, me } from './player';
import * as R from './race';
import { flow as streets } from './rides';
import { count as mark } from './stats';
import { RACERS, TRACKS, Track, other, trackOf } from './tracks';
import { STEP, wayOf } from './course';
import * as T from './times';

/** The screens of the races: the list, the call to a friend, the panel while driving, and the table at the finish. */
const $ = <T extends Element = HTMLElement>(q: string) => document.querySelector(q) as unknown as T, put = (e: Element, t: string) => { if (e.textContent !== t) e.textContent = t; };
/** What this file asks of main.ts. */
export const host = { get: (_k: string, d: string) => d, set: (_k: string, _v: string) => {}, tell: (_h: string, _s: number) => {}, note: (_t: string) => {}, play: () => {}, show: () => {}, listed: () => false as boolean, ready: () => {}, over: () => {}, free: () => {}, music: () => {}, metres: (_m: number) => '', touch: false };
const NAME = (t: Track) => t.n[li()], carName = (k: string) => tr(('car_' + k) as Key);
/** 83450 → 1:23.45 */
export const clock = (ms: number) => { const c = Math.max(0, Math.floor(ms / 10)), m = Math.floor(c / 6000), s = Math.floor(c / 100) % 60; return `${m}:${String(s).padStart(2, '0')}${lang() === 'en' ? '.' : ','}${String(c % 100).padStart(2, '0')}`; };
const cap = (s: string) => s[0].toUpperCase() + s.slice(1), secs = (ms: number) => `${ms < 0 ? '−' : '+'}${(Math.abs(ms) / 1000).toFixed(2).replace('.', lang() === 'en' ? '.' : ',')}`;

// ── what the browser remembers: the car, the rivals and the best runs, ten for each car on each track
interface Kept { car: string; foes: number; many: number; walls: boolean; flow: number; back: string[]; runs: Record<string, T.Past[]> } let kept: Kept = { car: 'lambo', foes: 2, many: 3, walls: true, flow: 0, back: [], runs: {} };
export function keepRaces() { try { const k = JSON.parse(host.get('races', 'null')); if (!k) return; if (CARKINDS.includes(k.car)) kept.car = k.car; if ([1, 2, 3].includes(k.foes)) kept.foes = k.foes; if ([0, 1, 2, 3].includes(k.many)) kept.many = k.many; else if (k.foes === 0) kept.many = 0; if (k.walls === false) kept.walls = false; if ([1, 2].includes(k.flow)) kept.flow = k.flow; if (Array.isArray(k.back)) kept.back = TRACKS.filter(t => !t.loop && k.back.includes(t.id)).map(t => t.id); const own = (i: string) => { const [t, c, f] = i.split('.'); return trackOf(t) && CARKINDS.includes(c) && [undefined, '1', '2'].includes(f); };
  for (const [i, a] of Object.entries(k.runs ?? {})) if (own(i) && Array.isArray(a)) { kept.runs[i] = []; for (const x of a.slice(0, T.KEEP)) { const p = T.read(x); if (p) T.insert(kept.runs[i], p); } }
  // only the best time was kept at first
  for (const [i, b] of Object.entries(k.best ?? {})) { const p = own(i) && !kept.runs[i]?.length ? T.read(b) : null; if (p) kept.runs[i] = [p]; } } catch { /* begins anew */ } }
const save = () => host.set('races', JSON.stringify(kept)), keyOf = (t: Track, car: string, flow: number) => t.id + '.' + car + (flow ? '.' + flow : ''), runsOf = (t: Track, car: string, flow: number) => kept.runs[keyOf(t, car, flow)] ?? [], bestOf = (t: Track, car: string, flow: number): T.Past | null => runsOf(t, car, flow)[0] ?? null, withFlow = (f: number) => f ? tr(('withFlow' + f) as Key) : '';
/** The day of a run, or the hour when it was today. */
const when = (d: number) => { if (!d) return tr('longAgo'); const x = new Date(d), n = new Date(), o: Intl.DateTimeFormatOptions = x.toDateString() === n.toDateString() ? { hour: '2-digit', minute: '2-digit' } : x.getFullYear() === n.getFullYear() ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' }; return new Intl.DateTimeFormat(lang(), o).format(x); };

// ── which races are called, and the one I am in
let no = new Set<number>(), awaited = 0; const mine = () => [...races.values()].find(r => r.who.some(([id]) => id === net.id)) ?? null, nameOf = (id: number) => id === net.id ? net.name || tr('you') : peers.get(id)?.name ?? ([...races.values()].flatMap(r => r.who).find(([i]) => i === id)?.[2] || '…'), open = () => [...races.values()].filter(r => !r.who.some(([id]) => id === net.id) && trackOf(r.track));
const inviting = () => R.run ? null : open().filter(r => !r.on && r.who.length < RACERS && !no.has(r.id)).pop() ?? null;
net.ghost = p => R.racing(p);
// a race goes on apart from the town: after a break in the wire the server has to hear of it again
net.entered = () => { if (R.run) { if (R.run.net) { R.run.mates.forEach(m => { m.peer = null; }); } race({ do: 'alone' }); } };
net.raced = (now, was) => {
  const id = now?.id ?? was!.id, m = !!now?.who.some(([i]) => i === net.id), had = !!was?.who.some(([i]) => i === net.id), t = trackOf((now ?? was)!.track); if (!t) return;
  if (awaited === id && now) { awaited = 0; if (!m) host.tell(tr('raceLate'), 4); }
  if (now && !was && !m && !now.on) { snd.word(); host.note(tr('calls', nameOf(now.host), NAME(t))); }
  if (now && was && m && had && !now.on) for (const [i] of now.who) if (i !== net.id && !was.who.some(([w]) => w === i)) { snd.word(); host.note(tr('joined', nameOf(i))); }
  if (had && !now && !R.run) host.note(tr('raceGone'));
  if (m && now!.on && !was?.on) begin(now!);
  const r = R.run; if (r?.net && card === id) { for (const q of r.mates) { const w = now?.who.find(([i]) => i === q.id); if (!w) { if (!(q.done > 0)) q.done = -1; q.peer = null; } else if (w[1]) q.done = w[1]; } if (!r.done && now && !now.on && m) { gave = true; table(); } else if (!$('#finish').hidden) table(); }
  refresh();
};
let card = 0, at = 0, gave = false;
/** The past runs this one is measured by, its own trace, its place among them once it is over, and when somebody first came to each step of the way. */
let past: T.Past[] = [], trace = new T.Tracer(), placed: { i: number; run: T.Past } | null = null, first: number[] = [];
const share = (r: R.Run, s: number) => Math.max(0, Math.min(1, (s - r.c.start) / (r.goal - r.c.start))), mySpot = (r: R.Run) => r.missed ? R.markAt(r, r.next) : r.s;
function begin(c: RaceCard) {
  const t = trackOf(c.track)!, slot = c.who.findIndex(([i]) => i === net.id); card = c.id; at = c.at; setOff(t, c.car, c.walls, c.flow, c.who.filter(([i]) => i !== net.id).map(([i]) => ({ peer: peers.get(i) ?? null, id: i, name: nameOf(i), s: 0, done: 0 })), slot);
}
function solo(t: Track) { race({ do: 'alone' }); card = 0; setOff(t, kept.car, kept.walls, kept.flow, null, 0); }
function setOff(t: Track, car: string, walls: boolean, flow: number, mates: R.Mate[] | null, slot: number) {
  host.free(); host.play(); gave = false; $('#finish').hidden = true; streets.closed = true; lend(car); R.words.start = tr('startWord'); R.words.finish = tr('finishWord'); R.line(t, car, bestOf(t, car, flow), kept.foes, kept.many, mates, slot, walls, flow); host.music(); const c = R.run!.c, run = R.run!, shares = Array.from({ length: run.of }, (_, i) => share(run, R.markAt(run, i + 1))); past = runsOf(t, car, flow).map(p => p.trace.length ? p : { ...p, trace: T.fromMarks(p, shares) }); trace = new T.Tracer(); placed = null; first = []; R.run!.mates.forEach((m, i) => { m.s = c.start - 4 - i * 2; }); host.ready(); mark.race(t.id, (mates?.length ?? 0) + 1, car);
  $('#hud').classList.add('raced'); $('#race').hidden = false; hudT = towT = 0; big(''); if (!host.touch) host.tell(tr('hRace'), 8); refresh();
}
/** Out of the race, back in the own car on the same spot. */
export function quitRace(tell = true) { const r = R.run; if (tell && (r || mine())) race({ do: 'leave' }); card = 0; $('#finish').hidden = true; if (r) { R.quit(); lend(null); streets.closed = false; $('#hud').classList.remove('raced'); $('#race').hidden = $('#tower').hidden = true; big(''); $('#split').textContent = ''; host.over(); } refresh(); }

// ── while driving
let hudT = 0, towT = 0, bigT = 0, splitT = 0; function big(s: string, sec = .9) { const e = $('#count3'); put(e, s); e.classList.remove('pop'); if (s) { void e.offsetWidth; e.classList.add('pop'); } bigT = sec; }
function split(s: string, kind = '') { const e = $('#split'); put(e, s); e.className = kind; splitT = 2.4; }
R.on.tick = n => { snd.light(n === 0); big(n ? String(n) : tr('raceGo'), n ? .95 : 1.3); };
R.on.mark = (ahead, lap) => { snd.gate(); const r = R.run!; if (lap) { split(`${tr(lap + 1 === r.t.laps ? 'lapLast' : 'lapN', lap + 1, r.t.laps)}  ${clock(r.laps[lap - 1])}`); snd.word(); } else if (ahead !== null) { const i = r.marks.length - 1, gem = r.marks[i] - (i ? r.marks[i - 1] : 0) < T.bestSector(past, i, r.of); split(secs(ahead) + (gem ? '  ' + tr('bestPart') : ''), gem ? 'gem' : ahead <= 0 ? 'good' : 'bad'); } };
R.on.missed = () => { snd.gate(false); host.tell(tr(host.touch ? 'missedT' : 'missed'), 6); };
R.on.end = () => {
  const r = R.run!; snd.cheer(); big(tr('finished'), 2.2); if (r.net) race({ do: 'done', ms: r.done }); const k = keyOf(r.t, r.kind, r.rush?.level ?? 0), run: T.Past = { ms: r.done, marks: r.marks, trace: trace.end(r.done), d: Date.now() }; placed = { i: T.insert(kept.runs[k] ??= [], run), run }; save(); setTimeout(() => { if (R.run === r) { host.over(); table(); } }, 1500);
};
export function step(dt: number) {
  const r = R.run; if (!r) return; R.step(dt, r.net ? serverNow() - at : null); if (r.ms < 0) return; if (!r.done && !r.missed) trace.at(share(r, r.s), r.ms);
  const n = Math.floor(Math.min(r.goal, Math.max(...R.order(r).map(x => x.s))) - r.c.start); for (let i = first.length; i <= n; i++) first.push(r.ms);
}
/** The order as on the screens of the big races: with others on the track, themselves; alone, the own past runs, each as far as it was after the same way. */
interface Line { name: string; gap: number | null; me: boolean }
function standing(r: R.Run): Line[] {
  const a = R.order(r); if (a.length > 1) { const won = a[0].done; return a.map((x, i) => ({ name: nameIt(x), me: x.me, gap: !i ? 0 : x.done > 0 ? x.done - won : x.done < 0 || r.ms < 0 ? null : Math.max(0, r.ms - (first[Math.max(0, Math.floor(x.s - r.c.start))] ?? r.ms)) })); }
  if (!past.length) return []; const p = share(r, mySpot(r)), now = r.done || r.ms, all = past.map(q => ({ name: clock(q.ms), me: false, t: T.timeAt(q, p) })), i = r.ms < 0 ? all.length : all.filter(q => q.t <= now).length; all.splice(i, 0, { name: nameIt(a[0]), me: true, t: now }); return all.map(q => ({ name: q.name, me: q.me, gap: r.ms < 0 ? null : q.t - all[0].t }));
}
function tower(r: R.Run, a: Line[]) {
  const box = $('#tower'), fit = innerHeight < 420 ? 3 : innerWidth <= 760 || innerHeight < 560 ? 4 : 7; box.hidden = !a.length; if (!a.length) return; const me = a.findIndex(x => x.me), show = T.rows(a.length, me, fit), l = $('#tower ol'); while (l.children.length > show.length) l.lastElementChild!.remove(); while (l.children.length < show.length) { const e = document.createElement('li'); e.append(document.createElement('b'), document.createElement('span'), document.createElement('small')); l.append(e); }
  show.forEach((n, i) => { const e = l.children[i] as HTMLElement, x = a[n], [b, s, g] = e.children; e.className = (x.me ? 'me' : '') + (i && n - show[i - 1] > 1 ? ' cut' : ''); put(b, String(n + 1)); put(s, x.name); put(g, x.gap === null ? '' : n ? secs(x.gap) : tr('leader')); });
}
/** Called with every frame of play. */
export function glass(dt: number) {
  if (bigT > 0 && (bigT -= dt) <= 0) big(''); if (splitT > 0 && (splitT -= dt) <= 0) put($('#split'), ''); const r = R.run; hudT -= dt; if (!r) { if (hudT <= 0) { hudT = .5; calling(); } return; }
  put($('#race .now b'), clock(r.done || Math.max(0, r.ms))); if (hudT > 0) return; hudT = .12; const a = R.order(r), i = a.findIndex(x => x.me), board = standing(r), spot = board.findIndex(x => x.me); $('#race .pos').hidden = spot < 0; put($('#race .pos b'), r.ms < 0 && a.length < 2 ? '–' : String(spot + 1)); put($('#race .pos span'), tr('placeOf', board.length)); if ((towT -= .12) <= 0) { towT = .36; tower(r, board); }
  put($('#race .now span'), r.t.laps > 1 ? tr('lapN', R.lapOf(r), r.t.laps) : tr('markN', Math.min(r.next, r.of), r.of)); const o = a[i ? i - 1 : 1], g = o && !o.done && r.ms > 0 ? R.gapTo(r, o.s) : 0; put($('#race .aim span'), o && !o.done && !r.done && r.ms > 0 ? `${nameIt(o)} ${secs(-g * 1000)}` : r.best ? tr('bestIs', clock(r.best.ms)) : NAME(r.t)); put($('#race .aim span + span'), host.metres(Math.max(0, (r.goal - r.s) * STEP))); $('#race .bar').style.setProperty('--p', String(Math.max(0, Math.min(1, (r.s - r.c.start) / (r.goal - r.c.start)))));
  if (r.wrong > 1.1) { big(tr('wrongWay'), .5); } if (r.done && !$('#finish').hidden) table();
}
const nameIt = (x: R.Row) => x.me ? net.on && net.name ? net.name : tr('you') : x.no >= 0 ? tr(('rival' + x.no) as Key) : x.name;
function table() {
  const r = R.run; if (!r) return; const a = R.order(r), i = a.findIndex(x => x.me), first = a.find(x => x.done > 0)?.done ?? 0, f = $('#finish'), fresh = f.hidden; f.hidden = false; put($('#fin-t'), gave && !r.done ? tr('notCome') : a.length < 2 ? placed && past.length ? tr('runPlace', placed.i + 1, past.length + 1) : tr('finished') : i ? tr('placeN', i + 1, a.length) : tr('won'));
  const lap = r.laps.length > 1 ? tr('bestLap', clock(Math.min(...r.laps))) : '', rec = r.done && (!r.best || r.done < r.best.ms) ? tr('record') + (r.best ? ` (${secs(r.done - r.best.ms)})` : '') : r.best ? cap(tr('bestIs', clock(r.best.ms))) : ''; put($('#finish p'), [[NAME(r.t), carName(r.kind), withFlow(r.rush?.level ?? 0)].filter(Boolean).join(', '), rec, a.length > 1 && placed && past.length && placed.i ? tr('runPlace', placed.i + 1, past.length + 1) : '', lap].filter(Boolean).join('. '));
  const line = (n: number, name: string, gap: number, time: string, me: boolean) => { const l = document.createElement('li'), s = document.createElement('span'), b = document.createElement('b'), d = document.createElement('small'); l.className = me ? 'me' : ''; l.style.counterReset = `n ${n}`; s.textContent = name; b.textContent = time; d.textContent = gap > 0 ? secs(gap) : ''; l.append(s, d, b); return l; };
  // alone, the table is of the own runs, this one among them
  if (a.length < 2 && placed) { const all = [...past]; all.splice(placed.i, 0, placed.run); $('#finish ol').replaceChildren(...T.rows(all.length, placed.i, 6).map(n => line(n, all[n] === placed!.run ? tr('thisRun') : when(all[n].d), all[n].ms - all[0].ms, clock(all[n].ms), all[n] === placed!.run))); }
  else $('#finish ol').replaceChildren(...a.map((x, n) => line(n, nameIt(x), x.done > first ? x.done - first : 0, x.done > 0 ? clock(x.done) : tr(x.done < 0 || x.me ? 'notCome' : 'stillGoing'), x.me)));
  const b = $<HTMLButtonElement>('#finish [data-race=again]'), c = mine(), boss = !r.net || c?.host === net.id; b.hidden = r.net && !boss; b.disabled = r.net && !!c?.on; put(b, tr(b.disabled ? 'waitAll' : 'raceAgain')); if (fresh) b.focus({ preventScroll: true });
}

// ── the call: a strip over the street, for those who are not looking at the list
function calling() {
  const box = $('#call'), m = R.run ? null : mine(), i = m ? null : inviting(), q = m ?? i; box.hidden = !q || !!R.run; if (!q) return; const t = trackOf(q.track)!, b = $('#call .main'), key = host.touch ? '' : ' (Y)';
  put($('#call p'), i ? tr('calls', nameOf(i.host), NAME(t)) : tr('gathered', NAME(t), m!.who.length)); put(b, (i ? tr('joinRace') : m!.host === net.id ? tr('startRace') : tr('races')) + (i || m!.host === net.id ? key : host.touch ? '' : ' (K)')); $('#call [data-race=no]').hidden = !i;
}
/** The main button of the strip, also on the key Y: join when called, start when it is mine. */
export function yes() { if (R.run) return; const m = mine(), i = m ? null : inviting(); if (i) enter(i.id); else if (m?.host === net.id) race({ do: 'go' }); else if (m) host.show(); }
function enter(id: number) { awaited = id; race({ do: 'join', id }); }

// ── the list
const picture = (c: HTMLCanvasElement, t: Track) => { const { p } = wayOf(t), d = 2, w = c.width = 128 * d, h = c.height = 92 * d, xs = p.map(q => q[0]), zs = p.map(q => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), k = Math.min((w - 28 * d) / (x1 - x0), (h - 24 * d) / (z1 - z0)), g = c.getContext('2d')!, at = (q: [number, number]): [number, number] => [w / 2 + (q[0] - (x0 + x1) / 2) * k, h / 2 + (q[1] - (z0 + z1) / 2) * k]; g.lineJoin = g.lineCap = 'round'; for (const [s, l] of [[C.case, 6.5], [C.tour, 4]] as [string, number][]) { g.beginPath(); p.forEach((q, i) => i ? g.lineTo(...at(q)) : g.moveTo(...at(q))); g.strokeStyle = s; g.lineWidth = l * d; g.stroke(); } const dot = (q: [number, number], f: string) => { g.beginPath(); g.arc(...at(q), 5.5 * d, 0, 7); g.fillStyle = f; g.fill(); g.lineWidth = 2 * d; g.strokeStyle = C.rim; g.stroke(); }; if (!t.loop) dot(p[p.length - 1], C.ink); dot(p[0], C.place); };
let opened = '';
/** The best runs of a track with the chosen car, and the best of the other cars. */
function pastList(t: Track, car: string, flow: number): HTMLElement {
  const box = document.createElement('div'), a = runsOf(t, car, flow); box.className = 'past'; if (a.length) { const l = document.createElement('ol'); l.append(...a.map((p, i) => { const e = document.createElement('li'), n = document.createElement('b'), g = document.createElement('small'), d = document.createElement('span'); n.textContent = clock(p.ms); g.textContent = i ? secs(p.ms - a[0].ms) : ''; d.textContent = when(p.d); e.append(n, g, d); return e; })); box.append(l); } else { const p = document.createElement('p'); p.textContent = tr('noRuns', [carName(car), withFlow(flow)].filter(Boolean).join(', ')); box.append(p); }
  const rest = CARKINDS.filter(k => k !== car).map(k => [k, bestOf(t, k, flow)] as const).filter(([, b]) => b).sort((x, y) => x[1]!.ms - y[1]!.ms); if (rest.length) { const p = document.createElement('p'); p.textContent = tr('otherCars', rest.map(([k, b]) => `${carName(k)} ${clock(b!.ms)}`).join('; ')); box.append(p); } return box;
}
export function raceList() {
  const m = mine(), boss = m?.host === net.id; $('#racealone').hidden = net.on; const inv = open(); $('#invites').hidden = !inv.length;
  $('#invites ul').replaceChildren(...inv.map(r => { const l = document.createElement('li'), s = document.createElement('span'), b = document.createElement('button'), full = r.who.length >= RACERS; s.textContent = [tr('calls', nameOf(r.host), NAME(trackOf(r.track)!)), carName(r.car), withFlow(r.flow), tr('seats', r.who.length, RACERS)].filter(Boolean).join(', '); b.textContent = tr(r.on ? 'goingOn' : full ? 'fullRace' : 'joinRace'); b.disabled = r.on || full; b.className = 'main'; b.onclick = () => enter(r.id); l.append(s, b); return l; }));
  $('#mine').hidden = !m; if (m) { put($('#mine h3'), tr('myRace', [NAME(trackOf(m.track)!), carName(m.car), withFlow(m.flow)].filter(Boolean).join(', '))); $('#mine ul').replaceChildren(...m.who.map(([id]) => { const l = document.createElement('li'); l.textContent = nameOf(id); return l; })); put($('#mine p'), boss ? tr('waitJoin') : tr('waitHost', nameOf(m.host))); $('#mine [data-race=go]').hidden = !boss; }
  const cs = $<HTMLSelectElement>('#race-car'), car = m ? m.car : kept.car; cs.replaceChildren(...CARKINDS.map(k => new Option(carName(k), k, false, k === car))); cs.disabled = !!m && !boss; $<HTMLSelectElement>('#race-foes').value = String(kept.foes); $<HTMLSelectElement>('#race-foes').disabled = !kept.many; document.querySelectorAll<HTMLElement>('[data-many]').forEach(b => { const on = +b.dataset.many! === kept.many; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }); const wb = $<HTMLInputElement>('#race-walls'); wb.checked = m ? m.walls : kept.walls; wb.disabled = !!m && !boss; const flow = m ? m.flow : kept.flow; document.querySelectorAll<HTMLButtonElement>('[data-flow]').forEach(b => { const on = +b.dataset.flow! === flow; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); b.disabled = !!m && !boss; });
  $('#racelist').replaceChildren(...TRACKS.map(own => { const back = !own.loop && (m && trackOf(m.track) && m.track.replace('~', '') === own.id ? m.track !== own.id : kept.back.includes(own.id)), t = back ? other(own) : own, l = document.createElement('li'); l.innerHTML = '<canvas aria-hidden="true"></canvas><div><h3></h3><p></p><small></small><button class="turn" hidden></button></div><div class="do"><button class="main"></button><button></button><button class="runs"></button></div>'; const [w, a, b, h] = l.querySelectorAll('button'), best = bestOf(t, car, flow), long = host.metres(t.km * 1000), chosen = m?.track === t.id; put(l.querySelector('h3')!, NAME(t)); put(l.querySelector('p')!, t.t[li()]); put(l.querySelector('small')!, [t.loop ? t.laps > 1 ? tr('lapsOf', long, t.laps) : tr('lapOne', long) : tr('sprint', long), best ? cap(tr('bestIs', clock(best.ms))) : ''].filter(Boolean).join('. ')); picture(l.querySelector('canvas')!, t);
    w.hidden = own.loop; put(w, '⇄ ' + tr('wayBack')); w.setAttribute('aria-pressed', String(back)); w.disabled = chosen && !boss; w.onclick = () => { kept.back = back ? kept.back.filter(i => i !== own.id) : [...kept.back.filter(i => i !== own.id), own.id]; save(); if (chosen) race({ do: 'set', track: other(t).id, car, walls: m!.walls, flow: m!.flow }); raceList(); $('#racelist').children[TRACKS.indexOf(own)].querySelector<HTMLElement>('.turn')!.focus({ preventScroll: true }); }; put(a, tr('raceSolo')); a.onclick = () => solo(t); put(b, tr(chosen ? 'raceThis' : 'raceWith')); b.disabled = !net.on || chosen || !!m && !boss; b.onclick = () => race({ do: m ? 'set' : 'open', track: t.id, car: kept.car, walls: kept.walls, flow: kept.flow }); if (chosen) l.className = 'on'; put(h, tr('bestRuns')); h.setAttribute('aria-expanded', String(opened === own.id)); h.onclick = () => { opened = opened === own.id ? '' : own.id; raceList(); const e = $('#racelist').children[TRACKS.indexOf(own)]; e.querySelector<HTMLElement>('.runs')!.focus({ preventScroll: true }); e.scrollIntoView({ block: 'nearest' }); }; if (opened === own.id) l.append(pastList(t, car, flow)); return l; }));
}
function refresh() { calling(); if (host.listed()) raceList(); }
$('#race-car').addEventListener('change', e => { kept.car = (e.target as HTMLSelectElement).value; save(); const m = mine(); if (m?.host === net.id) race({ do: 'set', track: m.track, car: kept.car, walls: kept.walls, flow: m.flow }); else raceList(); }); $('#race-walls').addEventListener('change', e => { kept.walls = (e.target as HTMLInputElement).checked; save(); const m = mine(); if (m?.host === net.id) race({ do: 'set', track: m.track, car: m.car, walls: kept.walls, flow: m.flow }); }); document.querySelectorAll<HTMLElement>('[data-many]').forEach(b => b.addEventListener('click', () => { kept.many = +b.dataset.many!; save(); raceList(); })); document.querySelectorAll<HTMLElement>('[data-flow]').forEach(b => b.addEventListener('click', () => { kept.flow = +b.dataset.flow!; save(); const m = mine(); if (m?.host === net.id) race({ do: 'set', track: m.track, car: m.car, walls: m.walls, flow: kept.flow }); else raceList(); })); $('#race-foes').addEventListener('change', e => { kept.foes = +(e.target as HTMLSelectElement).value; save(); });
document.querySelectorAll<HTMLElement>('[data-race]').forEach(b => b.addEventListener('click', () => { const a = b.dataset.race; if (a === 'back') R.again(); else if (a === 'quit') quitRace(); else if (a === 'yes') yes(); else if (a === 'no') { const i = inviting(); if (i) no.add(i.id); calling(); } else if (a === 'go') race({ do: 'go' }); else if (a === 'again') { const r = R.run; if (r) r.net ? race({ do: 'go' }) : solo(r.t); } b.blur(); }));
onLang(() => { if (host.listed()) raceList(); calling(); if (R.run) { R.words.start = tr('startWord'); R.words.finish = tr('finishWord'); if (!$('#finish').hidden) table(); } }); void [look, me, esc];
