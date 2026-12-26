import * as THREE from 'three';
import { ctx } from './core';
import { W, heightAt, insideOf, nearestWay } from './world';
import { clearTo } from './net';
import { SHOTS, Shot } from './album';
import { PLACES, nameOf, textOf } from './places';
import { li, onLang, t } from './i18n';

/** Real photographs of the town: points to press, in the street and on the map, and the window with the picture. The pictures stay on Wikimedia Commons and are asked for only when somebody opens one. */
const $ = <T extends HTMLElement = HTMLElement>(q: string) => document.querySelector(q) as T, box = $('#photo'), layer = $('#shots');
export const photos = { on: true, open: false, close: () => {}, go: (_x: number, _z: number) => {}, press: (_s: Shot) => {} };
const place = (s: Shot) => PLACES.find(p => p.id === s.id); export const shotName = (s: Shot) => { const p = place(s); return s.n ? s.n[li()] : p ? nameOf(p) : ''; };
const url = (f: string, h: string, w: number) => { const e = encodeURIComponent(f); return `https://upload.wikimedia.org/wikipedia/commons/thumb/${h[0]}/${h}/${e}/${w}px-${e}`; };

/** Where the point hangs: at its own spot, or, for a house, in front of the wall that looks at the nearest street. */
const spots = new Map<Shot, [number, number, number]>(); function spot(s: Shot) {
  let o = spots.get(s); if (o) return o; let x = s.x, z = s.z, b = insideOf(x, z); if (b >= 0) { const n = nearestWay(x, z, 140, w => w[0] <= 7), L = n ? Math.hypot(n.x - x, n.z - z) || 1 : 1; if (n) for (let k = 0; k < L; k++) { const X = s.x + (n.x - s.x) * k / L, Z = s.z + (n.z - s.z) * k / L; x = X; z = Z; if (insideOf(X, Z) < 0) { const e = Math.min(1, (k + 2) / L); x = s.x + (n.x - s.x) * e; z = s.z + (n.z - s.z) * e; b = -1; break; } } }
  o = [x, (b >= 0 ? W.blds[b].y + W.blds[b].h + 2 : heightAt(x, z) + (s.h ?? 3)), z]; spots.set(s, o); return o;
}
let now: Shot | null = null, i = 0;
export function openPhoto(s: Shot, go = false) { now = s; i = 0; photos.open = true; box.hidden = false; $('#photo [data-ph=go]').hidden = !go; paint(); $('#photo .main').focus({ preventScroll: true }); }
export function closePhoto() { if (!photos.open) return; photos.open = false; now = null; box.hidden = true; $<HTMLImageElement>('#photo img').removeAttribute('src'); photos.close(); }
export function turn(d: number) { if (!now || now.p.length < 2) return; i = (i + d + now.p.length) % now.p.length; paint(); }
function paint() {
  if (!now) return; const s = now, p = s.p[i], img = $<HTMLImageElement>('#photo img'), a = $<HTMLAnchorElement>('#photo .pic a'), none = $('#photo .none'), main = $<HTMLAnchorElement>('#photo .main'), small = $('#photo small'), about = place(s); $('#ph-name').textContent = shotName(s); const d = $('#photo figcaption > p'); d.textContent = s.t ? s.t[li()] : about && !s.n ? textOf(about) : ''; d.hidden = !d.textContent;
  document.querySelectorAll<HTMLElement>('#photo .pic button').forEach(b => { b.hidden = s.p.length < 2; }); small.replaceChildren(); none.hidden = !!p; a.hidden = !p;
  if (!p) { none.textContent = t('phNone'); main.href = `https://yandex.com/maps/?pt=${(26.748 + s.x / 66237.5).toFixed(6)},${(53.486 - s.z / 111200).toFixed(6)}&z=18`; main.textContent = t('phMap'); return; }
  const [f, h, who, lic, year] = p, page = `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(f)}`; a.href = main.href = page; main.textContent = t('phOpen'); img.alt = shotName(s); img.onerror = () => { a.hidden = true; none.hidden = false; none.textContent = t('phFail'); }; img.src = url(f, h, 960);
  const l = document.createElement('a'), m = /^CC BY(-SA)? (\d\.\d)$/.exec(lic); l.textContent = lic; l.target = '_blank'; l.rel = 'noopener'; l.href = m ? `https://creativecommons.org/licenses/by${(m[1] ?? '').toLowerCase()}/${m[2]}/` : page; small.append(t('phBy', who) + (year ? `, ${year}` : '') + '. ', l, s.p.length > 1 ? `. ${t('phOf', i + 1, s.p.length)}` : '');
}
document.querySelectorAll<HTMLElement>('[data-ph]').forEach(b => b.addEventListener('click', () => { const k = b.dataset.ph!; if (k === 'close') closePhoto(); else if (k === 'go') { const s = now!; closePhoto(); photos.go(s.x, s.z); } else turn(+k); })); box.addEventListener('click', e => { if (e.target === box) closePhoto(); }); onLang(paint);

// ── the points in the street
const v = new THREE.Vector3(), marks = new Map<Shot, { b: HTMLElement; ok: boolean; at: number }>(); export const aim: { s: Shot | null; d: number } = { s: null, d: 1e9 };
export function drawShots() {
  aim.s = null; aim.d = 1e9; const c = ctx.camera, clock = performance.now(); let best = 120;
  for (const s of SHOTS) {
    const [sx, y, sz] = spot(s), d = Math.hypot(sx - c.position.x, sz - c.position.z); let m = marks.get(s); if (!photos.on || d > 110) { if (m) { m.b.remove(); marks.delete(s); } continue; }
    if (!m) { const b = document.createElement('button'); b.className = s.p.length ? 'shot' : 'shot bare'; b.innerHTML = '<svg><use href="#i-eye"/></svg>'; b.tabIndex = -1; b.title = shotName(s); b.setAttribute('aria-label', `${t('shot')}: ${b.title}`); b.addEventListener('click', () => photos.press(s)); layer.append(b); marks.set(s, m = { b, ok: false, at: 0 }); }
    if (clock > m.at) { m.at = clock + 300; m.ok = clearTo(sx, y, sz); } v.set(sx, y, sz).project(c); const on = m.ok && v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05; if (m.b.hidden === on) m.b.hidden = !on; if (!on) continue;
    const X = v.x * innerWidth / 2, Y = v.y * innerHeight / 2; m.b.style.transform = `translate(${(X + innerWidth / 2).toFixed(1)}px,${(innerHeight / 2 - Y).toFixed(1)}px) scale(${Math.max(.62, Math.min(1, 1.15 - d / 130)).toFixed(2)})`; const q = Math.hypot(X, Y); if (q < best && d < 70) { best = q; aim.s = s; aim.d = d; }
  }
  for (const [s, m] of marks) m.b.classList.toggle('aim', s === aim.s);
}
