import { onLang, t } from './i18n';

/** Pictures the player takes of the town. They stay in this browser (IndexedDB) and go nowhere else: here they are looked at, saved as files and deleted. */
interface Snap { id: number; at: number; street: string; pic: Blob; small: Blob }
const $ = <T extends HTMLElement = HTMLElement>(q: string) => document.querySelector(q) as T, box = $('#roll'), MOST = 100;
export const roll = { open: false, count: 0, close: () => {}, changed: () => {} };

// ── where they are kept; without a database (a private window) they last until the page is closed
let db: IDBDatabase | null = null, all: Snap[] = []; const ready = new Promise<void>(ok => { try { const q = indexedDB.open('stowbtsy', 1); q.onupgradeneeded = () => { q.result.createObjectStore('snaps', { keyPath: 'id' }); }; q.onerror = () => ok(); q.onblocked = () => ok(); q.onsuccess = () => { db = q.result; const g = db.transaction('snaps').objectStore('snaps').getAll(); g.onsuccess = () => { all = [...g.result as Snap[], ...all]; ok(); }; g.onerror = () => ok(); }; } catch { ok(); } });
const write = (f: (s: IDBObjectStore) => void) => new Promise<boolean>(ok => { if (!db) { ok(false); return; } try { const x = db.transaction('snaps', 'readwrite'); f(x.objectStore('snaps')); x.oncomplete = () => ok(true); x.onerror = x.onabort = () => ok(false); } catch { ok(false); } });
const counted = () => { roll.count = all.length; roll.changed(); }; void ready.then(counted);

const blobOf = (c: HTMLCanvasElement, q: number) => new Promise<Blob | null>(ok => c.toBlob(ok, 'image/jpeg', q));
/** Takes what the canvas shows: call it right after the picture is drawn, for a moment later the canvas is empty. */
export async function take(canvas: HTMLCanvasElement, street: string): Promise<'ok' | 'full' | 'unkept' | 'fail'> {
  if (all.length >= MOST) return 'full'; const at = Date.now(), s = document.createElement('canvas'); s.width = 400; s.height = Math.round(400 * canvas.height / canvas.width); s.getContext('2d')!.drawImage(canvas, 0, 0, s.width, s.height);
  const [pic, small] = await Promise.all([blobOf(canvas, .93), blobOf(s, .82)]); if (!pic || !small) return 'fail'; await ready; const n: Snap = { id: Math.max(at, ...all.map(q => q.id + 1)), at, street, pic, small }; all.push(n); counted(); if (roll.open) paint(); return await write(q => q.put(n)) ? 'ok' : 'unkept';
}
async function remove(id: number) { const i = all.findIndex(s => s.id === id); if (i < 0) return; all.splice(i, 1); await write(q => q.delete(id)); counted(); const next = all[Math.min(i, all.length - 1)]; big = big && next ? next.id : 0; paint(); (box.querySelector<HTMLElement>(big ? 'figure [data-roll=del]' : 'li button') ?? $('#roll header button')).focus({ preventScroll: true }); }
function save(s: Snap) { const d = new Date(s.at), p = (n: number) => String(n).padStart(2, '0'), a = document.createElement('a'), u = URL.createObjectURL(s.pic); a.href = u; a.download = `stowbtsy-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}.jpg`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60e3); }

// ── the window: all of them, or one large
let big = 0, urls: string[] = []; const link = (b: Blob) => { const u = URL.createObjectURL(b); urls.push(u); return u; }, icon = (n: string) => `<svg><use href="#i-${n}"/></svg>`;
/** Deleting asks once more on the same button. */
function sure(b: HTMLButtonElement, id: number) { if (b.classList.contains('sure')) { void remove(id); return; } const was = b.innerHTML; b.classList.add('sure'); b.textContent = t('snapSure'); setTimeout(() => { if (b.isConnected && b.classList.contains('sure')) { b.classList.remove('sure'); b.innerHTML = was; } }, 3500); }
const button = (html: string, name: string, f: (b: HTMLButtonElement) => void) => { const b = document.createElement('button'); b.innerHTML = html; b.title = name; b.setAttribute('aria-label', name); b.addEventListener('click', () => f(b)); return b; };
const caption = (s: Snap) => [s.street, new Date(s.at).toLocaleString(document.documentElement.lang || undefined, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })].filter(Boolean).join(', ');
function paint() {
  if (!roll.open) return; const old = urls; urls = []; const list = $('#roll ul'), fig = $('#roll figure'), one = all.find(s => s.id === big); $('#roll .none').hidden = all.length > 0; list.hidden = !!one; fig.hidden = !one; $('#roll .where').hidden = !all.length || !!one;
  { const d = $('#roll figure [data-roll=del]'); d.classList.remove('sure'); d.textContent = t('snapDel'); }
  if (one) { const i = all.indexOf(one), img = $<HTMLImageElement>('#roll figure img'); img.src = link(one.pic); img.alt = caption(one); $('#roll figcaption p').textContent = caption(one); for (const b of box.querySelectorAll<HTMLButtonElement>('[data-roll="1"],[data-roll="-1"]')) b.hidden = !all[i - +b.dataset.roll!]; }
  else list.replaceChildren(...[...all].reverse().map(s => { const l = document.createElement('li'), img = document.createElement('img'), p = document.createElement('p'), d = document.createElement('div'); img.src = link(s.small); img.alt = ''; const open = button('', `${t('snapOpen')}: ${caption(s)}`, () => { big = s.id; paint(); $('#roll figure .main').focus({ preventScroll: true }); }); open.className = 'open'; open.append(img); p.textContent = caption(s); d.append(button(icon('down'), t('snapSave'), () => save(s)), button(icon('bin'), t('snapDel'), b => sure(b, s.id))); l.append(open, p, d); return l; }));
  setTimeout(() => old.forEach(u => URL.revokeObjectURL(u)), 500);
}
export function openRoll() { roll.open = true; big = 0; box.hidden = false; paint(); $('#roll header button').focus({ preventScroll: true }); void ready.then(paint); }
/** One step back: from the large picture to all of them, then out. */
export function closeRoll(out = false) { if (!roll.open) return; if (big && !out) { big = 0; paint(); $('#roll header button').focus({ preventScroll: true }); return; } roll.open = false; big = 0; box.hidden = true; $<HTMLImageElement>('#roll figure img').removeAttribute('src'); $('#roll ul').replaceChildren(); urls.forEach(u => URL.revokeObjectURL(u)); urls = []; roll.close(); }
/** The newest comes first, so the next picture is an older one. */
export function leaf(d: number) { const i = all.findIndex(s => s.id === big), n = i < 0 ? undefined : all[i - d]; if (n) { big = n.id; paint(); } }
box.querySelectorAll<HTMLButtonElement>('[data-roll]').forEach(b => b.addEventListener('click', () => { const k = b.dataset.roll!, s = all.find(q => q.id === big); if (k === 'close') closeRoll(true); else if (k === 'all') closeRoll(); else if (k === 'save') { if (s) save(s); } else if (k === 'del') { if (s) sure(b, s.id); } else leaf(+k); })); box.addEventListener('click', e => { if (e.target === box) closeRoll(true); }); onLang(paint);
