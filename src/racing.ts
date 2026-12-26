import * as snd from './audio';
import { C } from './chart';
import { esc, lang, li, onLang, t as tr } from './i18n';
import type { Key } from './i18n';
import { CARKINDS } from './look';
import { RaceCard, net, peers, race, races, serverNow } from './net';
import { lend, look, me } from './player';
import * as R from './race';
import { flow } from './rides';
import { count as mark } from './stats';
import { RACERS, TRACKS, Track, trackOf } from './tracks';
import { STEP, wayOf } from './course';

/** The screens of the races: the list, the call to a friend, the panel while driving, and the table at the finish. */
const $ = <T extends Element = HTMLElement>(q: string) => document.querySelector(q) as unknown as T, put = (e: Element, t: string) => { if (e.textContent !== t) e.textContent = t; };
/** What this file asks of main.ts. */
export const host = { get: (_k: string, d: string) => d, set: (_k: string, _v: string) => {}, tell: (_h: string, _s: number) => {}, note: (_t: string) => {}, play: () => {}, show: () => {}, listed: () => false as boolean, ready: () => {}, over: () => {}, free: () => {}, music: () => {}, metres: (_m: number) => '', touch: false };
const NAME = (t: Track) => t.n[li()], carName = (k: string) => tr(('car_' + k) as Key);
/** 83450 → 1:23.45 */
export const clock = (ms: number) => { const c = Math.max(0, Math.floor(ms / 10)), m = Math.floor(c / 6000), s = Math.floor(c / 100) % 60; return `${m}:${String(s).padStart(2, '0')}${lang() === 'en' ? '.' : ','}${String(c % 100).padStart(2, '0')}`; };
const secs = (ms: number) => `${ms < 0 ? '−' : '+'}${(Math.abs(ms) / 1000).toFixed(2).replace('.', lang() === 'en' ? '.' : ',')}`;

// ── what the browser remembers: the car, the rivals and the best times, one for each car on each track
interface Kept { car: string; foes: number; many: number; walls: boolean; best: Record<string, R.Best> } let kept: Kept = { car: 'lambo', foes: 2, many: 3, walls: true, best: {} };
export function keepRaces() { try { const k = JSON.parse(host.get('races', 'null')); if (!k) return; if (CARKINDS.includes(k.car)) kept.car = k.car; if ([1, 2, 3].includes(k.foes)) kept.foes = k.foes; if ([0, 1, 2, 3].includes(k.many)) kept.many = k.many; else if (k.foes === 0) kept.many = 0; if (k.walls === false) kept.walls = false; for (const [i, b] of Object.entries(k.best ?? {}) as [string, R.Best][]) { const [t, c] = i.split('.'); if (trackOf(t) && CARKINDS.includes(c) && b?.ms > 0 && Array.isArray(b.marks)) kept.best[i] = { ms: b.ms, marks: b.marks.map(Number) }; } } catch { /* begins anew */ } }
const save = () => host.set('races', JSON.stringify(kept)), bestOf = (t: Track, car: string) => kept.best[t.id + '.' + car] ?? null;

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
function begin(c: RaceCard) {
  const t = trackOf(c.track)!, slot = c.who.findIndex(([i]) => i === net.id); card = c.id; at = c.at; setOff(t, c.car, c.walls, c.who.filter(([i]) => i !== net.id).map(([i]) => ({ peer: peers.get(i) ?? null, id: i, name: nameOf(i), s: 0, done: 0 })), slot);
}
function solo(t: Track) { race({ do: 'alone' }); card = 0; setOff(t, kept.car, kept.walls, null, 0); }
function setOff(t: Track, car: string, walls: boolean, mates: R.Mate[] | null, slot: number) {
  host.free(); host.play(); gave = false; $('#finish').hidden = true; flow.closed = true; lend(car); R.words.start = tr('startWord'); R.words.finish = tr('finishWord'); R.line(t, car, bestOf(t, car), kept.foes, kept.many, mates, slot, walls); host.music(); const c = R.run!.c; R.run!.mates.forEach((m, i) => { m.s = c.start - 4 - i * 2; }); host.ready(); mark.race(t.id, (mates?.length ?? 0) + 1, car);
  $('#hud').classList.add('raced'); $('#race').hidden = false; hudT = 0; big(''); if (!host.touch) host.tell(tr('hRace'), 8); refresh();
}
/** Out of the race, back in the own car on the same spot. */
export function quitRace(tell = true) { const r = R.run; if (tell && (r || mine())) race({ do: 'leave' }); card = 0; $('#finish').hidden = true; if (r) { R.quit(); lend(null); flow.closed = false; $('#hud').classList.remove('raced'); $('#race').hidden = true; big(''); $('#split').textContent = ''; host.over(); } refresh(); }

// ── while driving
let hudT = 0, bigT = 0, splitT = 0; function big(s: string, sec = .9) { const e = $('#count3'); put(e, s); e.classList.remove('pop'); if (s) { void e.offsetWidth; e.classList.add('pop'); } bigT = sec; }
function split(s: string, kind = '') { const e = $('#split'); put(e, s); e.className = kind; splitT = 2.4; }
R.on.tick = n => { snd.light(n === 0); big(n ? String(n) : tr('raceGo'), n ? .95 : 1.3); };
R.on.mark = (ahead, lap) => { snd.gate(); const r = R.run!; if (lap) { split(`${tr(lap + 1 === r.t.laps ? 'lapLast' : 'lapN', lap + 1, r.t.laps)}  ${clock(r.laps[lap - 1])}`); snd.word(); } else if (ahead !== null) split(secs(ahead), ahead <= 0 ? 'good' : 'bad'); };
R.on.missed = () => { snd.gate(false); host.tell(tr(host.touch ? 'missedT' : 'missed'), 6); };
R.on.end = () => {
  const r = R.run!; snd.cheer(); big(tr('finished'), 2.2); if (r.net) race({ do: 'done', ms: r.done }); const old = r.best; if (!old || r.done < old.ms) { kept.best[r.t.id + '.' + r.kind] = { ms: r.done, marks: r.marks }; save(); } setTimeout(() => { if (R.run === r) { host.over(); table(); } }, 1500);
};
export function step(dt: number) { if (!R.run) return; R.step(dt, R.run.net ? serverNow() - at : null); }
/** Called with every frame of play. */
export function glass(dt: number) {
  if (bigT > 0 && (bigT -= dt) <= 0) big(''); if (splitT > 0 && (splitT -= dt) <= 0) put($('#split'), ''); const r = R.run; hudT -= dt; if (!r) { if (hudT <= 0) { hudT = .5; calling(); } return; }
  put($('#race .now b'), clock(r.done || Math.max(0, r.ms))); if (hudT > 0) return; hudT = .12; const a = R.order(r), i = a.findIndex(x => x.me), alone = a.length < 2; $('#race .pos').hidden = alone; put($('#race .pos b'), String(i + 1)); put($('#race .pos span'), tr('placeOf', a.length));
  put($('#race .now span'), r.t.laps > 1 ? tr('lapN', R.lapOf(r), r.t.laps) : tr('markN', Math.min(r.next, r.of), r.of)); const o = a[i ? i - 1 : 1], g = o && !o.done && r.ms > 0 ? R.gapTo(r, o.s) : 0; put($('#race .aim span'), o && !o.done && !r.done && r.ms > 0 ? `${nameIt(o)} ${secs(-g * 1000)}` : r.best ? tr('bestIs', clock(r.best.ms)) : NAME(r.t)); put($('#race .aim span + span'), host.metres(Math.max(0, (r.goal - r.s) * STEP))); $('#race .bar').style.setProperty('--p', String(Math.max(0, Math.min(1, (r.s - r.c.start) / (r.goal - r.c.start)))));
  if (r.wrong > 1.1) { big(tr('wrongWay'), .5); } if (r.done && !$('#finish').hidden) table();
}
const nameIt = (x: R.Row) => x.me ? net.on && net.name ? net.name : tr('you') : x.no >= 0 ? tr(('rival' + x.no) as Key) : x.name;
function table() {
  const r = R.run; if (!r) return; const a = R.order(r), i = a.findIndex(x => x.me), first = a.find(x => x.done > 0)?.done ?? 0, f = $('#finish'), fresh = f.hidden; f.hidden = false; put($('#fin-t'), gave && !r.done ? tr('notCome') : a.length < 2 ? tr('finished') : i ? tr('placeN', i + 1, a.length) : tr('won'));
  const lap = r.laps.length > 1 ? tr('bestLap', clock(Math.min(...r.laps))) : '', rec = r.done && (!r.best || r.done < r.best.ms) ? tr('record') + (r.best ? ` (${secs(r.done - r.best.ms)})` : '') : r.best ? tr('bestIs', clock(r.best.ms)) : ''; put($('#finish p'), [NAME(r.t), rec, lap].filter(Boolean).join('. '));
  $('#finish ol').replaceChildren(...a.map(x => { const l = document.createElement('li'), n = document.createElement('span'), s = document.createElement('b'), d = document.createElement('small'); l.className = x.me ? 'me' : ''; n.textContent = nameIt(x); s.textContent = x.done > 0 ? clock(x.done) : tr(x.done < 0 || x.me ? 'notCome' : 'stillGoing'); d.textContent = x.done > first ? secs(x.done - first) : ''; l.append(n, d, s); return l; }));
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
export function raceList() {
  const m = mine(), boss = m?.host === net.id; $('#racealone').hidden = net.on; const inv = open(); $('#invites').hidden = !inv.length;
  $('#invites ul').replaceChildren(...inv.map(r => { const l = document.createElement('li'), s = document.createElement('span'), b = document.createElement('button'), full = r.who.length >= RACERS; s.textContent = [tr('calls', nameOf(r.host), NAME(trackOf(r.track)!)), carName(r.car), tr('seats', r.who.length, RACERS)].join(', '); b.textContent = tr(r.on ? 'goingOn' : full ? 'fullRace' : 'joinRace'); b.disabled = r.on || full; b.className = 'main'; b.onclick = () => enter(r.id); l.append(s, b); return l; }));
  $('#mine').hidden = !m; if (m) { put($('#mine h3'), tr('myRace', `${NAME(trackOf(m.track)!)}, ${carName(m.car)}`)); $('#mine ul').replaceChildren(...m.who.map(([id]) => { const l = document.createElement('li'); l.textContent = nameOf(id); return l; })); put($('#mine p'), boss ? tr('waitJoin') : tr('waitHost', nameOf(m.host))); $('#mine [data-race=go]').hidden = !boss; }
  const cs = $<HTMLSelectElement>('#race-car'), car = m ? m.car : kept.car; cs.replaceChildren(...CARKINDS.map(k => new Option(carName(k), k, false, k === car))); cs.disabled = !!m && !boss; $<HTMLSelectElement>('#race-foes').value = String(kept.foes); $<HTMLSelectElement>('#race-foes').disabled = !kept.many; document.querySelectorAll<HTMLElement>('[data-many]').forEach(b => { const on = +b.dataset.many! === kept.many; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }); const wb = $<HTMLInputElement>('#race-walls'); wb.checked = m ? m.walls : kept.walls; wb.disabled = !!m && !boss;
  $('#racelist').replaceChildren(...TRACKS.map(t => { const l = document.createElement('li'); l.innerHTML = '<canvas aria-hidden="true"></canvas><div><h3></h3><p></p><small></small></div><div class="do"><button class="main"></button><button></button></div>'; const [a, b] = l.querySelectorAll('button'), best = bestOf(t, car), long = host.metres(t.km * 1000), chosen = m?.track === t.id; put(l.querySelector('h3')!, NAME(t)); put(l.querySelector('p')!, t.t[li()]); put(l.querySelector('small')!, [t.loop ? t.laps > 1 ? tr('lapsOf', long, t.laps) : tr('lapOne', long) : tr('sprint', long), best ? tr('bestIs', clock(best.ms)) : ''].filter(Boolean).join('. ')); picture(l.querySelector('canvas')!, t);
    put(a, tr('raceSolo')); a.onclick = () => solo(t); put(b, tr(chosen ? 'raceThis' : 'raceWith')); b.disabled = !net.on || chosen || !!m && !boss; b.onclick = () => race({ do: m ? 'set' : 'open', track: t.id, car: kept.car, walls: kept.walls }); if (chosen) l.className = 'on'; return l; }));
}
function refresh() { calling(); if (host.listed()) raceList(); }
$('#race-car').addEventListener('change', e => { kept.car = (e.target as HTMLSelectElement).value; save(); const m = mine(); if (m?.host === net.id) race({ do: 'set', track: m.track, car: kept.car, walls: kept.walls }); else raceList(); }); $('#race-walls').addEventListener('change', e => { kept.walls = (e.target as HTMLInputElement).checked; save(); const m = mine(); if (m?.host === net.id) race({ do: 'set', track: m.track, car: m.car, walls: kept.walls }); }); document.querySelectorAll<HTMLElement>('[data-many]').forEach(b => b.addEventListener('click', () => { kept.many = +b.dataset.many!; save(); raceList(); })); $('#race-foes').addEventListener('change', e => { kept.foes = +(e.target as HTMLSelectElement).value; save(); });
document.querySelectorAll<HTMLElement>('[data-race]').forEach(b => b.addEventListener('click', () => { const a = b.dataset.race; if (a === 'back') R.again(); else if (a === 'quit') quitRace(); else if (a === 'yes') yes(); else if (a === 'no') { const i = inviting(); if (i) no.add(i.id); calling(); } else if (a === 'go') race({ do: 'go' }); else if (a === 'again') { const r = R.run; if (r) r.net ? race({ do: 'go' }) : solo(r.t); } b.blur(); }));
onLang(() => { if (host.listed()) raceList(); calling(); if (R.run) { R.words.start = tr('startWord'); R.words.finish = tr('finishWord'); if (!$('#finish').hidden) table(); } }); void [look, me, esc];
