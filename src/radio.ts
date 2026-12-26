import { dash } from './cabin';
import { crackle, muted, through } from './audio';
import { t } from './i18n';

/** Stations on the air from Minsk, whose transmitters serve this part of the region. The sound comes straight from each station's own
 *  server and only when somebody switches the radio on. A frequency is given where the station itself or a register names it. */
interface Station { n: string; f?: string; u: string; hls?: boolean; /** the station lets other pages work on its sound, so it can be muffled */ open?: boolean }
const HLS = 'application/vnd.apple.mpegurl', ALL: Station[] = [
  { n: 'Радыё Relax', f: '87,5', u: 'https://live.humorfm.by:8443/radiorelax' },
  { n: 'Радио Минск', f: '92,4', u: 'https://radio.mk.by:8443/radiominsk', open: true },
  { n: 'Минская волна', f: '97,4', u: 'https://stream2.datacenter.by/mvradio' },
  { n: 'Авторадио', f: '98,0', u: 'https://live.humorfm.by:8443/avtoradio' },
  { n: 'Русское радио', f: '98,9', u: 'https://stream.rusradio.by:8443/live128', open: true },
  { n: 'Unistar', f: '99,5', u: 'https://edge2.usp.unistar.by/hls/unistar_main/96k.m3u8', hls: true },
  { n: 'Pilot FM', f: '101,2', u: 'https://edge2.usp.unistar.by/hls/unistar_pilotfm/96k.m3u8', hls: true },
  { n: 'Радыё Сталіца', f: '105,1', u: 'https://media2.datacenter.by/stream/stalica/stream', open: true },
  { n: 'Культура', u: 'https://media2.datacenter.by/stream/kultura/stream', open: true },
  { n: 'Новое радио', u: 'https://live.novoeradio.by:444/live/novoeradio_aac128/icecast.audio', open: true },
  { n: 'Народное радио', u: 'https://live.novoeradio.by:444/live/narodnoeradio_aac128/icecast.audio', open: true },
  { n: 'Душевное радио', u: 'https://stream2.datacenter.by/dushevnoe' },
  { n: 'Юмор FM', u: 'https://live.humorfm.by:8443/veseloeradio' },
];
/** Safari gives no sound of a live stream to the filters, there only the loudness changes. */
const FILTERS = !/AppleWebKit/.test(navigator.userAgent) || /Chrome|Chromium/.test(navigator.userAgent), INSIDE = .55, OUTSIDE = .17, REACH = 26, ASLEEP = 90, shut = new Set<string>();
let list: Station[] | null = null, a: HTMLAudioElement | null = null, pipe: ((v: number, f: number) => void) | null = null, i = 0, on = false, state: 'off' | 'wait' | 'on' | 'fail' = 'off', turn = 0, away = 0, keep: (k: string, v: string) => void = () => {}, told: () => void = () => {};
const stations = () => list ??= ALL.filter(s => !s.hls || !!document.createElement('audio').canPlayType(HLS));
/** `away` is how far the listener stands from the car it plays in, 0 for one who sits in it. */
export const radio = { get on() { return on; }, get state() { return state; }, get name() { return on ? stations()[i].n : ''; }, get freq() { return on ? stations()[i].f ?? '' : ''; }, get n() { return stations().length; }, get away() { return away; }, /** can it be heard from here */ get near() { return on && away < REACH; } };
const loud = () => away === 0 ? INSIDE : OUTSIDE * Math.max(0, 1 - away / REACH) ** 1.6;
/** Sets the loudness for where the listener is. An iPhone does not let a page change it, there the radio falls silent a few steps away. */
function level() { if (!a) return; const v = muted ? 0 : loud(); if (pipe) { pipe(v, away ? 620 : 18e3); return; } a.volume = v; a.muted = muted || v < .004 || away > 6 && Math.abs(a.volume - v) > .01; }
function say() { dash.playing = state === 'on' && !muted; dash.station = !on ? '' : state === 'fail' ? t('radioFail') : stations()[i].n; dash.freq = on && state !== 'fail' ? stations()[i].f ?? '' : ''; crackle(on && state === 'wait' && !away || on && state === 'fail' && !away); told(); }
function stop() { turn++; pipe = null; if (a) { a.pause(); a.removeAttribute('src'); a.load(); a = null; } }
function play() {
  stop(); const mine = turn, s = stations()[i], e = a = new Audio(), filter = FILTERS && !!s.open && !shut.has(s.u); e.preload = 'none'; if (filter) { e.crossOrigin = 'anonymous'; pipe = through(e); } e.src = s.u; level(); state = 'wait'; say(); const mind = (s: typeof state) => () => { if (mine === turn && state !== s && on) { state = s; say(); } };
  // a station may stop letting others work on its sound: then it is taken as it comes
  const lost = () => { if (mine === turn && filter && state !== 'on') { shut.add(s.u); play(); } else mind('fail')(); };
  // the buttons of a headset or of the lock screen switch it off too
  e.addEventListener('pause', () => { if (mine === turn && on && !e.ended && !e.error) toggle(false); });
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
export function startRadio(get: (k: string, d: string) => string, put: (k: string, v: string) => void, tell: () => void) { keep = put; told = tell; i = Math.max(0, stations().findIndex(s => s.n === get('station', ''))); say(); }
