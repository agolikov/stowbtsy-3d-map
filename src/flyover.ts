import * as THREE from 'three';
import { PLACES, type Place } from './places';
import { heightAt } from './world';

/** The flight behind the start screen: short scenes low over the sights. A scene goes dark softly before the next one begins, and while it is dark the next part of the town is built.
 *  `r` and `h` are how far and how high the eye is, `a` the bearing in the middle of the scene, `turn` how far round it goes, `up` the height it looks at. */
interface Scene { id: string; r: number; h: number; a: number; turn: number; up: number; /** what the eye turns round, away from the place itself */ off?: [number, number] }
const SCENES: Scene[] = [
  { id: 'casimir', r: 90, h: 27, a: 2.5, turn: 1, up: 13, off: [-12, -15] }, { id: 'station', r: 104, h: 25, a: 1.9, turn: 1, up: 6 }, { id: 'cinema', r: 78, h: 24, a: 2.6, turn: .9, up: 6 },
  { id: 'railbridge', r: 92, h: 20, a: 3.5, turn: .8, up: 5 }, { id: 'resurrection', r: 64, h: 24, a: .3, turn: 1.05, up: 11 }, { id: 'tsentralnaya', r: 96, h: 30, a: .9, turn: .9, up: 6 },
  { id: 'anne', r: 78, h: 24, a: 4.3, turn: 1, up: 9 }, { id: 'culture', r: 82, h: 24, a: 1.1, turn: .95, up: 6 }, { id: 'council', r: 74, h: 24, a: 2.4, turn: .9, up: 6 },
];
const LONG = 13, DUSK = 1.1, HELD = 26; let n = 0, t = 0, held = HELD, since = 0, fresh = true; const eye = new THREE.Vector3(), at = new THREE.Vector3();
/** What stands in the middle of the scene; `null` while it is dark. */
export const over: { place: Place | null } = { place: null };
const middle = (s: Scene) => PLACES.find(p => p.id === s.id)!;
/** Begins with the first scene again, or goes on with the next one when the start screen comes back. */
export function newFlight() { if (!fresh) n = (n + 1) % SCENES.length; fresh = false; t = 0; held = 0; since = performance.now(); return middle(SCENES[n]); }
/** Moves the camera and says how dark it is, from 0 to 1. `next` is called in the dark with the place of the new scene. `still` leaves the camera where it is. */
export function flyOver(c: THREE.PerspectiveCamera, dt: number, still: boolean, next: (p: Place) => void) {
  // the first pictures of a scene are kept dark: the houses are still being put up; a slow computer waits a second and a half at most
  if (held < HELD) held = performance.now() - since > 1500 ? HELD : held + 1; else if (!still) t += dt;
  if (t >= LONG) next(newFlight());
  const s = SCENES[n], p = middle(s), k = still ? .5 : t / LONG, a = s.a + s.turn * (k - .5), r = s.r * (1.06 - .12 * k), [ox, oz] = s.off ?? [0, 0], mx = p.x + ox, mz = p.z + oz, g = heightAt(mx, mz);
  // upright screens see less to the sides, so the eye goes back a little
  const wide = c.aspect < 1 ? 1.35 : 1; eye.set(mx + Math.cos(a) * r * wide, 0, mz + Math.sin(a) * r * wide); eye.y = Math.max(g, heightAt(eye.x, eye.z)) + s.h * (1.1 - .2 * k) * wide; at.set(mx, g + s.up, mz); c.position.copy(eye); c.up.set(0, 1, 0); c.lookAt(at);
  // the sight stands beside the cards of the start screen, not behind them: to the right on a wide screen, higher on an upright one
  if (c.aspect > 1.2) c.rotateY(Math.min(.27, (c.aspect - 1.2) * .5)); c.rotateX(c.aspect > 1.2 ? -.1 : -.2);
  const dark = held < HELD ? 1 : Math.max(1 - t / DUSK, 1 - (LONG - t) / DUSK, 0); over.place = dark > .6 ? null : p; return still && held >= HELD ? 0 : dark * dark * (3 - 2 * dark);
}
