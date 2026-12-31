import { groundAt, heightAt } from './world.ts';

/** The sightseeing walk: the town shows itself through the eyes of somebody on foot, and nobody has to press anything.
 *  At each stop one walks a short way along the paving towards the sight and stands there for a while; then it grows dark softly, and the next stop begins.
 *  This file only says where to go and where to look; `player.ts` does the walking, as it does for the keys, so walls, steps and kerbs count. */
export interface Stop {
  /** the place in `places.ts` that tells about it */ id: string;
  /** where the feet go, corner by corner */ way: [number, number][];
  /** what the eyes are on: x, z and how high above the ground there */ at: [number, number, number];
  /** a narrower view at the end, for what stands far off */ lens?: number;
  /** how far to each side one looks round while standing, in radians */ round?: number;
}
export const STOPS: Stop[] = [
  { id: 'station', way: [[553.9, 401.5], [546, 412], [535, 423]], at: [531, 400, 4.5], round: .55 },
  { id: 'casimir', way: [[-150, -75], [-160, -48]], at: [-133, -6, 9], round: .2 },
  { id: 'nemansq', way: [[-189.7, -60.7], [-207, -79]], at: [-207, -122, 3.5], round: .45 },
  { id: 'kolas', way: [[-453, -345.9], [-469.8, -327.7]], at: [-478, -319, 1.6], round: .3 },
  { id: 'tsentralnaya', way: [[-522, -423], [-538, -405]], at: [-566, -374, 4], round: .6 },
  { id: 'heart', way: [[-805.8, -548.6], [-786, -546]], at: [-776, -522, 1.8], lens: 46, round: .15 },
  { id: 'vicina', way: [[-799.6, -624.7], [-788, -613.7]], at: [-792, -586, 2.2], lens: 42, round: .15 },
  { id: 'knight', way: [[-530.5, -762.4], [-541.4, -750.7]], at: [-540, -741, 1.4], round: .3 },
  { id: 'resurrection', way: [[-329.8, -789.7], [-334, -805.2]], at: [-350, -844, 9], round: .2 },
  { id: 'flame', way: [[-500.7, 749.1], [-520, 744]], at: [-542, 750, 2], lens: 58, round: .25 },
  { id: 'culture', way: [[-929.9, 808.4], [-916, 794]], at: [-880, 803, 5], round: .3 },
  { id: 'anne', way: [[-1089.2, 834.9], [-1101, 837]], at: [-1129, 842, 7], round: .25 },
  { id: 'square', way: [[-1208, 1083.5], [-1186, 1075]], at: [-1173, 1070, 3.4], round: .5 },
  { id: 'cinema', way: [[-1095.7, 1049.7], [-1084, 1042]], at: [-1064, 1027, 4], round: .3 },
  { id: 'synagogue', way: [[-1234.4, 1189.8], [-1242, 1203.7]], at: [-1260, 1211, 4], round: .25 },
  { id: 'neman', way: [[-1249.7, 1770.2], [-1267.5, 1786.2]], at: [-1312, 1742, 0], round: .6 },
];

/** Metres a second, and how long the parts of a stop take: growing dark, light again, standing. */
export const PACE = 1.3, DUSK = 1, STAY = 8.5; const EYE = 1.65, HELD = 18, SLOWEST = 1.5;
type Part = 'dusk' | 'held' | 'walk' | 'stay';
/** `on`: a walk is under way; `run`: it goes by itself, and is not stopped for a while. */
export const now = { on: false, run: false, n: 0, part: 'walk' as Part };
/** how dark it is, 0 to 1 */ let dim = 0;
let t = 0, k = 1, pics = 0, best = 1e9, stuck = 0, idle = 9, first = false; const own = { h: 0, p: 0 }, was = { x: 0, z: 0 };
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), soft = (v: number) => { const c = clamp(v, 0, 1); return c * c * (3 - 2 * c); };
export const stop = () => STOPS[now.n], towards = (a: readonly number[], b: readonly number[]) => Math.atan2(b[1] - a[1], b[0] - a[0]);

/** Sets out. `there`: one stands at the beginning of the first stop already, so nothing has to grow dark. */
export function begin(there = false) { now.on = now.run = true; now.n = 0; first = there; dim = 0; if (there) enter(); else now.part = 'dusk'; own.h = own.p = 0; idle = 9; was.x = NaN; }
export function end() { now.on = now.run = false; }
function enter() { now.part = 'walk'; t = 0; k = 1; best = 1e9; stuck = 0; was.x = NaN; own.h = own.p = 0; }
/** To another stop, through the dark; false when there is none. */
export function go(n: number) { if (n < 0 || n >= STOPS.length) return false; now.n = n; now.run = true; now.part = 'dusk'; was.x = NaN; return true; }
/** For a while one walks alone; then it goes on from there, or begins the stop again when one has gone away. */
export function hold() { now.run = false; dim = 0; }
export function goOn(x: number, z: number) { now.run = true; was.x = NaN; if (now.part === 'dusk' || now.part === 'held' || Math.hypot(x - from.x, z - from.z) > 4) go(now.n); } const from = { x: 0, z: 0 };

export interface Move { /** where the feet want to go, as `ask` has it */ x: number; y: number; /** how much the head turns now */ h: number; p: number; /** 0 to 1 */ dark: number; /** how wide the view is, or 0 */ lens: number; /** to be put at the beginning of this stop now */ put: Stop | null; /** the stop is seen for the first time now */ seen: boolean; /** it is over: seen to the end, or left on the way */ over: '' | 'done' | 'away' }
/** One moment of the walk. `me` is where one stands and looks; `lookX` and `lookY` are what the hand on the mouse turned. `still` leaves out the walking and the looking round. */
export function step(dt: number, me: { x: number; y: number; z: number; h: number; pitch: number }, lookX: number, lookY: number, still: boolean): Move {
  const m: Move = { x: 0, y: 0, h: 0, p: 0, dark: 0, lens: 0, put: null, seen: false, over: '' }; if (!now.run) return m;
  // somebody took us elsewhere: by the map, by the key R or into a car
  if (Math.hypot(me.x - was.x, me.z - was.z) > 4) { end(); m.over = 'away'; return m; } from.x = me.x; from.z = me.z;
  t += dt; const s = stop();
  if (now.part === 'dusk') { dim = Math.min(1, dim + dt / DUSK); m.dark = soft(dim); if (dim >= 1) { now.part = 'held'; t = 0; pics = 0; m.put = s; was.x = NaN; return m; } }
  else if (now.part === 'held') { m.dark = 1; if (++pics >= HELD || t > SLOWEST) { enter(); m.seen = true; } }
  else {
    dim = Math.max(0, dim - dt / DUSK); m.dark = soft(dim); if (first) { first = false; m.seen = true; }
    const to = s.way[Math.min(k, s.way.length - 1)]; let going = 0;
    if (now.part === 'walk') {
      const d = Math.hypot(to[0] - me.x, to[1] - me.z); going = towards([me.x, me.z], to); if (d < best - .08) { best = d; stuck = 0; } else stuck += dt;
      if (d < .45 || stuck > 2) { if (d < .45 && k + 1 < s.way.length) { k++; best = 1e9; stuck = 0; } else { now.part = 'stay'; t = 0; } }
    }
    if (now.part === 'stay' && t > STAY) { if (now.n + 1 >= STOPS.length) { end(); m.over = 'done'; return m; } now.n++; now.part = 'dusk'; t = 0; }
    // the eyes: on the sight, but while walking not farther aside than one turns the head; at the end a slow look round
    const d = Math.hypot(s.at[0] - me.x, s.at[1] - me.z), aim = towards([me.x, me.z], s.at), left = now.part === 'walk' ? (k + 1 < s.way.length ? 9 : best) : 0, aside = .6 + (Math.PI - .6) * soft(1 - left / 5);
    let h = now.part === 'walk' ? going + clamp(wrap(aim - going), -aside, aside) : aim; const pitch = clamp(Math.atan2(heightAt(s.at[0], s.at[1]) + s.at[2] - me.y - EYE, d), -.4, .5) * (now.part === 'walk' ? .6 : 1);
    if (now.part === 'stay' && !still) h += (s.round ?? .3) * Math.sin(clamp((t - 2) / (STAY - 3), 0, 1) * Math.PI * 2);
    // what the hand turns stays for a moment, and then the eyes go back to the sight
    if (Math.abs(lookX) + Math.abs(lookY) > 1e-4) idle = 0; else idle += dt; own.h = wrap(own.h + lookX); own.p = clamp(own.p + lookY, -1.2, 1.2); if (idle > 2.5) { const c = Math.exp(-1.2 * dt); own.h *= c; own.p *= c; }
    const turn = (e: number, most: number) => clamp(e * (1 - Math.exp(-1.9 * dt)), -most * dt, most * dt); m.h = lookX + turn(wrap(h + own.h - lookX - me.h), 1.1); m.p = lookY + turn(pitch + own.p - lookY - me.pitch, .5);
    if (now.part === 'walk') { const a = going - me.h - m.h, v = PACE / 1.9 * clamp(t / .8, .25, 1); m.y = Math.cos(a) * v; m.x = Math.sin(a) * v; }
    if (s.lens && (now.part === 'stay' || now.part === 'dusk')) m.lens = 66 + (s.lens - 66) * (now.part === 'stay' ? soft((t - .3) / 3) : 1);
  }
  was.x = me.x; was.z = me.z; return m;
}
/** Where one is put for a stop: at its beginning, looking along the way; without walking, at its end. */
export function spotOf(s: Stop, still: boolean) { const w = s.way, e = w[w.length - 1], [x, z] = still ? e : w[0], h = still ? towards(e, s.at) : towards(w[0], w[1]); return { x, z, h, y: groundAt(x, z) }; }
/** How much of the whole walk is behind one, 0 to 1. */
export const share = () => { const s = stop(), n = s.way.length - 1, part = now.part === 'dusk' || now.part === 'held' ? 0 : now.part === 'walk' ? (k - 1 + clamp(1 - best / Math.hypot(s.way[k][0] - s.way[k - 1][0], s.way[k][1] - s.way[k - 1][1]), 0, 1)) / n * .6 : .6 + .4 * clamp(t / STAY, 0, 1); return (now.n + part) / STOPS.length; };
