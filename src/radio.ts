import { dash } from './cabin';
import { crackle, muted, through } from './audio';
import { t } from './i18n';
import { STATIONS, Station } from './stations';

const HLS = 'application/vnd.apple.mpegurl';
/** Safari gives no sound of a live stream to the filters, there only the loudness changes. */
const FILTERS = !/AppleWebKit/.test(navigator.userAgent) || /Chrome|Chromium/.test(navigator.userAgent), INSIDE = .55, OUTSIDE = .17, REACH = 26, ASLEEP = 90, shut = new Set<string>();
let list: Station[] | null = null, a: HTMLAudioElement | null = null, pipe: ((v: number, f: number) => void) | null = null, i = 0, on = false, state: 'off' | 'wait' | 'on' | 'fail' = 'off', turn = 0, away = 0, keep: (k: string, v: string) => void = () => {}, told: () => void = () => {};
const stations = () => list ??= STATIONS.filter(s => !s.hls || !!document.createElement('audio').canPlayType(HLS));
/** `away` is how far the listener stands from the car it plays in, 0 for one who sits in it. */
export const radio = { get on() { return on; }, get state() { return state; }, get name() { return on ? stations()[i].n : ''; }, get freq() { return on ? stations()[i].f ?? '' : ''; }, /** the song, when the station tells it */ get song() { return state === 'on' ? song : ''; }, /** the page of a search for the words of the song: the words themselves belong to their authors and are not shown here */ get words() { const s = radio.song; return / - /.test(s) && !/радио|радыё|radio|\bID_|reklama|реклама/i.test(s) ? 'https://www.google.com/search?q=' + encodeURIComponent(`${s} ${t('lyricsAsk')}`) : ''; }, get away() { return away; }, /** can it be heard from here */ get near() { return on && away < REACH; } };
const loud = () => away === 0 ? INSIDE : OUTSIDE * Math.max(0, 1 - away / REACH) ** 1.6;
/** Sets the loudness for where the listener is. An iPhone does not let a page change it, there the radio falls silent a few steps away. */
function level() { if (!a) return; const v = muted ? 0 : loud(); if (pipe) { pipe(v, away ? 620 : 18e3); return; } a.volume = v; a.muted = muted || v < .004 || away > 6 && Math.abs(a.volume - v) > .01; }
function say() { dash.playing = state === 'on' && !muted; dash.song = state === 'on' && !muted ? song : ''; dash.station = !on ? '' : state === 'fail' ? t('radioFail') : stations()[i].n; dash.freq = on && state !== 'fail' ? stations()[i].f ?? '' : ''; crackle(on && state === 'wait' && !away || on && state === 'fail' && !away); told(); }
const PHONE = matchMedia('(pointer: coarse)').matches; let hush = 0;
/** Asks our own server what is played, for a page cannot read it from the stream: at once when a station begins, then twice a minute while somebody can hear it. */
let song = '', asked = 0, mute404 = false; async function ask() {
  if (state !== 'on' || !radio.near || muted || document.hidden || mute404) return; const mine = turn, s = stations()[i]; if (s.hls) return; asked = Date.now(); let was = song;
  try { const r = await fetch('api/track?s=' + s.id, { signal: AbortSignal.timeout(10e3), cache: 'no-store' }); if (r.status === 404) mute404 = true; was = r.ok ? String((await r.json()).t ?? '') : ''; } catch { /* the name stays as it was */ } if (mine === turn && was !== song) { song = was; say(); }
}
setInterval(() => { if (Date.now() - asked > 28e3) void ask(); }, 2000);
function stop() { turn++; song = ''; pipe = null; if (a) { a.pause(); a.removeAttribute('src'); a.load(); a = null; } }
function play() {
  stop(); const mine = turn, s = stations()[i], e = a = new Audio(), filter = FILTERS && !!s.open && !shut.has(s.u); e.preload = 'none'; if (filter) { e.crossOrigin = 'anonymous'; pipe = through(e); } e.src = s.u; level(); state = 'wait'; say(); const mind = (s: typeof state) => () => { if (mine === turn && state !== s && on) { state = s; say(); if (s === 'on') void ask(); } };
  // a station may stop letting others work on its sound: then it is taken as it comes
  const lost = () => { if (mine === turn && filter && state !== 'on') { shut.add(s.u); play(); } else mind('fail')(); };
  // the browser itself paused it, not a person: a computer takes the station up again, a phone may have lost its headphones or got a call and stays silent
  e.addEventListener('pause', () => { if (mine !== turn || !on || e.ended || e.error) return; const now = Date.now(); if (PHONE || now - hush < 10e3) { toggle(false); return; } hush = now; setTimeout(() => { if (mine === turn && on && e.paused) play(); }, 400); });
  e.addEventListener('playing', mind('on')); e.addEventListener('waiting', mind('wait')); e.addEventListener('error', lost); e.addEventListener('ended', mind('fail')); setTimeout(() => { if (mine === turn && state === 'wait') { mind('fail')(); stop(); } }, 14e3); void e.play().catch((x: unknown) => { if ((x as Error)?.name !== 'AbortError') lost(); });
}
/** On or off. Only a person switches it off: it plays on in the car when its driver gets out. */
export function toggle(v = !on) { if (v === on) return; on = v; if (on) play(); else { stop(); state = 'off'; say(); } }
/** The next station up or down the scale; switches the radio on if it was off. */
export function tune(d: number) { const n = stations().length; if (on) i = (i + d + n) % n; else on = true; keep('station', stations()[i].n); play(); }
/** How far the car with the radio is, 0 inside it. Far off, the stream is let go, and taken up again on the way back. */
export function from(d: number) { const was = away; away = d; if (!on) return; if (d > ASLEEP && a) { stop(); state = 'off'; say(); } else if (d < ASLEEP - 20 && state === 'off') play(); else if (d !== was) { level(); if (!d !== !was) say(); } }
/** The sound of the page was switched. */
export function volume() { level(); say(); }
export function startRadio(get: (k: string, d: string) => string, put: (k: string, v: string) => void, tell: () => void) { keep = put; told = tell; for (const k of ['pause', 'stop', 'play'] as const) try { navigator.mediaSession?.setActionHandler(k, () => toggle(k === 'play')); } catch { /* an old browser has no such buttons */ } i = Math.max(0, stations().findIndex(s => s.n === get('station', ''))); say(); }
