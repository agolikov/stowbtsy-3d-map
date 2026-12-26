import { Builder, L, V3, clamp, hex } from './core';
import { addTrunk, fell, heightAt } from './world';
import { P2, frame, rect } from './shapes';
import { cover } from './ground';
import type { Pose } from './models';

/** Pull-up bars between the pitch of School No. 2 and its fence. `h` is how high the bar is, `a` the way it runs. */
export interface Bar { x: number; z: number; y: number; h: number; a: number }
export const BARS: Bar[] = [];
const AT: P2 = [-1007.5, 931.3], TURN = -1.006, ROW = 16.4, FROM = 7, WIDE = 1.5, HIGH = [2.2, 2.35, 2.55];
export function pullupBars(B: Builder) {
  const g = frame(B, AT[0], AT[1], TURN, 0), S = hex(0x2f6fa8), P: [number, number][] = [], n = HIGH.length; cover('worn', rect(g, FROM + WIDE * n / 2, ROW, WIDE * n / 2 + .9, 1.5)); fell(rect(g, FROM + WIDE * n / 2, ROW, WIDE * n / 2 + 2, 3));
  const at = (u: number, y: number): V3 => { const p = g.P(u, ROW); return [p[0], y, p[1]]; }; HIGH.forEach((h, i) => { const u = FROM + WIDE * (i + .5), [x, z] = g.P(u, ROW), y = heightAt(x, z); BARS.push({ x, z, y, h, a: TURN }); B.bar(at(u - WIDE / 2, y + h), at(u + WIDE / 2, y + h), .017, L.metal, hex(0xb9bec2), 8); });
  for (let i = 0; i <= n; i++) { const u = FROM + WIDE * i, top = Math.max(...[i - 1, i].filter(k => k >= 0 && k < n).map(k => BARS[k].y + HIGH[k])), p = g.P(u, ROW); P.push(p); B.bar(at(u, heightAt(...p) - .3), at(u, top + .06), .04, L.paint, S, 8); addTrunk(p[0], p[1], .05); }
}
/** The bar one can jump up to from here. */
export const barNear = (x: number, z: number, r = 1.15) => { let b: Bar | null = null, d = r; for (const q of BARS) { const e = Math.hypot(q.x - x, q.z - z); if (e < d) { d = e; b = q; } } return b; };

// the arms of a person: shoulder above the ground, upper arm, forearm to the middle of the hand
const SHOULDER = 1.39, UP = .28, FORE = .325, LONG = .59; export const LIFT = .42;
/** Where the feet are when somebody hangs from a bar and has pulled up by `k`, 0 to 1. */
export const feetAt = (b: Bar, k: number) => b.y + b.h - LONG - SHOULDER + LIFT * k;
/** How far behind the bar the body is, so that the face passes it. */
export const behind = (k: number) => .05 + .13 * clamp(k * 1.6, 0, 1);
/** Hands on the bar, elbows bending as the body rises, knees a little bent. */
export function hangPose(k: number, pull = 0): Pose {
  const x = behind(k), y = LONG - LIFT * k, d = Math.min(UP + FORE - .002, Math.hypot(x, y)), f = Math.acos(clamp((d * d - UP * UP - FORE * FORE) / (2 * UP * FORE), -1, 1)), u = Math.atan2(x, -y) - Math.atan2(FORE * Math.sin(f), UP + FORE * Math.cos(f)), l = .1 + pull * .22;
  return { y: .93, lean: 0, head: -.1 - .15 * pull, ul: u, ur: u, fl: f, fr: f, out: .1 + .12 * k, tl: l, tr: l + .06, sl: .75 + pull * .2, sr: .85 + pull * .2 };
}
