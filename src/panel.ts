import { hhmm, now, setAir } from './sky';
import { METEO, SEASONS, Season, Wx, WxKind, KINDS, chosen, minsk, readMeteo, seasonOf } from './wx';
import { Key, onLang, t } from './i18n';

/** The weather panel: as it is in the town now, or as you like it when nobody else is there. */
const $ = <T extends HTMLElement = HTMLElement>(q: string) => document.querySelector(q) as T;
interface Pick { live: boolean; season: Season; hour: number; kind: WxKind } const DAY = 864e5;
let own: Pick = { live: true, season: 'winter', hour: 13, kind: 'snow' }, real: Wx | null = null, failed = false, shared = false, offset = 0, save: (s: string) => void = () => {}, shown = '';
/** The clock of the town: the server's when there is one. */
export const townTime = () => Date.now() + offset;
/** A day in the middle of the season, at the chosen hour of Minsk. */
const dayOf = (s: Season, h: number) => { const m = { winter: 0, spring: 4, summer: 6, autumn: 9 }[s]; return Date.UTC(2027, m, 12) + (h - 3) * 3600e3; };
function apply(at_once = false) { if (own.live || shared) setAir(real ?? { ...chosen('partly', seasonOf(townTime())), depth: 0 }, townTime, undefined, at_once); else { const ms = dayOf(own.season, own.hour); setAir(chosen(own.kind, own.season), () => ms, own.season, at_once); } paint(); }
function paint() {
  const free = !shared; $<HTMLInputElement>('#live').checked = own.live || shared; $<HTMLInputElement>('#live').disabled = shared; $<HTMLFieldSetElement>('#own').disabled = shared || own.live; const live = own.live || shared, season = live ? seasonOf(townTime()) : own.season, d = minsk(townTime()), hour = live ? d.getUTCHours() + d.getUTCMinutes() / 60 : own.hour;
  document.querySelectorAll<HTMLElement>('[data-season]').forEach(b => { const on = b.dataset.season === season; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }); $<HTMLInputElement>('#hour').value = String(hour); $('#hourv').textContent = `${String(Math.floor(hour)).padStart(2, '0')}:${String(Math.floor(hour % 1 * 60)).padStart(2, '0')}`; $<HTMLSelectElement>('#wsel').value = live ? now.wx.kind : own.kind;
  $('#skynote').textContent = t(!free ? 'skyShared' : live ? (real || !failed ? 'skyLive' : 'skyNo') : 'nSolo'); tick(true);
}
/** The clock and the weather in the corner. */
export function tick(force = false) { const T = Math.round(now.wx.temp), s = `${hhmm()}|${T}|${now.wx.kind}`; if (s === shown && !force) return; shown = s; $('#clock').textContent = hhmm(); $('#wx').textContent = `${T > 0 ? '+' : T < 0 ? '−' : ''}${Math.abs(T)}°, ${t(now.wx.kind as Key).toLowerCase()}`; }
async function ask() { if (shared) return; try { const r = await fetch(METEO, { signal: AbortSignal.timeout(8000) }); if (!r.ok) throw new Error(String(r.status)); real = readMeteo(await r.json(), Date.now()); failed = false; } catch { failed = true; } if (!shared) apply(); }
/** In the shared town the server tells the weather and the time; `null` gives them back to the player. */
export function shareAir(w: Wx | null, serverNow = Date.now()) { const was = shared; shared = !!w; if (w) { real = w; offset = serverNow - Date.now(); } else offset = 0; apply(); if (was && !w) void ask(); }
export function startAir(get: (k: string, d: string) => string, put: (k: string, v: string) => void) {
  save = s => put('air', s); try { const o = JSON.parse(get('air', 'null')); if (o && SEASONS.includes(o.season) && KINDS.includes(o.kind)) own = { live: !!o.live, season: o.season, kind: o.kind, hour: Math.min(23.75, Math.max(0, +o.hour || 0)) }; } catch { /* as it is now */ }
  const change = (p: Partial<Pick>) => { own = { ...own, ...p }; save(JSON.stringify(own)); apply(); }; $('#live').addEventListener('change', e => change({ live: (e.target as HTMLInputElement).checked })); $('#hour').addEventListener('input', e => change({ hour: +(e.target as HTMLInputElement).value })); $('#wsel').addEventListener('change', e => change({ kind: (e.target as HTMLSelectElement).value as WxKind }));
  document.querySelectorAll<HTMLElement>('[data-season]').forEach(b => b.addEventListener('click', () => { const season = b.dataset.season as Season; change({ season, kind: season === 'winter' ? own.kind === 'rain' || own.kind === 'storm' || own.kind === 'drizzle' ? 'snow' : own.kind : own.kind === 'snow' || own.kind === 'sleet' ? 'partly' : own.kind }); }));
  onLang(() => paint()); apply(true); void ask(); setInterval(() => { if (!document.hidden) void ask(); }, 10 * 60e3); void DAY;
}
export const setOwn = (p: Partial<Pick>) => { own = { ...own, ...p }; apply(true); };
