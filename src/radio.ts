import { dash } from './cabin';
import { crackle, muted } from './audio';
import { t } from './i18n';

/** Stations on the air from Minsk, whose transmitters serve this part of the region. The sound comes straight from each station's own
 *  server and only when somebody switches the radio on. A frequency is given where the station itself or a register names it. */
interface Station { n: string; f?: string; u: string; hls?: boolean }
const HLS = 'application/vnd.apple.mpegurl', ALL: Station[] = [
  { n: 'Радыё Relax', f: '87,5', u: 'https://live.humorfm.by:8443/radiorelax' },
  { n: 'Радио Минск', f: '92,4', u: 'https://radio.mk.by:8443/radiominsk' },
  { n: 'Минская волна', f: '97,4', u: 'https://stream2.datacenter.by/mvradio' },
  { n: 'Авторадио', f: '98,0', u: 'https://live.humorfm.by:8443/avtoradio' },
  { n: 'Русское радио', f: '98,9', u: 'https://stream.rusradio.by:8443/live128' },
  { n: 'Unistar', f: '99,5', u: 'https://edge2.usp.unistar.by/hls/unistar_main/96k.m3u8', hls: true },
  { n: 'Pilot FM', f: '101,2', u: 'https://edge2.usp.unistar.by/hls/unistar_pilotfm/96k.m3u8', hls: true },
  { n: 'Радыё Сталіца', f: '105,1', u: 'https://media2.datacenter.by/stream/stalica/stream' },
  { n: 'Культура', u: 'https://media2.datacenter.by/stream/kultura/stream' },
  { n: 'Новое радио', u: 'https://live.novoeradio.by:444/live/novoeradio_aac128/icecast.audio' },
  { n: 'Народное радио', u: 'https://live.novoeradio.by:444/live/narodnoeradio_aac128/icecast.audio' },
  { n: 'Душевное радио', u: 'https://stream2.datacenter.by/dushevnoe' },
  { n: 'Юмор FM', u: 'https://live.humorfm.by:8443/veseloeradio' },
];
let list: Station[] | null = null, a: HTMLAudioElement | null = null, i = 0, on = false, state: 'off' | 'wait' | 'on' | 'fail' = 'off', turn = 0, quiet = false, keep: (k: string, v: string) => void = () => {}, told: () => void = () => {};
const stations = () => list ??= ALL.filter(s => !s.hls || !!document.createElement('audio').canPlayType(HLS));
export const radio = { get on() { return on; }, get state() { return state; }, get name() { return on ? stations()[i].n : ''; }, get freq() { return on ? stations()[i].f ?? '' : ''; }, get n() { return stations().length; } };
function say() { dash.playing = state === 'on' && !muted; dash.station = !on ? '' : state === 'fail' ? t('radioFail') : stations()[i].n; dash.freq = on && state !== 'fail' ? stations()[i].f ?? '' : ''; crackle(on && state !== 'on' && !quiet); told(); }
function stop() { turn++; if (a) { a.pause(); a.removeAttribute('src'); a.load(); a = null; } }
function play() {
  stop(); const mine = turn, e = a = new Audio(); e.preload = 'none'; e.volume = .55; e.muted = muted || quiet; e.src = stations()[i].u; state = 'wait'; say(); const mind = (s: typeof state) => () => { if (mine === turn && state !== s && on) { state = s; say(); } };
  e.addEventListener('playing', mind('on')); e.addEventListener('waiting', mind('wait')); e.addEventListener('error', mind('fail')); e.addEventListener('ended', mind('fail')); setTimeout(() => { if (mine === turn && state === 'wait') { mind('fail')(); stop(); } }, 14e3); void e.play().catch((x: unknown) => { if ((x as Error)?.name !== 'AbortError') mind('fail')(); });
}
/** On or off. The radio works in a car only, and stops when its driver gets out. */
export function toggle(v = !on) { if (v === on) return; on = v; if (on) play(); else { stop(); state = 'off'; say(); } }
/** The next station up or down the scale; switches the radio on if it was off. */
export function tune(d: number) { const n = stations().length; if (on) i = (i + d + n) % n; else on = true; keep('station', stations()[i].n); play(); }
/** The sound of the page was switched, or the page went out of sight. */
export function volume(q = quiet) { quiet = q; if (a) a.muted = muted || quiet; say(); }
export function startRadio(get: (k: string, d: string) => string, put: (k: string, v: string) => void, tell: () => void) { keep = put; told = tell; i = Math.max(0, stations().findIndex(s => s.n === get('station', ''))); say(); }
