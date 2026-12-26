import { lang, t } from './i18n';
/** The flag of the country an address belongs to. Pictures, not letters: Windows has no flags among its emoji. */
const URLS = import.meta.glob<string>('../node_modules/flag-icons/flags/4x3/??.svg', { query: '?url&no-inline', import: 'default', eager: true }), of = (c: string) => URLS[`../node_modules/flag-icons/flags/4x3/${c.toLowerCase()}.svg`] ?? '';
const names = new Map<string, Intl.DisplayNames>();
export function landName(c = '') { if (!c || !of(c)) return t('landNo'); try { let n = names.get(lang()); if (!n) names.set(lang(), n = new Intl.DisplayNames([lang(), 'ru', 'en'], { type: 'region' })); return n.of(c) ?? c; } catch { return c; } }
/** A small flag, or a question mark where the country is not known. */
export function flagOf(c = ''): HTMLElement { const u = c && of(c); if (!u) { const s = document.createElement('i'); s.className = 'land no'; s.textContent = '?'; s.title = landName(); return s; } const i = new Image(24, 18); i.className = 'land'; i.src = u; i.alt = landName(c); i.title = i.alt; return i; }
const pics = new Map<string, HTMLImageElement>();
/** The same flag for drawing on the map; null until it has loaded. */
export function flagPic(c: string, ready: () => void): HTMLImageElement | null { const u = c && of(c); if (!u) return null; let i = pics.get(c); if (!i) { i = new Image(24, 18); i.onload = ready; i.src = u; pics.set(c, i); } return i.complete && i.naturalWidth ? i : null; }
