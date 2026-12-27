import { clamp } from './core';
import { plainPad, settingUp, wheelPad } from './wheel';

/** The gamepad while a window is open: the stick or the cross walks over the buttons, A presses, B and the menu button go back. */
const WHAT = 'button,select,input,summary,a[href]', shown = (e: HTMLElement) => !(e as HTMLButtonElement).disabled && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
/** What was held a moment ago, one memory for the drive and the menus: a button that opens a window must be let go before it can close it. */
const was: Record<number, boolean> = {}; export const pressed = (g: Gamepad, i: number) => { const p = !!g.buttons[i]?.pressed, o = !!was[i]; was[i] = p; return p && !o; };
let way = '', again = 0; const said = (e: HTMLElement, ...k: string[]) => { for (const n of k) e.dispatchEvent(new Event(n, { bubbles: true })); };
/** The nearest control that way, a little sideways being worse than a little farther. */
function next(root: HTMLElement, from: HTMLElement, d: string) {
  const a = from.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2, s = d === 'left' || d === 'up' ? -1 : 1, flat = d === 'left' || d === 'right'; let best: HTMLElement | null = null, m = 1e9;
  for (const e of root.querySelectorAll<HTMLElement>(WHAT)) { if (e === from || !shown(e)) continue; const b = e.getBoundingClientRect(), bx = b.left + b.width / 2, by = b.top + b.height / 2, on = (flat ? bx - ax : by - ay) * s; if (on < 4) continue; const off = flat ? Math.max(0, b.top - a.bottom, a.top - b.bottom) * 6 + Math.abs(by - ay) * .5 : Math.max(0, b.left - a.right, a.left - b.right) * 2 + Math.abs(bx - ax) * .2; if (flat && off > 60) continue; if (on + off < m) { m = on + off; best = e; } }
  return best;
}
const see = (e: HTMLElement) => { document.body.classList.add('padded'); e.focus({ preventScroll: true }); e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); };
addEventListener('pointerdown', () => document.body.classList.remove('padded'));
export interface Window { root: HTMLElement; back: () => void; /** the menu button; the same as B when not given */ menu?: () => void; /** the right stick and the triggers, on the map */ move?: (x: number, y: number, zoom: number) => void; /** the arrows left and right are taken, as in the photographs */ side?: (d: number) => void }
export function padWindow(w: Window, dt: number) {
  const p = plainPad(), g = p ?? (settingUp() ? null : wheelPad()); if (!g || !p && g.mapping !== 'standard') return; const b = (i: number) => !!g.buttons[i]?.pressed, ax = (i: number) => { const v = g.axes[i] ?? 0; return Math.abs(v) < .18 ? 0 : v; };
  // a steering wheel left turned must not run through the menu
  const x = p ? ax(0) : 0, y = p ? ax(1) : 0, d = b(12) || y < -.55 && Math.abs(y) > Math.abs(x) ? 'up' : b(13) || y > .55 && Math.abs(y) > Math.abs(x) ? 'down' : b(14) || x < -.55 ? 'left' : b(15) || x > .55 ? 'right' : '';
  const ok = pressed(g, 0), out = pressed(g, 1), home = pressed(g, 9), map = pressed(g, 8); for (const i of [2, 3, 4, 5]) pressed(g, i);
  if (out) { w.back(); return; } if (home) { (w.menu ?? w.back)(); return; } if (map) { w.back(); return; }
  // the right stick moves the map or the page even before anything is chosen with the cross
  const rx = p ? ax(2) : 0, ry = p ? ax(3) : 0; if (p && w.move) { const z = (g.buttons[7]?.value ?? 0) - (g.buttons[6]?.value ?? 0); if (rx || ry || Math.abs(z) > .05) { w.move(rx * dt, ry * dt, z * dt); if (!ok) return; } }
  let at = document.activeElement as HTMLElement; if (!w.root.contains(at) || !at.matches(WHAT) || !shown(at)) { const all = [...w.root.querySelectorAll<HTMLElement>(WHAT)].filter(shown), f = all.find(e => e.classList.contains('main')) ?? all[0]; if (!f) return; if (ok || d) { see(f); way = d; again = .4; } if (!ok) return; at = f; }
  if (ok) { if (at instanceof HTMLSelectElement) { at.selectedIndex = (at.selectedIndex + 1) % at.options.length; said(at, 'input', 'change'); } else if (!(at instanceof HTMLInputElement && at.type === 'range')) at.click(); return; }
  if (p && !w.move && ry) { { let s: HTMLElement | null = at; while (s && s !== w.root.parentElement && s.scrollHeight <= s.clientHeight + 1) s = s.parentElement; s?.scrollBy(0, ry * dt * 900); } }
  if (d !== way) { way = d; again = .4; } else { if (!d || (again -= dt) > 0) return; again = .11; } if (!d) return; const flat = d === 'left' || d === 'right', k = d === 'left' ? -1 : 1;
  if (flat && w.side) { w.side(k); return; } if (flat && at instanceof HTMLInputElement && at.type === 'range') { k > 0 ? at.stepUp() : at.stepDown(); said(at, 'input', 'change'); return; } if (flat && at instanceof HTMLSelectElement) { const n = clamp(at.selectedIndex + k, 0, at.options.length - 1); if (n !== at.selectedIndex) { at.selectedIndex = n; said(at, 'input', 'change'); } return; }
  const e = next(w.root, at, d); if (e) see(e);
}
