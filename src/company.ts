import { flagOf } from './flags';
import { t as tr } from './i18n';
import { HI, Peer, net, peers, wave } from './net';
import { me } from './player';

/** The list on the map of those who are in town now, with a greeting for each. Rows live as long as their people: a row made anew twice a second could not be pressed. */
interface Row { li: HTMLElement; far: HTMLElement; b: HTMLButtonElement; to: HTMLButtonElement }
const rows = new Map<number, Row>(), box = document.querySelector<HTMLDetailsElement>('#folk')!, ul = box.querySelector('ul')!, none = box.querySelector('p')!, sum = box.querySelector('b')!, put = (e: HTMLElement, s: string) => { if (e.textContent !== s) e.textContent = s; };
/** Where a person was last heard to be. */
export const lastAt = (p: Peer): [number, number] => { const l = p.buf[p.buf.length - 1]; return [l[2], l[4]]; };
const away = (p: Peer) => { const [x, z] = lastAt(p), d = Math.hypot(x - me.x, z - me.z); return d < 1000 ? tr('meters', Math.round(d)) : tr('km', (d / 1000).toFixed(1)); };

function row(p: Peer, show: (p: Peer) => void): Row {
  const li = document.createElement('li'), to = document.createElement('button'), n = document.createElement('span'), far = document.createElement('small'), b = document.createElement('button');
  to.className = 'who1'; n.append(flagOf(p.land), p.name); to.append(n, far); to.onclick = () => show(p); b.className = 'hi'; b.onclick = () => { wave(p); roster(show); }; li.append(to, b); ul.append(li); return { li, far, b, to };
}
export function roster(show: (p: Peer) => void) {
  box.hidden = !net.on; if (!net.on) return; put(sum, String(peers.size)); none.hidden = peers.size > 0; for (const [id, r] of rows) if (!peers.has(id)) { r.li.remove(); rows.delete(id); }
  for (const p of peers.values()) {
    let r = rows.get(p.id); if (!r) rows.set(p.id, r = row(p, show)); const now = Date.now(), sent = p.sent < 0 || now - p.sent < 5000, got = p.hi > p.sent && now - p.hi < 60e3;
    put(r.far, got ? tr('hiGot') : p.sent > 0 && sent ? tr('hiSent') : away(p)); put(r.b, HI); r.b.disabled = sent; r.li.classList.toggle('got', got); const a = tr('hiTo', p.name), s = tr('seeOn', p.name); if (r.b.title !== a) { r.b.title = a; r.b.setAttribute('aria-label', a); } if (r.to.title !== s) r.to.title = s;
  }
}
